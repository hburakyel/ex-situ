# Domain migration: exsitu.app → exsitu.org

**Decision.** `https://exsitu.org` is the canonical address (pages, API, MCP, sitemap, Linked Art URIs).
`exsitu.app` is never taken down: existing links, connector configs and API clients keep working.

This file has three parts: the audit of the repository, the design (what redirects and what does not), and
a runbook for the owner. The runbook is deliberately generic: no server names, no paths, no credentials
(the repository is public). Fill in the server specifics from your own notes.

---

## 1. Audit

Searched the whole tracked repository for `exsitu.app`, `www.exsitu`, `stats.exsitu` and other hardcoded
absolute URLs: frontend, backend, etl, docs, README, scripts, `.github`, `public/`, `robots.ts`, `sitemap.ts`,
MCP route and `lib/mcp/`, i18n files, tests, env examples, `next.config.js`, CSP, middleware.
Classes: **(a)** changed in this branch, **(b)** stays, **(c)** lives on the server or an outside service.

| Area | Hits | Class | Action |
|---|---|---|---|
| Canonical, `og:url`, `metadataBase`, JSON-LD `WebSite.url` (`app/layout.tsx`) | 3 | a | Now `SITE_URL` from `frontend/lib/site.ts` |
| `app/sitemap.ts`, `app/robots.ts` (sitemap line) | 2 | a | `SITE_URL` |
| Research page canonicals (`research/arc`, `research/collection`) | 2 | a | `SITE_URL` |
| Artifact page `SITE_URL` (`app/artifact/[id]`), `lib/cite.ts`, `lib/correction-link.ts`, MCP route (`ex_situ_page`, `map_url`) | 4 local constants | a | One shared constant; default `https://exsitu.org`, still overridable by `NEXT_PUBLIC_SITE_URL` |
| Object-panel export text (`source:`, `Platform:`, `API:`) | 3 | a | `SITE_URL` / `SITE_HOST` |
| `components/faceted-filter.tsx` fetched `https://www.exsitu.app/api/stats` (a cross-origin call that the CSP `connect-src 'self'` would block once the site lives on another host) | 1 | a | Relative `/api/stats` |
| `next.config.js` API CORS header: single origin from `NEXT_PUBLIC_SITE_URL` | 1 | a | One rule per allowed origin (exsitu.org, www.exsitu.org, exsitu.app, www.exsitu.app, plus localhost in dev); echoes the caller's origin, `Vary: Origin` |
| `backend/config/middlewares.js` Strapi CORS (all four hosts already listed, commit beb9fdd) | 4 | b | Unchanged: both hosts must stay allowed for as long as .app answers |
| OG image credit line (`app/og/route.tsx`), User-Agent strings (geocode, img proxy, og, backend scripts, 14 ETL scripts), `scripts/release/export_release.py` default API, Strapi ReviewQueue link | ~25 | a | `exsitu.org`. Identification strings, harmless either way; unified so logs show one address |
| `LICENSE` copyright line URL | 1 | a | `exsitu.org` |
| README link and API examples, `docs/API.md` base URL, `docs/ANALYTICS.md`, `frontend/.env.example`, CI `NEXT_PUBLIC_API_BASE_URL` for the build | 9 | a | `exsitu.org`; API.md says .app keeps answering |
| Live-test command in `CLAUDE.md` (local file, not tracked) | 1 | a | Changed locally to .org; not part of the commit |
| Tests: `cite.test.ts` expectation, integration-test comments | 3 | a | .org |
| Design-system token comment `@see https://exsitu.app/design` | 1 | a | .org (the page does not exist yet; comment only) |
| `stats.exsitu.app` (Umami) | 0 in repo (comes from env `NEXT_PUBLIC_UMAMI_SRC`) | b / c | Stays on .app for now. It needs no change for the move (only the tracker script, a cross-origin request allowed by CSP from the env value). Moving it to `stats.exsitu.org` is optional and separate |
| `NEXT_PUBLIC_UMAMI_DOMAINS` (build-time env on the server) | env | c | Must become `exsitu.org` (and www if you want), see runbook |
| `NEXT_PUBLIC_SITE_URL`, `PUBLIC_URL`, `FRONTEND_URL` (server env) | env | c | If any is set to the .app address, the code default is overridden: check and change |
| nginx server blocks, TLS certificate, cache zone | server | c | Runbook §3 |
| Image proxy paths (`/api/proxy/img`), map assets, `basemap-global.pmtiles`, `country-labels.geojson` | all relative | b | No absolute URLs anywhere; nothing to change in the repo |
| `public/`, manifest, i18n JSON, `.github` other than CI | no hits | – | Nothing |

