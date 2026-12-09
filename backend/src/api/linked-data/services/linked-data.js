'use strict';

/**
 * Reads for the linked-data routes. Read-only SQL with named bindings; the mapping to
 * documents is in ../lib/mapping.js. Points are COALESCE(manual, geocoded), as the map draws them.
 */

const { PLACE_GROUP_KEY, PLACE_DISPLAY_EXPR, SITE_KEY, HISTORICAL_NAMES_AGG } = require('../../museum-object/services/place-group');
const { uris } = require('../lib/config');
const { mapObjectToLinkedArt, mapMovementToLinkedArt, mapPlaceRecord, mapInstitutionPlaceRecord, hasMovement, mapPlaceToGeoJSON, mapCollectionToGeoJSON } = require('../lib/mapping');

const LAT = 'COALESCE(manual_latitude, latitude)';
const LON = 'COALESCE(manual_longitude, longitude)';
// One object once per (inventory number, institution), as every count of the map.
const DEDUP = `CASE WHEN inventory_number IS NOT NULL AND inventory_number != '' THEN inventory_number ELSE id::text END`;
const rows = (result) => (result && result.rows) || result || [];
const int = (v) => (v === null || v === undefined ? 0 : Number(v));

module.exports = ({ strapi }) => ({
  /** One object row with its listed origins, or null. */
  async loadObject(id) {
    const db = strapi.db.connection;
    const found = rows(await db.raw(
      `SELECT id, inventory_number, institution_name, institution_latitude, institution_longitude, source_link,
              place_name_normalized, city_en, country_en,
              precise_place, origin_type, geocoding_status, review_status,
              ${LAT} AS latitude, ${LON} AS longitude
         FROM museum_objects WHERE published_at IS NOT NULL AND id = :id LIMIT 1`, { id }));
    if (!found.length) return null;
    const origins = rows(await db.raw(
      `SELECT label, country_en, latitude, longitude FROM museum_object_origins
        WHERE object_id = :id ORDER BY ordinal`, { id }));
    return { row: found[0], origins };
  },

  async objectRecord(id) {
    const loaded = await this.loadObject(id);
    if (!loaded) return null;
    const doc = mapObjectToLinkedArt(loaded.row, loaded.origins);
    // Not serialised: tells the controller whether to point to the movement record (Link header).
    Object.defineProperty(doc, '__movement', { value: hasMovement(loaded.row, loaded.origins), enumerable: false });
    return doc;
  },

  async movementRecord(id) {
    const loaded = await this.loadObject(id);
    return loaded ? mapMovementToLinkedArt(loaded.row, loaded.origins) : null;
  },

  /** Linked Art Place record of an origin place (country, or country + site). */
  async placeRecord({ country, site }) {
    const fc = await this.placeCollection({ country, site, page: 1, pageSize: 1, light: true });
    if (!fc || !fc.features.length) return null;
    const feature = fc.features[0];
    const label = feature.properties.title;
    return mapPlaceRecord(feature, {
      id: uris.placeRecord(country, site ? label : null),
      countryId: site ? { id: uris.placeRecord(country, null), label: country } : null,
    });
  },

  /** Linked Art Place record of where an institution is (its point only, no counts). */
  async institutionPlaceRecord({ institution }) {
    const db = strapi.db.connection;
    const exists = rows(await db.raw(`SELECT 1 AS ok FROM pg_matviews WHERE matviewname = 'mv_city_institution_stats'`));
    const head = rows(await db.raw(exists.length
      ? `SELECT mode() WITHIN GROUP (ORDER BY institution_name) AS name, avg(inst_lat) AS lat, avg(inst_lon) AS lon
           FROM mv_city_institution_stats WHERE LOWER(institution_name) = LOWER(:institution)`
      : `SELECT mode() WITHIN GROUP (ORDER BY institution_name) AS name, avg(institution_latitude) AS lat, avg(institution_longitude) AS lon
           FROM museum_objects WHERE published_at IS NOT NULL AND LOWER(institution_name) = LOWER(:institution)`,
    { institution }))[0];
    if (!head || !head.name) return null;
    const point = head.lat !== null && head.lon !== null ? { type: 'Point', coordinates: [Number(head.lon), Number(head.lat)] } : null;
    return mapInstitutionPlaceRecord({ properties: { title: head.name }, geometry: point }, head.name);
  },

  /** Published object ids in id order, for sitemaps: { total, offset, ids }. */
  async objectIds({ offset, limit }) {
    const db = strapi.db.connection;
    const total = rows(await db.raw(`SELECT COUNT(*)::integer AS n FROM museum_objects WHERE published_at IS NOT NULL`))[0];
    const ids = rows(await db.raw(
      `SELECT id FROM museum_objects WHERE published_at IS NOT NULL ORDER BY id OFFSET :offset LIMIT :limit`,
      { offset, limit }));
    return { total: int(total && total.n), offset, ids: ids.map((r) => int(r.id)) };
  },

  async placeCollection({ country, site, page, pageSize, light = false }) {
    const db = strapi.db.connection;
    const bindings = { country };
    let where = `WHERE published_at IS NOT NULL AND LOWER(country_en) = LOWER(:country)`;
    if (site) {
      where += ` AND ${PLACE_GROUP_KEY} = ${SITE_KEY(':site')}`;
      bindings.site = site;
    }
    // No site: the country as a whole, i.e. its country-level records (label = country).
    else where += ` AND LOWER(${PLACE_DISPLAY_EXPR}) = LOWER(:country)`;

    const points = rows(await db.raw(
      `SELECT ${LAT} AS lat, ${LON} AS lon, COUNT(DISTINCT ${DEDUP})::integer AS n,
              mode() WITHIN GROUP (ORDER BY ${PLACE_DISPLAY_EXPR}) AS label,
              COUNT(DISTINCT ${DEDUP}) FILTER (WHERE review_status = 'verified')::integer AS verified,
              COUNT(DISTINCT ${DEDUP}) FILTER (WHERE review_status = 'pending')::integer AS pending,
              ${HISTORICAL_NAMES_AGG} AS historical
         FROM museum_object_points ${where}
          AND review_status IS DISTINCT FROM 'rejected'
        GROUP BY 1, 2 ORDER BY n DESC, lat, lon LIMIT 200`, bindings));
    const total = rows(await db.raw(
      `SELECT COUNT(DISTINCT ${DEDUP})::integer AS n FROM museum_object_points ${where}`, bindings))[0];
    if (!total || !int(total.n)) return null;

    const located = points.filter((p) => p.lat !== null && p.lon !== null);
    const historical = [...new Set(points.flatMap((p) => p.historical || []))];
    const top = located[0] || null;
    // A Place record needs the place only: skip the institution list.
    const instRows = light ? [] : rows(await db.raw(
      `SELECT institution_name AS name, avg(institution_latitude) AS lat, avg(institution_longitude) AS lon,
              COUNT(DISTINCT ${DEDUP})::integer AS n, COUNT(*) OVER () AS total
         FROM museum_object_points ${where} AND institution_name IS NOT NULL
        GROUP BY institution_name ORDER BY n DESC, institution_name
        LIMIT :limit OFFSET :offset`,
      { ...bindings, limit: pageSize, offset: (page - 1) * pageSize }));

    const label = (points[0] && points[0].label) || site || country;
    const institutionTotal = instRows.length ? int(instRows[0].total) : 0;
    return mapPlaceToGeoJSON({
      label, country, site,
      point: top ? { lat: top.lat, lon: top.lon } : null,
      objectCount: int(total.n),
      locatedCount: located.reduce((s, p) => s + int(p.n), 0),
      historicalNames: historical,
      review: {
        verified: points.reduce((s, p) => s + int(p.verified), 0),
        pending: points.reduce((s, p) => s + int(p.pending), 0),
      },
    }, instRows.map((r) => ({ name: r.name, lat: r.lat, lon: r.lon, objectCount: int(r.n) })),
    { page, pageSize, total: institutionTotal });
  },

  // The map's own per-site table (mv_city_institution_stats) answers a large collection in
  // milliseconds where the live aggregate takes seconds; it lists only sites with a point.
  // The live query below is the fallback when the view does not exist.
  async collectionCollection(args) {
    const db = strapi.db.connection;
    const exists = rows(await db.raw(`SELECT 1 AS ok FROM pg_matviews WHERE matviewname = 'mv_city_institution_stats'`));
    return exists.length ? this.collectionFromView(args) : this.collectionLive(args);
  },

  async collectionFromView({ institution, page, pageSize }) {
    const db = strapi.db.connection;
    const bindings = { institution };
    const head = rows(await db.raw(
      `SELECT mode() WITHIN GROUP (ORDER BY institution_name) AS name,
              avg(inst_lat) AS lat, avg(inst_lon) AS lon, COALESCE(SUM(primary_count), 0)::integer AS located
         FROM mv_city_institution_stats WHERE LOWER(institution_name) = LOWER(:institution)`, bindings))[0];
    if (!head || !head.name) return null;
    // All the collection's objects (the view lists only those with a point).
    const all = rows(await db.raw(
      `SELECT COUNT(DISTINCT ${DEDUP})::integer AS n FROM museum_objects
        WHERE published_at IS NOT NULL AND LOWER(institution_name) = LOWER(:institution)`, bindings))[0];
    const origins = rows(await db.raw(
      `SELECT origin_city AS label, COALESCE(NULLIF(country_en::text, ''), 'Unknown') AS country,
              origin_lat AS lat, origin_lon AS lon, object_count AS n, COUNT(*) OVER () AS total
         FROM mv_city_institution_stats WHERE LOWER(institution_name) = LOWER(:institution)
        ORDER BY object_count DESC, origin_city, country_en LIMIT :limit OFFSET :offset`,
      { ...bindings, limit: pageSize, offset: (page - 1) * pageSize }));
    return mapCollectionToGeoJSON(
      { name: head.name, lat: head.lat, lon: head.lon, objectCount: int(all && all.n), locatedCount: int(head.located) },
      origins.map((r) => ({ label: r.label, country: r.country, lat: r.lat, lon: r.lon, objectCount: int(r.n) })),
      { page, pageSize, total: origins.length ? int(origins[0].total) : 0 },
    );
  },

  async collectionLive({ institution, page, pageSize }) {
    const db = strapi.db.connection;
    const bindings = { institution };
    const base = `FROM museum_object_points WHERE published_at IS NOT NULL AND LOWER(institution_name) = LOWER(:institution)`;
    const head = rows(await db.raw(
      `SELECT mode() WITHIN GROUP (ORDER BY institution_name) AS name,
              avg(institution_latitude) AS lat, avg(institution_longitude) AS lon,
              COUNT(DISTINCT ${DEDUP})::integer AS n ${base}`, bindings))[0];
    if (!head || !head.name) return null;

    const origins = rows(await db.raw(
      `WITH base AS (
         SELECT ${PLACE_GROUP_KEY} AS gkey, ${PLACE_DISPLAY_EXPR} AS label,
                COALESCE(NULLIF(country_en::text, ''), 'Unknown') AS country,
                ${LAT} AS lat, ${LON} AS lon, ${DEDUP} AS dk, review_status
           ${base}),
       groups AS (
         SELECT gkey, country, mode() WITHIN GROUP (ORDER BY label) AS label, COUNT(DISTINCT dk)::integer AS n
           FROM base GROUP BY gkey, country),
       pts AS (
         SELECT DISTINCT ON (gkey, country) gkey, country, lat, lon FROM (
           SELECT gkey, country, lat, lon, COUNT(DISTINCT dk) AS c FROM base
            WHERE lat IS NOT NULL AND lon IS NOT NULL AND review_status IS DISTINCT FROM 'rejected'
            GROUP BY 1, 2, 3, 4) x
          ORDER BY gkey, country, c DESC, lat, lon)
       SELECT g.label, g.country, g.n, p.lat, p.lon, COUNT(*) OVER () AS total
         FROM groups g LEFT JOIN pts p ON p.gkey = g.gkey AND p.country = g.country
        ORDER BY g.n DESC, g.label, g.country LIMIT :limit OFFSET :offset`,
      { ...bindings, limit: pageSize, offset: (page - 1) * pageSize }));

    return mapCollectionToGeoJSON(
      { name: head.name, lat: head.lat, lon: head.lon, objectCount: int(head.n) },
      origins.map((r) => ({ label: r.label, country: r.country, lat: r.lat, lon: r.lon, objectCount: int(r.n) })),
      { page, pageSize, total: origins.length ? int(origins[0].total) : 0 },
    );
  },
});
