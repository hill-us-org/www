# Peter J. Hill

Personal site for [www.hill.us.org](https://www.hill.us.org). It is a static [Astro](https://astro.build) site on Cloudflare Pages, with a contact form implemented as a Pages Function.

The site is a link hub that can grow. Pages today: home, films and music videos, research, and contact. There is no analytics, no third-party tracker, and no cookie banner.

## Content rules

Do not invent facts about Peter. Where copy is still missing, the page shows a TODO or a “coming soon” placeholder.

- Do not name an employer, a bank, or any other organization he works for.
- Do not add a home address, phone number, or details about family or children.
- Do not add politics, religion, or culture-war content.
- Do not add a biography, credentials, numbers, or projects until Peter writes them.
- The contact form must never contain his email address. The inbox, the From address, and API keys come only from Cloudflare environment variables.

## Repository structure

| Path | Purpose |
| --- | --- |
| `src/pages/` | Routes: home, films, research, contact, 404, sitemap |
| `src/data/profile.ts` | The one-line home description, also used as the home page meta description |
| `src/data/videos.ts` | Civilization Curve videos. Set `aiGenerated` on AI music videos |
| `src/data/publications.ts` | Publication list. Append an entry when Peter has one, including an optional Zenodo URL |
| `src/data/site.ts` | Name, canonical URL, X and YouTube links, navigation |
| `src/layouts/Base.astro` | Document head, header, footer |
| `public/site.css` | All styling. The site is dark (`color-scheme: dark`). Stars are `public/stars.svg` and `public/glints.svg`. On wide screens they are dimmer behind the text column. A slow twinkle stops under `prefers-reduced-motion` |
| `public/scripts/` | Contact-form and click-to-load video behavior. External files, so the Content Security Policy does not need inline scripts |
| `public/thumbs/` | Film stills. Refresh with `npm run thumbs` (not part of the Cloudflare build) |
| `public/_headers` | Security headers for static files |
| `public/robots.txt` | Crawler rules and sitemap URL |
| `functions/api/contact.ts` | Contact form endpoint |
| `functions/_middleware.ts` | Security headers on function responses, and HSTS removed for localhost |
| `functions/lib/` | Validation, Resend payload, header policy |

`npm run dev` (`astro dev`) serves the pages only. The contact function runs under `wrangler pages dev`, not under the Astro dev server.

## Local development

Requires Node.js 22 (see `.node-version`).

```bash
npm install
cp .env.example .env
cp .dev.vars.example .dev.vars
npm test
npm run build
npm run pages:dev
```

In another terminal, with the Pages dev server on port 8788:

```bash
npm run smoke
```

`.env` supplies the public Turnstile test site key at build time. `.dev.vars` supplies local function values and sets `CONTACT_DRY_RUN=true`, so a successful form post does not call Resend. Neither file is committed. The dummy values in the examples are Cloudflare’s published Turnstile test keys and `recipient@example.com`. Do not use the test keys in production; the function rejects those secrets when the host is not localhost.

`npm run build` also succeeds with no environment variables. The contact page then says the form is not set up yet.

## Cloudflare Pages

Create a Pages project connected to this GitHub repository. When Cloudflare offers to move DNS or change nameservers, decline. DNS stays at Gandi.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | Astro |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | repository root (leave blank) |
| Node.js | 22, from `.node-version`. Optional dashboard variable: `NODE_VERSION` = `22` |
| Preview deployments | On, so pull requests get a `pages.dev` preview |
| Functions | `functions/` at the repository root. Pages detects this; there is no extra build step |

Custom domain: add `www.hill.us.org`. Copy the `pages.dev` hostname Cloudflare shows and publish it at Gandi (below). HTTPS is provisioned by Cloudflare after the CNAME is visible.

The `pages.dev` hostnames send `X-Robots-Tag: noindex`. `www.hill.us.org` does not.

## Environment variables and secrets

Set these for **Production and Preview**. A plain variable is visible in the dashboard and is available to the build. A secret is encrypted; the function reads it at runtime. Do not prefix secrets with `PUBLIC_`. Astro copies `PUBLIC_` variables into the static pages.

| Name | Kind | When it is read | Value |
| --- | --- | --- | --- |
| `PUBLIC_TURNSTILE_SITE_KEY` | Plain variable | Build. Changing it requires a new deployment | Turnstile site key for the widget. Public by design |
| `TURNSTILE_SECRET_KEY` | Secret | Runtime | Turnstile secret key |
| `RESEND_API_KEY` | Secret | Runtime | Resend API key |
| `CONTACT_TO_EMAIL` | Secret | Runtime | Inbox that should receive messages |
| `CONTACT_FROM_EMAIL` | Secret | Runtime | `Website contact form <noreply@notify.hill.us.org>` |
| `CONTACT_DRY_RUN` | Do not set | Runtime | If this is `true` on a public host, the function refuses to send and returns an error. Local testing only |

No other variables are required. There is no analytics key.

### Turnstile

In the Cloudflare dashboard, open Turnstile and add a widget:

1. Widget mode: Managed.
2. Hostname: `www.hill.us.org`.
3. For a pull-request preview, add that preview’s hostname too, or the spam check on the preview fails closed.
4. Put the site key in `PUBLIC_TURNSTILE_SITE_KEY` and the secret in `TURNSTILE_SECRET_KEY`.
5. Retry the deployment so the site key is baked into the contact page.

The widget loads `https://challenges.cloudflare.com`. The function verifies the token with `https://challenges.cloudflare.com/turnstile/v0/siteverify`. Tokens are single-use and expire after five minutes.

### What the form does

The form is a normal `POST` to `/api/contact`. With JavaScript, the page shows success or an error without navigating. Without the site’s script, the browser still posts the form and the function returns an HTML result page. Turnstile itself needs its script; with JavaScript disabled entirely, the function rejects the post because there is no token.

The function checks the content type and size, requires the `Origin` or `Referer` host to match the request host, limits each isolate to 20 posts from one IP per 10 minutes, rejects control characters and over-long fields, and discards submissions that fill the honeypot field `hp_field` (the response looks like success, and no email is sent). A real send uses the Resend API. The visitor’s address is the Reply-To. It is not copied into the page, the script, or the response.

Open and click tracking on the sending domain stay off, so message bodies do not gain a tracking pixel.

## Email

Provider: [Resend](https://resend.com). Checked 16 December 2026 against [Resend’s pricing note](https://resend.com/docs/knowledge-base/what-is-resend-pricing) and [quota note](https://resend.com/docs/knowledge-base/account-quotas-and-limits).

The free plan is $0 per month, 3,000 transactional emails per month, 100 per day, and up to 3 verified domains. There is no overage on the free plan; sending stops at the quota. Confirm the current numbers at [resend.com/pricing](https://resend.com/pricing) before relying on them. A personal contact form is inside that quota.

Resend was chosen because the free tier covers low volume, the API is a single HTTPS request from a Pages Function, and a sending subdomain can be verified with DNS records at Gandi. The domain’s DNS does not move to Cloudflare, and nothing is added to the apex mail records.

### Account setup

1. Create a Resend account.
2. Add the domain `notify.hill.us.org`. Do not add the root domain `hill.us.org`.
3. Choose the region closest to you. The bounce host, if Resend shows an MX record, uses that region (`us-east-1`, `eu-west-1`, `ap-northeast-1`, or `sa-east-1`).
4. Leave the return-path label at the default `send`.
5. Turn off open tracking and click tracking.
6. Publish the DNS records from the domain’s Records tab at Gandi. Use the set Resend shows, described below.
7. Wait until the domain is verified. Resend says this is often about 15 minutes and can take up to 72 hours. Use “Restart verification” if it is still pending after the records are visible.
8. Create an API key that can send. If the key can be limited to `notify.hill.us.org`, do that.
9. Set `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, and `CONTACT_FROM_EMAIL` in Cloudflare, then send a message from the live form.

The From address has to be on the verified domain. `CONTACT_FROM_EMAIL` must be:

```text
Website contact form <noreply@notify.hill.us.org>
```

The function rejects a From address at `@hill.us.org`, so a mis-set variable cannot send as the root domain.

## DNS at Gandi

DNS stays on Gandi LiveDNS. Add only the records below. In Gandi the zone is `hill.us.org`, so the name is the relative label (`www`, not `www.hill.us.org`). If a target gains a `.hill.us.org` suffix, edit it and add a trailing dot so Gandi treats it as a fully qualified name. TTL can be 3600 or Gandi’s default.

### www

| Type | Name | Value |
| --- | --- | --- |
| CNAME | `www` | The `pages.dev` hostname shown in Cloudflare Pages when you add the custom domain `www.hill.us.org`. It looks like `<project>.pages.dev`. |

If a `www` record already exists, change that record only.

The site is canonical on `www`. Leave the apex records alone.

### Sending subdomain `notify.hill.us.org`

Resend generates the DKIM value, and a domain added after August 2026 may get CNAME records instead of an MX and SPF TXT. The [Resend domain docs](https://resend.com/docs/add-a-domain) and the [verification note](https://resend.com/docs/knowledge-base/what-if-my-domain-is-not-verifying) say to copy the Records tab exactly. Names in that tab are relative to `notify.hill.us.org`. In Gandi, append `.notify` as shown here.

Add **one** of the two sets, matching the Records tab. Do not add both. Skip any record labeled Tracking (often a `links` CNAME). Tracking stays off, so that record is not required.

**If the Records tab shows a TXT and an MX record:**

| Purpose | Type | Name | Value |
| --- | --- | --- | --- |
| DKIM | TXT | `resend._domainkey.notify` | The full value from Resend, starting with `p=`. Copy it whole, with no extra quotes or spaces |
| SPF | TXT | `send.notify` | `v=spf1 include:amazonses.com ~all` |
| Bounces | MX | `send.notify` | `feedback-smtp.<region>.amazonses.com` with priority `10`. `<region>` is the region shown by Resend |

**If the Records tab shows CNAME records instead:**

| Purpose | Type | Name | Value |
| --- | --- | --- | --- |
| DKIM | TXT | `resend._domainkey.notify` | The full `p=` value from Resend |
| Return-path | CNAME | `send.notify` | The target shown for `send` |
| Return-path | CNAME | `rsend.notify` | The target shown for `rsend` |

A CNAME cannot share its name with any other record. These names are new.

### Records that stay as they are

None of the existing mail setup changes. Do not edit, replace, or delete:

- The Gandi LiveDNS nameservers, or DNSSEC
- Apex address records (A, AAAA, ALIAS, or CNAME)
- Proton Mail MX records
- The apex SPF TXT record
- Proton’s existing DKIM records
- The apex DMARC record at `_dmarc`
- The `mta-sts` hostname, any `_mta-sts` TXT record, and the MTA-STS policy served from the separate `hill-us-org/mta-sts` repository at `mta-sts.hill.us.org`

Do not add `_dmarc.notify`. The apex DMARC policy already covers subdomains. Mail from `notify.hill.us.org` is meant to pass that policy with its own aligned SPF and DKIM, not by weakening DMARC.

Do not enable Cloudflare Email Routing, and do not add `hill.us.org` itself in Resend. New records are `www` plus names that end in `.notify`.

## Security headers

`public/_headers` sets `Content-Security-Policy`, `Strict-Transport-Security` (`max-age=15552000`, no `includeSubDomains`, no preload), `Referrer-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection: 0`, and a locked-down `Permissions-Policy` on static responses.

`includeSubDomains` is omitted so the header, which this host sends for `www`, is not written in a form that would cover other names if it were ever served from the apex. Mail and `mta-sts` are untouched either way.

The CSP allows the site’s own scripts and styles, Turnstile at `https://challenges.cloudflare.com`, and click-to-load YouTube frames at `https://www.youtube-nocookie.com`. There is no `unsafe-inline`. Pages Functions do not receive `_headers`, so `functions/_middleware.ts` sets the same policy on those responses and strips `Strict-Transport-Security` when the host is localhost, so local `wrangler pages dev` does not pin the browser to HTTPS.