Not found anywhere in the repo: an absolute `exsitu.app` URL in public wording (About, METHODOLOGY, taglines). No editorial text was edited.

### Outside the repo: update by hand (owner)

- **GitHub**: repository website field, description; any pinned issue or release note that links .app. (README is done in this branch.)
- **X, Mastodon, LinkedIn** profile links and pinned posts.
- **Search Console**: new property, sitemap, Change of Address (§3.5).
- **Umami**: site settings → domain `exsitu.org`.
- **MCP connector**: any custom connector or registry listing that stores the endpoint URL (claude.ai custom connector, other clients). They keep working on .app; update them when convenient to `https://exsitu.org/api/proxy/mcp`.
- **Dataset releases** (`scripts/release/export_release.py`), Zenodo or other DOI metadata, if any: future releases say .org; published ones cannot change, the .app link in them still resolves.
- **Museum outreach emails already sent**: leave them; the .app link resolves. Future mails use .org. If an institution allowlisted the old User-Agent string (which contained `exsitu.app`), tell them the address changed.
- **Istanbul HKS residency application**: leave the .app link as submitted. It must keep resolving until you say otherwise. It will 301 to exsitu.org (see risk in §2).
- Email addresses or other DNS records on .app (MX/SPF) stay as they are; the redirect design only touches web traffic.
- **Domain registration**: keep exsitu.app registered with auto-renew, indefinitely. It carries the HKS link and the MCP/API compatibility.

---

## 2. Design

### Per path decision

| Request | On exsitu.app / www.exsitu.app | On www.exsitu.org | On exsitu.org |
|---|---|---|---|
| Pages, sitemap, robots, static, `/og`, `GET`/`HEAD` | **301** → `https://exsitu.org$request_uri` (same path and query) | **301** → apex | served |
| Pages with another method (`POST` etc.; not used by pages) | **308** (method kept) | **308** | served |
| **`/api/*`, including `/api/proxy/mcp` and `/api/proxy/img`** | **served directly, no redirect**, same upstream and same config as .org | 301 → apex only for GET/HEAD; 308 for the rest | served |

Why `/api/*` is not redirected:

- MCP is `POST` (streamable HTTP). A 301/302 makes many HTTP clients turn the POST into a GET and fail; a 308 would keep the method, but clients differ in whether they follow redirects on POST at all, whether they re-send auth/headers, and connector UIs store the URL as the server's identity. "Works indefinitely, no client change" is only guaranteed by answering on the old host.
- Browser `fetch` from a page on .app with a redirected preflight fails (a CORS preflight must not redirect), so any site or script still calling `https://exsitu.app/api/...` would break.
- Direct serving costs nothing: the app does not depend on its host name. Responses already say `.org` where they print URLs (MCP `ex_situ_page`, `map_url`), so clients are nudged to the new address without breaking.
- Optional, later: `X-Robots-Tag: noindex` on .app `/api/` responses (robots.txt already disallows `/api/`).

`www.exsitu.org` → apex is a plain 301 for pages. For `/api/` on www.exsitu.org, treat it like .app (serve directly) if you want zero risk for clients that guessed the www host; the runbook does so.

### CORS (all layers)

- Strapi (`backend/config/middlewares.js`): lists exsitu.app, www.exsitu.app, exsitu.org, www.exsitu.org (already deployed or deployable from main).
- Next (`frontend/next.config.js`): `/api/*` echoes the request's `Origin` if it is one of those four (plus `NEXT_PUBLIC_SITE_URL`, plus localhost in dev). Unknown origins get no CORS header. Verified locally with `next start`.
- Keep both lists in step when adding hosts. Remove .app only when .app itself is removed (never planned).

### Canonical set

One constant, `frontend/lib/site.ts` → `SITE_URL` (default `https://exsitu.org`, override by `NEXT_PUBLIC_SITE_URL`, read at build time). The branches `single-pages-og` and `linked-art-api` should import it rather than define their own; the Linked Art id scheme in the backend already uses `https://exsitu.org/...`.

### Risks

