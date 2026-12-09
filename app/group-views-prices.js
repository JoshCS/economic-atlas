(() => {
  'use strict';
  const GV = window.ATLAS_GROUP_VIEWS, finite = Number.isFinite;
  const M = () => window.ATLAS_MEASURES, P = () => window.ATLAS_PANEL, S = () => window.ATLAS_SERIES;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const lowerFirst = t => t ? t[0].toLowerCase() + t.slice(1) : t;
  const OPENING = 'first', validKeys = new Map();
  const account = (story, p, page) => P().accountFor(story, p, {...(page || {}), view:'story', story});

  const shownAccount = acc => acc?.noFigure && acc.instead?.account ? acc.instead.account : acc;
  const cardOf = (acc, key) => (shownAccount(acc)?.cards || acc?.cards || []).find(c => c.groupKey === key) || null;
  const month = k => M().periodPhrase('cpi-all.series', {view:'desk', desk:'cpi-all', start:k, end:k});
  const series = id => S()?.series?.find(s => s.id === id) || S()?.checkoutSeries?.find(s => s.id === id) || null;
  const plus12 = k => (Number(k.slice(0, 4)) + 1) + k.slice(4), minus12 = k => (Number(k.slice(0, 4)) - 1) + k.slice(4);
  const signed1 = v => (v > 0 ? '+' : '') + v.toFixed(1) + '%';

  const sizeSentence = lv => 'That is ' + lowerFirst(lv.size).replace(/\.$/, '') + '.';


  const figureHtml = (tools, spec, title, note) => '<div class="gv-figure">' + tools.chart(spec, {title}) + (note ? '<p class="context gv-figure-note">' + esc(note) + '</p>' : '') + '</div>';


  const rowsLink = r => r ? '<p class="gv-links"><button type="button" class="link-btn" data-card-desk="' + esc(r.desk) + '"' + (r.measure ? ' data-measure="' + esc(r.measure) + '"' : '') +
    (r.selection ? ' data-selection="' + esc(JSON.stringify(r.selection)) + '"' : '') + (r.selection?.start && r.selection?.end ? ' data-start="' + esc(r.selection.start) + '" data-end="' + esc(r.selection.end) + '"' : '') +
    (r.place ? ' data-place="' + esc(r.place) + '"' : '') + '>See the rows behind this number</button></p>' : '';



  function register(story, views) {
    GV.register(story, {
      opening: OPENING,
      backLabel: 'Select to return to the first view',

      shownWords: key => views[key]?.map ? {shown:'Showing on the map', show:'Show this figure on the map'} : {shown:'Showing in the panel', show:'Show this figure'},
      keyFor: card => card && card.groupKey && views[card.groupKey] ? card.groupKey : null,




      valid: (p, key) => { if (key === OPENING) return true; if (!views[key]) return false; if (views[key].validAt) return views[key].validAt(p); const k = story + '|' + p.id;
        if (!validKeys.has(k)) { const keys = new Set((shownAccount(account(story, p, {}))?.cards || []).map(c => c.groupKey).filter(Boolean));

          if (!keys.size) return false;
          validKeys.set(k, keys); }
        return validKeys.get(k).has(key); },
      layer: key => views[key]?.layer?.() || null,
      adjust: (items, s) => views[s.groupView]?.adjust?.(items, s),
      slug: key => key,
      fromSlug: text => views[text] ? text : null,
      panel(p, page, tools) {
        const key = page.groupView, v = views[key], acc = account(story, p, page), card = cardOf(acc, key);
        if (!v || !card) return null;
        const out = v.build({place:p, page, tools, acc:shownAccount(acc), outer:acc, card});
        if (!out) return null;
        const blocks = (out.blocks || []).filter(b => b && b.html);
        const answerHtml = '<p class="answer gv-answer">' + esc(out.answer.join(' ')) + '</p>' + blocks.map(b => b.html).join('') +
          (out.mapNote ? '<p class="context gv-map-note">' + esc(out.mapNote) + '</p>' : '') + rowsLink(out.rows);
        return {key, heading:out.heading, people:out.people, answerHtml, breakdownHtml:'',
          texts:[out.heading, ...out.answer, ...blocks.flatMap(b => b.texts || []), out.mapNote || '', out.rows ? 'See the rows behind this number' : ''].filter(Boolean),
          model:{answer:out.answer, card:{label:card.label, value:card.value, levels:card.levels || null}, numbers:out.numbers || {}}};
      }
    });
  }





  function allPricesView(ctx, {start, end, areaInfo, areaSeries, label}) {
    const {tools, card} = ctx, lv = card.levels;
    const s = areaSeries || series('cpi-all'), m = new Map(s.observations), v = k => m.get(k);
    const where = areaInfo ? 'in the ' + areaInfo.name : 'in the United States';
    const has = k => finite(v(k));
    const spans = s.observations.map(r => r[0]).filter(k => k >= start && plus12(k) <= end && has(k) && has(plus12(k)));
    const rise = k => 100 * (v(plus12(k)) / v(k) - 1);
    const top = spans.length ? spans.reduce((x, k) => rise(k) > rise(x) ? k : x) : null;
    const answer = [(areaInfo ? 'In the ' + areaInfo.name + ', ' + lowerFirst(label) : label) + ' that cost $100 in ' + lv.from.when + ' cost about ' + lv.to.text + ' in ' + lv.to.when + '.', sizeSentence(lv),
      ...(top ? ['The biggest rise over any 12 months was ' + rise(top).toFixed(1) + '%, from ' + month(top) + ' to ' + month(plus12(top)) + '.'] : [])];

    const ends = s.observations.map(r => r[0]).filter(k => k >= plus12(start) && k <= end && has(k) && has(minus12(k)));
    const line = ends.map(k => [k, 100 * (v(k) / v(minus12(k)) - 1)]);
    const blocks = [];
    if (line.length > 1) {
      const peak = top ? [plus12(top), rise(top)] : null, last = line.at(-1);
      const labels = [...(peak && peak[0] !== last[0] ? [[peak[0], peak[1], month(peak[0]) + ' · ' + signed1(peak[1]), 'peak']] : []), [last[0], last[1], month(last[0]) + ' · ' + signed1(last[1]), 'latest']];
      const title = 'Rise over the 12 months before each month';
      blocks.push({html:figureHtml(tools, {kind:'line', series:line, pct:true, labels}, title, 'Each point compares a month with the same month a year before.'),
        texts:[title, ...labels.map(l => l[2]), 'Each point compares a month with the same month a year before.']});
    }
    return {answer, blocks, top:top ? {from:top, to:plus12(top), rise:rise(top)} : null, where};
  }




  const areaName = s => { const c = String(s.name).split(/\s*[–—]\s*/); return (c.length < 2 ? s.name : c.slice(0, -1).join(', ') + ' and ' + c.at(-1)) + (s.level === 'metro' ? ' metro area' : s.level === 'division' ? ' Census division' : ''); };
  const before = k => { const t = Number(k.slice(0, 4)) * 12 + Number(k.slice(5)) - 2; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  function areaBars(tools, start, end, chosenCode, mark, kind = 'all') {
    const d = kind === 'food' ? window.ATLAS_AREA_GROCERIES : window.ATLAS_CPI_ALL_ITEMS_AREAS;
    if (!d) return null;
    const list = kind === 'food' ? [['0000', {name:'U.S. city average', level:'us', observations:series('cpi-groceries')?.observations || []}], ...Object.entries(d.areas)] : Object.entries(d.series);
    const rows = list.map(([code, s]) => {
      const m = new Map(s.observations), at = k => finite(m.get(k)) ? k : finite(m.get(before(k))) ? before(k) : null;
      const a = at(start), b = at(end);
      return a && b && a < b ? {code, label:code === '0000' ? 'United States' : areaName(s), value:100 * (m.get(b) / m.get(a) - 1)} : null;
    }).filter(Boolean);
    const areas = rows.filter(r => r.code !== '0000'), us = rows.find(r => r.code === '0000');
    if (!areas.length || !us) return null;
    const lo = areas.reduce((x, r) => r.value < x.value ? r : x), hi = areas.reduce((x, r) => r.value > x.value ? r : x);
    const pick = [hi, ...(chosenCode && ![hi.code, lo.code].includes(chosenCode) ? [areas.find(r => r.code === chosenCode)] : []), us, lo].filter(Boolean);
    const uniq = pick.filter((r, i) => pick.findIndex(x => x.code === r.code) === i).sort((x, y) => y.value - x.value);
    const values = uniq.map(r => [(r.code === hi.code ? 'Highest: ' : r.code === lo.code ? 'Lowest: ' : '') + r.label, Number(r.value.toFixed(1))]);
    const chosen = uniq.filter(r => r.code === (mark || chosenCode || '0000')).map(r => values[uniq.indexOf(r)][0]);
    const title = (kind === 'food' ? 'Grocery prices' : 'All prices') + ', same months, by price area';
    const note = 'The lowest and highest of the ' + areas.length + ' price areas the map shades.';
    return {html:figureHtml(tools, {kind:'bars', format:'signedpct1', values, chosen}, title, note),
      texts:[title, ...values.map(([l, x]) => l + ' ' + signed1(x)), note], values};
  }

  const areaCodeOf = (d, place) => !d || place.id === 'US' ? null : d.countyMetro?.[place.id] || d.stateDivision?.[String(place.id).slice(0, 2)] || null;


  function twelveMonthLine(tools, s, from, to, what) {
    const m = new Map(s.observations), has = k => finite(m.get(k));
    const line = s.observations.map(r => r[0]).filter(k => k >= from && k <= to && has(k) && has(minus12(k))).map(k => [k, 100 * (m.get(k) / m.get(minus12(k)) - 1)]);
    if (line.length < 2) return null;
    const peak = line.reduce((x, r) => r[1] > x[1] ? r : x), last = line.at(-1);
    const labels = [...(peak[0] !== last[0] ? [[peak[0], peak[1], month(peak[0]) + ' · ' + signed1(peak[1]), 'peak']] : []), [last[0], last[1], month(last[0]) + ' · ' + signed1(last[1]), 'latest']];
    const title = what + ': rise over the 12 months before each month', note = 'Each point compares a month with the same month a year before.';
    return {html:figureHtml(tools, {kind:'line', series:line, pct:true, labels}, title, note), texts:[title, ...labels.map(l => l[2]), note]};
  }

  register('prices', {
    'all-prices': {map:true, build(ctx) {
      const {acc, card, tools} = ctx, sel = card.selection, area = acc.area || null;
      const d = window.ATLAS_CPI_ALL_ITEMS_AREAS, s = area ? d.series[area.code] : null;
      const view = allPricesView(ctx, {start:sel.start, end:sel.end, areaInfo:area, areaSeries:s, label:'Prices'});


      const span = (acc.cards || []).find(c => c.groupKey === 'pay')?.selection || sel;
      const bars = areaBars(tools, span.start, span.end, area?.code || null);
      return {heading:'How much did all prices rise ' + (area ? 'in the ' + area.name : 'in the United States') + '?', people:M().peoplePhrase('cpi-all.basket100', {}, 'reader'),
        answer:view.answer, blocks:[...view.blocks, bars], numbers:{top:view.top, bars:bars?.values},
        mapNote:'The map shades all prices by price area over the same months.',
        rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
    }},
    pay: {map:false, build(ctx) {
      const {card, tools, acc} = ctx, sel = card.selection, pay = series('hourly-pay'), m = new Map(pay.observations);
      const a = m.get(sel.start), b = m.get(sel.end), lv = card.levels;
      const answer = ['Average hourly pay at private businesses went from ' + '$' + a.toFixed(2) + ' an hour in ' + month(sel.start) + ' to $' + b.toFixed(2) + ' in ' + month(sel.end) + '.', sizeSentence(lv),
        'This is pay before taxes, for the United States.'];
      const line = pay.observations.filter(([k, x]) => k >= sel.start && k <= sel.end && finite(x));
      const labels = [[line[0][0], line[0][1], month(line[0][0]) + ' · $' + line[0][1].toFixed(2), 'first'], [line.at(-1)[0], line.at(-1)[1], month(line.at(-1)[0]) + ' · $' + line.at(-1)[1].toFixed(2), 'latest']];
      const title = 'Average hourly pay, dollars an hour';
      const prices = (acc.cards || []).find(c => c.groupKey === 'all-prices');
      const rises = [['Average hourly pay', Number(lv.size.replace(/[^\d.]/g, '')) * (/^Down/.test(lv.size) ? -1 : 1)], ...(prices ? [[prices.label, Number(prices.levels.size.replace(/[^\d.]/g, '')) * (/^Down/.test(prices.levels.size) ? -1 : 1)]] : [])];
      const rTitle = 'Rise over the same months';
      return {heading:'How much did average hourly pay rise?', people:'Workers at private businesses',
        answer, numbers:{from:a, to:b},
        blocks:[{html:figureHtml(tools, {kind:'line', series:line, cents:true, labels}, title, 'Not adjusted for inflation.'), texts:[title, ...labels.map(l => l[2]), 'Not adjusted for inflation.']},
          {html:figureHtml(tools, {kind:'bars', format:'signedpct', values:rises, chosen:['Average hourly pay']}, rTitle), texts:[rTitle, ...rises.map(([l, x]) => l + ' ' + (x > 0 ? '+' : '') + x + '%')]}],
        mapNote:'The map still shows all prices by price area. This pay figure is for the United States only.',
        rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
    }}
  });




  const riseOf = lv => Number(lv.size.replace(/[^\d.]/g, '')) * (/^Down/.test(lv.size) ? -1 : 1);
  register('rent-prices', {
    rent: {map:false, build(ctx) {
      const {card, tools, acc} = ctx, sel = card.selection, lv = card.levels;
      const view = allPricesView(ctx, {start:sel.start, end:sel.end, areaInfo:null, areaSeries:series('cpi-rent'), label:'Rent'});
      const other = (acc.cards || []).find(c => c.groupKey === 'all-prices');
      const rises = [['Rent', riseOf(lv)], ...(other ? [['All prices', riseOf(other.levels)]] : [])];
      const rTitle = 'Rise over the same months, United States';
      return {heading:'How much did rent rise in the United States?', people:M().peoplePhrase('cpi-rent.basket100', {}, 'reader'),
        answer:view.answer.map(t => t.replace(/^Rent that cost/, 'Rent that cost')), numbers:{top:view.top},
        blocks:[...view.blocks, {html:figureHtml(tools, {kind:'bars', format:'signedpct', values:rises, chosen:['Rent']}, rTitle, 'All prices include rent.'), texts:[rTitle, ...rises.map(([l, x]) => l + ' ' + (x > 0 ? '+' : '') + x + '%'), 'All prices include rent.']}],
        mapNote:'The map still shows all prices by price area, not rent. The Atlas has no rent price index by area.',
        rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
    }},
    'all-prices': {map:true, build(ctx) {
      const {card, tools, place} = ctx, sel = card.selection;
      const view = allPricesView(ctx, {start:sel.start, end:sel.end, areaInfo:null, areaSeries:null, label:'Prices'});
      const d = window.ATLAS_CPI_ALL_ITEMS_AREAS, code = place.id === 'US' ? null : d?.countyMetro?.[place.id] || d?.stateDivision?.[String(place.id).slice(0, 2)] || null;
      const bars = areaBars(tools, sel.start, sel.end, code, '0000');
      return {heading:'How much did all prices rise in the United States?', people:M().peoplePhrase('cpi-all.basket100', {}, 'reader'),
        answer:view.answer, blocks:[...view.blocks, bars], numbers:{top:view.top, bars:bars?.values},
        mapNote:'The map shades all prices by price area over the same months.',
        rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
    }}
  });




  const firstMonth = s => s.observations.find(([, v]) => finite(v))?.[0];
  function payView(ctx, heading) {
    const {card, tools, acc} = ctx, sel = card.selection, pay = series('hourly-pay'), m = new Map(pay.observations);
    const a = m.get(sel.start), b = m.get(sel.end), lv = card.levels;
    const answer = ['Average hourly pay at private businesses went from $' + a.toFixed(2) + ' an hour in ' + month(sel.start) + ' to $' + b.toFixed(2) + ' in ' + month(sel.end) + '.', sizeSentence(lv),
      'This is pay before taxes, for the United States.'];
    const line = pay.observations.filter(([k, x]) => k >= sel.start && k <= sel.end && finite(x));
    const labels = [[line[0][0], line[0][1], month(line[0][0]) + ' · $' + line[0][1].toFixed(2), 'first'], [line.at(-1)[0], line.at(-1)[1], month(line.at(-1)[0]) + ' · $' + line.at(-1)[1].toFixed(2), 'latest']];
    const title = 'Average hourly pay, dollars an hour';
    const others = (acc.cards || []).filter(c => c.levels && c.groupKey !== card.groupKey);
    const rises = [[card.label, riseOf(lv)], ...others.map(c => [c.label, riseOf(c.levels)])];
    const fmt = /\.\d%/.test(lv.size) ? 'signedpct1' : 'signedpct';
    const rTitle = 'Rise over the same months';
    return {heading, people:'Workers at private businesses', answer, numbers:{from:a, to:b},
      blocks:[{html:figureHtml(tools, {kind:'line', series:line, cents:true, labels}, title, 'Not adjusted for inflation.'), texts:[title, ...labels.map(l => l[2]), 'Not adjusted for inflation.']},
        {html:figureHtml(tools, {kind:'bars', format:fmt, values:rises, chosen:[card.label]}, rTitle), texts:[rTitle, ...rises.map(([l, x]) => l + ' ' + (x > 0 ? '+' : '') + (fmt === 'signedpct1' ? x.toFixed(1) : x) + '%')]}],
      rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
  }
  function changeAnswer(lv, label, area) {
    return [(area ? 'In the ' + area + ', ' + lowerFirst(label) : label) + ' that cost ' + lv.from.text + ' in ' + lv.from.when + ' cost ' + lv.to.text + ' in ' + lv.to.when + '.', sizeSentence(lv)];
  }
  register('food-year', {


    groceries: {map:true, adjust(items) {
      const m = items.find(x => x.id === 'area-groceries-year');
      if (!m || typeof m.value !== 'function') return;
      const ids = Object.keys(S()?.places || {}).filter(id => id.length === 5);
      const cuts = window.ATLAS_INVESTIGATIONS.quartileCuts([...new Set(ids.map(id => m.value(id)).filter(finite))]);
      if (cuts) m.cuts = cuts;
    }, build(ctx) {
      const {card, tools, acc, place} = ctx, sel = card.selection, area = acc.area?.name || null;
      const d = window.ATLAS_AREA_GROCERIES, code = areaCodeOf(d, place);
      const s = area && code ? {observations:d.areas[code].observations} : series('cpi-groceries');
      const bars = areaBars(tools, sel.start, sel.end, area ? code : null, null, 'food');
      const line = twelveMonthLine(tools, s, plus12(firstMonth(s)), sel.end, 'Groceries');
      return {heading:'How much did grocery prices change ' + (area ? 'in the ' + area : 'in the United States') + '?', people:M().peoplePhrase('cpi-groceries.series', {}, 'reader'),
        answer:changeAnswer(card.levels, 'Groceries', area), blocks:[bars, line], numbers:{bars:bars?.values},
        mapNote:'The map shades grocery prices by price area over the same months.', rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
    }},
    'all-prices': {map:false, build(ctx) {
      const {card, tools, acc} = ctx, sel = card.selection, s = series('cpi-all');
      const others = (acc.cards || []).filter(c => c.levels && c.groupKey !== card.groupKey);
      const rises = [[card.label, riseOf(card.levels)], ...others.map(c => [c.label, riseOf(c.levels)])];
      const rTitle = 'Rise over the same months';
      const line = twelveMonthLine(tools, s, plus12(firstMonth(s)), sel.end, 'All prices');
      return {heading:'How much did all prices change in the United States?', people:M().peoplePhrase('cpi-all.basket100', {}, 'reader'),
        answer:[...changeAnswer(card.levels, 'Prices', null), 'All prices include groceries.'],
        blocks:[{html:figureHtml(tools, {kind:'bars', format:'signedpct1', values:rises, chosen:[card.label]}, rTitle), texts:[rTitle, ...rises.map(([l, x]) => l + ' ' + signed1(x))]}, line],
        mapNote:'The map still shows grocery prices by price area. This figure is for the United States.', rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
    }},
    pay: {map:false, build(ctx) { return {...payView(ctx, 'How much did average hourly pay change?'), mapNote:'The map still shows grocery prices by price area. This pay figure is for the United States only.'}; }}
  });




  function shelfView(ctx, id, what, unit) {
    const {card, tools} = ctx, s = series('retail-' + id), lv = card.levels, sel = card.selection;
    const line = s.observations.filter(([, v]) => finite(v));
    const peak = line.reduce((x, r) => r[1] > x[1] ? r : x), last = line.find(([k]) => k === sel.end) || line.at(-1);
    const c2 = v => '$' + (Math.round(Math.round(v * 1000) / 10) / 100).toFixed(2);
    const labels = [[line[0][0], line[0][1], month(line[0][0]) + ' · ' + c2(line[0][1]), 'first'], ...(peak[0] !== last[0] && peak[0] !== line[0][0] ? [[peak[0], peak[1], month(peak[0]) + ' · ' + c2(peak[1]), 'peak']] : []), [last[0], last[1], month(last[0]) + ' · ' + c2(last[1]), 'latest']];
    const title = what + ', average shelf price ' + unit + ', each month';
    const note = 'Prices in cities across the United States, in each month’s own dollars.';
    return {heading:'What did ' + what.toLowerCase() + ' cost at the shelf?', people:'Shoppers in cities across the United States',
      answer:[what + ' cost ' + lv.to.text + ' ' + unit + ' in ' + month(sel.end) + ', against ' + lv.from.text + ' in ' + month(sel.start) + '.', sizeSentence(lv), 'The highest month since ' + month(line[0][0]) + ' was ' + month(peak[0]) + ', at ' + c2(peak[1]) + '.'],
      blocks:[{html:figureHtml(tools, {kind:'line', series:line, cents:true, labels}, title, note), texts:[title, ...labels.map(l => l[2]), note]}],
      numbers:{peak}, mapNote:'The map still shows grocery prices by price area. This shelf price is for the United States only.',
      rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
  }
  register('oct-prices', {
    eggs: {map:false, build:ctx => shelfView(ctx, 'eggs', 'Eggs', 'a dozen')},
    milk: {map:false, build:ctx => shelfView(ctx, 'milk', 'Milk', 'a gallon')}
  });




  const D = () => window.ATLAS_PUMP_SERIES;
  const gasMonth = k => M().periodPhrase('pump-prices.gallon', {pumpStart:k, pumpEnd:k});
  const c2 = v => '$' + (Math.round(Math.round(v * 1000) / 10) / 100).toFixed(2);
  const gasAt = (row, k) => { const i = D().months.indexOf(k); return i >= 0 && finite(row?.prices?.[i]) ? row.prices[i] : null; };

  const gasRows = () => Object.entries(D().series).map(([code, row]) => ({code, row, label:code === 'US' ? 'United States' :
    code.length === 2 ? row.name : row.name.replace(/ \(PADD [^)]+\)/, '').replace(' Except California', ' excluding California') + ' region'}));
  function ownQuartiles(values, scale) {
    const v = values.filter(finite).sort((a, b) => a - b);
    if (v.length < 4) return null;
    const q = p => { const i = (v.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return Math.round((v[lo] + (v[hi] - v[lo]) * (i - lo)) * scale) / scale; };
    const cuts = [.25, .5, .75].map(q);
    return cuts.every((c, i) => !i || c > cuts[i - 1]) ? cuts : null;
  }
  function gasLayer(items, s, valueAt, title, fmt, footer) {
    const m = items.find(x => x.id === 'pump-prices');
    if (!m) return;
    const states = Object.keys(D().series).filter(k => /^\d\d$/.test(k));
    const vals = states.map(k => valueAt(D().series[k]));


    const cuts = window.ATLAS_INVESTIGATIONS.quartileCuts(vals) || ownQuartiles(vals, fmt === c2 ? 100 : 10);

    Object.assign(m, {title, caption:title, groupViewed:true, value:geo => { const r = D().series[geo]; return r ? valueAt(r) : null; }, format:fmt, legendFormat:fmt,
      areaValue:place => valueAt(window.ATLAS_PUMP_PRICES.priceArea(place).row), ...(cuts ? {cuts} : {}), groupFooter:() => footer});
  }
  function gasBars(tools, place, valueAt, title, fmt, format) {
    const rows = gasRows().map(r => ({...r, value:valueAt(r.row)})).filter(r => finite(r.value));
    const own = window.ATLAS_PUMP_PRICES.priceArea(place).row, ownCode = Object.keys(D().series).find(k => D().series[k] === own);
    const others = rows.filter(r => r.code !== 'US');
    const hi = others.reduce((x, r) => r.value > x.value ? r : x), lo = others.reduce((x, r) => r.value < x.value ? r : x);
    const pick = [hi, rows.find(r => r.code === ownCode), rows.find(r => r.code === 'US'), lo].filter(Boolean);
    const uniq = pick.filter((r, i) => pick.findIndex(x => x.code === r.code) === i).sort((x, y) => y.value - x.value);
    const values = uniq.map(r => [(r.code === hi.code ? 'Highest: ' : r.code === lo.code ? 'Lowest: ' : '') + r.label, Number(r.value.toFixed(format === 'dollars2' ? 2 : 1))]);
    const chosen = uniq.filter(r => r.code === ownCode).map(r => values[uniq.indexOf(r)][0]);
    const note = 'The highest and lowest of the ' + others.length + ' states and regions the federal energy agency publishes.';
    return {html:figureHtml(tools, {kind:'bars', format, values, chosen}, title, note), texts:[title, ...values.map(([l, x]) => l + ' ' + fmt(x)), note], values};
  }
  const gasWhere = place => M().placePhrase('pump-prices.gallon', place, {}, 'in');
  register('gas', {
    change: {map:true,
      layer:() => 'pump-prices',
      adjust(items, s) {
        const acc = account('gas', s.place && s.place !== 'US' ? {id:s.place, kind:s.place.length === 2 ? 'state' : 'county'} : {id:'US', kind:'nation'}, s), card = cardOf(acc, 'change');
        if (!card) return;
        const {pumpStart:a, pumpEnd:b} = card.selection, at = row => { const x = gasAt(row, a), y = gasAt(row, b); return finite(x) && finite(y) && x > 0 ? 100 * (y / x - 1) : null; };
        gasLayer(items, s, at, 'Change in the price of regular gas, ' + gasMonth(a) + ' to ' + gasMonth(b), signed1,
          'States shaded by the change in the price of regular gas, ' + gasMonth(a) + ' to ' + gasMonth(b) + '. Energy Information Administration.');
      },
      build(ctx) {
        const {card, tools, place} = ctx, lv = card.levels, {pumpStart:a, pumpEnd:b} = card.selection;
        const at = row => { const x = gasAt(row, a), y = gasAt(row, b); return finite(x) && finite(y) && x > 0 ? 100 * (y / x - 1) : null; };
        const bars = gasBars(tools, place, at, 'Change in the price, ' + gasMonth(a) + ' to ' + gasMonth(b), signed1, 'signedpct1');
        return {heading:'How much did the price of gas change ' + gasWhere(place) + '?', people:'Gas stations, prices with taxes',
          answer:['Regular gas cost ' + lv.to.text + ' a gallon ' + gasWhere(place) + ' in ' + gasMonth(b) + ', against ' + lv.from.text + ' in ' + gasMonth(a) + '.', sizeSentence(lv)],
          blocks:[bars], numbers:{bars:bars.values}, mapNote:'The map shades each state with its own price by the same change. Grey states have only a regional price.',
          rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
      }},
    low: {map:true,
      layer:() => 'pump-prices',
      adjust(items, s) {
        const acc = account('gas', s.place && s.place !== 'US' ? {id:s.place, kind:s.place.length === 2 ? 'state' : 'county'} : {id:'US', kind:'nation'}, s), card = cardOf(acc, 'low');
        if (!card) return;
        const k = card.selection.pumpStart, at = row => gasAt(row, k);
        gasLayer(items, s, at, 'Price of regular gas, ' + gasMonth(k), c2, 'States shaded by the price of regular gas in ' + gasMonth(k) + '. Energy Information Administration.');
      },
      build(ctx) {

        const {card, tools, place} = ctx, lv = card.levels, a = card.selection.pumpStart, b = card.endMonth, at = row => gasAt(row, a);
        const bars = gasBars(tools, place, at, 'Price per gallon, ' + gasMonth(a), c2, 'dollars2');
        return {heading:'How low did the price of gas go ' + gasWhere(place) + '?', people:'Gas stations, prices with taxes',
          answer:['The lowest month ' + gasWhere(place) + ' was ' + gasMonth(a) + ', at ' + lv.from.text + ' a gallon.', 'By ' + gasMonth(b) + ' it was ' + lv.to.text + '.', sizeSentence(lv)],
          blocks:[bars], numbers:{bars:bars.values}, mapNote:'The map shades each state with its own price in ' + gasMonth(a) + '. Grey states have only a regional price.',
          rows:{desk:card.desk, measure:card.measure, selection:{pumpStart:a, pumpEnd:a}}};
      }}
  });





  const A = () => window.ATLAS_MEAL_AFFORDABILITY;
  const usd = n => '$' + Math.round(n).toLocaleString('en-US');
  const stateIds = () => Object.keys(S()?.places || {}).filter(id => id.length === 2 && id !== '72' && id !== 'US' && A().forId(id).week > 0);
  function weekView(ctx, key) {
    const {card, tools, place} = ctx, year = String(A().year);
    const q = key === 'state' ? {id:place.id.slice(0, 2), kind:'state'} : key === 'us' ? {id:'US', kind:'nation'} : key === 'place' ? place :
      (() => { const ids = stateIds(), pick = ids.reduce((x, id) => (key === 'low' ? A().forId(id).week < A().forId(x).week : A().forId(id).week > A().forId(x).week) ? id : x); return {id:pick, kind:'state'}; })();

    const name = q.id === 'US' ? 'the United States' : q.kind === 'county' ? M().pinPhrase(q, 'name') : M().pinPhrase(q, 'title').replace(/^in /, ''), f = A().forId(q.id), c = '$' + (Math.round(f.meal * 100) / 100).toFixed(2);
    const ids = stateIds(), lo = ids.reduce((x, id) => A().forId(id).week < A().forId(x).week ? id : x), hi = ids.reduce((x, id) => A().forId(id).week > A().forId(x).week ? id : x);
    const nm = id => id === 'US' ? 'United States' : String(M().pinPhrase({id, kind:id.length === 2 ? 'state' : 'county'}, 'name')).split(', ')[0];
    const list = [...(place.kind === 'county' ? [place.id] : []), ...(place.id !== 'US' ? [place.id.slice(0, 2)] : []), 'US', hi, lo];
    const uniq = list.filter((id, i) => list.indexOf(id) === i && A().forId(id).week > 0).map(id => [(id === hi ? 'Highest state: ' : id === lo ? 'Lowest state: ' : '') + nm(id), Math.round(A().forId(id).week), id]);
    uniq.sort((x, y) => y[1] - x[1]);
    const values = uniq.map(([l, v]) => [l, v]), chosen = uniq.filter(r => r[2] === q.id).map(r => r[0]);
    const title = 'A week of modest meals for one person, ' + year, note = 'States and the United States are Atlas averages of county figures. The model has one year.';
    return {heading:'What does a week of modest meals cost in ' + name + '?', people:M().peoplePhrase('food-affordability.meal-week', {}, 'short'),
      answer:['In ' + name + ', a week of modest meals for one person cost about ' + usd(f.week) + ' at the end of ' + year + '.', 'That is about ' + c + ' a meal.',
        ...(q.kind === 'county' ? [] : ['This is the Atlas average of its county figures.'])],
      blocks:[{html:figureHtml(tools, {kind:'bars', format:'money', values, chosen}, title, note), texts:[title, ...values.map(([l, v]) => l + ' ' + usd(v)), note]}],
      numbers:{bars:values}, mapNote:'The map shades the same weekly cost, by state for the country and by county within a state.',
      rows:{desk:card.desk, measure:card.measure, place:q.id}};
  }


  function weekCuts(items, s) {
    const m = items.find(x => x.id === 'food-meal-week');
    if (!m) return;
    const st = !s.place || s.place === 'US' ? null : String(s.place).slice(0, 2);
    const ids = Object.keys(S()?.places || {}).filter(id => st ? id.length === 5 && id.startsWith(st) : id.length === 2 && id !== 'US' && id !== '72');
    const cuts = window.ATLAS_INVESTIGATIONS.quartileCuts(ids.map(id => A().forId(id).week).filter(v => v > 0));
    if (cuts) m.cuts = cuts;
  }


  const week = key => ({map:!['state', 'us'].includes(key), layer:() => 'food-meal-week', adjust:weekCuts, build:ctx => {
    const v = weekView(ctx, key);
    return v && ['state', 'us'].includes(key) && ctx.place.kind === 'county' ? {...v, mapNote:'The map shows each county’s own weekly cost. This figure is an average of county figures.'} : v; }});
  register('groceries', {
    place:week('place'), state:week('state'), us:week('us'), low:week('low'), high:week('high'),
    meal: {map:true, layer:() => 'county-meal', build(ctx) {
      const {card, place} = ctx, year = String(A().year), f = A().forId(place.id), name = place.id === 'US' ? 'the United States' : M().pinPhrase(place, 'name');
      return {heading:'What does a modest meal cost in ' + name + '?', people:M().peoplePhrase('food-affordability.meal-week', {}, 'short'),
        answer:['In ' + name + ', a modest meal for one person cost about ' + card.value + ' at the end of ' + year + '.', 'A week of 21 such meals cost about ' + usd(f.week) + '.'],
        blocks:[], mapNote:'The map shades the cost of a modest meal by county.', rows:{desk:card.desk, measure:card.measure}};
    }},
    'snap-meal': {map:false, build(ctx) {
      const {card, tools, place} = ctx, year = String(A().year), f = A().forId(place.id), name = place.id === 'US' ? 'the United States' : M().pinPhrase(place, 'name');
      const rows = [['A modest meal', Number(f.meal.toFixed(2))], ['Most SNAP pays for a meal', Number(f.maxSnap.toFixed(2))]];
      const title = 'Per meal, ' + name + ', end of ' + year;
      return {heading:'How much does SNAP pay for a meal in ' + name + '?', people:'One person',
        answer:['At its most, SNAP, the federal food benefit, paid about ' + card.value + ' a meal in ' + name + '.', 'A modest meal cost about $' + f.meal.toFixed(2) + '.',
          ...(place.id === 'US' ? ['The U.S. benefit is the Atlas average of all counties. The benefit is higher in Alaska and Hawaii.'] : [])],
        blocks:[{html:figureHtml(tools, {kind:'bars', format:'dollars2', values:rows, chosen:['Most SNAP pays for a meal']}, title), texts:[title, ...rows.map(([l, v]) => l + ' $' + v.toFixed(2))]}],
        mapNote:'The map still shows what is left to pay after SNAP. The most SNAP pays is the same in most states, so it is not shaded.', rows:{desk:card.desk, measure:card.measure}};
    }}
  });




  const FIFTHS = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
  const fifthIndex = key => key === 'lowest' ? 0 : key === 'highest' ? 4 : null;
  const yearsWord = (a, b) => a + ' to ' + b;
  function incomePricesView(ctx, key) {
    const {card, tools, page} = ctx, i = fifthIndex(key), other = i === 0 ? 4 : 0, inv = window.ATLAS_INVESTIGATIONS, groups = S().incomePrices;
    const [a, b] = inv.rateSpan({...page, view:'story', story:'income-prices'}), rates = groups.map(g => new Map(g.observations));
    const years = [...rates[0].keys()].filter(y => +y >= a && +y <= b && rates.every(r => finite(r.get(y))));
    const gap = y => Math.round(10 * (rates[i].get(y) - rates[other].get(y))) / 10;
    const big = Math.max(...years.map(y => Math.abs(gap(y)))), by = years.filter(y => Math.abs(gap(y)) === big).at(-1), last = years.at(-1);
    const who = i === 0 ? 'the lowest-income fifth' : 'the highest-income fifth', them = i === 0 ? 'the highest-income fifth' : 'the lowest-income fifth';
    const lv = card.levels, f1 = v => v.toFixed(1) + '%';
    const answer = ['For ' + who + ', what cost ' + lv.from.text + ' in ' + a + ' cost about ' + lv.to.text + ' in ' + b + ', combining ' + years.length + ' yearly rises.', sizeSentence(lv),
      'The biggest gap from ' + them + ' was in ' + by + ': ' + f1(rates[i].get(by)) + ' against ' + f1(rates[other].get(by)) + '.',
      ...(last !== by ? ['In ' + last + ', the last year shown, prices rose ' + f1(rates[i].get(last)) + ' for them and ' + f1(rates[other].get(last)) + ' for ' + them + '.'] : [])];
    const cols = years.map(y => [y, rates[i].get(y)]);
    const title = 'Each year’s price rise for ' + who + ', as published', note = 'One bar for each year from ' + yearsWord(a, b) + '.';
    return {heading:'How much did prices rise for ' + who + '?', people:'Households in cities and suburbs, by income', answer, numbers:{by, last},
      blocks:[{html:figureHtml(tools, {kind:'columns', format:'pct1', values:cols}, title, note), texts:[title, note]}],
      mapNote:'The map still shows all prices for all incomes by price area. These figures are for the United States, by income.',
      rows:{desk:card.desk, measure:card.measure}};
  }
  register('income-prices', {lowest:{map:false, build:ctx => incomePricesView(ctx, 'lowest')}, highest:{map:false, build:ctx => incomePricesView(ctx, 'highest')}});

  function groupInflationView(ctx, key) {
    const {card, tools, page} = ctx, inv = window.ATLAS_INVESTIGATIONS, idx = window.ATLAS_CONTEXT.bea.national_price_indices_2000_100;
    const [a, b] = inv.periodFor({...page, view:'story', story:'group-inflation'}, 'group-prices').split('-'), rise = k => 100 * (idx[b][k] / idx[a][k] - 1);
    const t1 = k => (Math.round(rise(k) * 100) / 100).toFixed(1) + '%';
    const band = {lowest:'0-20%', highest:'80-100%', all:'overall'}[key], tenth = {lowest:'0-10%', highest:'90-100%'}[key];
    const who = {lowest:'the fifth of households with the lowest income', highest:'the fifth of households with the highest income', all:'all households, in the same study'}[key];
    const lv = card.levels;
    const answer = ['For ' + who + ', what cost ' + lv.from.text + ' in ' + a + ' cost ' + lv.to.text + ' in ' + b + '.', sizeSentence(lv),
      ...(tenth ? ['For the ' + (key === 'lowest' ? 'lowest' : 'highest') + ' tenth, half of this fifth, prices rose ' + t1(tenth) + '.'] : [])];
    const bands = ['0-20%', '20-40%', '40-60%', '60-80%', '80-100%'], values = bands.map((k, j) => [FIFTHS[j], Number(t1(k).replace('%', ''))]);
    const title = 'Price rise by income group, ' + yearsWord(a, b);
    const years = Object.keys(idx).filter(y => +y >= +a && +y <= +b), line = years.map(y => [y, 100 * idx[y][band] / idx[a][band]]);
    const lTitle = 'What cost $100 in ' + a + ', each year', lab = [[line.at(-1)[0], line.at(-1)[1], line.at(-1)[0] + ' · $' + line.at(-1)[1].toFixed(2), 'latest']];
    return {heading:'How much did prices rise for ' + who.replace(', in the same study', '') + '?', people:'Households in five income groups', answer,
      blocks:[{html:figureHtml(tools, {kind:'bars', format:'signedpct1', values, chosen:key === 'all' ? [] : [FIFTHS[bands.indexOf(band)]]}, title, 'Groups are fifths of households by income and household size.'), texts:[title, ...values.map(([l, v]) => l + ' ' + signed1(v)), 'Groups are fifths of households by income and household size.']},
        ...(line.length > 2 ? [{html:figureHtml(tools, {kind:'line', series:line, cents:true, labels:lab}, lTitle), texts:[lTitle, lab[0][2]]}] : [])],
      mapNote:'The map still shows the official price index by price area. These figures are for the United States, by income.',
      rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
  }
  register('group-inflation', {lowest:{map:false, build:ctx => groupInflationView(ctx, 'lowest')}, highest:{map:false, build:ctx => groupInflationView(ctx, 'highest')}, all:{map:false, build:ctx => groupInflationView(ctx, 'all')}});

  function buyingPowerView(ctx, key) {
    const {card, tools, page} = ctx, i = fifthIndex(key), inv = window.ATLAS_INVESTIGATIONS, inc = window.ATLAS_CONTEXT.income;
    const [a, b] = inv.periodFor({...page, view:'story', story:'buying-power'}, 'income-vs-prices.buying-power').split('-').map(Number);
    const rows = new Map(inc.income_prices.map(r => [r.year, r])), x = rows.get(a), y = rows.get(b);
    const income = j => 100 * (y.mean_nominal_usd[j] / x.mean_nominal_usd[j] - 1), prices = 100 * (y.price_index_12_month_mean.groceries / x.price_index_12_month_mean.groceries - 1);
    const could = j => 100 * ((1 + income(j) / 100) / (1 + prices / 100) - 1), lv = card.levels;
    const who = i === 0 ? 'the lowest fifth' : 'the highest fifth';
    const answer = ['Grocery prices rose ' + prices.toFixed(1) + '% from ' + a + ' to ' + b + '.', 'The average income before taxes of ' + who + ' rose ' + income(i).toFixed(1) + '%.',
      'So groceries worth ' + lv.from.text + ' in ' + a + ' became ' + lv.to.text + ' worth in ' + b + '. ' + sizeSentence(lv),
      'Households are ranked again each year, so ' + who + ' is not the same households.'];
    const values = FIFTHS.map((g, j) => [g, Number(could(j).toFixed(1))]);
    const title = 'What each group’s income could buy in groceries, ' + a + ' to ' + b;
    const years = [...rows.keys()].filter(t => t >= a && t <= b && rows.get(t).mean_nominal_usd?.[i] && rows.get(t).price_index_12_month_mean?.groceries);
    const line = years.map(t => { const r = rows.get(t); return [String(t), 100 * (r.mean_nominal_usd[i] / x.mean_nominal_usd[i]) / (r.price_index_12_month_mean.groceries / x.price_index_12_month_mean.groceries)]; });
    const lTitle = 'Groceries ' + who + '’s income could buy, from $100 worth in ' + a, lab = [[line.at(-1)[0], line.at(-1)[1], line.at(-1)[0] + ' · $' + line.at(-1)[1].toFixed(2), 'latest']];
    return {heading:'How much could ' + who + '’s income buy in groceries?', people:'Households in five income groups', answer, numbers:{prices, income:income(i)},
      blocks:[{html:figureHtml(tools, {kind:'bars', format:'signedpct1', values, chosen:[FIFTHS[i]]}, title, 'A group is one fifth of households by income.'), texts:[title, ...values.map(([l, v]) => l + ' ' + signed1(v)), 'A group is one fifth of households by income.']},
        ...(line.length > 2 ? [{html:figureHtml(tools, {kind:'line', series:line, cents:true, labels:lab}, lTitle), texts:[lTitle, lab[0][2]]}] : [])],
      mapNote:'The map still shows grocery prices by price area. There are no income groups by area.', rows:{desk:card.desk, measure:card.measure, selection:card.selection}};
  }
  register('buying-power', {lowest:{map:false, build:ctx => buyingPowerView(ctx, 'lowest')}, highest:{map:false, build:ctx => buyingPowerView(ctx, 'highest')}});




  const N = () => window.ATLAS_BASIC_NEEDS;
  const budgetOpts = (s, flip) => { const food = s.budgetFood === 'thrifty' ? 'thrifty' : 'low-cost', care = ['parent', 'preschool', 'family'].includes(s.budgetProfile) && s.budgetCare !== false && s.budgetCare !== 'false';
    return {profile:N().profiles.find(x => x.id === s.budgetProfile) || N().profiles[0], o:{foodPlan:food, includeCare:flip ? !care : care}, care}; };

  const hourCache = new Map();
  const hourOf = (id, s, flip) => { const {profile, o} = budgetOpts(s, flip), k = id + '|' + profile.id + '|' + o.foodPlan + '|' + o.includeCare;
    if (!hourCache.has(k)) { const x = N().forPlace(id, profile.id, o); hourCache.set(k, x.available && finite(x.hourlyWage) ? x.hourlyWage : null); }
    return hourCache.get(k); };
  const countyIds = p => Object.keys(window.ATLAS_CONTEXT?.counties || {}).filter(id => id.length === 5 && !id.startsWith('72') && (!p || p === 'US' || id.startsWith(String(p).slice(0, 2))));
  const hr = v => '$' + v.toFixed(2);
  function hourlyLayer(items, s, flip) {
    const m = items.find(x => x.id === 'basic-needs');
    if (!m) return;
    const {profile, care} = budgetOpts(s, flip), with_ = profile.id !== 'adult' ? (care !== !!flip ? ', with child care' : ', without child care') : '';


    const annual = m.annualValue || m.value, sample = N().forPlace('37119', profile.id, budgetOpts(s, flip).o), perYear = sample.available ? sample.annual / sample.hourlyWage : null;
    const value = !flip && finite(perYear) ? id => { const a = annual(id); return finite(a) ? Math.round(100 * a / Math.round(perYear)) / 100 : null; } : id => hourOf(id, s, flip);
    const vals = countyIds(s.place).map(value);
    const cuts = window.ATLAS_INVESTIGATIONS.quartileCuts(vals);
    const title = 'Full-time pay needed an hour';
    Object.assign(m, {title, caption:title, annualValue:annual, value, format:hr, legendFormat:hr, ...(cuts ? {cuts} : {}),
      groupFooter:() => 'Counties shaded by the full-time pay needed an hour: ' + String(profile.label).toLowerCase() + with_ + '. Our estimate from public sources, not a government standard.'});
  }
  function hourlyView(ctx, id, flip) {
    const {card, tools, page} = ctx, s = {...page, place:id}, {profile, o, care} = budgetOpts(page, flip);
    const x = N().forPlace(id, profile.id, o), name = M().pinPhrase({id, kind:'county'}, 'name'), who = String(profile.label).toLowerCase();


    const subject = profile.id === 'adult' ? 'one adult needs' : 'a household of ' + who + ' needs';
    const tail = subject + ' about ' + hr(x.hourlyWage) + ' an hour ' + (x.earners > 1 ? 'for each of its ' + x.earners + ' full-time workers.' : 'of full-time pay.');
    const placed = 'In ' + name + ', ' + tail, first = placed.split(/\s+/).length <= 25 ? placed : tail[0].toUpperCase() + tail.slice(1);
    const answer = [first, 'That covers basic costs and taxes.', ...(profile.id !== 'adult' ? [o.includeCare ? (profile.id === 'preschool' ? 'This budget includes full-time child care.' : 'This budget includes child care outside school hours.') : 'This budget leaves out child care.'] : []),
      (x.earners > 1 ? 'Together that is $' : 'That is $') + Math.round(x.annual).toLocaleString('en-US') + ' a year.', 'This budget is our estimate from public sources. It is not a government standard.'];
    const rows = N().profiles.map(pr => { const y = N().forPlace(id, pr.id, {foodPlan:o.foodPlan, includeCare:pr.id !== 'adult' ? o.includeCare : false}); return [String(pr.label) + (y.earners > 1 ? ', each of ' + y.earners + ' workers' : ''), y.available ? Number(y.hourlyWage.toFixed(2)) : null, pr.id]; }).filter(([, v]) => finite(v));
    const title = 'Full-time pay needed an hour, by household, ' + String(name).split(', ')[0];
    return {heading:'What does a full-time worker need to earn in ' + name + '?', people:String(profile.label),
      answer, blocks:[{html:figureHtml(tools, {kind:'bars', format:'dollars2', values:rows.map(r => [r[0], r[1]]), chosen:rows.filter(r => r[2] === profile.id).map(r => r[0])}, title, profile.id !== 'adult' ? 'The households with children are shown ' + (o.includeCare ? 'with' : 'without') + ' child care.' : ''),
        texts:[title, ...rows.map(([l, v]) => l + ' ' + hr(v))]}], numbers:{hourly:x.hourlyWage, annual:x.annual},
      mapNote:'The map shades every county by the same measure.', rows:{desk:card.desk, measure:card.measure, place:id}};
  }
  const example = key => ({map:true, layer:() => 'basic-needs', adjust:(items, s) => hourlyLayer(items, s, false), build(ctx) {
    const id = ctx.card.comparisonPlace?.id; return id ? hourlyView(ctx, id, false) : null; }});
  register('basic-costs', {
    hourly:{map:true, layer:() => 'basic-needs', adjust:(items, s) => hourlyLayer(items, s, false), build:ctx => hourlyView(ctx, ctx.place.id, false)},
    'other-care':{map:true, validAt:p => /^\d{5}$/.test(p.id), layer:() => 'basic-needs', adjust:(items, s) => hourlyLayer(items, s, true), build:ctx => hourlyView(ctx, ctx.place.id, true)},
    low:example('low'), mid:example('mid'), high:example('high')
  });

  window.ATLAS_PRICE_BOX_VIEWS = {register, areaBars, allPricesView, from:'group-views-prices.js'};
})();
