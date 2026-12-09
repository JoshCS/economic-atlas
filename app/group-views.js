(() => {
  'use strict';
  const specs = {};
  const spec = story => specs[story] || null;
  const api = {
    register(story, s) { specs[story] = s; },
    spec,
    has: story => !!specs[story],

    current(page, place) {
      const s = spec(page?.story), key = page?.groupView;


      return s && key && key !== s.opening && s.valid(place, key, page) ? key : null;
    },
    layer: (story, key) => spec(story)?.layer(key) || null,

    adjustLayers(items, selection) {
      const s = spec(selection?.story);
      if (s && selection.view === 'story' && selection.groupView && selection.groupView !== s.opening) s.adjust(items, selection);
      return items;
    },
    panel: (story, place, page, tools) => spec(story)?.panel(place, page, tools) || null,

    slug: (story, key) => spec(story)?.slug?.(key) || key,
    fromSlug: (story, text) => spec(story)?.fromSlug?.(text) || null,


    decorate(strip, selection, story) {
      const s = spec(story);


      strip?.classList.toggle('gv-even-rows', !!s?.evenRows);
      if (!s || !strip) return;
      const shown = selection.view === 'story' && selection.story === story ? selection.groupView || s.opening : null;
      for (const box of strip.querySelectorAll('[data-group]')) {
        const key = box.dataset.group, on = key === shown;
        box.classList.toggle('group-shown', on);

        box.classList.toggle('gv-even', !!s.evenLines);
        box.setAttribute('aria-pressed', String(on));








        const W = {show:'Show this group on the map', shown:'Showing on the map', ...((typeof s.words === 'function' ? s.words(selection) : s.words) || {})};
        const bw = s.boxWords?.(key);
        if (bw?.open) W.show = bw.open;
        if (bw?.shown) W.shown = bw.shown;
        const sw = s.shownWords?.(key);
        if (sw?.show) W.show = sw.show;
        if (sw?.shown) W.shown = sw.shown;
        const back = W.shown + '. ' + (s.backLabel || 'Select to return to the opening view'), words = [' · Open the data table', ' · ' + W.show, ' · Show this group on the map', ' · ' + back, ' · ' + W.shown, ' · Showing on the map'];
        let label = box.getAttribute('aria-label') || '';
        for (const w of words) if (label.endsWith(w)) { label = label.slice(0, -w.length); break; }
        box.setAttribute('aria-label', label + ' · ' + (on ? (key === s.opening ? W.shown : back) : W.show));
        box.querySelector('.group-shown-line')?.remove();
        if (on && key !== s.opening) {
          const line = document.createElement('span');
          line.className = 'group-shown-line';
          line.textContent = W.shown;
          (box.querySelector('.reading-own') || box).append(line);
        }
      }
    }
  };
  window.ATLAS_GROUP_VIEWS = api;
})();