- **HKS link**: `https://exsitu.app` will 301 to exsitu.org. A reviewer lands on the right site, but the address bar changes. If you want the .app address to stay visible during the review window, skip step 4b (the page redirects) until HKS is decided: canonical tags already point at .org, so search engines still consolidate. Cost: duplicate pages on two hosts for that time. Your call; the runbook marks the step.
- **MCP clients**: unaffected if §3 step 4a is done (served directly). The failure mode to avoid is putting a blanket `return 301` on the .app server block: test with the MCP `initialize` POST on both hosts (§4) before and after.
- **Server env overrides**: `NEXT_PUBLIC_SITE_URL` or `NEXT_PUBLIC_UMAMI_DOMAINS` set to .app on the server win over the new defaults, and they are baked in at build time: check before building, or canonical tags stay .app.
- **Redirect loop**: avoid by deploying the new frontend (canonical = .org, still no redirects) before the nginx redirects.
- **TLS**: .org and www.exsitu.org must have a valid certificate before any redirect points at them.
- **Search**: Change of Address needs both properties verified and the 301s live; ranking dips for a few weeks are normal. Keep the redirects permanently.
- **Local `NEXT_PUBLIC_SITE_URL`**: a developer whose `.env` sets it keeps their value; nothing else to do.
- HSTS: the frontend sends `max-age=63072000; includeSubDomains; preload` on every host it serves. Do not submit exsitu.org to the HSTS preload list until the migration is settled.

---

## 3. Runbook (owner, copy-paste; fill in the bracketed values)

Replace `<NGINX_SITE_FILE>` with your site config. Everything below assumes sudo on the server.

### 3.0 Order of operations

1. Baseline and backup (read-only, plus a config copy). **First step.**
2. Certificate for exsitu.org + www.exsitu.org.
3. Backend deploy (required): it carries the CORS commit (beb9fdd) **and** the new `/api/linked-data/*` routes. The frontend build reads `/api/linked-data/object-ids` for the object sitemaps, so the backend must be live and reachable before the frontend is built. Check it first: `curl -s 'http://127.0.0.1:1337/api/linked-data/object-ids?limit=3'` on the server.
4. Frontend deploy of this branch (canonical → .org), with env checked. Verify canonical tags on both hosts.
5. nginx: 5a `/api/` served on every host, 5b page redirects on .app / www, www.exsitu.org → apex.
6. Verification checklist (§4).
7. Search Console (§3.5).
8. Outside-repo updates (§1).

Backend before frontend (the frontend build prerenders research pages from the API), as in the normal deploy.

### 3.1 Baseline and backup (first server step)

