// Server-side reads for the place, collection and object pages (/place, /collection, /object).
import { cache } from "react"
import type { MuseumObject } from "@/types"
import { fetchArcTotals, groupByInstitution, groupByPlace, type Group } from "./arc-index"
import { bySlug } from "./slug"

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:1337/api").replace("localhost", "127.0.0.1")

export const placeGroups = cache(async (): Promise<Group[]> => groupByPlace(await fetchArcTotals()))
export const collectionGroups = cache(async (): Promise<Group[]> => groupByInstitution(await fetchArcTotals()))

export async function placeBySlug(slug: string) {
  return bySlug(await placeGroups(), slug)
}
export async function collectionBySlug(slug: string) {
  return bySlug(await collectionGroups(), slug)
}

export type ObjectResult = { status: "ok"; object: MuseumObject } | { status: "missing" } | { status: "error" }

// Only a 404 means the object does not exist; any other failure (API down) is "error",
// which the page shows as unavailable rather than as a permanent 404.
export const fetchObject = cache(async (id: string): Promise<ObjectResult> => {
  if (!/^\d+$/.test(id)) return { status: "missing" }
  try {
    const res = await fetch(`${API_BASE}/museum-objects/${id}?populate=*`, { next: { revalidate: 600 } })
    if (res.status === 404) return { status: "missing" }
    if (!res.ok) return { status: "error" }
    const object = (await res.json())?.data as MuseumObject | undefined
    return object?.attributes ? { status: "ok", object } : { status: "error" }
  } catch {
    return { status: "error" }
  }
})

/** Object ids of one institution, in the API's page order (for the sitemap). */
export async function institutionObjectIds(institution: string, page: number, pageSize = 200) {
  const params = new URLSearchParams({ institution, page: String(page), pageSize: String(pageSize) })
  try {
    const res = await fetch(`${API_BASE}/museum-objects/by-country?${params}`, {
      headers: { "User-Agent": "ExSitu/1.0" },
      next: { revalidate: 86400 },
    })
    if (!res.ok) return [] as string[]
    const json = await res.json()
    return ((json.data ?? []) as { id: number | string }[]).map((o) => String(o.id))
  } catch {
    return [] as string[]
  }
}

/** Per-institution object totals, for splitting the sitemap. */
export async function institutionTotals(): Promise<{ name: string; total: number }[]> {
  try {
    const res = await fetch(`${API_BASE}/museum-objects/resolver-stats`, { next: { revalidate: 86400 } })
    if (!res.ok) return []
    const json = await res.json()
    return (json.institutions ?? [])
      .map((i: { name: string; totalObjects: number }) => ({ name: i.name, total: Number(i.totalObjects) || 0 }))
      .filter((i: { name: string; total: number }) => i.name && i.total > 0)
      .sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name))
  } catch {
    return []
  }
}

export const OBJECTS_PER_SITEMAP = 40000
const PAGE_SIZE = 200 // the API's maximum

export async function objectSitemapCount(): Promise<number> {
  const total = (await institutionTotals()).reduce((sum, i) => sum + i.total, 0)
  return Math.ceil(total / OBJECTS_PER_SITEMAP)
}

export async function objectIdsInRange(start: number, end: number): Promise<string[]> {
  const ids: string[] = []
  let offset = 0
  for (const inst of await institutionTotals()) {
    const from = Math.max(start, offset)
    const to = Math.min(end, offset + inst.total)
    offset += inst.total
    if (from >= to) continue
    const firstPage = Math.floor((from - (offset - inst.total)) / PAGE_SIZE) + 1
    const lastPage = Math.floor((to - 1 - (offset - inst.total)) / PAGE_SIZE) + 1
    const pages = Array.from({ length: lastPage - firstPage + 1 }, (_, i) => firstPage + i)
    for (let i = 0; i < pages.length; i += 8) {
      const batch = await Promise.all(pages.slice(i, i + 8).map((p) => institutionObjectIds(inst.name, p, PAGE_SIZE)))
      ids.push(...batch.flat())
    }
  }
  return [...new Set(ids)]
}

