"use client"

import { useState, useEffect, useRef, useCallback, useMemo } from "react"
import { pressable, PRESSABLE_FOCUS } from "@/lib/pressable"
import type { MuseumObject } from "../types"
import ObjectImage from "@/components/object-image"
import { resolveImageSrc, THUMB_WIDTH } from "@/lib/image-src"
import { useInView } from "react-intersection-observer"
import { SpinnerMark as Spinner } from "@/components/ui/spinner"
import { isWithdrawn } from "@/lib/withdrawn"
import { displayObjectDate } from "@/lib/object-date"
import { originFromLabel } from "@/lib/place-label"

const hasImageUrl = (imgUrl?: string | null) => typeof imgUrl === "string" && imgUrl.trim().length > 0


// A tile shows the object's image once it has actually loaded. Objects with no
// image, a failing image, an unreachable image server, or a withdrawn record come
// after all images, as their inventory number (same tile, no image), so the grid
// always matches the artifact count. Images are preloaded in list order and
// revealed as a contiguous prefix, so tiles never shift once on screen.
const PRELOAD_CONCURRENCY = 8
const PRELOAD_LOOKAHEAD = 24
const PRELOAD_TIMEOUT_MS = 8000
// The first pending image normally blocks everything behind it (that's what keeps
// tiles from shifting). If it's still loading after this long while a later image
// has already loaded, it's the slow one: stop waiting for it rather than hold the
// grid back. It keeps loading in the background ("late") and, if it arrives, fills
// its tile right after the images — museum servers like SMB's often answer in 2s.
// Lone slowness (e.g. a slow connection, where nothing later has loaded either)
// keeps waiting up to PRELOAD_TIMEOUT_MS as before.
const SLOW_SKIP_MS = 1200
// After this many timed-out images in a row from one host (any image that loads
// resets the count), stop requesting that host's images for a minute — e.g. a
// museum image server that is down. Short, so a brief hiccup doesn't turn a
// host's images into inventory numbers for the rest of the visit.
const SLOW_HOST_STRIKES = 3
const SLOW_HOST_PAUSE_MS = 60_000
// The first screen opens at once: the grid waits (spinner) until this many tiles
// are ready, or every loaded object is checked, instead of filling in one tile at a
// time (two across, then three). Later rows still appear as they load.
const FIRST_SCREEN_TILES = 12
const FIRST_SCREEN_TILES_FULLSCREEN = 24
// "No artifacts found" only after a load has finished (or this long after mount, if
// none starts): the server-rendered page has no objects yet and must not claim none.
const EMPTY_STATE_FALLBACK_MS = 4000
const slowHostStrikes = new Map<string, { count: number; last: number }>()

const NO_OBJECTS: MuseumObject[] = []

const imageHost = (url: string): string => {
  try {
    return new URL(url).hostname
  } catch {
    return ""
  }
}
const isSlowHost = (url: string) => {
  const host = imageHost(url)
  const s = slowHostStrikes.get(host)
  if (!s || s.count < SLOW_HOST_STRIKES) return false
  if (Date.now() - s.last > SLOW_HOST_PAUSE_MS) {
    slowHostStrikes.delete(host) // pause over: try the host again
    return false
  }
  return true
}
const addSlowHostStrike = (url: string) => {
  const host = imageHost(url)
  if (host) slowHostStrikes.set(host, { count: (slowHostStrikes.get(host)?.count ?? 0) + 1, last: Date.now() })
}
// Stop auto-fetching further pages after this many in a row reveal nothing new
// (e.g. a filter whose objects are almost all imageless).
const MAX_EMPTY_AUTOLOADS = 5

type ImageStatus = "ok" | "failed" | "late" | "lateOk"

interface ObjectGridProps {
  objects: MuseumObject[]
  onLoadMore: () => void
  hasMore: boolean
  totalCount: number
  isLoading: boolean
  onObjectClick?: (longitude: number, latitude: number, index: number, object?: MuseumObject) => void
  onObjectHover?: (placeName: string | null) => void
  isFullscreen?: boolean
  panelSize?: number
  mobileColumns?: number
  /** Fixed column count chosen by the user; overrides the responsive layout. */
  columns?: number | null
  /** "list": one row per object (thumbnail, inventory number, from · time · collection). */
  view?: "grid" | "list"
  /** Rendered above the tiles inside the scroll container, so it scrolls away with the grid (mobile info block). */
  header?: React.ReactNode
  /** Only the header, no tiles: the drill-down cards stand in for the objects until it ends. */
  hideObjects?: boolean
  /** Extra room below the last row (mobile: clears the map card floating over the grid). */
  bottomInset?: string
  /** Fires on every scroll of the grid's internal container, with its scrollTop and how far it can scroll. */
  onScroll?: (scrollTop: number, maxScrollTop: number) => void
}