Baseline of 2026-12-09 (read-only; the nginx config was copied to a dated backup directory in root's home first): one `server` block serves all four host names with the shared certificate (valid to 2027-02-04, covers all four names); every host answers 200 with no redirects; `location /api` proxies to Strapi and `/api/proxy`, `/api/stats`, `/api/geocode` to Next, so `/api/linked-data/*` reaches Strapi without a new `location`; `NEXT_PUBLIC_SITE_URL` is unset (the new default, https://exsitu.org, applies); no `idle in transaction` sessions; disk 23 percent used; swap about two thirds used during a frontend build.


```bash
# Timestamped copy of the nginx config you are about to change, then confirm it parses.
sudo cp -a <NGINX_SITE_FILE> <NGINX_SITE_FILE>.bak-$(date +%Y%m%d-%H%M)
sudo nginx -t
# What does the server currently set? (look, change nothing)
grep -n -E 'NEXT_PUBLIC_SITE_URL|NEXT_PUBLIC_UMAMI_DOMAINS|PUBLIC_URL|FRONTEND_URL' <frontend .env / pm2 env> <backend .env>
```

Run the §4 checklist once now and save the output: it is your "before" picture (all hosts 200, no redirects).

### 3.2 Certificate

```bash
# exsitu.org and www already answer over TLS; check what the certificate covers and when it expires:
echo | openssl s_client -connect exsitu.org:443 -servername exsitu.org 2>/dev/null | openssl x509 -noout -subject -ext subjectAltName -enddate
echo | openssl s_client -connect www.exsitu.org:443 -servername www.exsitu.org 2>/dev/null | openssl x509 -noout -ext subjectAltName -enddate
# If either name is missing from the certificate, issue one covering all four hosts (keep .app names!):
sudo certbot certonly --nginx --expand -d exsitu.org -d www.exsitu.org -d exsitu.app -d www.exsitu.app
```

Check that DNS has A/AAAA for exsitu.org and www and that CAA (if set) permits your CA.

### 3.3 Frontend env and deploy

Before building:

- `NEXT_PUBLIC_SITE_URL`: unset it, or set `https://exsitu.org`.
- `NEXT_PUBLIC_UMAMI_DOMAINS`: `exsitu.app,exsitu.org`. The baseline found it set to `exsitu.app` only, so visits on exsitu.org were not being counted by Umami. Keep both until the .app redirect is live and the old host no longer serves pages; then `exsitu.org` is enough. It is read at build time: rebuild the frontend after changing it.
- `PUBLIC_URL` / `FRONTEND_URL` (Strapi): the baseline found both at `https://exsitu.app`. They set Strapi's admin and upload URLs, not the public site's canonical address, so they are left alone for the first deploy; change them in a separate step and check `/admin` and an upload URL afterwards (the CORS list already has all four hosts).
- Leave `NEXT_PUBLIC_UMAMI_SRC` on its current stats host.

Then deploy with the usual script (backend first if it changed). After it, both hosts still serve the app with no redirects, but the pages say .org. Check (§4 items 4-5) before moving on.

### 3.4 nginx

Idea: one shared include with the proxy locations (the existing `location /`, the cached `/api/proxy/...` locations, static locations), used by the canonical block. The .app and www blocks include only the `/api/` part so that the API cache, compression and headers behave identically.

```nginx
# (1) Canonical host: your existing server block, with server_name changed to exsitu.org only.
server {
    listen 443 ssl http2;
    server_name exsitu.org;
    # ssl_certificate lines unchanged / new certificate from 3.2
    # ... everything that is there today ...
}

# (2) exsitu.app, www.exsitu.app, www.exsitu.org
server {
    listen 443 ssl http2;
    server_name exsitu.app www.exsitu.app www.exsitu.org;
    # same ssl_certificate lines (certificate must cover all names)

    # 5a. API and MCP: served directly, identical to the canonical block.
    #     Copy the existing /api/ locations here, including the cached /api/proxy/* ones
    #     and proxy_pass / proxy_set_header / timeouts exactly as in block (1);
    #     keep MCP uncached and unbuffered as it is now.
    location /api/ {
        # <same proxy directives as the existing /api/ or location / in block (1)>
        add_header X-Robots-Tag "noindex" always;   # optional
    }

    # 5b. Pages and everything else: permanent redirect, same path and query.
    #     GET/HEAD -> 301; any other method -> 308 so the method is kept.
    location / {
        if ($request_method ~ ^(GET|HEAD)$) {
            return 301 https://exsitu.org$request_uri;
        }
        return 308 https://exsitu.org$request_uri;
    }
}

# (3) Port 80 stays as it is today (redirect to https; keep the ACME location), for all four names.
```

#### Linked-data routes (`/api/linked-data/*`)

New public routes: Linked Art objects, movements (origin → institution Provenance Activities), place records and institution places, Linked Places GeoJSON for places and collections, and `object-ids` for sitemaps (docs/API.md). The existing `location /api` (Strapi) already routes all of them, so the block below is only needed to add a proxy cache;  the Linked Art ids of movements and Place records are these API URLs, so they must answer on the canonical host (`https://exsitu.org/api/linked-data/...`), query strings included, with the query string part of the cache key. They are read-only and change only with an import, and Strapi already sends `Cache-Control: public, max-age=300` and `Access-Control-Allow-Origin: *`. Treat them like the other cached read-only API routes; add them in block (1) and in the `/api/` location of block (2) (same upstream as the existing Strapi routes, same cache zone and keys as the other read-only routes):

```nginx
    location /api/linked-data/ {
        # <same proxy_pass / proxy_set_header / timeouts as the existing Strapi API routes>
        # <same proxy_cache zone, proxy_cache_key and proxy_cache_valid as the other cached read-only routes>
        proxy_cache_valid 200 5m;
        proxy_cache_valid 404 1m;
        # do not strip or add CORS headers here: Strapi sets `Access-Control-Allow-Origin: *`
        add_header X-Cache-Status $upstream_cache_status always;
    }
```

Notes: the movement and place-record routes are read by their query string (`?country=…&site=…`, `?institution=…`), so the cache key must include `$args` (`$scheme$host$request_uri` does). The first request for a large country's place record can take 1 to 3 seconds; the cache absorbs repeats. Objects answer with a `Link: <…/movements/{id}>; rel="related"` header, so nginx must pass upstream response headers through (no `proxy_hide_header Link`).

The Linked Art responses use `application/ld+json` and the GeoJSON ones `application/geo+json`, so check that gzip compression covers those types (`gzip_types application/ld+json application/geo+json application/json;`). `object-ids` answers with up to 50,000 ids per request; the frontend asks for 40,000 once per sitemap file and caches the result for a day, so it needs no special rate rule.

Apply and test:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

If you want the .app address to stay visible during the HKS review, leave out the `location /` redirect of block (2) and instead make block (2) proxy `/` like block (1) until you decide (step 5b postponed). Canonical tags still point to .org. Note that www.exsitu.org must then be redirected on its own (its own block with the same 301/308 rule).

### 3.5 Search Console (owner, browser)

1. Add a **Domain property** `exsitu.org` (DNS TXT verification). Keep the existing `exsitu.app` property (do not delete it; the Change of Address tool needs it).
2. Submit `https://exsitu.org/sitemap.xml` in the .org property.
3. With the 301s live (§4 passes): in the **exsitu.app** property → Settings → **Change of address** → select exsitu.org → validate → submit.
4. Leave the redirects in place permanently; Google asks for at least 180 days.
5. Watch Pages/Indexing for both properties for some weeks; no action expected.

### 3.6 Rollback

- nginx: `sudo cp -a <NGINX_SITE_FILE>.bak-<timestamp> <NGINX_SITE_FILE> && sudo nginx -t && sudo systemctl reload nginx`. All hosts serve the app again (the app does not depend on the host name). Takes seconds; do this first if anything is wrong.
- Frontend: the deploy script keeps the previous build in the alternate dist directory; switching back restores .app canonical tags. Not urgent for nginx rollback since both hosts serve either way.
- Search Console: a Change of Address can be cancelled in the same settings page; nothing is lost while the redirects are removed.
- No data or backend schema is touched by this migration.

---

## 4. Verification checklist

Run before (baseline) and after each step. Expected results are for the final state; with step 5b postponed, ignore the redirect rows.

```bash
# 1. Pages on the old and www hosts redirect (301, same path and query)
curl -sI 'https://exsitu.app/map?place=Egypt' | grep -iE '^(HTTP|location)'
curl -sI 'https://www.exsitu.app/map?place=Egypt' | grep -iE '^(HTTP|location)'
curl -sI 'https://www.exsitu.org/map?place=Egypt' | grep -iE '^(HTTP|location)'
#   expect: HTTP/2 301, location: https://exsitu.org/map?place=Egypt   (each)
curl -sI -X POST 'https://exsitu.app/map' | grep -iE '^(HTTP|location)'     # expect 308 (method kept)

# 2. Canonical host serves pages
curl -sI 'https://exsitu.org/' | grep -iE '^HTTP'                           # 200
curl -sI 'https://exsitu.org/map' | grep -iE '^HTTP'                        # 200

# 3. Canonical tags, og:url and JSON-LD say exsitu.org (on the canonical host)
curl -s https://exsitu.org/ | grep -o -E 'rel="canonical"[^>]*|property="og:url"[^>]*|"url":"https://[^"]*"'
#   expect only https://exsitu.org... (no .app anywhere)
curl -s https://exsitu.org/ | grep -c 'exsitu\.app'                         # expect 0

# 4. robots and sitemap
curl -s https://exsitu.org/robots.txt                                       # Sitemap: https://exsitu.org/sitemap.xml
curl -s https://exsitu.org/sitemap.xml | grep -c '<loc>https://exsitu.org/'  # > 0
curl -s https://exsitu.org/sitemap.xml | grep -c 'exsitu\.app'              # 0

# 5. API serves directly on every host (no redirect)
for h in exsitu.org exsitu.app www.exsitu.app www.exsitu.org; do
  printf '%s  ' $h; curl -s -o /dev/null -w '%{http_code}\n' "https://$h/api/museum-objects/geospatial?zoom=4"
done                                                                        # expect 200 four times

# 5b. Linked data routes (expect 200 on each host; content-type application/ld+json / application/geo+json / application/json)
for h in exsitu.org exsitu.app; do
  curl -s -o /dev/null -w "$h object  %{http_code} %{content_type}\n" "https://$h/api/linked-data/objects/1"
  curl -s -o /dev/null -w "$h place   %{http_code} %{content_type}\n" "https://$h/api/linked-data/places?country=Egypt"
  curl -s -o /dev/null -w "$h ids     %{http_code} %{content_type}\n" "https://$h/api/linked-data/object-ids?limit=3"
done
for r in "movements/1" "place-records?country=Egypt" "place-records?country=Iraq&site=Assur" "institution-places?institution=Vorderasiatisches%20Museum"; do
  curl -s -o /dev/null -w "$r  %{http_code} %{content_type}\n" "https://exsitu.org/api/linked-data/$r"
done                                                                        # expect 200 application/ld+json each (404 only for ids/places the data does not hold)
curl -sI "https://exsitu.org/api/linked-data/objects/1" | grep -i '^link:'   # expect a Link header with rel="related" pointing at /movements/1
curl -s "https://exsitu.org/api/linked-data/movements/1" | grep -o '"moved_from":{[^}]*}'   # id must be the place-records URL on exsitu.org, never exsitu.app
curl -sI "https://exsitu.org/api/linked-data/object-ids?limit=3" | grep -iE '^(cache-control|access-control-allow-origin|x-cache-status)'
#   expect cache-control: public, max-age=300 ; access-control-allow-origin: * ; second call x-cache-status: HIT
curl -s -o /dev/null -w '%{http_code}\n' "https://exsitu.org/api/linked-data/places?country=https://evil.example"   # expect 400

# 5c. Object sitemap files (built from object-ids): the index lists them, and the first one has ~40,000 URLs
curl -s https://exsitu.org/sitemap.xml | grep -c '<loc>'
curl -s https://exsitu.org/sitemap/1.xml | grep -o '<loc>' | wc -l

# 6. CORS preflight from each origin against each host (no redirect, origin echoed back)
for host in exsitu.org exsitu.app; do for origin in https://exsitu.org https://www.exsitu.org https://exsitu.app https://www.exsitu.app; do
  echo "== $origin -> $host"
  curl -s -i -X OPTIONS "https://$host/api/proxy/mcp" -H "Origin: $origin" \
    -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type' \
    | grep -iE '^(HTTP|access-control-allow-origin)'
done; done
#   expect 204 and access-control-allow-origin equal to the origin, every time
curl -s -i -X OPTIONS https://exsitu.org/api/proxy/mcp -H 'Origin: https://evil.example' \
  -H 'Access-Control-Request-Method: POST' | grep -iE '^(HTTP|access-control-allow-origin)'
#   expect no access-control-allow-origin line

# 7. MCP initialize (POST) on both hosts: must answer 200 with an event-stream or JSON body, never 301/302/307/308
for h in exsitu.org exsitu.app; do
  echo "== $h"
  curl -s -i -X POST "https://$h/api/proxy/mcp" \
    -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
    -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"migration-check","version":"1"}}}' \
    | grep -iE '^(HTTP|location|content-type)|serverInfo'
done
# tool call: the returned links should be https://exsitu.org/... on both hosts
curl -s -X POST https://exsitu.app/api/proxy/mcp -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_overview","arguments":{}}}' | grep -o 'https://exsitu\.[a-z]*/[^"]*' | sort -u

# 8. Image proxy on both hosts (use any image URL from a record; the allowed-host rules are unchanged)
curl -sI 'https://exsitu.org/api/proxy/img?url=<encoded image url>' | grep -iE '^(HTTP|content-type|location)'
curl -sI 'https://exsitu.app/api/proxy/img?url=<encoded image url>' | grep -iE '^(HTTP|content-type|location)'
#   expect 200 image/* on both

# 9. Existing test suite against production, both hosts
cd frontend
MCP_URL=https://exsitu.org/api/proxy/mcp API_URL=https://exsitu.org/api pnpm test
MCP_URL=https://exsitu.app/api/proxy/mcp API_URL=https://exsitu.app/api pnpm test

# 10. Certificate and HSTS
curl -sI https://exsitu.org/ | grep -i strict-transport-security
echo | openssl s_client -connect www.exsitu.org:443 -servername www.exsitu.org 2>/dev/null | openssl x509 -noout -enddate
```

Browser checks: open the map on exsitu.org (tiles, labels, arcs, object panel, gallery images), look at the console for CSP or CORS errors, then open `https://exsitu.app` from a private window and confirm it lands on exsitu.org with the same path.
After the Umami change: one page view from exsitu.org shows up in the Umami dashboard.
