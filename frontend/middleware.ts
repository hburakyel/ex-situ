import { NextResponse, type NextRequest } from "next/server"
import { renamedCountry } from "@/lib/country-names.server"

// The old map lives on the home page now: /map?place=…&site=…&institution=… opens the
// feed with the map open on the same view; /map?artifactId=… opens the object page; a bare
// /map shows everything. Viewport params (lat, lng, zoom, precise …) are dropped. An older
// spelling of a country (/map?place=Ivory Coast) is renamed on the way.
export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone()
  if (url.pathname === "/") {
    if (!url.searchParams.has("all")) return NextResponse.next()
    url.searchParams.delete("all")
    return NextResponse.redirect(url, 308)
  }

  const q = request.nextUrl.searchParams
  const artifactId = q.get("artifactId")
  url.search = ""
  if (artifactId) {
    url.pathname = `/object/${encodeURIComponent(artifactId)}`
    return NextResponse.redirect(url, 308)
  }
  url.pathname = "/"
  const place = q.get("place")
  const site = q.get("site")
  const institution = q.get("institution")
  if (place) url.searchParams.set("place", renamedCountry(place) ?? place)
  if (site) url.searchParams.set("site", site)
  if (institution) url.searchParams.set("institution", institution)
  url.searchParams.set("map", "1")
  return NextResponse.redirect(url, 308)
}

export const config = { matcher: ["/", "/map"], runtime: "nodejs" }
