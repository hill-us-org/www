import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, it } from "node:test";
import { join } from "node:path";
import {
  LIMITS,
  MESSAGES,
  buildEmail,
  idempotencyKey,
  originAllowed,
  readConfig,
  rememberHit,
  validateContact,
} from "../functions/lib/contact.ts";
import { CONTENT_SECURITY_POLICY, HSTS, applySecurityHeaders } from "../functions/lib/security.ts";
import { httpUrl } from "../src/lib/http-url.ts";
import { pagePath } from "../src/lib/path.ts";
import { description, heading, interests } from "../src/data/profile.ts";
import { videos } from "../src/data/videos.ts";

const valid = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello from the form test.",
  honeypot: "",
  token: "token-value",
};

describe("contact validation", () => {
  it("accepts a normal submission", () => {
    const result = validateContact(valid);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.email, "ada@example.com");
      assert.equal(result.token, "token-value");
    }
  });

  it("drops a filled honeypot before other errors", () => {
    const result = validateContact({ ...valid, honeypot: "https://spam.example", name: "" });
    assert.deepEqual(result, { ok: false, kind: "honeypot" });
  });

  it("rejects header injection in the name and email", () => {
    assert.equal(validateContact({ ...valid, name: "Ann\nBcc: evil@example.com" }).ok, false);
    assert.equal(validateContact({ ...valid, email: "ada@example.com\r\nBcc: evil@example.com" }).ok, false);
  });

  it("rejects a short message and a missing spam token", () => {
    const short = validateContact({ ...valid, message: "too short" });
    assert.equal(short.ok, false);
    if (!short.ok && short.kind === "invalid") assert.equal(short.message, MESSAGES.messageShort);
    const token = validateContact({ ...valid, token: "   " });
    assert.equal(token.ok, false);
    if (!token.ok && token.kind === "invalid") assert.equal(token.message, MESSAGES.spamIncomplete);
  });

  it("builds a message without putting the recipient in the reply-to", () => {
    const email = buildEmail({
      from: "Website contact form <noreply@notify.hill.us.org>",
      to: "recipient@example.com",
      name: "Ada Lovelace",
      email: "ada@example.com",
      message: "Hello from the form test.",
    });
    assert.deepEqual(email.to, ["recipient@example.com"]);
    assert.equal(email.reply_to, "ada@example.com");
    assert.equal(email.subject.includes("\n"), false);
    assert.match(email.text, /Ada Lovelace/);
    assert.doesNotMatch(email.subject, /recipient@example.com/);
  });
});

