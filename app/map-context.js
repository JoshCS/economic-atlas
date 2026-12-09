(() => {
  'use strict';
  const pending = new Map();
  const retryAfter = new Map();
  const directory = 'assets/map-context/';
  const radians = Math.PI / 180;
  const wrap = lon => ((lon + 540) % 360) - 180;

  function load(file, ready) {
    if (Date.now() < (retryAfter.get(file) || 0)) return;
    if (!pending.has(file)) {
      const callbacks = new Set();
      pending.set(file, callbacks);
      const script = document.createElement('script');
      script.src = directory + file + '.js';
      script.onload = () => {
        pending.delete(file);
        retryAfter.delete(file);
        script.remove();
        for (const callback of callbacks) callback();
      };
      script.onerror = () => {
        pending.delete(file);
        retryAfter.set(file, Date.now() + 60000);
        script.remove();
      };
      document.head.append(script);
    }
    pending.get(file).add(ready);
  }

  function overlaps([west, south, east, north], view) {
    if (north < view.south || south > view.north) return false;
    const span = east >= west ? east - west : east + 360 - west;
    return Math.abs(wrap(west + span / 2 - view.lon)) <= view.halfLon + span / 2;
  }

  function createAtlasMapContext(ready) {
    const bounds = new WeakMap();
    const recentlyUsed = new Set();
    let batchKey = '', batch;
    function update() {
      batchKey = '';
      ready();
    }
    function prepare(projection, camera, visible) {
      const {lon, lat, radius, width, height, motion} = camera;
      if (!visible.urban && !visible.routes && !visible.rivers) return null;
      const entries = window.ATLAS_MAP_CONTEXT_INDEX;
      if (!entries) {
        if (!motion) load('index', update);
        return null;
      }
      const [cx, cy] = projection.translate();

      const corner = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
      const angle = Math.asin(Math.min(1, (corner + 6) / radius));
      const pole = Math.abs(lat) * radians + angle >= Math.PI / 2;
      const halfLon = pole ? 180 : Math.asin(Math.min(1, Math.sin(angle) / Math.cos(lat * radians))) / radians;
      const view = {lon, halfLon, south:lat - angle / radians, north:lat + angle / radians};
      const packs = window.ATLAS_MAP_CONTEXT || {};
      const wanted = entries.filter(entry => overlaps(entry.bounds, view));
      const active = new Set(wanted.map(entry => entry.key));
      const loaded = [];
      for (const {key} of wanted) {
        if (packs[key]) {
          recentlyUsed.delete(key);
          recentlyUsed.add(key);
          loaded.push(key);
        } else if (!motion) load(key, update);
      }
      for (const key of recentlyUsed) {
        if (recentlyUsed.size <= 24) break;
        if (!active.has(key)) { recentlyUsed.delete(key); delete packs[key]; }
      }
      if (!loaded.length) return null;
      const key = [lon, lat, radius, cx, cy, width, height, visible.urban, visible.routes, visible.rivers, ...loaded].join('|');
      if (key === batchKey) return batch;
      const paths = {urban:new Path2D(), roads:new Path2D(), rivers:new Path2D(), cities:[]};
      const artists = {};
      const point = [lon, lat];
      const seen = new Set();
      for (const key of loaded) {
        const pack = packs[key];
        for (const [group, enabled] of [['urban', visible.urban], ['roads', visible.routes], ['rivers', visible.rivers]]) {
          if (!enabled || !pack[group]?.length) continue;
          const paint = artists[group] ||= window.d3.geoPath(projection, paths[group]);
          for (const geom of pack[group]) {
            if (!bounds.has(geom)) {
              const [[west,south],[east,north]] = window.d3.geoBounds(geom);
              bounds.set(geom, [west,south,east,north]);
            }
            if (overlaps(bounds.get(geom), view)) paint(geom);
          }
        }
        if (!visible.routes) continue;
        for (const [name, lng, phi, rank] of pack.cities) {
          if (Math.abs(wrap(lng - lon)) > halfLon || phi < view.south || phi > view.north) continue;
          const xy = projection([lng, phi]);
          if (xy[0] < 5 || xy[0] > width - 5 || xy[1] < 6 || xy[1] > height - 6) continue;
          const id = name + '|' + lng + '|' + phi;
          if (seen.has(id)) continue;
          seen.add(id);
          const coords = [lng, phi];
          paths.cities.push({name, coords, rank, distance:window.d3.geoDistance(coords, point)});
        }
      }
      paths.cities.sort((a,b) => b.rank - a.rank || a.distance - b.distance);
      batchKey = key;
      batch = paths;
      return batch;
    }
    return {prepare};
  }
  window.createAtlasMapContext = createAtlasMapContext;
})();
