(() => {
  'use strict';
  const finite = Number.isFinite;
  const M = () => window.ATLAS_MEASURES;
  const RELATED = 'Related local measures', AREAS = 'BLS price areas';

  const topics = {


    'buying-power':['STRONG', 'area-groceries-years', ['local-pay']],
    mobility:['STRONG', 'childhood-opportunity', []],
    'spending-mix':['STRONG', 'local-rent-bands', []],
    'child-poverty':['STRONG', 'child-poverty-local', []],
    'compare-fifths':['STRONG', 'fifth-cutoffs', []],
    'food-year':['STRONG', 'area-groceries-year', []],
    'oct-prices':['STRONG', 'area-groceries-month', []],


    'rent-prices':['STRONG', 'area-prices', ['rent-change']],
    'worker-insurance':['STRONG', 'insurance-offer-small', []],
    'group-inflation':['STRONG', 'area-prices-years', []],
    'home-entry':['STRONG', 'home-value-income', []],
    'income-prices':['STRONG', 'area-prices-yearly', []],
    prices:['STRONG', 'area-prices', []]
  };






  const hostRelated = {'local-mobility':['rank-gap', 'opportunity-p75'],
    income:['social-security-households', 'renter-income'], distribution:['dividend-returns']};
  const decided = story => Object.hasOwn(topics, story);

  const layerFor = story => decided(story) ? topics[story][1] : undefined;
  const related = story => decided(story) ? topics[story][2] : hostRelated[story] || [];

  const keeps = (story, id) => !!id && ((decided(story) && topics[story][1] === id) || related(story).includes(id));

  const key = s => (s.view === 'story' && (decided(s.story) || Object.hasOwn(hostRelated, s.story)) ? s.story : '') + '/' + (s.incomeFifth || '');


  const R = (key, label, kind, levels, period, population, unit, dollarYear, source, extra = {}) => ({key, label, kind, geo:{levels}, period, population, unit, dollarYear, source, ...extra});
  const who = (key, label, short = null) => ({key, label, short});
  const src = (name, url, table = null, short = null) => ({name, table, url:url || null, short});
  const span = (type, start, end, label) => ({type, start, end, label});
  const places3 = ['nation', 'state', 'county'], areaLevels = ['nation', 'bls-metro-area', 'census-division'];
  const pooled = text => { const [a, b] = String(text).split('–').map(Number), end = b < 100 ? Math.floor(a / 100) * 100 + b : b; return span('pooled-5-year', a, end, a + '–' + String(end).slice(2)); };


  const months = (a, b) => M().monthSpan('monthly', a, b);
  const shift = (month, n) => { const t = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };



  const cpi = () => window.ATLAS_CPI_ALL_ITEMS_AREAS, food = () => window.ATLAS_AREA_GROCERIES;
  const series = id => window.ATLAS_SERIES?.series?.find(x => x.id === id);
  const areaCode = (data, id) => id === 'US' ? '0000' : data?.countyMetro?.[id] || data?.stateDivision?.[String(id).slice(0, 2)] || null;
  const tables = new Map();
  const table = (code, observations) => { const k = code + ':' + observations.length + ':' + (observations[0]?.[0] || ''); if (!tables.has(k)) tables.set(k, new Map(observations)); return tables.get(k); };
  const allItems = id => { const d = cpi(), code = areaCode(d, id), s = code && d.series[code]; return s ? {code, s, m:table(code, s.observations)} : null; };
  const groceryArea = id => {
    if (id === 'US') { const s = series('cpi-groceries'); return s ? {code:'0000', m:table('us-food', s.observations)} : null; }
    const d = food(), code = areaCode(d, id), a = code && d.areas[code];
    return a ? {code, m:table('food-' + code, a.observations)} : null;
  };


  const published = (m, month) => finite(m.get(month)) ? month : finite(m.get(shift(month, -1))) ? shift(month, -1) : null;
  const change = (m, a, b) => a && b && finite(m.get(a)) && m.get(a) > 0 && finite(m.get(b)) ? 100 * (m.get(b) / m.get(a) - 1) : null;


  function yearMean(area, year) {
    const want = area.s.notPublished?.length ? 6 : 12, values = [];
    for (let i = 1; i <= 12; i++) { const v = area.m.get(year + '-' + String(i).padStart(2, '0')); if (finite(v)) values.push(v); }
    return values.length === want ? values.reduce((x, y) => x + y, 0) / want : null;
  }

  let fullFrom;
  function firstFullYear() {
    if (fullFrom !== undefined) return fullFrom;
    const d = cpi(); if (!d) return null;
    const codes = Object.keys(d.series), last = Number(d.through.slice(0, 4));
    for (let y = Number(Object.values(d.series).map(s => s.firstMonth).sort()[0].slice(0, 4)); y <= last; y++)
      if (codes.every(code => finite(yearMean({s:d.series[code], m:table(code, d.series[code].observations)}, y)))) return (fullFrom = y);
    return (fullFrom = null);
  }
  const divisionStart = () => { const d = cpi(); const first = d && Object.values(d.series).filter(s => s.level === 'division').map(s => s.firstMonth).sort().at(-1); return first ? months(first, first).label : null; };



  const pickedMonths = (s, o) => { const c = M().chosen(s || {}), has = k => o.some(r => r[0] === k && finite(r[1])); return c.from && c.to && c.from < c.to && has(c.from) && has(c.to) ? c : null; };
  const priceSpan = s => { const o = series('cpi-all')?.observations; if (!o) return null; const c = pickedMonths(s, o); return c ? months(c.from, c.to) : months(o[0][0], o.at(-1)[0]); };
  const groupYears = s => {
    const [a, b] = String(window.ATLAS_INVESTIGATIONS?.periodFor?.(s, 'group-prices') || '').split('-').map(Number), first = firstFullYear();
    return finite(a) && finite(b) && finite(first) ? {from:Math.max(a, first), to:b, asked:a} : null;
  };

  const rateYears = s => {
    const o = window.ATLAS_SERIES?.incomePrices?.[0]?.observations, first = firstFullYear();
    if (!o || !finite(first)) return null;
    const c = s?.story === 'income-prices' ? M().chosen(s) : {}, a = Number(c.from), b = Number(c.to);
    if (finite(a) && finite(b) && a < b && Math.max(a, first) < b) return {from:Math.max(a, first), to:b, asked:a};
    return {from:first, to:Number(o.at(-1)[0]), asked:Number(o[0][0])};
  };
  const yearSpan = y => y ? span('yearly-series', y.from, y.to, y.from + ' and ' + y.to) : null;


  const groceryYears = s => {
    const [a, b] = String(window.ATLAS_INVESTIGATIONS?.periodFor?.(s, 'income-vs-prices.buying-power') || '').split('-').map(Number), first = Number(String(food()?.fromMonth || '').slice(0, 4));
    return finite(a) && finite(b) && finite(first) && Math.max(a, first) < b ? {from:Math.max(a, first), to:b, asked:a} : null;
  };

  const foodYearMean = (m, year) => { const v = []; for (let i = 1; i <= 12; i++) { const x = m.get(year + '-' + String(i).padStart(2, '0')); if (finite(x)) v.push(x); } return v.length === 12 ? v.reduce((t, x) => t + x, 0) / 12 : null; };
  const rateSpan = y => y ? span('yearly-series', y.from, y.to, y.from + ' to ' + y.to) : null;
  const yearPair = s => window.ATLAS_MEASURES?.recordFor('cpi-groceries.change')?.period({...(s?.story === 'food-year' ? s : {}), view:'story', story:'food-year'}) || null;
  const lastMonth = s => { const t = food()?.through; if (!t) return null; const c = s?.story === 'oct-prices' ? pickedMonths(s, series('cpi-groceries')?.observations || []) : null; return c ? {start:c.from, end:c.to} : {start:shift(t, -1), end:t}; };
  const urbanArea = who('urban-consumers-in-bls-area', 'Urban consumers in the BLS area');
  const allItemsSource = () => src('Bureau of Labor Statistics, CPI-U all items by area', cpi()?.sourceLinks?.find(l => /geographic/.test(l.url))?.url, 'CUUR<area>SA0', 'BLS CPI');
  const foodSource = () => src('Bureau of Labor Statistics, CPI-U food at home by area', food()?.geographyUrl, 'CUUR<area>SAF11', 'BLS CPI');
  const areaScope = {scopeLabel:'Shaded by BLS price area'};
  const bimonthly = 'Some metro area indexes are published every other month. A month with no reading uses the month before it.';

  const rank = () => M().recordFor('childhood-opportunity.adult-rank');
  const offers = () => window.ATLAS_INSURANCE_OFFERS;
  const offerSource = () => src('AHRQ Medical Expenditure Panel Survey, Insurance Component', offers()?.sourceUrl, 'Table II, row ' + (offers()?.row || ''), 'AHRQ MEPS-IC');
  const history = () => window.ATLAS_HOUSING_COST_HISTORY;
  const homeValue = () => window.ATLAS_HOME_VALUE_INCOME;
  const ssh = () => window.ATLAS_SOCIAL_SECURITY_HOUSEHOLDS;
  const dividends = () => window.ATLAS_DIVIDEND_RETURNS;
  const records = [
    {id:'social-security-households', records:[
      R('share', 'Households with Social Security income, all ages of householder', 'survey estimate', places3, () => ssh() ? pooled(ssh().period) : null,
        who('all-households', 'All households, any age of householder', 'All households'), '%', null,
        () => src('U.S. Census Bureau, American Community Survey', ssh()?.sourceUrl, 'B19055', 'ACS'),
        {reliability:'Shown when the 90% margin is 10 points or less and the denominator is above zero. Counts households of every age, not only older households.'}),
    ]},
    {id:'dividend-returns', records:[
      R('share', 'Tax returns that reported ordinary dividends', 'calculation', places3, () => dividends() ? span('single-year', dividends().taxYear, dividends().taxYear, dividends().period) : null,
        who('individual-tax-returns', 'Individual income tax returns, by the ZIP code on the return', 'Tax returns'), '%', null,
        () => src('IRS Statistics of Income, county data', dividends()?.sourceUrl, 'N00600 / N1', 'IRS SOI'),
        {reliability:'Counts tax returns, not families. Misses stock in retirement accounts and stock with no dividend. IRS leaves out a county count under 20 returns.'}),
    ]},
    {id:'area-prices', records:[
      R('all-items', 'Change in all-items consumer prices', 'calculation', areaLevels, s => priceSpan(s), urbanArea, '%', null, allItemsSource, {...areaScope, reliability:bimonthly}),
      R('all-items-years', 'Change in yearly average all-items prices between two years', 'calculation', areaLevels, s => yearSpan(groupYears(s)), urbanArea, '%', null, allItemsSource, {...areaScope, reliability:'Each yearly average is the mean of the months BLS published that year.'}),
      R('all-items-rate', 'Average yearly change in all-items consumer prices', 'calculation', areaLevels, s => rateSpan(rateYears(s)), urbanArea, '% a year', null, allItemsSource, {...areaScope, reliability:'Compound yearly rate between the two yearly averages. Each yearly average is the mean of the months BLS published that year.'}),
    ]},
    {id:'area-grocery-prices', records:[
      R('change-year', 'Change in food-at-home prices over twelve months', 'calculation', areaLevels, s => { const p = yearPair(s); return p ? months(p.start, p.end) : null; }, urbanArea, '%', null, foodSource, {...areaScope,
        labelFor:s => s.story === 'food-year' && pickedMonths(s, series('cpi-groceries')?.observations || []) ? 'Change in food-at-home prices between two months' : 'Change in food-at-home prices over twelve months'}),
      R('change-month', 'Change in food-at-home prices over one month', 'calculation', areaLevels, s => { const p = lastMonth(s); return p ? months(p.start, p.end) : null; }, urbanArea, '%', null, foodSource, {...areaScope, reliability:'Area indexes are not seasonally adjusted, so a one-month change moves more than the national figure.',
        labelFor:s => s.story === 'oct-prices' && pickedMonths(s, series('cpi-groceries')?.observations || []) ? 'Change in food-at-home prices between two months' : 'Change in food-at-home prices over one month'}),
      R('change-years', 'Change in yearly average food-at-home prices between two years', 'calculation', areaLevels, s => yearSpan(groceryYears(s)), urbanArea, '%', null, foodSource, {...areaScope, reliability:'Each yearly average is the mean of the twelve monthly indexes of that year.'})
    ]},
    {id:'housing-cost-history', records:[
      R('rent-change', 'Change in median monthly rent and utilities', 'calculation', places3, () => { const y = history()?.years.pooled; return y ? span('pooled-5-year', y[0] - 4, y.at(-1), y.map(history().periodName).join(' and ')) : null; },
        who('renters-paying-cash-rent', 'Renter households paying cash rent', 'Renters paying cash rent'), '%', 'nominal',
        () => src('U.S. Census Bureau, American Community Survey', history()?.observations('US', 'rent', 'pooled').at(-1)?.sourceUrl, 'B25064', 'ACS'),
        {inputs:['housing-cost-history.rent'], reliability:'Shown when both medians have a 90% margin of 30% of the value or less. Marked uncertain when the change is within the combined margins.'}),
    ]},
    {id:'home-value-income', records:[
      R('ratio', 'Median home value as a multiple of median household income', 'calculation', places3, () => homeValue() ? pooled(homeValue().period) : null,
        who('owner-homes-and-all-households', 'Owner-occupied homes for the value; all households for the income', 'Owner homes and all households'), 'times income', null,
        () => src('U.S. Census Bureau, American Community Survey', homeValue()?.sourceLinks?.[0]?.url, 'B25077 and B19013', 'ACS'),
        {reliability:'A ratio of two medians. The typical home and the typical income belong to different households, and the ratio has no margin of its own.'}),
    ]},
    {id:'worker-insurance-offers', records:[
      R('under50', 'Full-time private-sector employees at workplaces that offer health insurance, firms with fewer than 50 employees', 'survey estimate', ['nation', 'state'], () => offers() ? span('single-year', offers().year, offers().year, String(offers().year)) : null,
        who('full-time-private-employees-firms-under-50', 'Full-time private-sector employees of firms with fewer than 50 employees', 'Full-time private employees · firms under 50'), '%', null, offerSource,
        {reliability:'An offer is not coverage. A worker may not be eligible, may decline, or may be insured another way.'}),
      R('fifty-plus', 'Full-time private-sector employees at workplaces that offer health insurance, firms with 50 or more employees', 'survey estimate', ['nation', 'state'], () => offers() ? span('single-year', offers().year, offers().year, String(offers().year)) : null,
        who('full-time-private-employees-firms-50-plus', 'Full-time private-sector employees of firms with 50 or more employees', 'Full-time private employees · firms of 50 or more'), '%', null, offerSource,
        {reliability:'An offer is not coverage. A worker may not be eligible, may decline, or may be insured another way.'}),
    ]},
    {id:'childhood-opportunity', records:[
      R('rank-gap', 'Gap in mean adult income rank between children of parents at the 75th and the 25th income percentile', 'calculation', null, () => rank()?.period({}) || null,
        who('children-by-parent-percentile-p25-p75', () => 'Children born ' + (rank()?.period({})?.born || '') + ', parents at the 25th and the 75th income percentile', 'Parents at the 75th and the 25th income percentile'), 'rank points', null,
        () => rank()?.source || src('Census Bureau and Opportunity Insights, Opportunity Atlas', null),
        {geo:{levels:['nation', 'county'], widen:false}, inputs:['childhood-opportunity.adult-rank'], reliability:'A county is shown when its code matches and 1.645 times the combined standard error is 10 rank points or less.'}),
    ]},
    {id:'opportunity-p75', records:[
      R('top-fifth', 'Children of parents at the 75th income percentile who reached the top income fifth as adults', 'model', null, () => rank()?.period({}) || null,
        who('children-1978-83-parents-p75', () => 'Children born ' + (rank()?.period({})?.born || '') + ' whose parents were at the 75th income percentile, by childhood county', 'Parents at the 75th income percentile'), '%', null,
        () => rank()?.source || src('Census Bureau and Opportunity Insights, Opportunity Atlas', window.ATLAS_OPPORTUNITY_P75?.sourceUrl),
        {geo:{levels:['nation', 'county'], widen:false}, reliability:'A county is shown when its code matches and 1.645 times the standard error is 10 points or less.'})
    ]}
  ];


  const pct1 = n => n.toFixed(1) + '%', signed = n => (n > 0 ? '+' : '') + n.toFixed(1) + '%', money = n => '$' + Math.round(n).toLocaleString('en-US');
  const fifthNames = ['lowest', 'second', 'middle', 'fourth', 'highest'];
  function maps(spec, s) {
    const out = [], H = history();
    if (window.ATLAS_PLACE_INCOME) {
      const income = window.ATLAS_PLACE_INCOME, at = Math.max(0, income.years.includes(+s.incomeYear) ? income.years.indexOf(+s.incomeYear) : income.years.length - 1);
      out.push(spec('child-poverty-local', 'Children below the poverty line', 'place-income.poverty-children', 'place-income', 'child-poverty', [10, 15, 20],
        id => { const v = income.places[id]?.[at]?.[6]; return finite(v) ? v : null; }, pct1));
    }
    if (window.ATLAS_PLACE_FIFTHS) {

      const n = Math.max(0, ['q1', 'q2', 'q3', 'q4', 'q5'].indexOf(s.incomeFifth)), cut = Math.min(n, 3);
      const layer = spec('fifth-cutoffs', (n === 4 ? 'Lower' : 'Upper') + ' income limit of the ' + fifthNames[n] + ' fifth', 'place-income-fifths.cutoff', 'place-income-fifths', 'compare-fifths',
        [[25000, 32000, 40000], [50000, 60000, 72000], [80000, 95000, 115000], [130000, 155000, 185000], [130000, 155000, 185000]][n],
        id => { const c = window.ATLAS_PLACE_FIFTHS.places[id]?.[1], v = c?.[cut * 2], moe = c?.[cut * 2 + 1]; return finite(v) && finite(moe) && moe <= 0.3 * v ? v : null; }, money);
      out.push(layer);
    }
    if (food()) {
      const y = yearPair(s), m = lastMonth(s);

      const chosenFood = st => !!(s.story === st && pickedMonths(s, series('cpi-groceries')?.observations || []));
      out.push({...spec('area-groceries-year', chosenFood('food-year') ? 'Grocery prices, change between two months' : 'Grocery prices, change over twelve months', 'area-grocery-prices.change-year', 'area-grocery-prices', 'food-year', [0, 2, 4],
        id => { const a = groceryArea(id); return a && y ? change(a.m, y.start, y.end) : null; }, signed), group:AREAS, unavailable:() => 'Outside the BLS price areas'});
      out.push({...spec('area-groceries-month', chosenFood('oct-prices') ? 'Grocery prices, change between two months' : 'Grocery prices, change over one month', 'area-grocery-prices.change-month', 'area-grocery-prices', 'oct-prices', [-0.5, 0, 0.5],
        id => { const a = groceryArea(id); return a && m ? change(a.m, m.start, m.end) : null; }, signed), group:AREAS, unavailable:() => 'Outside the BLS price areas'});
      const gy = groceryYears(s), early = gy && gy.asked < gy.from ? 'Map starts in ' + gy.from : '';
      const years = spec('area-groceries-years', 'Grocery prices, change in yearly average', 'area-grocery-prices.change-years', 'area-grocery-prices', 'buying-power', [20, 25, 30],
        id => { const a = groceryArea(id); if (!a || !gy) return null; const x = foodYearMean(a.m, gy.from), z = foodYearMean(a.m, gy.to); return finite(x) && finite(z) ? 100 * (z / x - 1) : null; }, signed);
      out.push({...years, note:[years.note, early].filter(Boolean).join(' · '), group:AREAS, unavailable:() => 'Outside the BLS price areas'});
    }
    if (cpi()) {
      const p = priceSpan(s), g = groupYears(s), r = rateYears(s), start = divisionStart();
      const ends = id => { const a = allItems(id); return a && p ? {a, from:published(a.m, p.start), to:published(a.m, p.end)} : null; };
      const prices = spec('area-prices', 'Change in all consumer prices', 'area-prices.all-items', 'area-prices', 'prices', [32, 35, 38],
        id => { const e = ends(id); return e ? change(e.a.m, e.from, e.to) : null; }, signed);


      prices.qualifier = id => { const e = ends(id); return e && e.from && e.to && (e.from !== p.start || e.to !== p.end) ? months(e.from, e.to).short : ''; };
      out.push({...prices, group:AREAS, unavailable:() => 'Outside the BLS price areas'});
      const early = asked => start && asked < (firstFullYear() || 0) ? 'Map starts in ' + firstFullYear() : '';
      const years = spec('area-prices-years', 'Change in yearly average prices', 'area-prices.all-items-years', 'area-prices', 'group-inflation', [16, 19, 22],
        id => { const a = allItems(id); if (!a || !g) return null; const x = yearMean(a, g.from), z = yearMean(a, g.to); return finite(x) && finite(z) ? 100 * (z / x - 1) : null; }, signed);
      out.push({...years, note:[years.note, g ? early(g.asked) : ''].filter(Boolean).join(' · '), group:AREAS, unavailable:() => 'Outside the BLS price areas'});
      const rate = spec('area-prices-yearly', 'Average yearly price change', 'area-prices.all-items-rate', 'area-prices', 'income-prices', [3.6, 4, 4.4],
        id => { const a = allItems(id); if (!a || !r) return null; const x = yearMean(a, r.from), z = yearMean(a, r.to); return finite(x) && finite(z) ? 100 * (Math.pow(z / x, 1 / (r.to - r.from)) - 1) : null; }, n => n.toFixed(1) + '% a year');
      out.push({...rate, note:[rate.note, r ? early(r.asked) : ''].filter(Boolean).join(' · '), group:AREAS, unavailable:() => 'Outside the BLS price areas'});
    }
    if (H) {
      const pair = id => { const rows = H.observations(id, 'rent', 'pooled'); return rows.length === 2 && rows.every(x => x.usable && x.value > 0) ? rows : null; };
      const layer = spec('rent-change', 'Change in median rent', 'housing-cost-history.rent-change', 'housing-cost-history', 'rent-prices', [25, 35, 45],
        id => { const rows = pair(id); return rows ? 100 * (rows[1].value / rows[0].value - 1) : null; }, signed);
      layer.indeterminate = id => { const rows = pair(id); return !!rows && Math.abs(rows[1].value - rows[0].value) <= Math.hypot(rows[0].moe, rows[1].moe); };
      out.push(layer);
    }
    if (homeValue()) out.push(spec('home-value-income', 'Home value as a multiple of income', 'home-value-income.ratio', 'home-value-income', 'home-entry', [3, 4, 5],
      id => { const v = homeValue().places[id]?.[2]; return finite(v) ? v : null; }, n => n.toFixed(2) + ' times'));
    if (offers()) for (const [id, measure, column, title, cuts] of [['insurance-offer-small', 'worker-insurance-offers.under50', 1, 'Full-time workers offered insurance, firms under 50', [45, 55, 65]],
      ['insurance-offer-large', 'worker-insurance-offers.fifty-plus', 2, 'Full-time workers offered insurance, firms of 50 or more', [94, 96, 98]]]) {
      out.push(spec(id, title, measure, 'worker-insurance-offers', 'worker-insurance', cuts, geo => { const v = offers().places[geo]?.[column]?.[0]; return finite(v) ? v : null; }, pct1));
    }

    if (s.view === 'story' && s.story === 'local-mobility' && window.ATLAS_CONTEXT) {
      const us = window.ATLAS_NATIONAL_MOBILITY;
      out.push(spec('rank-gap', 'Gap in adult income rank by parents’ income', 'childhood-opportunity.rank-gap', 'childhood-opportunity', 'local-mobility', [15, 18, 21], id => {
        if (id === 'US') return us && finite(us.adult_income_rank_parent_p75) && finite(us.adult_income_rank_parent_p25) ? us.adult_income_rank_parent_p75 - us.adult_income_rank_parent_p25 : null;
        const c = window.ATLAS_CONTEXT.counties[id];
        if (c?.opportunity_match !== 'matched_code') return null;
        const [a, b, sa, sb] = [c.adult_income_rank_parent_p25, c.adult_income_rank_parent_p75, c.adult_income_rank_parent_p25_se, c.adult_income_rank_parent_p75_se];
        return [a, b, sa, sb].every(finite) && 1.645 * Math.hypot(sa, sb) <= 10 ? b - a : null;
      }, n => n.toFixed(1) + ' points'));
    }
    if (s.view === 'story' && s.story === 'local-mobility' && window.ATLAS_OPPORTUNITY_P75 && window.ATLAS_CONTEXT) {
      const p75 = window.ATLAS_OPPORTUNITY_P75.places;
      out.push(spec('opportunity-p75', 'Children from higher-income families who reached the top fifth', 'opportunity-p75.top-fifth', 'opportunity-p75', 'local-mobility', [20, 25, 30], id => {
        const [v, se] = p75[id] || [];
        if (id === 'US') return finite(v) ? v : null;
        return window.ATLAS_CONTEXT.counties[id]?.opportunity_match === 'matched_code' && finite(v) && finite(se) && 1.645 * se <= 10 ? v : null;
      }, pct1));
    }

    if (s.view === 'story' && s.story === 'income' && ssh()) out.push(spec('social-security-households', 'Households that get Social Security (all ages)', 'social-security-households.share', 'social-security-households', 'income', [33, 38, 42],
      id => { const r = ssh().places[id]; return r && r[2] > 0 && finite(r[4]) && finite(r[5]) && r[5] <= 10 ? r[4] : null; }, pct1));

    if (s.view === 'story' && s.story === 'income' && H) {
      const to = H.years.pooled.at(-1);
      out.push(spec('renter-income', 'Median income of renter households', 'housing-cost-history.income', 'housing-cost-history', 'income', [35000, 45000, 55000],
        id => { const r = H.observations(id, 'income', 'pooled').find(x => x.year === to); return r?.usable ? r.value : null; }, money));
    }


    if (s.view === 'story' && s.story === 'distribution' && dividends()) out.push({...spec('dividend-returns', 'Tax returns that report dividends', 'dividend-returns.share', 'dividend-returns', 'distribution', [12, 17, 22],
      id => { const v = dividends().places[id]?.[2]; return finite(v) ? v : null; }, pct1),
      unavailable:id => dividends().places[id] ? 'IRS does not publish counts under 20 returns' : 'No IRS county figure'});

    const cached = fn => { const seen = new Map(); return id => { if (!seen.has(id)) seen.set(id, fn(id)); return seen.get(id); }; };
    for (const layer of out) {
      layer.local = true;
      for (const name of ['value', 'indeterminate', 'qualifier']) if (typeof layer[name] === 'function') layer[name] = cached(layer[name]);
    }
    return out;
  }

  function group(items, s) {
    const ids = s.view === 'story' ? related(s.story) : [];
    for (const item of items) if (ids.includes(item.id)) item.group = RELATED;

    return items.filter(item => item.local || !tabled.includes(item.desk));
  }

  const levelWords = {mixed:'by state and county', county:'by county', state:'by state', regional:'by Census region'};
  function mapLine(story, layer, sel) {

    if (!(decided(story) || related(story).includes(layer?.id)) || !layer?.measure || layer.scope === 'national') return '';
    const m = M(), record = m.recordFor(layer.measure);
    if (!record) return '';
    const level = record.geo.levels?.includes('bls-metro-area') ? 'by BLS price area' : levelWords[layer.scope] || '';
    const period = m.periodPhrase(layer.measure, layer.selection || sel, 'label') || '';

    return 'Map: ' + [layer.title, layer.band, level].filter(Boolean).join(', ') + '.' + (period ? ' ' + period[0].toUpperCase() + period.slice(1) + '.' : '');
  }


  const tabled = ['area-prices', 'home-value-income', 'worker-insurance-offers', 'opportunity-p75', 'social-security-households', 'dividend-returns'];
  const recordsOf = id => records.find(r => r.id === id).records;
  const nameOf = id => id === 'US' ? 'United States' : window.ATLAS_SERIES?.places?.[id]?.name || id;
  const round = (n, d) => finite(n) ? Number(n.toFixed(d)) : null;

  const placeOrder = ids => [...ids].sort((a, b) => (a === 'US' ? -1 : b === 'US' ? 1 : a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)));
  const deskItems = {
    'area-prices':() => {
      const d = cpi(); if (!d) return null;
      const p = priceSpan(), us = {s:d.series['0000'], m:table('0000', d.series['0000'].observations)};
      const years = []; for (let y = firstFullYear(); finite(yearMean(us, y)); y++) years.push(y);
      return {title:'All-items consumer prices by BLS price area', type:'Prices', year:p ? p.label : '', universe:'Urban consumers in each BLS area',
        columns:['BLS price area', 'Area type', 'Series', 'Start month used', 'Index at start', 'End month used', 'Index at end', 'Change (%)', ...years.map(y => 'Yearly average ' + y + ' (mean of published months)')],
        rows:Object.entries(d.series).map(([code, s]) => {
          const area = {s, m:table(code, s.observations)}, a = p && published(area.m, p.start), b = p && published(area.m, p.end);
          return [s.name, s.level === 'us' ? 'U.S. city average' : s.level === 'metro' ? 'Metro area' : 'Census division', s.seriesId, a, area.m.get(a) ?? null, b, area.m.get(b) ?? null,
            round(change(area.m, a, b), 2), ...years.map(y => round(yearMean(area, y), 3))];
        }),
        method:'BLS CPI-U, all items, not seasonally adjusted, monthly. A county takes its metro area when it is one of the metro counties, otherwise its state’s Census division. ' + bimonthly + ' A yearly average here is the mean of the months BLS published that year, so it is an Atlas calculation, not BLS’s published average. Index levels are not comparable across areas; compare changes.',
        source:'Bureau of Labor Statistics, CPI-U all items by area', sourceUrl:allItemsSource().url};
    },
    'home-value-income':() => {
      const h = homeValue(); if (!h) return null;
      return {title:'Home value and household income by place', type:'Place comparisons', year:h.period, universe:'Owner-occupied homes (value) and all households (income)',
        columns:['FIPS', 'Place', 'Median home value ($)', '90% margin ($)', 'Median household income ($)', '90% margin ($)', 'Home value as a multiple of income'],
        rows:placeOrder(Object.keys(h.places)).map(id => { const [[v, vm], [inc, im], ratio] = h.places[id]; return [id, nameOf(id), v, vm, inc, im, ratio]; }),
        method:'ACS 5-year medians. The ratio divides the median value of owner-occupied homes by the median income of all households. The typical home and the typical income belong to different households, and the ratio has no margin of its own. Owner-reported value is not a sale price.',
        source:h.source, sourceUrl:h.sourceLinks?.[0]?.url};
    },
    'worker-insurance-offers':() => {
      const o = offers(); if (!o) return null;
      return {title:'Full-time workers at workplaces that offer health insurance, by state', type:'Place comparisons', year:String(o.year), universe:'Full-time private-sector employees',

        columns:['Place code', 'Place', 'All firms (%)', '90% margin (in 100)', 'Firms under 50 employees (%)', '90% margin (in 100)', 'Firms of 50 or more employees (%)', '90% margin (in 100)'],
        rows:placeOrder(Object.keys(o.places)).map(id => [id, nameOf(id), ...o.places[id].flat()]),
        method:'AHRQ MEPS Insurance Component, Table II, row ' + o.row + ': ' + o.description + ', private sector. Firm size counts the whole firm. The 90% margin is 1.645 times the published standard error. An offer is not coverage.',
        source:o.source, sourceUrl:o.sourceUrl};
    },
    'opportunity-p75':() => {
      const o = window.ATLAS_OPPORTUNITY_P75, c = window.ATLAS_CONTEXT?.counties; if (!o) return null;
      return {title:'Children of higher-income parents who reached the top income fifth, by childhood county', type:'Place comparisons', year:o.cohort, universe:'Children whose parents were at the 75th income percentile',

        columns:['Place code', 'Place', 'Reached the top income fifth (%)', '90% margin (in 100)', 'County code matches today’s county'],
        rows:placeOrder(Object.keys(o.places)).map(id => { const [v, se] = o.places[id]; return [id, nameOf(id), v, finite(se) ? Number((1.645 * se).toFixed(2)) : se, id === 'US' ? 'U.S.' : c?.[id]?.opportunity_match === 'matched_code' ? 'Yes' : 'No']; }),
        method:'Opportunity Atlas, column ' + o.column + '. The map shows a county when its code matches today’s county and 1.645 times the standard error is 10 in every 100 or less.',
        source:o.source, sourceUrl:o.sourceUrl};
    },
    'social-security-households':() => {
      const h = ssh(); if (!h) return null;
      return {title:'Households with Social Security income by place', type:'Place comparisons', year:h.period, universe:'All households, any age of householder',

        columns:['Place code', 'Place', 'Households with Social Security income', '90% margin', 'All households', '90% margin', 'Share (%)', '90% margin (in 100)'],
        rows:placeOrder(Object.keys(h.places)).map(id => [id, nameOf(id), ...h.places[id]]),
        method:'ACS 5-year table B19055. The share divides households with Social Security income by all households. Its margin uses the Census formula for a proportion. The map shows a share when its margin is 10 in every 100 or less. This table counts households of every age; the Census table for people 65 and over (S0103) has no public file without a key.',
        source:h.source, sourceUrl:h.sourceUrl};
    },
    'dividend-returns':() => {
      const d = dividends(); if (!d) return null;
      return {title:'Tax returns with dividends and capital gains by place', type:'Place comparisons', year:'Tax year ' + d.taxYear, universe:'Individual income tax returns',
        columns:['FIPS', 'Place', 'Returns', 'Returns with ordinary dividends', 'Share with dividends (%)', 'Returns with net capital gain', 'Share with net capital gain (%)'],
        rows:placeOrder(Object.keys(d.places)).map(id => [id, nameOf(id), ...d.places[id]]),
        method:'IRS SOI county data. A share divides a count of returns by all returns. IRS rounds counts to the nearest 10 and leaves out a county count under 20 returns. The U.S. row adds the 50 states and D.C. Returns from Puerto Rico and from military and foreign addresses are not included. These are tax returns, not families or stock owners.',
        source:d.source, sourceUrl:d.sourceUrl};
    }
  };


  function rowFor(desk, placeId) {
    if (!tabled.includes(desk) || !placeId) return null;
    if (desk === 'area-prices') { const d = cpi(), code = d && areaCode(d, placeId); return code && d.series[code] ? d.series[code].name : null; }
    if (desk === 'worker-insurance-offers') return placeId.length === 5 ? placeId.slice(0, 2) : placeId;
    return placeId;
  }
  const built = new Map();
  function desks() {
    return tabled.flatMap(id => {
      if (!built.has(id)) { const item = deskItems[id](); if (item) built.set(id, {id, ...item, records:recordsOf(id)}); }
      return built.has(id) ? [built.get(id)] : [];
    });
  }


  for (const {id, records:list} of records.filter(r => !tabled.includes(r.id))) {
    const inv = window.ATLAS_INVESTIGATIONS, home = inv?.measures?.find(m => m[0] === id)?.[3] || inv?.desks?.groceryTables?.find(d => d.id === id)?.records || window.ATLAS_HOUSEHOLD_READER?.records?.[id];
    if (home) for (const record of list) if (!home.some(r => r.key === record.key)) home.push(record);
  }


  const sameQuantity = {'compare-fifths':'fifth-cutoffs'};
  window.ATLAS_MAP_DEFAULTS = {sameQuantity, topics, hostRelated, decided, layerFor, related, keeps, key, maps, group, mapLine, desks, rowFor, firstFullYear, RELATED, AREAS};
})();
