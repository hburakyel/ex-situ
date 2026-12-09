'use strict';

/** Linked Art / Linked Places mapping and parameter validation: no database. Run: npm test */

const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../src/api/linked-data/lib/mapping');
const p = require('../src/api/linked-data/lib/params');
const { BASE_URL, slugify } = require('../src/api/linked-data/lib/config');

const row = {
  id: 42, inventory_number: 'VA 1234', institution_name: 'Vorderasiatisches Museum',
  source_link: 'https://recherche.smb.museum/detail/1', place_name_normalized: 'Assur',
  city_en: 'Al-Shirqat', country_en: 'Iraq', precise_place: null, origin_type: 'valid_location',
  geocoding_status: 'ok', review_status: 'verified', latitude: 35.458, longitude: 43.26,
  title: 'Should never appear', origin_person_name: 'Should never appear',
};

test('object record: Linked Art core fields', () => {
  const d = m.mapObjectToLinkedArt(row);
  assert.equal(d['@context'], 'https://linked.art/ns/v1/linked-art.json');
  assert.equal(d.id, `${BASE_URL}/object/42`);
  assert.equal(d.type, 'HumanMadeObject');
  assert.equal(d._label, 'Vorderasiatisches Museum, VA 1234');
  assert.equal(d.identified_by[0].content, 'VA 1234');
  assert.equal(d.identified_by[0].classified_as[0].id, 'http://vocab.getty.edu/aat/300312355');
  assert.equal(d.current_owner[0].type, 'Group');
  assert.equal(d.subject_of[0].digitally_carried_by[0].access_point[0].id, 'https://recherche.smb.museum/detail/1');
});

test('object record: WKT is longitude first, with the place label and precision', () => {
  const place = m.mapObjectToLinkedArt(row).encountered_by[0].took_place_at[0];
  assert.equal(place.defined_by, 'POINT (43.26 35.458)');
  assert.equal(place._label, 'Assur');
  assert.match(place.referred_to_by[0].content, /Point precision: named_place/);
  assert.match(place.referred_to_by[0].content, /reviewed: verified/);
});

test('object record: no title, person name, classification, authority id', () => {
  const json = JSON.stringify(m.mapObjectToLinkedArt(row));
  assert.doesNotMatch(json, /Should never appear/);
  assert.doesNotMatch(json, /wikidata|produced_by|made_of|carried_out_by|current_keeper/i);
  assert.equal(m.mapObjectToLinkedArt(row).classified_as, undefined);
});

test('country-level point is labelled as the country, not a site', () => {
  const d = m.mapObjectToLinkedArt({ ...row, place_name_normalized: 'Iraq', city_en: null });
  const place = d.encountered_by[0].took_place_at[0];
  assert.match(place.referred_to_by[0].content, /Point precision: country/);
  assert.equal(place.classified_as, undefined);
});

test('zero coordinates are kept; rejected and invalid geocodes carry none', () => {
  assert.equal(m.mapObjectToLinkedArt({ ...row, latitude: 0, longitude: 0 })
    .encountered_by[0].took_place_at[0].defined_by, 'POINT (0 0)');
  for (const patch of [{ review_status: 'rejected' }, { origin_type: 'invalid' }, { latitude: null }, { latitude: 91 }]) {
    const place = m.mapObjectToLinkedArt({ ...row, ...patch }).encountered_by[0].took_place_at[0];
    assert.equal(place.defined_by, undefined, JSON.stringify(patch));
    assert.match(place.referred_to_by[0].content, /Point precision: none/);
  }
});

test('ambiguous geocoding status is carried', () => {
  const place = m.mapObjectToLinkedArt({ ...row, geocoding_status: 'ambiguous', review_status: 'pending' })
    .encountered_by[0].took_place_at[0];
  assert.match(place.referred_to_by[0].content, /geocoding status: ambiguous; reviewed: pending/);
});

test('record naming several origins: one encounter each, own point not used', () => {
  const d = m.mapObjectToLinkedArt(row, [
    { label: 'Cairo', country_en: 'Egypt', latitude: 30.04, longitude: 31.23 },
    { label: 'Damascus', country_en: 'Syria', latitude: 33.51, longitude: 36.29 },
  ]);
  assert.equal(d.encountered_by.length, 2);
  assert.equal(d.encountered_by[1].took_place_at[0].defined_by, 'POINT (36.29 33.51)');
});

test('non-http source links are dropped; missing fields do not break', () => {
  const d = m.mapObjectToLinkedArt({ id: 7, source_link: 'javascript:alert(1)' });
  assert.equal(d.subject_of, undefined);
  assert.equal(d.current_owner, undefined);
  assert.equal(d._label, 'Object 7');
  assert.deepEqual(d.identified_by, []);
});