const GRID_BOTTOM_FADE_STYLE = {
  background: "linear-gradient(to top, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 0.92) 14%, rgba(255, 255, 255, 0.45) 30%, rgba(255, 255, 255, 0) 48%, rgba(255, 255, 255, 0) 100%)",
}

const GRID_TOP_FADE_STYLE = {
  background: "linear-gradient(to bottom, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 0.92) 14%, rgba(255, 255, 255, 0.45) 30%, rgba(255, 255, 255, 0) 48%, rgba(255, 255, 255, 0) 100%)",
}

export default function ObjectGrid({
  objects,
  onLoadMore,
  hasMore,
  totalCount,
  isLoading,
  onObjectClick = () => {},
  onObjectHover = () => {},
  isFullscreen = false,
  panelSize = 50,
  mobileColumns = 2,
  columns: columnsOverride = null,
  view = "grid",
  onScroll,
  header,
  hideObjects = false,
  bottomInset,
}: ObjectGridProps) {
  const { ref: observerRef, inView } = useInView({
    threshold: 0.1,
    triggerOnce: false,
  })

  const [imageStatus, setImageStatus] = useState<Record<string, ImageStatus>>({})
  const inflightRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const inflightStartRef = useRef<Map<string, number>>(new Map())
  const lateRef = useRef<Set<string>>(new Set())
  const [slowCheckTick, setSlowCheckTick] = useState(0)
  const emptyAutoloadsRef = useRef(0)
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null)

  // Use virtualization for better performance with large lists
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 50 })
  const containerRef = useRef<HTMLDivElement>(null)
  const wasInViewRef = useRef(false)
  const [isScrolled, setIsScrolled] = useState(false)

  // A new place/collection replaces the list: start it from the top (otherwise the
  // old scroll position carries over and the info block opens half scrolled away).
  const firstObjectId = objects[0]?.id
  const [firstScreenOpen, setFirstScreenOpen] = useState(false)
  useEffect(() => {
    if (containerRef.current) containerRef.current.scrollTop = 0
    setIsScrolled(false)
    setFirstScreenOpen(false)
    // Retry images that failed earlier (e.g. while a server was briefly down).
    setImageStatus((prev) => {
      const kept = Object.fromEntries(Object.entries(prev).filter(([, status]) => status !== "failed"))
      return Object.keys(kept).length === Object.keys(prev).length ? prev : kept
    })
  }, [firstObjectId])

  // Square tiles: each object sits in a square cell and fills it on its longer side, so
  // every row keeps the same rhythm. One column would make a page-wide square, so that
  // density keeps a fixed 320px row. The cell is a size container: the image is capped
  // at 100cqw/100cqh, which makes the blue ring hug the image, not the cell.
  const tileHeight = columnsOverride && columnsOverride <= 1 ? 320 : null
  const tileSizeClass = `[container-type:size] ${tileHeight ? "" : "aspect-square"}`

  const imageObjects = useMemo(() => {
    return objects
  }, [objects])

  const markImage = useCallback((id: string, status: ImageStatus) => {
    setImageStatus((prev) => (prev[id] === status ? prev : { ...prev, [id]: status }))
  }, [])

  // revealed: loaded images up to the first one still pending (the frontier), then —
  // once every loaded image is settled — the objects without one (inventory-number
  // tiles) at the end. The backend already lists objects with an image first.
  const { revealed, frontier } = useMemo(() => {
    const images: MuseumObject[] = []
    const late: MuseumObject[] = []
    const numbers: MuseumObject[] = []
    let frontier = imageObjects.length
    for (let i = 0; i < imageObjects.length; i++) {
      const o = imageObjects[i]
      const status = isWithdrawn(o) || !hasImageUrl(o.attributes?.img_url) ? "failed" : imageStatus[o.id]
      if (status === "ok") images.push(o)
      else if (status === "late" || status === "lateOk") late.push(o)
      else if (status === "failed") numbers.push(o)
      else {
        frontier = i
        break
      }
    }
    return { revealed: frontier === imageObjects.length ? [...images, ...late, ...numbers] : images, frontier }
  }, [imageObjects, imageStatus])

  // Preload images from the frontier onward, a bounded window ahead of what's shown.
  useEffect(() => {
    if (revealed.length >= visibleRange.end + PRELOAD_LOOKAHEAD) return
    const inflight = inflightRef.current
    const end = Math.min(imageObjects.length, frontier + PRELOAD_LOOKAHEAD)
    for (let i = frontier; i < end && inflight.size < PRELOAD_CONCURRENCY; i++) {
      const object = imageObjects[i]
      if (isWithdrawn(object) || !hasImageUrl(object.attributes?.img_url) || imageStatus[object.id] || inflight.has(object.id)) continue
      if (isSlowHost(object.attributes.img_url!)) {
        markImage(object.id, "failed")
        continue
      }
      const img = new window.Image()
      const settle = (status: ImageStatus) => {
        clearTimeout(timer)
        img.onload = null
        img.onerror = null
        inflight.delete(object.id)
        inflightStartRef.current.delete(object.id)
        if (status === "ok") slowHostStrikes.delete(imageHost(object.attributes.img_url!))
        markImage(object.id, status === "ok" && lateRef.current.has(object.id) ? "lateOk" : status)
      }
      const timer = setTimeout(() => {
        img.src = ""
        addSlowHostStrike(object.attributes.img_url!)
        settle("failed")
      }, PRELOAD_TIMEOUT_MS)
      // naturalWidth guard: some hosts answer dead links with a 1px placeholder.
      img.onload = () => settle(img.naturalWidth > 1 ? "ok" : "failed")
      img.onerror = () => settle("failed")
      img.src = resolveImageSrc(object.attributes.img_url!, THUMB_WIDTH)
      inflight.set(object.id, img)
      inflightStartRef.current.set(object.id, Date.now())
    }
  }, [imageObjects, frontier, imageStatus, revealed.length, visibleRange.end, markImage])

  // Skip a slow frontier image once a later one has loaded (see SLOW_SKIP_MS).
  useEffect(() => {
    const object = imageObjects[frontier]
    if (!object) return
    const img = inflightRef.current.get(object.id)
    const startedAt = inflightStartRef.current.get(object.id)
    if (!img || startedAt === undefined) return
    const laterLoaded = imageObjects
      .slice(frontier + 1, frontier + 1 + PRELOAD_LOOKAHEAD)
      .some((o) => imageStatus[o.id] === "ok")
    const wait = startedAt + SLOW_SKIP_MS - Date.now()
    if (laterLoaded && wait <= 0) {
      // Not cancelled: its onload/onerror and PRELOAD_TIMEOUT_MS still settle it.
      inflightStartRef.current.delete(object.id)
      lateRef.current.add(object.id)
      markImage(object.id, "late")
      return
    }
    // Re-check when the deadline passes (or soon, while waiting for a later load).
    const id = window.setTimeout(() => setSlowCheckTick((t) => t + 1), Math.max(wait, 200))
    return () => window.clearTimeout(id)
  }, [imageObjects, frontier, imageStatus, slowCheckTick, markImage])

  // Abort in-flight preloads on unmount.
  useEffect(() => {
    const inflight = inflightRef.current
    return () => {
      inflight.forEach((img) => {
        img.onload = null
        img.onerror = null
        img.src = ""
      })
      inflight.clear()
    }
  }, [])

  const firstScreenReady =
    revealed.length >= (isFullscreen ? FIRST_SCREEN_TILES_FULLSCREEN : FIRST_SCREEN_TILES) ||
    (imageObjects.length > 0 && frontier === imageObjects.length)
  useEffect(() => {
    if (firstScreenReady && !firstScreenOpen) setFirstScreenOpen(true)
  }, [firstScreenReady, firstScreenOpen])
  const shown = firstScreenOpen || firstScreenReady ? revealed : NO_OBJECTS

  // Has a load finished since mount? Until then an empty list means "not loaded yet".
  const sawLoadingRef = useRef(false)
  const [loadSettled, setLoadSettled] = useState(false)
  useEffect(() => {
    if (isLoading) sawLoadingRef.current = true
    else if (sawLoadingRef.current) setLoadSettled(true)
  }, [isLoading])
  useEffect(() => {
    const id = window.setTimeout(() => setLoadSettled(true), EMPTY_STATE_FALLBACK_MS)
    return () => window.clearTimeout(id)
  }, [])

  const visibleObjects = useMemo(() => {
    return shown.slice(visibleRange.start, visibleRange.end)
  }, [shown, visibleRange])

  // Every loaded object has been checked but too few had images to fill the
  // view — fetch the next page instead of waiting for a scroll that can't happen.
  const lastRevealedCountRef = useRef(0)
  useEffect(() => {
    if (revealed.length !== lastRevealedCountRef.current) {
      lastRevealedCountRef.current = revealed.length
      emptyAutoloadsRef.current = 0
    }
    if (
      frontier === imageObjects.length &&
      revealed.length < visibleRange.end &&
      hasMore &&
      !isLoading &&
      emptyAutoloadsRef.current < MAX_EMPTY_AUTOLOADS
    ) {
      emptyAutoloadsRef.current += 1
      onLoadMore()
    }
  }, [frontier, imageObjects.length, revealed.length, visibleRange.end, hasMore, isLoading, onLoadMore])

  // Load more when reaching the end of the list
  useEffect(() => {
    if (inView && !wasInViewRef.current && hasMore && !isLoading) {
      onLoadMore()
    }
    wasInViewRef.current = inView
  }, [inView, hasMore, isLoading, onLoadMore])

  // Handle scroll to load more visible items + trigger API fetch
  const handleScroll = useCallback(() => {
    if (!containerRef.current) return

    const { scrollTop, clientHeight, scrollHeight } = containerRef.current
    const scrollPosition = scrollTop + clientHeight
    setIsScrolled(scrollTop > 4)

    onScroll?.(scrollTop, scrollHeight - clientHeight)

    // If we're near the bottom of our current range, load more items into view
    if (scrollPosition > scrollHeight - 200 && visibleRange.end < revealed.length) {
      setVisibleRange((prev) => ({
        start: prev.start,
        end: prev.end + 40,
      }))
    }

    // If near bottom AND we've shown all loaded objects, fetch next page
    if (scrollPosition > scrollHeight - 400 && visibleRange.end >= revealed.length - 5 && hasMore && !isLoading) {
      onLoadMore()
    }

    // If we've scrolled up significantly, adjust the start range to improve performance
    if (scrollTop < 200 && visibleRange.start > 0) {
      setVisibleRange((prev) => ({
        start: Math.max(prev.start - 20, 0),
        end: prev.end,
      }))
    }
  }, [revealed.length, visibleRange, hasMore, isLoading, onLoadMore, onScroll])

  // Attach scroll listener
  useEffect(() => {
    const container = containerRef.current
    if (container) {
      container.addEventListener("scroll", handleScroll, { passive: true })
      return () => container.removeEventListener("scroll", handleScroll)
    }
  }, [handleScroll])

  // Grid columns by panel size. Computed during render (not in an effect) so the first
  // paint already has its columns instead of flashing the unstyled 2-column grid.
  const gridClass = useMemo(() => {
    let columns: string

    if (isFullscreen || panelSize >= 90) {
      columns = `grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8`
    } else if (panelSize <= 30) {
      columns = `grid-cols-${mobileColumns} xs:grid-cols-${mobileColumns} sm:grid-cols-${mobileColumns} md:grid-cols-${mobileColumns} lg:grid-cols-${mobileColumns} xl:grid-cols-${mobileColumns} 2xl:grid-cols-${mobileColumns}`
    } else if (panelSize <= 40) {
      columns = `grid-cols-${mobileColumns} xs:grid-cols-${mobileColumns} sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-3`
    } else if (panelSize <= 50) {
      columns = `grid-cols-${mobileColumns} xs:grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4`
    } else if (panelSize <= 60) {
      columns = `grid-cols-${mobileColumns} xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 2xl:grid-cols-5`
    } else if (panelSize <= 70) {
      columns = `grid-cols-${mobileColumns} xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-6 2xl:grid-cols-6`
    } else if (panelSize <= 80) {
      columns = `grid-cols-${mobileColumns} xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-7`
    } else {
      columns = `grid-cols-${mobileColumns} xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8`
    }

    return columns
  }, [panelSize, isFullscreen, mobileColumns])

  // When new objects are appended, expand visible range to include them
  useEffect(() => {
    if (objects.length === 0) {
      setVisibleRange({ start: 0, end: 50 })
    }
  }, [objects.length])

  // What a screen reader says for a tile: its inventory number (or, on the world view's
  // arc previews, origin and collection), then origin and collection.
  const tileLabel = (object: MuseumObject) => {
    const at = object.attributes
    const name = at.inventory_number || at.title || ""
    return [name, originFromLabel(at), at.institution_name].filter(Boolean).join(", ") || "Artifact"
  }

  const handleImageClick = (index: number) => {
    const object = visibleObjects[index]
    if (!object) return
    const lng = object.attributes.longitude || 0
    const lat = object.attributes.latitude || 0
    const objectIndex = objects.findIndex((candidate) => candidate.id === object.id)
    onObjectClick(lng, lat, objectIndex, object)
  }

  const isCheckingImages = frontier < imageObjects.length || (isLoading && hasMore)
  // Loading / empty states render inside the same scroll container as the tiles,
  // so the header (mobile info block) stays mounted and keeps its accordion state.
  const emptyState =
    shown.length === 0 && (isCheckingImages || (objects.length === 0 && (isLoading || !loadSettled))) ? (
      <div className={`flex flex-col justify-center items-center text-center ${header ? "py-16" : "h-full"}`}>
        <Spinner size="2" />
      </div>
    ) : shown.length === 0 ? (
      <div className={`flex flex-col justify-center items-center text-center ${header ? "py-16" : "h-full"}`}>
        {objects.length > 0 ? (
          // There are artifacts here, but none has an image that loads (no image,
          // or the museum's image server isn't answering) — don't claim there are none.
          <p className="text-sm text-gray-500">No images available for {objects.length === 1 ? "this artifact" : "these artifacts"}.</p>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-4">No artifacts found in this area.</p>
            <p className="text-xs text-gray-500">Try zooming out or panning to a different location on the map.</p>
          </>
        )}
      </div>
    ) : null

