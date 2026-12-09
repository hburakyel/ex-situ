'use strict';

/** Query/path parameter validation for the linked-data routes. Strings only, never URLs. */

const MAX_TEXT = 200;

class ParamError extends Error {}

function text(value, name, { required = false } = {}) {
  if (value === undefined || value === '') {
    if (required) throw new ParamError(`${name} is required`);
    return null;
  }
  if (typeof value !== 'string') throw new ParamError(`${name} must be a single string`);
  const v = value.trim();
  if (!v) {
    if (required) throw new ParamError(`${name} is required`);
    return null;
  }
  if (v.length > MAX_TEXT) throw new ParamError(`${name} is too long (max ${MAX_TEXT})`);
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(v)) throw new ParamError(`${name} has control characters`);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) throw new ParamError(`${name} must be a name, not a URL`);
  return v;
}

function integer(value, name, { min, max, fallback }) {
  if (value === undefined || value === '') return fallback;
  if (typeof value !== 'string' || !/^\d{1,9}$/.test(value)) throw new ParamError(`${name} must be an integer`);
  const n = Number(value);
  if (n < min || n > max) throw new ParamError(`${name} must be between ${min} and ${max}`);
  return n;
}

const objectId = (value) => {
  if (typeof value !== 'string' || !/^[1-9]\d{0,11}$/.test(value)) throw new ParamError('id must be a positive integer');
  return Number(value);
};

function objectIdsParams(query) {
  return {
    offset: integer(query.offset, 'offset', { min: 0, max: 100000000, fallback: 0 }),
    limit: integer(query.limit, 'limit', { min: 1, max: 50000, fallback: 10000 }),
  };
}

function placeParams(query) {
  return {
    country: text(query.country, 'country', { required: true }),
    site: text(query.site, 'site'),
    page: integer(query.page, 'page', { min: 1, max: 100000, fallback: 1 }),
    pageSize: integer(query.pageSize, 'pageSize', { min: 1, max: 100, fallback: 50 }),
  };
}

function collectionParams(query) {
  return {
    institution: text(query.institution, 'institution', { required: true }),
    page: integer(query.page, 'page', { min: 1, max: 100000, fallback: 1 }),
    pageSize: integer(query.pageSize, 'pageSize', { min: 1, max: 500, fallback: 100 }),
  };
}

module.exports = { ParamError, text, integer, objectId, objectIdsParams, placeParams, collectionParams };
