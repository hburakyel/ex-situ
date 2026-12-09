/**
 * Ex Situ Custom Icon Library
 *
 * A unified set of SVG icons designed specifically for the Ex Situ app.
 * All icons use `currentColor` for stroke/fill, enabling color control
 * via CSS `color` or Tailwind `text-*` utilities.
 *
 * Default viewBox: 24×24. Size via className (e.g. "h-4 w-4") or width/height props.
 *
 * @example
 * ```tsx
 * import { IconClose, IconSearch } from "@/components/icons"
 * <IconClose className="h-4 w-4" />
 * ```
 */

import React from "react"

export interface IconProps extends React.SVGAttributes<SVGSVGElement> {
  /** Tailwind / CSS classes for sizing and color */
  className?: string
  /** Explicit width — defaults to 24 */
  width?: number | string
  /** Explicit height — defaults to 24 */
  height?: number | string
}

/* ── Close (×) ──────────────────────────────────────────────────────────── */
export const IconClose: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M18 6L6 18"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6 6L18 18"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconClose.displayName = "IconClose"

/* ── Search ─────────────────────────────────────────────────────────────── */
export const IconSearch: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M20.9999 21.0002L16.6599 16.6602"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconSearch.displayName = "IconSearch"

/* ── Download CSV ───────────────────────────────────────────────────────── */
export const IconDownloadCsv: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M12 15V3"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M7 10L12 15L17 10"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconDownloadCsv.displayName = "IconDownloadCsv"

/* ── Expand ─────────────────────────────────────────────────────────────── */
export const IconExpand: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M15 3H21V9"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9 21H3V15"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M21 3L14 10"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M3 21L10 14"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconExpand.displayName = "IconExpand"

/* ── Minimize ───────────────────────────────────────────────────────────── */
export const IconMinimize: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M4 14H10V20"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20 10H14V4"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14 10L21 3"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M3 21L10 14"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconMinimize.displayName = "IconMinimize"

/* ── Object Panel Closed (toggle → open) ────────────────────────────────── */
export const IconPanelClosed: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M18.3 3H5.7C4.20883 3 3 4.20883 3 5.7V18.3C3 19.7912 4.20883 21 5.7 21H18.3C19.7912 21 21 19.7912 21 18.3V5.7C21 4.20883 19.7912 3 18.3 3Z"
      stroke="currentColor"
      strokeWidth="2"
    />
    <path
      d="M16.375 7H12.625C12.2798 7 12 7.3731 12 7.83333V16.1667C12 16.6269 12.2798 17 12.625 17H16.375C16.7202 17 17 16.6269 17 16.1667V7.83333C17 7.3731 16.7202 7 16.375 7Z"
      stroke="currentColor"
      strokeWidth="2"
    />
  </svg>
)
IconPanelClosed.displayName = "IconPanelClosed"

/* ── Object Panel Open (toggle → close) ─────────────────────────────────── */
export const IconPanelOpen: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M18.3 3H5.7C4.20883 3 3 4.20883 3 5.7V18.3C3 19.7912 4.20883 21 5.7 21H18.3C19.7912 21 21 19.7912 21 18.3V5.7C21 4.20883 19.7912 3 18.3 3Z"
      stroke="currentColor"
      strokeWidth="2"
    />
    <path
      d="M16.375 7H12.625C12.2798 7 12 7.3731 12 7.83333V16.1667C12 16.6269 12.2798 17 12.625 17H16.375C16.7202 17 17 16.6269 17 16.1667V7.83333C17 7.3731 16.7202 7 16.375 7Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="2"
    />
  </svg>
)
IconPanelOpen.displayName = "IconPanelOpen"

/* ── Share ───────────────────────────────────────────────────────────────── */
export const IconShare: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M12 2V15"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 6L12 2L8 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 12V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V12"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconShare.displayName = "IconShare"

/* ── Source (external link with arrow) ──────────────────────────────────── */
export const IconSource: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M8 10H14V16"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M3.5 20L14 10"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M3 12.6L3 5.4C3 4.76348 3.25286 4.15303 3.70294 3.70294C4.15303 3.25286 4.76348 3 5.4 3L18.6 3C19.2365 3 19.847 3.25286 20.2971 3.70295C20.7471 4.15303 21 4.76348 21 5.4L21 18.6C21 19.2365 20.7471 19.847 20.2971 20.2971C19.847 20.7471 19.2365 21 18.6 21L11.4 21"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconSource.displayName = "IconSource"

/* ── Arrow right (origin → museum; head as in IconSource) ───────────────── */
export const IconArrowRight: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M4 12H20"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15.75 7.75L20 12L15.75 16.25"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconArrowRight.displayName = "IconArrowRight"

