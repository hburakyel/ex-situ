'use strict';

/**
 * Identifier scheme of the linked-data output. Every URI the records mint is built
 * here, so a change of host or of the public page paths is one edit.
 */

const BASE_URL = 'https://exsitu.org';

const AAT = 'http://vocab.getty.edu/aat/';

// Same slugs as the pages (frontend/lib/slug.ts): accents dropped, "&" as "and", other
// non-alphanumerics one hyphen.
function slugify(name) {
  return String(name)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const uris = {
  // Numeric museum-objects id of the production database.
  object: (id) => `${BASE_URL}/object/${id}`,
  // The holding institution: /collection/{slug of institution_name}.
  collection: (institution) => `${BASE_URL}/collection/${slugify(institution)}`,
  // The movement record is served by the API itself, so its id is the URL it answers at.
  movement: (id) => `${BASE_URL}/api/linked-data/movements/${id}`,
  // Linked Art Place records, also served by the API: an origin place (country, or country + site)
  // and the place where an institution is. A Move references these; they carry the point.
  placeRecord: (country, site) => `${BASE_URL}/api/linked-data/place-records?country=${encodeURIComponent(country)}${site ? `&site=${encodeURIComponent(site)}` : ''}`,
  institutionPlace: (institution) => `${BASE_URL}/api/linked-data/institution-places?institution=${encodeURIComponent(institution)}`,
  // An origin place. The pages are per country (/place/{country slug}); a site inside a
  // country is the fragment #{site slug} of its country's page.
  place: (country, site) => `${BASE_URL}/place/${slugify(country)}${site ? `#${slugify(site)}` : ''}`,
};

module.exports = { BASE_URL, AAT, uris, slugify };
