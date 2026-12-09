(() => {
  'use strict';
  const GV = window.ATLAS_GROUP_VIEWS, finite = Number.isFinite;
  const M = () => window.ATLAS_MEASURES, R = () => window.ATLAS_RENT_RECEIPTS, I = () => window.ATLAS_INVESTIGATIONS, P = () => window.ATLAS_PANEL;



  const KEYS = {'': 'all', under50: 'under-50000', 3: '50000-to-74999', 4: '75000-or-more', atLeast50: '50000-or-more', severe: '50-or-more'};
  const BANDS = Object.fromEntries(Object.entries(KEYS).map(([b, k]) => [k, b]));


  const NEAREST = {'under-50000': [1], '50000-to-74999': [2], '75000-or-more': [3], '50000-or-more': [2, 3]};
  const NEAREST_NOTE = {'50000-or-more': 'The change is shown for its two parts: $50,000 to $74,999 and $75,000 or more.'};
  const SAMPLE_GROUPS = ['Under $50,000', '$50,000 to $74,999', '$75,000 or more'];
  const LABELS = {'under-50000': 'Renters earning under $50,000', '50000-to-74999': 'Renters earning $50,000 to $74,999', '75000-or-more': 'Renters earning $75,000 or more', '50000-or-more': 'Renters earning $50,000 or more'};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const lowerFirst = t => t[0].toLowerCase() + t.slice(1);
  const capital = t => t[0].toUpperCase() + t.slice(1);
  const account = p => window.ATLAS_PLACE_TOPIC_READINGS.rentAccount(p);

  function host(p) {
    const acc = account(p);
    return acc.noFigure && acc.instead ? {place: acc.instead.place, acc: acc.instead.account, outer: acc} : {place: p, acc, outer: null};
  }

  const cardFor = (acc, key) => [...(acc?.cards || []), ...(acc?.groupCards || [])].find(c => c.rentBand === BANDS[key]);

  const groupWords = card => lowerFirst(card.groupLabel || card.label);

  function groupValue(key) {


    const band = BANDS[key];
    return id => { const g = R().get({id, kind: id === 'US' ? 'nation' : id.length === 2 ? 'state' : 'county'}, band); return g?.displayable ? R().share(g.estimate) : null; };
  }
  const mapTitle = (label) => label + ' who pay 30% or more';

  GV.register('housing', {
    opening: 'all',
    backLabel: 'Select to show all renters',
    keyFor: card => card && Object.hasOwn(KEYS, String(card.rentBand ?? '')) ? KEYS[String(card.rentBand ?? '')] : null,
    valid: (p, key) => key === 'all' || !!cardFor(host(p).acc, key),
    layer: key => key === 'all' || key === '50-or-more' ? 'rent' : 'local-rent-bands',

    shownWords: key => key === '50-or-more' ? {shown: 'Showing in the panel', show: 'Show this figure'} : null,
    slug: key => key,
    fromSlug: text => Object.values(KEYS).includes(text) && text !== 'all' ? text : null,



    adjust(items, s) {
      const key = s.groupView, m = items.find(x => x.id === 'local-rent-bands');
      if (!m || !BANDS[key] || key === '50-or-more') return;
      const label = LABELS[key];
      const value = groupValue(key), places = Object.keys(R().series.places);


      const level = !s.place || s.place === 'US' ? 'state' : 'county', st = level === 'county' ? String(s.place).slice(0, 2) : null;
      const cuts = level === 'state' ? I().quartileCuts(places.filter(id => id.length === 2 && id !== 'US').map(value)) :
        I().quartileCuts(places.filter(id => id.length === 5 && id.startsWith(st)).map(value)) || I().quartileCuts(places.filter(id => id.length === 5).map(value));
      Object.assign(m, {title: mapTitle(label), caption: mapTitle(label), value, story: 'housing', mapTable: 'local-rent-bands',
        selection: {...s, band: BANDS[key]}, rangeFollows: 'income group', groupKey: key,

        legendFormat: n => String(Number(n.toPrecision(2))) + '%',
        ...(cuts ? {cuts} : {}),

        groupFooter: lvl => (lvl === 'county' ? 'Counties' : 'States') + ' shaded by the share of renter households earning ' + label.replace(/^Renters earning /, '') + ' paying 30% or more. ' +
          M().recordFor('place.share30').source.reader + ', ' + M().periodPhrase('place.share30', {}, 'words') + '.'});
    },
    panel
  });


  function bandsChart(place, key, tools) {
    const L = I().local, row = L.places[place.id]?.rent?.[1];
    if (!row || row.length !== 5) return '';

    const labels = L.bands.map(b => M().plainText(b));


    const values = row.map((r, i) => [labels[i], r && finite(r.pct) && finite(r.moe) && r.moe <= 10 && r.den > 0 ? R().share(r) : null]);
    const chosen = {'under-50000': [0, 1, 2], '50000-to-74999': [3], '75000-or-more': [4], '50000-or-more': [3, 4]}[key].map(i => labels[i]);
    const year = M().recordFor('local-rent-bands.share30').period({}).end;

    const fig = tools.chart({kind: 'bars', values, format: 'in100', outOf100: true, chosen, gapText: 'Too uncertain'}, {title: ''});
    return '<div class="group-bands"><p class="figure-title gv-title">Share paying 30% or more, by income</p>' +
      '<p class="context gv-dollars">Incomes are in ' + esc(year) + ' dollars, as the ' + esc(M().periodPhrase('place.share30', {}, 'words')) + ' survey gives them. These groups are for those years only.</p>' + fig + '</div>';
  }


  function changeRows(place, key) {
    const C = window.ATLAS_RENT_CHANGE, st = C?.story(place);
    const head = '<h2 class="label-head gv-change-head">Compared with ' + esc(M().periodPhrase('renter-groups.share30', {surveyPeriod: 0}, 'words')) + '</h2>';
    const src = st?.family === 'own' ? st.rows : st?.table ? st.table.rows : null;
    if (!src) return {html: head + '<p class="context gv-change-none">The survey’s household sample cannot compare this group here.</p>', texts: ['The survey’s household sample cannot compare this group here.']};
    const rows = NEAREST[key].map(k => src.find(r => r.k === k)).filter(Boolean);
    const scope = st.family === 'own' ? '' : st.table.head, note = NEAREST_NOTE[key] || '';
    const edge = n => n <= 0 ? 'almost none' : n >= 100 ? 'nearly all' : String(n);
    const line = r => r.few || r.E === undefined ? r.text : edge(r.E) + ' then ' + edge(r.L) + ', ' + r.size;
    const html = head + (scope ? '<p class="context gv-change-scope">' + esc(scope) + '</p>' : '') + (note ? '<p class="context gv-change-note">' + esc(note) + '</p>' : '') +
      '<div class="cf-table gv-change-rows" role="table"><div class="cf-head" role="row"><span class="cf-name" role="columnheader"><span class="sr-only">Group</span></span><span class="cf-then" role="columnheader">' + esc(st.heads[0]) + '</span><span class="cf-arrow" aria-hidden="true"></span><span class="cf-now" role="columnheader">' + esc(st.heads[1]) + '</span><span class="cf-size" role="columnheader"><span class="sr-only">Change</span></span></div>' +
      rows.map(r => '<div class="cf-row' + (r.E === undefined ? ' cf-one' : '') + (r.outcome === 'no clear change' || r.few ? ' cf-none' : '') + '" role="row" data-k="' + r.k + '"><span class="cf-name" role="rowheader">' + esc(r.label) + '</span>' +
        (r.E === undefined ? '<span class="cf-span" role="cell">' + esc(r.text) + '</span>' : '<span class="cf-then" role="cell">' + edge(r.E) + '</span><span class="cf-arrow" aria-hidden="true">→</span><span class="sr-only"> then </span><span class="cf-now" role="cell">' + edge(r.L) + '</span><span class="cf-size" role="cell">' + esc(r.size) + '</span>') + '</div>').join('') + '</div>' +
      '<p class="context gv-change-dollars">' + esc(st.note + ' ' + st.dollars) + '</p>';
    return {html, texts: [scope, note, ...rows.flatMap(r => [r.label, line(r)]), st.note, st.dollars].filter(Boolean)};
  }


  function mixData(place) {
    const Hd = window.ATLAS_RENTER_GROUPS_HISTORY, C = window.ATLAS_RENT_CHANGE;
    if ((place.id === 'US' || place.id.length === 2) && Hd?.places?.[place.id]) {
      const h = Hd.places[place.id];
      return {name: h.name, own: true, periods: Hd.periods.map(x => x.replace('-', ' to ')), rows: h.p.map(per => per.slice(1).map(g => g[1]))};
    }
    const a = C?.areaFor(place), d = window.ATLAS_RENTER_GROUPS;
    if (!a || !d) return null;
    const ap = C.areaPlace(place);
    return {name: ap.name, own: a.id === place.id, periods: d.periods.map(x => x.replace('-', ' to ')), rows: a.p.map(per => per.groups.slice(1).map(g => g[1]))};
  }
  function mixHtml(place) {
    const x = mixData(place);
    if (!x) return {html: '', texts: []};
    const share = r => { const t = r.reduce((s, v) => s + v, 0); return r.map(v => 100 * v / t); };


    const lines = x.rows.map(share);
    const wholes = r => { let run = 0, prev = 0; return r.map(v => { run += v; const n = Math.floor(run + .5) - prev; prev += n; return n; }); };
    const pct = (v, i, j) => wholes(lines[i])[j] + ' in 100';
    const st = window.ATLAS_RENT_CHANGE?.story(place);
    const held = null;
    const head = 'How the mix of renters changed';
    const sub = 'Out of every 100 renter households, how many were in each income group' + (x.own ? '' : ', for ' + x.name + ' together') + '. Incomes are adjusted for rising prices.';
    const bar = (r, i) => '<div class="mix-row" role="listitem"><span class="mix-period">' + esc(x.periods[i]) + '</span><span class="mix-bar" aria-hidden="true">' +
      r.map((v, j) => '<i class="mix-part mix-' + j + '" data-value="' + v.toFixed(3) + '" style="width:' + v.toFixed(3) + '%"></i>').join('') + '</span></div>';
    const table = '<table class="mix-table"><caption class="sr-only">' + esc(sub) + '</caption><thead><tr><th scope="col">Period</th>' + SAMPLE_GROUPS.map(g => '<th scope="col">' + esc(g) + '</th>').join('') + '</tr></thead><tbody>' +
      lines.map((r, i) => '<tr><th scope="row">' + esc(x.periods[i]) + '</th>' + r.map((v, j) => '<td>' + pct(v, i, j) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    const key = '<ul class="mix-key">' + SAMPLE_GROUPS.map((g, j) => '<li><span class="mix-swatch mix-' + j + '" aria-hidden="true"></span>' + esc(g) + '</li>').join('') + '</ul>';
    const html = '<section class="group-mix" id="group-mix"><h2 class="label-head gv-mix-head">' + esc(head) + '</h2><p class="context gv-mix-sub">' + esc(sub) + '</p>' +
      '<div class="mix-rows" role="list" aria-label="' + esc(head) + '">' + lines.map(bar).join('') + '</div>' + key + table +
      (held ? '<p class="gv-mix-held">' + esc(held) + '</p>' : '') + '<p class="context gv-mix-source">From the survey’s household sample.</p></section>';
    return {html, texts: [head, sub, ...(held ? [held] : [])], data: {periods: x.periods, shares: lines}};
  }
  function panel(p, page, tools) {
    const key = page.groupView, h = host(p), card = cardFor(h.acc, key);
    if (!card || key === 'all') return null;
    if (key === '50-or-more') return severePanel(p, h, card, tools);
    const where = h.place, words = groupWords(card);
    const est = R().get(where, BANDS[key])?.estimate || null;
    const share = BANDS[key] === 'atLeast50' ? (() => { const g = R().get(where, 'atLeast50'); return g?.displayable ? {value: R().share(g.estimate), moe: g.estimate.moe} : null; })() :
      est ? {value: R().share(est), moe: est.moe} : null;

    const value = lowerFirst(card.value).replace(/^almost none$/, 'almost no');
    const tail = value + ' renter households earning ' + words.replace(/^renters earning /, '') + ' paid 30% or more of their income on rent and utilities.';
    const placed = where.kind === 'nation' ? '' : capital(M().pinPhrase(where, 'title')) + ', ' + tail;
    const answer = placed && placed.split(/\s+/).length <= 25 ? placed : capital(tail);
    const margin = share ? P().marginWords({value: share.value, moe: share.moe}) : '';
    const bands = bandsChart(where, key, tools), change = changeRows(where, key), mix = mixHtml(where);
    const instead = h.outer ? '<p class="answer gv-reason">' + esc(h.outer.answer.join(' ')) + '</p><h2 class="account-place">' + esc(h.outer.instead.heading) + '</h2>' : '';
    const links = '<p class="gv-links">' + (mix.html ? '<button type="button" class="link-btn" data-open-tab="breakdown">How the mix of renters changed</button>' : '') +
      '<button type="button" class="link-btn" data-desk="local-rent-bands" data-rent-band="' + esc(BANDS[key]) + '" data-measure="local-rent-bands.share30"' + (h.outer ? ' data-place="' + esc(where.id) + '"' : '') + '>See the rows behind this number</button></p>';
    const answerHtml = instead + '<p class="answer gv-answer">' + esc(answer) + (margin ? ' <small class="margin">' + esc(margin) + '</small>' : '') + '</p>' +
      (h.acc.source ? '<p class="account-excluded account-source"><button type="button" class="link-btn" data-open-tab="sources">' + esc(h.acc.source) + '</button></p>' : '') +
      bands + change.html + links;
    const label = (card.groupLabel || card.label).replace(/^Renters /, 'renters ');
    return {key, heading: 'How many ' + label + ' pay 30% or more of their income on rent {where?}?', people: 'Renter households ' + words.replace(/^renters /, ''),
      answerHtml, breakdownHtml: mix.html, mapTitle: mapTitle(card.groupLabel || card.label),
      texts: [...(h.outer ? [...h.outer.answer, h.outer.instead.heading] : []), answer, margin, h.acc.source || '', 'Share paying 30% or more, by income', ...change.texts].filter(Boolean),
      model: {answer, margin, share, place: where, card: {label: card.groupLabel || card.label, value: card.value}, mix: mix.data || null}};
  }


  function severePanel(p, h, card, tools) {
    const where = h.place, f = h.acc.figure;
    const tail = lowerFirst(card.value) + ' renter households pay 50% or more of their income on rent and utilities.';
    const placed = where.kind === 'nation' ? '' : capital(M().pinPhrase(where, 'title')) + ', ' + tail;
    const answer = placed && placed.split(/\s+/).length <= 25 ? placed : capital(tail);
    const count = card.lines?.[0] ? capital(card.lines[0]) + '.' : '';
    const mapLine = 'The map still shows renters paying 30% or more.';
    const instead = h.outer ? '<p class="answer gv-reason">' + esc(h.outer.answer.join(' ')) + '</p><h2 class="account-place">' + esc(h.outer.instead.heading) + '</h2>' : '';
    const answerHtml = instead + '<p class="answer gv-answer">' + esc(answer) + '</p>' + (count ? '<p class="context gv-count">' + esc(count) + '</p>' : '') +
      (f ? tools.chart(f, {title: f.title, note: ''}) : '') + '<p class="context gv-map-line">' + esc(mapLine) + '</p>' +
      '<p class="gv-links"><button type="button" class="link-btn" data-desk="rent-history"' + (h.outer ? ' data-place="' + esc(where.id) + '"' : '') + '>See the rows behind this number</button></p>';
    return {key: '50-or-more', heading: 'How many renters pay 50% or more of their income on rent {where?}?', people: 'Renter households',
      answerHtml, breakdownHtml: '', texts: [...(h.outer ? [...h.outer.answer, h.outer.instead.heading] : []), answer, count, ...(f ? [f.title, ...f.labels] : []), mapLine].filter(Boolean),
      model: {answer, place: where, card: {label: card.label, value: card.value}}};
  }
  window.ATLAS_RENT_GROUP_VIEW = {KEYS, BANDS, NEAREST, groupValue, mixData, panel};
})();
