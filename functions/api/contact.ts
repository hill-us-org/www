/**
 * Contact form endpoint.
 * The recipient, the From address, and the provider credentials come only
 * from the environment. Do not hardcode an email address in this file.
 */
import {
  LIMITS,
  MESSAGES,
  buildEmail,
  idempotencyKey,
  originAllowed,
  readConfig,
  rememberHit,
  validateContact,
  type ContactEnv,
} from "../lib/contact";
import { isLocalHostname, hostnameOf } from "../lib/security";

type ContactContext = {
  request: Request;
  env: ContactEnv;
};

const hitsByIp = new Map<string, number[]>();

export const onRequest = async (context: ContactContext): Promise<Response> => {
  if (context.request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, message: "Use the contact form." }), {
      status: 405,
      headers: {
        Allow: "POST",
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
  return handlePost(context);
};

const handlePost = async (context: ContactContext): Promise<Response> => {
  const { request, env } = context;

  const declaredLength = request.headers.get("Content-Length");
  if (declaredLength !== null) {
    const length = Number(declaredLength);
    if (!Number.isFinite(length) || length < 0 || length > LIMITS.bodyMax) {
      return respond(request, MESSAGES.tooLarge, 413);
    }
  }

  const contentType = request.headers.get("Content-Type") ?? "";
  if (
    !contentType.includes("application/x-www-form-urlencoded") &&
    !contentType.includes("multipart/form-data")
  ) {
    return respond(request, MESSAGES.read, 415);
  }

  if (!originAllowed(request)) {
    return respond(request, MESSAGES.origin, 403);
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const current = hitsByIp.get(ip) ?? [];
  const decision = rememberHit(current, Date.now(), LIMITS.rateWindowMs, LIMITS.rateLimit);
  hitsByIp.set(ip, decision.hits);
  if (hitsByIp.size > 2000) hitsByIp.clear();
  if (!decision.allowed) return respond(request, MESSAGES.rate, 429);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return respond(request, MESSAGES.read, 400);
  }

  const parsed = validateContact({
    name: field(form, "name"),
    email: field(form, "email"),
    message: field(form, "message"),
    honeypot: field(form, "hp_field"),
    token: field(form, "cf-turnstile-response"),
  });

  if (!parsed.ok) {
    if (parsed.kind === "honeypot") {
      console.log("[contact] honeypot discarded a submission");
      return respond(request, MESSAGES.sent, 200);
    }
    return respond(request, parsed.message, 400);
  }

  const configured = readConfig(env);
  if (!configured.ok) {
    console.error(`[contact] ${configured.reason}`);
    return respond(request, MESSAGES.unavailable, 503);
  }

  const local = isLocalHostname(hostnameOf(request.headers.get("Host")));
  const { config } = configured;

  if (config.testSecret && !local) {
    console.error("[contact] refusing a Turnstile test secret on a public host");
    return respond(request, MESSAGES.unavailable, 503);
  }
  if (config.dryRun && !local) {
    console.error("[contact] refusing dry-run on a public host");
    return respond(request, MESSAGES.unavailable, 503);
  }

  const turnstileOk = await verifyTurnstile(config.turnstileSecret, parsed.token, request, config.testSecret);
  if (!turnstileOk) return respond(request, MESSAGES.spam, 403);

  const payload = buildEmail({
    from: config.from,
    to: config.to,
    name: parsed.name,
    email: parsed.email,
    message: parsed.message,
  });

  if (config.dryRun) {
    console.log("[contact] dry-run accepted a message and did not call Resend");
    return respond(request, MESSAGES.sent, 200, { "X-Contact-Delivery": "dry-run" });
  }

  const sent = await sendWithResend(config.resendApiKey ?? "", payload, parsed.email, parsed.message);
  if (!sent) return respond(request, MESSAGES.unavailable, 502);
  return respond(request, MESSAGES.sent, 200);
};

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

async function verifyTurnstile(
  secret: string,
  token: string,
  request: Request,
  testSecret: boolean,
): Promise<boolean> {
  const body = new URLSearchParams({ secret, response: token });
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.set("remoteip", ip);

  let response: Response;
  try {
    response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(8_000),
    });
  } catch (error) {
    console.error("[contact] turnstile request failed", error instanceof Error ? error.name : "error");
    return false;
  }

  if (!response.ok) {
    console.error(`[contact] turnstile status ${response.status}`);
    return false;
  }

  let data: { success?: boolean; hostname?: string; action?: string; "error-codes"?: string[] };
  try {
    data = (await response.json()) as typeof data;
  } catch {
    console.error("[contact] turnstile returned a non-JSON body");
    return false;
  }

  if (!data.success) {
    console.error(`[contact] turnstile rejected ${(data["error-codes"] ?? []).join(",")}`);
    return false;
  }
  if (typeof data.action === "string" && data.action !== "" && data.action !== "contact") {
    console.error("[contact] turnstile action mismatch");
    return false;
  }

  if (!testSecret) {
    const expected = hostnameOf(request.headers.get("Host"));
    if (!data.hostname || data.hostname !== expected) {
      console.error("[contact] turnstile hostname mismatch");
      return false;
    }
  }
  return true;
}

async function sendWithResend(
  apiKey: string,
  payload: ReturnType<typeof buildEmail>,
  email: string,
  message: string,
): Promise<boolean> {
  const key = await idempotencyKey(email, message, Math.floor(Date.now() / 60_000));
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "hill-us-org/1.0",
        "Idempotency-Key": key,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("[contact] resend request failed", error instanceof Error ? error.name : "error");
    return false;
  }
  if (!response.ok) {
    console.error(`[contact] resend status ${response.status}`);
    return false;
  }
  return true;
}

function wantsHtml(request: Request): boolean {
  const accept = request.headers.get("Accept") ?? "";
  return accept.includes("text/html") && !accept.includes("application/json");
}

function respond(request: Request, message: string, status: number, extra?: Record<string, string>): Response {
  const headers = new Headers(extra);
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  if (wantsHtml(request)) {
    headers.set("Content-Type", "text/html; charset=utf-8");
    const title = status === 200 ? "Message sent" : "Message not sent";
    return new Response(resultPage(title, message, status === 200), { status, headers });
  }
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify({ ok: status === 200, message }), { status, headers });
}

function resultPage(title: string, message: string, ok: boolean): string {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const year = new Date().getUTCFullYear();
  const state = ok ? "success" : "error";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#070b14">
  <title>${safeTitle} · Peter J. Hill</title>
  <link rel="stylesheet" href="/site.css">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head>
<body>
  <div class="rule" aria-hidden="true"></div>
  <div class="wrap">
    <header class="site-header"><a class="brand" href="/">Peter J. Hill | <span class="brand-rest">Singularity Sidebar</span></a></header>
    <main id="content" class="page">
      <h1>${safeTitle}</h1>
      <p class="form-status" data-state="${state}" role="${ok ? "status" : "alert"}">${safeMessage}</p>
      <p><a href="/contact">Back to the contact form</a></p>
    </main>
    <footer class="site-footer"><p>© ${year} Peter J. Hill</p></footer>
  </div>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
