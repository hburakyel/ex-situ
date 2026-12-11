// The map with nothing picked: the title search results, tabs and link previews show.
export const MAP_DEFAULT_TITLE = "exsitu"

// A picked view's title in tabs, search results and link previews: "Palestine — exsitu".
export const withSiteName = (title: string) => `${title} — ${MAP_DEFAULT_TITLE}`

// Link-preview image for pages without a preview of their own.
export const SITE_PREVIEW_IMAGE = {
  url: "/og-image.jpg?v=2",
  width: 1200,
  height: 630,
  alt: "exsitu and a collage of artifacts from The Metropolitan Museum of Art",
}

// For a link to one artifact with no image of its own, where a grid of other objects would read
// as that artifact's: the world map with its arcs (public/og-arcs.jpg, a screenshot of /map with
// the panels hidden).
export const ARCS_PREVIEW_IMAGE = {
  url: "/og-arcs.jpg",
  width: 1200,
  height: 630,
  alt: "Arcs from places of origin to the institutions that hold the artifacts today",
}

// Link-preview image for a place or museum view: its objects as a grid (app/og/route.tsx).
export function mapPreviewImage(view: { place?: string; site?: string; precise?: string; institution?: string }) {
  const params = new URLSearchParams({ v: "2" })
  for (const [key, value] of Object.entries(view)) if (value) params.set(key, value)
  const title = mapTitle(view)
  return { url: `/og?${params}`, width: 1200, height: 630, alt: title ? `Artifacts from ${title}` : SITE_PREVIEW_IMAGE.alt }
}

// Browser tab / share title for a map view. Used for the server-rendered metadata
// (app/page.tsx).
export function mapTitle({ place, site, precise, institution }: {
  place?: string | null
  site?: string | null
  precise?: string | null
  institution?: string | null
}): string | null {
  // Several picked sites are joined with "|"; the country names them better.
  const oneSite = site && !site.includes("|") ? site : null
  const from = (oneSite && precise) || oneSite || place
  if (from && institution) return `${from} · ${institution}`
  return from || institution || null
}
