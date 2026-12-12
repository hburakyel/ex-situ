# Methodology

This page says how Ex Situ reads an origin place, finds it on the map and states how sure it is, and what we leave out. The scripts named here are in the [open repository](https://github.com/hburakyel/ex-situ).

We are an index. Every record links to the institution’s own page. Where a source is ambiguous, we keep the ambiguity.

## 1. Reading the records

- **Source records.** We read open collection data, public catalog exports and the public collection pages of institutions. Some records reach us through an aggregator: Europeana, and for some Berlin state museum records museum-digital. The Berlin museums themselves are read from the SMB API. Each record is credited to its holding institution, and the [Collections](/collections) page names the route for each.
- **What “ex situ” means here.** The holding institution differs from the documented origin. We say nothing about how the artifact got there, or about legality or intent. Those questions belong to the sources.
- **What “origin” means.** “From” in the interface is the origin the institution recorded. Origin is whatever the holding institution’s own record gives as a place. We read one field per source and do not reinterpret it. A record may not separate a findspot from a place of making or use, and neither do we. Where a record says the place is a findspot, a place of use or an uncertain attribution, we keep that.
- **Nothing is overwritten.** The inventory number, the source link and the place name as the source wrote it stay with every record, so each entry can be traced back to the institution.

{{origins}}

## 2. Finding places on the map

- **Matching.** A place name is matched to coordinates through a table of known spelling variants and the GeoNames gazetteer. Fuzzy matching is off by default. It is used only when switched on for a specific run, because it matched Lagos to Laos and Delphi to Delhi. Ambiguous places are flagged. We do not guess.
- **Present-day names.** Places carry the name in use today: Chennai for Madras, Jakarta for Batavia, Haida Gwaii for the Queen Charlotte Islands. We match the name together with the country, so a Madras in Oregon stays a Madras. An earlier name of the place itself is shown after the present-day one: Al-Shirqat (Assur), Cairo (Fustat). A name or spelling that a colonial administration gave is not shown.
- **Regions.** A historical unit that spans several present-day countries is labelled with those countries and drawn on the arc from each. German East Africa becomes Tanzania, Rwanda or Burundi. A region such as Polynesia or the Caucasus is a place of its own, drawn at one point shared by every collection that names it. We name regions by their geography, not by their position as seen from Europe: the records’ “Middle East” and “Near East” appear as Southwest Asia and North Africa, and “Levant” as Eastern Mediterranean.
- **Uncertain and multiple origins.** A “?” after a place means the institution’s attribution is uncertain: “probably X” appears as “X?”. A record that names two or more possible origins, such as “Egypt or Syria”, appears on the arc from each of them and counts once in any total that spans places.
- **Checks.** Each origin is checked against its source record and GeoNames. Where a stored point contradicts the source, the point is removed and the record is flagged. A record that names “Peru, North Coast” and was placed in Canada loses its point. It stays in the index as unlocated, so it is not shown in the wrong place. Exceptions are checked by hand. Some of these decisions come from a desk review: a check of the records at a desk, not a check with the institution.

Every point carries one of these precisions.

{{precision}}

## 3. Country labels

The map’s own country labels come from OpenStreetMap, which treats neighbouring countries differently by zoom level. So we draw the country labels ourselves from Natural Earth, in the basemap’s style, and apply one rule to every country: the usage of the United Nations and the International Court of Justice.

- UN member states and the observer State of Palestine (General Assembly resolution 67/19) are labelled as countries.
- Territories are labelled as UN bodies describe them. Western Sahara is one territory. The Chagos Archipelago carries that name (ICJ advisory opinion, 2019). There is no separate label for Northern Cyprus (Security Council resolution 541).
- Kashmir is recorded as Kashmir, not as India, Pakistan or China. The Security Council left its status to be settled (resolution 47, 1948).
- Other contested borders, such as Kosovo, Taiwan and Somaliland, follow Natural Earth. The border lines of the basemap are OpenStreetMap’s and are not redrawn.

We do not shade countries by number of artifacts. Records name a place, and borders today often differ from those of the time an artifact was made. Shading would suggest a continuity the records do not state.

## 4. Dates and acquisition year

- **Dates.** Artifact dates come from the institutions, at the precision they give: an exact year, a range, a century or nothing. Undated artifacts stay visible, and date filters never hide them silently.
- **Acquisition year.** The year an artifact entered the holding institution, as a year only. How it got there is on the institution’s own page. Not every source states this year in its open data.

## 5. Gaps and limits {#limits}

- **Incomplete records.** Institutional records often hold ambiguous place names, broad regional attributions or no date. Ex Situ shows what the source documents and does not invent precision.
- **Catalog dependency.** The index reflects the terminology and completeness of the institutions’ records. Institutions update their records all the time. Ex Situ shows a snapshot from the time of indexing, and a current record may already differ.
- **Exploratory, not evidentiary.** Arcs and counts are made for looking, comparing and asking questions. They are not proof of ownership and not a provenance verification.
- **What we leave out.** Makers, collectors and donors. Categories and any classification of our own: where one is shown, it is the institution’s. Titles and descriptions, because historical records sometimes carry outdated or offensive language; the source link leads to the institution’s own title. Images load from the institution’s server with its credit. Where the work is still under copyright, no image is shown and the artifact appears as its inventory number.

## 6. Corrections

Every artifact page has “Send feedback”, which opens an email to [contact@exsitu.org](mailto:contact@exsitu.org) with the record’s details filled in. Or write to the same address from “Contact” under About. Give the inventory number, the institution and what is wrong. We check a corrected origin against the institution’s own record. We never change the place name as it appears in the source. We refresh it only from the institution’s current record, and keep the old value in a note.

## 7. Linked Art and CIDOC-CRM {#linked-art}

The linked-data API describes records in Linked Art, which builds on CIDOC-CRM. It states only what the data holds: no artifact type, makers, donors or dates. Countries, regions and holding institutions carry Wikidata and GeoNames identifiers where a match is held. The matches are a desk review, not verified by the institutions or by Wikidata.

{{linked-art}}

> The origin is not written as a discovery or a production event, because the origin field of the sources mixes places of making, finding and use. The link is a Move from the origin place to the institution’s place. It states those two places only: no date, route, actor or reason. A record that names several origins gets one Move per origin. The endpoints are on the [API page](/developers).
