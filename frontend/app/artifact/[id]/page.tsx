import type { Metadata } from "next"
import { notFound } from "next/navigation"

import type { MuseumObject } from "@/types"
import { LARGE_WIDTH, resolveImageSrc } from "@/lib/image-src"
import { SITE_URL } from "@/lib/site"
import { objectMapUrl } from "@/lib/object-map-url"
import { ARCS_PREVIEW_IMAGE, withSiteName } from "@/lib/map-title"

import ArtifactRedirect from "./artifact-redirect"

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:1337/api"

function fixLocalhost(url: string) {
	return url.replace("localhost", "127.0.0.1")
}

// An id that isn't a number, or that the API says doesn't exist, is a 404. Any other
// failure (API down, timeout) still redirects to the map, which retries on its own.
async function fetchArtifact(id: string): Promise<MuseumObject | null> {
	if (!/^\d+$/.test(id)) {
		notFound()
	}

	let response: Response
	try {
		response = await fetch(fixLocalhost(`${API_BASE}/museum-objects/${id}?populate=*`), {
			next: { revalidate: 600 },
		})
	} catch {
		return null
	}

	if (response.status === 404) {
		notFound()
	}
	if (!response.ok) {
		return null
	}

	try {
		const json = await response.json()
		return (json?.data as MuseumObject | undefined) ?? null
	} catch {
		return null
	}
}

// Titles and link previews name the object by the museum's inventory number, not by
// the (often descriptive, often German or Dutch) title in its record.
function artifactLabel(artifact: MuseumObject | null, id: string) {
	return artifact?.attributes.inventory_number?.trim() || `Artifact ${id}`
}

function buildArtifactTitle(artifact: MuseumObject | null, id: string) {
	return withSiteName(artifactLabel(artifact, id))
}

function buildArtifactDescription(artifact: MuseumObject | null) {
	if (!artifact) {
		return "Explore this cultural heritage artifact and its provenance on Ex Situ."
	}

	const { attributes } = artifact
	const origin = attributes.place_name_normalized || attributes.place_name || attributes.country_en || "Unknown origin"
	const institution = attributes.institution_name || "Unknown collection"

	return `${origin} to ${institution}. Explore this cultural heritage artifact and its provenance on Ex Situ.`
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ id: string }>
}): Promise<Metadata> {
	const { id } = await params
	const artifact = await fetchArtifact(id)
	const title = buildArtifactTitle(artifact, id)
	const description = buildArtifactDescription(artifact)
	const canonicalUrl = `${SITE_URL}/object/${encodeURIComponent(id)}`
	// The object's own photo, at a size link previews can fetch (Met web-large
	// instead of multi-MB originals, AIC through our proxy). No photo → the
	// site's map image.
	const rawImage = artifact?.attributes.img_url?.trim()
	const resolved = rawImage ? resolveImageSrc(rawImage, LARGE_WIDTH) : undefined
	const imageUrl = resolved ? (resolved.startsWith("/") ? `${SITE_URL}${resolved}` : resolved) : undefined

	return {
		title,
		description,
		alternates: { canonical: canonicalUrl },
		openGraph: {
			title,
			description,
			url: canonicalUrl,
			type: "website",
			images: imageUrl
				? [{ url: imageUrl, alt: artifactLabel(artifact, id) }]
				: [ARCS_PREVIEW_IMAGE],
		},
		twitter: {
			card: "summary_large_image",
			title,
			description,
			images: [imageUrl ?? ARCS_PREVIEW_IMAGE.url],
		},
	}
}

export default async function ArtifactPage(
	{ params }: { params: Promise<{ id: string }> }
) {
	const { id } = await params
	const artifact = await fetchArtifact(id)
	const redirectUrl = objectMapUrl(id, artifact)

	return (
		<>
			<ArtifactRedirect url={redirectUrl} />
			<noscript>
				<meta httpEquiv="refresh" content={`0;url=${redirectUrl}`} />
			</noscript>
		</>
	)
}