describe("contact configuration", () => {
  const env = {
    TURNSTILE_SECRET_KEY: "real-secret",
    RESEND_API_KEY: "re_test_unused",
    CONTACT_TO_EMAIL: "recipient@example.com",
    CONTACT_FROM_EMAIL: "Website contact form <noreply@notify.hill.us.org>",
  };

  it("accepts a subdomain from-address", () => {
    const result = readConfig(env);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.config.dryRun, false);
      assert.equal(result.config.to, "recipient@example.com");
    }
  });

  it("refuses a from-address on the root domain", () => {
    const result = readConfig({ ...env, CONTACT_FROM_EMAIL: "Website <noreply@hill.us.org>" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.doesNotMatch(result.reason, /noreply@hill\.us\.org/);
  });

  it("allows dry-run without an API key and does not echo a bad inbox", () => {
    const dry = readConfig({ ...env, RESEND_API_KEY: "", CONTACT_DRY_RUN: "true" });
    assert.equal(dry.ok, true);
    if (dry.ok) assert.equal(dry.config.resendApiKey, null);

    const bad = readConfig({
      ...env,
      RESEND_API_KEY: "",
      CONTACT_DRY_RUN: "true",
      CONTACT_TO_EMAIL: "not-an-email",
    });
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.doesNotMatch(bad.reason, /not-an-email/);
  });

  it("flags Cloudflare test secrets", () => {
    const result = readConfig({
      ...env,
      TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
      CONTACT_DRY_RUN: "true",
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.config.testSecret, true);
  });
});

describe("abuse limits and security headers", () => {
  it("rate-limits inside the window", () => {
    let hits: number[] = [];
    for (let i = 0; i < LIMITS.rateLimit; i += 1) {
      const decision = rememberHit(hits, 1_000, LIMITS.rateWindowMs, LIMITS.rateLimit);
      assert.equal(decision.allowed, true);
      hits = decision.hits;
    }
    const blocked = rememberHit(hits, 1_000, LIMITS.rateWindowMs, LIMITS.rateLimit);
    assert.equal(blocked.allowed, false);
    const later = rememberHit(blocked.hits, 1_000 + LIMITS.rateWindowMs, LIMITS.rateWindowMs, LIMITS.rateLimit);
    assert.equal(later.allowed, true);
  });

  it("checks the origin against the host", () => {
    const same = new Request("http://127.0.0.1:8788/api/contact", {
      headers: { Host: "127.0.0.1:8788", Origin: "http://127.0.0.1:8788" },
    });
    const cross = new Request("http://127.0.0.1:8788/api/contact", {
      headers: { Host: "127.0.0.1:8788", Origin: "https://evil.example" },
    });
    assert.equal(originAllowed(same), true);
    assert.equal(originAllowed(cross), false);
  });

  it("sends HSTS only off localhost and keeps Turnstile and YouTube in the CSP", () => {
    const local = new Headers({ "Strict-Transport-Security": HSTS });
    applySecurityHeaders(local, new Request("http://127.0.0.1/", { headers: { Host: "127.0.0.1:8788" } }));
    assert.equal(local.get("Strict-Transport-Security"), null);

    const live = new Headers();
    applySecurityHeaders(live, new Request("https://www.hill.us.org/", { headers: { Host: "www.hill.us.org" } }));
    assert.equal(live.get("Strict-Transport-Security"), HSTS);
    assert.equal(live.get("X-Robots-Tag"), null);
    assert.match(live.get("Content-Security-Policy") ?? "", /https:\/\/challenges\.cloudflare\.com/);
    assert.match(live.get("Content-Security-Policy") ?? "", /https:\/\/www\.youtube-nocookie\.com/);

    const preview = new Headers();
    applySecurityHeaders(
      preview,
      new Request("https://abc.hill-us-org.pages.dev/", { headers: { Host: "abc.hill-us-org.pages.dev" } }),
    );
    assert.equal(preview.get("X-Robots-Tag"), "noindex");
  });

  it("keeps the _headers policy in step with the function middleware", () => {
    const file = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
    const hsts = file.split("\n").find((line) => line.includes("Strict-Transport-Security"));
    assert.ok(file.includes(CONTENT_SECURITY_POLICY));
    assert.equal(hsts, `  Strict-Transport-Security: ${HSTS}`);
  });

  it("builds a stable idempotency key", async () => {
    const first = await idempotencyKey("ada@example.com", "Hello", 10);
    const second = await idempotencyKey("ada@example.com", "Hello", 10);
    const third = await idempotencyKey("ada@example.com", "Hello again", 10);
    assert.equal(first, second);
    assert.notEqual(first, third);
    assert.match(first, /^[0-9a-f]{64}$/);
  });
});

describe("content", () => {
  it("keeps the known videos and marks the Claudia videos as AI-generated", () => {
    const byId = new Map(videos.map((video) => [video.youtubeId, video]));
    assert.equal(byId.get("j_5cdwIFM4U")?.title, "Humans In the Loop (featuring Claudia)");
    assert.equal(byId.get("j_5cdwIFM4U")?.aiGenerated, true);
    assert.equal(byId.get("ihCAnCF55Xg")?.aiGenerated, true);
    assert.equal(byId.get("q_W-SvDZkUY")?.aiGenerated, true);
    assert.equal(byId.get("NrzbZaSMa_k")?.aiGenerated, true);
    assert.equal(byId.get("MpEOvChzfmg")?.title, "The Cost Curve That Changes Everything");
    assert.equal(byId.get("MpEOvChzfmg")?.aiGenerated, false);
  });

  it("stays in dark mode without a light theme", () => {
    const css = readFileSync(new URL("../public/site.css", import.meta.url), "utf8");
    const contact = readFileSync(new URL("../src/pages/contact.astro", import.meta.url), "utf8");
    assert.match(css, /color-scheme:\s*dark/);
    assert.equal(css.includes("prefers-color-scheme"), false);
    assert.match(contact, /data-theme="dark"/);
  });

  it("canonicalizes file-style routes without .html", () => {
    assert.equal(pagePath("/index.html"), "/");
    assert.equal(pagePath("/films.html"), "/films");
    assert.equal(pagePath("/films/"), "/films");
    assert.equal(pagePath("/"), "/");
  });

  it("allows only http(s) publication links", () => {
    assert.equal(httpUrl("https://zenodo.org/records/1"), "https://zenodo.org/records/1");
    assert.equal(httpUrl("javascript:alert(1)"), undefined);
    assert.equal(httpUrl(undefined), undefined);
  });

  it("keeps the home heading, description, and interest list", () => {
    assert.equal(heading, "Singularity Sidebar");
    assert.equal(
      description,
      "This site is built to house a few of my personal interests and creative outputs—with emphasis on space, AI, and the long-term future of mankind.",
    );
    assert.deepEqual(interests, [
      "Space exploration and the space economy",
      "AI and superintelligence",
      "Hard science fiction",
      "Information security and technology risk",
      "Linux and open source",
      "Finance and economics",
      "Classical music",
      "Health",
    ]);
  });

  it("starts the film embed on the first click and moves focus to it", () => {
    const player = readFileSync(new URL("../public/scripts/films.js", import.meta.url), "utf8");
    assert.match(player, /autoplay=1/);
    assert.match(player, /frame\.focus\(\)/);
    assert.match(player, /youtube-nocookie\.com\/embed\//);
  });

  it("gives form borders enough contrast and drops the fixed page background", () => {
    const css = readFileSync(new URL("../public/site.css", import.meta.url), "utf8");
    assert.match(css, /--line-strong:\s*#647c9c/);
    assert.match(css, /--warm:\s*#c6a36a/);
    assert.equal(css.includes("background-attachment"), false);
    assert.ok(contrast(hex("#647c9c"), hex("#0c1220")) >= 3);
  });

  it("does not put an email address in the site source", () => {
    const roots = ["src", "public", "functions"];
    const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
    const hits: string[] = [];
    for (const root of roots) walk(root, hits, email);
    assert.deepEqual(hits, []);
  });
});

function hex(value: string): [number, number, number] {
  return [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)];
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum = (rgb: [number, number, number]) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  const hi = Math.max(lum(a), lum(b));
  const lo = Math.min(lum(a), lum(b));
  return (hi + 0.05) / (lo + 0.05);
}

function walk(dir: string, hits: string[], email: RegExp): void {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      walk(path, hits, email);
      continue;
    }
    if (!/\.(astro|css|html|js|json|jsonc|md|mjs|svg|ts|txt)$/.test(name) && name !== "_headers") continue;
    const text = readFileSync(path, "utf8");
    if (email.test(text)) hits.push(path);
  }
}
