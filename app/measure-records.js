(() => {
  'use strict';
  const bundle = () => window.ATLAS_RENT_RECEIPTS?.series || window.ATLAS_SERIES || {series:[], places:{}};
  const placeName = id => id === 'US' ? 'United States' : bundle().places?.[id]?.name || null;
  const shortPlace = name => String(name).split(', ')[0];
  const kindOf = id => id === 'US' ? 'nation' : String(id).length === 2 ? 'state' : 'county';
  const capital = text => text ? text[0].toUpperCase() + text.slice(1) : text;
  function normal(place) {
    const id = typeof place === 'string' ? place : place?.id;
    if (!id) return {id:'US', kind:'nation', name:'United States'};
    const given = typeof place === 'string' ? {} : place;

    return {...given, id, kind:given.kind || kindOf(id), name:placeName(id) || given.name || id};
  }


  const months = {'01':'January','02':'February','03':'March','04':'April','05':'May','06':'June','07':'July','08':'August','09':'September','10':'October','11':'November','12':'December'};
  const monthLabel = key => /^\d{4}-\d{2}$/.test(key) ? months[key.slice(5)] + ' ' + key.slice(0, 4) : String(key);
  const shortMonth = key => /^\d{4}-\d{2}$/.test(key) ? months[key.slice(5)].slice(0, 3) + ' ' + key.slice(0, 4) : String(key);
  const monthSpan = (frequency, start, end) => ({type:frequency === 'monthly' ? 'monthly-series' : 'yearly-series', start, end,
    label:start === end ? monthLabel(start) : monthLabel(start) + ' to ' + monthLabel(end),

    short:start === end ? monthLabel(start) : monthLabel(start) + ' to ' + monthLabel(end), card:start === end ? shortMonth(start) : shortMonth(start) + ' – ' + shortMonth(end), grain:frequency === 'monthly' ? 'month' : 'year'});

  function yearPair(s) {
    const usable = (s.observations || []).filter(row => Number.isFinite(row[1])), seen = new Map(usable);
    const earlier = key => (Number(key.slice(0, 4)) - 1) + key.slice(4);
    const end = usable.findLast(row => seen.has(earlier(row[0])));
    return end ? {start:earlier(end[0]), end:end[0]} : null;
  }

  function monthPair(s) {
    const usable = (s.observations || []).filter(row => Number.isFinite(row[1])), end = usable.at(-1);
    if (!end) return null;
    const [y, m] = end[0].split('-').map(Number), start = (m === 1 ? y - 1 : y) + '-' + String(m === 1 ? 12 : m - 1).padStart(2, '0');
    return usable.some(row => row[0] === start) ? {start, end:end[0]} : null;
  }



  const chosen = sel => sel && sel.view === 'story' && sel.periodFor && sel.periodFor === sel.story ?
    {from:sel.periodFrom ?? null, to:sel.periodTo ?? null, shown:sel.periodShown ?? null, compare:sel.periodCompare ?? null} : {};

  function chosenMonths(sel, has) {
    const c = chosen(sel);
    return c.from && c.to && c.from < c.to && has(c.from) && has(c.to) ? {start:c.from, end:c.to} : null;
  }

  const monthOptions = rows => rows.filter(row => Number.isFinite(row[1])).map(row => [row[0], shortMonth(row[0])]);

  function seriesSpan(s, yearly = false) {
    return sel => {
      const rows = s.observations || [], own = sel?.cardSpan || (sel?.view === 'desk' ? sel.desk === s.id : sel?.view === undefined);
      const has = key => rows.some(row => row[0] === key && Number.isFinite(row[1]));
      const picked = !sel?.cardSpan && sel?.view === 'story' ? chosenMonths(sel, has) : null;
      const pair = picked || (yearly && !sel?.cardSpan && sel?.view === 'story' ? (sel.story === 'food-year' ? yearPair(s) : sel.story === 'oct-prices' && s.id === 'cpi-groceries' ? monthPair(s) : null) : null);
      const start = pair?.start || own && sel?.start || rows[0]?.[0], end = pair?.end || own && sel?.end || rows.at(-1)?.[0];
      if (!start || !end) return null;
      return monthSpan(s.frequency, start, end);
    };
  }
  function seriesRecords(s) {



    const population = {key:'series:' + s.geography, label:s.geography, short:capital(s.geography.replace(/^United States, |^U\.S\. /, '')),
      ...(/urban consumers/i.test(s.geography) ? {reader:'People living in cities and suburbs'} : {})};
    const index = s.id.startsWith('cpi-');

    const agency = String(s.source || '').replace(/^U\.S\. /, '').split(',')[0];
    const source = {name:s.source, table:s.seriesId || null, tableWord:'series', url:s.sourceUrl, ...(index && agency ? {reader:agency, plain:agency + ', consumer prices'} : {})};

    const periods = span => sel => { const p = span(sel); return p ? {mode:'range', grain:'month', keys:['periodFrom', 'periodTo'], options:monthOptions(s.observations || []), value:[p.start, p.end]} : null; };
    const base = {geo:{levels:['nation']}, period:seriesSpan(s), periods:periods(seriesSpan(s)), population, source, scopeLabel:index ? 'National price series' : null};
    const list = [{...base, key:'series', label:s.title, kind:'published statistic', unit:s.unit, dollarYear:s.dollarUnit ? 'nominal' : null}];
    if (index || s.id === 'hourly-pay') list.push({...base, key:'change', period:seriesSpan(s, true), periods:periods(seriesSpan(s, true)), label:'Change in ' + s.title.toLowerCase() + ' between two months', kind:'calculation', inputs:[s.id + '.series'], unit:'%', dollarYear:s.dollarUnit ? 'nominal' : null});
    if (index) list.push({...base, key:'basket100', label:'Cost of a basket that cost $100 in the first month', kind:'calculation', inputs:[s.id + '.series'], unit:'$', dollarYear:'nominal'});
    return list;
  }

  function tableSpan(t) {
    const text = String(t.year ?? ''), years = (text.match(/\d{4}/g) || []).map(Number);
    if (!years.length) return null;
    const type = /^\d{4}$/.test(text) ? 'single-year' : /^\d{4}–\d{4}(?: surveys)?$/.test(text) ? 'yearly-series' : /parents|children|cohort/i.test(text) ? 'cohort' : 'edition';
    return {type, start:Math.min(...years), end:Math.max(...years), label:text};
  }





  const survey = 'survey estimate', sum = 'calculation', published = 'published statistic';
  const tableFacts = {
    'asec-income-2025':[survey, '$ per year and %', 'nominal'], 'scf-wealth-2025':[survey, '$ and %', 2025], 'scf-age35-history':[survey, '$ and %', 2025],
    'food-budget-2024':[published, '$ per year and %', 'nominal'], 'child-poverty-work':[survey, 'children and %', null],
    'insurance-employer-size':[survey, 'workers and %', null], 'social-security-income':[survey, 'households and %', null], 'wealth-and-cash':[survey, '$ and %', 2025],
    'scf-cohort-wealth':[survey, '$ and %', 2025], 'scf-cohort-wealth-sensitivity':[survey, '$ and %', 2025], 'scf-income-fifth-cutoffs':[survey, '$ per year', 2025],
    'scf-income-wealth-gains':[sum, '$ and %', 2025], 'scf-wealth-tenth-gains':[sum, '$ and %', 2025],
    'asec-income-fifths-2025':[survey, '$ per year and %', 'nominal'], 'asec-fifths-published-check-2025':[sum, '$ per year and %', 'nominal'],
    'asec-income-fifths-age30-39-2025':[survey, '$ per year and %', 'nominal'], 'asec-income-fifths-uncertainty-2025':[sum, '$ and percentage points', 'nominal'],
    'asec-income-fifths-age30-39-uncertainty-2025':[sum, '$ and percentage points', 'nominal'],
    'ce-budget-fifths':[published, '$ per year and %', 'nominal'], 'ce-budget-tenths':[published, '$ per year and %', 'nominal'], 'ce-budget-gap-2025':[sum, '% and percentage points', null],
    'joint-saving-rates':['model', '%', null], 'joint-income-spending-deciles':['model', '%', null], 'joint-spending-quintiles':[sum, '%', null],
    'scf-tenure-cash':[survey, '$ and %', 2025], 'scf-tenure-cash-sensitivity':[survey, '$ and %', 2025], 'home-entry-scenario':[sum, '$ and %', 'nominal'],
    'shed-home-funding-2015':[survey, '%', null], 'shed-first-home-funding-2015':[survey, '%', null], 'psid-parent-wealth-mobility':['published study estimate', '%', null],
    'asec-parents-age25-34':[survey, 'people and %', null], 'asec-parent-home-history':[published, 'people and %', null], 'asec-parent-employment-gap':[sum, '% and percentage points', null],
    'ce-food-budget-shares':[sum, '$ per year and %', 'nominal']
  };

  const tableShortPeople = {
    'home-entry-scenario':'A household on the median income buying a new home', 'shed-home-funding-2015':'U.S. owners who bought since 2001',
    'shed-first-home-funding-2015':'First-home owners under 35', 'psid-parent-wealth-mobility':'Adult children aged 45–64 in 2013',
    'asec-parent-employment-gap':'U.S. people aged 25–34', 'ce-budget-gap-2025':'Lowest and highest income fifths',
    'insurance-employer-size':'Full-time private workers aged 19–64', 'scf-age35-history':'U.S. families aged 30–39',

    'social-security-income':'U.S. households with income, reference person 65 or older'
  };

  const tableBreakdowns = {
    'asec-parents-age25-34':{key:'table:U.S. people aged 25–34', breakdowns:[{key:'parentWorkGroup', values:['all', 'employed', 'unemployed', 'outside'], whole:'all', default:'all'}]},


    'child-poverty-work':{key:'table:U.S. children under 18 with a measured poverty status', breakdowns:[{key:'childGroup', values:['poor', 'all'], whole:'all', default:'poor'}]}
  };


  const tableInputs = {
    'home-entry-scenario':[t => ({key:'income', label:'Median household income before taxes', kind:'survey estimate', unit:'$ per year', dollarYear:'nominal',
      source:{name:'U.S. Census Bureau, historical income tables for households', short:'Census', table:null,
        url:(t.sources || window.ATLAS_HOME_ENTRY?.sources || []).find(u => /income-poverty/.test(u)) || 'https://www.census.gov/data/tables/time-series/demo/income-poverty/historical-income-households.html'}})]
  };


  const tablePeriods = {
    'home-entry-scenario':t => sel => { const y = (t.rows || []).map(r => +r[0]).filter((x, i, a) => Number.isFinite(x) && a.indexOf(x) === i), v = window.ATLAS_HOUSING?.buyerYears?.(sel);
      return y.length && v ? {mode:'range', grain:'year', keys:['buyerStart', 'buyerEnd'], options:y.map(x => [x, String(x)]), value:v} : null; }
  };

  const tableReader = {'child-poverty-work':'Census Bureau survey', 'insurance-employer-size':'Census Bureau survey'};
  function tableRecords(t) {
    const [kind, unit, dollarYear] = tableFacts[t.id] || [null, null, null];
    const split = tableBreakdowns[t.id];


    const one = y => ({type:'single-year', start:+y, end:+y, label:String(y)});
    const pair = ([a, b]) => ({type:'edition', start:+a, end:+b, label:a + ' and ' + b});
    const whole = tableSpan(t), period = sel => sel?.tableYears ? pair(sel.tableYears) : sel?.tableYear ? one(sel.tableYear) : t.shownYear?.(sel) ? one(t.shownYear(sel)) : whole;
    const table = {key:'table', label:t.title, kind, geo:{levels:['nation']}, period,
      population:t.universe ? {key:split?.key || 'table:' + t.universe, label:t.universe, short:tableShortPeople[t.id] || null} : null, unit, dollarYear,
      source:{name:t.source, table:null, url:t.sourceUrl, ...(tableReader[t.id] ? {reader:tableReader[t.id]} : {})}, ...(split ? {breakdowns:split.breakdowns} : {}), ...(tablePeriods[t.id] ? {periods:tablePeriods[t.id](t)} : {})};
    return [table, ...(tableInputs[t.id] || []).map(extra => ({...table, ...extra(t)}))];
  }


  function desks() {
    const inv = window.ATLAS_INVESTIGATIONS, home = window.ATLAS_HOUSEHOLD_READER, b = bundle(), extra = inv?.desks || {};
    const tables = [...(window.ATLAS_SURVEYS?.tables || []), ...(window.ATLAS_FAMILY_SECURITY || []), ...(window.ATLAS_DISTRIBUTIONS?.tables || [])];
    return [
      ...(inv?.measures || []).map(([id, title, , records]) => ({id, title, records:records || []})),
      ...Object.entries(home?.deskLabel || {}).map(([id, title]) => ({id, title, records:home.records?.[id] || []})),
      ...[...(b.series || []), ...(b.checkoutSeries || [])].map(s => ({id:s.id, title:s.title, records:seriesRecords(s)})),
      ...(extra.groceryTables || []), ...(extra.place ? [extra.place] : []),
      ...tables.map(t => ({id:t.id, title:t.title, records:tableRecords(t)})),
      ...(extra.asecCross ? [extra.asecCross] : []), ...(extra.editorials || []),

      ...(window.ATLAS_MAP_DEFAULTS?.desks() || [])
    ].map(d => ({id:d.id, title:d.title, records:d.records || []}));
  }
  const bundledTables = () => [...(window.ATLAS_SURVEYS?.tables || []), ...(window.ATLAS_FAMILY_SECURITY || []), ...(window.ATLAS_DISTRIBUTIONS?.tables || [])].map(t => t.id);

  const loose = () => Object.entries(window.ATLAS_INVESTIGATIONS?.sourceOnly || {}).map(([id, records]) => ({id, title:null, records, noDesk:true}));
  const shaped = new Map();
  function recordFor(id) {
    if (typeof id !== 'string' || id.indexOf('.') < 1) return null;
    if (shaped.has(id)) return shaped.get(id);
    const prefix = id.slice(0, id.indexOf('.')), key = id.slice(prefix.length + 1);
    const home = [...desks(), ...loose()].find(d => d.id === prefix);
    const raw = home?.records.find(r => r.key === key);
    if (!raw) return null;
    const record = {
      id, desk:home.noDesk ? null : prefix, label:raw.label,

      labelFor:sel => typeof raw.labelFor === 'function' ? raw.labelFor(sel || {}) : raw.label, kind:raw.kind ?? null, kindAt:raw.kindAt || null, inputs:raw.inputs || null,
      geo:{levels:raw.geo?.levels || null, fixed:raw.geo?.fixed || null, resolve:(place, sel) => unitFor(raw, place, sel || {})},
      period:sel => typeof raw.period === 'function' ? raw.period(sel || {}) : raw.period || null,
      population:raw.population || null, unit:raw.unit ?? null, dollarYear:raw.dollarYear ?? null, source:(typeof raw.source === 'function' ? raw.source() : raw.source) || null,
      breakdowns:raw.breakdowns || [], part:raw.part || null, reliability:raw.reliability || null, reliable:raw.reliable || null,

      periods:typeof raw.periods === 'function' ? (sel, place) => raw.periods(sel || {}, place) : null,
      scopeLabel:raw.scopeLabel || null, dollarText:raw.dollarText || null
    };
    shaped.set(id, record);
    return record;
  }
  const allRecords = () => [...desks(), ...loose()].flatMap(d => d.records.map(r => recordFor(d.id + '.' + r.key)));



  const unit = (level, id, name, short, prose, sameAsPin, has, more = {}) =>
    ({level, id, name, short, prose, members:null, sameAsPin, containsPin:true, caution:null, has, ...more});
  const nation = p => unit('nation', 'US', 'United States', 'U.S.', 'the United States', p.id === 'US', () => true);

  function placeUnit(levels, p, widen = true) {
    const chain = p.kind === 'county' ? ['county', 'state', 'nation'] : p.kind === 'state' ? ['state', 'nation'] : ['nation'];
    const level = widen ? chain.find(l => levels.includes(l)) : levels.includes(p.kind) ? p.kind : null;
    if (!level) return null;
    if (level === 'nation') return nation(p);
    const id = level === 'state' ? p.id.slice(0, 2) : p.id, name = id === p.id ? p.name : placeName(id);
    if (!name) return null;
    return unit(level, id, name, level === 'county' ? shortPlace(name) : name, name, id === p.id,
      level === 'state' ? x => x !== 'US' && String(x).startsWith(id) : x => x === id);
  }

  function regionUnit(p, sel) {
    const inv = window.ATLAS_INVESTIGATIONS, region = sel?.regionCell ?? inv?.regionFor(p.id);
    if (region === '*') return nation(p);
    const name = region && window.ATLAS_SURVEYS?.incomeCube?.dimensions?.[0]?.options?.[region];
    if (!name) return null;
    return unit('census-region', region, name + ' Census region', name + ' region', 'the ' + name + ' Census region', false, x => inv.regionFor(x) === region);
  }
  function groceryUnit(p) {
    const owner = window.ATLAS_LOCAL_GROCERIES, area = owner?.forPlace(p);
    if (!area) return null;
    return unit(area.level === 'metro' ? 'bls-metro-area' : 'census-division', area.seriesId, area.name, area.name, 'the ' + area.name, false,
      x => owner.forPlace({id:x})?.seriesId === area.seriesId);
  }
  function pumpUnit(p) {
    const owner = window.ATLAS_PUMP_PRICES, area = owner?.priceArea?.(p);
    if (!area) return null;
    const level = area.level === 'benchmark' ? 'nation' : area.level;
    const prose = level === 'state' ? area.row.name : level === 'nation' ? 'the United States' : 'the ' + area.scope;
    return unit(level, area.row.id, area.scope, level === 'nation' && area.level !== 'benchmark' ? 'U.S.' : area.scope, prose, level === 'nation' ? p.id === 'US' : level === 'state' && p.kind === 'state',

      x => p.id === 'US' && level === 'nation' ? true : owner.priceArea({id:x}).row.id === area.row.id, {containsPin:area.level !== 'benchmark', caution:area.coverage || null,

        ...(level === 'eia-region' ? {memberStates:Object.keys(window.ATLAS_PUMP_SERIES?.regionForState || {}).filter(id => owner.priceArea({id}).row.id === area.row.id)} : {})});
  }
  function rentUnit(p, year) {
    const area = p.kind === 'county' ? window.ATLAS_BASIC_COSTS?.rentArea(p.id, year) : null;
    if (!area) return null;
    const parts = area.name.replace(/\s+(?:HUD Metro FMR Area|HUD Nonmetro FMR Area|HUD Nonmetro Area|HUD Nonmet\w*|Statutory Exception Area|Exception Area|MSA)$/, '')
      .replace(/, [A-Z]{2}(?:-[A-Z]{2})*(?=$|-)/g, '').split('-');
    const base = [...new Set(parts)].join('-'), county = shortPlace(p.name);


    const plain = text => text.replace(/\s/g, '').toLowerCase();
    const own = area.members.length === 1 && plain(base) === plain(county);
    return unit('hud-fmr-area', area.id, area.name, own ? county : base + ' rent area', own ? county : 'the ' + base + ' rent area', own,
      x => area.members.includes(x), {members:area.members});
  }
  function foodUnit(p) {
    const owner = window.ATLAS_BASIC_COSTS, area = p.kind === 'county' ? owner?.foodArea(p.id) : null;
    if (!area) return null;
    return unit('usda-food-plan-area', area.id, area.name, area.short, (area.article ? 'the ' : '') + area.name, area.onlyPlace === p.id,
      x => owner.foodArea(x)?.id === area.id);
  }


  function needsUnit(p, needs, sel) {
    const owner = window.ATLAS_BASIC_NEEDS;
    if (!owner || p.kind !== 'county') return null;
    const [profile, options] = needs.ask(sel), budget = owner.forPlace(p.id, profile, options);
    const part = needs.part === 'taxes' ? budget.taxes : budget.parts.find(item => item.id === needs.part);
    if (!part) return null;
    const {level, name} = part.geography, stateId = p.id.slice(0, 2);
    const region = () => window.ATLAS_BASIC_NEEDS_DATA?.states?.[stateId]?.[2];

    if (level === 'HUD rent area') return rentUnit(p, window.ATLAS_BASIC_COSTS?.years?.at(-1));
    if (level === 'county') return placeUnit(['county'], p, false);
    if (level === 'state') return unit('state', stateId, name, name, name, false, x => x !== 'US' && String(x).startsWith(stateId));
    if (level === 'Census region') return unit('census-region', name, name + ' Census region', name + ' region', 'the ' + name + ' Census region', false,
      x => window.ATLAS_BASIC_NEEDS_DATA?.states?.[String(x).slice(0, 2)]?.[2] === region());
    if (level === 'city') return unit('city', name, name, name, name, false, x => x === p.id);
    if (level === 'national') return unit('nation-part', name, name, name, 'the ' + name, false, x => x !== 'US');
    return null;
  }
  function snapUnit(p) {
    if (p.kind === 'nation') return nation(p);
    const owner = window.ATLAS_MEAL_AFFORDABILITY, area = owner?.snapArea(p.id);
    if (!area) return null;
    return unit('snap-benefit-area', area.id, area.name, area.short || area.name, (area.article ? 'the ' : '') + area.name, area.onlyState === p.id,
      x => owner.snapArea(x)?.id === area.id);
  }
  function unitFor(raw, place, sel) {
    const p = normal(place), geo = raw.geo || {}, levels = geo.levels || [];
    if (raw.inputs && !levels.length) {

      const parts = [];
      for (const input of raw.inputs) {
        const [id, extra] = Array.isArray(input) ? input : [input, null];
        const record = recordFor(id), found = record?.geo.resolve(p, extra ? {...sel, ...extra} : sel);
        if (!found) return null;
        for (const part of found.parts || [found]) parts.push(part.measure ? part : {...part, measure:id, part:record.part || record.label});
      }
      if (parts.every(part => part.level === parts[0].level && part.id === parts[0].id)) {
        const {measure, part, ...same} = parts[0];
        return same;
      }
      return {level:'calculation', id:parts.map(part => part.level + ':' + part.id).join('+'), name:parts.map(part => part.name).join(' + '),
        short:parts.map(part => part.short).join(' + '), prose:null, members:null, parts,
        sameAsPin:parts.every(part => part.sameAsPin), containsPin:parts.every(part => part.containsPin),
        caution:parts.map(part => part.caution).filter(Boolean).join(' ') || null, has:x => parts.every(part => part.has(x))};
    }
    let found;
    if (geo.fixed) found = unit(levels[0], geo.fixed.id, geo.fixed.name, geo.fixed.short || geo.fixed.name, geo.fixed.prose || geo.fixed.name, false, () => false, {containsPin:false});
    else if (geo.needs) found = needsUnit(p, geo.needs, sel);
    else if (levels.includes('hud-fmr-area')) found = rentUnit(p, geo.at?.(sel));
    else if (levels.includes('usda-food-plan-area')) found = foodUnit(p);
    else if (levels.includes('snap-benefit-area')) found = snapUnit(p);

    else if (levels.includes('bls-metro-area')) found = p.kind === 'nation' && levels.includes('nation') ? nation(p) : groceryUnit(p);
    else if (levels.includes('eia-region')) found = pumpUnit(p);

    else if (levels.includes('pums-area')) { const a = window.ATLAS_RENT_CHANGE?.areaPlace(p); found = a ? unit('pums-area', a.id, a.name, a.short || a.name, a.prose || a.name, a.id === p.id, x => a.id === x || (a.members || []).includes(x), {members:a.members}) : null; }
    else if (levels.includes('census-region')) found = regionUnit(p, sel);
    else found = placeUnit(levels, p, geo.widen !== false);
    if (!found) return null;


    if (geo.shared) {
      const or = text => text + ' or its shared ' + geo.shared;
      found = {...found, name:or(found.name), short:or(found.short), prose:or(found.prose), sameAsPin:false, sharedWith:geo.shared};
    }
    const caution = geo.caution?.(p, sel);
    return caution ? {...found, caution:[found.caution, caution].filter(Boolean).join(' ')} : found;
  }
  function resolve(measureId, place, sel) {
    return recordFor(measureId)?.geo.resolve(place, sel) ?? null;
  }



  const wide = ['usda-food-plan-area', 'snap-benefit-area', 'nation', 'nation-part', 'census-region', 'census-division', 'eia-region'];
  function one(part, p, form) {
    const place = ['nation', 'state', 'county'].includes(part.level);
    if (form === 'full') return part.name;
    if (form === 'scope') return part.level === 'hud-fmr-area' ? part.short : part.name;
    const elsewhere = part.level === 'state' && !part.sameAsPin && place && !/statewide$/.test(part.name) ? part.name + ' statewide' : null;
    if (form === 'card') return elsewhere || part.short;
    if (form === 'map') return elsewhere || (place ? part.name : part.short);
    if (form === 'area') return part.prose;
    return part.prose + (part.members && !part.sameAsPin ? ', which includes ' + shortPlace(p.name) : '');
  }
  function placePhrase(measureId, place, sel, form = 'in') {
    const p = normal(place), found = resolve(measureId, p, sel);
    if (!found) return null;
    if (found.parts) {
      if (form === 'for' || form === 'in' || form === 'area') {
        const items = found.parts.map(part => part.prose + ' (' + part.part + ')');
        return (form === 'in' ? 'across ' : '') + (items.length > 2 ? items.slice(0, -1).join(', ') + ' and ' + items.at(-1) : items.join(' and '));
      }
      return found.parts.map((part, i) => (i ? part.part : capital(part.part)) + ': ' + one(part, p, form)).join('; ');
    }
    const text = one(found, p, form);
    return form === 'in' ? (wide.includes(found.level) && !found.sameAsPin ? 'across ' : 'in ') + text : text;
  }

  const dollarsOf = (record, sel) => typeof record.dollarYear === 'function' ? record.dollarYear(sel || {}) : record.dollarYear;


  const spanWords = text => String(text || '').replace(/\b(\d{4})[–-](\d{2}|\d{4})\b/g, (m, a, b) => a + ' to ' + (b.length === 2 ? a.slice(0, 2) + b : b));


  const plainText = text => spanWords(text).replace(/(\$?[\d,.]+%?)\s*–\s*(\$?[\d,.]+)/g, '$1 to $2')
    .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s*–\s*(?=(January|February|March|April|May|June|July|August|September|October|November|December)\b)/g, '$1 to ').replace(/\s*[–—]\s*/g, ', ');



  const shareBands = [[47.5, 52.5, '1 in 2'], [31, 35.5, '1 in 3'], [23, 27, '1 in 4'], [64.5, 68.5, '2 in 3'], [73, 77, '3 in 4']];
  function shareWords(percent) {
    if (!Number.isFinite(percent)) return null;
    const band = shareBands.find(([low, high]) => percent >= low && percent <= high);
    return band ? band[2] : Math.round(percent) + ' in 100';
  }





  const edgeShare = (n, noun = false) => n <= 0 ? (noun ? 'almost no' : 'almost none') : n >= 100 ? 'nearly all' : null;
  function aboutShare(percent, fractions = true, noun = false) {
    if (!Number.isFinite(percent)) return null;
    return edgeShare(Math.round(percent), noun) || 'about ' + (fractions ? shareWords(percent) : Math.round(percent) + ' in 100');
  }


  function rangeShare(low, high) {
    const a = Math.max(0, Math.round(low)), b = Math.min(100, Math.round(high));
    return a <= 0 && b >= 100 ? 'anywhere from almost none to nearly all' : a <= 0 ? 'at up to about ' + b + ' in 100' : b >= 100 ? 'at about ' + a + ' in 100 or more' : 'between about ' + a + ' and ' + b + ' in 100';
  }


  const KIND_WORDS = [[' City and Borough', 'borough'], [' Census Area', 'census area'], [' Borough', 'borough'], [' Parish', 'parish'],
    [' Municipality', 'municipality'], [' Municipio', 'municipio'], [' Planning Region', 'planning region'], [' city', 'city'], [' County', 'county']];
  function kindWord(place) {
    const id = typeof place === 'string' ? place : place?.id;
    if (id === '11001') return 'district';
    const name = String((typeof place === 'object' && place?.name) || window.ATLAS_SERIES?.places?.[id]?.name || '').split(', ')[0];
    const k = KIND_WORDS.find(([end]) => name.endsWith(end));
    return k ? k[1] : 'county';
  }


  const STATE_KINDS = {'22':['parish', 'parishes'], '02':['borough or census area', 'boroughs and census areas'], '51':['county or city', 'counties and cities'], '72':['municipio', 'municipios']};
  const stateKind = (stateId, many = false) => (STATE_KINDS[String(stateId).slice(0, 2)] || ['county', 'counties'])[many ? 1 : 0];

  function countWords(n) {
    if (!Number.isFinite(n)) return null;
    return Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : Math.round(n).toLocaleString('en-US');
  }

  const shareText = percent => Number.isFinite(percent) ? percent.toFixed(1) + '%' : null;


  function periodPhrase(measureId, sel, form = 'label') {
    const record = recordFor(measureId), period = record?.period(sel);
    if (!period) return null;
    if (form === 'words') return spanWords(period.label);
    if (form === 'short' || form === 'card') return period[form] || period.short || period.label;
    if (form !== 'dollars') return period.label;
    const dollarYear = dollarsOf(record, sel);
    if (dollarYear === null) return null;
    if (dollarYear !== 'nominal') return dollarYear + ' dollars';
    return period.grain === 'month' ? 'that month’s dollars' : period.start === period.end ? 'that year’s dollars' : 'the dollars of each year';
  }



  function peoplePhrase(measureId, sel, form = 'label') {
    const population = recordFor(measureId)?.population;
    const label = form === 'card' && (population?.card || population?.short) || form === 'short' && population?.short ||
      form === 'reader' && (population?.reader || population?.short) ||

      form === 'counted' && (population?.counted || population?.reader || population?.short) || population?.label;
    return typeof label === 'function' ? label(sel || {}) : label || null;
  }



  function dollarPhrase(measureId, sel) {
    const record = recordFor(measureId);
    if (!record) return null;

    if (record.dollarText && /\$/.test(record.unit || '')) return record.dollarText(sel || {});
    const one = (dollarYear, period, paired) => {
      const change = record.kind === 'calculation' && /^%|percentage points/.test(record.unit || '');

      if (dollarYear === 'real') return /\$/.test(record.unit || '') ? 'after inflation (the source does not state the base year)' : 'after inflation';
      if (Number.isFinite(dollarYear)) return (change ? 'after inflation, ' : '') + 'in ' + dollarYear + ' dollars';
      if (dollarYear !== 'nominal') return null;
      if (paired) return 'in the dollars of each year';

      if (period && (String(period.start) === String(period.end) || period.type === 'pooled-5-year' && !/ and /.test(period.label)))
        return 'in ' + (period.grain === 'month' ? monthLabel(String(period.end)) : yearOf(period.end)) + ' dollars';
      return 'not adjusted for inflation';
    };
    const dollarYear = dollarsOf(record, sel), period = record.period(sel);
    if (dollarYear === null || dollarYear === undefined) return null;
    return (Array.isArray(dollarYear) ? dollarYear : [dollarYear]).map(value => one(value, period, Array.isArray(dollarYear))).filter(Boolean).join(' and ') || null;
  }




  function mainDollars(measureId, sel) {
    const record = recordFor(measureId);
    if (!record || !/\$/.test(record.unit || '')) return null;
    const dollarYear = dollarsOf(record, sel), period = record.period(sel);
    if (Number.isFinite(dollarYear)) return String(dollarYear);
    if (dollarYear !== 'nominal' || !period) return null;
    if (String(period.start) === String(period.end) || period.type === 'pooled-5-year' && !/ and /.test(period.label))
      return period.grain === 'month' ? monthLabel(String(period.end)) : String(yearOf(period.end));
    return null;
  }

  function sourcesFor(measureIds) {
    const seen = new Set(), list = [];
    for (const id of measureIds || []) {
      const source = recordFor(id)?.source;
      if (!source?.name || !/^https:\/\//.test(source.url || '') || seen.has(source.url)) continue;
      seen.add(source.url);
      list.push({label:source.name + (source.table && !source.name.includes(source.table) ? ', ' + (source.tableWord || 'table') + ' ' + source.table : ''), url:source.url});
    }
    return list;
  }

  const leading = deskId => { const desk = desks().find(d => d.id === deskId); return desk?.records[0] ? deskId + '.' + desk.records[0].key : null; };


  function levelsOf(record) {
    if (record.geo.levels?.length) return record.geo.levels;
    return [...new Set((record.inputs || []).flatMap(input => { const found = recordFor(Array.isArray(input) ? input[0] : input); return found ? levelsOf(found) : []; }))];
  }

  function inputLevels(record, seen = new Set()) {
    return (record.inputs || []).flatMap(input => {
      const id = Array.isArray(input) ? input[0] : input, found = recordFor(id);
      if (!found || seen.has(id)) return [];
      seen.add(id);
      return [...(found.geo.levels || []), ...inputLevels(found, seen)];
    });
  }
  const levelNames = {'hud-fmr-area':'HUD rent area', 'usda-food-plan-area':'USDA food area', county:'county'};
  function layerFacts(measureId, sel) {
    const record = recordFor(measureId);
    if (!record) return {scope:'national', period:'', note:'', scopeLabel:null};

    const levels = levelsOf(record), county = levels.some(level => Object.hasOwn(levelNames, level) || level === 'bls-metro-area'), state = levels.includes('state') || levels.includes('census-division');
    const scope = record.geo.fixed ? 'national' : county && state ? 'mixed' : county ? 'county' : state ? 'state' : levels.includes('census-region') ? 'regional' : 'national';

    const parts = !record.geo.levels?.length && record.inputs ? record.inputs.map(input => recordFor(Array.isArray(input) ? input[0] : input))
      .flatMap(part => part?.part && levelNames[part.geo.levels?.[0]] ? [part.part + ' by ' + levelNames[part.geo.levels[0]]] : []).join(', ') : '';


    const order = ['state', 'regional', 'national'], words = {state:'state', 'census-region':'regional', nation:'national', 'nation-part':'national'};
    const own = record.geo.levels || [], other = record.inputs ? inputLevels(record).filter(level => !own.includes(level)) : [];
    const wider = own.length ? order.filter(word => other.some(level => words[level] === word)) : [];
    const widerText = wider.length ? 'some parts are ' + (wider.length > 1 ? wider.slice(0, -1).join(', ') + ' or ' + wider.at(-1) : wider[0]) : '';
    return {scope, period:[record.source?.short, periodPhrase(measureId, sel, 'short')].filter(Boolean).join(' · '),
      note:[peoplePhrase(measureId, sel, 'short'), parts, widerText, dollarPhrase(measureId, sel)].filter(Boolean).join(' · '),
      scopeLabel:record.geo.fixed?.label || record.scopeLabel || null};
  }


  const sameUnit = (a, b) => a.parts || b.parts ? !!a.parts && !!b.parts && a.id === b.id : a.level === b.level && a.id === b.id;
  function inside(inner, outer) {
    if (inner.parts || outer.parts || outer.level === 'county') return false;
    if (inner.members) return inner.members.every(id => outer.has(id));

    if (inner.memberStates) return inner.memberStates.length > 0 && inner.memberStates.every(id => outer.has(id));
    if (inner.level === 'county' || inner.level === 'state') return outer.has(inner.id);
    return false;
  }
  const yearOf = value => Number(String(value).slice(0, 4));



  const popKey = side => typeof side.record.population?.key === 'function' ? side.record.population.key(side.sel) : side.record.population?.key;
  function differPeople(x, y, own) {
    if (popKey(x) !== popKey(y) || !x.record.population) return true;
    const items = new Map();
    for (const side of [x, y]) for (const item of side.record.breakdowns || []) if (!item.inKey && !items.has(item.key)) items.set(item.key, item);
    const value = (side, item) => {
      const set = side.sel[item.key];
      return set !== undefined && set !== null && String(set) !== '' ? String(set) : String(item.default ?? '');
    };
    const isWhole = (item, v) => item.whole !== undefined ? v === String(item.whole) : v === '';
    for (const [key, item] of items) {
      const has = side => (side.record.breakdowns || []).some(other => other.key === key);

      if (!has(x) && (x.record.breakdowns || []).length || !has(y) && (y.record.breakdowns || []).length) continue;
      const vx = has(x) ? value(x, item) : String(item.whole ?? ''), vy = has(y) ? value(y, item) : String(item.whole ?? '');
      if (vx === vy) continue;
      if (isWhole(item, vx) && !isWhole(item, vy) && own && Object.hasOwn(own, key)) continue;
      return true;
    }
    return false;
  }


  const pairOf = p => / and /.test(p.label || ''), widthOf = p => p.type === 'pooled-5-year' ? 4 : 0;
  const singleOf = p => !pairOf(p) && yearOf(p.end) - yearOf(p.start) === widthOf(p);
  const memberOf = (P, p) => P.type === p.type && (yearOf(p.end) === yearOf(P.end) || yearOf(p.end) === yearOf(P.start) + widthOf(P));
  function memberPeriod(map, card) {
    return pairOf(map) && singleOf(card) && memberOf(map, card);
  }

  const yearly = t => t === 'single-year' || t === 'edition';
  function endsAt(map, card) {
    return singleOf(map) && pairOf(card) && (memberOf(card, map) || yearly(map.type) && yearly(card.type) && yearOf(card.end) === yearOf(map.end));
  }



  function dollarToken(side) {
    const d = dollarsOf(side.record, side.sel), p = side.period || side.record.period(side.sel);
    const one = p && (String(p.start) === String(p.end) || p.type === 'pooled-5-year' && !/ and /.test(p.label || ''));
    const own = value => value === 'nominal' && one ? (p.grain === 'month' ? String(p.end) : String(yearOf(p.end))) : String(value);
    return (Array.isArray(d) ? d : [d]).map(own).join('+');
  }

  const isMoney = (record, sel) => /\$/.test(record.unit || '') || dollarsOf(record, sel) !== null && dollarsOf(record, sel) !== undefined;



  function relation(a, b) {
    const {relation:r, differs} = differences(a, b);
    return {relation:r, differs};
  }
  function differences(a, b) {
    const sides = [a, b].map(side => {
      const record = recordFor(side.measure), sel = side.selection || {};
      return record && {record, sel, unit:record.geo.resolve(side.place, sel), period:record.period(sel)};
    });
    const [x, y] = sides;
    if (!x || !y || !x.unit || !y.unit || !x.period || !y.period) return {relation:'context only', differs:['unresolved'], nested:false, wider:false, since:null};
    const differs = [];
    const same = sameUnit(x.unit, y.unit), nested = !same && (inside(x.unit, y.unit) || inside(y.unit, x.unit));
    if (!same) differs.push('place');
    if (differPeople(x, y, b.own)) differs.push('people');
    const samePeriod = x.period.type === y.period.type && String(x.period.start) === String(y.period.start) && String(x.period.end) === String(y.period.end) ||
      memberPeriod(x.period, y.period);

    const since = !samePeriod && endsAt(x.period, y.period) ? String(y.period.label).split(' and ')[0] : null;

    const apart = x.period.type === y.period.type && (yearOf(x.period.end) < yearOf(y.period.start) || yearOf(y.period.end) < yearOf(x.period.start) ||
      (x.period.type === 'monthly-series' || x.period.grain === 'month') && (String(x.period.end) < String(y.period.start) || String(y.period.end) < String(x.period.start)));
    if (!samePeriod) differs.push('period');

    const point = p => p.type === 'single-year' || p.type === 'monthly-series' && String(p.start) === String(p.end);
    const series = p => (p.type === 'yearly-series' || p.type === 'monthly-series') && String(p.start) !== String(p.end);
    const month = p => p.type === 'monthly-series' || p.grain === 'month';
    const within = (p, q) => point(p) && series(q) && month(p) === month(q) &&
      (month(p) ? String(p.start) >= String(q.start) && String(p.end) <= String(q.end) : yearOf(p.start) >= yearOf(q.start) && yearOf(p.end) <= yearOf(q.end));
    const money = side => isMoney(side.record, side.sel);

    if (money(x) && money(y) && samePeriod && dollarToken(x) !== dollarToken(y)) differs.push('dollar year');

    const endpoints = p => p.type === 'yearly-series' && / and /.test(p.label || '');
    let result = 'context only';
    if (!differs.length) result = 'same people and period';
    else if (differs.length === 1 && differs[0] === 'period' && within(y.period, x.period)) result = 'same people, within the period';
    else if (differs.length === 1 && differs[0] === 'period' && (apart || endpoints(x.period) && endpoints(y.period))) result = 'same place, different period';
    else if (differs.length === 1 && differs[0] === 'people') result = 'different people';
    else if (differs.length === 1 && differs[0] === 'place' && nested) result = 'wider area';


    return {relation:result, differs, nested, wider:!same && inside(x.unit, y.unit), since};
  }

  function otherDollars(a, b) {
    const [x, y] = [a, b].map(side => {
      const record = recordFor(side.measure), sel = side.selection || {};
      return record && {record, sel, period:record.period(sel)};
    });
    if (!x || !y || !x.period || !y.period || !isMoney(x.record, x.sel) || !isMoney(y.record, y.sel)) return false;
    const samePeriod = x.period.type === y.period.type && String(x.period.start) === String(y.period.start) && String(x.period.end) === String(y.period.end) || memberPeriod(x.period, y.period);

    const raw = side => [dollarsOf(side.record, side.sel)].flat().map(String).join('+');
    return !samePeriod && !(raw(x) === 'nominal' && raw(y) === 'nominal') && dollarToken(x) !== dollarToken(y);
  }



  function pinPhrase(place, form = 'in') {
    const p = normal(place);
    if (form === 'name') return p.name;

    const name = (p.kind === 'nation' ? 'the United States' : form === 'in' || form === 'for' ? p.name : shortPlace(p.name)).replace(/^District of Columbia/, 'the District of Columbia');
    return form === 'for' || form === 'short' ? name : 'in ' + name;
  }



  const worded = (text, place) => String(text).replace(/ ?\{where\?\}/g, place && normal(place).kind !== 'nation' ? ' ' + pinPhrase(place, 'title') : '')
    .replace(/\{where\}/g, pinPhrase(place, 'title'));

  window.ATLAS_MEASURES = {recordFor, resolve, placePhrase, periodPhrase, peoplePhrase, dollarPhrase, mainDollars, sourcesFor, layerFacts, leading, pinPhrase, worded, monthSpan, relation, differences, otherDollars, desks, allRecords, tableFacts, bundledTables,
    shareWords, aboutShare, edgeShare, rangeShare, kindWord, stateKind, countWords, shareText, spanWords, plainText, chosen, monthOptions, shortMonth};
})();
