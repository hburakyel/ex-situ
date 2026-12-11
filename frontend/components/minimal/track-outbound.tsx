"use client"

import { useEffect } from "react"
import { linkHost, track } from "@/lib/analytics"

// Counts clicks that leave for an institution's own page (tiles, the pick line, list rows,
// search hits, object pages): one listener for the whole page. Only the host is sent.
export function TrackOutbound() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!a || a.host === window.location.host || !/^https?:$/.test(a.protocol)) return
      if (a.host === "github.com") return
      // A tile's first click with the map open only picks it (preventDefault): not a visit.
      if (e.defaultPrevented) return
      track("outbound_source_click", { host: linkHost(a.href) })
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [])
  return null
}
