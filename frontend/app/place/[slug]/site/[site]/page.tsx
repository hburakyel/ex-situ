import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { EntityArtifactGrid, EntityPage, FactList, type EntitySearchParams } from "@/components/entity-page"
import { placeBySlug, placeSites } from "@/lib/entity-data"
import { MAP_DEFAULT_TITLE, mapPreviewImage, withSiteName } from "@/lib/map-title"
import { siteUrl } from "@/lib/site"
import { bySlug, slugify } from "@/lib/slug"

export const revalidate = 600

type Props = { params: Promise<{ slug: string; site: string }>; searchParams: EntitySearchParams }

async function siteDetails(params: Props["params"]) {
  const { slug, site } = await params
  const country = await placeBySlug(slug)
  if (!country) return null
  const group = bySlug(await placeSites(country.name), site)
  if (!group) return null
  const parent = `/place/${slugify(country.name)}`
  const path = `${parent}/site/${slugify(group.name)}`
  return { country, group, parent, path }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const details = await siteDetails(params)
  if (!details) return { robots: { index: false } }
  const { country, group, path } = details
  const title = withSiteName(`${group.name}, ${country.name}`)
  const description = `${group.count.toLocaleString("en-US")} artifacts from ${group.name}, ${country.name}`
  const url = siteUrl(path)
  const image = mapPreviewImage({ place: country.name, site: group.name })
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: MAP_DEFAULT_TITLE, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  }
}

export default async function SitePage({ params, searchParams }: Props) {
  const details = await siteDetails(params)
  if (!details) notFound()
  const { country, group, parent, path } = details
  const view = { place: country.name, site: group.name }
  const map = new URLSearchParams({ ...view, map: "1" })
  return (
    <EntityPage kind="Site" title={group.name} mapHref={`/?${map}`}>
      <FactList rows={[
        ["Place", <Link key={parent} href={parent} className="fd-lk">{country.name}</Link>],
        ["Artifacts with a located origin", group.count.toLocaleString("en-US")],
      ]} />
      <EntityArtifactGrid view={view} path={path} searchParams={searchParams} />
    </EntityPage>
  )
}
