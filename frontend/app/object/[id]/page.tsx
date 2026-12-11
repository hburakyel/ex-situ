import type { ReactNode } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { EntityPage, FactList } from "@/components/entity-page"
import { fetchObject } from "@/lib/entity-data"
import { openImageCredit } from "@/lib/image-rights"
import { LARGE_WIDTH, resolveImageSrc } from "@/lib/image-src"
import { MAP_DEFAULT_TITLE, ARCS_PREVIEW_IMAGE, withSiteName } from "@/lib/map-title"
import { objectFeedUrl } from "@/lib/object-map-url"
import { displayObjectDate } from "@/lib/object-date"
import { originFromLabel } from "@/lib/place-label"
import { siteUrl } from "@/lib/site"
import { slugify } from "@/lib/slug"
import { isWithdrawn, withdrawnSourceUrl } from "@/lib/withdrawn"
import type { MuseumObject } from "@/types"

// Facts from the record, nothing else: origin → holding institution, inventory number,
// dates, the institution's own record. No title (METHODOLOGY: Titles), no image.

export const revalidate = 600

type Props = { params: Promise<{ id: string }> }

const clean = (v?: string | null) => (v && v.trim() !== "" ? v.trim() : null)

// The link text in a record can carry a title; the host says where it leads.
function hostOf(url: string) {
  try { return new URL(url).hostname } catch { return url }
}

function facts(o: MuseumObject) {
  const a = o.attributes
  const origin = originFromLabel(a)
  const country = clean(a.country_en)
  const originText = origin && country && !origin.toLowerCase().includes(country.toLowerCase()) ? `${origin}, ${country}` : origin ?? country
  const institution = clean(a.institution_name)
  const institutionCity = clean(a.institution_city_en)
  return { a, originText, institution, institutionCity, inventory: clean(a.inventory_number) }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const result = await fetchObject(id)
  if (result.status !== "ok") return { robots: { index: false } }
  const { a, originText, institution, inventory } = facts(result.object)
  const title = withSiteName(inventory ?? `Object ${id}`)
  const description = [originText && institution ? `${originText} → ${institution}` : originText ?? institution, displayObjectDate(a.object_date)]
    .filter(Boolean).join(" · ") || undefined
  const url = siteUrl(`/object/${id}`)
  // The object's own photo only where its licence is open (openImageCredit: public domain or
  // CC without ND), at a size crawlers fetch; otherwise the arcs image.
  const open = !isWithdrawn(result.object) && a.img_url && openImageCredit(a.institution_name ?? "", a.image_rights)
  const resolved = open ? resolveImageSrc(a.img_url!.trim(), LARGE_WIDTH) : null
  const photo = resolved ? (resolved.startsWith("/") ? siteUrl(resolved) : resolved) : null
  const image = photo ? { url: photo, alt: inventory ?? `Object ${id}` } : ARCS_PREVIEW_IMAGE
  return {
    title,
    description,
    alternates: { canonical: url, types: { "application/ld+json": siteUrl(`/api/linked-data/objects/${id}`) } },
    robots: isWithdrawn(result.object) ? { index: false } : undefined,
    openGraph: { title, description, url, siteName: MAP_DEFAULT_TITLE, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  }
}

export default async function ObjectPage({ params }: Props) {
  const { id } = await params
  const result = await fetchObject(id)
  if (result.status === "missing") notFound()
  if (result.status === "error") {
    return (
      <EntityPage kind="Object" title={`Object ${id}`} mapHref={objectFeedUrl(null)}>
        <p className="fd-muted">This record could not be loaded right now.</p>
      </EntityPage>
    )
  }
  const o = result.object
  const { a, originText, institution, institutionCity, inventory } = facts(o)
  const sourceUrl = isWithdrawn(o) ? withdrawnSourceUrl(o) : clean(a.source_link)
  const credit = !isWithdrawn(o) && a.img_url ? openImageCredit(a.institution_name ?? "", a.image_rights) : null
  const date = displayObjectDate(a.object_date)

  const rows: [string, ReactNode][] = []
  if (originText) rows.push(["Origin", originText])
  if (institution) {
    rows.push([
      "Holding institution",
      <>
        <Link href={`/collection/${slugify(institution)}`} className="fd-lk">{institution}</Link>
        {institutionCity ? `, ${institutionCity}` : ""}
      </>,
    ])
  }
  if (inventory) rows.push(["Inventory number", inventory])
  if (date) rows.push(["Date", date])
  if (a.acquisition_year) rows.push(["Migration", String(a.acquisition_year)])
  if (credit) rows.push(["Image licence", `${credit.licence} (${credit.name})`])
  if (sourceUrl) {
    rows.push([
      "Source record",
      <a key="s" href={sourceUrl} target="_blank" rel="noopener noreferrer" className="fd-lk" style={{ wordBreak: "break-all" }}>
        {hostOf(sourceUrl)}
      </a>,
    ])
  }

  return (
    <EntityPage kind="Object" title={inventory ?? `Object ${id}`} mapHref={objectFeedUrl(o)}>
      <FactList rows={rows} />
    </EntityPage>
  )
}
