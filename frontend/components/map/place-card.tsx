"use client"

import React, { useEffect, useRef, useState } from "react"
import { fetchObjectsByCountry } from "@/lib/api"
import { THUMB_WIDTH, resolveImageSrc } from "@/lib/image-src"

// Drill-down as cards, the way iOS shows folders in the App Library: a rounded card
// with up to seven images (three large, then a 2×2 of small ones in the fourth slot),
// the place name centred below it. Same stroke and shadow as the side panel.
// Objects without a loadable image leave their slot empty; no placeholder graphics.

/** Images a card needs for its layout: 3 large + 4 small. */
export const PLACE_CARD_IMAGES = 7

// Equal rows and columns: every slot is a square the image fills (cropped), so nothing spills over.
const GRID_2X2 = { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridTemplateRows: "repeat(2, minmax(0, 1fr))" }

const CARD_FRAME = "rounded-2xl bg-white ring-1 ring-gray-200 shadow-sm"

function Tile({ src, small, className = "" }: { src?: string; small?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolveImageSrc(src, small ? 120 : 220)}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
    />
  )
}

export function PlaceCard({
  label,
  count,
  hoverCount,
  images,
  active,
  muted,
  onClick,
}: {
  label: string
  count?: number
  hoverCount?: number
  images: string[]
  active?: boolean
  /** A faint grey card: the country's own "No site" group. */
  muted?: boolean
  onClick?: () => void
}) {
  const [a, b, c, ...small] = images
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={(count ?? hoverCount) !== undefined ? `${label} · ${(count ?? hoverCount)!.toLocaleString("en-US")}` : label}
      className="group flex w-full min-w-0 flex-col items-stretch gap-1.5 text-left focus-visible:outline-none"
    >
      <div className={`${CARD_FRAME} ${muted ? "!bg-gray-100/70" : ""} relative aspect-square overflow-hidden group-hover:ring-2 group-hover:ring-blue-500 group-focus-visible:ring-2 group-focus-visible:ring-blue-500 ${active ? "ring-2 ring-blue-500" : ""}`}>
        <div className="absolute grid gap-1.5" style={{ ...GRID_2X2, inset: 8 }}>
          <div className="relative min-h-0 min-w-0 overflow-hidden rounded-lg"><Tile src={a} /></div>
          <div className="relative min-h-0 min-w-0 overflow-hidden rounded-lg"><Tile src={b} /></div>
          <div className="relative min-h-0 min-w-0 overflow-hidden rounded-lg"><Tile src={c} /></div>
          <div className="grid min-h-0 min-w-0 gap-1" style={GRID_2X2}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="relative min-h-0 min-w-0 overflow-hidden rounded"><Tile src={small[i]} small /></div>
            ))}
          </div>
        </div>
      </div>
      <div className="min-w-0 px-0.5 text-center text-sm leading-tight">
        <span className="block truncate text-black">{label}</span>
        {count !== undefined && <span className="block text-xs text-gray-500">{count.toLocaleString("en-US")}</span>}
      </div>
    </button>
  )
}

export interface PlaceCardItem {
  key: string
  label: string
  count?: number
  /** Shown only in the tooltip, not under the card. */
  hoverCount?: number
  /** Called once, when the card scrolls into view. Returns image URLs (up to PLACE_CARD_IMAGES). */
  loadImages: () => Promise<string[]>
  onClick?: () => void
  muted?: boolean
  /** A group of one artifact: its own image, as in the normal grid, not a card. */
  single?: boolean
  /** Spread on the card's wrapper, e.g. the list-hover handlers that tint the arcs. */
  hoverProps?: React.HTMLAttributes<HTMLDivElement>
}

function LazyPlaceCard({ item, active }: { item: PlaceCardItem; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [images, setImages] = useState<string[]>([])
  const started = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const start = () => {
      if (started.current) return
      started.current = true
      item.loadImages().then(setImages).catch(() => {})
    }
    if (typeof IntersectionObserver === "undefined") { start(); return }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { start(); io.disconnect() }
    }, { rootMargin: "200px" })
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.key])

  if (item.single) {
    return (
      <div ref={ref} className="min-w-0" {...item.hoverProps}>
        <button type="button" onClick={item.onClick} title={item.label} aria-label={item.label} className="group flex aspect-square w-full items-center justify-center p-1 focus-visible:outline-none">
          {images[0] && (
            // The artifact as it is, in its own proportions, with the grid tile's blue ring on hover.
            <span className={`inline-flex max-h-full max-w-full overflow-hidden rounded-[10px] bg-white group-hover:ring-2 group-hover:ring-blue-500 group-focus-visible:ring-2 group-focus-visible:ring-blue-500 ${active ? "ring-2 ring-blue-500" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={resolveImageSrc(images[0], 300)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain" />
            </span>
          )}
        </button>
      </div>
    )
  }

  return (
    <div ref={ref} className="min-w-0" {...item.hoverProps}>
      <PlaceCard label={item.label} count={item.count} hoverCount={item.hoverCount} images={images} active={active} muted={item.muted} onClick={item.onClick} />
    </div>
  )
}

/** Two cards per row inside the side panel; images load as each card comes into view. */
export function PlaceCardGrid({ items, activeKey, columns = 2, minWidth, phone }: { items: PlaceCardItem[]; activeKey?: string | null; columns?: number; /** At least this wide (two to a row on a phone), and at most four to a row; overrides columns. */ minWidth?: number; /** Phones: always two to a row. */ phone?: boolean }) {
  return (
    <div className="grid" style={{ columnGap: 16, rowGap: 21, gridTemplateColumns: phone ? "repeat(2, minmax(0, 1fr))" : minWidth ? `repeat(auto-fill, minmax(max(min(${minWidth}px, calc(50% - 16px)), 23%), 1fr))` : `repeat(${columns}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <LazyPlaceCard key={item.key} item={item} active={activeKey === item.key} />
      ))}
    </div>
  )
}

/** Up to seven images with a loadable URL for a site (or a precise place inside it). */
export async function loadPlaceImages(country: string | null, site?: string, precise?: string): Promise<string[]> {
  const { objects } = await fetchObjectsByCountry(country, 1, 10, site, undefined, true, undefined, precise)
  const urls: string[] = []
  for (const o of objects) {
    const u = (o as { attributes?: { img_url?: string } }).attributes?.img_url
    if (u && !urls.includes(u)) urls.push(u)
    if (urls.length === PLACE_CARD_IMAGES) break
  }
  return urls
}
