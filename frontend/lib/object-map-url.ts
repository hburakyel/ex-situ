import type { MuseumObject } from "@/types"

function validPoint(lat?: number | null, lng?: number | null): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false
  return Math.abs(lat as number) <= 90
    && Math.abs(lng as number) <= 180
    && !(Math.abs(lat as number) < 1e-6 && Math.abs(lng as number) < 1e-6)
}

// The map link for one object: /map?artifactId=…, centred on the point the map draws
// (COALESCE(manual_latitude, latitude)), else on the holding institution.
export function objectMapUrl(id: string, artifact: MuseumObject | null): string {
  const params = new URLSearchParams({ artifactId: id })
  const a = artifact?.attributes
  const manual = validPoint(a?.manual_latitude, a?.manual_longitude)
  const origin = manual
    ? { lat: a?.manual_latitude, lng: a?.manual_longitude }
    : { lat: a?.latitude, lng: a?.longitude }
  const target = validPoint(origin.lat, origin.lng)
    ? origin
    : validPoint(a?.institution_latitude, a?.institution_longitude)
      ? { lat: a?.institution_latitude, lng: a?.institution_longitude }
      : null
  if (target) {
    params.set("lat", String(target.lat))
    params.set("lng", String(target.lng))
    params.set("zoom", "14")
  }
  return `/map?${params.toString()}`
}

// The home-feed link for one object: its country and site on the map, as the feed
// identifies them (country_en; site = place_name_normalized || place_name).
export function objectFeedUrl(artifact: MuseumObject | null): string {
  const a = artifact?.attributes
  const country = a?.country_en?.trim() || ""
  const site = (a?.place_name_normalized || a?.place_name || "").trim()
  const place = country || site
  if (!place) return "/?all=1&map=1"
  const params = new URLSearchParams({ place })
  if (country && site) params.set("site", site)
  params.set("map", "1")
  return `/?${params.toString()}`
}
