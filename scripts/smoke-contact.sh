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

for path in / /writing /writing/control-debt-2027 /films /research /contact /robots.txt /sitemap.xml /favicon.svg /site.css /og.png /favicon-32.png /thumbs/MpEOvChzfmg-640.webp /scripts/films.js; do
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

home="$(curl -fsS "$BASE/")"
grep -q "This site is built to house a few of my personal interests and creative outputs—with emphasis on space, AI, and the long-term future of mankind." <<<"$home"
grep -q "<h1>Singularity Sidebar</h1>" <<<"$home"
grep -q "<title>Singularity Sidebar</title>" <<<"$home"
grep -q 'class="brand"' <<<"$home"
grep -q 'brand-lead">Peter J. Hill <span class="brand-sep" aria-hidden="true">|</span>' <<<"$home"
grep -q 'class="brand-rest">Singularity Sidebar</span>' <<<"$home"
grep -q ">Interests</h2>" <<<"$home"
grep -q "Space exploration and the space economy" <<<"$home"
grep -q "AI and superintelligence" <<<"$home"
grep -q "Hard science fiction" <<<"$home"
grep -q "Information security and technology risk" <<<"$home"
grep -q "Linux and open source" <<<"$home"
grep -q "Finance and economics" <<<"$home"
grep -q "Classical music" <<<"$home"
grep -q ">Health<" <<<"$home"
grep -q ">On this site</h2>" <<<"$home"
grep -q 'href="/writing"' <<<"$home"
grep -q 'href="/films"' <<<"$home"
grep -q 'href="/research"' <<<"$home"
grep -q ">Elsewhere</h2>" <<<"$home"
grep -q "The Cost Curve That Changes Everything" <<<"$home"
grep -q "/thumbs/MpEOvChzfmg.webp" <<<"$home"
grep -q "/thumbs/MpEOvChzfmg-640.webp 640w" <<<"$home"
if grep -q "<h2>Links</h2>" <<<"$home"; then
  echo "home page still uses the Links heading" >&2
  exit 1
fi
if grep -q "TODO" <<<"$home"; then
  echo "home page still shows a TODO" >&2
  exit 1
fi
grep -q "https://x.com/peterjhill" <<<"$home"
grep -q "The Civilization Curve" <<<"$home"
films="$(curl -fsS "$BASE/films")"
grep -q "Not affiliated with Anthropic." <<<"$films"
grep -q ">AI-generated<" <<<"$films"
grep -q "Humans In the Loop (featuring Claudia)" <<<"$films"
grep -q "The Cost Curve That Changes Everything" <<<"$films"
grep -q 'alt=""' <<<"$films"
grep -q "/thumbs/j_5cdwIFM4U-640.webp 640w" <<<"$films"
grep -q ">Music videos</h2>" <<<"$films"
if grep -E -q "i\\.ytimg\\.com|youtube-nocookie|img\\.youtube\\.com|googlevideo\\.com" <<<"$films"; then
  echo "films page references YouTube media before a click" >&2
  exit 1
fi
grep -q "/thumbs/j_5cdwIFM4U.webp" <<<"$films"
if grep -q "<iframe" <<<"$films"; then
  echo "films page embedded a frame before a click" >&2
  exit 1
fi
player="$(curl -fsS "$BASE/scripts/films.js")"
grep -q "autoplay=1" <<<"$player"
grep -q "frame.focus" <<<"$player"
grep -q "youtube-nocookie.com/embed/" <<<"$player"
research="$(curl -fsS "$BASE/research")"
grep -q "Citizen-science astronomy work, coming soon." <<<"$research"
grep -q 'class="todo"' <<<"$research"
if grep -q "Publications" <<<"$research"; then
  echo "research page shows Publications with no entries" >&2
  exit 1
fi
if grep -q "No publications yet." <<<"$research"; then
  echo "research page still uses the plain empty line" >&2
  exit 1
fi
contact="$(curl -fsS "$BASE/contact")"
grep -q "https://challenges.cloudflare.com/turnstile/v0/api.js" <<<"$contact"
grep -q "All fields are required." <<<"$contact"
if grep -q ">Required<" <<<"$contact"; then
  echo "contact form still repeats Required on each label" >&2
  exit 1
fi
writing="$(curl -fsS "$BASE/writing")"
grep -q "<h1>Writing</h1>" <<<"$writing"
grep -q "10 Control Failures Every Company Hits When Moving From Chatbots to Agent Teams" <<<"$writing"
grep -q "Control Debt 2027: what happens when controls built for chatbots meet AI agent teams" <<<"$writing"
grep -q "2027-01-05" <<<"$writing"
grep -q 'href="/writing/control-debt-2027"' <<<"$writing"
essay="$(curl -fsS "$BASE/writing/control-debt-2027")"
grep -q "10 Control Failures Every Company Hits When Moving From Chatbots to Agent Teams" <<<"$essay"
grep -q "Disclaimer — opinions my own." <<<"$essay"
grep -q "Fiction notice." <<<"$essay"
grep -q "Meridian Logistics &amp; Cold-Chain Systems is fictional." <<<"$essay"
grep -q 'href="/contact"' <<<"$essay"
grep -q "Opinions my own." <<<"$essay"
grep -q 'property="og:type" content="article"' <<<"$essay"
grep -q 'href="/writing"' <<<"$essay"
grep -q "<table" <<<"$essay"
slash="$(curl -sS -o /dev/null -w "%{http_code} %{redirect_url}" "$BASE/writing/control-debt-2027/")"
case "$slash" in
  "200 "*) ;;
  301*|302*|307*|308*)
    curl -fsS -o /dev/null "$BASE/writing/control-debt-2027/"
    ;;
  *)
    echo "trailing slash essay URL returned $slash" >&2
    exit 1
    ;;
esac
curl -fsS "$BASE/sitemap.xml" | grep -q "https://www.hill.us.org/writing<"
curl -fsS "$BASE/sitemap.xml" | grep -q "https://www.hill.us.org/writing/control-debt-2027<"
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
