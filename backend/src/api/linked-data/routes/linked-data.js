'use strict';

/** Public read-only linked-data routes (Linked Art, Linked Places GeoJSON). */

const route = (path, handler) => ({
  method: 'GET',
  path,
  handler,
  config: { auth: false, policies: [], middlewares: [] },
});

module.exports = {
  routes: [
    route('/linked-data/objects/:id', 'linked-data.object'),
    route('/linked-data/object-ids', 'linked-data.objectIds'),
    route('/linked-data/places', 'linked-data.place'),
    route('/linked-data/collections', 'linked-data.collection'),
  ],
};
