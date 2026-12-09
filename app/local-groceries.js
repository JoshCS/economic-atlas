(() => {
  'use strict';
  const measured = Number.isFinite;

  function forPlace(place) {
    const data = window.ATLAS_AREA_GROCERIES;
    if (!data || !place || place.id === 'US') return null;
    const area = data.areas[data.countyMetro[place.id] || data.stateDivision[place.id.slice(0, 2)]];
    if (!area) return null;


    const cities = String(area.name).split(/\s*[–—]\s*/);
    const listed = cities.length < 2 ? area.name : cities.slice(0, -1).join(', ') + ' and ' + cities.at(-1);
    const name = listed + (area.level === 'metro' ? ' metro area' : ' Census division');
    return {...area, name};
  }

  function basket(area, start, end) {
    if (!area) return null;
    const months = new Map(area.observations);
    const first = months.get(start), last = months.get(end);
    if (!measured(first) || first <= 0 || !measured(last)) return null;
    const points = area.observations.filter(([month]) => month >= start && month <= end)
      .map(([month, index]) => [month, measured(index) ? 100 * index / first : null]);
    return {start, end, cost: 100 * last / first, points};
  }

  window.ATLAS_LOCAL_GROCERIES = {forPlace, basket};
})();
