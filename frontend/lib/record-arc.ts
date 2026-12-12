// A record's arc for its small map: origin (a curator's point first) to the museum.
export function arcOf(a: object): { from: [number, number]; to: [number, number] } | null {
  const r = a as Record<string, unknown>
  const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v))
  const lat = num(r.manual_latitude) ?? num(r.latitude)
  const lng = num(r.manual_longitude) ?? num(r.longitude)
  const toLat = num(r.institution_latitude)
  const toLng = num(r.institution_longitude)
  if (lat === null || lng === null || toLat === null || toLng === null || (lat === 0 && lng === 0)) return null
  return { from: [lng, lat], to: [toLng, toLat] }
}
