'use strict';

/**
 * Pure mapping from Ex Situ rows to Linked Art (https://linked.art, JSON-LD) and to
 * Linked Places Format GeoJSON (https://github.com/LinkedPasts/linked-places-format).
 * No database access: the service passes rows in, these return the documents.
 *
 * Rules carried over from the project:
 *  - origin + source link only: no object type, maker, donor or any person's name
 *    (origin_person_name is never read), no object title (titles are not public);
 *  - the point is the one the map draws, COALESCE(manual, geocoded); a country-level
 *    point is labelled as the country's, never presented as a site;
 *  - a rejected or invalid geocode carries no coordinates;
 *  - nothing is invented: no Wikidata id (the data holds none), no dates, no images.
 */

const { AAT, uris } = require('./config');

const LINKED_ART_CONTEXT = 'https://linked.art/ns/v1/linked-art.json';
const LPF_CONTEXT = 'https://raw.githubusercontent.com/LinkedPasts/linked-places/master/linkedplaces-context-v1.1.jsonld';

const ACCESSION_NUMBER = { id: `${AAT}300312355`, type: 'Type', _label: 'Accession Number' };
const DESCRIPTION = { id: `${AAT}300435416`, type: 'Type', _label: 'Description' };
const WEB_PAGE = { id: `${AAT}300264578`, type: 'Type', _label: 'Web Page' };

const clean = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const httpUrl = (v) => {
  const s = clean(v);
  return s && /^https?:\/\/\S+$/i.test(s) ? s : null;
};