if (hideObjects) {
  return (
    <div className="relative h-full bg-white">
      <div ref={containerRef} className="h-full overflow-auto px-4 pt-4 pb-4 bg-white">
        {header && <div className="-mx-4 -mt-4 mb-2">{header}</div>}
      </div>
    </div>
  )
}

return (
  <div className="relative h-full bg-white">
    <div ref={containerRef} className="h-full overflow-auto px-4 pt-4 pb-4 bg-white" style={bottomInset ? { paddingBottom: bottomInset } : undefined}>
      {header && <div className="-mx-4 -mt-4 mb-2">{header}</div>}
      {emptyState ?? (
      <>
      {view === "list" ? (
      <div className="flex flex-col">
      {visibleObjects.map((object, index) => {
        const at = object.attributes
        const showImage = !isWithdrawn(object) && hasImageUrl(at?.img_url) && imageStatus[object.id] !== "failed" && imageStatus[object.id] !== "late"
        // Global view: a row is an arc's sample image (map-client allObjects), with no
        // inventory number, so it reads as the arc: origin, then collection and count.
        const arcCount = (at as { arc_object_count?: number }).arc_object_count
        const isArcPreview = String(object.id).startsWith("preview-")
        const title = isArcPreview ? (originFromLabel(at) || at.institution_name) : (at.inventory_number || at.title || "—")
        // No people names: origin, date and collection only (the source link has the rest).
        const detail = (isArcPreview
          ? [at.institution_name, arcCount ? `${arcCount.toLocaleString("en-US")} artifact${arcCount === 1 ? "" : "s"}` : null]
          : [originFromLabel(at), displayObjectDate(at.object_date), at.institution_name]
        ).filter(Boolean).join(" · ")
        return (
          <div
            key={object.id}
            className={`group flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-gray-200 ${PRESSABLE_FOCUS}`}
            onClick={() => handleImageClick(index)}
            {...pressable(() => handleImageClick(index))}
            aria-label={[title, detail].filter(Boolean).join(", ")}
            onMouseEnter={() => onObjectHover(at.place_name || null)}
            onMouseLeave={() => onObjectHover(null)}
          >
            {/* Square slot so the text column lines up; empty when there's no image. */}
            <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center [container-type:size]">
              {showImage && (
                <ObjectImage
                  src={at.img_url!}
                  alt=""
                  className="block rounded-[4px] group-hover:ring-2 group-hover:ring-blue-500"
                  imgClassName="block w-auto h-auto bg-white"
                  imgStyle={{ maxWidth: "100cqw", maxHeight: "100cqh" }}
                  onError={() => markImage(object.id, "failed")}
                  loading="eager"
                />
              )}
            </div>
            <div className="min-w-0 flex-1 text-sm leading-normal">
              <div className="truncate text-black">{title}</div>
              {detail && <div className="truncate text-gray-600" title={detail}>{detail}</div>}
            </div>
          </div>
        )
      })}
      </div>
      ) : (
      <div
        className={`grid ${columnsOverride ? "" : gridClass} gap-3`}
        style={columnsOverride ? { gridTemplateColumns: `repeat(${columnsOverride}, minmax(0, 1fr))` } : undefined}
      >
      {visibleObjects.map((object, index) => {
        const isSelected = object.id === selectedImageId

if (isWithdrawn(object) || !hasImageUrl(object.attributes?.img_url) || imageStatus[object.id] === "failed" || imageStatus[object.id] === "late") {
  // Same tile as an image, but empty: only the inventory number. Opens the gallery
  // like any other tile.
  return (
    <div
      key={object.id}
      className={`group relative cursor-pointer transition-all duration-200 bg-white p-1 flex items-center justify-center rounded-[4px] ${PRESSABLE_FOCUS} ${tileSizeClass}`}
      style={tileHeight ? { height: tileHeight } : undefined}
      onClick={() => handleImageClick(index)}
      {...pressable(() => handleImageClick(index))}
      aria-label={tileLabel(object)}
      onMouseEnter={() => {
        setSelectedImageId(object.id)
        onObjectHover(object.attributes.place_name || null)
      }}
      onMouseLeave={() => {
        setSelectedImageId(null)
        onObjectHover(null)
      }}
    >
      <div
        className={[
          "w-full h-full bg-white rounded-[4px] flex items-center justify-center px-2",
          isSelected ? "ring-2 ring-blue-500" : "",
          "group-hover:ring-2 group-hover:ring-blue-500",
        ].join(" ")}
      >
        <span className="font-mono text-sm text-[#111] text-center line-clamp-3 leading-tight">
          {object.attributes.inventory_number || "—"}
        </span>
      </div>
    </div>
  )
}

return (
  <div
    key={object.id}
    className={`group relative cursor-pointer transition-all duration-200 bg-white p-1 flex items-center justify-center rounded-[4px] ${PRESSABLE_FOCUS} ${tileSizeClass}`}
    style={tileHeight ? { height: tileHeight } : undefined}
    onClick={() => handleImageClick(index)}
    {...pressable(() => handleImageClick(index))}
    aria-label={tileLabel(object)}
    onMouseEnter={() => {
      setSelectedImageId(object.id)
      onObjectHover(object.attributes.place_name || null)
    }}
    onMouseLeave={() => {
      setSelectedImageId(null)
      onObjectHover(null)
    }}
  >
    <div
      className={[
        "relative overflow-hidden bg-white rounded-[4px]",
        "inline-flex",
        isSelected ? "ring-2 ring-blue-500" : "",
        "group-hover:ring-2 group-hover:ring-blue-500",
      ].join(" ")}
    >
      <ObjectImage
        src={object.attributes.img_url!}
        alt={object.attributes?.title || "Museum artifact"}
        className="block"
        imgClassName="block w-auto h-auto bg-white"
        imgStyle={{ maxWidth: "100cqw", maxHeight: "100cqh" }}
        onError={() => markImage(object.id, "failed")}
        // Already preloaded into the browser cache before the tile was revealed.
        loading="eager"
      />
    </div>
  </div>
)
      })}
      </div>
      )}

      {/* Infinite scroll sentinel */}
      {hasMore && (
        <div ref={observerRef} className="flex items-center justify-center py-6">
          {isLoading ? (
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Spinner size="1" />
              <span>Loading more artifacts…</span>
            </div>
          ) : (
            <div className="h-8" />
          )}
        </div>
      )}

      </>
      )}
    </div>
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-8 transition-opacity duration-150"
      // With the info block at the top of the scroll (mobile), fade only once scrolled,
      // so it never covers the artifact count.
      style={{ ...GRID_TOP_FADE_STYLE, opacity: header && !isScrolled ? 0 : 1 }}
    />
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
      style={GRID_BOTTOM_FADE_STYLE}
    />
  </div>
)
}
