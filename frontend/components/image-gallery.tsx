"use client"

import React, { useState, useEffect, useCallback, useRef } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons"
import { IconClose, IconArrowRight, IconShare } from "@/components/icons"
import { displayObjectDate } from "@/lib/object-date"
import { originFromLabel } from "@/lib/place-label"
import { Button } from "@/components/ui/button"
import type { MuseumObject } from "../types"
import ObjectImage from "@/components/object-image"
import { Check, Globe, Quote, ArrowUpRight, MoreHorizontal, Pencil } from "lucide-react"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { INSTITUTION_CITIES } from "@/hooks/use-unified-search"
import { LARGE_WIDTH, THUMB_WIDTH, resolveImageSrc } from "@/lib/image-src"
import { isWithdrawn, withdrawnSourceUrl } from "@/lib/withdrawn"
import { SMB_COLLECTIONS, isPublicDomain, rightsLabel, smbImageLicence } from "@/lib/image-rights"
import { artifactCorrectionUrl } from "@/lib/correction-link"
import { citationText } from "@/lib/cite"
import { copyText } from "@/lib/clipboard"
import { linkHost, track } from "@/lib/analytics"

const hasImageUrl = (imgUrl?: string | null) => typeof imgUrl === "string" && imgUrl.trim().length > 0
const MOBILE_CLOSE_SWIPE_THRESHOLD = 48
// Full-size images already in the browser cache: they need no thumbnail in front,
// which would only flash for a frame (next/previous, or the gallery remounting).
const loadedImages = new Set<string>()

interface ImageGalleryProps {
  objects: MuseumObject[]
  initialIndex: number
  onClose: () => void
  isFullscreen?: boolean
  isMobile?: boolean
}

