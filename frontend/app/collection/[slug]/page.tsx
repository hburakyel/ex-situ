import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { EntityArtifactGrid, EntityPage, FactList, LinkList, type EntitySearchParams } from "@/components/entity-page"
import { collectionBySlug, placeGroups } from "@/lib/entity-data"
import { MAP_DEFAULT_TITLE, mapPreviewImage, mapTitle, withSiteName } from "@/lib/map-title"
import { placeDisplayLabels } from "@/lib/place-label"
import { siteUrl } from "@/lib/site"
import { bySlug, slugify } from "@/lib/slug"

export const revalidate = 86400

type Props = { params: Promise<{ slug: string }>; searchParams: EntitySearchParams }

function describe(group: { count: number; related: { name: string }[] }) {
  const shown = group.related.slice(0, 3).map((r) => r.name).join(", ")
  const more = group.related.length > 3 ? ` +${group.related.length - 3}` : ""
  return `${group.count.toLocaleString("en-US")} artifacts with a located origin · ${shown}${more}`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const group = await collectionBySlug((await params).slug)
  if (!group) return { robots: { index: false } }
  const title = withSiteName(mapTitle({ institution: group.name })!)
  const description = describe(group)
  const url = siteUrl(`/collection/${slugify(group.name)}`)
  const image = mapPreviewImage({ institution: group.name })
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: MAP_DEFAULT_TITLE, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  }
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const group = await collectionBySlug((await params).slug)
  if (!group) notFound()
  const places = await placeGroups()
  const labels = placeDisplayLabels(places.map((g) => g.name))

  return (
    <EntityPage kind="Collection" title={group.name} mapHref={`/?institution=${encodeURIComponent(group.name)}&map=1`}>
      <FactList rows={[["Artifacts with a located origin", group.count.toLocaleString("en-US")], ["Places of origin", String(group.related.length)]]} />
      <EntityArtifactGrid view={{ institution: group.name }} path={`/collection/${slugify(group.name)}`} searchParams={searchParams} />
      <LinkList
        heading="From"
        items={group.related.flatMap((r) => {
          const place = bySlug(places, slugify(r.name))
          return place ? [{ href: `/collection/${slugify(group.name)}/${slugify(r.name)}`, label: labels.get(place.name) ?? place.name, count: r.count }] : []
        })}
      />
    </EntityPage>
  )
}
