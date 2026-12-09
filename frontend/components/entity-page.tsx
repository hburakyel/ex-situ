import type { ReactNode } from "react"
import Link from "next/link"

// Shared frame for the permanent pages (/place, /collection, /object): facts only,
// plain document layout, one "Open on map" link. No images are shown here.

export function EntityPage({ kind, title, mapHref, children }: {
  kind: string
  title: string
  mapHref: string
  children: ReactNode
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10 text-[#111]">
      <p className="text-xs uppercase tracking-wide text-[#666]">
        <Link href="/map" className="hover:underline">Ex Situ</Link> · {kind}
      </p>
      <h1 className="mt-2 text-2xl font-normal leading-8 break-words">{title}</h1>
      <p className="mt-4">
        <Link href={mapHref} className="text-link inline-block py-1">Open on map →</Link>
      </p>
      <div className="mt-6">{children}</div>
    </main>
  )
}

export function FactList({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-[#666]">{label}</dt>
          <dd className="m-0 min-w-0 break-words">{value}</dd>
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
    <section className="mt-8">
      <h2 className="text-sm text-[#666] font-normal">{heading}</h2>
      <ul className="mt-2 list-none p-0 text-sm">
        {items.map((i) => (
          <li key={i.href} className="flex justify-between gap-4 border-t border-[#e5e5e5] py-2">
            <Link href={i.href} className="text-link min-w-0 break-words">{i.label}</Link>
            <span className="shrink-0 tabular-nums text-[#666]">{i.count.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
