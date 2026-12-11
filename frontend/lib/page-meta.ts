import type { Metadata } from "next"
import { MAP_DEFAULT_TITLE, SITE_PREVIEW_IMAGE } from "@/lib/map-title"
import { SITE_URL } from "@/lib/site"

// Metadata of an info page. A page's openGraph replaces the layout's entirely, so the
// whole block (url, siteName, type, image) is repeated here.
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  const url = `${SITE_URL}${path}`
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: MAP_DEFAULT_TITLE, type: "website", images: [SITE_PREVIEW_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SITE_PREVIEW_IMAGE.url] },
  }
}
