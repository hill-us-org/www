#!/usr/bin/env bash
# Exercises the built site and the contact function against wrangler pages dev.
# Usage: bash scripts/smoke-contact.sh [base-url]
set -euo pipefail

BASE="${1:-http://127.0.0.1:8788}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Checking built files for leaked email addresses"
if grep -R -E -n '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' dist \
  --include='*.html' --include='*.js' --include='*.css' --include='*.svg' --include='*.txt' --include='*.xml'; then
  echo "found an email address in dist/" >&2
  exit 1
fi

fetch() {
  curl -sS -o "$TMP/body" -D "$TMP/headers" -w "%{http_code}" "$@"
}

expect() {
  local wanted="$1"
  local got="$2"
  if [[ "$got" != "$wanted" ]]; then
    echo "expected HTTP $wanted, got $got" >&2
    cat "$TMP/headers" "$TMP/body" >&2
    exit 1
  fi
}

for path in / /films /research /contact /robots.txt /sitemap.xml /favicon.svg /site.css /og.png /favicon-32.png; do
  status="$(curl -sS -o /dev/null -w "%{http_code}" "$BASE$path")"
  if [[ "$status" != "200" ]]; then
    echo "$path returned $status" >&2
    exit 1
  fi
done

status="$(curl -sS -o /dev/null -w "%{http_code}" "$BASE/not-a-page")"
if [[ "$status" != "404" ]]; then
  echo "missing page returned $status" >&2
  exit 1
fi

curl -fsS "$BASE/" | grep -q "This site is built to house a few of my personal interests and creative outputs—with emphasis on space, AI, and the long-term future of mankind."
curl -fsS "$BASE/" | grep -q "<h1>Singularity Sidebar</h1>"
curl -fsS "$BASE/" | grep -q "<title>Singularity Sidebar</title>"
curl -fsS "$BASE/" | grep -q 'class="brand"[^>]*>Peter J. Hill | <span class="brand-rest">Singularity Sidebar</span>'
if curl -fsS "$BASE/" | grep -q "TODO"; then
  echo "home page still shows a TODO" >&2
  exit 1
fi
curl -fsS "$BASE/" | grep -q "https://x.com/peterjhill"
curl -fsS "$BASE/" | grep -q "The Civilization Curve"
curl -fsS "$BASE/films" | grep -q "Not affiliated with Anthropic."
curl -fsS "$BASE/films" | grep -q "AI-generated music video"
curl -fsS "$BASE/films" | grep -q "Humans In the Loop (featuring Claudia)"
curl -fsS "$BASE/films" | grep -q "The Cost Curve That Changes Everything"
if curl -fsS "$BASE/films" | grep -q "<iframe"; then
  echo "films page embedded a frame before a click" >&2
  exit 1
fi
if curl -fsS "$BASE/films" | grep -E -q "i\\.ytimg\\.com|youtube-nocookie|img\\.youtube\\.com|googlevideo\\.com"; then
  echo "films page references YouTube media before a click" >&2
  exit 1
fi
curl -fsS "$BASE/films" | grep -q "/thumbs/j_5cdwIFM4U.webp"
curl -fsS "$BASE/research" | grep -q "Citizen-science astronomy work, coming soon."
curl -fsS "$BASE/research" | grep -q "No publications yet."
curl -fsS "$BASE/contact" | grep -q "https://challenges.cloudflare.com/turnstile/v0/api.js"
curl -fsS "$BASE/sitemap.xml" | grep -q "https://www.hill.us.org/films"
curl -fsS "$BASE/robots.txt" | grep -q "Sitemap: https://www.hill.us.org/sitemap.xml"

curl -sSI "$BASE/" > "$TMP/home-headers"
grep -qi "content-security-policy:.*challenges.cloudflare.com" "$TMP/home-headers"
grep -qi "content-security-policy:.*youtube-nocookie.com" "$TMP/home-headers"
grep -qi "referrer-policy: strict-origin-when-cross-origin" "$TMP/home-headers"
grep -qi "x-frame-options: DENY" "$TMP/home-headers"
grep -qi "x-content-type-options: nosniff" "$TMP/home-headers"
if grep -qi "^strict-transport-security:" "$TMP/home-headers"; then
  echo "HSTS was sent to a local host" >&2
  exit 1
fi

ORIGIN=(-H "Origin: ${BASE}" -H "Content-Type: application/x-www-form-urlencoded")

status="$(fetch "$BASE/api/contact" -X POST "${ORIGIN[@]}" -H "Accept: application/json" \
  --data "name=&email=&message=&hp_field=&cf-turnstile-response=")"
expect 400 "$status"
grep -q "Enter your name" "$TMP/body"

status="$(fetch "$BASE/api/contact" -X POST "${ORIGIN[@]}" -H "Accept: application/json" \
  --data-urlencode "name=Ann"$'\n'"Bcc: evil@example.com" \
  --data-urlencode "email=ada@example.com" \
  --data-urlencode "message=Hello from the form test." \
  --data-urlencode "hp_field=" \
  --data-urlencode "cf-turnstile-response=local-test-token")"
expect 400 "$status"

status="$(fetch "$BASE/api/contact" -X POST -H "Origin: https://evil.example" -H "Accept: application/json" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "name=Ada Lovelace" \
  --data-urlencode "email=ada@example.com" \
  --data-urlencode "message=Hello from the form test." \
  --data-urlencode "cf-turnstile-response=local-test-token")"
expect 403 "$status"

status="$(fetch "$BASE/api/contact" -X POST "${ORIGIN[@]}" -H "Accept: application/json" \
  --data-urlencode "name=Ada Lovelace" \
  --data-urlencode "email=ada@example.com" \
  --data-urlencode "message=Hello from the form test." \
  --data-urlencode "hp_field=https://spam.example" \
  --data-urlencode "cf-turnstile-response=local-test-token")"
expect 200 "$status"
grep -q "Your message has been sent." "$TMP/body"
if grep -qi "^x-contact-delivery:" "$TMP/headers"; then
  echo "honeypot submission was treated as a real delivery" >&2
  exit 1
fi

status="$(fetch "$BASE/api/contact" -X POST "${ORIGIN[@]}" -H "Accept: application/json" \
  --data-urlencode "name=Ada Lovelace" \
  --data-urlencode "email=ada@example.com" \
  --data-urlencode "message=Hello from the local dry run." \
  --data-urlencode "hp_field=" \
  --data-urlencode "cf-turnstile-response=local-test-token")"
expect 200 "$status"
grep -q "Your message has been sent." "$TMP/body"
grep -qi "^x-contact-delivery: dry-run" "$TMP/headers"
if grep -E -q '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' "$TMP/body"; then
  echo "JSON response contained an email address" >&2
  exit 1
fi

status="$(fetch "$BASE/api/contact" -X POST "${ORIGIN[@]}" -H "Accept: text/html" \
  --data-urlencode "name=Ada Lovelace" \
  --data-urlencode "email=ada@example.com" \
  --data-urlencode "message=Hello from the local dry run." \
  --data-urlencode "hp_field=" \
  --data-urlencode "cf-turnstile-response=local-test-token")"
expect 200 "$status"
grep -q "Message sent" "$TMP/body"
grep -q "Back to the contact form" "$TMP/body"
grep -qi "content-security-policy" "$TMP/headers"
if grep -E -q '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' "$TMP/body"; then
  echo "HTML response contained an email address" >&2
  exit 1
fi

status="$(fetch "$BASE/api/contact" -H "Accept: application/json")"
expect 405 "$status"

echo "Smoke checks passed"
