# Decisions

Settled choices. Change one only on purpose, and edit this file in the same commit.

## Words
- **Acquisition year**, not "Migration". The URL parameter `?migration=` and internal names stay.
- **From**, not "Origin", in the interface. Methodology defines it.
- **About**, not "Info".
- Search placeholder: `Search`.
- Link-preview description of an artifact: `Origin → Institution`.
- No explanatory footer line such as "Exploratory index, not a provenance verification".

## Feed and pages
- Feed images are image-only: no title, no caption.
- Clicking a feed image drills down (country → site → source link). This is deliberate.
- List view shows raw source URLs. This is deliberate.
- Artifact, place, collection and site pages share one 760px column, with the ruled facts table first.
- Fact tables use the methodology page's ruled style.
- Links use SVG icons for arrows (`ArrowUpRight`), never Unicode arrow characters in the interface.

## Phone
- Logo is fixed. The bottom bar hides on scroll down and returns on scroll up.
- Bar: Search · Map · View · Share · About.
- Accessibility settings live inside the About sheet.
- No Display/Accessibility group inside View.
- About groups: Project, Data, Help, Accessibility. No "Standards" group (Wikidata and GeoNames are not standards).

## Look
- Colour strip: the ten colours in `components/minimal/palette.ts`. Map blue and red come from it. No orange.
- The map-arcs image appears nowhere, including link previews. The `/og` fallback is the plain frame.

## Contact
- `contact@exsitu.org` only. The personal address never goes on the site.
- Artifact pages have "Send feedback" (prefilled email). About has "Contact".
- No GitHub-issue links for corrections.

## Data
- Wikidata and GeoNames identifiers are given where a match is held, as a desk review. They are not verified by the institutions or by Wikidata.
- Site matches are added to `wikidata-ids.json` only after the owner reviews them (`etl/export_wikidata_ids.py --include-sites`).
- Linked Art and Linked Places sit under Data.

## Open
- "Cite this" line: the citation format is not chosen.
- Map export of the zoomed viewport.
- Site matches in `wikidata-ids.json`.