/** Valid WGS84 point, or null. Longitude 0 / latitude 0 are valid numbers. */
function validPoint(lat, lon) {
  const la = num(lat);
  const lo = num(lon);
  if (la === null || lo === null || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return { lat: la, lon: lo };
}

/** WKT is longitude first. */
const wktPoint = (p) => `POINT (${p.lon} ${p.lat})`;

/**
 * What the point stands for, from the data only:
 *   country       the label is the country field itself (a country, or a region the source files
 *                 as one, e.g. Central Asia): its centre point, not a site
 *   precise_place the record names a precise place inside the site
 *   named_place   a settlement, region or site named by the museum; the geocoder's
 *                 point for that name (region vs settlement is not recorded)
 *   cultural_area / archaeological_micro_location  as origin_type says
 *   none          no usable point
 */
function pointPrecision({ label, country, precisePlace, originType, hasPoint = true }) {
  if (!hasPoint) return 'none';
  const l = clean(label);
  const c = clean(country);
  if (!l || (c && l.toLowerCase() === c.toLowerCase())) return 'country';
  if (originType === 'cultural_area') return 'cultural_area';
  if (originType === 'archaeological_micro_location') return 'archaeological_micro_location';
  if (clean(precisePlace)) return 'precise_place';
  return 'named_place';
}

const PRECISION_NOTE = {
  country: 'the point of the country or region named in the museum\u2019s country field; the origin is not located more precisely',
  cultural_area: 'a cultural area, not a single site',
  archaeological_micro_location: 'an archaeological micro-location',
  precise_place: 'a precise place inside the named site',
  named_place: 'the point for the place named by the museum',
  none: 'no point',
};

/** Rows whose geocode was rejected carry no coordinates. */
const pointAllowed = (row) => row.review_status !== 'rejected' && row.origin_type !== 'invalid';

function note(text) {
  return {
    type: 'LinguisticObject',
    classified_as: [DESCRIPTION],
    content: text,
  };
}

/** A Linked Art Place for one origin: label, WKT point when allowed, precision note. */
function mapOriginPlace({ label, country, lat, lon, precise_place, origin_type, geocoding_status, review_status }) {
  const point = pointAllowed({ review_status, origin_type }) ? validPoint(lat, lon) : null;
  const precision = pointPrecision({
    label, country, precisePlace: precise_place, originType: origin_type, hasPoint: Boolean(point),
  });
  const place = {
    type: 'Place',
    _label: clean(label) || clean(country) || 'Unknown',
  };
  if (point) place.defined_by = wktPoint(point);
  const parts = [`Point precision: ${precision} (${PRECISION_NOTE[precision]})`];
  if (geocoding_status && geocoding_status !== 'ok') parts.push(`geocoding status: ${geocoding_status}`);
  if (review_status === 'verified') parts.push('reviewed: verified');
  else if (review_status === 'pending') parts.push('reviewed: pending');
  place.referred_to_by = [note(parts.join('; '))];
  if (clean(country) && precision !== 'country') {
    place.part_of = [{ type: 'Place', _label: clean(country) }];
  }
  return { place, precision };
}

/**
 * Linked Art HumanMadeObject.
 * @param row     museum_objects row (point columns already COALESCE(manual, geocoded))
 * @param origins rows of museum_object_origins ({label, country_en, latitude, longitude, ordinal});
 *                when present they replace the record's own point (the record names several places)
 */
function mapObjectToLinkedArt(row, origins = []) {
  const inventory = clean(row.inventory_number);
  const institution = clean(row.institution_name);
  const label = inventory ? `${institution ? `${institution}, ` : ''}${inventory}` : `Object ${row.id}`;

  const doc = {
    '@context': LINKED_ART_CONTEXT,
    id: uris.object(row.id),
    type: 'HumanMadeObject',
    _label: label,
    identified_by: inventory ? [{
      type: 'Identifier',
      classified_as: [ACCESSION_NUMBER],
      content: inventory,
    }] : [],
  };

  const placeLabel = clean(row.place_name_normalized) || clean(row.city_en) || clean(row.country_en);
  const candidates = origins.length
    ? origins.map((o) => ({
      label: o.label, country: o.country_en, lat: o.latitude, lon: o.longitude,
      precise_place: null, origin_type: row.origin_type,
      geocoding_status: row.geocoding_status, review_status: row.review_status,
    }))
    : [{
      label: placeLabel, country: row.country_en, lat: row.latitude, lon: row.longitude,
      precise_place: row.precise_place, origin_type: row.origin_type,
      geocoding_status: row.geocoding_status, review_status: row.review_status,
    }];

  const encounters = [];
  for (const c of candidates) {
    if (!clean(c.label) && !clean(c.country)) continue;
    encounters.push({ type: 'Encounter', took_place_at: [mapOriginPlace(c).place] });
  }
  if (encounters.length) doc.encountered_by = encounters;

  if (institution) {
    doc.current_owner = [{
      type: 'Group',
      id: uris.collection(institution),
      _label: institution,
    }];
  }

  const link = httpUrl(row.source_link);
  if (link) {
    doc.subject_of = [{
      type: 'LinguisticObject',
      _label: 'Record in the holding institution’s catalogue',
      digitally_carried_by: [{
        type: 'DigitalObject',
        classified_as: [WEB_PAGE],
        access_point: [{ id: link, type: 'DigitalObject' }],
      }],
    }];
  }

  // No Wikidata (or other authority) identifier is held in the data; none is emitted.
  return doc;
}

/** GeoJSON Point geometry, or null. */
const geometry = (p) => (p ? { type: 'Point', coordinates: [p.lon, p.lat] } : null);

/**
 * Linked Places Format FeatureCollection for one origin place.
 * @param place  {label, country, site, point:{lat,lon}|null, objectCount, locatedCount, historicalNames[],
 *                review:{verified,pending}}
 * @param institutions page of {name, lat, lon, objectCount}
 * @param page   {page, pageSize, total}
 */
function mapPlaceToGeoJSON(place, institutions, page) {
  const point = validPoint(place.point && place.point.lat, place.point && place.point.lon);
  const precision = pointPrecision({
    label: place.site ? place.label : null, country: place.country, hasPoint: Boolean(point),
  });
  const names = [place.label, ...(place.historicalNames || [])]
    .filter((n, i, a) => clean(n) && a.indexOf(n) === i)
    .map((toponym) => ({ toponym }));
  // Built from the stored label, not the caller's spelling of the site.
  const placeId = uris.place(place.country, place.site ? place.label : null);
  const features = [{
    '@id': placeId,
    type: 'Feature',
    properties: {
      title: place.label,
      kind: 'origin_place',
      country: place.country,
      point_precision: precision,
      point_precision_note: PRECISION_NOTE[precision],
      object_count: place.objectCount,
      located_object_count: place.locatedCount,
      institution_count: page.total,
      review_status_counts: place.review,
    },
    geometry: geometry(point),
    names,
  }];
  for (const inst of institutions) {
    features.push({
      '@id': uris.collection(inst.name),
      type: 'Feature',
      properties: { title: inst.name, kind: 'holding_institution', object_count: inst.objectCount },
      geometry: geometry(validPoint(inst.lat, inst.lon)),
    });
  }
  return {
    '@context': LPF_CONTEXT,
    type: 'FeatureCollection',
    '@id': placeId,
    features,
    pagination: paginationBlock(page, 'institutions'),
  };
}

/**
 * FeatureCollection for one collection: the institution point first, then a page of
 * origin places with their object counts, largest first.
 * @param institution {name, lat, lon, objectCount, locatedCount?}
 * @param origins     page of {label, country, lat, lon, objectCount}
 */
function mapCollectionToGeoJSON(institution, origins, page) {
  const features = [{
    '@id': uris.collection(institution.name),
    type: 'Feature',
    properties: {
      title: institution.name,
      kind: 'holding_institution',
      object_count: institution.objectCount,
      ...(institution.locatedCount === undefined ? {} : { located_object_count: institution.locatedCount }),
      origin_place_count: page.total,
    },
    geometry: geometry(validPoint(institution.lat, institution.lon)),
  }];
  for (const o of origins) {
    const point = validPoint(o.lat, o.lon);
    const countryLevel = pointPrecision({ label: o.label, country: o.country, hasPoint: Boolean(point) });
    const feature = {
      type: 'Feature',
      properties: {
        title: o.label,
        kind: 'origin_place',
        country: o.country,
        point_precision: countryLevel === 'country' ? 'country' : (point ? 'named_place' : 'none'),
        object_count: o.objectCount,
      },
      geometry: geometry(point),
    };
    // No page exists for places of unknown country ("N/A"): no identifier is minted for them.
    if (o.country !== 'Unknown') feature['@id'] = uris.place(o.country, countryLevel === 'country' ? null : o.label);
    features.push(feature);
  }
  return {
    '@context': LPF_CONTEXT,
    type: 'FeatureCollection',
    '@id': uris.collection(institution.name),
    features,
    pagination: paginationBlock(page, 'origin places'),
  };
}

function paginationBlock({ page, pageSize, total }, of) {
  return { of, page, pageSize, pageCount: Math.ceil(total / pageSize), total };
}

module.exports = {
  LINKED_ART_CONTEXT, LPF_CONTEXT,
  validPoint, wktPoint, pointPrecision, pointAllowed,
  mapOriginPlace, mapObjectToLinkedArt, mapPlaceToGeoJSON, mapCollectionToGeoJSON,
};
