import { createHash } from "node:crypto"
import sharp from "sharp"
import { louvreOriginalPath } from "./louvre-image"

const LOUVRE = "https://collections.louvre.fr"
const MAX_BYTES = 32768
// Hash the decoded pixels. The catalogue adds different JPEG metadata to
// copies of the same card, so neither the file size nor the file hash is stable.
const SOUGHT_CARD_PIXELS = "def69ff4975ccac206757f3b7e271c9ee47f1ca19ac6892ca26379218a1331dc"
const results = new Map<string, { sought: boolean; expires: number }>()

export async function louvreSoughtStatus(src: string | null | undefined): Promise<boolean | null> {
  const path = louvreOriginalPath(src)
  if (!path) return false
  const cached = results.get(path)
  if (cached && cached.expires > Date.now()) return cached.sought

  try {
    const res = await fetch(LOUVRE + path, {
      headers: { Range: `bytes=0-${MAX_BYTES - 1}` },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(1800),
    })
    if (!res.ok) return null
    const total = Number(res.headers.get("content-range")?.split("/").at(-1) ?? res.headers.get("content-length"))
    if (!Number.isFinite(total) || total < 1 || total > MAX_BYTES) {
      await res.body?.cancel()
      return total > MAX_BYTES ? remember(path, false) : null
    }

    const input = sharp(Buffer.from(await res.arrayBuffer()), { limitInputPixels: 800 * 600 })
    const meta = await input.metadata()
    if (meta.width !== 800 || meta.height !== 600) return remember(path, false)
    const pixels = await input.toColourspace("srgb").removeAlpha().raw().toBuffer()
    return remember(path, createHash("sha256").update(pixels).digest("hex") === SOUGHT_CARD_PIXELS)
  } catch {
    return null
  }
}

function remember(path: string, sought: boolean): boolean {
  if (results.size >= 5000) {
    const first = results.keys().next().value
    if (first) results.delete(first)
  }
  results.set(path, { sought, expires: Date.now() + 24 * 60 * 60 * 1000 })
  return sought
}
