import type { MuseumObject } from "@/types"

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
