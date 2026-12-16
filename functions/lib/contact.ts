export const LIMITS = {
  nameMax: 80,
  emailMax: 254,
  messageMin: 10,
  messageMax: 4000,
  tokenMax: 2048,
  bodyMax: 32_000,
  rateLimit: 20,
  rateWindowMs: 10 * 60 * 1000,
} as const;

export const MESSAGES = {
  sent: "Your message has been sent.",
  unavailable: "Your message could not be sent. Please try again later.",
  spam: "The spam check failed. Please try again.",
  origin: "The form could not be submitted from this page.",
  rate: "Too many messages were sent from this network. Please wait a few minutes and try again.",
  read: "The form could not be read.",
  tooLarge: "The message is too long.",
  name: "Enter your name, using a single line of at most 80 characters.",
  email: "Enter a valid email address so a reply can reach you.",
  messageShort: "Write a message of at least 10 characters.",
  messageLong: "The message is too long. Please keep it under 4,000 characters.",
  controls: "The message contains characters that cannot be sent.",
  spamIncomplete: "The spam check did not finish. Please try again.",
} as const;

const EMAIL =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

const CONTROL = /[\u0000-\u001F\u007F]/;

export const TEST_TURNSTILE_SECRETS = new Set([
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
]);

export type ContactEnv = {
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_DRY_RUN?: string;
};

export type ContactConfig = {
  turnstileSecret: string;
  resendApiKey: string | null;
  to: string;
  from: string;
  dryRun: boolean;
  testSecret: boolean;
};

export type ValidationResult =
  | { ok: true; name: string; email: string; message: string; token: string }
  | { ok: false; kind: "honeypot" }
  | { ok: false; kind: "invalid"; message: string };

export type EmailPayload = {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
};

export function validateContact(input: {
  name: string;
  email: string;
  message: string;
  honeypot: string;
  token: string;
}): ValidationResult {
  if (input.honeypot.trim() !== "") return { ok: false, kind: "honeypot" };

  if (CONTROL.test(input.name)) {
    return { ok: false, kind: "invalid", message: MESSAGES.name };
  }
  if (CONTROL.test(input.email)) {
    return { ok: false, kind: "invalid", message: MESSAGES.email };
  }
  if (CONTROL.test(input.token)) {
    return { ok: false, kind: "invalid", message: MESSAGES.spamIncomplete };
  }

  const name = input.name.replace(/[ \t]+/g, " ").trim();
  const email = input.email.trim().toLowerCase();
  const message = input.message.replace(/\r\n/g, "\n").trim();
  const token = input.token.trim();

  if (!name || name.length > LIMITS.nameMax) {
    return { ok: false, kind: "invalid", message: MESSAGES.name };
  }
  if (!email || email.length > LIMITS.emailMax || !EMAIL.test(email)) {
    return { ok: false, kind: "invalid", message: MESSAGES.email };
  }
  if (CONTROL.test(message.replace(/[\n\t]/g, ""))) {
    return { ok: false, kind: "invalid", message: MESSAGES.controls };
  }
  if (message.length < LIMITS.messageMin) {
    return { ok: false, kind: "invalid", message: MESSAGES.messageShort };
  }
  if (message.length > LIMITS.messageMax) {
    return { ok: false, kind: "invalid", message: MESSAGES.messageLong };
  }
  if (!token || token.length > LIMITS.tokenMax || CONTROL.test(token)) {
    return { ok: false, kind: "invalid", message: MESSAGES.spamIncomplete };
  }

  return { ok: true, name, email, message, token };
}

export function buildEmail(args: {
  from: string;
  to: string;
  name: string;
  email: string;
  message: string;
}): EmailPayload {
  return {
    from: args.from,
    to: [args.to],
    reply_to: args.email,
    subject: `Contact form: ${args.name}`.slice(0, 150),
    text: `Name: ${args.name}\nEmail: ${args.email}\n\n${args.message}\n`,
  };
}

export function readConfig(env: ContactEnv): { ok: true; config: ContactConfig } | { ok: false; reason: string } {
  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  const to = env.CONTACT_TO_EMAIL?.trim().toLowerCase() ?? "";
  const from = env.CONTACT_FROM_EMAIL?.trim() ?? "";
  const resendApiKey = env.RESEND_API_KEY?.trim() || null;
  const dryRun = env.CONTACT_DRY_RUN === "true";

  if (!turnstileSecret) return { ok: false, reason: "missing TURNSTILE_SECRET_KEY" };
  if (!to || CONTROL.test(to) || !EMAIL.test(to)) {
    return { ok: false, reason: "CONTACT_TO_EMAIL is missing or not a single email address" };
  }

  const fromEmail = emailInFrom(from);
  if (!fromEmail) return { ok: false, reason: "CONTACT_FROM_EMAIL is missing or not an email address" };
  if (domainOf(fromEmail) === "hill.us.org") {
    return { ok: false, reason: "CONTACT_FROM_EMAIL must use a subdomain so root mail stays untouched" };
  }
  if (!dryRun && !resendApiKey) return { ok: false, reason: "missing RESEND_API_KEY" };

  return {
    ok: true,
    config: {
      turnstileSecret,
      resendApiKey,
      to,
      from,
      dryRun,
      testSecret: TEST_TURNSTILE_SECRETS.has(turnstileSecret),
    },
  };
}

export function rememberHit(
  hits: number[],
  now: number,
  windowMs: number,
  limit: number,
): { allowed: boolean; hits: number[] } {
  const recent = hits.filter((hit) => now - hit < windowMs);
  if (recent.length >= limit) return { allowed: false, hits: recent };
  recent.push(now);
  return { allowed: true, hits: recent };
}

export async function idempotencyKey(email: string, message: string, bucket: number): Promise<string> {
  const data = new TextEncoder().encode(`${email}\n${message}\n${bucket}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function originAllowed(request: Request): boolean {
  const host = request.headers.get("Host");
  if (!host) return false;
  const candidate = request.headers.get("Origin") || request.headers.get("Referer");
  if (!candidate) return false;
  try {
    return new URL(candidate).host === host;
  } catch {
    return false;
  }
}

function emailInFrom(value: string): string | null {
  if (!value || CONTROL.test(value)) return null;
  const angled = value.match(/^([^<>]*?)<([^<>]+)>$/);
  const email = (angled ? angled[2] : value).trim().toLowerCase();
  if (!email || email.includes(" ") || !EMAIL.test(email)) return null;
  return email;
}

function domainOf(email: string): string {
  const at = email.lastIndexOf("@");
  return at === -1 ? "" : email.slice(at + 1);
}
