import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { EntityArtifactGrid, EntityPage, FactList, LinkList, type EntitySearchParams } from "@/components/entity-page"
import { collectionGroups, placeBySlug, placeGroups, placeSites } from "@/lib/entity-data"
import { MAP_DEFAULT_TITLE, mapPreviewImage, mapTitle, withSiteName } from "@/lib/map-title"
import { placeDisplayLabels } from "@/lib/place-label"
import { siteUrl } from "@/lib/site"
import { bySlug, slugify } from "@/lib/slug"

export const revalidate = 86400

type Props = { params: Promise<{ slug: string }>; searchParams: EntitySearchParams }

// Description from counts and names only.
function describe(group: { count: number; related: { name: string }[] }) {
  const shown = group.related.slice(0, 3).map((r) => r.name).join(", ")
  const more = group.related.length > 3 ? ` +${group.related.length - 3}` : ""
  return `${group.count.toLocaleString("en-US")} artifacts · ${shown}${more}`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const group = await placeBySlug((await params).slug)
  if (!group) return { robots: { index: false } }
  const title = withSiteName(mapTitle({ place: group.name })!)
  const description = describe(group)
  const url = siteUrl(`/place/${slugify(group.name)}`)
  const image = mapPreviewImage({ place: group.name })
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: MAP_DEFAULT_TITLE, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  }
}

export default async function PlacePage({ params, searchParams }: Props) {
  const group = await placeBySlug((await params).slug)
  if (!group) notFound()
  const [institutions, places, sites] = await Promise.all([collectionGroups(), placeGroups(), placeSites(group.name)])
  const labels = placeDisplayLabels(places.map((g) => g.name))
  const label = labels.get(group.name) ?? group.name
  const path = `/place/${slugify(group.name)}`

  return (
    <EntityPage kind="Place" title={label} mapHref={`/?place=${encodeURIComponent(group.name)}&map=1`}>
      <EntityArtifactGrid view={{ place: group.name }} path={path} searchParams={searchParams} />
      <FactList rows={[["Artifacts", group.count.toLocaleString("en-US")], ["Institutions", String(group.related.length)]]} />
      <LinkList heading="Sites" items={sites.flatMap((site) => {
        const slug = slugify(site.name)
        return slug && bySlug(sites, slug) === site ? [{ href: `${path}/site/${slug}`, label: site.name, count: site.count }] : []
      })} />
      <LinkList
        heading="Held by"
        items={group.related.flatMap((r) => {
          const inst = bySlug(institutions, slugify(r.name))
          return inst ? [{ href: `/collection/${slugify(inst.name)}/${slugify(group.name)}`, label: inst.name, count: r.count }] : []
        })}
      />
    </EntityPage>
  )
}
