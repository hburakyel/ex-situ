import { type NextRequest, NextResponse } from "next/server"
import { louvreOriginalPath } from "@/lib/louvre-image"
import { louvreSoughtStatus } from "@/lib/louvre-image-server"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path")
  const url = `https://collections.louvre.fr${path ?? ""}`
  if (!path?.startsWith("/media/cache/original/") || !louvreOriginalPath(url)) {
    return NextResponse.json({ error: "Invalid Louvre image path" }, { status: 400 })
  }
  const sought = await louvreSoughtStatus(url)
  if (sought === null) return NextResponse.json({ sought: null }, { status: 503 })
  return NextResponse.json({ sought }, { headers: { "Cache-Control": "public, max-age=3600" } })
}