/* ── Grid size (density of the object grid: 1 / 3 / 5 columns) ───────────── */
export const IconGridSize: React.FC<IconProps & { columns?: number }> = ({
  width = 24,
  height = 24,
  className,
  columns = 3,
  ...props
}) => {
  // 1 → one large tile, 3 → 2×2, outlined like the other icons; 5 → 3×3, solid, too small
  // for an outline.
  const across = columns <= 1 ? 1 : columns >= 5 ? 3 : 2
  const gap = 4
  const size = (18 - gap * (across - 1)) / across
  const tiles: React.ReactNode[] = []
  for (let r = 0; r < across; r++) {
    for (let c = 0; c < across; c++) {
      tiles.push(
        <rect
          key={`${r}-${c}`}
          x={3 + c * (size + gap)}
          y={3 + r * (size + gap)}
          width={size}
          height={size}
          rx={across === 3 ? 1 : 1.5}
          {...(across === 3 ? { fill: "currentColor" } : { stroke: "currentColor", strokeWidth: 2, strokeLinejoin: "round" as const })}
        />,
      )
    }
  }
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {tiles}
    </svg>
  )
}
IconGridSize.displayName = "IconGridSize"

/* ── Group (the grouped view: a square with another square inside it, a set) ───── */

export const IconGroupGrid: React.FC<IconProps> = ({ width = 24, height = 24, className, ...props }) => (
  <svg width={width} height={height} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <rect x="10" y="10" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
)
IconGroupGrid.displayName = "IconGroupGrid"

/* ── Home (house outline, no door) ─────────────────────────────────────── */
// The map's "back to the start" control. Lucide's house (ISC) without its door.

export const IconHome: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
IconHome.displayName = "IconHome"

/* ── Toggle (a switch; the knob moves to the right when on) ────────────── */

export const IconToggle: React.FC<IconProps & { on?: boolean }> = ({
  width = 24,
  height = 24,
  className,
  on = false,
  ...props
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <rect x="1.5" y="5.5" width="21" height="13" rx="6.5" stroke="currentColor" strokeWidth="2" />
    <circle cx={on ? 15.5 : 8.5} cy="12" r="3.5" fill="currentColor" />
  </svg>
)
IconToggle.displayName = "IconToggle"

/* ── Artifacts (two cards, one tilted behind) ───────────────────────────── */
// "Show artifacts" (the object panel). Ex Situ's own drawing: the front card hides
// the part of the tilted card behind it.

export const IconArtifacts: React.FC<IconProps> = ({
  width = 24,
  height = 24,
  className,
  ...props
}) => {
  const id = React.useId()
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="white" />
        <rect x="2.5" y="5.5" width="14" height="17" rx="3" fill="black" />
      </mask>
      <g mask={`url(#${id})`}>
        <rect x="8" y="2.5" width="12" height="15" rx="2" transform="rotate(8 14 10)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </g>
      <rect x="4" y="7" width="11" height="14" rx="2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
IconArtifacts.displayName = "IconArtifacts"

/* ── Raw SVG strings for non-React contexts (Mapbox IControl) ───────────── */

export const iconSvgStrings = {
  close: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  search: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20.9999 21.0002L16.6599 16.6602" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  downloadCsv: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 15V3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 10L12 15L17 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  expand: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M15 3H21V9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 21H3V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 3L14 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 21L10 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  minimize: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 14H10V20" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 10H14V4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 10L21 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 21L10 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  panelClosed: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18.3 3H5.7C4.20883 3 3 4.20883 3 5.7V18.3C3 19.7912 4.20883 21 5.7 21H18.3C19.7912 21 21 19.7912 21 18.3V5.7C21 4.20883 19.7912 3 18.3 3Z" stroke="currentColor" stroke-width="2"/><path d="M16.375 7H12.625C12.2798 7 12 7.3731 12 7.83333V16.1667C12 16.6269 12.2798 17 12.625 17H16.375C16.7202 17 17 16.6269 17 16.1667V7.83333C17 7.3731 16.7202 7 16.375 7Z" stroke="currentColor" stroke-width="2"/></svg>`,

  panelOpen: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18.3 3H5.7C4.20883 3 3 4.20883 3 5.7V18.3C3 19.7912 4.20883 21 5.7 21H18.3C19.7912 21 21 19.7912 21 18.3V5.7C21 4.20883 19.7912 3 18.3 3Z" stroke="currentColor" stroke-width="2"/><path d="M16.375 7H12.625C12.2798 7 12 7.3731 12 7.83333V16.1667C12 16.6269 12.2798 17 12.625 17H16.375C16.7202 17 17 16.6269 17 16.1667V7.83333C17 7.3731 16.7202 7 16.375 7Z" fill="currentColor" stroke="currentColor" stroke-width="2"/></svg>`,

  share: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 6L12 2L8 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 12V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  source: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 8H16V14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 19L16 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 11L6 5C6 4.46957 6.21072 3.96086 6.58579 3.58579C6.96086 3.21071 7.46957 3 8 3L19 3C19.5304 3 20.0391 3.21071 20.4142 3.58579C20.7893 3.96086 21 4.46957 21 5L21 16C21 16.5304 20.7893 17.0391 20.4142 17.4142C20.0391 17.7893 19.5304 18 19 18L13 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
} as const
