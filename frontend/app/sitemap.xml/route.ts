import { siteUrl } from '@/lib/site'
import { objectSitemapCount } from '@/lib/entity-data'

// The sitemap index: Next.js writes the files under /sitemap/[id].xml but no index for them.
export const revalidate = 86400

export async function GET() {
  const files = (await objectSitemapCount()) + 1
  const entries = Array.from({ length: files }, (_, id) => `<sitemap><loc>${siteUrl(`/sitemap/${id}.xml`)}</loc></sitemap>`)
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</sitemapindex>\n`
  return new Response(body, { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' } })
}
