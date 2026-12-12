"use client"

import { stripFor } from "./palette"
import { useEffect, useRef, useState } from "react"
import { PLACE_CARD_IMAGES } from "@/components/map/place-card"
import { fetchObjectsByCountry } from "@/lib/api"
import { displayImageUrl, resolveImageSrc } from "@/lib/image-src"
import { isLouvreSoughtCard } from "@/lib/louvre-image"

// Group display: places (or the sites of a place) as square mosaic cards, the concept of the
// map's drill-down cards in the minimal look: three large images and a 2x2 of small ones,
// no gaps, square corners, the name small and grey underneath. A click opens it.
export type Group = { name: string; count: number; label?: string }

// The series an inventory number belongs to: "CA 1056 (11)" and "CA 1056 (12)" are one series,
// so are "AO 9411 83" and "AO 9411 84", and "RFML.AI.2021.14.1.2" and "...14.1.3".
function series(inv: string | null | undefined): string {
  const t = (inv ?? "").replace(/\(.*?\)/g, " ").trim().split(/\s+/).filter(Boolean)
  if (t.length === 0) return ""
  if (t.length === 1) return t[0].includes(".") ? t[0].replace(/\.[^.]*$/, "") : t[0]
  return `${t[0]} ${t[1].replace(/\.\d+[a-z]?$/i, "")}` // "CA 1096.11" and "CA 1096.20": one series
}

// The card's images: from the first objects of the place, at most one per series, so the
// mosaic shows different objects instead of seven photos of one find. If the place has fewer
// series than slots, the rest is filled up from the leftovers.
async function loadCardImages(country: string | null, site?: string): Promise<{ urls: string[]; link: string | null }> {
  const { objects } = await fetchObjectsByCountry(country, 1, 40, site, undefined, true, undefined, undefined)
  const link = objects[0]?.attributes.source_link ?? null
  const seen = new Set<string>()
  const urls: string[] = []
  const rest: string[] = []
  const candidates = await Promise.all(objects.map(async ({ attributes }) => {
    const url = displayImageUrl(attributes.img_url)
    return { url: await isLouvreSoughtCard(url) ? null : url, inventory: attributes.inventory_number }
  }))
  for (const { url: u, inventory } of candidates) {
    if (!u || urls.includes(u) || rest.includes(u)) continue
    const k = series(inventory)
    if (k && seen.has(k)) { rest.push(u); continue }
    if (k) seen.add(k)
    urls.push(u)
    if (urls.length === PLACE_CARD_IMAGES) return { urls, link }
  }
  return { urls: [...urls, ...rest].slice(0, PLACE_CARD_IMAGES), link }
}

function Slot({ src, small }: { src?: string; small?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <span />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={resolveImageSrc(src, small ? 120 : 300)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  )
}

function Card({ group, country, active, onPick, mapOpen }: { group: Group; country: string | null; active: boolean; onPick: (name: string) => void; mapOpen?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [images, setImages] = useState<string[]>([])
  const [empty, setEmpty] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let started = false
    const start = () => {
      if (started) return
      started = true
      // A country card loads that country's images; a site card the site's.
      const load = country ? loadCardImages(country, group.name) : loadCardImages(group.name)
      load.then(({ urls: u, link: l }) => { setImages(u.slice(0, PLACE_CARD_IMAGES)); setEmpty(u.length === 0); setLink(l) }).catch(() => {})
    }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { start(); io.disconnect() } }, { rootMargin: "300px" })
    io.observe(el)
    return () => io.disconnect()
  }, [group.name, country])
  const [a, b, c, ...small] = images
  // One object: its own image in its own proportions, as in the other displays, not a mosaic.
  // With the map closed it opens the museum's page; with the map open it goes to the place, as before.
  if (group.count === 1) {
    const inner = a ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={resolveImageSrc(a, 300)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : null
    return (
      <div ref={ref} className="fd-card">
        {link && !mapOpen ? (
          <a className="fd-single" style={empty ? { background: stripFor(group.name) } : undefined} href={link} target="_blank" rel="noopener noreferrer" aria-label={group.name}>{inner}</a>
        ) : (
          <button type="button" className="fd-single" style={empty ? { background: stripFor(group.name) } : undefined} onClick={() => onPick(group.name)} aria-label={group.name}>{inner}</button>
        )}
        <span className="fd-card-name">{group.label ?? group.name}</span>
      </div>
    )
  }
  return (
    <div ref={ref} className="fd-card">
      <button type="button" className={active ? "fd-mosaic on" : "fd-mosaic"} style={empty ? { background: stripFor(group.name) } : undefined} onClick={() => onPick(group.name)} aria-label={group.name}>
        <Slot src={a} />
        <Slot src={b} />
        <Slot src={c} />
        <span className="fd-small">{[0, 1, 2, 3].map((i) => <Slot key={i} src={small[i]} small />)}</span>
      </button>
      <span className="fd-card-name">{group.label ?? group.name}</span>
    </div>
  )
}

export function GroupCards({ groups, country, activeName, onPick, mapOpen }: { groups: Group[]; country: string | null; activeName?: string | null; onPick: (name: string) => void; mapOpen?: boolean }) {
  return (
    <div className="fd-groups">
      {groups.map((g) => <Card key={g.name} group={g} country={country} active={activeName === g.name} onPick={onPick} mapOpen={mapOpen} />)}
    </div>
  )
}
