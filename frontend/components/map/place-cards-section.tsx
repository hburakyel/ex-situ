"use client"

import React, { useMemo, useState } from "react"
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react"
import { siteRowLabel, placeDisplayLabels } from "@/lib/place-label"
import type { PrecisePlace } from "@/lib/api"
import { PlaceCardGrid, loadPlaceImages, type PlaceCardItem } from "./place-card"

// The object panel's drill-down: the country's sites as image cards above the objects,
// and the precise places inside the chosen site beneath them.

const FIRST = 8
const CARD_MIN_WIDTH = 150

export default function PlaceCardsSection({
  origins,
  onOriginClick,
  onBackToGlobal,
  sites,
  country,
  activeSite,
  precisePlaces,
  activePrecise,
  onToggleSite,
  onTogglePrecise,
}: {
  /** Global level: the countries, as the first row of boxes. */
  origins?: { country: string; totalCount: number; lat?: number; lng?: number }[]
  onOriginClick?: (country: string, lat?: number, lng?: number) => void
  onBackToGlobal?: () => void
  sites: { name: string; totalCount: number; lat?: number; lng?: number }[]
  country: string | null
  activeSite: string | null
  precisePlaces: PrecisePlace[]
  activePrecise: string | null
  onToggleSite?: (site: string, lat?: number, lng?: number) => void
  onTogglePrecise?: (place: PrecisePlace) => void
}) {
  const [all, setAll] = useState(false)
  const labels = useMemo(() => placeDisplayLabels(sites.map((s) => s.name)), [sites])
  const sameName = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()

  const shown = all ? sites : sites.slice(0, FIRST)
  const visible = shown

  const siteItems: PlaceCardItem[] = visible.map((site) => ({
    key: site.name,
    label: siteRowLabel(site.name, country, labels),
    // No number under the card (the side panel and the header already count); on hover only.
    hoverCount: site.totalCount,
    // The country's own "No site" group sits back on a faint grey.
    muted: sameName(site.name, country),
    loadImages: () => loadPlaceImages(country, site.name),
    onClick: () => onToggleSite?.(site.name, site.lat, site.lng),
  }))

  // Global: the countries first, box by box; a country opens its sites, a site its places.
  if (origins && origins.length > 0 && !country) {
    const list = all ? origins : origins.slice(0, FIRST)
    return (
      <div className="px-4 pb-4 pt-4 bg-white">
        <PlaceCardGrid
          minWidth={CARD_MIN_WIDTH}
          items={list.map((o) => ({
            key: o.country,
            label: o.country,
            hoverCount: o.totalCount,
            loadImages: () => loadPlaceImages(o.country),
            onClick: () => onOriginClick?.(o.country, o.lat, o.lng),
          }))}
        />
        {origins.length > FIRST && (
          <button type="button" className="mt-3 flex h-8 w-8 items-center justify-center rounded-md hover:bg-gray-200" onClick={() => setAll(!all)} aria-label={all ? "Show fewer" : "Show all"} title={all ? "Show fewer" : "Show all"}>
            {all ? <ChevronUp className="h-5 w-5 text-gray-600" /> : <ChevronDown className="h-5 w-5 text-gray-600" />}
          </button>
        )}
      </div>
    )
  }

  // A site chosen: the sites step aside and what lies inside it takes their place, as cards.
  if (activeSite) {
    if (precisePlaces.length === 0) return null
    return (
      <div className="px-4 pb-4 pt-4 bg-white">
        <button type="button" className="mb-2 flex h-8 w-8 items-center justify-center rounded-md hover:bg-gray-200" onClick={() => onToggleSite?.(activeSite)} aria-label="Back" title="Back">
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </button>
        <PlaceCardGrid
          activeKey={activePrecise}
          minWidth={CARD_MIN_WIDTH}
          items={precisePlaces.map((place) => ({
            key: place.name,
            label: place.name,
            hoverCount: place.count,
            loadImages: () => loadPlaceImages(country, activeSite, place.name),
            onClick: () => onTogglePrecise?.(place),
          }))}
        />
      </div>
    )
  }

  return (
    <div className="px-4 pb-4 pt-4 bg-white">
      {onBackToGlobal && (
        <button type="button" className="mb-2 flex h-8 w-8 items-center justify-center rounded-md hover:bg-gray-200" onClick={onBackToGlobal} aria-label="Back" title="Back">
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </button>
      )}
      <PlaceCardGrid items={siteItems} activeKey={null} minWidth={CARD_MIN_WIDTH} />
      {sites.length > FIRST && (
        <button type="button" className="mt-3 flex h-8 w-8 items-center justify-center rounded-md hover:bg-gray-200" onClick={() => setAll(!all)} aria-label={all ? "Show fewer" : "Show all"} title={all ? "Show fewer" : "Show all"}>
            {all ? <ChevronUp className="h-5 w-5 text-gray-600" /> : <ChevronDown className="h-5 w-5 text-gray-600" />}
          </button>
      )}
    </div>
  )
}
