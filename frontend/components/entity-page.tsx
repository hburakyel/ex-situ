import type { ReactNode } from "react"
import Link from "next/link"
import { MinimalShell } from "@/components/minimal/shell"
import { fetchEntityArtifacts } from "@/lib/entity-data"
import { LARGE_WIDTH, resolveImageSrc } from "@/lib/image-src"
import { isWithdrawn } from "@/lib/withdrawn"

export function EntityPage({ kind, title, mapHref, children }: {
  kind: string
  title: string
  mapHref: string
  children: ReactNode
}) {
  return (
    <MinimalShell>
      <main className="fd-doc fd-ent">
        <p className="fd-ent-kind"><Link href="/">exsitu</Link> · {kind}</p>
        <h1 className="fd-ent-title">{title}</h1>
        <p><Link href={mapHref} className="fd-lk">Open on map →</Link></p>
        <div className="fd-ent-body">{children}</div>
      </main>
    </MinimalShell>
  )
}

export type EntitySearchParams = Promise<{ page?: string | string[] }>

export async function EntityArtifactGrid({ view, path, searchParams }: {
  view: Parameters<typeof fetchEntityArtifacts>[0]
  path: string
  searchParams: EntitySearchParams
}) {
  const requested = Number((await searchParams).page)
  const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1
  const result = await fetchEntityArtifacts(view, page)
  const href = (next: number) => next === 1 ? `${path}#artifacts` : `${path}?page=${next}#artifacts`

  return (
    <section className="fd-ent-artifacts" id="artifacts" aria-labelledby="fd-ent-artifacts-title">
      <h2 id="fd-ent-artifacts-title">Artifacts</h2>
      {result ? (
        result.objects.length ? (
          <div className="fd-grid fd-ent-grid" data-view="grid">
            {result.objects.map((object) => {
              const { attributes } = object
              const label = attributes.inventory_number?.trim() || `Object ${object.id}`
              const image = !isWithdrawn(object) && attributes.img_url?.trim()
              return (
                <Link key={object.id} href={`/object/${object.id}`} aria-label={label} prefetch={false} className="fd-tile">
                  {image ? <img src={resolveImageSrc(image, LARGE_WIDTH)} alt={label} loading="lazy" decoding="async" /> : <span>{label}</span>}
                </Link>
              )
            })}
          </div>
        ) : <p className="fd-muted">No artifacts on this page.</p>
      ) : <p className="fd-muted">Artifacts could not be loaded right now.</p>}
      {(page > 1 || (result && page < result.pageCount)) && (
        <nav className="fd-ent-pagination" aria-label="Artifact pages">
          {page > 1 && <Link href={href(page - 1)} className="fd-lk" prefetch={false}>Previous page</Link>}
          {result && page < result.pageCount && <Link href={href(page + 1)} className="fd-lk" prefetch={false}>Next page</Link>}
        </nav>
      )}
    </section>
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
