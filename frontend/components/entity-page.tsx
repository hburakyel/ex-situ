import type { ReactNode } from "react"
import Link from "next/link"
import { MinimalShell } from "@/components/minimal/shell"

// Shared frame for the permanent pages (/place, /collection, /object): facts only,
// in the minimal shell, one "Open on map" link. No images are shown here.

export function EntityPage({ kind, title, mapHref, children }: {
  kind: string
  title: string
  mapHref: string
  children: ReactNode
}) {
  return (
    <MinimalShell>
      <main className="fd-doc fd-ent">
        <p className="fd-ent-kind"><Link href="/">Ex Situ</Link> · {kind}</p>
        <h1 className="fd-ent-title">{title}</h1>
        <p><Link href={mapHref} className="fd-lk">Open on map →</Link></p>
        <div className="fd-ent-body">{children}</div>
      </main>
    </MinimalShell>
  )
}

export function FactList({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="fd-facts">
      {rows.map(([label, value]) => (
        <div key={label} className="fd-fact">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function LinkList({ heading, items }: {
  heading: string
  items: { href: string; label: string; count: number }[]
}) {
  if (items.length === 0) return null
  return (
    <section className="fd-linklist">
      <h2>{heading}</h2>
      <ul>
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="fd-lk">{i.label}</Link>
            <span>{i.count.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
