(() => {
  'use strict';

  const data = window.ATLAS_BASIC_NEEDS_DATA;
  const costs = window.ATLAS_BASIC_COSTS;
  const costData = window.ATLAS_BASIC_COST_DATA;
  const definitions = new Map(data.parts.map(part => [part.id, part]));

  const profiles = costs.profiles.map(profile => ({...profile, earners: data.profiles[profile.id].earners,
    ...(data.rent ? {bedrooms: data.rent.bedrooms[profile.id]} : {})}));
  const foodPlans = [
    {id: 'thrifty', label: 'USDA Thrifty Food Plan'},
    {id: 'low-cost', label: 'USDA Low-Cost Food Plan'}
  ];
  const foodScopes = {mainland: ['national', '48 contiguous states and D.C.'], anchorage: ['city', 'Anchorage'], hawaii: ['state', 'Hawaii']};
  const noState = 'The source has no figure for Puerto Rico or the territories.';
  const cents = amount => Math.round((amount + Number.EPSILON) * 100) / 100;


  function foodRegion(id) {
    if (id === '02020') return 'anchorage';
    const state = Number(id.slice(0, 2));
    if (state === 15) return 'hawaii';
    if (state === 2 || state > 56) return null;
    return 'mainland';
  }

  function describe(id, monthly, geography, extra = {}) {
    const d = definitions.get(id);
    const factor = d.factor ? {series: d.factor, ...data.factors[d.factor]} : null;
    const caution = [d.caution, extra.caution].filter(Boolean).join(' ');
    return {
      id, group: d.group, label: extra.label ?? d.label, monthly: cents(monthly),
      geography: {level: geography[0], name: geography[1]}, kind: d.kind, sourceYear: d.sourceYear,
      dollarMonth: d.dollarMonth, factor, source: extra.source ?? d.source, caution, ...(extra.fields ?? {})
    };
  }




  function solveTaxes(stateId, gridKey, annualBudget, pretax = 0) {
    const rows = Array.isArray(gridKey) ? gridKey : data.taxes.states[stateId]?.[gridKey];
    if (!rows) return null;
    const {start, step, count} = data.taxes.grid;
    const net = i => start + step * i - rows[0][i] - rows[1][i] - rows[2][i];
    const target = annualBudget - pretax;
    for (let i = 0; i < count - 1; i++) {
      const low = net(i), high = net(i + 1);
      if (target < low || target > high || high === low) continue;
      const share = (target - low) / (high - low);
      const between = row => row[i] + (row[i + 1] - row[i]) * share;
      return {
        wages: start + step * (i + share) + pretax, federal: between(rows[0]), state: between(rows[1]), payroll: between(rows[2]),
        statePayroll: rows[3] ? between(rows[3]) : 0
      };
    }
    return null;
  }


  const careGrid = profileId => profileId === 'preschool' ? 'preschoolCare' : profileId + 'Care';



  function careRows(stateId, profileId, careYearly) {
    const levels = data.taxes.careExpense?.[profileId], grids = data.taxes.states[stateId];
    if (!levels) return careGrid(profileId);
    const [from, to, share] = careYearly <= levels.limit ? [grids[profileId], grids[profileId + 'CareLimit'], careYearly / levels.limit] :
      [grids[profileId + 'CareLimit'], grids[careGrid(profileId)], (Math.min(careYearly, levels.high) - levels.limit) / (levels.high - levels.limit)];
    if (!from || !to) return null;
    return [0, 1, 2, 3].map(r => from[r] || to[r] ? (from[r] || to[0].map(() => 0)).map((v, i) => v + ((to[r] || from[0].map(() => 0))[i] - v) * share) : null)
      .filter(row => row !== null);
  }

  function forPlace(placeOrFips, profileId = 'adult', options = {}) {
    const id = typeof placeOrFips === 'string' ? placeOrFips : placeOrFips?.id;
    const profile = profiles.find(item => item.id === profileId);
    const foodPlan = options.foodPlan ?? 'thrifty';


    const includeCare = options.includeCare === undefined ? data.method?.careByDefault === true && (profile?.children ?? 0) > 0 :
      options.includeCare === true;
    const base = {
      available: false, reason: '', missing: [], id, name: null, profileId, profile: profile?.label ?? null,
      period: data.period, options: {foodPlan, includeCare}, careIncluded: false, parts: [], subtotal: null, taxes: null,
      monthly: null, annual: null, requiredIncome: null, hourlyWage: null, earners: profile?.earners ?? null,
      hoursPerEarner: data.taxes.hoursPerEarner, totalsKind: 'calculation',
      note: 'A model of one month, September 2026. It is not a poverty line and it cannot be compared across years.'
    };
    if (!profile) return {...base, reason: 'Choose one of the listed household examples.'};
    if (!foodPlans.some(plan => plan.id === foodPlan)) return {...base, reason: 'Choose the Thrifty or the Low-Cost food plan.'};
    if (!/^\d{5}$/.test(id ?? '')) return {...base, reason: 'Choose a county to see its basic needs budget.'};

    const setup = data.profiles[profileId];
    const stateId = id.slice(0, 2);
    const state = data.states[stateId];
    const name = (typeof placeOrFips === 'object' ? placeOrFips?.name : null) ?? window.ATLAS_SERIES?.places?.[id]?.name ?? 'County ' + id;
    const parts = [], missing = [];
    const lack = (partId, reason) => missing.push({id: partId, label: definitions.get(partId).label, reason});




    const rent = costs.forPlace(id, profileId, 2026);
    const rentAmount = rent.rent === null || !data.rent ? rent.rent :
      profile.bedrooms === 0 ? data.rent.studio[rent.areaId] ?? null : costData.areas[rent.areaId]?.[profile.bedrooms] ?? null;
    if (rentAmount === null) lack('rent', rent.reason || 'HUD publishes no rent of this size for this area.');
    else parts.push(describe('rent', rentAmount, ['HUD rent area', rent.area], {fields: {bedrooms: profile.bedrooms}}));


    const region = foodRegion(id);
    if (foodPlan === 'thrifty') {
      const amount = costData.food[region]?.[profileId] ?? null;
      const source = {name: 'USDA Thrifty Food Plan, September 2026', url: definitions.get('food').source.url};
      if (amount === null) lack('food', region ? 'USDA publishes a Thrifty food amount for this area for the two-adult, two-child example only.' :
        'USDA publishes no food plan amount for this county.');
      else parts.push(describe('food', amount, foodScopes[region], {label: 'Food prepared at home, Thrifty plan', source, fields: {plan: 'thrifty'},
        caution: region === 'mainland' ? '' : 'This area has its own Thrifty amount.'}));
    } else {
      const amount = region === 'mainland' ? data.food.lowCost[profileId] : null;
      const source = {name: 'USDA Low-Cost Food Plan, September 2026', url: definitions.get('food').source.url};
      if (amount === null) lack('food', region ? data.food.lowCostGap : 'USDA publishes no food plan amount for this county.');
      else parts.push(describe('food', amount, foodScopes.mainland, {label: 'Food prepared at home, Low-Cost plan', source, fields: {plan: 'low-cost'},
        caution: 'USDA bases the Low-Cost plan on 2001–02 food data and updates it with food price indexes.'}));
    }

    if (!state) {
      for (const partId of ['health-premium', 'health-oop', 'transport', 'mobile', 'internet', 'civic', 'other']) lack(partId, noState);
    } else {
      const [, stateName, censusRegion] = state;
      const regional = (group, size) => {
        const g = data.spending[group];
        return g.level[size] * g.region[censusRegion] * g.factor / 12;
      };
      const regionGeography = ['Census region', censusRegion];


      const tier = data.premium.tiers[setup.tier];
      parts.push(describe('health-premium', data.premium.states[stateId][setup.tier] / 12, ['state', stateName], {
        label: 'Health insurance premium, employee share, ' + tier + ' coverage', fields: {tier},
        caution: data.premium.highStandardError.includes(stateId) ? 'AHRQ marks this state estimate as having a high standard error.' : ''}));
      parts.push(describe('health-oop', regional('oop', setup.size), regionGeography));


      const t = data.spending.transport;
      let index = data.transport.county[id]?.[setup.index], geography = ['county', name], caution = '';
      if (index === undefined) {
        index = data.transport.state[stateId][setup.index];
        geography = ['state', stateName];
        caution = 'The index has no value for this county’s current boundaries. Atlas uses the state’s index.';
      } else if (data.transport.capped[id] && data.transport.capped[id][setup.index] !== index) {
        caution = 'The county index was ' + data.transport.capped[id][setup.index] + '. Atlas limits the index to the range ' +
          data.transport.bounds.join(' to ') + '.';
      }
      if (data.transport.small.includes(id)) caution += (caution ? ' ' : '') + 'The index for this county rests on very few households or one census tract.';
      parts.push(describe('transport', t.level[setup.size] * index * t.factor / 12, geography, {caution, fields: {countyIndex: index}}));


      parts.push(describe('mobile', regional('mobile', setup.adults), regionGeography));
      parts.push(stateId === '02' ? describe('internet', data.internet.alaska, ['state', 'Alaska'], {caution: 'Alaska has its own amount.'}) :
        describe('internet', data.internet.outsideAlaska, ['national', '49 states and D.C., urban census tracts']));


      parts.push(describe('civic', regional('civic', setup.size), regionGeography));
      parts.push(describe('other', regional('other', setup.size), regionGeography));
    }


    let careIncluded = false;
    if (includeCare && setup.care === 'school-age') {


      const rule = data.care.schoolAgeRule, row = data.care.schoolAge?.[id];
      if (!row) lack('care', 'The Labor Department has no 2022 school-age center price for this county.');
      else {
        careIncluded = true;
        const [weekly, mask] = row, children = rule.children[profileId];
        const filled = mask === null ? 'The workbook does not list every step behind this price.' : mask === 0 ? '' :
          'The Labor Department filled gaps in this price using ' + new Intl.ListFormat('en-US').format(
            ['prices for another age group', 'a price converted to a weekly rate', 'statewide prices',
              'prices at higher-priced centers', 'prices from other years'].filter((_, i) => mask.toString(2).padStart(5, '0')[i] === '1')) + '.';
        parts.push(describe('care', weekly * data.care.weeksPerYear / 12 * rule.fullTimeMonthsPerYear / 12 * data.care.factor * children,
          ['county', name], {label: 'Child care at a center, school age' + (children > 1 ? ', ' + children + ' children' : ''), caution: filled,
            fields: {weeklyPrice2022: weekly, children, fullTimeMonthsPerYear: rule.fullTimeMonthsPerYear, priceFlag: mask}}));
      }
    } else if (includeCare && setup.care === 'none-in-data') {
      lack('care', 'The Atlas child care data has center prices for infants and preschool children only. It has no price for school-age children.');
    } else if (includeCare && setup.care === 'preschool') {
      const price = window.ATLAS_CHILDCARE?.read(id, data.care.priceYear, 'preschool');
      if (!price) lack('care', 'The child care data is not loaded.');
      else if (price.value === null) lack('care', 'The Labor Department has no 2022 preschool center price for this county.');
      else {
        careIncluded = true;
        parts.push(describe('care', price.value * data.care.weeksPerYear / 12 * data.care.factor, ['county', name], {
          label: 'Child care at a center, preschool age', caution: price.grade === 'survey' ? '' : price.note,
          fields: {weeklyPrice2022: price.value, priceGrade: price.grade, priceFlag: price.flag, priceNote: price.note}}));
      }
    }

    const found = {...base, name, parts, careIncluded};
    const stop = list => ({...found, missing: list, reason: 'No total is shown. Missing: ' +
      list.map(item => item.label + ' (' + item.reason + ')').join('; ')});
    if (!state) lack('taxes', noState);
    if (missing.length) return stop(missing);


    const subtotal = cents(parts.reduce((sum, part) => sum + part.monthly, 0));
    const premium = parts.find(part => part.id === 'health-premium');
    const pretax = data.method?.premiumPreTax && premium ? premium.monthly * 12 : 0;
    const careYearly = careIncluded ? 12 * parts.find(part => part.id === 'care').monthly : 0;
    const solved = solveTaxes(stateId, careIncluded ? careRows(stateId, profileId, careYearly) : profileId, subtotal * 12, pretax);
    if (!solved) {
      lack('taxes', 'The budget is outside the range of wages in the tax grid.');
      return {...stop(missing), subtotal};
    }
    const yearlyTax = solved.wages - subtotal * 12;
    const taxes = describe('taxes', yearlyTax / 12, ['state', state[1]], {
      caution: !careIncluded ? '' : data.taxes.careExpense ? 'The federal child and dependent care credit is included, for the yearly cost of the care in this budget.' :
        'The federal child and dependent care credit is included, with care expenses above its limit.',
      fields: {breakdown: {federalIncomeTax: cents(solved.federal / 12), stateIncomeTax: cents(solved.state / 12),
        payrollTax: cents(solved.payroll / 12)}, statePayrollNotIncluded: cents(solved.statePayroll / 12)}});
    const monthly = cents(subtotal + taxes.monthly);
    const annual = cents(monthly * 12);


    const shownParts = parts.map(part => ({...part, dollars: Math.round(part.monthly)}));
    const shownTaxes = {...taxes, dollars: Math.round(monthly) - shownParts.reduce((sum, part) => sum + part.dollars, 0)};
    return {
      ...found, parts: shownParts, available: true, subtotal, taxes: shownTaxes, monthly, annual, requiredIncome: annual,
      hourlyWage: cents(annual / (data.taxes.hoursPerEarner * profile.earners))
    };
  }



  const note = {"what":["A model. It adds public benchmarks, survey averages and one tax model for an example household.","One month: September 2026. There is no other year and no trend.","For the four household examples: one adult; one adult and a child age 6 to 8; one adult and a child who just turned four; two adults and two children.","Every adult in the example works full time.","Built from public sources only: federal agencies and one open-source tax model.","Each part is rounded to the nearest dollar. Taxes take the rounding, so the parts add to the monthly total."],"not":["It is not a poverty line and not an official standard.","It is not what a real household spends. Most parts are average spending by households of that size. For one adult they are the average of single people who work.","It cannot be compared across years. Several parts change only through a national price index.","It is not a local price survey. Only rent, the transportation index and child care differ by county or rent area."],"columns":["Part","Source and year","Geography","Kind","Dollar period"],"parts":[["Rent and utilities","HUD Fair Market Rents, FY 2026: a studio for one adult, two bedrooms for a household with children","HUD rent area","published benchmark","FY 2026"],["Food, Thrifty plan","USDA, September 2026","48 states and D.C.; Anchorage and Hawaii for four people only","published benchmark","September 2026"],["Food, Low-Cost plan","USDA, September 2026","48 states and D.C.","published benchmark","September 2026"],["Health premium, employee share, paid before tax","AHRQ MEPS Insurance Component, Table II, 2025","State","survey estimate","2025, not adjusted"],["Medical costs paid out of pocket","BLS Consumer Expenditure Survey, 2025","Census region","survey estimate","September 2026"],["Transportation","BLS Consumer Expenditure Survey, 2025, times the HUD and DOT Location Affordability Index, version 3","County index on a national amount","Atlas estimate","September 2026"],["Mobile phone","BLS Consumer Expenditure Survey, 2025","Census region","survey estimate","September 2026"],["Home internet","FCC Urban Rate Survey, 2027 survey file","National; Alaska separate","survey estimate","2026, not adjusted"],["Civic engagement","BLS Consumer Expenditure Survey, 2025","Census region","survey estimate","September 2026"],["Other necessities","BLS Consumer Expenditure Survey, 2025","Census region","survey estimate","September 2026"],["Child care (counted for households with a child)","Labor Department county prices, 2022, preschool and school age, moved with the CPI for day care and preschool","County","Atlas estimate","September 2026"],["Taxes","PolicyEngine US 2.153.8, tax year 2026","State and federal rules","model","Tax year 2026"]]};







  const householdNames = {adult: 'One adult', parent: 'One adult and a child age 6 to 8', preschool: 'One adult and a child who just turned 4',
    family: 'Family of four (two adults and two children)'};
  const sourceLine = 'Our estimate from public sources, ' + data.period + ' dollars. Not a government standard.';
  const usMiddle = new Map();
  function renterMiddle(household) {
    if (usMiddle.has(household)) return usMiddle.get(household);

    const H = window.ATLAS_HOUSING_COST_DATA?.periods?.p2024, ids = Object.keys(window.ATLAS_CONTEXT?.counties || window.ATLAS_SERIES?.places || {});
    if (!H || !ids.length) return null;
    const rows = [];
    for (const id of ids) {
      if (id.length !== 5 || id.startsWith('72')) continue;
      const b = forPlace(id, household, {foodPlan: 'low-cost'}), r = H[id];
      if (!b.available || !Number.isFinite(b.monthly)) continue;
      rows.push([id, b, r && Number.isFinite(r[6]) && Number.isFinite(r[7]) ? r[6] - r[7] : 0]);
    }
    rows.sort((a, b) => a[1].annual - b[1].annual || (a[0] < b[0] ? -1 : 1));
    const total = rows.reduce((s, r) => s + r[2], 0);
    let sum = 0, pick = rows.at(-1);
    for (const r of rows) { sum += r[2]; if (sum >= total / 2) { pick = r; break; } }
    const result = {id: pick[0], budget: pick[1], counties: rows.length, renters: total};
    usMiddle.set(household, result);
    return result;
  }
  function budgetFor(placeId, household = 'adult') {
    const profile = profiles.find(item => item.id === household);
    const out = {available: false, placeId, household, monthly: null, annual: null, dollars: data.period, careIncluded: false,
      careNote: '', label: '', source: sourceLine, line: '', county: null, countiesInMiddle: null, reason: ''};
    if (!profile) return {...out, reason: 'Choose one of: adult, parent, preschool, family.'};
    let id = placeId, middle = null;
    if (placeId === 'US') {
      middle = renterMiddle(household);
      if (!middle) return {...out, reason: 'The U.S. middle needs data/housing-cost-history.js and data/series.js.'};
      id = middle.id;
    }
    let b = forPlace(id, household, {foodPlan: 'low-cost'}), careNote = '';
    if (!b.available && profile.children > 0 && b.missing?.length === 1 && b.missing[0].id === 'care') {
      careNote = 'No child care price for this county, so this budget leaves child care out.';
      b = forPlace(id, household, {foodPlan: 'low-cost', includeCare: false});
    }
    if (!b.available) return {...out, reason: b.reason};
    const name = window.ATLAS_SERIES?.places?.[id]?.name ?? 'County ' + id;
    const care = profile.children === 0 ? '' : b.careIncluded ? ', with child care' : ', without child care';
    const label = 'Basic budget, ' + householdNames[household].replace(/^./, c => c.toLowerCase()) + care;
    if (middle) careNote = 'The U.S. figure is the renter-weighted middle county, ' + name + ', among ' + middle.counties.toLocaleString('en-US') +
      ' counties' + (profile.children > 0 ? ' whose budget has child care.' : '.');
    return {...out, available: true, monthly: b.monthly, annual: b.annual, careIncluded: b.careIncluded, careNote, label,
      line: label + ' · ' + sourceLine, county: {id, name}, countiesInMiddle: middle ? middle.counties : null};
  }

  window.ATLAS_BASIC_NEEDS = {profiles, parts: data.parts, foodPlans, forPlace, budgetFor, period: data.period, note};
})();
