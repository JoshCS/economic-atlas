(() => {
  'use strict';
  const M = () => window.ATLAS_MEASURES;
  const capital = text => text ? text[0].toUpperCase() + text.slice(1) : text;
  const finite = Number.isFinite;


  const shortForms = /\b(?:U\.S|D\.C|St|No|vs|e\.g|i\.e)\.$/;
  function sentences(text) {
    const parts = String(text || '').trim().split(/(?<=[.?!])\s+(?=[“"$A-Z0-9])/);
    const out = [];
    for (const part of parts) {
      if (out.length && shortForms.test(out.at(-1))) out[out.length - 1] += ' ' + part;
      else out.push(part);
    }
    return out.filter(Boolean);
  }


  function numbers(text) {
    const found = [];

    text = String(text || '').replace(/\$(\d+(?:\.\d+)?)\s+(?:of|out of|for) (?:every )?\$100\b/g, '$1%');
    const pattern = /(\$)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(%|percent|in (?:every )?100|out of (?:every )?100| million| billion)?/g;
    for (const m of String(text || '').matchAll(pattern)) {
      const [whole, dollar, int, frac = '', unit = ''] = m;
      const start = m.index, before = String(text).slice(Math.max(0, start - 1), start), twoBack = String(text).slice(Math.max(0, start - 2), start - 1);

      if ((/[\d.,]/.test(before) || /[–-]/.test(before) && /\d/.test(twoBack)) && !dollar) continue;
      const value = Number(int.replace(/,/g, '') + frac);
      const plain = !dollar && !unit;
      if (plain && /^\d{4}$/.test(int) && !frac && value >= 1900 && value <= 2099) continue;
      if (value === 100 && !frac && (dollar || /100/.test(unit) || plain)) continue;
      if (plain && value < 10 && !frac) continue;
      const scale = / million/.test(unit) ? 1e6 : / billion/.test(unit) ? 1e9 : 1;
      found.push({text:whole.trim(), value:value * scale, money:!!dollar, decimals:frac.length ? frac.length - 1 : 0});
    }
    return found;
  }

  function same(a, b) {
    if (a.money !== b.money) return false;
    const d = Math.min(a.decimals, b.decimals), f = 10 ** d;
    if (a.value >= 1e5 || b.value >= 1e5) return Math.abs(a.value - b.value) <= Math.max(a.value, b.value) * 0.005;
    return Math.round(a.value * f) === Math.round(b.value * f);
  }
  const repeats = (texts, pool) => numbers(texts).filter(n => pool.some(p => same(n, p)));


  const answers = {
    housing:() => ['place.share30', {}],

    'rent-groups':s => /^(?:[0-4]|under50)$/.test(String(s.band ?? '')) ? ['local-rent-bands.share30', {band:String(s.band)}] : ['place.share30', {}],
    groceries:() => ['food-affordability.meal-week', {}],

    gas:(s, p) => { const r = p && window.ATLAS_PUMP_PRICES?.chosenRange?.(p, s); return r ? ['pump-prices.gallon', {pumpStart:r.start, pumpEnd:r.end}] : ['pump-prices.latest', {}]; },
    'food-year':s => ['cpi-groceries.change', s],

    prices:s => ['cpi-all.basket100', {...(window.ATLAS_STORIES.payPriceSpan(s) || {})}],
    'rent-prices':() => ['cpi-rent.basket100', {}],
    'oct-prices':s => ['cpi-groceries.change', s],
    fed:() => ['fed.target-range', {}],
    'family-wealth':() => ['family-wealth.rank-slope', {}],
    service:() => ['age35-study.service-owners', {}],
    'renters-kids':s => ['asec-cross.median-income', {...s, regionCell:'*', cube:['*', '2', '1']}],
    'basic-costs':s => [window.ATLAS_BASIC_NEEDS ? 'basic-costs.needs-monthly' : 'basic-costs.total', s],

    'housing-cost-history':s => ['housing-cost-history.' + (s.housingMeasure === 'ownership' ? 'ownership' : 'rent'), s],
    'local-earnings':s => ['local-pay.change', s],
    'home-entry':s => ['home-entry-scenario.table', {tableYears:window.ATLAS_HOUSING.buyerYears(s)}],


    'asec-parent-home':s => {
      const t = [...(window.ATLAS_SURVEYS?.tables || []), ...(window.ATLAS_DISTRIBUTIONS?.tables || [])].find(x => x.id === 'asec-parents-age25-34');
      const years = (t?.rows || []).map(r => +r[0]), y = years.includes(+s.parentSurveyYear) ? +s.parentSurveyYear : Math.max(...years);
      return ['asec-parents-age25-34.table', Number.isFinite(y) ? {tableYear:y} : {}];
    }
  };
  function answerMeasure(story, page, a, place) {
    if (answers[story]) {
      const [measure, selection] = answers[story](page || {}, place);
      return {measure, selection:{...page, ...selection}};
    }
    const measure = a?.primary?.measure || a?.measure || (a?.desk ? M().leading(a.desk) : null);
    return {measure, selection:page || {}};
  }


  const areaNoun = {'hud-fmr-area':'rent area', 'census-region':'Census region', 'census-division':'Census division', 'bls-metro-area':'price area',
    'eia-region':'gas price region', 'usda-food-plan-area':'food price area', 'snap-benefit-area':'benefit area', 'nation-part':'area'};
  const pinLevel = {county:'county', state:'state', nation:'national'};
  function placeFact(measure, place, sel) {
    const m = M(), unit = m.resolve(measure, place, sel);
    if (!unit) return {text:m.pinPhrase(place, 'name'), note:''};
    if (unit.parts) return {text:m.placePhrase(measure, place, sel, 'card'), note:''};
    const pin = m.pinPhrase(place, 'short');
    let note = '';
    if (unit.containsPin === false) note = 'The study chose these areas. They do not follow the pin.';
    else if (unit.sharedWith) note = 'The source gives one figure for the county or the area it shares.';
    else if (!unit.sameAsPin && place.id !== 'US') {
      if (['state', 'nation'].includes(unit.level)) note = 'No ' + pinLevel[place.kind] + ' figure. Showing ' + unit.prose + '.';
      else if (areaNoun[unit.level]) note = capital(pin) + ' is in this ' + areaNoun[unit.level] + '.';
    }
    const text = unit.level === 'hud-fmr-area' || unit.level === 'county' ? unit.short : unit.name;
    return {text, note};
  }

  function periodWords(measure, sel) {
    const record = M().recordFor(measure), p = record?.period(sel || {});
    if (!p) return '';
    const two = / and /.test(p.label);
    if (p.type === 'pooled-5-year') return p.label + (two ? ', two five-year surveys' : ', five-year survey');

    if (p.type === 'yearly-series') return two || String(p.start) === String(p.end) || !/ to /.test(p.label) ? p.label : p.label + ', yearly';
    if (p.type === 'monthly-series') return String(p.start) === String(p.end) ? p.label : p.label + ', monthly';
    return p.label;
  }

  function snapshotLine(measure, sel) {
    const p = M().recordFor(measure)?.period(sel || {});
    if (!p) return '';
    if (p.type === 'edition' && String(p.start) === String(p.end)) return 'This is a one-month snapshot. It cannot show a change over time.';
    if (p.type === 'single-year') return 'This is one year’s figure. It cannot show a change over time.';
    if (p.type === 'pooled-5-year' && !/ and /.test(p.label)) return 'This is one five-year survey. It cannot show a change over time.';
    if (p.type === 'cohort') return 'This study compares groups. It cannot show a change over time.';
    return '';
  }
  function kindLine(measure, sel) {
    const record = M().recordFor(measure);
    if (!record) return null;
    return {kind:capital(record.kind || ''), source:record.source?.name || '', url:record.source?.url || '', short:cardSource(record.source?.short || shortSource(record.source?.name))};
  }
  const shortSource = name => String(name || '').split(/,| · /)[0].replace(/^U\.S\. /, '');


  const cardNames = [[/Bureau of Economic Analysis/g, 'BEA'], [/Bureau of Labor Statistics/g, 'BLS'], [/BLS Current Employment Statistics/g, 'BLS payroll survey'],
    [/BLS Consumer Expenditure Surveys?/g, 'BLS spending survey'], [/ and CPI-U$/, ' and CPI'], [/^Federal Reserve Survey of Consumer Finances$/, 'Federal Reserve'],
    [/^Federal Reserve Bank of St\. Louis$/, 'St. Louis Fed'], [/^Census Bureau and Opportunity Insights$/, 'Census and Opportunity Insights'],
    [/^BEA income-specific PCE price indexes$/, 'BEA price indexes']];
  const cardSource = name => cardNames.reduce((text, [find, put]) => text.replace(find, put), String(name || ''));


  const roles = {
    people:['band', 'payGroup', 'ownershipAge', 'incomeFifth', 'rankUniverse', 'parentWorkGroup', 'buyerAge', 'budgetProfile', 'careAge', 'costFifth'],
    period:['comparison', 'parentSurveyYear', 'wavePair', 'foodBudgetYear', 'savingYear', 'incomeYear'],
    pair:['buyerStart', 'buyerEnd', 'careFrom', 'careYear', 'housingFrom', 'housingTo', 'budgetYear']
  };
  const controlRole = key => Object.keys(roles).find(role => roles[role].includes(key)) || 'other';






  const differWords = {place:'other area', wider:'wider area', people:'different group', period:'different years', 'dollar year':'different dollars', unresolved:'other measure'};
  function tagFor(main, other) {
    if (!main?.measure || !other?.measure) return null;
    const m = M(), rel = m.differences(main, other);


    if (rel.relation === 'same people and period' || rel.relation === 'same people, within the period' || rel.differs.includes('unresolved')) return null;
    const words = rel.differs.map(d => d === 'place' && rel.wider ? differWords.wider : d === 'period' && rel.since ? 'change from ' + rel.since : differWords[d] || d);

    if (m.otherDollars(main, other) && !words.includes(differWords['dollar year'])) words.push(differWords['dollar year']);
    return words.length === 1 ? capital(words[0]) : 'Context only: ' + words.join(', ');
  }

  function tagSentence(main, other, against) {
    const m = M(), side = s => {
      const sel = s.selection || {}, dollars = m.dollarPhrase(s.measure, sel);
      return [m.placePhrase(s.measure, s.place, sel, 'card'), m.peoplePhrase(s.measure, sel, 'short'), m.periodPhrase(s.measure, sel, 'card'), dollars].filter(Boolean).join(' · ');
    };
    return 'This card: ' + side(other) + '. ' + capital(against || 'the map') + ': ' + side(main) + '.';
  }

  const tagShort = full => full || null;
  const tagHtml = (full, esc) => full ? '<span class="tag">' + esc(full) + '</span>' : '';


  function chartTitle(chart, measure, place, sel) {
    const m = M(), unit = measure ? m.resolve(measure, place, sel) : null;

    const where = chart.omitWhere ? '' : chart.where || (unit ? (unit.parts ? m.placePhrase(measure, place, sel, 'card') : unit.level === 'nation' ? 'U.S.' : unit.short) : '');
    const when = chart.omitWhen ? '' : chart.when || (measure ? m.periodPhrase(measure, sel, 'card') : '');

    const money = measure && /\$/.test(m.recordFor(measure)?.unit || '') && chart.format === 'money' ? m.dollarPhrase(measure, sel) : '';
    return [chart.title, where, when, money].filter(Boolean).join(', ');
  }


  function splitAnswer(answer, context) {
    const lead = sentences(answer), rest = sentences(context);
    return {answer:lead[0] || '', points:[...lead.slice(1), ...rest]};
  }


  function cardFace(card, place, sel) {
    const m = M(), s = card.selection ? {...sel, ...card.selection} : sel;
    if (!m.recordFor(card.measure)) return {line:[card.scopeLine || card.scope, card.period].filter(Boolean).join(' · '), kind:''};
    const where = m.placePhrase(card.measure, place, s, 'card');
    const who = m.peoplePhrase(card.measure, s, 'card');
    const kindWord = capital(m.recordFor(card.measure)?.kind || '');

    const when = String(card.period || m.periodPhrase(card.measure, s, 'card') || '').replace(new RegExp('^' + kindWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' · '), '');
    const parts = [];

    const named = who && where && String(who).toLowerCase().startsWith(String(where).toLowerCase());
    for (const part of [named ? null : where, who, when]) if (part && !parts.some(p => p.toLowerCase() === String(part).toLowerCase())) parts.push(part);


    const money = /\$/.test(m.recordFor(card.measure)?.unit || '') && !card.reason && /\$/.test(String(card.value || ''));
    const dollars = money && !/dollars|inflation/i.test(String(when)) ? m.dollarPhrase(card.measure, s) || '' : '';
    const k = kindLine(card.measure, s);

    return {line:parts.join(' · '), kind:card.kindWords || [k.kind, k.short].filter(Boolean).join(' · '), dollars};
  }


  const unavailable = card => /^(?:Unavailable|No reliable estimate|No figure|Pick a county)$/.test(card.value);


  function cards(rows, {place, page, readings, panel, spare}) {
    let list = rows;
    const missing = rows.filter(unavailable);
    if (missing.length >= 2 && readings && place && place.kind !== 'nation') {
      const record = M().recordFor(missing[0].measure);




      const desk = missing[0].desk || record?.desk, F = window.ATLAS_FRAMES;
      const kind = missing[0].missing ? null : F?.readers?.[desk] ? F.noDataKind({id:desk, selection:{...page, ...(missing[0].selection || {})}}, place.id) : 'unpublished';

      const reason = missing[0].missing || (kind === 'unpublished' ? 'The source publishes no figure for this place.' : record?.reliability || 'The source has no reliable figure for this place.');
      const first = {...missing[0], reason, noFigure:!!missing[0].missing, reasonShort:missing[0].missing ? 'No figure' : ({uncertain:'Margin too wide', unpublished:'Not published', geography:'No figure at this level'})[kind]};
      list = [first, ...rows.filter(r => !unavailable(r))];
      for (const wider of [place.kind === 'county' ? {id:place.id.slice(0, 2), kind:'state'} : null, {id:'US', kind:'nation'}].filter(Boolean)) {
        const p = {...wider, name:M().pinPhrase(wider, 'name')};
        const near = readings({page:{...page, place:p.id}, place:p}).filter(r => !unavailable(r));
        if (near.length) { list = [first, {...near[0], comparisonPlace:p}, ...rows.filter(r => !unavailable(r))].slice(0, 3); break; }
      }
    }
    if (!panel) return list;

    const repeats = card => !card.reason && numbers(card.value).some(n => panel.some(q => same(n, q) || q.chart && Math.abs(q.value).toFixed(n.decimals) === Math.abs(n.value).toFixed(n.decimals)));
    const pool = (spare || []).filter(c => !repeats(c) && !unavailable(c)), out = [];
    if (list.some(repeats) && pool.length && pool.every(c => c.whole)) return pool.slice(0, 3);

    const twin = c => out.some(o => o.value === c.value && o.label === c.label && (o.comparisonPlace?.id || '') === (c.comparisonPlace?.id || ''));
    for (const card of list) {
      if (!repeats(card)) { if (!twin(card)) out.push(card); continue; }

      while (pool.length && twin(pool[0])) pool.shift();
      const at = pool.findIndex(c => c.group === card.label), next = at >= 0 ? pool.splice(at, 1)[0] : pool.shift();
      if (next && !twin(next)) out.push({...next, replaces:card.label});
    }

    while (out.length < 3 && pool.length) { const next = pool.shift(); if (!twin(next)) out.push(next); }
    return out;
  }


  const pct = n => Number(n.toFixed(1)) + '%', signed = n => (n > 0 ? '+' : '') + pct(n);
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const millions = n => (n / 1e6).toFixed(1) + ' million';
  function spareCard(label, value, measure, sel, extra = {}) {
    const m = M(), r = m.recordFor(measure);
    return {label, value, measure, desk:r?.desk || '', selection:sel, scope:extra.scope || r?.label || label,
      period:extra.period || m.periodPhrase(measure, sel, 'card') || '', ...extra};
  }
  function spares(story, page, place) {
    const read = (p, s) => window.atlasReadings({page:{...page, ...s, place:p.id}, place:p});
    const stateOf = p => p.kind === 'county' ? {id:p.id.slice(0, 2), kind:'state', name:M().pinPhrase({id:p.id.slice(0, 2)}, 'name')} : null;
    const us = {id:'US', kind:'nation', name:'United States'};
    const wider = p => [stateOf(p), p.id === 'US' ? null : us].filter(Boolean);
    const sec = id => window.ATLAS_FAMILY_SECURITY.find(t => t.id === id);
    const table = id => [...window.ATLAS_SURVEYS.tables, ...window.ATLAS_DISTRIBUTIONS.tables].find(t => t.id === id);
    const years = t => ({tableYear:t});
    const ctx = window.ATLAS_CONTEXT, inv = window.ATLAS_INVESTIGATIONS;
    const other = (s, fn) => fn(s);
    switch (story) {
      case 'groceries': return [...window.ATLAS_MEAL_AFFORDABILITY.readings(place, 'snap').slice(1), ...window.ATLAS_MEAL_AFFORDABILITY.readings(place, 'income').slice(1), ...read(place, {view:'story', story:'oct-prices'}).slice(0, 1)];
      case 'food-year': case 'oct-prices': {
        const all = window.ATLAS_SERIES.series.find(x => x.id === 'cpi-groceries').observations.filter(r => Number.isFinite(r[1]));
        const first = all.find(r => r[0] === '2019-01') || all[0], last = all.at(-1);
        return story === 'food-year' ? [spareCard('Grocery basket since ' + first[0].slice(0, 4), money(100 * last[1] / first[1]), 'cpi-groceries.basket100', {start:first[0], end:last[0]}, {start:first[0], end:last[0], points:all.filter(r => r[0] >= first[0]).map(([k, v]) => [k, 100 * v / first[1]])})] :
          read(place, {view:'story', story:'food-year'}).slice(0, 1);
      }
      case 'prices': {

        const p = M().recordFor('cpi-all.change').period({view:'story', story:'food-year'});
        const pay = new Map(window.ATLAS_SERIES.checkoutSeries.find(x => x.id === 'hourly-pay').observations), cpi = new Map(window.ATLAS_SERIES.series.find(x => x.id === 'cpi-all').observations);
        const g = p && 100 * ((pay.get(p.end) / pay.get(p.start)) / (cpi.get(p.end) / cpi.get(p.start)) - 1);
        const sel = p ? {priceId:'cpi-all', start:p.start, end:p.end} : {};

        return [...(finite(g) ? [spareCard('Pay buying power, twelve months', signed(g), 'monthly-buying-power.change', sel, {desk:'monthly-buying-power', start:p.start, end:p.end, priceId:'cpi-all', whole:true})] : []),
          ...read(place, {view:'story', story:'food-year'}).slice(0, 1).map(c => ({...c, whole:true}))];
      }
      case 'gas': {
        const s = window.ATLAS_PUMP_SERIES, area = window.ATLAS_PUMP_PRICES.priceArea(place), values = area?.row?.prices;
        if (!s || !Array.isArray(values)) return [];
        const firstIndex = values.findIndex(Number.isFinite);
        if (firstIndex < 0) return [];
        const month = window.ATLAS_STORIES.date(s.months[firstIndex]);
        return firstIndex < 0 ? [] : [spareCard('Price in ' + month, '$' + values[firstIndex].toFixed(2), 'pump-prices.gallon', {pumpStart:s.months[firstIndex], pumpEnd:s.months[firstIndex]}, {period:month})];
      }
      case 'burden': {

        const food = window.ATLAS_FOOD_BUDGETS, y = food.years[0], rows = food.table.rows.filter(r => r[0] === y && r[1] === 'All food'), col = page.foodDenominator === 'spending' ? 6 : 7;
        return [0, 2, 4].map(i => spareCard(rows[i][2] + ' in ' + y, pct(rows[i][col]), food.table.id + '.table', {tableYear:y}, {period:String(y), group:rows[i][2]}));
      }
      case 'food-budget-shares': {
        const food = window.ATLAS_FOOD_BUDGETS, y = food.years[0], rows = food.table.rows.filter(r => r[0] === y && r[1] === 'All food');
        const g = food.years.at(-1), groceries = food.table.rows.filter(r => r[0] === g && r[1] === 'Groceries');
        return [...[0, 2, 4].map(i => spareCard(rows[i][2] + ' in ' + y, pct(rows[i][6]), food.table.id + '.table', {tableYear:y}, {period:String(y), group:rows[i][2]})),
          ...[0, 4].map(i => spareCard(groceries[i][2] + ' · groceries only', pct(groceries[i][6]), food.table.id + '.table', {tableYear:g}, {period:String(g)}))];
      }
      case 'wealth': {
        const rows = inv.desks.editorials.find(t => t.id === 'wealth-generations').rows;
        return [...rows.map(r => spareCard('Share of all U.S. wealth', '$' + r[3].toFixed(2) + ' of $100', 'wealth-generations.mean', {generation:r[0]}, {period:r[1]})),
          spareCard('Share of U.S. households', pct(rows[1][4]), 'wealth-generations.mean', {generation:rows[1][0]}, {period:rows[1][1]})];
      }
      case 'middle': case 'service': {
        const rows = inv.desks.editorials.find(t => t.id === 'age35-study').rows;
        const fed = inv.desks.editorials.find(t => t.id === 'wealth-generations').rows[1];
        const owe = rows.map((r, i) => spareCard('Owed more than they owned', pct(r[3]), 'age35-study.median', {cohort:i}, {period:'Age 35 · born ' + window.ATLAS_STORIES.stories.middle[2]().born[i]}));
        const median = rows.map((r, i) => spareCard('Middle household net worth', money(r[1]), 'age35-study.median', {cohort:i}, {period:'Age 35 · born ' + window.ATLAS_STORIES.stories.middle[2]().born[i]}));
        const average = spareCard('Fed average, includes adult Gen Z', money(fed[2]), 'wealth-generations.mean', {generation:fed[0]}, {period:fed[1]});
        return story === 'middle' ? [average, ...owe] : [...median, ...owe];
      }
      case 'stocks': {
        const g = window.ATLAS_STORIES.stories.stocks[2]().stockGains;

        const url = M().recordFor('stock-ownership.holdings-change').source.url;
        return [spareCard('Rise in holdings · highest tenth', money(g.top), 'stock-ownership.holdings-change', {}, {desk:'', sourceUrl:url}), spareCard('Rise in holdings · lower-income half', money(g.lower), 'stock-ownership.holdings-change', {}, {desk:'', sourceUrl:url})];
      }
      case 'mobility': return [...(place.kind === 'county' ? read(place, {view:'story', story:'local-mobility'}).slice(0, 1) : []), ...read(us, {view:'story', story:'local-mobility'}).slice(0, 1).map(c => ({...c, comparisonPlace:us}))];
      case 'income': {
        const d = window.ATLAS_PLACE_INCOME, r = d.places[place.id]?.[0], y = d.years[0];
        return [Number.isFinite(r?.[0]) ? spareCard('Middle household in ' + y, money(r[0]), 'place-income.median', {incomeYear:y}, {period:String(y)}) : null,
          Number.isFinite(r?.[3]) ? spareCard('In poverty in ' + y, pct(r[3]), 'place-income.poverty-all', {incomeYear:y}, {period:String(y)}) : null].filter(Boolean);
      }
      case 'renters-kids': {
        const c = window.ATLAS_SURVEYS.incomeCube.cells;
        return [['Owners with children', '*/1/1'], ['All U.S. households', '*/*/*']].filter(([, k]) => c[k]).map(([label, k]) => spareCard(label, money(c[k][0]), 'asec-cross.median-income', {cube:k.split('/'), regionCell:'*'}, {cube:k.split('/')}));
      }
      case 'age-history': case 'top-wealth': {
        const t = table('scf-age35-history'), a = t.rows[0], b = t.rows.at(-1);
        return story === 'top-wealth' ? [spareCard('Middle family', money(b[1]), t.id + '.table', {tableYear:b[0]}, {period:b[0]}), spareCard('90th percentile', money(b[2]), t.id + '.table', {tableYear:b[0]}, {period:b[0]}), spareCard('Owed more than they owned', pct(b[3]), t.id + '.table', {tableYear:b[0]}, {period:b[0]})] :
          [spareCard('90th percentile in ' + a[0], money(a[2]), t.id + '.table', {tableYear:a[0]}, {period:a[0]}), spareCard('Richest tenth’s share', pct(b[6]), t.id + '.table', {tableYear:b[0]}, {period:b[0]}),

            spareCard('Average wealth', money(b[5]), t.id + '.table', {tableYear:b[0]}, {period:b[0] + ', ' + M().dollarPhrase(t.id + '.table')}), spareCard('Owed more than they owned', pct(b[3]), t.id + '.table', {tableYear:b[0]}, {period:b[0]})];
      }
      case 'income-prices': {
        const series = window.ATLAS_SERIES.incomePrices, y = series[0].observations[0][0];
        return [0, 2, 4].map(i => spareCard(['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'][i] + ' in ' + y, signed(series[i].observations[0][1]), 'inflation-fifths.rate', {tableYear:y}, {period:String(y), group:['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'][i]}));
      }
      case 'retirement-income': {
        const t = sec('social-security-income'), r = t.rows.find(x => x[0] === 'Reference person 65 or older');
        return [spareCard('Households getting half or more', millions(r[4]), t.id + '.table', {}, {period:String(t.year)})];
      }
      case 'child-poverty': {
        const t = sec('child-poverty-work');
        return [spareCard('Children with a full-time worker', millions(t.rows[1][1]), t.id + '.table', {}, {period:String(t.year)}), spareCard('Children without one', millions(t.rows[2][1]), t.id + '.table', {}, {period:String(t.year)})];
      }
      case 'worker-insurance': {
        const t = sec('insurance-employer-size');
        return t.rows.slice(1).map(r => spareCard('Uninsured · ' + r[0].toLowerCase(), millions(r[2]), t.id + '.table', {}, {period:String(t.year)}));
      }
      case 'wealth-cash': {
        const t = sec('wealth-and-cash'), r = t.rows[0];

        const young = t.rows.find(x => x[0] === 'Reference person aged 30–39');
        return [spareCard('All families under $5,000 in bank', pct(r[3]), t.id + '.table', {}, {period:String(t.year)}),
          ...(young ? [spareCard('Under $5,000 in bank · aged 30–39', pct(young[3]), t.id + '.table', {}, {period:String(t.year)})] : [])];
      }
      case 'asec-parent-home': {
        const t = table('asec-parents-age25-34'), y = Math.max(...t.rows.map(r => r[0])), h = table('asec-parent-home-history').rows[0];
        return [...['Employed', 'Unemployed'].map(g => t.rows.find(r => r[0] === y && r[1] === g)).filter(Boolean).map(r => spareCard('With a parent · ' + r[1].toLowerCase(), pct(r[6]), t.id + '.table', {parentWorkGroup:r[1].toLowerCase(), tableYear:y}, {period:String(y)})),
          spareCard('Child of householder in ' + h[0], pct(h[3]), 'asec-parent-home-history.table', {tableYear:h[0]}, {period:String(h[0])})];
      }
      case 'ownership-age': {
        const s = window.ATLAS_HOUSING.ageKey(page), others = ['2', '3'].filter(k => k !== String(s));
        return others.flatMap(k => read(place, {view:'story', story:'ownership-age', ownershipAge:k}).slice(1, 2).map(c => ({...c, label:c.label + ' · ' + window.ATLAS_OWNERSHIP_AGE.ages[+k], selection:{ownershipAge:k}})));
      }
      case 'living-with-parents': return wider(place).flatMap(p => read(p, {view:'story', story:'living-with-parents'}).slice(1, 2).map(c => ({...c, comparisonPlace:p})));
      case 'tenure-cash': return read(place, {view:'story', story:'tenure-cash'}).slice(0, 2).map(c => {
        const [y, v] = c.bars[0];
        return {...c, label:c.label + ' in ' + y, value:/\$/.test(c.value) ? money(v) : pct(v), period:String(y)};
      });
      case 'home-entry': {
        const e = window.ATLAS_HOME_ENTRY, end = +page.buyerEnd && e.years.includes(+page.buyerEnd) ? +page.buyerEnd : e.years.at(-1), a = e.annual[end];
        return [spareCard('New-home price', money(a.price), 'home-entry-scenario.table', {}, {period:String(end)}), spareCard('20% down payment', money(a.downPayment), 'home-entry-scenario.table', {}, {period:String(end)}), spareCard('Median household income', money(a.medianIncome), 'home-entry-scenario.income', {}, {period:String(end)})];
      }
      case 'down-payment-help': {
        const t = window.ATLAS_DISTRIBUTIONS.tables.find(x => x.id === 'shed-home-funding-2015') || table('shed-home-funding-2015');
        const r = t.rows.find(x => x[0] === 'Loan or gift from family/friends');
        return [spareCard('Family help · all owners under 35', pct(r[1]), t.id + '.table', {}, {period:String(t.year || 2015)}), spareCard('Family help · owners of all ages', pct(r[2]), t.id + '.table', {}, {period:String(t.year || 2015)})];
      }
      case 'local-earnings': {
        const pay = window.ATLAS_RENT_RECEIPTS.local.places[place.id]?.pay?.[1], later = M().periodPhrase('local-pay.median', {surveyPeriod:1});
        const groups = [1, 2].filter(i => Number.isFinite(pay?.[i]?.value) && pay[i].moe <= .3 * pay[i].value).map(i => spareCard('Median pay · ' + window.ATLAS_RENT_RECEIPTS.local.groups[i].toLowerCase(), money(pay[i].value), 'local-pay.median', {payGroup:String(i), surveyPeriod:1}, {period:later}));
        return [...groups, ...wider(place).flatMap(p => read(p, {view:'story', story:'local-earnings'}).slice(0, 1).map(c => ({...c, comparisonPlace:p})))];
      }

      case 'rent-groups': {

        const rows = (window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES).places, reliable = window.ATLAS_INVESTIGATIONS.reliableRent;
        const st = stateOf(place);
        if (st && !reliable(rows[place.id]) && reliable(rows[st.id])) return window.ATLAS_PLACE_TOPIC_READINGS.housingCards(st).map(c => ({...c, comparisonPlace:st}));
        return window.ATLAS_PLACE_TOPIC_READINGS.housingCards(place);
      }


      case 'buying': return window.ATLAS_PLACE_TOPIC_READINGS.latestPrices(place);
      case 'local-mobility': return place.id === 'US' ? [] : read(us, {view:'story', story:'local-mobility'}).slice(0, 1).map(c => ({...c, comparisonPlace:us}));
      case 'distribution': if (page.layer === 'bea-distribution') {

        const bea = window.ATLAS_CONTEXT.bea, y = bea.state_years.at(-1), shares = bea.national_income_share_pct[y];
        return [['Middle fifth', shares.personal_income['40-60%']], ['Highest fifth', shares.personal_income['80-100%']], ['Lowest fifth', shares.personal_income['0-20%']]]
          .filter(([, v]) => Number.isFinite(v)).map(([label, v]) => spareCard(label, pct(v), 'bea-distribution.share', {}, {desk:'bea-distribution', period:String(y), comparisonPlace:us, share:v}));
      }
      return [...(place.id === 'US' ? [...read(us, {view:'story', story:'distribution', layer:'bea-distribution'}).map(c => ({...c, selection:{layer:'bea-distribution'}})),
          ...read(us, {view:'story', story:'distribution', layer:'place-income-fifths'}).map(c => ({...c, selection:{layer:'place-income-fifths'}}))] : []), ...wider(place).map(p => ({p, c:read(p, {view:'story', story:'distribution'}).at(-1)})).filter(x => x.c && !unavailable(x.c)).map(({p, c}) => ({...c, comparisonPlace:p}))];
      case 'shared-growth': case 'buying-power': case 'group-inflation': {

        const shown = window.ATLAS_INVESTIGATIONS.periodFor(page, story === 'group-inflation' ? 'group-prices' : story === 'shared-growth' ? 'income-vs-prices.share-of-gain' : 'income-vs-prices.buying-power');
        const span = story === 'group-inflation' ? (shown === '2000-2024' ? '2019-2024' : '2000-2024') : (shown === '1967-2024' ? '2019-2024' : '1967-2024');

        return read(place, {view:'story', story, comparison:span}).map(c => ({...c, label:c.label + ', ' + span.replace('-', '–'), group:c.label, whole:true, selection:{comparison:span}}));
      }
      case 'spending-mix': {
        const rows = ctx.income.consumer_expenditure.filter(r => r.classification === 'income_fifth'), y = Math.max(...rows.map(r => r.year));
        return ['bottom fifth', 'top fifth'].map(g => rows.find(r => r.year === y && r.group === g)).map((r, i) => spareCard((i ? 'Highest' : 'Lowest') + ' fifth · housing only', pct(r.housing_pct_of_total_spending), 'spending-patterns.share', {}, {period:String(y)}));
      }
      case 'parent-wealth-odds': {
        const t = table('psid-parent-wealth-mobility');
        return [[0, 1, 'Parents in lowest fifth · child in lowest'], [4, 1, 'Parents in highest fifth · child in lowest'], [2, 3, 'Parents in middle fifth · child in middle'], [4, 4, 'Parents in highest fifth · child in fourth']]
          .map(([r, c, label]) => spareCard(label, pct(t.rows[r][c]), t.id + '.table', {}, {}));
      }
      case 'cohort-distribution': {


        const d = window.ATLAS_COHORT_WEALTH, key = ['median', 'mean', 'ownerPct', 'negativePct', 'topShare'].includes(page.wealthMetric) ? page.wealthMetric : 'median';
        const name = {median:'Median wealth', mean:'Average wealth', ownerPct:'Owned their home', negativePct:'Owed more than they owned', topShare:'Richest tenth’s share'}[key];
        const shown = d.groups.find(x => x.id === page.incomeFifth)?.id || 'all';
        return [['q1', 'lowest income fifth'], ['q5', 'highest income fifth'], ['q3', 'middle income fifth']].filter(([id]) => id !== shown).slice(0, 2).map(([id, words]) => {
          const g = d.groups.find(x => x.id === id), v = g.later[key].estimate;
          return spareCard(name + ' · ' + words, ['median', 'mean'].includes(key) ? money(v) : pct(v), 'scf-cohort-wealth.table', {}, {period:String(d.years[1])});
        });
      }
      case 'compare-fifths': {
        const t = table('asec-income-fifths-2025'), r = t.rows[4];

        const d = window.ATLAS_ASEC_DISTRIBUTION, u = d.universes[page.rankUniverse === 'thirties' ? 'age30to39' : 'all'], g = u.groups[Math.max(0, ['q1', 'q2', 'q3', 'q4', 'q5'].indexOf(page.incomeFifth))];
        return [spareCard('Highest fifth starts at', money(Number(String(r[1]).split(' ')[0].replace(/,/g, ''))), t.id + '.table', {}, {}), spareCard('Highest fifth · owners', pct(r[4]), t.id + '.table', {}, {}),
          spareCard('Average income in this fifth', money(g.meanIncome), u.tableId + '.table', {}, {}), spareCard('Rented their home', pct(g.renterPct), u.tableId + '.table', {}, {})];
      }
      case 'joint-saving': {

        const j = window.ATLAS_JOINT_DISTRIBUTION, i = Math.max(0, ['q1', 'q2', 'q3', 'q4', 'q5'].indexOf(page.incomeFifth)), y = j.years.includes(+page.savingYear) ? +page.savingYear : j.year, y0 = j.years[0];
        const fifth = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'][i];
        return [...(y0 !== y ? [spareCard('Saving rate in ' + y0 + ' · ' + fifth.toLowerCase(), pct(j.savingRates[y0].quintiles[i]), 'joint-saving-rates.table', {tableYear:y0}, {period:String(y0)})] : []),
          spareCard('Saving rate · lowest tenth', pct(j.savingRates[y].deciles[0]), 'joint-saving-rates.table', {tableYear:y}, {period:String(y)}),
          spareCard('Saving rate · highest tenth', pct(j.savingRates[y].deciles.at(-1)), 'joint-saving-rates.table', {tableYear:y}, {period:String(y)})];
      }

      case 'housing-cost-history': return ['ownership'].flatMap(k => read(place, {view:'story', story, housingMeasure:k}).slice(-1).map(c => ({...c, selection:{housingMeasure:k}})));
      case 'basic-costs': {
        const b = window.ATLAS_BASIC_NEEDS && place.kind === 'county' ? window.ATLAS_BASIC_NEEDS.forPlace(place.id, ['adult', 'parent', 'preschool', 'family'].includes(page.budgetProfile) ? page.budgetProfile : 'adult', {foodPlan:page.budgetFood === 'thrifty' ? 'thrifty' : 'low-cost', includeCare:['parent', 'preschool', 'family'].includes(page.budgetProfile) && page.budgetCare !== false && page.budgetCare !== 'false'}) : null;
        if (!b?.available) return [];
        const part = id => id === 'taxes' ? b.taxes : b.parts.find(x => x.id === id);

        return [['food', 'Food each month'], ['transport', 'Transportation each month'], ['health-premium', 'Health premium each month']].filter(([id]) => part(id)).map(([id, label]) => spareCard(label, money(part(id).dollars ?? part(id).monthly), 'basic-costs.part-' + id, {}, {}));
      }
      case 'local-fifth-means': return read(place, {view:'story', story:'distribution'}).slice(0, 1);

      case 'childcare-prices': return [];
      default: return [];
    }
  }


  function rentComposition(place) {
    const bands = window.ATLAS_RENT_RECEIPTS?.local?.places?.[place.id]?.rent?.[1];
    if (!bands || bands.length !== 5) return {text:'This place has no income-group counts in the survey.'};
    if (bands.some(b => !finite(b?.num) || !finite(b?.den))) return {text:'One income group has no count for this place, so the split is not shown.'};
    const sum = (list, key) => list.reduce((t, b) => t + b[key], 0);
    const den = sum(bands, 'den'), num = sum(bands, 'num'), low = bands.slice(0, 3);

    const why = window.ATLAS_INVESTIGATIONS?.rentWithheld((window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES)?.places?.[place.id]);
    if (why || !(den > 0)) return {text:{margin:'The survey’s margin is too wide to split renter households by income here.',
      unpublished:'The Census Bureau does not publish the figure needed to split renter households by income here.'}[why] || 'Too few renter households were surveyed to split them by income here.'};
    if (!(num > 0)) return {text:'The survey estimated no renter households here paying 30% or more, so there is no split by income.'};





    if (!compositionSupported(place)) return {text:compositionWithheld, withheld:true};
    const share = Math.round(100 * sum(low, 'den') / den), burdened = Math.round(100 * sum(low, 'num') / num);

    return {share, burdened, text:'Households earning under $50,000 were about ' + share + ' in 100 eligible renter households but ' + burdened + ' in 100 of those paying at least 30%.'};
  }
  const compositionWithheld = 'The survey cannot reliably tell us which income groups made up the renters paying that much here.';
  const compositionMethods = ['replicates', 'proportion', 'ratio'];
  function compositionSupported(place) {
    const row = window.ATLAS_RENT_COMPOSITION?.places?.[place.id];
    if (!row) return false;
    return ['eligible', 'burdened'].every(k => compositionMethods.includes(row[k]?.[2]) && finite(row[k][1]) && row[k][1] <= 10);
  }



  const adjacentFacts = {
    groceries:[], gas:[], fed:[], 'retirement-income':[], 'child-poverty':[], 'worker-insurance':[],
    'renters-kids':[], income:[], wealth:['liquidity'], middle:[], service:[], 'age-history':[],
    'wealth-cash':[], 'top-wealth':[], burden:['spending'], 'income-prices':['groupPrices'],
    prices:['comparison'], 'oct-prices':['comparison'], 'food-year':[], 'rent-prices':[], housing:[]
  };

  const isLine = c => !!c && c.kind !== 'bars' && c.kind !== 'columns' && c.kind !== 'dots' && c.kind !== 'intervals' && c.kind !== 'strip' && c.kind !== 'parts' && c.kind !== 'pairs' && !c.html;


  function periodOrder(story, p, page) {
    if (!['shared-growth', 'buying-power', 'group-inflation'].includes(story)) return '';
    const inv = window.ATLAS_INVESTIGATIONS, shown = inv.periodFor(page, story === 'group-inflation' ? 'group-prices' : story === 'shared-growth' ? 'income-vs-prices.share-of-gain' : 'income-vs-prices.buying-power');
    const other = story === 'group-inflation' ? (shown === '2000-2024' ? '2019-2024' : '2000-2024') : (shown === '1967-2024' ? '2019-2024' : '1967-2024');
    const order = span => {
      const rows = window.atlasReadings({page:{...page, view:'story', story, place:p.id, comparison:span}, place:p});
      const value = label => { const text = String(rows.find(r => r.label === label)?.value || '').replace(/[^\d.-]/g, ''); return text ? Number(text) : NaN; };
      const low = value('Lowest fifth'), high = value('Highest fifth');
      return finite(low) && finite(high) ? Math.sign(high - low) : 0;
    };
    const a = order(shown), b = order(other);
    if (!a || !b) return '';
    const spans = shown.replace('-', '–') + ' and ' + other.replace('-', '–');
    return a !== b ? 'The order of the lowest and highest fifths reverses between ' + spans + '.' : 'The lowest and highest fifths keep the same order in ' + spans + '.';
  }




  function periodControl(story, place, answer, page) {
    const m = M(), record = answer?.measure ? m.recordFor(answer.measure) : null;
    const set = record?.periods?.(answer.selection || {}, place);
    if (!set || !Array.isArray(set.options) || set.options.length < 2) return null;
    if (set.mode !== 'one') return {...set, story, measure:answer.measure};
    const c = m.chosen({...(page || {}), view:'story', story}), shown = set.value;
    const others = set.options.filter(([k]) => String(k) !== String(shown));
    const reasons = others.map(([k]) => refusal(set, shown, k));
    const allowed = [...others.filter((o, i) => !reasons[i]), ...(fixedPeriods.has(story) ? (moreCompare[story]?.(place) || []) : [])];
    return {...set, story, measure:answer.measure, fixed:fixedPeriods.has(story), allowed, refused:allowed.length ? '' : reasons.find(Boolean) || '',
      compare:allowed.some(([k]) => String(k) === String(c.compare)) ? allowed.find(([k]) => String(k) === String(c.compare))[0] : ''};
  }


  function refusal(set, a, b) {
    const x = set.span?.(a), y = set.span?.(b);
    if (x && y && x.type === 'pooled-5-year' && y.type === 'pooled-5-year' && x.start <= y.end && y.start <= x.end) {
      const from = Math.max(x.start, y.start), to = Math.min(x.end, y.end);
      return 'These two five-year surveys share ' + (from === to ? 'the year ' + from : 'the years ' + from + ' to ' + to) + '. The Census Bureau advises against comparing them.';
    }
    return set.noCompare?.(a, b) || '';
  }













  function beyondMargin(a, b, {diffMoe, missingIsZero} = {}) {
    const side = x => finite(x?.moe) ? x.moe : missingIsZero ? 0 : NaN;
    const limit = finite(diffMoe) ? diffMoe : Math.hypot(side(a), side(b));
    return finite(limit) ? Math.abs(b.value - a.value) > limit : null;
  }
  function shareDirection(a, b, diffMoe) {
    if (beyondMargin(a, b, {diffMoe}) === false) return 'Too close to call a change.';
    const x = Number(a.value.toFixed(1)), y = Number(b.value.toFixed(1));
    return x === y ? 'The two shares are the same.' : 'The share went ' + (y > x ? 'up' : 'down') + '.';
  }
  function periodCompare(control, place) {

    if (!control || control.mode !== 'one' || !control.compare || control.answerCompares || control.fixed) return '';
    const m = M(), order = k => control.options.findIndex(([x]) => String(x) === String(k));
    const [k0, k1] = [control.value, control.compare].sort((x, y) => order(x) - order(y));
    const name = k => m.spanWords(control.options[order(k)][1]);
    const [a, b] = [k0, k1].map(k => control.at(place, k));
    const missing = [[k0, a], [k1, b]].find(([, x]) => !x || !finite(x.value));

    if (missing) return {margin:'The survey’s margin is too wide to give a reliable figure for ', empty:'Too few households were surveyed to give a figure for ',
      unpublished:'The source does not publish this figure for '}[control.why?.(place, missing[0]) || 'unpublished'] + m.pinPhrase(place, 'for') + ' in ' + name(missing[0]) + ', so the two cannot be compared.';
    const money = control.format === 'money', show = x => money ? '$' + Math.round(x).toLocaleString('en-US') : x.toFixed(1) + '%';
    const lead = capital(control.name) + ': ' + show(a.value) + ' in ' + name(k0) + ', ' + show(b.value) + ' in ' + name(k1) + '.';



    const shownA = money ? Math.round(a.value) : Number(a.value.toFixed(1)), shownB = money ? Math.round(b.value) : Number(b.value.toFixed(1));
    const close = beyondMargin(a, b) === false;
    const record = m.recordFor(control.measure), dollarYear = record?.dollarYear;
    const dollars = !money ? '' : dollarYear === 'nominal' ? ' Neither amount is adjusted for inflation.' : finite(dollarYear) ? ' Both amounts are in ' + dollarYear + ' dollars.' : dollarYear === 'real' ? ' Both amounts are adjusted for inflation.' : '';



    if (!money) return lead + ' ' + changeSentence({value:a.value, moe:a.moe}, {value:b.value, moe:b.moe}, {diffMoe:control.diffMoe?.(place, k0, k1)});
    if (close) return lead + ' ' + withinMargin + dollars;
    if (shownA === shownB) return lead + ' The two amounts are the same.' + dollars;
    const d = shownB - shownA;
    return lead + ' That is $' + Math.abs(d).toLocaleString('en-US') + (d > 0 ? ' more' : ' less') + ' in ' + name(k1) + '.' + dollars;
  }
  function view(story, place, page) {
    const stories = window.ATLAS_STORIES.stories, inv = window.ATLAS_INVESTIGATIONS, household = window.ATLAS_HOUSEHOLD_READER;

    const places = (window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES)?.places || {};
    const p = place, a = stories[story][2]({place:p, geo:places[p.id], selection:page});
    const facts = inv.facts(story, p, page), first = a.primary, adjacent = adjacentFacts[story];
    const rest = facts.filter(f => f.key !== first?.key && (!adjacent || adjacent.includes(f.key)));
    const own = Object.hasOwn(household.titles, story), local = story === 'housing';
    const groceries = story === 'groceries', gas = story === 'gas';
    const answer = answerMeasure(story, page, a, p);
    const period = periodControl(story, p, answer, page), compare = periodCompare(period, p);


    const changeLayer = page?.layer && window.ATLAS_FRAMES ? inv.mapMeasures(inv.deck(), page).find(m => m.id === page.layer) : null;
    const changeLead = changeLayer && window.ATLAS_FRAMES.isChange(changeLayer.measure) && answer.measure !== changeLayer.measure ?
      window.ATLAS_FRAMES.changeLead({story, place:p, page, answerMeasure:answer.measure, layer:changeLayer}) : null;


    const twinId = window.ATLAS_MAP_DEFAULTS?.sameQuantity?.[story], twin = twinId && page?.layer === twinId ? (changeLayer || inv.mapMeasures(inv.deck(), page).find(m => m.id === twinId)) : null;
    const twinValue = twin ? twin.value?.(p.kind === 'nation' ? 'US' : twin.scope === 'state' ? p.id.slice(0, 2) : p.id) : null;
    const twinSource = twin ? M().recordFor(twin.measure)?.source?.short || String(M().recordFor(twin.measure)?.source?.name || '').split(/, | · /).at(-1) : '';

    const twinPlace = !twin || p.kind === 'nation' ? '' : ' for ' + M().placePhrase(twin.measure, p, page, 'card');
    const mapTwin = finite(twinValue) && twinSource ? 'The map’s ' + twin.format(twinValue) + ' differs: it is the ' + twinSource + ' figure' + twinPlace + ', ' + M().periodPhrase(twin.measure, page, 'short') + '.' : '';
    const parts = own ? household.bodyParts(story, p, page) : {breakdown:'', time:'', note:'', comparison:null};
    let lead = a.answer, context = a.context || '', comparison = own ? parts.comparison : first?.chart || a.chart, next = '';
    if (first) { lead = first.body; context = first.foot || ''; }
    if (groceries) { const f = window.ATLAS_MEAL_AFFORDABILITY.answer(p, page.foodMode); lead = f.lead; context = f.detail; comparison = f.comparison || null; }
    if (gas) { const t = window.ATLAS_PUMP_PRICES.answer(p, page); lead = t.lead; context = t.detail; comparison = t.comparison; }


    const account = accountFor(story, p, page);
    let breakdownChart = null;
    if (local && account) { breakdownChart = account.noIncomeSplit ? null : a.bands || null; comparison = account.figure || null; }


    else if (account) { breakdownChart = 'breakdownChart' in account ? account.breakdownChart : comparison; comparison = account.figure || null; }
    else if (local) { next = rentComposition(p).text || ''; comparison = a.bands || null; }
    const split = splitAnswer(lead, context);

    const span = c => { const v = c.values || [], a = v[0]?.[0], b = v.at(-1)?.[0]; if (a == null || b == null) return '';
      return /^\d{4}-\d{2}$/.test(a) ? M().monthSpan('monthly', a, b).card : a === b ? String(a) : a + '–' + b; };

    const timeChart = isLine(comparison) && !comparison.answerLine ? {...comparison, when:comparison.when || span(comparison)} : null;
    if (timeChart) comparison = a.pairChart || null;


    const drawn = chartNumbers(comparison);
    const repeatsChart = text => { const found = numbers(text);
      return found.length > 0 && drawn.length > 0 && found.every(n => drawn.some(d => same(n, d))) && drawn.every(d => found.some(n => same(n, d))); };

    const order = periodOrder(story, p, page);
    const all = [...(a.points || []), ...split.points], points = all.filter(t => !repeatsChart(t)), moved = all.filter(repeatsChart);
    const room = Math.max(1, 3 - ((comparison?.values?.length || 0) >= 4 ? 1 : 0) - (next ? 1 : 0));






    const shownLayer = account?.mapLine && page?.layer ? inv.mapMeasures(inv.deck(), page).find(m => m.id === page.layer) : null;
    const ownMapLine = !!account?.mapLine && !!(typeof account.mapLine === 'function' ? account.mapLine(shownLayer) : account.mapLine);
    const hasLead = !ownMapLine && (!!changeLead?.text || !!mapTwin);
    if (account && hasLead) {







      const n = account.leadMoves || 1, unpin = acc => (acc.leadUnpins || []).reduce((a, k) => ({...a, placement:{...a.placement, [k]:'breakdown'}}), acc);
      const moves = acc => [...Array(n)].reduce(fitMove, unpin(acc));
      if (account.noFigure && account.instead) account.instead = {...account.instead, account:fitMove(moves(account.instead.account))};
      else Object.assign(account, moves(account));
    }
    if (account) {


      const noSplit = !!account.noIncomeSplit, lone = new Set(noSplit ? a.points || [] : []);
      const composition = local && !noSplit ? rentComposition(p).text : '';
      return {a, first, rest, own, local, groceries, gas, answer, period, compare, parts, comparison, timeChart, next:'', order:'', mapTwin:ownMapLine ? '' : mapTwin, margin:null, room, changeLead:ownMapLine ? null : changeLead, account, breakdownChart,
        answerText:account.answer.join(' '), points:[], morePoints:[...(composition ? [composition] : []), ...(order ? [order] : []), ...points.filter(t => !lone.has(t)), ...moved.filter(t => !lone.has(t))]};
    }
    return {a, first, rest, own, local, groceries, gas, answer, period, compare, parts, comparison, timeChart, next, order:hasLead ? '' : order, mapTwin, margin:first?.margin || a.margin, room, changeLead,
      answerText:split.answer, points:hasLead ? [] : points.slice(0, room), morePoints:hasLead ? [...(order ? [order] : []), ...points, ...moved] : [...points.slice(room), ...moved]};
  }


  function chartNumbers(c) {
    const values = c?.values?.map(([, n]) => n).filter(Number.isFinite) || [];


    return values.map(n => ({chart:true, text:String(n), value:Math.abs(n), money:c.format === 'money' || c.format === 'dollars2' || !!c.cents || !!c.money, decimals:String(n).includes('.') ? String(n).split('.')[1].length : 0}));
  }
  function panelNumbers(v) {
    const acc = v.account ? accountTexts(v.account).join(' ') : '';
    const texts = [v.changeLead?.numbers, v.answerText, acc, v.mapTwin, v.next, ...v.points, v.comparison?.html ? String(v.comparison.html).replace(/<[^>]+>/g, ' ') : ''].join(' ');
    return [...numbers(texts), ...chartNumbers(v.comparison)];
  }



  const changeLinks = {'living-with-parents':['asec-parent-home'], 'asec-parent-home':['living-with-parents']};
  function followChange(from, to, place) {
    if (!changeLinks[from]?.includes(to)) return '';
    const m = M(), stories = window.ATLAS_STORIES.stories, target = answerMeasure(to, {}, stories[to]?.[2]({place, selection:{}})).measure;
    const record = m.recordFor(target);
    if (!record) return '';

    const raw = m.peoplePhrase(target, {}), people = /\bselected\b/.test(raw || '') ? '' : raw, where = m.placePhrase(target, place, {}, 'card');
    const named = people && where && people.startsWith(where);
    const label = record.label[0].toLowerCase() + record.label.slice(1);
    const text = 'Changes the measure: ' + label + (people ? '. ' + people + (named || !where ? '' : ', ' + where) : where ? ', ' + where : '');
    return text.endsWith('.') ? text : text + '.';
  }


  function followDollars(from, to, place, page) {
    const m = M(), stories = window.ATLAS_STORIES.stories;
    if (!stories[from] || !stories[to]) return '';
    const side = (story, sel) => answerMeasure(story, sel, stories[story][2]({place, selection:sel}));
    const a = side(from, page || {}), b = side(to, {});
    const money = x => x.measure && /\$/.test(m.recordFor(x.measure)?.unit || '');
    if (!money(a) || !money(b)) return '';



    const da = m.mainDollars(a.measure, a.selection), db = m.mainDollars(b.measure, b.selection);
    if (!da || !db || da === db) return '';
    return 'This answer is in ' + da + ' dollars. The next question uses ' + db + ' dollars.';
  }








  const topicAccount = id => (p, page) => window.ATLAS_TOPIC_ACCOUNTS?.[id]?.(p, page || {}) || null;
  const accounts = {housing:(p, page) => window.ATLAS_PLACE_TOPIC_READINGS?.rentAccount?.(p, page) || null,
    'rent-groups':topicAccount('rent-groups'), 'rent-prices':topicAccount('rent-prices'), 'home-entry':topicAccount('home-entry'), 'basic-costs':topicAccount('basic-costs')};

  const accountOf = id => accounts[id] || (window.ATLAS_TOPIC_ACCOUNTS?.[id] ? topicAccount(id) : null);


  const fixedPeriods = new Set(['housing']);


  const moreCompare = {housing:p => window.ATLAS_RENT_HISTORY_VIEW?.compareOptions?.(p) || []};










  const fitMoves = [['notIncluded', 'sources'], ['why', 'breakdown'], ['who', 'breakdown'], ['next', 'more'], ['why30', 'breakdown'], ['figure', 'breakdown']];
  const rentMoves = new Set(['why30', 'figure']);


  function fitMove(acc) {
    if (!acc) return acc;
    let done = acc.placement?.moved || 0;
    const pinned = acc.placement?.pinned || [];
    while (fitMoves[done] && pinned.includes(fitMoves[done][0])) done++;
    const next = fitMoves[done];



    if (next && rentMoves.has(next[0]) && !acc.why30) return acc;
    return next ? {...acc, placement:{...acc.placement, [next[0]]:next[1], moved:done + 1}} : acc;
  }
  function accountFor(story, place, page) {
    return accountOf(story) && place ? accountOf(story)(place, page || {}) : null;
  }


  function accountTexts(acc) {
    if (!acc) return [];

    if (acc.rentPage && acc.noFigure) return [...acc.answer, ...(acc.instead ? [acc.instead.heading, ...accountTexts({...acc.instead.account, next:null})] : []), acc.next?.label || ''].filter(Boolean);
    if (acc.rentPage) return [...acc.rentPage.texts, acc.next?.label || ''].filter(Boolean);
    const f = acc.figure;
    const under = acc.placement?.notIncluded === 'under-answer';
    const cf = acc.changeFigure && acc.placement?.changeFigure !== 'breakdown' ? acc.changeFigure : null;
    const oc = acc.ownChange && acc.placement?.ownChange !== 'breakdown' ? acc.ownChange : null;

    const cfTitle = cf && cf.needsWhatChanged && cf.plainTitle && !(acc.who?.length && acc.placement?.who !== 'breakdown') ? cf.plainTitle : cf?.title;


    const rowTexts = rows => rows.flatMap(r => r.E === undefined ? [r.label, r.text] : [r.label, String(r.E), String(r.L), r.size]);
    const cfTexts = cf && cf.family && !cf.earlierView ? [cf.title, ...(cf.rows.some(r => r.k) ? [cf.note] : []), ...(cf.rows.length ? cf.heads : []), ...rowTexts(cf.rows), cf.longView || '', cf.rows.some(r => r.k) ? cf.dollars : '',
      cf.rent || '', ...cf.sentences.map(x => x[1]), cf.w7 || '', ...(cf.table ? [cf.table.head, cf.note, ...rowTexts(cf.table.rows), cf.dollars, cf.table.contra || ''] : [])] :
      cf ? [cfTitle, cf.scope || '', ...cf.rows.flatMap(r => [r.label, r.from, r.to, r.size]), ...cf.notes] : [];
    const own = [...acc.answer, marginWords(acc.margin), under ? acc.notIncluded : '', acc.source || '', ...cfTexts,
      ...(oc ? [oc.title, oc.levels.from.text, oc.levels.from.when, oc.levels.to.text, oc.levels.to.when, oc.levels.size, oc.note] : []),
      ...(f && acc.placement?.figure !== 'breakdown' ? [f.title, f.subtitle, ...f.labels, ...(f.bracket ? [f.bracket.text] : [])] : []),
      ...(acc.placement?.who === 'breakdown' ? [] : [acc.whoNote || '', ...(acc.who || []), ...(acc.whoLink ? [acc.whoLink.label] : []), acc.whoAfter || '']), ...(acc.why30 && acc.placement?.why30 !== 'breakdown' ? [acc.why30.head, ...acc.why30.text] : []), ...(acc.why && acc.placement?.why !== 'breakdown' ? ['Why it matters', acc.why] : []), acc.placement?.notIncluded === 'answer' ? acc.notIncluded : '', acc.next && acc.placement?.next !== 'more' ? acc.next.label : ''];
    if (acc.noFigure) return [...acc.answer, ...(acc.instead ? [acc.instead.heading, ...accountTexts({...acc.instead.account, next:null})] : []), acc.next && acc.instead?.account?.placement?.next !== 'more' ? acc.next.label : ''].filter(Boolean);
    return own.filter(Boolean);
  }



  function marginWords(m) {
    if (!m || !finite(m.moe) || !finite(m.value) || m.moe <= 2) return '';

    const w = window.ATLAS_MEASURES;
    return 'Our best estimate is ' + (w.edgeShare(Math.round(m.value)) || Math.round(m.value) + ' in 100') + '. The survey puts it ' + w.rangeShare(m.value - m.moe, m.value + m.moe) + '.';
  }








  function partsFigure({title, subtitle, parts, bracket, measure, form}) {
    const words = window.ATLAS_MEASURES, whole = form === 'in100', step = n => whole ? Math.floor(n + .5) : Math.round(n * 10);
    const tail = i => parts.slice(i).reduce((t, x) => t + x.share, 0), back = n => whole ? n : n / 10;
    const shown = parts.map((x, i) => back(step(tail(i)) - (i + 1 < parts.length ? step(tail(i + 1)) : 0)));
    const label = (x, share) => x.label + ': ' + (whole ? share + ' in 100' : words.shareText(share)) + (finite(x.count) ? ' (' + words.countWords(x.count) + ')' : '');
    return {kind:'parts', title, subtitle, measure, note:null, values:parts.map(x => [x.label, x.share]), labels:parts.map((x, i) => label(x, shown[i])),
      bracket:bracket ? {from:bracket.from, share:bracket.share, text:label(bracket, back(step(tail(bracket.from))))} : null};
  }




  function pairsFigure({title, subtitle, rows, measure}) {
    return {kind:'pairs', title, subtitle, measure, rows, values:rows.flatMap(r => r.items.map(x => [r.label + ' ' + x.period, x.value])),
      labels:rows.flatMap(r => [r.label, ...r.items.map(x => x.period + ' ' + x.text)])};
  }









  const withinMargin = 'Little or no change. The difference is within the survey’s margin.';



  function changeLevels(earlier, later, form = 'percent', {diffMoe} = {}) {
    const at = x => finite(x.share) ? x.share : x.value;
    const a = at(earlier), b = at(later), own = typeof form === 'object' && form;
    const shown = own ? own.shown : {percent:x => Number(x.toFixed(1)), in100:x => Math.round(x), money:x => Math.round(x), index:x => Number(x.toFixed(1))}[form];
    const text = own ? own.text : {percent:x => x.toFixed(1) + '%', in100:x => Math.round(x) + ' in 100', money:x => '$' + Math.round(x).toLocaleString('en-US'), index:x => x.toFixed(1)}[form];
    const close = beyondMargin({value:a, moe:earlier.moe}, {value:b, moe:later.moe}, {diffMoe}) === false;
    const x = shown(a), y = shown(b), share = form === 'percent' || form === 'in100';
    let size;
    if (close) size = withinMargin;
    else if (share) {
      const d = Math.round(Math.abs(y - x) * 10) / 10, unit = form === 'in100' ? '1' : '0.1';
      size = d === 0 ? 'Less than ' + unit + ' ' + (b > a ? 'more' : 'fewer') + ' in every 100' : (form === 'percent' ? d.toFixed(1) : d) + ' ' + (y > x ? 'more' : 'fewer') + ' in every 100';
    } else {
      const p = Math.round(100 * (y / x - 1));
      size = p === 0 ? (b > a ? 'Up' : 'Down') + ' less than 1%' : (p > 0 ? 'Up ' : 'Down ') + Math.abs(p) + '%';
    }
    return {from:{text:text(a), when:String(earlier.period)}, to:{text:text(b), when:String(later.period)}, size, close};
  }

  const changeSentence = (earlier, later, opts) => changeLevels(earlier, later, 'percent', opts).size.replace(/\.?$/, '.');
  function thenNowCard({label, measure, desk, scope, earlier, later, source, form, lines}) {
    const r = window.ATLAS_MEASURES.recordFor(measure);
    const levels = changeLevels(earlier, later, form);
    const valueLines = [levels.from.text + ' in ' + levels.from.when, levels.to.text + ' in ' + levels.to.when];
    const span = String(earlier.period).split(' to ')[0] + ' to ' + String(later.period).split(' to ').at(-1);
    return {label, value:valueLines.join(', '), valueLines, levels, scope, period:earlier.period + ' and ' + later.period,
      desk:desk || r?.desk || '', measure, kind:'then-now', close:levels.close,
      lines:[...(lines || []), ...(source ? [source + ' · ' + span] : [])]};
  }

  function mapFooter(page, layer, place) {


    if (!layer || !page?.story || !accountOf(page.story)) return null;
    const acc = accountFor(page.story, place || {id:'US', kind:'nation', name:'United States'}, {...page, view:'story'});

    return acc?.mapFooter && (acc.mapMeasure || acc.measure) === layer.measure ? acc.mapFooter : null;
  }


  function mapLabel(page, layer, place) {
    if (!layer || !page?.story || !accountOf(page.story)) return null;
    const acc = accountFor(page.story, place || {id:'US', kind:'nation', name:'United States'}, {...page, view:'story'});
    return typeof acc?.mapLabel === 'function' ? acc.mapLabel(layer) || null : null;
  }
  window.ATLAS_PANEL = {beyondMargin, mapLabel, periodControl, periodCompare, shareDirection, refusal, accountFor, fitMove, accountTexts, marginWords, partsFigure, pairsFigure, thenNowCard, changeLevels, changeSentence, withinMargin, mapFooter, followDollars, followChange, tagShort, tagHtml, tagSentence, view, panelNumbers, spares, sentences, numbers, same, repeats, answerMeasure, placeFact, periodWords, snapshotLine, kindLine, controlRole, tagFor, chartTitle, splitAnswer, cardFace, cards, unavailable, rentComposition};
})();
