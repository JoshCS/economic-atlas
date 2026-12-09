(() => {
  'use strict';
  const data = window.ATLAS_PUMP_SERIES;

  const money = amount => '$' + (Math.round(Math.round(amount * 1000) / 10) / 100).toFixed(2);
  const monthName = month => new Intl.DateTimeFormat('en-US', {
    month: 'short', year: 'numeric', timeZone: 'UTC'
  }).format(new Date(month + '-01T00:00:00Z'));
  const firstMonth = monthName(data.months[0]);
  const lastMonth = monthName(data.months.at(-1));
  const period = firstMonth + '–' + lastMonth;
  const desk = 'pump-prices';

  function priceArea(place) {
    const state = String(place.id).slice(0, 2);
    const direct = data.series[state];
    const region = data.series[data.regionForState[state]];
    const row = direct || region || data.series.US;
    const isCounty = place.kind === 'county' || /^\d{5}$/.test(place.id);

    let scope = 'United States', coverage = '', level = 'nation';
    if (place.id !== 'US') {
      if (direct) {
        level = 'state';
        scope = row.name + ' statewide';
        if (isCounty) coverage = 'This is the statewide pump price. EIA does not publish a price for this county in this series.';
      } else if (region) {
        const name = row.name.replace(/ \(PADD [^)]+\)/, '').replace(' Except California', ' excluding California');
        level = 'eia-region';
        scope = name + ' region';
        coverage = place.name + ' is in EIA’s ' + name + ' region. The price covers the region. The map colors only states with their own published prices.';
      } else {
        level = 'benchmark';
        scope = 'U.S. benchmark';
        coverage = 'EIA publishes no state or regional observation for this selection in this survey. The figures show the U.S. benchmark.';
      }
    }
    return {row, scope, coverage, level};
  }

  function readings(place) {
    const {row, scope} = priceArea(place);
    const points = data.months.map((month, i) => [month, row.prices[i]]);
    const first = row.prices[0], last = row.prices.at(-1);
    const peak = Math.max(...row.prices);
    const peakMonth = monthName(data.months[row.prices.indexOf(peak)]);
    return [

      {label: 'Regular gas', value: money(last), scope, period, desk, measure: desk + '.latest', points,
        scopeLine: scope + ' · per gallon', periodLine: firstMonth + ' ' + money(first) + ' → ' + lastMonth,
        chartLabel: scope + ' monthly retail price per gallon of regular gasoline.'},
      {label: '15-gallon fill-up', value: money(15 * last), scope, period, desk, measure: desk + '.fill15',
        scopeLine: scope + ' · 15 gallons', periodLine: firstMonth + ' ' + money(15 * first) + ' → ' + lastMonth,
        chartLabel: 'Example cost of buying exactly 15 gallons at the monthly average.'},
      {label: 'Highest price', value: money(peak), scope, period, desk, measure: desk + '.peak',
        scopeLine: scope + ' · per gallon', periodLine: peakMonth + ' · peak since ' + firstMonth,
        chartLabel: 'The highest monthly average during ' + period + ' occurred in ' + peakMonth + '.'}
    ];
  }

  function table(place) {
    const {row, scope, coverage} = priceArea(place);
    const first = row.prices[0], last = row.prices.at(-1);
    const change = (last - first) * 15;
    const description = 'Buying 15 gallons at the average price cost ' + money(15 * last) + ' in ' + lastMonth +
      ', ' + money(Math.abs(change)) + (change < 0 ? ' less' : ' more') + ' than in ' + firstMonth + ', ' + window.ATLAS_MEASURES.dollarPhrase(desk + '.fill15') + '.';
    return {
      title: 'Regular gasoline at the pump', scope, sources:[{label:'EIA price areas',url:data.regionSource}], year: period, latestMonth: lastMonth, source: data.source, sourceUrl: data.url,
      summary: [description, coverage].filter(Boolean).join(' '),
      method: [coverage, 'Monthly retail prices for regular gasoline include taxes and average EIA’s weekly prices. Prices are in dollars of the month shown. The fill-up example uses 15 gallons in every month. The highest price is the highest monthly average inside the displayed period. EIA series ' + row.id + '.'].filter(Boolean).join(' '),
      columns: ['Price area', 'Month', 'Dollars per gallon', '15 gallons ($)'],
      rows: data.months.map((month, i) => [row.name, month, row.prices[i], Number((15 * row.prices[i]).toFixed(3))])
    };
  }



  const facts = () => window.ATLAS_MEASURES;
  const yearBefore = () => { const m = data.months, b = m.at(-1), a = (+b.slice(0, 4) - 1) + b.slice(4); return m.includes(a) ? m.indexOf(a) : -1; };


  function chosenRange(place, sel) {
    const {row} = priceArea(place), m = data.months, c = facts().chosen(sel || {});
    const at = k => m.indexOf(k), has = k => !!k && at(k) >= 0 && Number.isFinite(row.prices[at(k)]);
    if (has(c.shown) && has(c.compare) && c.shown !== c.compare) return {start:c.shown < c.compare ? c.shown : c.compare, end:c.shown < c.compare ? c.compare : c.shown};
    return has(c.shown) ? {start:c.shown, end:c.shown, single:true} : null;
  }
  function answer(place, sel = {}) {
    const {row} = priceArea(place), prices = row.prices, m = data.months, last = prices.at(-1);
    const range = chosenRange(place, sel);
    if (range?.single) {
      const span = {pumpStart:range.start, pumpEnd:range.end}, price = prices[m.indexOf(range.start)];
      const where = facts().placePhrase(desk + '.gallon', place, span, 'in'), when = facts().periodPhrase(desk + '.gallon', span);
      return {lead:'Regular gas averaged ' + money(price) + ' a gallon ' + where + ' in ' + when + '.', detail:'A 15-gallon fill-up at that price cost ' + money(15 * price) + '.', comparison:answer(place, {}).comparison};
    }
    if (range) {
      const span = {pumpStart:range.start, pumpEnd:range.end}, a = prices[m.indexOf(range.start)], b = prices[m.indexOf(range.end)];

      const cents = x => Math.round(Math.round(x * 1000) / 10) / 100, change = 100 * (cents(b) / cents(a) - 1);
      const where = facts().placePhrase(desk + '.gallon', place, span, 'in');
      const month = k => facts().periodPhrase(desk + '.gallon', {pumpStart:k, pumpEnd:k});
      const lead = 'Regular gas averaged ' + money(a) + ' a gallon ' + where + ' in ' + month(range.start) + ' and ' + money(b) + ' in ' + month(range.end) + '.';
      const detail = Math.abs(change) < 0.05 ? 'The price was about the same.' : 'That is ' + Math.abs(change).toFixed(1) + '% ' + (change > 0 ? 'more' : 'less') + ', not adjusted for inflation.';
      const observed = prices.map((v, i) => [m[i], v]).filter(([k, v]) => Number.isFinite(v) && k >= range.start && k <= range.end);
      const first = observed[0], peak = observed.reduce((h, r) => r[1] > h[1] ? r : h), end = observed.at(-1);
      const marks = [[first, 'first'], [peak, 'peak'], [end, 'latest']].filter(([r], i, all) => all.findIndex(([x]) => x[0] === r[0]) === i);
      return {lead, detail, comparison: {kind: 'line', answerLine: true, title: 'Regular gas, price per gallon', cents: true,
        when: facts().periodPhrase(desk + '.gallon', span),
        series: m.map((month, i) => [month, Number.isFinite(prices[i]) ? prices[i] : null]).filter(([k]) => k >= range.start && k <= range.end),
        values: marks.map(([r]) => [r[0], r[1]]),


        labels: marks.map(([r, role]) => [r[0], r[1], monthName(r[0]) + (role === 'peak' ? ', highest' : '') + ' · ' + money(r[1]), role === 'latest' || r[0] === end[0] ? 'latest' : role]),
        note: 'Monthly averages, ' + facts().dollarPhrase(desk + '.gallon', span) + '.'}};
    }
    if (!Number.isFinite(last)) return {lead: 'EIA has no price for this area in the latest month.', detail: '', comparison: null};
    const where = facts().placePhrase(desk + '.latest', place, {}, 'in'), when = facts().periodPhrase(desk + '.latest', {});
    const lead = 'Regular gas averaged ' + money(last) + ' a gallon ' + where + ' in ' + when + '.';
    const detail = 'A 15-gallon fill-up at that price cost ' + money(15 * last) + '.';
    const observed = prices.map((v, i) => [m[i], v]).filter(([, v]) => Number.isFinite(v));
    const first = observed[0], peak = observed.reduce((h, r) => r[1] > h[1] ? r : h), end = observed.at(-1);
    const marks = [[first, 'first'], [peak, 'peak'], [end, 'latest']].filter(([r], i, all) => all.findIndex(([x]) => x[0] === r[0]) === i);
    return {lead, detail, comparison: {kind: 'line', answerLine: true, title: 'Regular gas, price per gallon', cents: true,
      when: facts().periodPhrase(desk + '.gallon', {}),
      series: m.map((month, i) => [month, Number.isFinite(prices[i]) ? prices[i] : null]),
      values: marks.map(([r]) => [r[0], r[1]]),
      labels: marks.map(([r, role]) => [r[0], r[1], monthName(r[0]) + (role === 'peak' ? ', highest' : '') + ' · ' + money(r[1]), r[0] === end[0] ? 'latest' : role]),
      note: 'Monthly averages, ' + facts().dollarPhrase(desk + '.gallon') + '.'}};
  }


  function topicReadings(place) {
    const {row, scope} = priceArea(place), m = data.months, j = yearBefore(), last = row.prices.at(-1), before = j >= 0 ? row.prices[j] : NaN;
    const cards = [];
    const us = {id: 'US', kind: 'nation', name: 'United States'};
    if (place.id !== 'US' && row !== data.series.US) cards.push({label: 'Regular gas, U.S. average', value: money(data.series.US.prices.at(-1)), scope: 'U.S. · per gallon', period: lastMonth, desk, measure: desk + '.latest', comparisonPlace: us,
      chartLabel: 'U.S. monthly retail price per gallon of regular gasoline.'});
    else if (Number.isFinite(before)) cards.push({label: 'Price a year earlier', value: money(before), scope: scope + ' · per gallon', period: monthName(m[j]), desk, measure: desk + '.gallon', selection: {pumpStart: m[j], pumpEnd: m[j]},
      chartLabel: 'Price per gallon of regular gasoline in ' + monthName(m[j]) + '.'});
    if (Number.isFinite(before) && Number.isFinite(last) && before > 0) {
      const change = 100 * (last / before - 1);
      cards.push({label: 'Change over twelve months', value: (change > 0 ? '+' : '') + change.toFixed(1) + '%', scope: scope + ' · per gallon', period: monthName(m[j]) + ' – ' + lastMonth, desk, measure: desk + '.change12',
        chartLabel: 'Change in the price per gallon from ' + monthName(m[j]) + ' to ' + monthName(m.at(-1)) + '.'});
    }
    return cards;
  }

  window.ATLAS_PUMP_PRICES = {readings, topicReadings, answer, table, priceArea, chosenRange};
})();
