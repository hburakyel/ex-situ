import type { Metadata } from "next"
import FeedClient from "@/components/minimal/feed-client"
import { fetchArcTotals, findGroup, groupByInstitution, groupByPlace } from "@/lib/arc-index"
import { MAP_DEFAULT_TITLE, mapPreviewImage, mapTitle, withSiteName, SITE_PREVIEW_IMAGE } from "@/lib/map-title"
import { slugify } from "@/lib/slug"

export const dynamic = "force-dynamic"

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:1337/api").replace("localhost", "127.0.0.1")

// Opening the home page shows a random origin country (every country with at least
// 20 objects and an image is equally likely). The logo reloads it, so it picks again.
async function randomCountry(): Promise<string> {
  try {
    const res = await fetch(`${API_BASE}/museum-objects/geospatial?zoom=1`, { cache: "no-store" })
    const rows: { place_name: string; object_count: number; sample_img_url: string | null }[] = (await res.json()).data ?? []
    const m = new Map<string, { n: number; img: boolean }>()
    for (const r of rows) {
      const e = m.get(r.place_name) ?? { n: 0, img: false }
      e.n += r.object_count
      e.img = e.img || !!r.sample_img_url
      m.set(r.place_name, e)
    }
    const pool = [...m.entries()].filter(([, e]) => e.n >= 20 && e.img).map(([name]) => name)
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)]
  } catch {}
  return "Cyprus"
}

type Params = { [key: string]: string | string[] | undefined }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

function names(related: { name: string }[], max = 3) {
  const shown = related.slice(0, max).map((r) => r.name)
  return related.length > max ? `${shown.join(", ")} +${related.length - max}` : shown.join(", ")
}

// A page's openGraph replaces the layout's entirely, so each block is written out in full.
function pageMetadata(o: {
  title: string
  description?: string
  canonical: string
  image: { url: string; width: number; height: number; alt: string }
  robots?: Metadata["robots"]
}): Metadata {
  return {
    title: { absolute: o.title },
    ...(o.description ? { description: o.description } : {}),
    alternates: { canonical: o.canonical },
    ...(o.robots ? { robots: o.robots } : {}),
    openGraph: { title: o.title, ...(o.description ? { description: o.description } : {}), url: o.canonical, siteName: MAP_DEFAULT_TITLE, type: "website", images: [o.image] },
    twitter: { card: "summary_large_image", title: o.title, ...(o.description ? { description: o.description } : {}), images: [o.image.url] },
  }
}

// The permanent pages are /place/<slug> and /collection/<slug>; the home page with a
// place or museum picked previews like them but points search engines there.
export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }): Promise<Metadata> {
  const p = await searchParams
  const place = one(p.place)
  const site = one(p.site)
  const institution = one(p.institution)
  if (!place && !institution) {
    return pageMetadata({ title: MAP_DEFAULT_TITLE, canonical: "/", image: SITE_PREVIEW_IMAGE })
  }

  const arcs = await fetchArcTotals()
  const group = place ? findGroup(groupByPlace(arcs), place) : findGroup(groupByInstitution(arcs), institution!)
  if (!group) return { robots: { index: false } }

  const narrowed = !!site || !!(place && institution)
  const view = place ? { place: group.name, site, institution } : { institution: group.name }
  const title = withSiteName(mapTitle(view)!)
  const description = `${group.count.toLocaleString("en-US")} artifacts · ${names(group.related)}`
  const image = mapPreviewImage(view)
  const canonical = place ? `/place/${slugify(group.name)}` : `/collection/${slugify(group.name)}`
  return pageMetadata({ title, description, canonical, image, robots: narrowed ? { index: false, follow: true } : undefined })
}

export default async function HomePage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams
  return (
    <FeedClient
      country={one(p.place) ?? (one(p.institution) || one(p.all) === "1" ? null : await randomCountry())}
      site={one(p.site)}
      institution={one(p.institution)}
      era={one(p.era)}
      migration={one(p.migration)}
      search={one(p.search) === "1"}
      view={one(p.view) === "rows" || one(p.view) === "grid" || one(p.view) === "group" || one(p.view) === "list" ? (one(p.view) as "rows" | "grid" | "group" | "list") : "column"}
    />
  )
}
