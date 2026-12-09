"use client"

import { useState, useRef, useEffect, useMemo, useCallback } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, ChevronUp, Check, Download, FileText, FileJson, Globe, Loader2, List } from "lucide-react"
import { IconArtifacts, IconSearch, IconClose, IconDownloadCsv, IconShare, IconGridSize, IconGroupGrid } from "@/components/icons"
import { fetchMuseumObjectByImage, fetchObjectsByCountry } from "@/lib/api"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import PlaceCardsSection from "./place-cards-section"
import ObjectGrid from "@/components/object-grid"
import ObjectImage from "@/components/object-image"
import type { MuseumObject } from "@/types"
import ImageGallery from "@/components/image-gallery"
import { Spinner } from "@/components/ui/spinner"
import InfoPanel from "./info-panel"
import type { EraBucket } from "@/lib/era-buckets"
import type { DateBucketCounts } from "@/lib/api"
import { track } from "@/lib/analytics"
import { HALF_CONTROLS_RIGHT, HALF_PANEL_WIDTH, OBJECT_PANEL_WIDTH, SIDE_PANEL_WIDTH } from "@/lib/desktop-layout"
import type { PrecisePlace } from "@/lib/api"
import PrecisePlaceRows from "@/components/map/precise-place-rows"
import { SITE_URL, SITE_HOST } from "@/lib/site"

const EXPORT_ROW_CAP = 5000
const EXPORT_TOOLTIP = "Select a place or artifact to export."
const exportCountFormatter = new Intl.NumberFormat("en-US")
const REPORT_ISSUE_URL = "https://github.com/hburakyel/ex-situ/issues/new"

export type ContainerSize = "default" | "expanded" | "minimized"

export type FacetedFilters = {
  institutions: string[]
  countries: string[]
  cities: string[]
  era?: EraBucket | null
  migrationEra?: EraBucket | null
}

export type DrillLevel = "global" | "country" | "objects"

export interface BreadcrumbSegment {
  label: string
  level: DrillLevel
}

export interface GroupedOrigin {
  country: string
  totalCount: number
  institutions: string[]
  lat: number
  lng: number
}

export interface GroupedSite {
  name: string
  displayName: string
  rawNames: string[]
  totalCount: number
  institutions: string[]
  lat: number
  lng: number
}

export interface InstitutionItem {
  name: string
  count: number
}


// Mobile layout: the object panel is the page and the map a card on top of it
// (page.tsx). The bottom-sheet code paths below stay behind this flag for now.
const MOBILE_FULL_SCREEN = true

interface ObjectPanelProps {
  objects: MuseumObject[]
  onLoadMore: () => void
  hasMore: boolean
  totalCount: number
  isLoading: boolean
  onObjectClick: (longitude: number, latitude: number, object?: MuseumObject) => void
  onObjectHover?: (placeName: string | null) => void
  isMobile?: boolean
  viewMode: "grid" | "list"
  setViewMode: (mode: "grid" | "list") => void
  containerSize: ContainerSize
  setContainerSize: (size: ContainerSize) => void
  // Mobile drill-down props (only used on mobile)
  drillLevel?: DrillLevel
  breadcrumb?: BreadcrumbSegment[]
  onBreadcrumbClick?: (level: DrillLevel) => void
  groupedOrigins?: GroupedOrigin[]
  sitesByCountry?: Map<string, Set<string>>
  isLoadingOrigins?: boolean
  onOriginClick?: (country: string, lat?: number, lng?: number) => void
  groupedSites?: GroupedSite[]
  drillInstitutions?: InstitutionItem[]
  activeSite?: string | null
  precisePlaces?: PrecisePlace[]
  activePrecise?: string | null
  onTogglePrecise?: (place: PrecisePlace) => void
  activeCountry?: string | null
  activeInstitution?: string | null
  onToggleSite?: (site: string, lat?: number, lng?: number) => void
  onToggleInstitution?: (inst: string) => void
  isLoadingSubArcs?: boolean
  locationName?: string
  arcCount?: number
  collectionCount?: number
  allObjects?: MuseumObject[]
  facetedFilters?: FacetedFilters
  onFacetedFiltersChange?: (filters: FacetedFilters) => void
  onCommandPaletteOpen?: () => void
  dateBuckets?: DateBucketCounts | null
  linkObjects?: MuseumObject[]
  initialGalleryArtifact?: MuseumObject | null
  /** Hide the panel — desktop only. */
  onCloseContainer?: () => void
  /** Desktop: the panel is hidden; only its buttons stay, on the map. */
  closed?: boolean
  onShowContainer?: () => void
  /** Mobile: whether the map card is showing, and the button that shows/puts it away. */
  mapOpen?: boolean
  onMapToggle?: () => void
  /** Mobile: the map card steps aside while the gallery is open. */
  onGalleryOpenChange?: (open: boolean) => void
  /** Desktop: the side panel is closed; in the grid view the panel takes its room. */
  sideCollapsed?: boolean
  halfScreen?: boolean
  /** Desktop grid view: its map card is closed, and the header's button that closes/opens it. */
  gridMapHidden?: boolean
  onGridMapToggle?: () => void
}

// The object panel's menus (Display, Export) look alike: a muted title, then rows.
const MENU_CONTENT = "min-w-[180px]"
const MENU_LABEL = "text-sm font-normal text-gray-500"
const MENU_ITEM = "gap-2 cursor-pointer text-sm"

// Desktop grid view with its map card open: the card's close button sits on its top right;
// Export, Share and Display stay in the header, with the objects. It goes to <body> because
// the panel lies under the card.
function MapCardButtons({ onCard, children }: { onCard: boolean; children: React.ReactNode }) {
  if (!onCard || typeof document === "undefined") return <>{children}</>
  return createPortal(
    // Like the map's home button, 0.75rem inside the card (and its 1px stroke), in line with it.
    <div className="fixed z-40 overflow-hidden rounded-xl bg-white shadow-lg [&>button]:h-10 [&>button]:w-10"
      style={{ top: "calc(var(--edge) + 0.75rem + 1px)", right: "calc(var(--edge) + 0.75rem + 1px)" }}>
      {children}
    </div>,
    document.body,
  )
}

