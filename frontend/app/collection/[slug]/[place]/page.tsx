import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { EntityArtifactGrid, EntityPage, FactList, LinkList, type EntitySearchParams } from "@/components/entity-page"
import { collectionBySlug, placeSites } from "@/lib/entity-data"
import { MAP_DEFAULT_TITLE, mapPreviewImage, withSiteName } from "@/lib/map-title"
import { siteUrl } from "@/lib/site"
import { bySlug, slugify } from "@/lib/slug"

export const revalidate = 600

type Props = { params: Promise<{ slug: string; place: string }>; searchParams: EntitySearchParams }

// One museum's objects from one country (/collection/the-metropolitan-museum-of-art/turkey),
// with the sites of that country the museum holds objects from.
async function details(params: Props["params"]) {
  const { slug, place } = await params
  const collection = await collectionBySlug(slug)
  if (!collection) return null
  const country = bySlug(collection.related, place)
  if (!country) return null
  const parent = `/collection/${slugify(collection.name)}`
  return { collection, country, parent, path: `${parent}/${slugify(country.name)}` }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await details(params)
  if (!d) return { robots: { index: false } }
  const title = withSiteName(`${d.country.name} · ${d.collection.name}`)
  const description = `${d.country.count.toLocaleString("en-US")} artifacts from ${d.country.name} in ${d.collection.name}`
  const url = siteUrl(d.path)
  const image = mapPreviewImage({ place: d.country.name, institution: d.collection.name })
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: MAP_DEFAULT_TITLE, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  }
}

export default async function CollectionPlacePage({ params, searchParams }: Props) {
  const d = await details(params)
  if (!d) notFound()
  const { collection, country, parent, path } = d
  const sites = await placeSites(country.name, collection.name)
  const map = new URLSearchParams({ place: country.name, institution: collection.name, map: "1" })
  return (
    <EntityPage kind="Collection" title={`${country.name} · ${collection.name}`} mapHref={`/?${map}`}>
      <FactList rows={[
        ["Collection", <Link key={parent} href={parent} className="fd-lk">{collection.name}</Link>],
        ["Place", <Link key="p" href={`/place/${slugify(country.name)}`} className="fd-lk">{country.name}</Link>],
        ["Artifacts with a located origin", country.count.toLocaleString("en-US")],
      ]} />
      <EntityArtifactGrid view={{ place: country.name, institution: collection.name }} path={path} searchParams={searchParams} />
      <LinkList heading="Sites" items={sites.map((s) => ({ href: `${path}/${slugify(s.name)}`, label: s.name, count: s.count })).filter((i) => i.href.slice(path.length + 1))} />
    </EntityPage>
  )
}
