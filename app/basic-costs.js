(() => {
  'use strict';

  const data = window.ATLAS_BASIC_COST_DATA;
  const profiles = [
    {id: 'adult', label: 'One adult', bedrooms: 0, children: 0, childAges: [], description: 'One adult age 20–50 in a studio home.'},
    {id: 'parent', label: 'One adult and a child age 6–8', bedrooms: 2, children: 1, childAges: [[6, 8]], description: 'One adult age 20–50 and one child age 6–8 in a two-bedroom home.'},
    {id: 'preschool', label: 'One adult and a child who just turned four', bedrooms: 2, children: 1, childAges: [[4, 4]], childAgesMonths: [[48, 48]], foodChildAgeBands: [[4, 5]], description: 'One adult age 20–50 and a child who just turned four (48 months) in a two-bedroom home. USDA’s food allowance covers ages 4–5. The Labor Department’s preschool price covers ages 36–54 months.'},
    {id: 'family', label: 'Two adults and two children', bedrooms: 2, children: 2, childAges: [[6, 8], [9, 11]], description: 'Two adults age 20–50 and two children, ages 6–8 and 9–11, in a two-bedroom home.'}
  ];
  const years = [2022, 2026];
  const snapshots = {2022: data.history[2022], 2026: data};
  const changedMembership = new Set(data.changedMembership);
  const foodScopes = {
    mainland: '48 contiguous states and D.C.',
    anchorage: 'Anchorage',
    hawaii: 'Hawaii'
  };
  const foodShort = {mainland: '48 states and D.C.'};
  const omissions = 'Other bills, including child care, transportation, health care and taxes, are extra.';
  const roundCents = amount => Math.round((amount + Number.EPSILON) * 100) / 100;
  const usd = value => value === null ? null : roundCents(value);

  function foodRegion(id) {
    if (id === '02020') return 'anchorage';
    const state = Number(id.slice(0, 2));
    if (state === 15) return 'hawaii';
    if (state === 2 || state > 56) return null;
    return 'mainland';
  }


  const membersByYear = {};
  function rentArea(id, year = 2026) {
    const snapshot = snapshots[year], code = snapshot?.counties[id];
    if (!code) return null;
    if (!membersByYear[year]) {
      membersByYear[year] = {};
      for (const [county, area] of Object.entries(snapshot.counties)) (membersByYear[year][area] ??= []).push(county);
      for (const list of Object.values(membersByYear[year])) list.sort();
    }
    return {id: code, name: snapshot.areas[code][0], members: membersByYear[year][code]};
  }
  function foodArea(id) {
    const region = /^\d{5}$/.test(id) ? foodRegion(id) : null;
    if (!region) return null;
    return {id: region, name: foodScopes[region], short: foodShort[region] ?? foodScopes[region], article: region === 'mainland',
      onlyPlace: region === 'anchorage' ? id : null};
  }

  function forPlace(placeOrFips, profileId = 'adult', year = 2026) {
    const snapshot = snapshots[year];
    const id = typeof placeOrFips === 'string' ? placeOrFips : placeOrFips?.id;
    const profile = profiles.find(item => item.id === profileId);
    const base = {
      available: false, id, profile: profile?.label ?? null, profileId, bedrooms: profile?.bedrooms ?? null,
      year: Number(year), period: snapshot?.period ?? null, areaId: null, rent: null, food: null, monthly: null, annual: null, area: null,
      foodScope: null, reason: '', note: omissions
    };
    if (!snapshot) return {...base, reason: 'Choose ' + years.map(y => snapshots[y].period).join(' or ') + '.'};
    if (!profile) return {...base, reason: 'Choose one of the listed household examples.'};
    if (!/^\d{5}$/.test(id)) return {...base, reason: 'Choose a county to see the rent for its HUD area.'};
    const code = snapshot.counties[id];
    if (!code) {
      const reason = snapshot.gaps[id] === 'split' ? 'This county spans several HUD rent areas. The rent depends on the town.' :
        'We could not verify one rent benchmark for this county.';
      return {...base, reason};
    }
    const area = snapshot.areas[code];
    const region = foodRegion(id);

    const rent = profile.bedrooms === 0 ? snapshot.studio?.[code] ?? null : area[profile.bedrooms];
    if (rent === null) return {...base, area: area[0], areaId: code, reason: 'HUD publishes no studio rent for this area in this year.'};
    const food = snapshot.food[region]?.[profileId] ?? null;
    const details = {...base, area: area[0], areaId: code, rent, food, foodScope: foodScopes[region] ?? null};
    if (food === null) {
      if (Number(year) === 2022 && ['anchorage', 'hawaii'].includes(region)) {
        return {...details, reason: 'The Alaska and Hawaii food series used here starts in 2023.'};
      }
      const reason = region ? 'USDA publishes a food price here for the two-adult, two-child example only.' :
        'The USDA food plan used here has no matching local figure for this county.';
      return {...details, reason};
    }
    const monthly = roundCents(rent + food);
    return {...details, available: true, monthly, annual: roundCents(monthly * 12)};
  }

  function compare(place, profileId = 'adult') {
    const before = forPlace(place, profileId, 2022), after = forPlace(place, profileId, 2026);
    if (!before.available || !after.available) {
      return {available: false, before, after, change: null, percent: null, reason: before.reason || after.reason};
    }
    if (changedMembership.has(before.id)) {
      return {available: false, before, after, change: null, percent: null,
        reason: 'The two rent areas cover different sets of counties or towns, or their place IDs changed. Read each year separately.'};
    }
    const change = roundCents(after.monthly - before.monthly);
    return {available: true, before, after, change, percent: 100 * change / before.monthly,
      reason: 'Monthly rent and food in the dollars of each year. Other bills are extra.'};
  }

  function table(place, profileId = 'adult', year = 2026) {
    const budget = forPlace(place, profileId, year);
    const sourceIds = Number(year) === 2022 ? [4,5,6,2] : [0,1,7,3,2];
    const sources = sourceIds.map(i => data.sources[i]);
    const profile = profiles.find(item => item.id === profileId);
    const name = typeof place === 'string' ? place : place?.name;

    const measure = budget.available ? 'basic-costs.total' : budget.rent !== null ? 'basic-costs.rent' : null;
    const where = form => measure && window.ATLAS_MEASURES?.placePhrase(measure, place, {budgetProfile: profileId, budgetYear: year}, form) || null;
    const rows = [];
    if (budget.rent !== null) rows.push(['Rent and basic utilities', usd(budget.rent), budget.area, 'HUD FY ' + year + ' rate in effect that September']);
    if (budget.food !== null) rows.push(['Food prepared at home', usd(budget.food), budget.foodScope, 'USDA Thrifty Food Plan, ' + budget.period]);
    if (budget.available) rows.push(['Rent and food combined', usd(budget.monthly), where('full') || 'Illustrative household', budget.period]);
    const rule = profileId === 'family' ? 'Food uses USDA’s published amount for its reference family.' :
      'For the adult, Atlas uses the average of USDA’s two age 20–50 amounts. USDA suggests adding 20% to a one-person food plan or 10% for two people.';
    const method = [profile?.description, 'The bedroom count is an example. HUD’s rent benchmark is around the 40th percentile for recent movers and includes basic utilities. Actual rents can vary within that area.',
      'USDA estimates the cost of preparing all meals at home. Counties in the lower 48 states share one food allowance. Anchorage and Hawaii have separate four-person food allowances.', rule,
      omissions, 'Any annual amount is twelve months at the September price.'].filter(Boolean).join(' ');
    return {
      title: 'What would rent and food cost?', columns: ['Cost', 'Dollars per month', 'Where the figure applies', 'Source and period'],
      rows, scope: [where('scope') || (rows.length ? null : name), budget.profile, budget.period].filter(Boolean).join(' · '),
      method: budget.reason ? budget.reason + ' ' + method : method, source: 'HUD and USDA',
      sourceUrl: sources[0].url, sources
    };
  }

  const periods = Object.fromEntries(years.map(year => [year, snapshots[year].period]));
  window.ATLAS_BASIC_COSTS = {profiles, forPlace, compare, table, years, period: data.period, periods, rentArea, foodArea, omissions};
})();