export default function ImageGallery({
  objects,
  initialIndex,
  onClose,
  isFullscreen = false,
  isMobile = false,
}: ImageGalleryProps) {
  const galleryObjects = objects
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  // Start from the opening object's real state — it may have no image (withdrawn record).
  const startsWithImage = hasImageUrl(objects[initialIndex]?.attributes?.img_url)
  const [imageError, setImageError] = useState(!startsWithImage)
  const [isLoading, setIsLoading] = useState(startsWithImage && !loadedImages.has(objects[initialIndex].attributes.img_url!))
  const [shareCopied, setShareCopied] = useState(false)
  const [citeCopied, setCiteCopied] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)

  // Clamp currentIndex when objects array changes (e.g. filters, navigation)
  useEffect(() => {
    if (galleryObjects.length > 0 && currentIndex >= galleryObjects.length) {
      setCurrentIndex(Math.max(0, galleryObjects.length - 1))
    }
  }, [galleryObjects, currentIndex])

  const currentObject = galleryObjects.length > 0 ? galleryObjects[currentIndex] : null

  // Preload the neighbours' full-size images so next/previous swap instantly.
  useEffect(() => {
    const n = galleryObjects.length
    if (n < 2) return
    for (const step of [1, -1, 2]) {
      const url = galleryObjects[(currentIndex + step + n) % n]?.attributes?.img_url
      if (!hasImageUrl(url)) continue
      const preload = new window.Image()
      preload.onload = () => loadedImages.add(url!)
      preload.src = resolveImageSrc(url!, LARGE_WIDTH)
    }
  }, [galleryObjects, currentIndex])

  // Reset image/loading state synchronously during render (not in an effect) so the
  // browser never paints a stale frame — e.g. the previous object's "no image" fallback
  // flashing before the new object's image is known to exist.
  // Keyed on the image, not the object: a preview card swapped for its real object keeps
  // the same image, which fires no new load event and would stay behind the thumbnail.
  const currentImageUrl = currentObject?.attributes?.img_url
  const [trackedImageUrl, setTrackedImageUrl] = useState(currentImageUrl)
  if (currentObject && currentImageUrl !== trackedImageUrl) {
    setTrackedImageUrl(currentImageUrl)
    const objectHasImage = hasImageUrl(currentImageUrl)
    setImageError(!objectHasImage)
    setIsLoading(objectHasImage && !loadedImages.has(currentImageUrl!))
  }

  // One artifact_open per artifact shown: on open and on each previous/next.
  const currentObjectId = currentObject?.id
  useEffect(() => {
    if (!currentObject || String(currentObject.id).startsWith("wiki-")) return
    track("artifact_open", { id: String(currentObject.id), institution: currentObject.attributes.institution_name })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentObjectId])

  const trackOutbound = (url: string | null | undefined, via: string) =>
    track("outbound_institution_click", {
      institution: currentObject?.attributes.institution_name,
      host: linkHost(url),
      id: currentObject ? String(currentObject.id) : undefined,
      via,
    })

  // The caption is part of the photo: it hangs directly under it and is exactly as wide as the
  // photo as drawn (contain-fitted into the free area), not pinned to the bottom of the panel.
  const areaRef = useRef<HTMLDivElement>(null)
  const captionRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<{ w: number; h: number; aw: number } | null>(null)
  // The caption is exactly as wide as the photo (never wider); only a very narrow photo gets a little more room.
  // A photo that fills the panel runs edge to edge, so its caption is inset; a narrower photo (portrait) keeps the caption flush with its own edge.
  const fullWidth = !fit || fit.w >= fit.aw - 2
  const capW = fit ? Math.max(fit.w, Math.min(180, fit.aw - 16)) : undefined
  const recomputeFit = useCallback(() => {
    const area = areaRef.current
    const img = area?.querySelector<HTMLImageElement>(".gallery-image-bg img")
    if (!area || !img || !img.naturalWidth || !img.naturalHeight) { setFit(null); return }
    const capH = captionRef.current?.offsetHeight ?? 0
    const cw = area.clientWidth
    const ch = area.clientHeight - capH
    if (cw <= 0 || ch <= 0) return
    const scale = Math.min(cw / img.naturalWidth, ch / img.naturalHeight)
    const next = { w: Math.round(img.naturalWidth * scale), h: Math.round(img.naturalHeight * scale), aw: cw }
    setFit((cur) => (cur && Math.abs(cur.w - next.w) < 2 && Math.abs(cur.h - next.h) < 2 && cur.aw === next.aw ? cur : next))
  }, [])
  // A new photo: forget the old photo's size, so the caption waits for the new one instead of jumping.
  useEffect(() => { setFit(null) }, [currentObjectId])
  useEffect(() => {
    const area = areaRef.current
    if (!area) return
    const ro = new ResizeObserver(() => recomputeFit())
    ro.observe(area)
    if (captionRef.current) ro.observe(captionRef.current)
    return () => ro.disconnect()
  }, [recomputeFit, currentObjectId])

  // Log container width on mount and resize
  useEffect(() => {
    if (containerRef.current) {
      console.log("Gallery container width:", containerRef.current.offsetWidth)

      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          console.log("Gallery container resized to:", entry.contentRect.width)
        }
      })

      observer.observe(containerRef.current)
      return () => observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      } else if (e.key === "ArrowRight") {
        handleNext()
      } else if (e.key === "ArrowLeft") {
        handlePrevious()
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [currentIndex, objects?.length, onClose])

  // Direction of the last navigation, so a failed image is skipped the way the
  // user was already heading instead of showing an empty frame.
  const directionRef = useRef<1 | -1>(1)
  const skippedRef = useRef(0)

  const handleNext = useCallback(() => {
    if (galleryObjects.length === 0) return
    directionRef.current = 1
    skippedRef.current = 0
    setCurrentIndex((prevIndex) => (prevIndex + 1) % galleryObjects.length)
  }, [galleryObjects])

  const handlePrevious = useCallback(() => {
    if (galleryObjects.length === 0) return
    directionRef.current = -1
    skippedRef.current = 0
    setCurrentIndex((prevIndex) => (prevIndex - 1 + galleryObjects.length) % galleryObjects.length)
  }, [galleryObjects])

  const handleImageLoad = () => {
    skippedRef.current = 0
    if (currentImageUrl) loadedImages.add(currentImageUrl)
    setIsLoading(false)
    requestAnimationFrame(() => recomputeFit())
  }

  // Image didn't load: show the inventory number in its place (same as the grid tile).
  const handleImageError = () => {
    setImageError(true)
  }

  const handleImageTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!isMobile) return
    touchStartX.current = event.touches[0]?.clientX ?? null
    touchStartY.current = event.touches[0]?.clientY ?? null
  }

  const handleImageTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!isMobile || touchStartX.current === null || touchStartY.current === null) {
      return
    }

    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current
    const endY = event.changedTouches[0]?.clientY ?? touchStartY.current
    const deltaX = endX - touchStartX.current
    const deltaY = endY - touchStartY.current

    touchStartX.current = null
    touchStartY.current = null

    if (deltaY > MOBILE_CLOSE_SWIPE_THRESHOLD && Math.abs(deltaY) > Math.abs(deltaX)) {
      onClose()
    }
  }

  const handleImageTouchCancel = () => {
    touchStartX.current = null
    touchStartY.current = null
  }

  // Early return if no valid objects or current object (transient state during re-renders)
  if (galleryObjects.length === 0 || !currentObject) {
    return null
  }

  // Check if the object has links
  const hasObjectLinks = currentObject.attributes.object_links && currentObject.attributes.object_links.length > 0

  // Get the correct URL to open
  const getLinkUrl = () => {
    // Withdrawn record: its old link is dead — point to where it can still be found.
    if (isWithdrawn(currentObject)) return withdrawnSourceUrl(currentObject)
    // Check if object_links exists and has items
    if (
      currentObject.attributes.object_links &&
      Array.isArray(currentObject.attributes.object_links) &&
      currentObject.attributes.object_links.length > 0
    ) {
      return currentObject.attributes.object_links[0].link_text || currentObject.attributes.object_links[0].url || null
    }

    // Fallback to source_link if object_links is not available
    if (currentObject.attributes.source_link) {
      return currentObject.attributes.source_link
    }

    // If we have a direct link_text property, use that
    if (currentObject.attributes.link_text) {
      return currentObject.attributes.link_text
    }

    return null
  }

  // Fixed width for default size
  const galleryWidth = isFullscreen ? "100%)" : "100%"

  return (
    <>
      {/* Overlay removed for non-blocking view */}
      {/* <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          backdropFilter: "blur(8px)",
          zIndex: 40,
        }}
        onClick={onClose}
      /> */}

      {/* Gallery container - changed to side panel/floating styles */}
      <div
        ref={containerRef}
        className="shadow-lg"
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "white",
          color: "black",
          borderRadius: "inherit",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          zIndex: 60,
          border: "none",
        }}
      >
        {/* Header with navigation controls */}

        <div className="flex items-center justify-between px-4 pt-3 pb-2 bg-white">
          <div className="flex items-center min-w-0 flex-1 overflow-hidden text-sm" style={{fontSize:14}}>
            <span className="text-black whitespace-nowrap flex-shrink-0">{currentIndex + 1} / {galleryObjects.length}</span>
            {/* One line; a long inventory number ends in "…" (full number on hover) */}
            {currentObject.attributes.inventory_number && (
              <span className="text-[#666] ml-2 min-w-0 truncate whitespace-nowrap" title={currentObject.attributes.inventory_number}>
                ID: <span className="text-black">{currentObject.attributes.inventory_number}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 ml-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={handlePrevious}
              className="h-8 w-8"
              disabled={galleryObjects.length <= 1}
              aria-label="Previous image"
            >
              <ChevronLeftIcon className="h-5 w-5 text-gray-500" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNext}
              className="h-8 w-8"
              disabled={galleryObjects.length <= 1}
              aria-label="Next image"
            >
              <ChevronRightIcon className="h-5 w-5 text-gray-500" />
            </Button>
            {Number(currentObject.id) > 0 && !String(currentObject.id).startsWith("wiki-") && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="More" onClick={(e) => e.stopPropagation()}>
                    {shareCopied || citeCopied
                      ? <Check className="h-5 w-5 text-green-500" />
                      : <MoreHorizontal className="h-5 w-5 text-gray-500" />}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[180px]" style={{ zIndex: 80 }}>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer text-sm"
                    onClick={async (e) => {
                      e.stopPropagation()
                      const url = `${window.location.origin}/artifact/${currentObject.id}`
                      track("share_click", { target: "artifact", id: String(currentObject.id) })
                      // Phones: the system share sheet; elsewhere the link is copied.
                      if (isMobile && typeof navigator.share === "function") {
                        try { await navigator.share({ url }); return } catch (err) {
                          if ((err as Error)?.name === "AbortError") return
                        }
                      }
                      if (await copyText(url)) {
                        setShareCopied(true)
                        setTimeout(() => setShareCopied(false), 2000)
                      }
                    }}
                  >
                    <IconShare className="h-4 w-4" /> Share
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer text-sm"
                    onClick={async (e) => {
                      e.stopPropagation()
                      track("share_click", { target: "citation", id: String(currentObject.id) })
                      if (await copyText(citationText({ id: currentObject.id, ...currentObject.attributes }))) {
                        setCiteCopied(true)
                        setTimeout(() => setCiteCopied(false), 2000)
                      }
                    }}
                  >
                    <Quote className="h-4 w-4" /> Cite
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer text-sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      window.open(artifactCorrectionUrl({ id: currentObject.id, ...currentObject.attributes }), "_blank", "noopener,noreferrer")
                    }}
                  >
                    <Pencil className="h-4 w-4" /> Correction
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8" aria-label="Close gallery">
              <IconClose className="h-5 w-5 text-gray-500" />
            </Button>
          </div>
        </div>

        {/* Main image container */}
        <div
          ref={areaRef}
          style={{
            flex: "1 1 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            overflow: "hidden",
            minHeight: "0",
            backgroundColor: "white",
          }}
          onTouchStart={handleImageTouchStart}
          onTouchEnd={handleImageTouchEnd}
          onTouchCancel={handleImageTouchCancel}
        >
          {galleryObjects.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={handlePrevious}
                className="absolute inset-y-0 left-0 z-10 w-1/2 cursor-w-resize bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/30 focus-visible:ring-inset"
              >
                <span className="sr-only">Previous image</span>
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={handleNext}
                className="absolute inset-y-0 right-0 z-10 w-1/2 cursor-e-resize bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/30 focus-visible:ring-inset"
              >
                <span className="sr-only">Next image</span>
              </button>
            </>
          )}

          <div style={{ display: "flex", flexDirection: "column", width: fit ? fit.w : "100%", height: fit ? undefined : "100%", maxWidth: "100%" }}>
          <div style={{ position: "relative", width: "100%", height: fit ? fit.h : undefined, flex: fit ? "0 0 auto" : "1 1 auto", minHeight: 0 }}>
          {/* While the full-size image loads, show the grid thumbnail (already in
              the browser cache from the grid) instead of an empty frame. */}
          {isLoading && !imageError && (
            <div
              style={{
                position: "absolute",
                inset: "0",
                zIndex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "white",
              }}
            >
              <img
                src={resolveImageSrc(currentObject.attributes.img_url!, THUMB_WIDTH)}
                alt=""
                aria-hidden="true"
                decoding="sync"
                // Same box as the full-size image below, so the swap only sharpens — no jump in size.
                className="w-full h-full object-contain"
              />
            </div>
          )}

          {!imageError ? (
            <div className="gallery-image-bg" style={{ width: "100%", height: "100%" }}>
              <ObjectImage
              src={currentObject.attributes.img_url!}
              alt={currentObject.attributes.title || "Museum artifact"}
              className="w-full h-full flex items-center justify-center"
              imgClassName="w-full h-full object-contain"
              imgStyle={{ backgroundColor: "white", margin: "0", padding: "0" }}
              wrapperStyle={{ backgroundColor: "white" }}
             onError={handleImageError}
             onLoad={handleImageLoad}
             loading="eager"
             width={LARGE_WIDTH}
             fadeIn={false}
               />
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                height: "100%",
                width: "100%",
                backgroundColor: "white", // Added white background
              }}
            >
              <span className="font-mono text-sm text-[#111]">
                {currentObject.attributes.inventory_number || "—"}
              </span>
            </div>
          )}
          </div>
        <div ref={captionRef} style={{ width: capW, visibility: imageError || (!isLoading && fit) ? "visible" : "hidden", padding: fullWidth ? "4px 16px 6px" : "4px 0 6px", boxSizing: "border-box", backgroundColor: "white", color: "#2a2a2a", fontSize: "9px", lineHeight: "normal" }}>
          {/* One running line, as small as the old credit: Ex Situ · journey · time · credit · Correction. */}
          {/* The mark stands apart, behind a hairline, so the credit reads as the museum's alone. */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "9px" }}>
          <span style={{ flexShrink: 0, fontSize: "9px", color: "#2a2a2a", paddingRight: "10px", borderRight: "1px solid #d4d4d4" }}>Ex Situ</span>
          <div style={{ minWidth: 0, flex: "1 1 auto", overflowWrap: "anywhere", fontSize: "9px" }}>
          {currentObject.attributes.inventory_number && <span style={{ fontSize: "9px", color: "#2a2a2a" }}>{currentObject.attributes.inventory_number}{" · "}</span>}
          <span style={{ fontSize: "9px", color: "#2a2a2a" }}>
            {(() => {
              const at = currentObject.attributes
              // Precise place, then the present-day site and its former name:
              // "Sanctuary of Athena, Bergama (Pergamon)", "Al-Shirqat (Assur)"
              const from = originFromLabel(at)
              const to = at.institution_city_en || INSTITUTION_CITIES[at.institution_name || ""] || at.institution_place
              const time = displayObjectDate(at.object_date)
              const route = from || to
              return (
                <>
                  {from}
                  {from && to && <IconArrowRight className="inline-block mx-1 align-[-1px]" style={{ fontSize: "9px", color: "#2a2a2a", width: "1.1em", height: "1.1em" }} aria-label="to" />}
                  {to}
                  {/* A short time stays on one line; a long one ("Qajar dynasty (1796–1925),
                      dated …") wraps inside the frame. */}
                  {time && <>{route && <span style={{ fontSize: "9px", color: "#2a2a2a" }}>{" · "}</span>}<span className={time.length <= 24 ? "whitespace-nowrap" : undefined} style={{ fontSize: "9px", color: "#2a2a2a" }}>{time}</span></>}
                </>
              )
            })()}
          </span>
          <span style={{ fontSize: "9px", color: "#2a2a2a" }}>{" · "}</span>
          {(() => {
            // Image credit as each museum states it for its images (audited 2026-10-07):
            // - SMB: the licence search.smb.museum states for the image (image_rights), else
            //   CC BY-NC-SA, which museum-digital states for every collection
            // - Met Open Access images are public domain: CC0
            // - V&A image meta: "© Victoria and Albert Museum, London" (no open licence)
            // - AIC: CC0 only for public-domain works, which isn't stored per object yet,
            //   so no licence is claimed
            // - Walters: images and metadata CC0 (Rights and Reproductions page), shown from
            //   the museum's own Wikimedia Commons upload
            // - Smithsonian (National Museum of Asian Art): only images whose media record says
            //   CC0 are linked; image_rights holds the CC0 URI, so the per-object credit applies
            // - Weltmuseum Wien: KHM-Museumsverband image database terms (AGB_Bilddatenbank.pdf,
            //   checked 2026-10-29): non-commercial use under CC BY-NC-SA 4.0, and the notice
            //   must read "©KHM-Museumsverband" directly at each image
            const CREDITS: Record<string, string> = {
              "The Metropolitan Museum of Art": "The Metropolitan Museum of Art · CC0",
              "Art Institute of Chicago": "© Art Institute of Chicago",
              "Victoria and Albert Museum": "© Victoria and Albert Museum, London",
              "The Walters Art Museum": "The Walters Art Museum · CC0",
              "Weltmuseum Wien": "©KHM-Museumsverband, Weltmuseum Wien · CC BY-NC-SA 4.0",
            }
            const institution = currentObject.attributes.institution_name || ""
            const sourceUrl = getLinkUrl()
            // Per-object licence (image_rights), stored for institutions indexed via
            // Europeana, whose images carry their own CC licence each.
            const rights = currentObject.attributes.image_rights
            const rightsText = rightsLabel(rights)
            const credit = isWithdrawn(currentObject)
              // No image: the museum withdrew the record that stated its licence.
              ? `© ${institution} · No image licence`
              : SMB_COLLECTIONS.has(institution)
                // Phones: SMB's own abbreviation, so the credit fits one line next to the mark.
                ? `${isPublicDomain(rights) ? "" : "© "}${institution}, ${isMobile ? "SMB" : "Staatliche Museen zu Berlin"} · ${smbImageLicence(rights)}`
                : CREDITS[institution]
                  || (rightsText ? `${isPublicDomain(rights) ? "" : "© "}${institution} · ${rightsText}` : "")
                  || (institution ? `© ${institution}` : "")
            const style = { fontSize: "9px", color: "#2a2a2a", textDecoration: "none" }

            // One line always: the institution name shrinks with an ellipsis, the licence stays whole.
            const linkText = { fontSize: "9px", color: "#2a2a2a" }
            const parts = (credit || "View source").split(" · ")
            const licence = parts.length > 1 ? parts.pop() : ""
            const creditName = parts.join(" · ")
            if (sourceUrl) {
              return (
                <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline" title={credit} style={{ fontSize: "9px", color: "#2a2a2a" }} onClick={() => trackOutbound(sourceUrl, "credit")}>
                  <span style={linkText}>{creditName}</span>
                  {licence && <span style={linkText}>{" · "}{licence}</span>}
                </a>
              )
            }
            if (credit) return <span style={style}>{credit}</span>
            return null
          })()}
          </div>
          </div>
        </div>
          </div>
        </div>




        {/* The institution's own page: the full width, white with the link-blue text. */}
        {(() => {
          const pageUrl = getLinkUrl()
          const showLink = !!pageUrl && /^https?:\/\//i.test(pageUrl)
          if (!showLink) return null
          const bar = "text-link flex w-full items-center gap-3 h-11 px-4 rounded-md border border-input bg-white shadow-sm hover:bg-accent transition-colors text-left"
          return (
            <div className="px-4 pt-3 pb-4 bg-white ">
              <a
                href={pageUrl!}
                target="_blank"
                rel="noopener noreferrer"
                className={bar}
                style={{ color: "hsl(var(--link))" }}
                title={pageUrl!}
                aria-label={`Open the institution's page: ${pageUrl}`}
                onClick={() => trackOutbound(pageUrl, "link_bar")}
              >
                <Globe className="h-5 w-5 flex-shrink-0" style={{ color: "hsl(var(--link))" }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm" style={{ color: "hsl(var(--link))" }}>{pageUrl}</span>
                <ArrowUpRight className="h-5 w-5 flex-shrink-0" stroke="hsl(var(--link))" style={{ color: "hsl(var(--link))" }} aria-hidden="true" />
              </a>
            </div>
          )
        })()}
      </div>
    </>
  )
}