test('place GeoJSON: place feature, then institutions; precision and pagination', () => {
  const fc = m.mapPlaceToGeoJSON(
    { label: 'Assur', country: 'Iraq', site: 'Assur', point: { lat: 35.458, lon: 43.26 }, objectCount: 3,
      locatedCount: 3, historicalNames: ['Ashur'], review: { verified: 1, pending: 0 } },
    [{ name: 'Vorderasiatisches Museum', lat: 52.52, lon: 13.4, objectCount: 3 }],
    { page: 1, pageSize: 50, total: 1 });
  assert.equal(fc.type, 'FeatureCollection');
  assert.deepEqual(fc.features[0].geometry, { type: 'Point', coordinates: [43.26, 35.458] });
  assert.equal(fc.features[0].properties.point_precision, 'named_place');
  assert.deepEqual(fc.features[0].names, [{ toponym: 'Assur' }, { toponym: 'Ashur' }]);
  assert.equal(fc.features[1].properties.kind, 'holding_institution');
  assert.equal(fc.features[0]['@id'], `${BASE_URL}/place/iraq#assur`);
  assert.equal(fc.pagination.pageCount, 1);
});

test('place GeoJSON without a site is the country, precision country; no point = null geometry', () => {
  const fc = m.mapPlaceToGeoJSON(
    { label: 'Iraq', country: 'Iraq', site: null, point: null, objectCount: 1, locatedCount: 0,
      historicalNames: [], review: { verified: 0, pending: 0 } }, [], { page: 1, pageSize: 50, total: 0 });
  assert.equal(fc.features[0].properties.point_precision, 'none');
  assert.equal(fc.features[0].geometry, null);
  assert.equal(fc.features[0]['@id'], `${BASE_URL}/place/iraq`);
});

test('collection GeoJSON: institution first, origins with counts, country-level flagged', () => {
  const fc = m.mapCollectionToGeoJSON(
    { name: 'The Met', lat: 40.78, lon: -73.96, objectCount: 10 },
    [{ label: 'Egypt', country: 'Egypt', lat: 26, lon: 30, objectCount: 6 },
      { label: 'Thebes', country: 'Egypt', lat: 25.7, lon: 32.6, objectCount: 4 }],
    { page: 2, pageSize: 2, total: 5 });
  assert.equal(fc.features[0].properties.origin_place_count, 5);
  assert.equal(fc.features[1].properties.point_precision, 'country');
  assert.equal(fc.features[1]['@id'], `${BASE_URL}/place/egypt`);
  assert.equal(fc.features[2].properties.point_precision, 'named_place');
  assert.equal(fc.pagination.pageCount, 3);
});

test('params: accept names and integers, reject URLs, arrays, odd values', () => {
  assert.deepEqual(p.placeParams({ country: ' Iraq ', site: 'Assur' }), { country: 'Iraq', site: 'Assur', page: 1, pageSize: 50 });
  assert.equal(p.collectionParams({ institution: 'The Met', pageSize: '500' }).pageSize, 500);
  assert.throws(() => p.placeParams({}), p.ParamError);
  assert.throws(() => p.placeParams({ country: 'https://evil.example/x' }), /not a URL/);
  assert.throws(() => p.placeParams({ country: ['a', 'b'] }), p.ParamError);
  assert.throws(() => p.placeParams({ country: 'Iraq', pageSize: '101' }), p.ParamError);
  assert.throws(() => p.placeParams({ country: 'Iraq', page: '0' }), p.ParamError);
  assert.throws(() => p.collectionParams({ institution: 'x\u0000y' }), p.ParamError);
  assert.equal(p.objectId('42'), 42);
  for (const bad of ['0', '-1', '1.5', 'abc', '1e3', '']) assert.throws(() => p.objectId(bad), p.ParamError, bad);
});

test('ids use the page slugs', () => {
  assert.equal(slugify('The Metropolitan Museum of Art'), 'the-metropolitan-museum-of-art');
  assert.equal(slugify('Çorum'), 'corum');
  assert.equal(slugify('Arts & Crafts'), 'arts-and-crafts');
  assert.equal(m.mapObjectToLinkedArt(row).current_owner[0].id, `${BASE_URL}/collection/vorderasiatisches-museum`);
});

test('places of unknown country get no identifier', () => {
  const fc = m.mapCollectionToGeoJSON({ name: 'X', objectCount: 1 },
    [{ label: 'N/A', country: 'Unknown', lat: null, lon: null, objectCount: 1 }], { page: 1, pageSize: 10, total: 1 });
  assert.equal(fc.features[1]['@id'], undefined);
  assert.equal(fc.features[1].geometry, null);
});

test('object-ids params: defaults and bounds', () => {
  assert.deepEqual(p.objectIdsParams({}), { offset: 0, limit: 10000 });
  assert.deepEqual(p.objectIdsParams({ offset: '40000', limit: '40000' }), { offset: 40000, limit: 40000 });
  assert.throws(() => p.objectIdsParams({ limit: '0' }), p.ParamError);
  assert.throws(() => p.objectIdsParams({ limit: '50001' }), p.ParamError);
  assert.throws(() => p.objectIdsParams({ offset: '-1' }), p.ParamError);
});
