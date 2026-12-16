export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export const HSTS = "max-age=15552000";

export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=()";

export function applySecurityHeaders(headers: Headers, request: Request): void {
  const hostname = hostnameOf(request.headers.get("Host"));
  const local = isLocalHostname(hostname);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", PERMISSIONS_POLICY);
  headers.set("X-XSS-Protection", "0");
  headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);

  if (local) headers.delete("Strict-Transport-Security");
  else headers.set("Strict-Transport-Security", HSTS);

  if (hostname === "pages.dev" || hostname.endsWith(".pages.dev")) {
    headers.set("X-Robots-Tag", "noindex");
  }
}

export function hostnameOf(hostHeader: string | null): string {
  const host = (hostHeader ?? "").trim().toLowerCase();
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    return end === -1 ? host : host.slice(1, end);
  }
  return host.split(":")[0] ?? "";
}

export function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}
