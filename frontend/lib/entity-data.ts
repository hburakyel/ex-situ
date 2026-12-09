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

type ObjectIdsPage = { total: number; ids: number[] }

async function objectIdsPage(offset: number, limit: number): Promise<ObjectIdsPage> {
  try {
    const res = await fetch(`${API_BASE}/linked-data/object-ids?offset=${offset}&limit=${limit}`, { next: { revalidate: 86400 } })
    if (!res.ok) return { total: 0, ids: [] }
    const json = await res.json()
    return { total: Number(json.total) || 0, ids: Array.isArray(json.ids) ? json.ids : [] }
  } catch {
    return { total: 0, ids: [] }
  }
}

export async function objectSitemapCount(): Promise<number> {
  const { total } = await objectIdsPage(0, 1)
  return Math.ceil(total / OBJECTS_PER_SITEMAP)
}

export async function objectIdsInRange(start: number, end: number): Promise<string[]> {
  const { ids } = await objectIdsPage(start, end - start)
  return ids.map(String)
}
