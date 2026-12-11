"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { mailtoUrl } from "@/lib/correction-link"
import { Accessibility } from "./access"

const GITHUB = "https://github.com/hburakyel/ex-situ"

// Phone: the last tab of the bottom bar. One sheet with every page, grouped by what it is for,
// and the reader's own display settings. Desktop keeps its link column.
export function AboutMenu() {
  const [open, setOpen] = useState(false)
  const path = usePathname()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => setOpen(false), [path])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    const away = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    window.addEventListener("keydown", key)
    window.addEventListener("pointerdown", away)
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", away) }
  }, [open])

  const close = () => setOpen(false)
  const feedback = () => mailtoUrl("Feedback", `Page: ${window.location.href}\n\n`)

  return (
    <div ref={ref} className="fd-about">
      <button type="button" className={open ? "fd-on" : undefined} aria-expanded={open} aria-controls="fd-about-sheet" onClick={() => setOpen((o) => !o)}>About</button>
      {open && (
        <div id="fd-about-sheet" className="fd-about-sheet" role="dialog" aria-label="About">
          <div className="fd-about-col">
            <p className="fd-about-h">Project</p>
            <Link href="/about" onClick={close}>About</Link>
            <Link href="/methodology" onClick={close}>Methodology</Link>
            <Link href="/collections" onClick={close}>Collections</Link>
          </div>
          <div className="fd-about-col">
            <p className="fd-about-h">Data</p>
            <Link href="/developers" onClick={close}>API</Link>
            <Link href="/methodology#linked-art" onClick={close}>Linked Art</Link>
            <Link href="/developers#linked-places" onClick={close}>Linked Places</Link>
            <a href={GITHUB} target="_blank" rel="noopener noreferrer">GitHub</a>
          </div>
          <div className="fd-about-col">
            <p className="fd-about-h">Help</p>
            <a href="mailto:contact@exsitu.org" onClick={(e) => { e.currentTarget.href = feedback() }}>Send feedback</a>
            <Link href="/methodology#limits" onClick={close}>Limits of the data</Link>
          </div>
          <div className="fd-about-col fd-about-wide">
            <p className="fd-about-h">Accessibility</p>
            <Accessibility sheet />
          </div>
        </div>
      )}
    </div>
  )
}
