(() => {
  'use strict';
  const M = () => window.ATLAS_MEASURES;
  const finite = Number.isFinite;
  const capital = text => text ? text[0].toUpperCase() + text.slice(1) : text;
  const lower = text => text && !/^U\.S\./.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const month = key => /^\d{4}-\d{2}$/.test(key) ? months[+key.slice(5) - 1] + ' ' + key.slice(0, 4) : String(key);
  const index = n => n.toLocaleString('en-US', {maximumFractionDigits:3});
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const percentChange = (a, b) => (b / a - 1) * 100;
  const moved = rate => (Math.abs(rate) < .05 ? 'less than 0.1%' : Math.abs(rate).toFixed(1) + '%') + (rate < 0 ? ' lower' : ' higher');




  const isChange = measure => /[.-]change$/.test(M().recordFor(measure)?.id || '');


  const endpoints = {
    'rent-history.change': place => {
      const inv = window.ATLAS_INVESTIGATIONS, rows = inv.local.places[place.id]?.overall;

      const share = r => r && finite(r.pct) && finite(r.moe) && r.moe <= 10 ? window.ATLAS_RENT_RECEIPTS.share(r) : null;
      const levels = [0, 1].map(i => share(rows?.[i]));
      return {levels, level:'rent-history.share30', format:n => n.toFixed(1) + '%', missing:!rows || rows.length !== 2 ? 'unpublished' : levels.some(v => v === null) ? 'uncertain' : ''};
    },


    'local-pay.change': (place, sel) => {
      const inv = window.ATLAS_INVESTIGATIONS, i = Number(sel.payGroup) || 0, rows = inv.local.places[place.id]?.pay;
      const usable = r => r && finite(r.value) && r.value > 0 && finite(r.moe) && r.moe <= .30 * r.value;
      const levels = [0, 1].map(k => usable(rows?.[k]?.[i]) ? rows[k][i].value : null);
      return {levels, level:'local-pay.median', format:money, word:'Change', exact:true, sels:[0, 1].map(k => ({...sel, surveyPeriod:k})),
        missing:!rows ? 'unpublished' : levels.some(v => v === null) ? 'uncertain' : ''};
    },
    'housing-cost-history.rent-change': (place, sel) => {
      const H = window.ATLAS_HOUSING_COST_HISTORY, years = H?.years.pooled || [], rows = H ? H.observations(place.id, 'rent', 'pooled') : [];
      const levels = rows.length === 2 ? rows.map(r => r.usable && r.value > 0 ? r.value : null) : [null, null];
      return {levels, level:'housing-cost-history.rent', format:money, word:'Change', exact:true, sels:years.map(y => ({...sel, housingWindow:'pooled', housingTo:y})),
        missing:rows.length !== 2 ? 'unpublished' : levels.some(v => v === null) ? 'uncertain' : ''};
    }
  };




  const ownsLayer = (layer, story) => layer.story === story || window.ATLAS_MAP_DEFAULTS?.layerFor?.(story) === layer.id || !!window.ATLAS_MAP_DEFAULTS?.related?.(story)?.includes(layer.id);
  function changeLead({story, place, page, layer, answerMeasure}) {
    if (!layer?.measure || layer.scope === 'national' || !ownsLayer(layer, story) || !isChange(layer.measure) || layer.measure === answerMeasure) return null;
    const read = endpoints[layer.measure];
    if (!read) return {measure:layer.measure, missingAdapter:true, text:''};
    const m = M(), record = m.recordFor(layer.measure), sel = layer.selection || page || {};
    const where = m.placePhrase(layer.measure, place, sel, place.kind === 'nation' ? 'map' : 'card') || m.pinPhrase(place, 'name');
    const head = 'On the map: ' + lower(record.labelFor ? record.labelFor(sel) : record.label) + '.';
    const e = read(place, sel), [a, b] = e.levels;
    const periods = [0, 1].map(i => m.periodPhrase(e.level, e.sels?.[i] || {...sel, surveyPeriod:i}, 'short'));
    const value = layer.value?.(place.kind === 'nation' ? 'US' : place.id);

    const each = /%/.test(m.recordFor(e.level)?.unit || '') ? 'share' : 'median';
    if (!finite(value) || a === null || b === null) {
      const rule = m.recordFor(e.level)?.reliability || '';


      return {measure:layer.measure, head, text:where + ' has no change figure for ' + periods.join(' and ') + '.' + (rule && !e.exact ? ' Each ' + each + ' is ' + lower(rule) : ''), numbers:''};
    }
    const difference = layer.format(value).replace(/ pts$/, ' points');
    const signed = (value > 0 && !/^[+-]/.test(difference) ? '+' : '') + difference;


    const dollars = /\$/.test(m.recordFor(e.level)?.unit || '') ? String(m.dollarPhrase(layer.measure, sel) || '').replace(/inflation/i.test(record.label) ? /^after inflation, / : /^$/, '') : '';
    const levels = where + ': ' + e.format(a) + ' in ' + periods[0] + ', ' + e.format(b) + ' in ' + periods[1] + (dollars ? ', ' + dollars : '') + '.';
    const shown = Number(e.format(b).replace('%', '')) - Number(e.format(a).replace('%', ''));
    const note = !e.exact && Math.abs(shown - Number(difference.replace(/[^\d.-]/g, '')) * Math.sign(value)) > 1e-9 ? ', from the unrounded shares' : '';
    const uncertain = layer.indeterminate?.(place.kind === 'nation' ? 'US' : place.id) ? ' The ' + (e.word || 'difference').toLowerCase() + ' is within the combined 90% margin.' : '';
    return {measure:layer.measure, head, text:levels + ' ' + (e.word || 'Difference') + ' ' + signed + note + '.' + uncertain, numbers:levels + ' ' + signed};
  }




  function deskMeasure(desk, given) {
    const m = M();
    if (given && m.recordFor(given)?.desk === desk) return given;
    return m.leading(desk) || null;
  }


  const seriesLevel = measure => /\.series$/.test(measure || '');
  function deskFacts(measure, sel, {series, start, end, place, layer} = {}) {
    const m = M(), r = m.recordFor(measure);
    if (!r) return [];
    const level = series && seriesLevel(measure);
    const at = key => (series?.observations || []).find(row => row[0] === key)?.[1];
    const own = level && end ? {...sel, start:end, end} : sel;
    const facts = [];
    const period = m.periodPhrase(measure, own);
    if (period) facts.push(['Period', period]);
    const dollars = r.dollarYear !== null && r.dollarYear !== undefined ? m.dollarPhrase(measure, own) : '';
    if (r.unit) facts.push(['Unit', r.unit + (dollars ? ', ' + dollars : '')]);
    if (r.kind) facts.push(['Kind', capital(r.kind)]);
    let calc = '';
    const two = series && !level && start && end && start !== end && finite(at(start)) && finite(at(end));
    if (two && /\.basket100$/.test(measure)) {
      calc = '100 × ' + month(end) + ' reading ÷ ' + month(start) + ' reading: 100 × ' + index(at(end)) + ' ÷ ' + index(at(start)) + ' = $' + (100 * at(end) / at(start)).toFixed(2) + '.';
    } else if (two) {
      calc = month(end) + ' reading ÷ ' + month(start) + ' reading, minus 1: ' + index(at(end)) + ' ÷ ' + index(at(start)) + ' − 1 = ' + moved(percentChange(at(start), at(end))) + '.';
    } else if (endpoints[measure] && place && layer) {
      const lead = changeLead({story:layer.story, place, page:sel, layer, answerMeasure:null});


      if (lead?.numbers) calc = (/: \$[\d,.]+ in \d{4}/.test(lead.text) ? 'Later amount minus earlier amount, divided by the earlier amount. ' : 'Later share minus earlier share. ') + lead.text;
    }
    if (!calc && r.kind === 'calculation' && r.inputs?.length) {
      const inputs = r.inputs.map(id => m.recordFor(id)?.label).filter(Boolean);
      if (inputs.length > 3) calc = 'Calculated from ' + inputs.length + ' inputs, starting with ' + lower(inputs[0]) + ', then ' + lower(inputs[1]) + '.';
      else if (inputs.length) calc = 'Calculated from ' + inputs.map(lower).join(' and ') + '.';
    }
    if (!calc) calc = 'Read from the row as the source publishes it.';
    facts.push(['Calculation', calc]);
    return facts;
  }



  const related = {wage:'pay', wages:'pay', salary:'pay', salaries:'pay', paycheck:'pay', job:'pay', jobs:'pay', work:'pay',
    housing:'rent', home:'home', homes:'home', house:'home', mortgage:'home', apartment:'rent', landlord:'rent',
    inflation:'prices', cost:'prices', costs:'prices', price:'prices', food:'food', grocery:'food', groceries:'food', eggs:'eggs',
    money:'income', earnings:'income', rich:'wealth', wealthy:'wealth', savings:'wealth', assets:'wealth', debt:'wealth',
    kids:'children', child:'children', family:'children', families:'children', gas:'gas', fuel:'gas', gasoline:'gas'};
  function example(search, count) {
    const words = String(search || '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
    const tries = [...words.map(w => related[w] || related[w.replace(/s$/, '')]).filter(Boolean), 'rent', 'income', 'prices'];
    return tries.find(word => count(word) > 0) || null;
  }



  function news(n) {
    const m = M();
    if (n.measure && window.ATLAS_SERIES?.series?.some(s => s.id === n.measure)) {
      const s = window.ATLAS_SERIES.series.find(x => x.id === n.measure), obs = s.observations.filter(r => finite(r[1]));
      const [endKey, endValue] = obs.at(-1), [prevKey, prevValue] = obs.at(-2), [firstKey, firstValue] = obs[0];
      const adjusted = /^unadjusted$/i.test(s.seasonalAdjustment || '') ? 'not seasonally adjusted' : lower(s.seasonalAdjustment || '');
      const gaps = Object.entries(s.notes || {}).filter(([k]) => k >= firstKey && k <= endKey);
      return {
        finding:s.title + ' index: ' + moved(percentChange(prevValue, endValue)) + ' in ' + month(endKey) + ' than in ' + month(prevKey) + '.',
        published:[s.title + ' index: ' + moved(percentChange(prevValue, endValue)) + ' in ' + month(endKey) + ' than in ' + month(prevKey) + '.',
          'The index read ' + index(endValue) + ' in ' + month(endKey) + ', ' + adjusted + '.'],
        history:['Since ' + month(firstKey) + ', the index is ' + moved(percentChange(firstValue, endValue)) + '.',
          ...gaps.map(([k, text]) => month(k) + ' has no reading. ' + text + '.')],
        measures:[n.measure + '.change', n.measure + '.series']
      };
    }
    if (n.measure === 'policy-decision') {
      const cards = window.atlasReadings?.({page:{view:'story', story:n.story, place:'US'}, place:{id:'US', kind:'nation', name:'United States'}}) || [];
      const target = cards.find(c => c.measure === 'fed.target-range' && /target/i.test(c.label)), held = cards.find(c => c.measure === 'fed.target-range' && c !== target);
      const when = m.periodPhrase('fed.target-range', {}, 'label')?.replace(/ decision$/, '');
      const steady = held && /^0\b/.test(held.value);
      return {
        finding:when + ': the Fed ' + (steady ? 'held' : 'set') + ' its target range at ' + target.value + '.',
        published:[when + ': the Fed ' + (steady ? 'held' : 'set') + ' its target range at ' + target.value + '.', 'The change at this meeting was ' + held.value + '.'],
        history:['The Atlas holds this one decision. It cannot show earlier rates.'],
        measures:['fed.target-range']
      };
    }
    const table = (window.ATLAS_SURVEYS?.tables || []).find(t => t.id === n.measure);
    if (table) {
      const all = table.rows.find(r => r[0] === 'All families'), measure = table.id + '.table';
      const dollars = m.dollarPhrase(measure, {}), year = m.periodPhrase(measure, {});
      const history = (window.ATLAS_SURVEYS.tables.find(t => t.id === 'scf-age35-history'));
      const [earlier, later] = history ? history.rows.slice(-2) : [];
      const group = history ? m.peoplePhrase('scf-age35-history.table', {}, 'label') : '';
      return {
        finding:year + ': the middle U.S. family had a net worth of ' + money(all[1]) + ', ' + dollars + '.',
        published:[year + ': the middle U.S. family had a net worth of ' + money(all[1]) + ', ' + dollars + '.',
          'The average was ' + money(all[2]) + '. A few very wealthy families raise the average.'],
        history:history ? ['Earlier surveys in the Atlas cover a different group: ' + lower(group || 'families in their thirties') + '.',
          'Their middle net worth was ' + money(earlier[1]) + ' in ' + earlier[0] + ' and ' + money(later[1]) + ' in ' + later[0] + ', ' + m.dollarPhrase('scf-age35-history.table', {}) + '.'] : [],
        measures:[measure, 'scf-age35-history.table']
      };
    }
    return null;
  }






  const meanings = {uncertain:'margin too wide for a reliable figure', unpublished:'not published for this place', geography:'no measure at this geography'};
  const readers = {
    rent:id => (window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES).places[id]?.value,
    'local-rent-bands':(id, s) => {

      const inv = window.ATLAS_INVESTIGATIONS, band = s.band === 'under50' || s.band === 'atLeast50' ? s.band : s.band !== '' && s.band !== undefined ? Number(s.band) : null;
      if (band === null) return (window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES).places[id]?.value;
      return (typeof band === 'string' ? inv.local.places[id]?.[band]?.[1] : inv.local.places[id]?.rent?.[1]?.[band])?.pct;
    },
    'local-pay':(id, s) => { const p = window.ATLAS_INVESTIGATIONS.local.places[id]?.pay, g = Number(s.payGroup) || 0, a = p?.[0]?.[g]?.value, b = p?.[1]?.[g]?.value; return finite(a) && finite(b) && a > 0 ? b - a : null; },

    'living-with-parents':(id, s) => window.ATLAS_LIVING_ARRANGEMENTS.places[id]?.periods?.[s.surveyPeriod === 0 ? 0 : 1]?.pct,
    'ownership-age':(id, s) => window.ATLAS_HOUSING.ownershipAt(id, s).rates[s.surveyPeriod === 0 ? 0 : 1]?.value,
    'childhood-opportunity':id => { const r = window.ATLAS_CONTEXT?.counties?.[id]; return r?.opportunity_match === 'matched_code' ? r.reached_top_fifth_parent_p25_pct : null; },
    'place-income-fifths':id => window.ATLAS_PLACE_FIFTHS.places[id]?.[0]?.[8],
    'rent-history':id => { const p = window.ATLAS_INVESTIGATIONS.local.places[id]?.overall; return p?.length === 2 && p.every(r => finite(r?.pct)) ? window.ATLAS_RENT_RECEIPTS.share(p[1]) - window.ATLAS_RENT_RECEIPTS.share(p[0]) : null; },
    'housing-cost-history':(id, s) => {

      const h = window.ATLAS_HOUSING_COST_HISTORY, metric = s.housingMeasure === 'ownership' ? 'ownership' : 'rent';
      const mode = s.housingWindow === 'annual' ? 'annual' : 'pooled', years = h.years[mode], to = years.includes(+s.housingTo) ? +s.housingTo : years.at(-1);
      return h.observations(id, metric, mode).find(r => r.year === to)?.value;
    },
    'local-fifth-means':(id, s) => {
      const data = window.ATLAS_MEAN_FIFTHS, years = Object.keys(data).map(Number).sort((a, b) => a - b), year = years.includes(+s.incomeYear) ? +s.incomeYear : years.at(-1);
      const n = [1, 2, 3, 4, 5].includes(+s.costFifth) ? +s.costFifth : 1;
      return data[year]?.[id]?.[(n - 1) * 2];
    },
    'pump-prices':(id, s, layer) => /publishes a regional/i.test(layer.unavailable?.(id) || '') ? 'geography' : null,

    'fifth-cutoffs':(id, s) => { const n = Math.max(0, ['q1', 'q2', 'q3', 'q4', 'q5'].indexOf(s.incomeFifth)); return window.ATLAS_PLACE_FIFTHS?.places[id]?.[1]?.[Math.min(n, 3) * 2]; },
    'rent-change':id => { const rows = window.ATLAS_HOUSING_COST_HISTORY.observations(id, 'rent', 'pooled'); return rows.length === 2 && rows.every(r => finite(r.value) && r.value > 0) ? rows[1].value - rows[0].value : null; },
    'rank-gap':id => { const c = window.ATLAS_CONTEXT?.counties?.[id]; return c?.opportunity_match === 'matched_code' && finite(c.adult_income_rank_parent_p25) && finite(c.adult_income_rank_parent_p75) ? c.adult_income_rank_parent_p75 - c.adult_income_rank_parent_p25 : null; },
    'opportunity-p75':id => window.ATLAS_CONTEXT?.counties?.[id]?.opportunity_match === 'matched_code' ? window.ATLAS_OPPORTUNITY_P75?.places?.[id]?.[0] : null,
    'renter-income':id => { const h = window.ATLAS_HOUSING_COST_HISTORY; return h.observations(id, 'income', 'pooled').find(r => r.year === h.years.pooled.at(-1))?.value; },


    'social-security-households':id => window.ATLAS_SOCIAL_SECURITY_HOUSEHOLDS?.places?.[id]?.[4]
  };

  function noDataKind(layer, id) {
    const read = readers[layer.id], raw = read ? read(id, layer.selection || {}, layer) : null;
    return raw === 'geography' ? 'geography' : finite(raw) ? 'uncertain' : 'unpublished';
  }

  const noDataWords = (layer, id) => { const w = meanings[noDataKind(layer, id)]; return w[0].toUpperCase() + w.slice(1); };
  const countyIds = () => Object.keys((window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES).places).filter(id => id.length === 5);
  const stateIds = () => Object.keys((window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES).places).filter(id => id.length === 2);

  const shaded = layer => layer.scope === 'county' ? countyIds() : ['state', 'regional'].includes(layer.scope) ? stateIds() : [...stateIds(), ...countyIds()];
  function noData(layer) {
    if (!layer || layer.scope === 'national') return null;
    const found = new Set();
    let empty = 0;
    for (const id of shaded(layer)) {
      if (finite(layer.value?.(id))) continue;
      empty++;
      found.add(noDataKind(layer, id));
    }
    if (!empty) return {count:0, kinds:[], label:'', notes:[]};
    const kinds = ['uncertain', 'geography', 'unpublished'].filter(k => found.has(k));

    const own = M().recordFor(layer.measure), level = isChange(layer.measure) && own?.inputs?.[0] ? M().recordFor(own.inputs[0]) : own;
    const rule = found.has('uncertain') ? level?.reliability || '' : '';
    const wider = found.has('geography') ? 'The source publishes this measure for a wider area in these places.' : '';
    return {count:empty, kinds, label:'No figure: ' + kinds.map(k => meanings[k]).join('; '), notes:[rule, wider].filter(Boolean)};
  }

  function adapted(layer, defaults) {
    const base = defaults?.find(d => d.id === layer?.id);
    if (!layer || !base || JSON.stringify(base.cuts || []) === JSON.stringify(layer.cuts || [])) return null;

    if (layer.rangeNote) return layer.rangeNote;
    if (base.measure !== layer.measure) return 'These color ranges follow the measure chosen in the panel.';

    const key = base.legendFormat || base.format, range = cuts => 'under ' + key(cuts[0]) + ' to ' + key(cuts.at(-1)) + ' or more';

    return 'These color ranges follow the ' + (layer.rangeFollows ? layer.rangeFollows + ' chosen' : 'choice') + ' in the panel.' + (base.cuts?.length ? ' With the default choice they run from ' + range(base.cuts) + '.' : '');
  }

  window.ATLAS_FRAMES = {isChange, changeLead, endpoints, deskMeasure, deskFacts, seriesLevel, example, news, noData, noDataKind, noDataWords, adapted, meanings, readers};
})();
