// The one place that names the site's canonical address. Everything that prints an
// absolute link (canonical tags, og:url, sitemap, robots, JSON-LD, MCP results, citations)
// imports SITE_URL. Override with NEXT_PUBLIC_SITE_URL (e.g. http://localhost:3000 in dev).
//
// exsitu.app stays reachable (docs/DOMAIN-MIGRATION.md): pages there redirect to this
// address, /api/* is served on both hosts. SITE_ORIGINS lists every host that may call the API
// from a browser during that transition.

export const CANONICAL_SITE_URL = "https://exsitu.org"

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || CANONICAL_SITE_URL).replace(/\/+$/, "")

export const SITE_ORIGINS = [
  "https://exsitu.org",
  "https://www.exsitu.org",
  "https://exsitu.app",
  "https://www.exsitu.app",
]
export const SITE_HOST = new URL(SITE_URL).host

export const siteUrl = (path = "") => `${SITE_URL}${path}`
