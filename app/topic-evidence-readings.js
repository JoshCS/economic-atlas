(() => {
  'use strict';
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const percent = n => Number(n.toFixed(1)) + '%';
  const signed = n => (n > 0 ? '+' : '') + percent(n);
  const card = (label, value, scope, period, desk, extra = {}) => ({label, value, scope, period, desk, ...extra});
  const survey = id => window.ATLAS_SURVEYS.tables.find(t => t.id === id);
  const security = id => window.ATLAS_FAMILY_SECURITY.find(t => t.id === id);
  const detail = id => window.ATLAS_STORIES.stories[id][2]();

  const facts = () => window.ATLAS_MEASURES;
  const when = (measure, s, form) => facts().periodPhrase(measure, s || {}, form), inDollars = (measure, s) => facts().dollarPhrase(measure, s || {});
  const selectedFifths = [0, 2, 4];
  const fifthLabel = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
  const groupCards = (rows, create) => selectedFifths.map(i => create(rows[i], i));

  function income(_story, _page, place) {
    const data = window.ATLAS_PLACE_INCOME, r = data.places[place.id]?.at(-1);
    const scope = place.id === 'US' ? 'United States' : place.name;
    return [
      ['Middle household', 0, money, 'household income before taxes'],
      ['In poverty', 3, percent, 'people of all ages'],
      ['Children in poverty', 6, percent, 'children under 18']
    ].map(([label, col, format, population]) => {
      const n = r?.[col], ok = Number.isFinite(n), measure = 'place-income.' + {0:'median', 3:'poverty-all', 6:'poverty-children'}[col];
      return card(label, ok ? format(n) : 'Unavailable', scope, [when(measure), population, inDollars(measure)].filter(Boolean).join(' · '), 'place-income', {

        measure, selection:{incomeYear:data.years.at(-1)},
        share:ok && col !== 0 ? n : undefined,
        chartLabel:ok ? 'Census 90% interval: ' + format(r[col + 1]) + ' to ' + format(r[col + 2]) + '.' : 'No estimate for this geography.'
      });
    });
  }

  function renters() {
    const cube = window.ATLAS_SURVEYS.incomeCube.cells;
    return [['With children','1'], ['Without children','0']].map(([label, key]) => {
      const row = cube['*/2/' + key];
      return card(label, money(row[0]), 'U.S. renters · median household income', when('asec-cross.median-income') + ' · before taxes', 'asec-cross',
        {measure:'asec-cross.median-income', cube:['*', '2', key], chartLabel:'Children under 18 living in the household at interview.'});
    });
  }

  function distribution(_story,page,place) {
    if(!['state-income','bea-distribution'].includes(page.layer)){
      const desk='place-income-fifths', t=window.ATLAS_INVESTIGATIONS.tableFor(desk,place,page);
      return selectedFifths.map(i=>{
        const r=t.rows[i], usable=r?.[7]==='Shown';
        return card(fifthLabel[i],usable?percent(r[3]):'Unavailable',place.name+' · share of household income','ACS · '+when(desk+'.share',page),desk,{
          measure:desk+'.share', share:usable?r[3]:undefined, chartLabel:usable?'90% margin ±'+r[4]+' percentage points.':r?.[7]||'Share unpublished'});
      });
    }

    const bea = window.ATLAS_CONTEXT.bea, year = bea.state_years.at(-1);
    const national = page.layer === 'bea-distribution' || place.id === 'US', state = bea.states[place.id.slice(0, 2)];
    if (!national && !state) return [];
    const scope = national ? 'U.S. personal income' : state.name + ' statewide · personal income';
    const desk = national ? 'bea-distribution' : 'state-income';
    const nationalShares = bea.national_income_share_pct[year].personal_income;
    return [['Lowest tenth','bottom10_share_pct','0-10%'], ['Highest tenth','top10_share_pct','90-100%']].map(([label, field, band]) => {
      const n = national ? nationalShares[band] : state.personal_income[field].at(-1);
      const range = Number.isFinite(n?.low) && Number.isFinite(n?.high);
      return card(label, range ? n.low + '–' + n.high + '%' : Number.isFinite(n) ? percent(n) : 'Unavailable', scope,
        year + ' · share of total income', desk, {measure:national ? 'bea-distribution.share' : 'state-income.tenth-share', share:Number.isFinite(n) ? n : undefined});
    });
  }

  function economicComparison(story, page, place) {
    const incomes = story !== 'group-inflation', gains = story === 'shared-growth';

    const key = window.ATLAS_INVESTIGATIONS.periodFor(page, gains ? 'income-vs-prices.share-of-gain' : incomes ? 'income-vs-prices.buying-power' : 'group-prices');
    const table = window.ATLAS_INVESTIGATIONS.tableFor(incomes ? 'income-vs-prices' : 'group-prices', place, {...page, comparison:key});
    const years = key.replace('-', '–');
    const scope = gains ? 'U.S. · share of added real income' : incomes ? 'U.S. · change in grocery buying power' : 'U.S. · prices for each group’s purchases';
    const col = gains ? 7 : incomes ? 10 : 4;
    return groupCards(table.rows, (r, i) => {

      const n = incomes && !gains ? window.ATLAS_INVESTIGATIONS.buyingPowerShown(key, i, 'groceries') : r[col];
      return card(fifthLabel[i], Number.isFinite(n) ? (gains ? percent(n) : signed(n)) : 'Unavailable', scope, years, table.id, {
        measure:gains ? 'income-vs-prices.share-of-gain' : incomes ? 'income-vs-prices.buying-power' : 'group-prices.change',
        share:gains && n >= 0 && n <= 100 ? n : undefined,
        chartLabel:gains ? 'Portion of the inflation-adjusted increase in total household income.' :
          incomes ? 'Change in what the group’s mean before-tax income could buy at U.S. grocery prices.' :
            'BEA uses each income group’s spending mix. Its price indexes start in 2000.'
      });
    });
  }


  function spendingMix() {
    const data = window.ATLAS_CONTEXT.income.consumer_expenditure.filter(r => r.classification === 'income_fifth');
    const year = Math.min(...data.map(r => r.year));
    return ['bottom fifth','middle fifth','top fifth'].map((key, i) => {
      const r = data.find(row => row.year === year && row.group === key);
      const share = 100 * (r.housing + r.food_at_home) / r.total_spending;
      return card(fifthLabel[i * 2] + ' in ' + year, percent(share), 'U.S. · spending on housing and groceries', String(year), 'spending-patterns', {measure:'spending-patterns.share', share, selection:{tableYear:year}});
    });
  }


  function burden(_story, page = {}) {
    const food = window.ATLAS_FOOD_BUDGETS, year = food.years.at(-1), spending = page.foodDenominator === 'spending', col = spending ? 6 : 7;
    const rows = food.table.rows.filter(r => r[0] === year && r[1] === 'All food');
    return groupCards(rows, (r, i) => card(fifthLabel[i], percent(r[col]), 'U.S. · food share of ' + (spending ? 'total spending' : 'before-tax income'), String(year), food.table.id, {measure:food.table.id + '.table', share:r[col]}));
  }

  function incomePrices() {
    const series = window.ATLAS_SERIES.incomePrices;
    const year = series[0].observations.at(-1)[0];
    return groupCards(series, (s, i) => {
      const n = new Map(s.observations).get(year);
      return card(fifthLabel[i], signed(n), 'U.S. urban households · inflation', year + ' · avg. year-over-year rate',
        'inflation-fifths', {measure:'inflation-fifths.rate', points:s.observations, chartLabel:'Annual average inflation rate, ' + s.observations[0][0] + '–' + year});
    });
  }

  function cohorts(story) {
    const result = detail(story), service = story === 'service', fedMean = story === 'wealth';

    const values = story === 'middle' ? result.tableRows.map(r => [r[0], r[1]]) : result.chart.values;
    return values.map(([cohort, n], i) => {
      const label = service ? 'Owned a home' : fedMean ? 'Average wealth' : 'Middle household';
      const scope = fedMean ? 'U.S. · ' + (i ? 'millennials and adult Gen Z' : 'boomers') : 'U.S. · ' + cohort.toLowerCase() + (service ? ' · service careers' : '');

      const year = fedMean ? result.tableRows[i][1] + ' · avg. age ≈34 · ' + inDollars('wealth-generations.mean') :
        'Age 35 · born ' + detail('middle').born[i] + (service ? '' : ' · ' + inDollars('age35-study.median'));
      return card(label, service ? percent(n) : money(n), scope, year, result.desk,
        {measure:fedMean ? 'wealth-generations.mean' : service ? 'age35-study.service-owners' : 'age35-study.median', share:service ? n : undefined, sourceUrl:result.url,
          selection:fedMean ? {generation:result.tableRows[i][0]} : service ? {} : {cohort:i}});
    });
  }

  function history(story) {
    const t = survey('scf-age35-history'), first = t.rows[0], last = t.rows.at(-1);
    const scope = 'U.S. families · head aged 30–39';
    if (story === 'top-wealth') {
      return [first, last].map(r => card('Richest tenth’s share', percent(r[6]), scope, r[0] + ' · share of family wealth', t.id, {measure:t.id + '.table', share:r[6]}));
    }
    const span = first[0] + '–' + last[0];

    return [[1,'Middle family'],[2,'90th percentile'],[4,'Homeowners']].map(([col, label]) => card(
      label, col === 4 ? percent(last[col]) : money(last[col]), scope, last[0] + (col === 4 ? '' : ', ' + inDollars(t.id + '.table')),
      t.id, {measure:t.id + '.table', chartLabel:label + ' among families in this age range. ' + span}));
  }

  function studyComparison(story, page, place) {
    const d = detail(story);

    if (story === 'family-wealth') {
      const local = window.ATLAS_PLACE_TOPIC_READINGS, us = {id:'US', kind:'nation', name:'United States'};
      const own = place?.kind === 'county' ? local.readings('local-mobility', page, place).slice(0, 1) : [];
      return [...own, ...local.readings('local-mobility', page, us).slice(0, 1).map(c => ({...c, comparisonPlace:us}))];
    }
    if (story === 'fed') return [
      card('Fed rate target','3.75–4.00%','U.S. · overnight bank lending','Oct 28, 2026','',{measure:'fed.target-range',sourceUrl:d.url}),
      card('Change at the meeting','0 points','U.S. · target range held steady','Oct 28, 2026','',{measure:'fed.target-range',sourceUrl:d.url, chartLabel:'Zero percentage-point change in the target rate range.'})
    ];
    if (story === 'stocks') return d.chart.values.map(([group,n]) => card(group, percent(n), 'U.S. · families owning stock',
      when('stock-ownership.share') + ' · ranked by usual income', d.desk, {measure:'stock-ownership.share', share:n}));
    return d.chart.values.map(([area, n]) => card(area, percent(n), 'Grew up in bottom fifth · reached top fifth',
      'U.S. commuting zones · ' + when('mobility-study.top-fifth'), d.desk, {measure:'mobility-study.top-fifth', share:n}));
  }

  function financialSecurity(story) {
    if (story === 'worker-insurance') {
      const t = security('insurance-employer-size');
      return t.rows.slice(1).map(r => card(r[0], percent(r[3]), 'U.S. full-time, full-year workers · uninsured',
        t.year + ' · private sector, ages 19–64', t.id, {measure:t.id + '.table', share:r[3],chartLabel:'Uninsured all year. 90% margin ±' + r[4] + ' percentage points.'}));
    }
    if (story === 'child-poverty') {

      const t = security('child-poverty-work'), [,withWorker,withoutWorker] = t.rows, millions = n => (n / 1e6).toFixed(1) + ' million';

      return [[withoutWorker[2],'Poor children without a full-time worker',{}],[withWorker[1],'All children with a full-time worker',{childGroup:'all'}],[withoutWorker[1],'All children without one',{childGroup:'all'}]].map(([n,label,selection]) => card(label, millions(n),
        'U.S. · children under 18', String(t.year), t.id, {measure:t.id + '.table',selection,chartLabel:'Full-time worker means an adult at home who worked full time, year-round.'}));
    }
    if (story === 'retirement-income') {



      const t = security('social-security-income'), older = t.rows.find(r => r[0] === 'Reference person 65 or older');
      const scope = 'U.S. · households 65 and older with income', year = String(t.year), millions = n => (n / 1e6).toFixed(1) + ' million', measure = t.id + '.table';
      return [card('Older households with income', millions(older[1]), scope, year, t.id, {measure}),
        card('Half or more from Social Security', millions(older[4]), scope, year, t.id, {measure}),
        card('No Social Security', millions(older[1] * (100 - older[2]) / 100), scope, year, t.id, {measure})];
    }
    const t = security('wealth-and-cash'), r = t.rows.find(r => r[0] === 'Net worth at least $100,000');
    const scope = 'U.S. families worth $100,000+', year = String(t.year);
    const dollarYear = year + ' · ' + inDollars(t.id + '.table');
    const measure = t.id + '.table';

    return [card('Median net worth · worth $100,000+',money(r[1]),scope,dollarYear,t.id,{measure}),card('Median bank balance · worth $100,000+',money(r[2]),scope,dollarYear,t.id,{measure}),
      card('Under $5,000 in bank',percent(r[3]),scope,year,t.id,{measure,share:r[3],chartLabel:'Share with under $5,000 across transaction accounts.'})];
  }

  const readers = {
    income, 'renters-kids':renters, distribution,
    'shared-growth':economicComparison, 'buying-power':economicComparison, 'group-inflation':economicComparison,
    'spending-mix':spendingMix, burden, 'income-prices':incomePrices,
    wealth:cohorts, middle:cohorts, service:cohorts, 'age-history':history, 'top-wealth':history,
    'family-wealth':studyComparison, stocks:studyComparison, mobility:studyComparison, fed:studyComparison,
    'child-poverty':financialSecurity,'retirement-income':financialSecurity,'worker-insurance':financialSecurity,'wealth-cash':financialSecurity
  };
  window.ATLAS_TOPIC_EVIDENCE = {readings(story, page, place) {
    return Object.hasOwn(readers,story) ? readers[story](story, page, place) : undefined;
  }};
})();
