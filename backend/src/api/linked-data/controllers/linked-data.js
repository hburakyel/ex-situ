'use strict';

const params = require('../lib/params');
const { uris } = require('../lib/config');

const LINKED_ART_TYPE = 'application/ld+json; profile="https://linked.art/ns/v1/linked-art.json"; charset=utf-8';
const GEOJSON_TYPE = 'application/geo+json; charset=utf-8';

// Read-only data that changes only with an import; nginx may cache it for the same time.
const CACHE = 'public, max-age=300';

module.exports = ({ strapi }) => {
  const service = () => strapi.service('api::linked-data.linked-data');

  async function respond(ctx, type, build, extra) {
    try {
      const body = await build();
      if (body === null) return ctx.notFound('Not found');
      ctx.set('Cache-Control', CACHE);
      ctx.set('Access-Control-Allow-Origin', '*');
      ctx.body = body;
      // Set after the body: Koa's `ctx.type` setter drops a value with a quoted profile parameter,
      // and an object body then falls back to application/json.
      ctx.set('Content-Type', type);
      if (extra) extra(ctx, body);
    } catch (error) {
      if (error instanceof params.ParamError) return ctx.badRequest(error.message);
      strapi.log.error(`linked-data endpoint error: ${error.message}`);
      return ctx.internalServerError('Query failed');
    }
  }

  return {
    object: (ctx) => respond(ctx, LINKED_ART_TYPE, () => service().objectRecord(params.objectId(ctx.params.id)), (c, body) => {
      if (body.__movement) c.set('Link', `<${uris.movement(body.id.split('/').pop())}>; rel="related"; title="Movement: origin to holding institution"; type="application/ld+json"`);
    }),
    movement: (ctx) => respond(ctx, LINKED_ART_TYPE, () => service().movementRecord(params.objectId(ctx.params.id))),
    objectIds: (ctx) => respond(ctx, 'application/json; charset=utf-8', () => service().objectIds(params.objectIdsParams(ctx.query))),
    placeRecord: (ctx) => respond(ctx, LINKED_ART_TYPE, () => service().placeRecord(params.placeParams(ctx.query))),
    institutionPlace: (ctx) => respond(ctx, LINKED_ART_TYPE, () => service().institutionPlaceRecord(params.collectionParams(ctx.query))),
    place: (ctx) => respond(ctx, GEOJSON_TYPE, () => service().placeCollection(params.placeParams(ctx.query))),
    collection: (ctx) => respond(ctx, GEOJSON_TYPE, () => service().collectionCollection(params.collectionParams(ctx.query))),
  };
};
