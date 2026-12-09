// URL slugs for places and collections (/place/egypt, /collection/the-metropolitan-museum-of-art).
// Derived from the stored name, so no table is needed: a page finds its group by comparing slugs.
// Accents are dropped ("Çorum" → "corum"), "&" reads "and", everything else non-alphanumeric
// becomes one hyphen. Two names with the same slug would share a page, so `bySlug` reports
// a clash instead of picking one.

export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** The one item whose name has this slug; undefined when none or when two names collide. */
export function bySlug<T extends { name: string }>(items: T[], slug: string): T | undefined {
  const hits = items.filter((i) => slugify(i.name) === slug)
  return hits.length === 1 ? hits[0] : undefined
}
