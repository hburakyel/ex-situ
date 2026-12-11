import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { EntityArtifactGrid, EntityPage, FactList, type EntitySearchParams } from "@/components/entity-page"
import { collectionBySlug, placeSites } from "@/lib/entity-data"
import { MAP_DEFAULT_TITLE, mapPreviewImage, withSiteName } from "@/lib/map-title"
import { siteUrl } from "@/lib/site"
import { bySlug, slugify } from "@/lib/slug"

export const revalidate = 600

type Props = { params: Promise<{ slug: string; place: string; site: string }>; searchParams: EntitySearchParams }

async function details(params: Props["params"]) {
  const { slug, place, site } = await params
  const collection = await collectionBySlug(slug)
  if (!collection) return null
  const country = bySlug(collection.related, place)
  if (!country) return null
  const group = bySlug(await placeSites(country.name, collection.name), site)
  if (!group) return null
  const parent = `/collection/${slugify(collection.name)}/${slugify(country.name)}`
  return { collection, country, group, parent, path: `${parent}/${slugify(group.name)}` }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await details(params)
  if (!d) return { robots: { index: false } }
  const title = withSiteName(`${d.group.name}, ${d.country.name} · ${d.collection.name}`)
  const description = `${d.group.count.toLocaleString("en-US")} artifacts from ${d.group.name}, ${d.country.name} in ${d.collection.name}`
  const url = siteUrl(d.path)
  const image = mapPreviewImage({ place: d.country.name, site: d.group.name, institution: d.collection.name })
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: MAP_DEFAULT_TITLE, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  }
}

export default async function CollectionSitePage({ params, searchParams }: Props) {
  const d = await details(params)
  if (!d) notFound()
  const { collection, country, group, parent, path } = d
  const view = { place: country.name, site: group.name, institution: collection.name }
  const map = new URLSearchParams({ ...view, map: "1" })
  return (
    <EntityPage kind="Site" title={`${group.name} · ${collection.name}`} mapHref={`/?${map}`}>
      <EntityArtifactGrid view={view} path={path} searchParams={searchParams} />
      <FactList rows={[
        ["Place", <Link key={parent} href={parent} className="fd-lk">{country.name}</Link>],
        ["Site in all collections", <Link key="s" href={`/place/${slugify(country.name)}/site/${slugify(group.name)}`} className="fd-lk">{group.name}</Link>],
        ["Collection", <Link key="c" href={`/collection/${slugify(collection.name)}`} className="fd-lk">{collection.name}</Link>],
        ["Artifacts with a located origin", group.count.toLocaleString("en-US")],
      ]} />
    </EntityPage>
  )
}