export default function ObjectPanel({
  objects,
  onLoadMore,
  hasMore,
  totalCount,
  isLoading,
  onObjectClick,
  onObjectHover,
  isMobile = false,
  viewMode,
  setViewMode,
  containerSize,
  setContainerSize,
  drillLevel = "global",
  breadcrumb = [],
  onBreadcrumbClick,
  groupedOrigins = [],
  sitesByCountry = new Map(),
  isLoadingOrigins = false,
  onOriginClick,
  groupedSites = [],
  drillInstitutions = [],
  activeSite = null,
  precisePlaces = [],
  activePrecise = null,
  onTogglePrecise,
  activeCountry = null,
  activeInstitution = null,
  onToggleSite,
  onToggleInstitution,
  isLoadingSubArcs = false,
  locationName,
  arcCount = 0,
  collectionCount = 0,
  allObjects = [],
  facetedFilters = { institutions: [], countries: [], cities: [] },
  onFacetedFiltersChange,
  onCommandPaletteOpen,
  dateBuckets = null,
  linkObjects = [],
  initialGalleryArtifact,
  onCloseContainer,
  closed = false,
  onShowContainer,
  mapOpen,
  onMapToggle,
  onGalleryOpenChange,
  sideCollapsed = false,
  halfScreen = false,
  gridMapHidden = false,
  onGridMapToggle,
}: ObjectPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [galleryOpen, setGalleryOpen] = useState(false)
  // A global-view preview card's real object, looked up by its image on click.
  const previewLookupRef = useRef<"pending" | "found" | "failed">("found")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [galleryArtifact, setGalleryArtifact] = useState<MuseumObject | null>(null)
  const closeGallery = () => {
    gallerySnapshot.current = []
    setGalleryArtifact(null)
    setSelectedIndex(0)
    setGalleryOpen(false)
  }
  // Snapshot of gallery objects taken at click time so the gallery stays open
  // while the background drill-down empties and refills containerObjects.
  const gallerySnapshot = useRef<MuseumObject[]>([])
  const previousGalleryScopeRef = useRef({
    activeCountry,
    activeSite,
    activeInstitution,
  })
  // A gallery-triggered click changes activeCountry/Site/Institution in the
  // same tick it opens the gallery — set right before that so the
  // close-on-scope-change effect below skips its very next run instead of
  // closing the gallery before it ever paints.
  const suppressCloseOnScopeChangeRef = useRef(false)
  const [showOrigins, setShowOrigins] = useState(false)
  const [showSites, setShowSites] = useState(false)
  const [showCollections, setShowCollections] = useState(true)
  // Places/Time/Collections drill-down block: hidden while the object grid is
  // scrolled down (frees up room for the grid), brought back on scroll-up.
  const [drillSectionsVisible, setDrillSectionsVisible] = useState(true)
  // Mobile: the header icons unfold one block under the header at a time — the About
  // text (info icon) or the search box + Places/Time/Collections (search icon).
  const [mobileHeaderPanel, setMobileHeaderPanel] = useState<"search" | "about" | null>(null)
  const toggleMobileHeaderPanel = (panel: "search" | "about") => setMobileHeaderPanel((cur) => (cur === panel ? null : panel))
  // One scrolling panel with the header (breadcrumb, info/globe/search/grid icons,
  // unfolding search + Places/Time/Collections) on top of the grid: always on phones,
  // and on desktop while the panel is expanded (full page, covering the side panel).
  // Desktop expanded is the grid view: the map and this panel swap places. The panel
  // becomes the background (white, where the map was), its header and grid between the
  // side panel and the map, which becomes a card in the panel's place, as on phones
  // (map-client.tsx). Closing that card gives the grid its room; the side panel stays.
  const gridView = !isMobile && containerSize === "expanded"
  const unifiedPanel = isMobile && MOBILE_FULL_SCREEN
  // Grid view: the grid's right edge, 1rem from the map card, or the right margin
  // while the card is closed.
  const gridRight = gridMapHidden ? "var(--edge)" : halfScreen ? HALF_CONTROLS_RIGHT : `calc(${OBJECT_PANEL_WIDTH} + var(--edge) + 1rem)`
  const denseGrid = containerSize === "expanded" && (unifiedPanel || (gridView && gridMapHidden))
  const [showCopied, setShowCopied] = useState(false)
  // Grid density: null = the responsive default; otherwise a fixed column count
  // (remembered per browser): 1 (Feed) or 2 (Grid) on phones, 4 (Spacious) on desktop.
  const [gridColumns, setGridColumns] = useState<number | null>(null)
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("exsitu:grid-columns"))
      if (saved === 1 || saved === 2 || saved === 4) setGridColumns(saved)
      else if (saved === 3) setGridColumns(2) // phones used to have 3 per row
    } catch {}
  }, [])
  // A value saved on the other kind of screen is ignored.
  // Desktop: 4 (Spacious) only where the grid has the page to itself (map card closed).
  const activeGridColumns = isMobile
    ? (gridColumns === 1 || gridColumns === 2 ? gridColumns : null)
    : (denseGrid && gridColumns === 4 ? 4 : null)
  const setGridSize = (n: number | null) => {
    setGridColumns(n)
    try {
      if (n === null) localStorage.removeItem("exsitu:grid-columns")
      else localStorage.setItem("exsitu:grid-columns", String(n))
    } catch {}
  }
  // Grid or list (remembered per browser).
  const [objectView, setObjectView] = useState<"grid" | "list">("grid")
  useEffect(() => {
    try { if (localStorage.getItem("exsitu:object-view") === "list") setObjectView("list") } catch {}
  }, [])
  const showObjectView = (next: "grid" | "list") => {
    setObjectView(next)
    try { localStorage.setItem("exsitu:object-view", next) } catch {}
  }
  const isGrid = objectView === "grid"
  // The drill-down as image cards, only when Group is chosen in Display (remembered per browser).
  const [placesStyle, setPlacesStyle] = useState<"off" | "cards">("off")
  useEffect(() => {
    try {
      const saved = localStorage.getItem("exsitu:places-view")
      if (saved === "1" || saved === "cards") setPlacesStyle("cards")
    } catch {}
  }, [])
  const showPlaces = (next: "off" | "cards") => {
    setPlacesStyle(next)
    try { localStorage.setItem("exsitu:places-view", next) } catch {}
  }
  const placesMode = placesStyle !== "off"
  // Is there still a level of groups to open? When the drill-down ends the cards give way to
  // the objects, and the Display menu shows Grid (two to a row).
  const groupsLeft = drillLevel === "global" && !activeCountry ? groupedOrigins.length > 0
    : activeSite ? precisePlaces.length > 0 && !activePrecise
    : groupedSites.length > 0
  // One Display menu, as on Are.na. Phones: Feed (one per row), Grid (three per row),
  // List. Desktop grid view: Grid (three per row, as beside the map), List.
  // Desktop grid view: Grid (three per row) beside the map card; with the card closed,
  // Grid (four per row) or Dense (the full page's columns).
  type DisplayKey = "feed" | "grid" | "spacious" | "dense" | "list" | "places"
  const displayMode: DisplayKey = !isGrid ? "list"
    : placesMode && groupsLeft ? "places"
    : isMobile ? (placesMode ? "grid" : activeGridColumns === 1 ? "feed" : "grid")
    : !denseGrid ? "grid"
    : activeGridColumns === 4 ? "spacious" : "dense"
  const showGrid = (n: number | null) => { setGridSize(n); showObjectView("grid"); showPlaces("off") }
  const groupOption = { key: "places" as DisplayKey, label: "Group", icon: <IconGroupGrid className="w-5 h-5" />, pick: () => { showObjectView("grid"); showPlaces("cards") } }
  const listOption = { key: "list" as DisplayKey, label: "List", icon: <List className="w-5 h-5" />, pick: () => { showObjectView("list"); showPlaces("off") } }
  const displayOptions = isMobile ? [
    { key: "feed" as DisplayKey, label: "Feed", icon: <IconGridSize className="w-5 h-5" columns={1} />, pick: () => showGrid(1) },
    { key: "grid" as DisplayKey, label: "Grid", icon: <IconGridSize className="w-5 h-5" columns={2} />, pick: () => showGrid(2) },
    ...(groupsLeft ? [groupOption] : []),
    listOption,
  ] : denseGrid ? [
    { key: "spacious" as DisplayKey, label: "Grid", icon: <IconGridSize className="w-5 h-5" columns={3} />, pick: () => showGrid(4) },
    { key: "dense" as DisplayKey, label: "Dense", icon: <IconGridSize className="w-5 h-5" columns={5} />, pick: () => showGrid(null) },
    ...(groupsLeft ? [groupOption] : []),
    listOption,
  ] : [
    { key: "grid" as DisplayKey, label: "Grid", icon: <IconGridSize className="w-5 h-5" columns={3} />, pick: () => { showObjectView("grid"); showPlaces("off") } },
    ...(groupsLeft ? [groupOption] : []),
    listOption,
  ]
  const viewButtons = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0 data-[state=open]:bg-gray-200" title="Display" aria-label="Display">
          {displayOptions.find((o) => o.key === displayMode)!.icon}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={MENU_CONTENT}>
        <DropdownMenuLabel className={MENU_LABEL}>Display</DropdownMenuLabel>
        {displayOptions.map((o) => (
          <DropdownMenuItem key={o.key} onClick={o.pick} className={MENU_ITEM}>
            <Check className={`h-4 w-4 ${displayMode === o.key ? "" : "invisible"}`} />
            {o.icon}
            {o.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
  // The narrow panel has two choices: one button goes straight to the other. Like the
  // toggle and the menu, its icon shows what's on. The wide grid keeps the menu.
  const otherDisplay = displayOptions.find((o) => o.key !== displayMode)!
  const displaySwitch = (
    <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0" onClick={otherDisplay.pick} title={otherDisplay.label} aria-label={`Show as ${otherDisplay.label.toLowerCase()}`}>
      {displayOptions.find((o) => o.key === displayMode)!.icon}
    </Button>
  )
  const [isExporting, setIsExporting] = useState(false)
  const hasSiteExportScope = Boolean(activeSite)
  const hasTerritoryExportScope = Boolean(activeCountry) && !activeSite
  const hasExportScope = hasSiteExportScope || hasTerritoryExportScope
  // The menu says what it would export, also while the grid is hidden.
  const exportTitle = activeSite || activeCountry ? `Export · ${activeSite || activeCountry}` : "Export"
  const cappedExportCount = hasTerritoryExportScope ? Math.min(totalCount, EXPORT_ROW_CAP) : totalCount
  const exportCapNote = hasTerritoryExportScope
    ? `${exportCountFormatter.format(cappedExportCount)} of ${exportCountFormatter.format(totalCount)}`
    : undefined

  // The gallery steps through the same objects as the grid — all of them; objects
  // without a loadable image show their inventory number instead.
  const galleryObjects = objects

  // ── Mobile bottom-sheet drag-to-resize ──
  const containerSizeRef = useRef<ContainerSize>(containerSize)
  const dragStartY = useRef(0)
  const dragStartTime = useRef(0)
  const dragStartSize = useRef<ContainerSize>("default")
  // "idle" → no gesture | "deciding" → content area (up=expand, down=scroll) | "deciding-header" → header area (both directions → drag) | "dragging" → sheet is being dragged
  const touchPhase = useRef<"idle" | "deciding" | "deciding-header" | "dragging">("idle")
  const touchStartScrollTop = useRef(0)
  // Cooldown: timestamp after which new touch gestures are accepted (prevents double-snap on fast swipes)
  const snapCooldownUntil = useRef(0)
  // Wheel: separate debounce timer — extends as long as wheel events keep firing (momentum scroll)
  const wheelLockTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wheelLocked = useRef(false)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const drillSectionsScrollTopRef = useRef(0)
  const prefersReducedMotion = useRef(false)
  const [liveHeight, setLiveHeight] = useState<number | null>(null)

  // No size animation right after mount: on mobile the page switches the sheet to
  // "expanded" on first load, which otherwise plays as the sheet growing into place.
  const [sheetAnimated, setSheetAnimated] = useState(false)

  useEffect(() => {
    prefersReducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const id = window.setTimeout(() => setSheetAnimated(true), 500)
    return () => window.clearTimeout(id)
  }, [])

  // Keep containerSizeRef in sync
  useEffect(() => { containerSizeRef.current = containerSize }, [containerSize])

  // Desktop: Esc takes the expanded panel back to the map, unless something on top of it
  // (gallery, palette, a menu or popover) is open and takes the Esc itself.
  useEffect(() => {
    if (isMobile || containerSize !== "expanded" || galleryOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      if (document.querySelector('[role="dialog"], [role="menu"], [data-radix-popper-content-wrapper]')) return
      setContainerSize("default")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isMobile, containerSize, galleryOpen, setContainerSize])

  // Lock background body scroll when sheet is expanded on mobile (prevents page scroll behind)
  useEffect(() => {
    if (!isMobile) return
    if (containerSize === "expanded") {
      const prev = document.body.style.overflow
      document.body.style.overflow = "hidden"
      return () => { document.body.style.overflow = prev }
    }
  }, [isMobile, containerSize])

  // ── Mobile drag resize: window-level gesture handler (Apple Maps-style) ──
  //
  // Gesture decision logic:
  //   touch on handle        → immediately "dragging" (no deciding phase)
  //   touch on content area:
  //     finger moves UP   + sheet not expanded   → "dragging" (expand sheet)
  //     finger moves DOWN + scroll is at top     → "dragging" (shrink sheet)
  //     otherwise                                → "idle"    (let scroll happen)
  //
  // deltaY convention: positive = finger moved DOWN = sheet shrinks
  useEffect(() => {
    if (!isMobile || MOBILE_FULL_SCREEN) return

    const sizeToHeight = (size: ContainerSize): number => {
      const vh = window.innerHeight
      if (size === "expanded") return vh
      if (size === "minimized") return 0 // mobile: "minimized" = sheet hidden
      return Math.round(vh * 0.44)
    }

    const resolveSnap = (deltaY: number, velocity: number): ContainerSize => {
      // Always move at most ONE step at a time: minimized ↔ default ↔ expanded.
      // This prevents jumping directly from expanded to minimized or vice-versa.
      const order: ContainerSize[] = ["minimized", "default", "expanded"]
      const snapH: Record<ContainerSize, number> = {
        expanded: window.innerHeight,
        default: Math.round(window.innerHeight * 0.44),
        minimized: 0,
      }
      const idx = order.indexOf(dragStartSize.current)
      const currentH = sizeToHeight(dragStartSize.current) - deltaY
      // Upward intent (negative deltaY / negative velocity) → one step up
      if (velocity < -0.2 || deltaY < -30) return order[Math.min(idx + 1, order.length - 1)]
      // Downward intent → one step down
      if (velocity > 0.5 || deltaY > 70) return order[Math.max(idx - 1, 0)]
      // Slow drag → nearest snap point (still capped to one step from start)
      const nearest = (Object.keys(snapH) as ContainerSize[]).reduce((best, k) =>
        Math.abs(currentH - snapH[k]) < Math.abs(currentH - snapH[best]) ? k : best
      )
      const nearestIdx = order.indexOf(nearest)
      // Clamp to one step away from where we started
      const clampedIdx = Math.max(idx - 1, Math.min(idx + 1, nearestIdx))
      return order[clampedIdx]
    }

    // Returns true if `el` is inside a scrollable container that isn't the main scroll root.
    // This prevents accordion / nested-scroll areas from triggering sheet expansion.
    const isInsideNestedScroll = (target: EventTarget | null): boolean => {
      let el = target as HTMLElement | null
      const root = scrollContainerRef.current
      while (el && el !== root) {
        const style = window.getComputedStyle(el)
        const oy = style.overflowY
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight) {
          return true
        }
        el = el.parentElement
      }
      return false
    }

    const onTouchStart = (e: TouchEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) return
      // Ignore new gesture while snap animation is playing
      if (Date.now() < snapCooldownUntil.current) return
      dragStartY.current = e.touches[0].clientY
      dragStartTime.current = Date.now()
      dragStartSize.current = containerSizeRef.current
      touchStartScrollTop.current = scrollContainerRef.current?.scrollTop ?? 0
      if (handleRef.current?.contains(e.target as Node)) {
        // Handle touch → always resize the sheet
        touchPhase.current = "dragging"
      } else if (headerRef.current?.contains(e.target as Node)) {
        // Header touch: accordion/nested scroll areas scroll freely; bare header resizes
        if (isInsideNestedScroll(e.target)) {
          touchPhase.current = "idle"
        } else if (containerSizeRef.current === "expanded") {
          // Expanded: header drag can shrink the sheet (downward = shrink)
          touchPhase.current = "dragging"
        } else {
          // Non-expanded: both directions can resize — use deciding-header
          touchPhase.current = "deciding-header"
        }
      } else if (scrollContainerRef.current?.contains(e.target as Node)) {
        if (containerSizeRef.current === "expanded") {
          // Expanded: content always scrolls freely, sheet can only shrink via handle
          touchPhase.current = "idle"
        } else {
          // Default/minimized: upward swipe on grid → expand sheet; downward → scroll
          touchPhase.current = "deciding"
        }
      } else {
        // Outside scroll container: only allow deciding in non-expanded states
        touchPhase.current = containerSizeRef.current === "expanded" ? "idle" : "deciding"
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (touchPhase.current === "idle") return

      // deltaY: positive = finger moved DOWN
      const deltaY = e.touches[0].clientY - dragStartY.current

      if (touchPhase.current === "deciding") {
        if (Math.abs(deltaY) < 8) return // not committed yet
        if (deltaY < 0 && dragStartSize.current !== "expanded") {
          // Upward → expand sheet
          touchPhase.current = "dragging"
        } else {
          // Downward in content area → scroll, never shrink
          touchPhase.current = "idle"
          return
        }
      }

      if ((touchPhase.current as string) === "deciding-header") {
        if (Math.abs(deltaY) < 8) return // not committed yet
        // Header: both up (expand) and down (shrink) become dragging
        touchPhase.current = "dragging"
      }

      // nested-scroll: only allow sheet shrink on downward drag when main scroll is at top
      if ((touchPhase.current as string) === "nested-scroll") {
        if (deltaY > 8 && touchStartScrollTop.current <= 4) {
          touchPhase.current = "dragging"
        } else {
          // let the nested element scroll freely — don't preventDefault
          return
        }
      }

      if (touchPhase.current === "dragging") {
        e.preventDefault()
        const baseH = sizeToHeight(dragStartSize.current)
        setLiveHeight(Math.max(88, Math.min(window.innerHeight, baseH - deltaY)))
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      // Tap-to-expand: phase still "deciding" (never moved enough) + short duration
      // → cycle to next size up. Skip if tap target is interactive so buttons/links work.
      if (touchPhase.current === "deciding" || (touchPhase.current as string) === "deciding-header") {
        const deltaTime = Date.now() - dragStartTime.current
        const target = e.target as HTMLElement | null
        const isInteractive = !!target?.closest(
          'button, a, input, textarea, select, [role="button"], [role="link"], [data-no-sheet-tap]'
        )
        if (!isInteractive && deltaTime < 250) {
          const order: ContainerSize[] = ["minimized", "default", "expanded"]
          const idx = order.indexOf(containerSizeRef.current)
          if (idx < order.length - 1) setContainerSize(order[idx + 1])
        }
        touchPhase.current = "idle"
        return
      }
      if (touchPhase.current !== "dragging") {
        touchPhase.current = "idle"
        return
      }
      const deltaY = e.changedTouches[0].clientY - dragStartY.current
      const deltaTime = Date.now() - dragStartTime.current
      const velocity = deltaY / Math.max(deltaTime, 1)
      setContainerSize(resolveSnap(deltaY, velocity))
      setLiveHeight(null)
      touchPhase.current = "idle"
      // Block new gestures for 350ms (= animation duration) so a fast swipe can't chain two snaps
      snapCooldownUntil.current = Date.now() + 350
    }

    // Mouse events for desktop drag testing (handle only, via onMouseDown on handle)
    const onMouseMove = (e: MouseEvent) => {
      if (touchPhase.current !== "dragging") return
      const deltaY = e.clientY - dragStartY.current
      const baseH = sizeToHeight(dragStartSize.current)
      setLiveHeight(Math.max(88, Math.min(window.innerHeight, baseH - deltaY)))
    }

    const onMouseUp = (e: MouseEvent) => {
      if (touchPhase.current !== "dragging") return
      const deltaY = e.clientY - dragStartY.current
      const deltaTime = Date.now() - dragStartTime.current
      // Small movement: let onClick handle the cycle (avoid double-firing)
      if (Math.abs(deltaY) < 5 && deltaTime < 300) {
        setLiveHeight(null)
        touchPhase.current = "idle"
        return
      }
      const velocity = deltaY / Math.max(deltaTime, 1)
      setContainerSize(resolveSnap(deltaY, velocity))
      setLiveHeight(null)
      touchPhase.current = "idle"
    }

    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: false })
    window.addEventListener("touchend", onTouchEnd)
    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
    return () => {
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onTouchEnd)
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)
    }
  }, [isMobile, setContainerSize])

  // ── Wheel-to-resize (mobile only) ──
  // Debounce-lock pattern: the first wheel event in a gesture fires the snap.
  // Every subsequent event (including momentum scroll) resets a 600ms timer.
  // The lock lifts only after wheel events fully stop — so momentum can never
  // trigger a second snap within the same gesture.
  // Desktop: completely disabled.
  useEffect(() => {
    if (!isMobile || MOBILE_FULL_SCREEN) return
    const panel = containerRef.current
    if (!panel) return

    const unlock = () => { wheelLocked.current = false }

    const onWheel = (e: WheelEvent) => {
      const scrollEl = scrollContainerRef.current
      if (scrollEl && !scrollEl.contains(e.target as Node)) return

      // Always extend the debounce timer — this keeps the lock alive during momentum
      if (wheelLockTimer.current) clearTimeout(wheelLockTimer.current)
      wheelLockTimer.current = setTimeout(unlock, 600)

      // If already locked after a snap:
      // - In expanded state, let content scroll freely (don't block the grid).
      // - In other states, suppress the event so momentum can't re-trigger a snap.
      if (wheelLocked.current) {
        if (containerSizeRef.current !== "expanded") e.preventDefault()
        return
      }

      // Expanded: only handle/header can resize — never trigger sheet change from grid scroll
      if (containerSizeRef.current === "expanded") return

      const atTop = (scrollEl?.scrollTop ?? 0) <= 2
      const order: ContainerSize[] = ["minimized", "default", "expanded"]
      const idx = order.indexOf(containerSizeRef.current)
      const hasScrollableContent = !!(scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 4)

      if (e.deltaY > 0 && atTop && idx < order.length - 1) {
        // Scroll DOWN → expand sheet (one step), then lock
        e.preventDefault()
        setContainerSize(order[idx + 1])
        wheelLocked.current = true
      } else if (e.deltaY < 0 && idx > 0 && !hasScrollableContent) {
        // Scroll UP → shrink sheet (one step), then lock
        e.preventDefault()
        setContainerSize(order[idx - 1])
        wheelLocked.current = true
      }
    }

    panel.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      panel.removeEventListener("wheel", onWheel)
      if (wheelLockTimer.current) clearTimeout(wheelLockTimer.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, setContainerSize])


  // Reset when the grid (re)mounts (e.g. sheet leaves "minimized") since it starts at scrollTop 0.
  useEffect(() => {
    if (!isMobile) return
    drillSectionsScrollTopRef.current = 0
    setDrillSectionsVisible(true)
  }, [isMobile, containerSize])

  // Share current URL to clipboard
  const handleShare = useCallback(async () => {
    const url = window.location.href
    track("share_click", { target: "view" })
    try {
      await navigator.clipboard.writeText(url)
      setShowCopied(true)
      setTimeout(() => setShowCopied(false), 2000)
    } catch {
      // Fallback for older browsers
      const input = document.createElement('input')
      input.value = url
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setShowCopied(true)
      setTimeout(() => setShowCopied(false), 2000)
    }
  }, [])

  // Filter chip helpers
  const activeFilterCount = facetedFilters.countries.length + facetedFilters.cities.length + facetedFilters.institutions.length +
    (facetedFilters.era ? 1 : 0) + (facetedFilters.migrationEra ? 1 : 0)
  const removeFilter = useCallback((type: keyof Omit<FacetedFilters, "era" | "migrationEra">, value: string) => {
    if (!onFacetedFiltersChange) return
    onFacetedFiltersChange({
      ...facetedFilters,
      [type]: facetedFilters[type].filter(v => v !== value),
    })
  }, [facetedFilters, onFacetedFiltersChange])
  const removeEraFilter = useCallback(() => {
    onFacetedFiltersChange?.({ ...facetedFilters, era: null })
  }, [facetedFilters, onFacetedFiltersChange])
  const removeMigrationFilter = useCallback(() => {
    onFacetedFiltersChange?.({ ...facetedFilters, migrationEra: null })
  }, [facetedFilters, onFacetedFiltersChange])
  const toggleEra = useCallback((bucket: EraBucket) => {
    onFacetedFiltersChange?.({ ...facetedFilters, era: facetedFilters.era?.id === bucket.id ? null : bucket })
  }, [facetedFilters, onFacetedFiltersChange])

  // Match museum objects to wiki link cards by place/origin overlap
  const wikiLinks = useMemo(() => {
    if (linkObjects.length === 0 || objects.length === 0) return [] as { museum: MuseumObject; linkCard: MuseumObject }[]

    // Build tokens from each wiki object title
    const wikiIndex = linkObjects.map(w => {
      const title = (w.attributes.title || '').toLowerCase()
      const tokens = title.split(/[\s\-_,()]+/).filter(t => t.length > 2)
      return { obj: w, title, tokens }
    })

    const pairs: { museum: MuseumObject; linkCard: MuseumObject }[] = []
    const usedWiki = new Set<string>()

    for (const m of objects) {
      if (String(m.id).startsWith('wiki-')) continue // skip wiki objects in main list

      const placeName = (m.attributes.place_name || '').toLowerCase()
      const origin = (m.attributes.normalized_origin || '').toLowerCase()
      const country = (m.attributes.country_en || '').toLowerCase()
      const city = (m.attributes.city_en || '').toLowerCase()

      const museumTokens = [
        ...placeName.split(/[\s\-_,()]+/),
        ...origin.split(/[\s\-_,()]+/),
        ...country.split(/[\s\-_,()]+/),
        ...city.split(/[\s\-_,()]+/),
      ].filter(t => t.length > 2)

      for (const w of wikiIndex) {
        if (usedWiki.has(w.obj.id)) continue

        // substring match: wiki title contains place/origin or vice-versa
        const matched =
          (placeName && placeName.length > 2 && (w.title.includes(placeName) || placeName.includes(w.title))) ||
          (origin && origin.length > 2 && (w.title.includes(origin) || origin.includes(w.title))) ||
          (country && country.length > 2 && w.title.includes(country)) ||
          // token overlap
          w.tokens.some(wt => museumTokens.some(mt => wt.includes(mt) || mt.includes(wt)))

        if (matched) {
          pairs.push({ museum: m, linkCard: w.obj })
          usedWiki.add(w.obj.id)
          break // one link per museum object
        }
      }
    }

    return pairs
  }, [objects, linkObjects])

  // Close gallery when objects become empty or selectedIndex goes out of bounds.
  // While gallery is open we use the snapshot so a background drill-down
  // (which temporarily empties containerObjects) cannot close the gallery.
  // Skip when showing a deep-linked artifact (galleryArtifact overrides objects[]).
  useEffect(() => {
    if (galleryArtifact) return
    const active = gallerySnapshot.current.length > 0 ? gallerySnapshot.current : galleryObjects
    if (galleryOpen && active.length === 0) {
      setGalleryOpen(false)
      setSelectedIndex(0)
    } else if (galleryOpen && selectedIndex >= active.length) {
      setSelectedIndex(Math.max(0, active.length - 1))
    }
  }, [galleryObjects, galleryOpen, selectedIndex, galleryArtifact])

  // Deep-link: auto-open gallery when a specific artifact is passed via prop
  useEffect(() => {
    if (!initialGalleryArtifact || galleryOpen) return
    setGalleryArtifact(initialGalleryArtifact)
    setSelectedIndex(0)
    setGalleryOpen(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGalleryArtifact])

  // Once site objects load, switch gallery from single-artifact mode to full list.
  // Using galleryKey forces ImageGallery to remount with the correct initialIndex.
  const [galleryKey, setGalleryKey] = useState(0)

  // Gallery fade-in: two-frame flush triggers CSS transition from opacity:0 → opacity:1
  const [galleryVisible, setGalleryVisible] = useState(false)
  useEffect(() => {
    if (galleryOpen) {
      const id = requestAnimationFrame(() =>
        requestAnimationFrame(() => setGalleryVisible(true))
      )
      return () => cancelAnimationFrame(id)
    } else {
      setGalleryVisible(false)
    }
  }, [galleryOpen])

  useEffect(() => { onGalleryOpenChange?.(galleryOpen) }, [galleryOpen, onGalleryOpenChange])

  // ── Mobile: gallery should always be at expanded size (Apple Maps detail behavior) ──
  // Remember the size before opening so we can restore it on close.
  const sizeBeforeGallery = useRef<ContainerSize | null>(null)
  useEffect(() => {
    if (!isMobile) return
    if (galleryOpen) {
      if (sizeBeforeGallery.current === null) {
        sizeBeforeGallery.current = containerSizeRef.current
        if (containerSizeRef.current !== "expanded") setContainerSize("expanded")
      }
    } else if (sizeBeforeGallery.current !== null) {
      setContainerSize(sizeBeforeGallery.current)
      sizeBeforeGallery.current = null
    }
  }, [galleryOpen, isMobile, setContainerSize])
  useEffect(() => {
    if (!galleryArtifact || !galleryOpen || galleryObjects.length === 0) return
    // Global-view preview cards are synthetic (id `preview-<cluster>`, no inventory
    // number/links — see allObjects in map/page.tsx) and never appear in the real
    // drilled-down list by id. Wait until the panel actually holds real data, then
    // fall back to matching by institution/place instead of exact id.
    const isPreviewArtifact = String(galleryArtifact.id).startsWith('preview-')
    const stillPreviewData = galleryObjects.every(o => String(o.id).startsWith('preview-'))
    if (isPreviewArtifact && stillPreviewData) return

    let idx = galleryObjects.findIndex(o => String(o.id) === String(galleryArtifact.id))
    if (idx === -1 && isPreviewArtifact) {
      const a = galleryArtifact.attributes
      // The sample image is usually not on the first loaded page. The click looks the
      // real object up by its image (previewLookupRef) and swaps it in; only when that
      // lookup found nothing does the gallery fall back to the list's first object.
      idx = a.img_url ? galleryObjects.findIndex(o => o.attributes.img_url === a.img_url) : -1
      if (idx === -1 && previewLookupRef.current !== "failed") return
      if (idx === -1) idx = 0
    }
    if (idx !== -1) {
      setSelectedIndex(idx)
      setGalleryArtifact(null)
      setGalleryKey(k => k + 1) // force remount so initialIndex is picked up
    }
  }, [galleryObjects, galleryArtifact, galleryOpen])

  useEffect(() => {
    const previousScope = previousGalleryScopeRef.current
    const scopeChanged =
      previousScope.activeCountry !== activeCountry ||
      previousScope.activeSite !== activeSite ||
      previousScope.activeInstitution !== activeInstitution

    previousGalleryScopeRef.current = {
      activeCountry,
      activeSite,
      activeInstitution,
    }

    if (isMobile || !galleryOpen || !scopeChanged) return

    if (suppressCloseOnScopeChangeRef.current) {
      suppressCloseOnScopeChangeRef.current = false
      return
    }

    closeGallery()
  }, [activeCountry, activeSite, activeInstitution, galleryOpen, isMobile])

  const getContainerStyle = (): React.CSSProperties => {
    if (isMobile && MOBILE_FULL_SCREEN) {
      // The page itself: full screen, scrolls as one; the map is a card on top (page.tsx).
      return { top: 0, left: 0, right: 0, bottom: 0, height: "100dvh", paddingTop: "env(safe-area-inset-top)" }
    }
    if (isMobile) {
      const shadow = "0 -2px 20px rgba(0,0,0,0.10), 0 8px 24px rgba(0,0,0,0.07)"
      // iOS-style spring: fast start, soft settle. 350ms feels natural without being heavy.
      const ease = "cubic-bezier(0.32,0.72,0,1)"
      const transition = prefersReducedMotion.current || !sheetAnimated
        ? "none"
        : `height 0.35s ${ease}, transform 0.35s ${ease}, border-radius 0.30s ${ease}, left 0.30s ${ease}, right 0.30s ${ease}, bottom 0.30s ${ease}`

      if (liveHeight !== null) {
        // During drag: always bottom-anchored so sheet grows/shrinks upward
        const isNearExpanded = liveHeight >= window.innerHeight * 0.9
        return {
          top: "auto",
          transition: "none",
          transform: "none",
          height: liveHeight,
          bottom: 0,
          left: 0,
          right: 0,
          borderRadius: isNearExpanded ? 0 : "24px 24px 0 0",
          boxShadow: isNearExpanded ? "none" : shadow,
          paddingBottom: "env(safe-area-inset-bottom)",
        }
      }

      switch (containerSize) {
        case "expanded":
          // Keep top:"auto" + bottom:0 so height animation always grows upward from bottom
          return { transition, transform: "none", top: "auto", bottom: 0, left: 0, right: 0, height: "100dvh", borderRadius: 0, boxShadow: "none" }
        case "minimized":
          // Mobile has no peek state: the sheet slides fully off screen and comes back
          // on the next map selection (page.tsx).
          return { transition, transform: "translateY(calc(100% + 32px))", pointerEvents: "none", top: "auto", bottom: 0, left: 0, right: 0, height: "44dvh", borderRadius: "24px 24px 0 0", boxShadow: "none" }
        case "default":
        default:
          // Bottom sheet: flush with the screen edges, rounded on top only; the home
          // indicator area is padded inside (paddingBottom) instead of a gap below.
          return { transition, transform: "none", top: "auto", bottom: 0, left: 0, right: 0, height: "44dvh", borderRadius: "24px 24px 0 0", boxShadow: shadow, paddingBottom: "env(safe-area-inset-bottom)" }
      }
    }

    // Desktop resize is instant: height goes between `auto` and a fixed value, which CSS
    // can't interpolate, so only the width animated and the two jarred. Instant also
    // avoids re-laying out the whole grid on every frame.
    const desktopTransition = "none"
    switch (containerSize) {
      case "expanded":
        return gridView ? {
          transition: desktopTransition,
          // Grid view: the background right of the side panel.
          left: sideCollapsed ? 0 : `calc(var(--edge) + ${SIDE_PANEL_WIDTH})`,
        } : {
          transition: desktopTransition,
          // Full page, edge to edge.
          width: "100%",
          height: "100dvh",
        }
      case "default":
      default:
        return {
          transition: desktopTransition,
          width: halfScreen ? HALF_PANEL_WIDTH : OBJECT_PANEL_WIDTH,
          height: "auto",
        }
    }
  }


  const toggleMinimize = () => {
    setContainerSize(containerSize === "minimized" ? "default" : "minimized")
  }

  const handleObjectClick = (longitude: number, latitude: number, index: number, object?: MuseumObject) => {
    // Resolve by id, not the passed index — the grid can re-sort/refetch
    // between render and click, making a positional index stale. `object` is
    // always the literal clicked item, so match on that first.
    const obj = object
      ? galleryObjects.find((o) => o.id === object.id) ?? object
      : index >= 0 ? galleryObjects[index] : null
    const selectedObject = obj || object
    if (!obj) {
      onObjectClick(longitude, latitude, selectedObject)
      return
    }
    // Wikipedia articles: open source link in new tab instead of gallery
    if (obj && String(obj.id).startsWith('wiki-') && obj.attributes?.source_link) {
      window.open(obj.attributes.source_link, '_blank', 'noopener,noreferrer')
      return
    }
    // Global-view preview cards are synthetic aggregates (no inventory number,
    // links, or real id) — open as a single-artifact placeholder and let the
    // effect above swap in the matching real object once the drill-down loads,
    // instead of freezing the gallery on thin preview data forever.
    if (obj && String(obj.id).startsWith('preview-')) {
      gallerySnapshot.current = []
      suppressCloseOnScopeChangeRef.current = true
      onObjectClick(longitude, latitude, obj)
      setGalleryArtifact(obj)
      setSelectedIndex(0)
      setGalleryOpen(true)
      // The card shows one object's image: open that object, not the list's first.
      previewLookupRef.current = "pending"
      const img = obj.attributes.img_url
      if (img) {
        fetchMuseumObjectByImage(img, obj.attributes.institution_name).then((real) => {
          previewLookupRef.current = real ? "found" : "failed"
          setGalleryArtifact((current) => (current?.id === obj.id ? (real ?? { ...current }) : current))
        })
      } else {
        previewLookupRef.current = "failed"
      }
      return
    }
    // Pass obj so the parent zooms to the right location and starts the
    // drill-down in the background. The snapshot keeps the gallery open
    // during the transition — when the user closes it the new objects are ready.
    const resolvedIndex = galleryObjects.findIndex((o) => o.id === obj.id)
    gallerySnapshot.current = [...galleryObjects]
    suppressCloseOnScopeChangeRef.current = true
    onObjectClick(longitude, latitude, obj)
    setSelectedIndex(resolvedIndex >= 0 ? resolvedIndex : 0)
    if (galleryObjects.length > 0) {
      setGalleryOpen(true)
    }
  }

  // ── Export helpers ────────────────────────────────────────────────

  const getMostSpecificPlaceName = (value?: string | null) => {
    if (!value) return "Unknown"
    const firstSegment = value
      .split(",")
      .map((part) => part.trim())
      .find(Boolean)
    return firstSegment || value.trim() || "Unknown"
  }

  const normalizeComparableValue = (value?: string | number | null) => String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[?.,;:]+$/g, "")
    .replace(/\s+/g, " ")

  const hasCountryOnlyOrigin = (artifact: MuseumObject) => {
    const attrs = artifact.attributes
    const normalizedPlace = normalizeComparableValue(attrs.place_name)
    const normalizedCity = normalizeComparableValue(attrs.city_en)
    const normalizedCountry = normalizeComparableValue(attrs.country_en || attrs.country)

    if (!normalizedCountry) return false

    const hasSpecificPlace = Boolean(normalizedPlace && normalizedPlace !== normalizedCountry)
    const hasSpecificCity = Boolean(normalizedCity && normalizedCity !== normalizedCountry)

    return !hasSpecificPlace && !hasSpecificCity
  }

  const getArtifactDate = (artifact: MuseumObject) => {
    const attrs = artifact.attributes as MuseumObject["attributes"] & {
      date?: string | null
      year?: string | number | null
      object_date?: string | null
      time?: Array<{
        time_name?: string | null
        time_start?: string | null
        time_end?: string | null
      }> | null
    }
    const primaryTime = attrs.time?.[0]
    if (primaryTime) {
      const timeName = primaryTime.time_name?.trim()
      const timeStart = primaryTime.time_start?.trim()
      const timeEnd = primaryTime.time_end?.trim()

      if (timeName) return timeName
      if (timeStart && timeEnd) return `${timeStart}-${timeEnd}`
      if (timeStart) return timeStart
      if (timeEnd) return timeEnd
    }
    return String(attrs.object_date || attrs.date || attrs.year || "?").trim() || "?"
  }

  const hasRecordedArtifactDate = (artifact: MuseumObject) => {
    const attrs = artifact.attributes as MuseumObject["attributes"] & {
      date?: string | null
      year?: string | number | null
      object_date?: string | null
      time?: Array<{
        time_name?: string | null
        time_start?: string | null
        time_end?: string | null
      }> | null
    }
    const primaryTime = attrs.time?.[0]
    const candidateValues = [
      primaryTime?.time_name,
      primaryTime?.time_start,
      primaryTime?.time_end,
      attrs.object_date,
      attrs.date,
      attrs.year,
    ]

    return candidateValues.some((value) => {
      const normalized = normalizeComparableValue(value)
      return Boolean(normalized) && !["?", "unknown", "undated", "n.d", "n.d."].includes(normalized)
    })
  }

  const getInventorySeriesPrefix = (inventoryNumber?: string | null) => {
    // Series = leading letter prefix, e.g. "ÄM 2303" → "ÄM", "VÄGM 1997/117" → "VÄGM"
    const prefix = String(inventoryNumber || "").trim().match(/^[^\d\s.,/-]+(?:\s+[^\d\s.,/-]+)*/u)?.[0]

    return prefix?.trim() || null
  }

  const escapeMarkdownCell = (value?: string | number | null) => String(value ?? "—")
    .replace(/\|/g, "\\|")
    .replace(/\n/g, " ")
    .trim() || "—"

  const formatCoordinate = (value?: number | null) => {
    if (typeof value !== "number" || Number.isNaN(value)) return "—"
    return value.toFixed(4)
  }

  const buildExportFilename = (ext: string, options?: { includeSite?: boolean }) => {
    const date = new Date().toISOString().split("T")[0]
    const country = (activeCountry || "").toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") || "all"
    const site = (activeSite || "").toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") || "all"
    const parts = ["exsitu", country]
    if (options?.includeSite || site !== "all") parts.push(site)
    parts.push(date)
    return `${parts.join("-")}.${ext}`
  }

  /** Fetch every page of the current arc's objects via the by-country endpoint. */
  const fetchAllForExport = useCallback(async (maxRows?: number) => {
    // No filter active — can't paginate all objects; return what's already loaded
    if (!activeCountry && !activeInstitution) {
      return maxRows ? objects.slice(0, maxRows) : objects
    }

    const PAGE_SIZE = 200
    const allObjects: import("@/types").MuseumObject[] = []
    let page = 1
    let pageCount = 1
    do {
      const result = await fetchObjectsByCountry(
        activeCountry ?? null,
        page,
        PAGE_SIZE,
        activeSite ?? undefined,
        activeInstitution ?? undefined,
      )
      allObjects.push(...result.objects)
      pageCount = result.pagination.pageCount
      page++
    } while (page <= pageCount && (!maxRows || allObjects.length < maxRows))
    return maxRows ? allObjects.slice(0, maxRows) : allObjects
  }, [activeCountry, activeSite, activeInstitution, objects])

  /** Trigger a browser download from a string payload. */
  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // Download CSV — fetches ALL objects for current arc
  const downloadObjectsAsCSV = async () => {
    if (isExporting) return
    setIsExporting(true)
    try {
      const all = await fetchAllForExport(hasTerritoryExportScope ? EXPORT_ROW_CAP : undefined)
      const headers = [
        "id", "inventory_number", "place_name", "time", "object_date", "acquisition_year",
        "city_en", "country_en",
        "institution_name", "institution_place", "institution_city_en",
        "longitude", "latitude", "institution_longitude", "institution_latitude",
        "source_url", "image_url",
      ].join(",")

      const csvRows = all.map((obj) => {
        const a = obj.attributes as typeof obj.attributes & {
          object_date?: string | null
          acquisition_year?: number | null
        }
        const esc = (v?: string | null) => `"${(v || "").replace(/"/g, '""')}"`
        return [
          obj.id,
          esc(a.inventory_number),
          esc(a.place_name),
          esc(getArtifactDate(obj)),
          esc(a.object_date),
          a.acquisition_year ?? "",
          esc(a.city_en),
          esc(a.country_en),
          esc(a.institution_name),
          esc(a.institution_place),
          esc(a.institution_city_en),
          a.longitude ?? "",
          a.latitude ?? "",
          a.institution_longitude ?? "",
          a.institution_latitude ?? "",
          esc(a.source_link),
          esc(a.img_url),
        ].join(",")
      })

      triggerDownload([headers, ...csvRows].join("\n"), buildExportFilename("csv"), "text/csv")
    } finally {
      setIsExporting(false)
    }
  }

  // Export Markdown provenance report
  const downloadProvenanceReport = async () => {
    if (isExporting) return
    setIsExporting(true)
    try {
      const all = await fetchAllForExport()
      const exportDate = new Date().toISOString().split("T")[0]
      const originTerritory = activeCountry || "all"
      const originSite = activeSite || "all"
      const institution = activeInstitution || "all"
      const total = all.length

      const siteMap = new Map<string, { count: number; lat?: number | null; lng?: number | null; displayName: string }>()
      for (const obj of all) {
        const a = obj.attributes
        const rawPlace = a.place_name || a.city_en || a.country_en || a.country || "Unknown"
        const key = getMostSpecificPlaceName(rawPlace)
        const existing = siteMap.get(key)
        if (existing) {
          existing.count++
          if ((existing.lat === null || existing.lat === undefined) && typeof a.latitude === "number") {
            existing.lat = a.latitude
          }
          if ((existing.lng === null || existing.lng === undefined) && typeof a.longitude === "number") {
            existing.lng = a.longitude
          }
        } else {
          siteMap.set(key, {
            count: 1,
            lat: a.latitude ?? null,
            lng: a.longitude ?? null,
            displayName: key,
          })
        }
      }

      const sortedSites = [...siteMap.entries()].sort((a, b) => b[1].count - a[1].count)
      const recordedDateCount = all.filter(hasRecordedArtifactDate).length
      const missingDateCount = total - recordedDateCount
      const missingDatePct = total > 0 ? Math.round((missingDateCount / total) * 100) : 0
      const countryOnlyOriginCount = all.filter(hasCountryOnlyOrigin).length
      const sitePrecision = total === 0
        ? "not detected"
        : countryOnlyOriginCount === total
          ? "country-level"
          : countryOnlyOriginCount === 0
            ? "city-level"
            : "mixed country/city-level"
      const inventorySeries = [...new Set(
        all
          .map((artifact) => getInventorySeriesPrefix(artifact.attributes.inventory_number))
          .filter((value): value is string => Boolean(value))
      )]
      const artifactSample = all.slice(0, 50)
      const sourceHosts = [...new Set(
        all
          .map((artifact) => {
            try {
              return new URL(artifact.attributes.source_link?.trim() || "").hostname
            } catch {
              return null
            }
          })
          .filter((value): value is string => Boolean(value))
      )]
      const originSiteRows = sortedSites.length > 0
        ? sortedSites.map(([_, data]) => (
            `| ${escapeMarkdownCell(data.displayName)} | ${formatCoordinate(data.lat)} | ${formatCoordinate(data.lng)} | ${data.count} |`
          ))
        : ["| — | — | — | 0 |"]
      const artifactRows = artifactSample.length > 0
        ? artifactSample.map((artifact) => {
            const attrs = artifact.attributes
            return [
              escapeMarkdownCell(attrs.inventory_number || "—"),
              escapeMarkdownCell(getMostSpecificPlaceName(attrs.place_name || attrs.city_en || attrs.country_en || attrs.country || "—")),
              escapeMarkdownCell(hasRecordedArtifactDate(artifact) ? getArtifactDate(artifact) : "—"),
              escapeMarkdownCell(attrs.institution_name || "—"),
              escapeMarkdownCell(attrs.source_link || "—"),
            ].join(" | ")
          }).map((row) => `| ${row} |`)
        : ["| — | — | — | — | — |"]

      const md = [
        "---",
        `source: Ex Situ (${SITE_HOST})`,
        `export_date: ${exportDate}`,
        `origin_territory: ${originTerritory}`,
        `origin_site: ${originSite}`,
        `institution: ${institution}`,
        `total_artifacts: ${total}`,
        "---",
        "",
        `# ${originSite} → ${institution}`,
        "",
        "## Index Data",
        "",
        "| | |",
        "|---|---|",
        `| Origin territory | ${escapeMarkdownCell(originTerritory)} |`,
        `| Origin site | ${escapeMarkdownCell(originSite)} |`,
        `| Holding institution | ${escapeMarkdownCell(institution)} |`,
        `| Artifacts indexed | ${total} |`,
        `| Unique origin sites | ${sortedSites.length} |`,
        `| Inventory series | ${escapeMarkdownCell(inventorySeries.length > 0 ? inventorySeries.join(", ") : "—")} |`,
        `| Dates recorded | ${recordedDateCount} / ${total} |`,
        `| Export date | ${exportDate} |`,
        "",
        "## Origin Sites",
        "",
        "| Place | Lat | Lon | Artifacts |",
        "|-------|-----|-----|-----------|",
        ...originSiteRows,
        "",
        total > artifactSample.length
          ? `## Artifacts (sample, first ${artifactSample.length} of ${total})`
          : `## Artifacts (all ${total})`,
        "",
        "| Inventory | Origin | Date | Institution | Source |",
        "|-----------|--------|------|-------------|--------|",
        ...artifactRows,
        "",
        "## Data Notes",
        "",
        `- Site precision: ${sitePrecision}`,
        `- Date coverage: ${recordedDateCount} / ${total} dated (${missingDatePct}% undated)`,
        "",
        "## Source",
        "",
        `- Platform: ${SITE_URL}`,
        `- API: ${SITE_URL}/api/museum-objects/geospatial`,
        "- GitHub: https://github.com/hburakyel/ex-situ",
        `- Institutional sources: ${escapeMarkdownCell(sourceHosts.length > 0 ? sourceHosts.join(", ") : "—")} (per-artifact links in the table above)`,
      ].filter((l) => l !== null).join("\n")

      triggerDownload(md, buildExportFilename("md", { includeSite: true }), "text/markdown")
    } finally {
      setIsExporting(false)
    }
  }

  // Export JSON
  const exportAsJSON = async () => {
    if (isExporting) return
    setIsExporting(true)
    try {
      const all = await fetchAllForExport(hasTerritoryExportScope ? EXPORT_ROW_CAP : undefined)
      const payload = all.map((obj) => {
        const a = obj.attributes as typeof obj.attributes & {
          object_date?: string | null
          acquisition_year?: number | null
        }
        return {
          id: obj.id,
          inventory_number: a.inventory_number,
          place_name: a.place_name,
          object_date: a.object_date || null,
          acquisition_year: a.acquisition_year || null,
          city_en: a.city_en,
          country_en: a.country_en,
          institution_name: a.institution_name,
          institution_place: a.institution_place,
          institution_city_en: a.institution_city_en,
          longitude: a.longitude,
          latitude: a.latitude,
          institution_longitude: a.institution_longitude,
          institution_latitude: a.institution_latitude,
          source_url: a.source_link,
          image_url: a.img_url,
        }
      })
      triggerDownload(JSON.stringify(payload, null, 2), buildExportFilename("json"), "application/json")
    } finally {
      setIsExporting(false)
    }
  }

  const handleReportIssue = () => {
    if (typeof window === "undefined") return
    window.open(REPORT_ISSUE_URL, "_blank", "noopener,noreferrer")
  }

  const renderExportMenuItem = ({
    label,
    sublabel,
    onClick,
    disabled,
    icon,
  }: {
    label: string
    sublabel?: string
    onClick: () => void
    disabled: boolean
    icon: React.ReactNode
  }) => {
    const item = (
      <DropdownMenuItem onClick={onClick} disabled={disabled} className={MENU_ITEM}>
        {icon}
        <span className="flex flex-col leading-tight">
          <span>{label}</span>
          {sublabel && <span className="text-[10px] text-gray-500">{sublabel} (capped)</span>}
        </span>
      </DropdownMenuItem>
    )

    if (!disabled || hasExportScope || isExporting) return item

    return (
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="block w-full">{item}</span>
          </TooltipTrigger>
          <TooltipContent side="left">{EXPORT_TOOLTIP}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  const reportIssueMenuItem = (
    <>
      <DropdownMenuSeparator />
      {/* Leaves the site, so it reads as a link, like GitHub in About. */}
      <DropdownMenuItem onClick={handleReportIssue} className={`${MENU_ITEM} text-link focus:text-link`}>
        Report a data issue ↗
      </DropdownMenuItem>
    </>
  )

  const containerStyle = getContainerStyle()

  // Mobile is split like desktop: a "drill" card at the top of the map (breadcrumb,
  // search, Places/Sites, Time, Collections) and a "summary" row (count, Export,
  // grid size) heading the bottom sheet.
  const renderMobileInfo = (variant: "summary" | "drill") => (
    <InfoPanel
        isMobile={isMobile || unifiedPanel}
        containerSize={containerSize}
        mobileVariant={variant}
        mapOpen={isMobile ? mapOpen : false}
        // Desktop: the globe goes back to the map (panel at its normal size).
        onMapToggle={variant === "drill" ? (isMobile ? onMapToggle : () => setContainerSize("default")) : undefined}
        infoOpen={variant === "drill" && unifiedPanel ? mobileHeaderPanel === "search" : undefined}
        onInfoToggle={variant === "drill" && unifiedPanel ? () => toggleMobileHeaderPanel("search") : undefined}
        aboutOpen={variant === "drill" && unifiedPanel ? mobileHeaderPanel === "about" : undefined}
        onAboutToggle={variant === "drill" && unifiedPanel ? () => toggleMobileHeaderPanel("about") : undefined}
        sectionColumns={variant === "drill" && unifiedPanel && !isMobile}
        mapToggle={isMobile ? "globe" : "collapse"}
        breadcrumb={variant === "drill" ? breadcrumb : []}
        onBreadcrumbClick={variant === "drill" ? onBreadcrumbClick : undefined}
        onCommandPaletteOpen={variant === "drill" ? onCommandPaletteOpen : undefined}
        // Always rendered so the count row keeps its height while objects load.
        actionSlot={variant === "drill" ? undefined : (
          <div className="flex items-center gap-2">
          {viewButtons}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1 px-2.5 rounded-md text-sm" title="Export options">
                {isExporting ? <Loader2 className="h-4 w-4 animate-spin text-gray-500" /> : <>Export<ChevronDown className="h-4 w-4 text-gray-500" /></>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={MENU_CONTENT}>
              <DropdownMenuLabel className={MENU_LABEL}>{exportTitle}</DropdownMenuLabel>
              <DropdownMenuItem onClick={handleShare} className={MENU_ITEM}>
                {showCopied ? <Check className="h-5 w-5 text-green-500" /> : <IconShare className="h-5 w-5" />}
                {showCopied ? "Link copied!" : "Share link"}
              </DropdownMenuItem>
              {renderExportMenuItem({
                label: "Download as CSV",
                sublabel: exportCapNote,
                onClick: downloadObjectsAsCSV,
                disabled: isExporting || !hasExportScope,
                icon: <IconDownloadCsv className="h-5 w-5" />,
              })}
              {renderExportMenuItem({
                label: "Download as JSON",
                sublabel: exportCapNote,
                onClick: exportAsJSON,
                disabled: isExporting || !hasExportScope,
                icon: <FileJson className="h-5 w-5" />,
              })}
              {renderExportMenuItem({
                label: "Download as MD",
                onClick: downloadProvenanceReport,
                disabled: isExporting || !hasExportScope,
                icon: <FileText className="h-5 w-5" />,
              })}
              {reportIssueMenuItem}
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        )}
        totalCount={totalCount}
        collectionCount={collectionCount}
        isLoading={isLoading}
        drillLevel={drillLevel}
        groupedOrigins={groupedOrigins}
        isLoadingOrigins={isLoadingOrigins}
        onOriginClick={onOriginClick}
        groupedSites={groupedSites}
        activeSite={activeSite}
        precisePlaces={precisePlaces}
        activePrecise={activePrecise}
        onTogglePrecise={onTogglePrecise}
        onToggleSite={onToggleSite}
        isLoadingSubArcs={isLoadingSubArcs}
        drillInstitutions={drillInstitutions}
        activeInstitution={activeInstitution}
        onToggleInstitution={onToggleInstitution}
        onToggleEra={toggleEra}
        dateBuckets={dateBuckets}
        facetedFilters={facetedFilters}
        removeFilter={removeFilter}
        removeEraFilter={removeEraFilter}
        removeMigrationFilter={removeMigrationFilter}
        locationName={locationName}
        activeCountry={activeCountry}
      />
  )

  // Export and Share: in the desktop header, and on the map while the panel is closed.
  const exportAndShare = (
    <>
      {objects.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            {/* Below 1200px the word gives way to an icon, so the header stays on one line. */}
            <Button variant="outline" size="sm" className={`h-8 gap-1 px-2.5 rounded-md text-sm ${sideCollapsed ? "" : "max-[1199px]:w-8 max-[1199px]:px-0 max-[1199px]:border-transparent max-[1199px]:bg-transparent max-[1199px]:shadow-none"}`} title="Export options" aria-label="Export options">
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin text-gray-500" /> : (
                <>
                  <span className={sideCollapsed ? "contents" : "contents max-[1199px]:hidden"}>Export<ChevronDown className="h-4 w-4 text-gray-500" /></span>
                  <Download className={sideCollapsed ? "hidden" : "hidden h-5 w-5 text-gray-500 max-[1199px]:block"} />
                </>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className={MENU_CONTENT}>
            <DropdownMenuLabel className={MENU_LABEL}>{exportTitle}</DropdownMenuLabel>
            {renderExportMenuItem({
              label: "Download as CSV",
              sublabel: exportCapNote,
              onClick: downloadObjectsAsCSV,
              disabled: isExporting || !hasExportScope,
              icon: <IconDownloadCsv className="h-5 w-5" />,
            })}
            {renderExportMenuItem({
              label: "Download as JSON",
              sublabel: exportCapNote,
              onClick: exportAsJSON,
              disabled: isExporting || !hasExportScope,
              icon: <FileJson className="h-5 w-5" />,
            })}
            {renderExportMenuItem({
              label: "Download as MD",
              onClick: downloadProvenanceReport,
              disabled: isExporting || !hasExportScope,
              icon: <FileText className="h-5 w-5" />,
            })}
            {reportIssueMenuItem}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {/* Sharing isn't exporting: its own button, a check once the link is copied. */}
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleShare} title={showCopied ? "Link copied" : "Share link"} aria-label={showCopied ? "Link copied" : "Share link"}>
        {showCopied ? <Check className="h-5 w-5 text-green-600" /> : <IconShare className="h-5 w-5 text-gray-500" />}
      </Button>
    </>
  )

  const placeCards = (drillLevel === "global" ? groupedOrigins.length > 0 : groupedSites.length > 0) ? (
    <PlaceCardsSection
      phone={isMobile}
      origins={drillLevel === "global" ? groupedOrigins : undefined}
      onOriginClick={onOriginClick}
      sites={groupedSites}
      country={activeCountry}
      activeSite={activeSite}
      precisePlaces={precisePlaces}
      activePrecise={activePrecise}
      onToggleSite={onToggleSite}
      onTogglePrecise={onTogglePrecise}
    />
  ) : undefined

  // Cards stand in for the objects while there is a level left to open; the objects (single
  // photos) come when the drill-down ends or there is no grouping.
  const cardsLeft = !!placeCards && groupsLeft
  const cardsOnly = cardsLeft && placesMode

  const sheetInner = (
    <div className="h-full flex flex-col"
      // Grid view: header and grid between the side panel and the map card
      // (OBJECT_PANEL_WIDTH at the right margin), 1rem from each; the count row level with the side
      // panel's breadcrumb row (its pt-3 against this header's pt-2 + py-1: 6px).
      style={gridView ? { paddingLeft: "1rem", paddingRight: gridRight, paddingTop: "calc(var(--edge) + 6px)" } : undefined}>
      {/* Mobile drag handle */}
      {isMobile && !MOBILE_FULL_SCREEN && (
        <div
          ref={handleRef}
          role="button"
          tabIndex={0}
          aria-label={`Panel is ${containerSize}. Use arrow keys to resize.`}
          aria-expanded={containerSize === "expanded"}
          className="flex-shrink-0 flex items-center justify-center pt-2 pb-1 select-none"
          style={{ touchAction: "none" }}
          onMouseDown={(e) => {
            dragStartY.current = e.clientY
            dragStartTime.current = Date.now()
            dragStartSize.current = containerSizeRef.current
            touchPhase.current = "dragging"
          }}
          onClick={() => {
            // Cycle on click/tap: minimized → default → expanded → default
            const order: ContainerSize[] = ["minimized", "default", "expanded"]
            const idx = order.indexOf(containerSizeRef.current)
            setContainerSize(idx < order.length - 1 ? order[idx + 1] : order[idx - 1])
          }}
          onKeyDown={(e) => {
            const order: ContainerSize[] = ["minimized", "default", "expanded"]
            const idx = order.indexOf(containerSize)
            if (e.key === "ArrowUp") { e.preventDefault(); setContainerSize(order[Math.min(idx + 1, 2)]) }
            else if (e.key === "ArrowDown") { e.preventDefault(); setContainerSize(order[Math.max(idx - 1, 0)]) }
            else if (e.key === "Escape") { e.preventDefault(); setContainerSize("minimized") }
            else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault()
              setContainerSize(idx < order.length - 1 ? order[idx + 1] : order[idx - 1])
            }
          }}
        >
          <div className="w-14 h-1 rounded-full bg-gray-300" />
        </div>
      )}
        {/* Header: Desktop and Mobile layouts */}
        {unifiedPanel ? null : isMobile ? (
          <div ref={headerRef} className="sticky top-0 z-30 flex flex-col bg-white">
            {renderMobileInfo("summary")}
          </div>
        ) : (
          // Grid view, side panel closed: the count clears the button that opens it.
          <div className="sticky top-0 z-30 flex flex-row items-start bg-white" style={gridView && sideCollapsed ? { paddingLeft: "var(--closed-side-room)" } : undefined}>
            <div className="flex-1 min-w-0">
              <InfoPanel
                isMobile={isMobile}
                containerSize={containerSize}
                breadcrumb={[]}
                onBreadcrumbClick={undefined}
                onCommandPaletteOpen={undefined}
                // Side panel closed: its "Ex Situ" name leads the count line; the chips start below it.
                countPrefix={sideCollapsed ? "Ex Situ" : undefined}
                totalCount={totalCount}
                collectionCount={collectionCount}
                isLoading={isLoading}
                drillLevel={drillLevel}
                groupedOrigins={groupedOrigins}
                isLoadingOrigins={isLoadingOrigins}
                onOriginClick={onOriginClick}
                groupedSites={groupedSites}
                activeSite={activeSite}
                precisePlaces={precisePlaces}
                activePrecise={activePrecise}
                onTogglePrecise={onTogglePrecise}
                onToggleSite={onToggleSite}
                isLoadingSubArcs={isLoadingSubArcs}
                drillInstitutions={drillInstitutions}
                activeInstitution={activeInstitution}
                onToggleInstitution={onToggleInstitution}
                onToggleEra={toggleEra}
                dateBuckets={dateBuckets}
                drillSectionsVisible={drillSectionsVisible}
                facetedFilters={facetedFilters}
                removeFilter={removeFilter}
                removeEraFilter={removeEraFilter}
                removeMigrationFilter={removeMigrationFilter}
                locationName={locationName}
                activeCountry={activeCountry}
              />
            </div>
            {/* Grid view: back up the 6px its header sits lower, so the buttons don't move. */}
            <div className="flex items-center gap-2 shrink-0 pt-2 pr-4" style={gridView ? { marginTop: -6 } : undefined}>
              {denseGrid || displayOptions.length > 2 ? viewButtons : displaySwitch}
              {exportAndShare}
              <MapCardButtons onCard={gridView && !gridMapHidden}>
              {/* Grid view: the X closes the map card; the globe opens it again. */}
              {gridView && onGridMapToggle && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={onGridMapToggle}
                  title={gridMapHidden ? "Show map" : "Close map"}
                  aria-label={gridMapHidden ? "Show map" : "Close map"}
                >
                  {/* The globe is the map (as on phones); "back to the start" is the house. */}
                  {gridMapHidden ? <Globe className="h-5 w-5 text-gray-500" /> : <IconClose className="h-5 w-5 text-gray-500" />}
                </Button>
              )}
              </MapCardButtons>
              {/* Hide panel — desktop only */}
              {onCloseContainer && !gridView && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={onCloseContainer}
                  title="Hide panel"
                  aria-label="Hide panel"
                >
                  <IconClose className="h-5 w-5 text-gray-500" />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Content — objects */}
        {containerSize !== "minimized" && (
        <div ref={scrollContainerRef}
          className="flex-1 overflow-auto bg-white"
          style={{ touchAction: "pan-y", overscrollBehaviorY: "contain" }}>
          <ObjectGrid
            hideObjects={cardsOnly}
            objects={objects}
            onLoadMore={onLoadMore}
            hasMore={hasMore}
            totalCount={totalCount}
            isLoading={isLoading}
            onObjectClick={(longitude, latitude, index, object) => handleObjectClick(longitude, latitude, index, object)}
            onObjectHover={onObjectHover}
            // Dense: the full-page panel, and the grid view with its map card closed;
            // three per row beside the map.
            isFullscreen={denseGrid}
            panelSize={denseGrid ? 100 : 40}
            mobileColumns={2}
            // Group view on a phone: at the end of the drill-down the objects come as the two-column Grid.
            columns={isMobile && placesMode ? 2 : unifiedPanel || denseGrid ? activeGridColumns : null}
            view={isGrid ? "grid" : "list"}
            // Map card: 40dvh + its 12px bottom margin + safe area, plus a 12px gap.
            bottomInset={isMobile && MOBILE_FULL_SCREEN && mapOpen ? "calc(40dvh + 24px + env(safe-area-inset-bottom))" : undefined}
            header={unifiedPanel ? (
              <>
                {renderMobileInfo("drill")}
                {renderMobileInfo("summary")}
                {placesMode && cardsLeft && placeCards}
              </>
            ) : (cardsLeft && placesMode ? placeCards : undefined)}
          />
          {/* Links section — paired museum image + wiki link cards */}
          {wikiLinks.length > 0 && (
            <div className="px-4 pb-4 bg-white">
              <div className="flex items-center gap-3 py-2">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="font-mono text-[10px] text-gray-500 uppercase tracking-wider whitespace-nowrap">Links</span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                {wikiLinks.flatMap(({ museum, linkCard }) => [
                  /* Image card — museum object thumbnail */
                  <div
                    key={`img-${museum.id}`}
                    className="group relative cursor-pointer bg-white p-1 h-44 flex items-center justify-center"
                    onClick={() => {
                      const a = museum.attributes
                      if (a.longitude && a.latitude) onObjectClick(a.longitude, a.latitude)
                    }}
                  >
                    <div className="relative inline-flex overflow-hidden bg-white rounded-[10px] group-hover:ring-2 group-hover:ring-blue-500">
                      {museum.attributes?.img_url ? (
                        <ObjectImage
                          src={museum.attributes.img_url}
                          alt={museum.attributes.title || "Museum artifact"}
                          className="block"
                          imgClassName="block max-h-36 w-auto bg-white"
                          loading="lazy"
                          fallbackText={museum.attributes.inventory_number || undefined}
                        />
                      ) : (
                        <div className="flex items-center justify-center text-center p-2 bg-white min-h-[80px]">
                          <span className="text-gray-500 text-sm">Image unavailable</span>
                        </div>
                      )}
                    </div>
                  </div>,
                  /* Link card — Wikipedia article */
                  <div
                    key={`link-${linkCard.id}`}
                    className="relative cursor-pointer bg-white rounded-[10px] border border-gray-100 p-3 h-44 flex flex-col justify-between transition-colors hover:bg-[#f5f5f5]"
                    onClick={() => {
                      if (linkCard.attributes.source_link) {
                        window.open(linkCard.attributes.source_link, '_blank', 'noopener,noreferrer')
                      }
                    }}
                  >
                    {/* Top-left arrow */}
                    <span className="text-gray-500 text-sm leading-none">↗</span>
                    {/* Center — image or title */}
                    <div className="flex-1 flex items-center justify-center overflow-hidden px-1">
                      {linkCard.attributes.img_url ? (
                        <img
                          src={linkCard.attributes.img_url}
                          alt={linkCard.attributes.title || ''}
                          className="max-h-20 max-w-full object-contain rounded"
                          loading="lazy"
                        />
                      ) : (
                        <span className="font-mono text-sm text-[#111] text-center line-clamp-4 leading-tight">
                          {linkCard.attributes.title}
                        </span>
                      )}
                    </div>
                    {/* Bottom row */}
                    <div className="flex items-end justify-between mt-1 pl-0">
                      <span className="text-[9px] text-gray-500 leading-none">Wikipedia</span>
                      <span className="text-[9px] text-gray-500 leading-none truncate ml-1 max-w-[60%] text-right">
                        {linkCard.attributes.place_name_normalized || linkCard.attributes.place_name || linkCard.attributes.country_en || ''}
                      </span>
                    </div>
                  </div>
                ])}
              </div>
            </div>
          )}
        </div>
        )}
      </div>
  )

  // Desktop, panel closed: no grid, only its buttons, where the header has them. The two
  // cards bring the panel back (not a grid icon: the squares are the Display menu's).
  if (closed) {
    if (typeof document === "undefined") return null
    return createPortal(
      <div className="fixed z-20 flex items-center gap-2" style={{ top: "var(--edge)", right: "var(--edge)" }}>
        <div className="flex items-center gap-2 rounded-xl bg-white p-1 shadow-lg">
          {exportAndShare}
        </div>
        {/* A card like the map's home button. */}
        <button type="button" onClick={onShowContainer} title="Show artifacts" aria-label="Show artifacts"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-lg hover:bg-gray-100">
          <IconArtifacts className="h-5 w-5 text-gray-500" />
        </button>
      </div>,
      document.body,
    )
  }

  return (
    <>
    {/* Mobile info card — top of the map, separate from the object sheet (as on desktop).
        Hidden while the sheet is full screen. */}
    {isMobile && !MOBILE_FULL_SCREEN && containerSize !== "expanded" && !galleryOpen && (
      <div
        role="region"
        aria-label="Info panel"
        className="fixed top-3 left-3 right-3 z-20 bg-white rounded-2xl shadow-lg overflow-y-auto"
        style={{ maxHeight: "calc(50dvh - 12px)", overscrollBehaviorY: "contain" }}
      >
        {renderMobileInfo("drill")}
      </div>
    )}
    <div
      ref={containerRef}
      role={isMobile ? "complementary" : undefined}
      aria-label={isMobile ? "Object panel" : undefined}
      data-map-cover={isMobile ? undefined : ""}
      className={`fixed ${
        isMobile
          ? "bg-white" // all positioning/sizing handled by inline style
          : containerSize === "expanded" ? "inset-0 bg-white" : "top-[var(--edge)] right-[var(--edge)] bottom-[var(--edge)] shadow-lg bg-white"
        // Grid view: under the side panel and the map card.
      } ${isMobile && MOBILE_FULL_SCREEN && galleryOpen ? "z-[60]" : gridView ? "z-10" : "z-20"} overflow-hidden`}
      style={{
        ...containerStyle,
        ...(!isMobile ? { borderRadius: containerSize === "expanded" ? 0 : "1rem" } : {}),
        ...(isMobile && liveHeight !== null ? { willChange: "height" } : {}),
      }}
    >
      {sheetInner}

      {/* Image Gallery — subtle fade + slide entrance */}
      {galleryOpen && (
        <div
          // Grid view: on white, no shadow around the gallery (image-gallery.tsx's shadow-lg).
          className={gridView ? "[&>div>div]:!shadow-none" : undefined}
          style={{
            position: "absolute",
            inset: 0,
            // Grid view: the gallery opens as it does in the panel beside the map: in the
            // objects' place (over the grid, the map card stays), between the cards' top and
            // bottom margins (--edge), so it has the same height and header line in both views.
            // Its white reaches the bottom edge, so the grid doesn't show below it.
            ...(gridView ? { top: "var(--edge)", bottom: 0, left: sideCollapsed ? 0 : "1rem", right: gridRight, background: "white" } : {}),
            zIndex: 59,
            // Mobile (full-screen panel): the gallery opens above the map at once — a fade
            // would show the panel or the map through it for a moment.
            opacity: galleryVisible || (isMobile && MOBILE_FULL_SCREEN) ? 1 : 0,
            transform: galleryVisible || (isMobile && MOBILE_FULL_SCREEN) ? "translateY(0)" : "translateY(6px)",
            transition: isMobile && MOBILE_FULL_SCREEN ? "none" : "opacity 0.18s ease, transform 0.18s ease",
            pointerEvents: galleryVisible || (isMobile && MOBILE_FULL_SCREEN) ? "auto" : "none",
          }}
        >
          {/* Side panel closed: the white runs to the left edge, the gallery clears its buttons. */}
          <div className="absolute inset-0" style={gridView ? { bottom: "var(--edge)", left: sideCollapsed ? "calc(var(--closed-side-room) + 1.25rem)" : 0 } : undefined}>
          <ImageGallery
            key={galleryKey}
            objects={galleryArtifact ? [galleryArtifact] : (gallerySnapshot.current.length > 0 ? gallerySnapshot.current : galleryObjects)}
            initialIndex={galleryArtifact ? 0 : selectedIndex}
            onClose={closeGallery}
            isFullscreen={containerSize === "expanded"}
            isMobile={isMobile}
          />
          </div>
        </div>
      )}
    </div>
    </>
  )
}
