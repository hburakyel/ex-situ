// The site's public address: canonical URLs, Open Graph URLs and the sitemap all start here.
// Set NEXT_PUBLIC_SITE_URL to change the domain; no trailing slash.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://exsitu.org").replace(/\/+$/, "")

export const siteUrl = (path = "") => `${SITE_URL}${path}`
