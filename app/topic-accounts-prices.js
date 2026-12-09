(() => {
  'use strict';
  const M = () => window.ATLAS_MEASURES, P = () => window.ATLAS_PANEL;
  const finite = Number.isFinite;
  const capital = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const card = (label, value, extra) => ({label, value, ...extra});

  const upDown = v => (v >= 0 ? 'up ' : 'down ') + Math.abs(v).toFixed(1) + '%';

  const shortName = p => p.id === 'US' ? 'the United States' : String(p.name || M().pinPhrase(p, 'name')).split(', ')[0];
  const agency = name => String(name || '').replace(/^U\.S\. /, '').split(',')[0];


  const cents = x => Math.round(Math.round(x * 1000) / 10) / 100, cents2 = x => '$' + cents(x).toFixed(2);





  function from100(end, when0, when1, inCents) {
    const shown = inCents ? Math.round(end * 100) / 100 : Math.round(end), d = shown - 100;
    const text = v => '$' + (inCents ? v.toFixed(2) : String(v));
    const size = Math.abs(d) < 0.005 ? 'No change' : (d > 0 ? 'Up ' : 'Down ') + (inCents ? Math.abs(d).toFixed(1) : String(Math.abs(d))) + '%';
    return {from:{text:text(100), when:String(when0)}, to:{text:text(shown), when:String(when1)}, size, close:false};
  }

  const changeBox = (label, levels, lines, extra) => card(label, levels.from.text + ' in ' + levels.from.when + ', ' + levels.to.text + ' in ' + levels.to.when,
    {kind:'then-now', valueLines:[levels.from.text + ' in ' + levels.from.when, levels.to.text + ' in ' + levels.to.when], levels, lines, ...extra});


  function priceArea(p) {
    const d = window.ATLAS_CPI_ALL_ITEMS_AREAS;
    if (!d || !p || p.id === 'US') return null;
    const code = d.countyMetro?.[p.id] || d.stateDivision?.[String(p.id).slice(0, 2)], s = code && d.series[code];
    if (!s) return null;
    const cities = String(s.name).split(/\s*[–—]\s*/), listed = cities.length < 2 ? s.name : cities.slice(0, -1).join(', ') + ' and ' + cities.at(-1);
    return {code, s, m:new Map(s.observations), name:listed + (s.level === 'metro' ? ' metro area' : ' Census division')};
  }

  const monthBefore = k => { const t = Number(k.slice(0, 4)) * 12 + Number(k.slice(5)) - 2; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };


  const boxArea = name => /metro area$/.test(name) ? name.replace(/ metro area$/, '').split(/,| and /)[0] + ' metro area' : name;
  const published = (m, k) => finite(m.get(k)) ? k : finite(m.get(monthBefore(k))) ? monthBefore(k) : null;





  function buyingPowerAccount(p, page) {
    const m = M(), Pn = P(), inv = window.ATLAS_INVESTIGATIONS, inc = window.ATLAS_CONTEXT?.income;
    if (!inc || !inv?.periodFor) return null;
    const measure = 'income-vs-prices.buying-power', pairs = inv.endsFor(measure);
    const shown = inv.periodFor({...page, view:'story', story:'buying-power'}, measure), [a, b] = shown.split('-').map(Number);
    const rows = new Map(inc.income_prices.map(r => [r.year, r])), x = rows.get(a), y = rows.get(b);
    if (!x || !y) return null;

    const tenth = v => Number(v.toFixed(1));
    const income = i => 100 * (y.mean_nominal_usd[i] / x.mean_nominal_usd[i] - 1);
    const prices = 100 * (y.price_index_12_month_mean.groceries / x.price_index_12_month_mean.groceries - 1);
    const could = i => 100 * ((1 + income(i) / 100) / (1 + prices / 100) - 1);
    const fifths = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
    const values = fifths.map((g, i) => [g, tenth(could(i))]);
    const fewer = values.every(([, v]) => v < 0), more = values.every(([, v]) => v > 0);
    const period = a + ' to ' + b, low = values[0][1];
    const answer = [(fewer ? 'From ' + period + ', grocery prices rose faster than household income.' : more ? 'From ' + period + ', household income rose faster than grocery prices.' :
      'From ' + period + ', some income groups kept up with grocery prices and some did not.'),


      'The lowest fifth’s average income could buy ' + Math.abs(low).toFixed(1) + '% ' + (low < 0 ? 'fewer' : 'more') + ' groceries.',
      'That is about $' + Math.round(100 + could(0)) + ' of groceries for every $100 it could buy in ' + a + '.',
      'Households are ranked again each year, so the lowest fifth is not the same households.'];
    const figure = {kind:'bars', format:'signedpct1', measure, values,
      title:fewer ? 'Each group could buy fewer groceries' : more ? 'Each group could buy more groceries' : 'What each group could buy in groceries',

      subtitle:'What each group’s average income before taxes could buy. A group is one fifth of households by income.',
      labels:values.map(([g, v]) => g + ' ' + (v > 0 ? '+' : '') + v.toFixed(1) + '%')};

    const income0 = m.recordFor(measure), priceRecord = m.recordFor('income-vs-prices.price-growth');
    const census = agency(income0.source.name), bls = agency(priceRecord?.source?.name);
    const boxSpan = period;




    const groupBox = (i, label, key) => changeBox(label, from100(100 + could(i), a, b, true), ['Groceries its average income could buy', census + ' and ' + bls + ' · ' + boxSpan],
      {scope:'U.S.', period:a + ' and ' + b, desk:'income-vs-prices', measure, selection:{comparison:shown}, groupKey:key});
    const cards = [groupBox(0, p.id === 'US' ? 'Lowest fifth' : 'Lowest fifth, U.S.', 'lowest'), groupBox(4, p.id === 'US' ? 'Highest fifth' : 'Highest fifth, U.S.', 'highest')];

    const areaMap = 'area-grocery-prices.change-years', first = Number(String(window.ATLAS_AREA_GROCERIES?.fromMonth || '').slice(0, 4));
    const mapFrom = finite(first) ? Math.max(a, first) : a;

    const other = shown === '2019-2024' ? pairs[0] : '2019-2024';

    return (fewer || more ? a => a : Pn.fitMove)(Pn.fitMove({measure, people:'Households in five income groups', period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      answer, margin:null, figure, who:[], source:'Source: ' + census + ' income tables and ' + bls + ' prices, ' + period + '.',


      why:'', notIncluded:'',
      next:{story:'buying-power', label:'Would the answer change if we started in ' + other.slice(0, 4) + '?', selection:{comparison:other}},
      cards, cardsCaption:'What each group’s average income could buy in groceries, from $100 worth in ' + a + ', in ' + a + ' dollars.', breakdownChart:null, mapMeasure:areaMap,
      mapLine:layer => layer?.measure === areaMap ? (mapFrom === a ? 'The map shows grocery prices by area, same years. The Atlas has no income groups by area.' :
        'The map shows grocery prices by area from ' + mapFrom + ', the first year it has.') : '',
      mapLabel:layer => layer?.measure === areaMap ? 'Grocery prices, not income:' : '',
      mapFooter:() => 'Price areas shaded by the change in yearly average grocery prices. ' + agency(m.recordFor(areaMap).source.name) + ', ' + mapFrom + ' to ' + b + '.',


      repeats:[prices, low, could(0), could(4), 100 + could(0), 100 + could(4)]}));
  }





  function pricesAccount(p, page) {
    const m = M(), Pn = P(), S = window.ATLAS_SERIES;
    const all = S?.series?.find(s => s.id === 'cpi-all'), pay = S?.checkoutSeries?.find(s => s.id === 'hourly-pay');
    const span = window.ATLAS_STORIES?.payPriceSpan?.({...page, view:'story', story:'prices', periodFor:page.periodFor});
    if (!all || !pay || !span) return null;
    const value = (s, k) => new Map(s.observations).get(k), start = span.start, end = span.end;
    const month = k => m.periodPhrase('cpi-all.series', {view:'desk', desk:'cpi-all', start:k, end:k});
    const measure = 'cpi-all.basket100', source = m.recordFor(measure).source;
    const months = month(start) + ' to ' + month(end), short = start.slice(0, 4) === end.slice(0, 4) ? months : start.slice(0, 4) + ' to ' + end.slice(0, 4);



    const area = priceArea(p), a0 = area ? published(area.m, start) : start, a1 = area ? published(area.m, end) : end;
    const local = !!(area && a0 && a1 && a0 < a1);
    const priceSeries = local ? {observations:area.s.observations} : all, ps = local ? a0 : start, pe = local ? a1 : end;
    const base100 = (s, k, from = start) => 100 * value(s, k) / value(s, from);
    const a = base100(priceSeries, pe, ps), w = base100(pay, end), dollar = n => '$' + Math.round(n);
    const faster = Math.round(w) > Math.round(a), slower = Math.round(w) < Math.round(a);
    const line = (s, from = start, to = end) => s.observations.filter(([k]) => k >= from && k <= to).map(([k, v]) => [k, finite(v) ? base100(s, k, from) : null]);
    const sameMonths = ps === start && pe === end, areaMonths = month(ps) + ' to ' + month(pe);
    const payWho = local ? 'Average hourly pay in the United States' : 'Average hourly pay';
    const answer = [(local ? 'In the ' + boxArea(area.name) + ', prices that cost $100 in ' : 'Prices that cost $100 in ') + month(ps) + ' cost about ' + dollar(a) + ' in ' + month(pe) + '.',


      sameMonths ? (faster ? payWho + ' rose faster, to about ' : slower ? payWho + ' rose more slowly, to about ' : payWho + ' rose about the same, to about ') + dollar(w) + '.' :
        payWho + ' that was $100 in ' + month(start) + ' was about ' + dollar(w) + ' in ' + month(end) + '.'];
    const figure = {kind:'line', answerLine:true, money:true, measure,
      title:!sameMonths ? 'All prices and hourly pay, each from $100' : faster ? 'Hourly pay rose faster than prices' : slower ? 'Prices rose faster than hourly pay' : 'Prices and hourly pay rose about the same',

      subtitle:(sameMonths ? 'Both start at $100 in ' + month(start) + '.' : 'Prices start at $100 in ' + month(ps) + ', pay in ' + month(start) + '.') + ' Prices include rent, food and gas. Pay is the average for an hour of work at private businesses, before taxes.' + (local ? ' Pay is for the United States.' : ''),
      lines:[{label:'All prices', series:line(priceSeries, ps, pe)}, {label:'Hourly pay', series:line(pay)}], values:[['All prices', a], ['Hourly pay', w]]};
    figure.labels = ['All prices · ' + dollar(a), 'Hourly pay · ' + dollar(w)];

    const boxSource = agency(source.name);


    const cards = [changeBox(local ? 'All prices, ' + boxArea(area.name) : 'All prices', from100(a, month(ps), month(pe)), ['Prices people pay, rent, food and gas included', boxSource],
        {scope:local ? area.name : 'U.S.', period:local ? areaMonths : months, desk:local ? 'area-prices' : 'cpi-all', measure:local ? 'area-prices.all-items' : 'cpi-all.change', selection:{start:ps, end:pe, cardSpan:true}, groupKey:'all-prices'}),
      changeBox(local ? 'Average hourly pay, U.S.' : 'Average hourly pay', from100(w, month(start), month(end)), ['For an hour of work at private businesses, before taxes', boxSource],
        {scope:'U.S.', period:months, desk:'hourly-pay', measure:'hourly-pay.change', selection:{start, end, cardSpan:true}, groupKey:'pay'})];
    const areaMap = 'area-prices.all-items', title = window.ATLAS_STORIES?.stories?.['income-prices']?.[1];

    const hour = 100 * (w / a - 1), old = window.ATLAS_STORIES?.stories?.prices?.[2]?.({selection:page})?.pairChart || null;


    return (local ? x => Pn.fitMove(Pn.fitMove(Pn.fitMove(x))) : x => x)(Pn.fitMove({measure, people:m.peoplePhrase(measure, {}, 'reader'), period:months, place:p, placement:{notIncluded:'answer', why:'answer', who:'breakdown', moved:0},
      ...(local ? {placeMeasure:areaMap, tagMeasure:areaMap, selection:{start:ps, end:pe}, area:{name:area.name, code:area.code, start:ps, end:pe}} : {}), cardsCaption:'Each from $100, not adjusted for inflation.',
      answer, margin:null, figure, who:!sameMonths ? [] : ['An hour of average pay bought about ' + Math.abs(hour).toFixed(1) + '% ' + (hour < 0 ? 'less' : 'more') + ' in ' + month(end) + ' than in ' + month(start) + '.'], source:'Source: ' + agency(source.name) + ', consumer prices and pay, ' + months + '.',
      why:!sameMonths ? '' : faster ? 'When pay rises faster than prices, an hour of work buys more.' : slower ? 'When prices rise faster than pay, an hour of work buys less.' : '', notIncluded:'',
      next:title ? {story:'income-prices', label:m.worded ? m.worded(title, p) : title} : null,
      cards, breakdownChart:old, mapMeasure:areaMap,
      mapLine:layer => layer?.measure === areaMap ? 'The map shows the same prices by area, same months.' : '',

      mapFooter:() => 'Price areas shaded by the change in all prices. ' + agency(m.recordFor(areaMap).source.name) + ', ' + months + '.',

      repeats:[a, w]}));
  }





  function foodYearAccount(p, page) {
    const m = M(), Pn = P(), S = window.ATLAS_SERIES;
    const usFood = S?.series?.find(s => s.id === 'cpi-groceries'), all = S?.series?.find(s => s.id === 'cpi-all'), pay = S?.checkoutSeries?.find(s => s.id === 'hourly-pay');
    const span = m.recordFor('cpi-groceries.change')?.period?.({...page, view:'story', story:'food-year'});
    if (!usFood || !all || !pay || !span?.start || !span?.end) return null;



    const gArea = p.id === 'US' ? null : window.ATLAS_LOCAL_GROCERIES?.forPlace(p);
    const gm = gArea ? new Map(gArea.observations) : null, local = !!(gm && finite(gm.get(span.start)) && finite(gm.get(span.end)));
    const food = local ? {...usFood, observations:gArea.observations} : usFood;
    const value = (s, k) => new Map(s.observations).get(k), start = span.start, end = span.end;
    const month = k => m.periodPhrase('cpi-groceries.series', {view:'desk', desk:'cpi-groceries', start:k, end:k});

    const months = month(start) + ' to ' + month(end), short = Number(end.slice(0, 4)) - Number(start.slice(0, 4)) <= 1 ? months : start.slice(0, 4) + ' to ' + end.slice(0, 4);
    const change = (s, a, b) => finite(value(s, a)) && finite(value(s, b)) ? 100 * (value(s, b) / value(s, a) - 1) : null;
    const g = change(food, start, end), a = change(all, start, end), w = change(pay, start, end);
    if (!finite(g)) return null;
    const back = k => (Number(k.slice(0, 4)) - 1) + k.slice(4), year = back(end) === start;
    const measure = 'cpi-groceries.change', source = m.recordFor('cpi-groceries.series').source;
    const word = g < 0 ? 'less' : 'more', bill = Math.round(100 + g);


    const apart = (Number(end.slice(0, 4)) * 12 + Number(end.slice(5))) - (Number(start.slice(0, 4)) * 12 + Number(start.slice(5)));
    const opener = apart < 12 ? '' : g < 0 ? 'Yes. ' : 'No. ';
    const answer = [opener + (local ? 'In the ' + boxArea(gArea.name) + ', groceries cost ' : 'Groceries cost ') + Math.abs(g).toFixed(1) + '% ' + word + ' in ' + month(end) + ' than in ' + month(start) + '.',
      bill === 100 ? 'A $100 grocery bill stayed about $100.' : 'A $100 grocery bill became about $' + bill + '.',
      ...(apart < 12 ? ['Grocery prices have a seasonal pattern, so a change over a few months can reflect the time of year.'] : [])];


    const readings = food.observations.filter(([, v]) => finite(v)), last = readings.at(-1)[0];
    const picked = !!m.chosen?.({...page, view:'story', story:'food-year'})?.from;
    const gap = !picked && last !== end && !finite(value(food, back(last))) ? 'There is no reading for ' + month(back(last)) + ', so the latest full year ends in ' + month(end) + '.' : '';
    const line = food.observations.filter(([k]) => k >= start && k <= end).map(([k, v]) => [k, finite(v) ? 100 * v / value(food, start) : null]);
    const figure = {kind:'line', answerLine:true, money:true, measure:'cpi-groceries.basket100',
      title:(g < 0 ? 'Groceries cost less than ' : 'Groceries cost more than ') + (year ? 'a year before' : 'in ' + month(start)),
      subtitle:['Starts at $100 in ' + month(start) + '.', gap].filter(Boolean).join(' '),
      lines:[{label:'Groceries', series:line}], values:[['Groceries', 100 + g]]};
    figure.labels = ['Groceries · $' + bill];

    const boxSource = agency(source.name), up = v => (v >= 0 ? 'up ' : 'down ') + Math.abs(v).toFixed(1) + '%';


    const us = local ? ', U.S.' : '', cards = [];
    cards.push(changeBox(local ? 'Groceries, ' + boxArea(gArea.name) : 'Groceries', from100(100 + g, month(start), month(end), true), ['Food to eat at home', boxSource],
      {scope:local ? gArea.name : 'U.S.', period:months, desk:local ? 'area-grocery-prices' : 'cpi-groceries', measure:local ? 'area-grocery-prices.change-year' : measure, selection:{start, end, cardSpan:true}, groupKey:'groceries'}));
    if (finite(a)) cards.push(changeBox('All prices' + us, from100(100 + a, month(start), month(end), true), ['All prices include groceries', boxSource],
      {scope:'U.S.', period:months, desk:'cpi-all', measure:'cpi-all.change', selection:{start, end, cardSpan:true}, groupKey:'all-prices'}));
    if (finite(w)) cards.push(changeBox('Average hourly pay' + us, from100(100 + w, month(start), month(end), true), ['At private businesses, before taxes', boxSource],
      {scope:'U.S.', period:months, desk:'hourly-pay', measure:'hourly-pay.change', selection:{start, end, cardSpan:true}, groupKey:'pay'}));

    const hour = finite(w) ? 100 * ((1 + w / 100) / (1 + g / 100) - 1) : null;
    const areaMap = 'area-grocery-prices.change-year', next = window.ATLAS_STORIES?.stories?.groceries?.[1];


    return (local ? x => Pn.fitMove(Pn.fitMove(Pn.fitMove(x))) : x => x)(Pn.fitMove({measure, people:m.peoplePhrase('cpi-groceries.series', {}, 'reader'), period:months, place:p, placement:{notIncluded:'answer', why:'answer', who:'breakdown', moved:0},
      ...(local ? {placeMeasure:'area-grocery-prices.change-year', tagMeasure:'area-grocery-prices.change-year', selection:{start, end}, area:{name:gArea.name}} : {}), cardsCaption:'Each from $100, not adjusted for inflation.',
      ...(year ? {} : {heading:'Did groceries get cheaper from ' + (start.slice(0, 4) === end.slice(0, 4) ? month(start).split(' ')[0] + ' to ' + month(end) : months) + '?'}),
      answer, margin:null, figure, who:finite(hour) ? ['An hour of average pay bought about ' + Math.abs(hour).toFixed(1) + '% ' + (hour < 0 ? 'fewer' : 'more') + ' groceries in ' + month(end) + ' than in ' + month(start) + '.'] : [],
      source:'Source: ' + agency(source.name) + ', consumer prices, ' + months + '.',

      why:!year || Math.abs(g) >= 3 ? '' : g > 0 ? 'Prices that rise slowly still make the weekly shop cost more.' : g < 0 ? 'A small drop still lowers the cost of the weekly shop.' : '', notIncluded:'',
      next:next ? {story:'groceries', label:m.worded ? m.worded(next, p) : next} : null,

      cards, breakdownChart:window.ATLAS_STORIES?.stories?.['food-year']?.[2]?.({selection:page})?.pairChart || null, mapMeasure:areaMap,
      mapLine:layer => layer?.measure === areaMap ? 'The map shows the same grocery prices by area, same months.' : '',

      mapFooter:() => 'Price areas shaded by the change in grocery prices. ' + agency(m.recordFor(areaMap).source.name) + ', ' + months + '.',


      repeats:[g, 100 + g, ...(finite(a) ? [a, 100 + a] : []), ...(finite(w) ? [w, 100 + w] : [])]}));
  }





  function octPricesAccount(p, page) {
    const m = M(), Pn = P(), S = window.ATLAS_SERIES;
    const find = id => S?.series?.find(s => s.id === id) || S?.checkoutSeries?.find(s => s.id === id);
    const usFood = find('cpi-groceries'), all = find('cpi-all'), gas = find('cpi-gas'), eggs = find('retail-eggs');
    const span = m.recordFor('cpi-groceries.change')?.period?.({...page, view:'story', story:'oct-prices'});
    if (!usFood || !span?.start || !span?.end) return null;



    const gArea = p.id === 'US' ? null : window.ATLAS_LOCAL_GROCERIES?.forPlace(p);
    const gm = gArea ? new Map(gArea.observations) : null, local = !!(gm && finite(gm.get(span.start)) && finite(gm.get(span.end)));
    const food = local ? {...usFood, observations:gArea.observations} : usFood, us = local ? ', U.S.' : '';
    const value = (s, k) => s ? new Map(s.observations).get(k) : undefined, start = span.start, end = span.end;
    const month = k => m.periodPhrase('cpi-groceries.series', {view:'desk', desk:'cpi-groceries', start:k, end:k});
    const months = month(start) + ' to ' + month(end);
    const change = s => finite(value(s, start)) && finite(value(s, end)) ? 100 * (value(s, end) / value(s, start) - 1) : null;
    const g = change(food);
    if (!finite(g)) return null;
    const next1 = k => { const t = Number(k.slice(0, 4)) * 12 + Number(k.slice(5)); return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
    const a = change(all), gs = change(gas), same = Math.abs(g) < 0.05;
    const moved = (v, what) => what + (Math.abs(v) < 0.05 ? ' stayed about the same' : (v < 0 ? ' fell ' : ' rose ') + Math.abs(v).toFixed(1) + '%');


    const answer = [(local ? 'In the ' + boxArea(gArea.name) + ', ' : '') + moved(g, local ? 'grocery prices' : 'Grocery prices') + ' from ' + months + '.', ...(finite(a) ? [moved(a, local ? 'All prices in the United States' : 'All prices') + ' over the same months.'] : [])];
    const faster = finite(a) && Number(g.toFixed(1)) > Number(a.toFixed(1)), slower = finite(a) && Number(g.toFixed(1)) < Number(a.toFixed(1));
    const rows = [[local ? 'Groceries, ' + gArea.name : 'Groceries', g], ...(finite(a) ? [['All prices' + us, a]] : []), ...(finite(gs) ? [['Gas' + us, gs]] : [])];
    const figure = {kind:'bars', format:'signedpct1', measure:'cpi-groceries.change', values:rows.map(([l, v]) => [l, Number(v.toFixed(1))]),
      title:same ? 'Groceries cost about the same' : faster ? 'Groceries rose more than all prices' : slower ? (g < 0 ? 'Groceries got cheaper' : 'Groceries rose less than all prices') : 'Groceries and all prices moved about the same',


      subtitle:'All prices include groceries and gas. ' + (/^unadjusted|^not seasonally/i.test(food.seasonalAdjustment || '') ? 'These indexes are not adjusted for the season. ' : '') +
        (next1(start) === end ? 'A change from one month to the next can reflect the usual seasonal pattern of food prices.' : '')};
    figure.subtitle = figure.subtitle.trim();
    figure.labels = rows.map(([l, v]) => l + ' ' + (v > 0 ? '+' : '') + v.toFixed(1) + '%');
    const source = m.recordFor('cpi-groceries.series').source;

    const cards = [];



    const sameYear = start.slice(0, 4) === end.slice(0, 4), name = k => sameYear ? month(k).split(' ')[0] : month(k);
    const between = sameYear ? name(start) + ' to ' + month(end) : months;
    const shelf = (id, label, unit) => { const s = find(id), x = value(s, start), y = value(s, end), r = m.recordFor(id + '.series');
      if (!finite(x) || !finite(y) || !r) return;
      const lines = [name(start) + ': ' + cents2(x), name(end) + ': ' + cents2(y)];


      const levels = Pn.changeLevels({value:x, period:name(start)}, {value:y, period:name(end)}, {shown:cents, text:cents2});
      cards.push(card(us ? label.replace(', price per ', ', U.S. price per ') : label, lines.join(', '), {kind:'then-now', valueLines:lines, levels, groupKey:id.replace(/^retail-/, ''),
        scope:'U.S.', period:months, desk:id, measure:id + '.series', selection:{start, end, cardSpan:true},
        lines:[unit + ', ' + between, plainAgency(r.source.name) + ' · ' + (sameYear ? end.slice(0, 4) : start.slice(0, 4) + ' to ' + end.slice(0, 4))]})); };
    shelf('retail-eggs', 'Eggs, price per dozen', 'Average shelf price, large Grade A');
    shelf('retail-milk', 'Milk, price per gallon', 'Average shelf price, whole milk');
    const areaMap = 'area-grocery-prices.change-month', next = window.ATLAS_STORIES?.stories?.['food-year']?.[1];

    const old = window.ATLAS_STORIES?.stories?.['oct-prices']?.[2]?.({selection:page})?.pairChart || null;
    return Pn.fitMove({measure:'cpi-groceries.change', people:m.peoplePhrase('cpi-groceries.series', {}, 'reader'), period:months, place:p, placement:{notIncluded:'answer', why:'answer', moved:0}, ...(local ? {placeMeasure:'area-grocery-prices.change-month', tagMeasure:'area-grocery-prices.change-month', selection:{start, end}, area:{name:gArea.name}} : {}),
      answer, margin:null, figure, who:[], source:'Source: ' + agency(source.name) + ', consumer prices, ' + months + '.',
      why:'', notIncluded:'', next:next ? {story:'food-year', label:next} : null,

      cards, cardsCaption:cards.length ? 'Average shelf prices in cities across the United States, ' + m.dollarPhrase('retail-eggs.series') + '.' : '', breakdownChart:old, mapMeasure:areaMap,
      mapLine:layer => layer?.measure === areaMap ? 'The map shows the same grocery prices by area, same months.' : '',

      mapFooter:() => 'Price areas shaded by the change in grocery prices. ' + agency(m.recordFor(areaMap).source.name) + ', ' + months + '.',

      repeats:[g, a]});
  }




  function gasAccount(p, page) {
    const m = M(), Pn = P(), G = window.ATLAS_PUMP_PRICES, D = window.ATLAS_PUMP_SERIES;
    if (!G || !D) return null;
    const {row, scope} = G.priceArea(p), months = D.months, at = k => months.indexOf(k);

    const range = G.chosenRange(p, {...page, view:'story', story:'gas', periodShown:page.periodShown || months.at(-1)});
    const back = k => (Number(k.slice(0, 4)) - 1) + k.slice(4);
    const end = range ? range.end : months.at(-1), start = range && !range.single ? range.start : back(end);
    const price = k => at(k) >= 0 && finite(row.prices[at(k)]) ? row.prices[at(k)] : null;

    const cents = x => Math.round(Math.round(x * 1000) / 10) / 100, money = x => '$' + cents(x).toFixed(2);
    const a = price(start), b = price(end);
    if (!finite(b)) return null;
    const month = k => m.periodPhrase('pump-prices.gallon', {pumpStart:k, pumpEnd:k});
    const span = {pumpStart:finite(a) ? start : end, pumpEnd:end}, where = m.placePhrase('pump-prices.gallon', p, span, 'in');
    const months2 = finite(a) ? month(start) + ' to ' + month(end) : month(end);
    const source = m.recordFor('pump-prices.gallon').source, src = agency(source.name);
    const yearApart = back(end) === start, before = yearApart ? 'a year before' : 'in ' + month(start);
    const fill = x => '$' + (15 * cents(x)).toFixed(2), diff = finite(a) ? 15 * (cents(b) - cents(a)) : null;

    const answer = finite(a) ? ['Regular gas cost ' + money(b) + ' a gallon ' + where + ' in ' + month(end) + ', ' + (cents(b) > cents(a) ? 'up from ' : cents(b) < cents(a) ? 'down from ' : 'the same as ') + money(a) + ' ' + before + '.',

        ...(Math.abs(diff) < 0.005 ? [] : ['That is $' + Math.abs(diff).toFixed(2) + (diff > 0 ? ' more' : ' less') + ' for a 15-gallon fill-up.'])]
      : ['Regular gas cost ' + money(b) + ' a gallon ' + where + ' in ' + month(end) + '.', 'A 15-gallon fill-up cost ' + fill(b) + '.'];

    const obs = months.map((k, i) => [k, row.prices[i]]).filter(([k, v]) => finite(v) && (!finite(a) || k >= start) && k <= end);
    const hi = obs.reduce((h, r) => r[1] > h[1] ? r : h), lo = obs.reduce((h, r) => r[1] < h[1] ? r : h);

    const line = finite(a) ? G.answer(p, {view:'story', story:'gas', periodFor:'gas', periodShown:end, periodCompare:start}).comparison : G.answer(p, {}).comparison;
    const figure = {...line, measure:'pump-prices.gallon',
      title:finite(a) ? (cents(b) > cents(a) ? 'Gas cost more than ' + before : cents(b) < cents(a) ? 'Gas cost less than ' + before : 'Gas cost the same as ' + before) : line.title,
      subtitle:'Monthly average price per gallon, with taxes, not adjusted for inflation.'};

    figure.labels = (line.labels || []).map(l => Object.assign([...l], {toString:() => l[2]}));
    const boxLine = src + ' · ' + months2, cards = [];





    const own = scope === 'United States' || scope === m.pinPhrase(p, 'name'), named = t => own ? capital(t) : scope + ': ' + t;
    const level = (x, k) => ({value:x, period:month(k)}), shownCents = {shown:cents, text:money};
    if (finite(a) && a > 0) cards.push(changeBox(named(yearApart ? 'a year apart' : 'from ' + month(start)), Pn.changeLevels(level(a, start), level(b, end), shownCents),
      ['Price per gallon, with taxes', boxLine], {scope, period:months2, desk:'pump-prices', measure:'pump-prices.gallon', selection:{pumpStart:start, pumpEnd:end}, groupKey:'change'}));
    if (finite(a) && obs.length > 2 && lo[0] !== obs[0][0] && lo[0] !== obs.at(-1)[0])
      cards.push(changeBox(named('from the lowest month'), Pn.changeLevels(level(lo[1], lo[0]), level(b, end), shownCents),
        ['The lowest month between these two months', boxLine], {scope, period:month(lo[0]) + ' to ' + month(end), desk:'pump-prices', measure:'pump-prices.gallon', selection:{pumpStart:lo[0], pumpEnd:lo[0]}, endMonth:end, groupKey:'low'}));


    if (!finite(a)) {
      const all = months.map((k, i) => [k, row.prices[i]]).filter(([, v]) => finite(v)), top = all.reduce((h, r) => r[1] > h[1] ? r : h);
      const whole = month(all[0][0]) + ' to ' + month(all.at(-1)[0]);
      cards.push(card('Highest price, ' + whole, money(top[1]) + ' a gallon', {scope, period:month(top[0]), desk:'pump-prices', measure:'pump-prices.gallon', selection:{pumpStart:top[0], pumpEnd:top[0]},
        lines:[month(top[0]) + ', not adjusted for inflation', src + ' · ' + whole]}));
      cards.repeated = top[1];
    }

    const us = D.series.US, usPrice = us.prices[at(end)];
    const who = row !== us && finite(usPrice) ? ['The average for the United States was ' + money(usPrice) + ' a gallon in ' + month(end) + '.'] : [];
    const areaMap = 'pump-prices.latest', next = window.ATLAS_STORIES?.stories?.prices?.[1];


    return Pn.fitMove({measure:'pump-prices.gallon', people:'Gas stations, prices with taxes', period:months2, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      answer, margin:null, figure, who, source:'Source: ' + src + ', gas prices, ' + months2 + '.', why:'', notIncluded:'',
      next:next ? {story:'prices', label:next} : null, noDollars:true, selection:{pumpStart:finite(a) ? start : end, pumpEnd:end},

      defaultCompare:finite(a) && !(range && !range.single) ? start : null,
      cards, cardsCaption:cards.some(c => c.levels) ? 'Prices are not adjusted for inflation.' : '', breakdownChart:null, mapMeasure:areaMap,
      mapLine:layer => layer?.measure === areaMap && !layer.groupViewed ? 'The map shows the price in ' + m.periodPhrase(areaMap, page, 'label') + ', by state where the federal energy agency publishes one.' : '',

      mapFooter:() => 'States shaded by the price of regular gas. ' + src + ', ' + m.periodPhrase(areaMap, page, 'label') + '.',


      repeats:[b, ...(finite(a) ? [a] : []), ...(obs.length ? [lo[1]] : []), ...(finite(usPrice) ? [usPrice] : []), ...(finite(cards.repeated) ? [cards.repeated] : [])]});
  }





  function groceriesAccount(p, page) {
    const m = M(), Pn = P(), A = window.ATLAS_MEAL_AFFORDABILITY;
    if (!A) return null;


    const snapMode = page.foodMode === 'snap' || (!page.foodMode && page.priceMap === 'food-snap-gap');
    const f = A.forId(p.id), measure = 'food-affordability.meal-week', record = m.recordFor(measure), year = String(A.year);
    const money = n => '$' + Math.round(n).toLocaleString('en-US');

    const name = p.id === 'US' ? 'the United States' : m.pinPhrase(p, 'name');


    const averaged = p.kind !== 'county', model = averaged ? 'Atlas average of county figures from the ' + agency(record.source.name) + ' model' : agency(record.source.name) + ' model';
    const source = 'Source: ' + model + (averaged ? ', and ' : ' and ') + 'Census Bureau income, ' + year + '.';
    const base = {measure, people:m.peoplePhrase(measure, {}, 'short'), period:year, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      next:{story:'buying-power', label:window.ATLAS_STORIES?.stories?.['buying-power']?.[1] || ''},


      mapLine:layer => [measure, 'food-affordability.share'].includes(layer?.measure) && !['food-income-share', 'food-snap-gap'].includes(page.priceMap) && page.foodMode !== 'snap' ?
        'The map shows the same weekly cost by state and county, ' + year + '.' : '',

      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the cost of a week of modest meals for one person, ' + m.dollarPhrase(measure, {}) + '. ' + agency(record.source.name) + ', ' + year + '.'};

    if (!(f.week > 0)) {
      const state = p.kind === 'county' ? {id:p.id.slice(0, 2), kind:'state'} : null, us = {id:'US', kind:'nation', name:'United States'};
      const w = state && A.forId(state.id).week > 0 ? {...state, name:m.pinPhrase(state, 'name')} : p.id === 'US' ? null : us;
      const inner = w ? groceriesAccount(w, page) : null;
      return {...base, noFigure:true, answer:['There is no published meal estimate for ' + m.pinPhrase(p, 'name') + ' for ' + year + '.'], breakdownChart:null,
        instead:inner ? {place:w, account:Pn.fitMove(Pn.fitMove(inner)), heading:'Here is ' + shortName(w) + ' instead:'} : null,
        cards:inner ? inner.cards : [], cardsCaption:inner ? w.name + ' is shown instead.' : '', repeats:inner?.repeats || []};
    }
    if (snapMode) return snapAccount(p, page, f, base, {name, money, cents2, year, record, averaged});
    const answer = ['In ' + name + ', a week of modest meals for one person cost about ' + money(f.week) + ' at the end of ' + year + '.',
      'That is about ' + cents2(f.meal) + ' a meal.'];
    const low = 30000, lowWeek = low / 52, lowShare = 100 * f.week / lowWeek;
    const rows = [...(f.share > 0 ? [['The middle household', f.share]] : []), ['A household on ' + money(low) + ' a year', lowShare]];
    const figure = {kind:'bars', format:'pct1', measure:'food-affordability.share', values:rows.map(([l, v]) => [l, Number(v.toFixed(1))]),
      title:'The same meals take more of a smaller income',


      subtitle:'An example: one person’s meals against a whole household’s week of income before taxes. ' + (f.weeklyIncome > 0 ? 'The middle household (half earn more, half less) had ' + money(f.weeklyIncome) + ' a week; ' : '') +
        money(low) + ' a year is ' + money(lowWeek) + ' a week.',
      labels:rows.map(([l, v]) => l + ' ' + v.toFixed(1) + '%')};



    const who = Number.isFinite(f.gap) && f.weeklySnap > 0 ? [f.gap >= 0 ? 'At its most, SNAP, the federal food benefit, leaves ' + cents2(f.gap) + ' a week of these meals to pay another way.' :
      'At its most, SNAP, the federal food benefit, pays ' + cents2(-f.gap) + ' a week more than these meals cost.'] : [];



    const weekBox = (q, label, key, line) => { const g = A.forId(q.id); return g.week > 0 ? card(label, money(g.week) + ' a week', {scope:m.pinPhrase(q, 'name'), period:year, desk:'food-affordability', measure,
      groupKey:key, lines:[line, agency(record.source.name) + ' · ' + year]}) : null; };


    const own = 'County figure', avg = 'Atlas average of county figures';
    const stateOf = p.kind === 'county' ? {id:p.id.slice(0, 2), kind:'state'} : null;

    const boxes = p.id === 'US' ? (() => { const ids = Object.keys(window.ATLAS_SERIES?.places || {}).filter(id => id.length === 2 && id !== '72' && id !== 'US' && A.forId(id).week > 0);
        if (!ids.length) return [];
        const lo = ids.reduce((x, id) => A.forId(id).week < A.forId(x).week ? id : x), hi = ids.reduce((x, id) => A.forId(id).week > A.forId(x).week ? id : x);
        const q = id => ({id, kind:'state', name:m.pinPhrase({id, kind:'state'}, 'name')});

        return [weekBox(q(lo), 'Lowest', 'low', m.pinPhrase(q(lo), 'name') + ', ' + avg.toLowerCase().replace('atlas', 'Atlas')), weekBox(q(hi), 'Highest', 'high', m.pinPhrase(q(hi), 'name') + ', ' + avg.toLowerCase().replace('atlas', 'Atlas'))]; })() :
      [weekBox(p, String(m.pinPhrase(p, 'name')).split(', ')[0], 'place', p.kind === 'county' ? own : avg), ...(stateOf ? [weekBox({...stateOf, name:m.pinPhrase(stateOf, 'name')}, m.pinPhrase(stateOf, 'name'), 'state', avg)] : []),
        weekBox({id:'US', kind:'nation', name:'United States'}, 'United States', 'us', avg)];
    const snap = boxes.filter(Boolean);

    const noIncome = f.share > 0 ? '' : 'Census publishes no middle household income for ' + m.pinPhrase(p, 'name') + '.';

    return Pn.fitMove({...base, placement:{...base.placement, pinned:noIncome ? ['notIncluded'] : []}, answer, margin:null, figure, who, why:'', notIncluded:noIncome, source, cards:snap, breakdownChart:null,
      cardsCaption:snap.length ? 'A week of modest meals for one person, end of ' + year + ', in ' + year + ' dollars.' + (p.id === 'US' ? ' The lowest and highest of the 50 states and D.C.' : '') : '',

      repeats:[f.week, Math.round(f.week)]});
  }



  function snapAccount(p, page, f, base, {name, money, cents2, year, record, averaged}) {
    const m = M(), Pn = P();
    if (!(f.weeklySnap > 0) || !finite(f.gap)) return null;
    const left = f.gap >= 0, gapWords = cents2(Math.abs(f.gap));
    const answer = ['In ' + name + ', a week of modest meals for one person cost about ' + money(f.week) + ' at the end of ' + year + '.',
      'At its most, SNAP, the federal food benefit, paid ' + cents2(f.weeklySnap) + ' a week per person.',
      left ? 'That leaves ' + gapWords + ' a week of these meals to pay another way.' : 'That is ' + gapWords + ' a week more than these meals cost.'];
    const rows = [['Week of meals', f.week], ['Most SNAP pays', f.weeklySnap], [left ? 'Left to pay' : 'SNAP above the meal cost', Math.abs(f.gap)]];
    const figure = {kind:'bars', format:'dollars2', measure:'food-affordability.snap-gap', values:rows.map(([l, v]) => [l, Number(v.toFixed(2))]),
      title:left ? 'SNAP pays less than a week of these meals' : 'SNAP pays more than a week of these meals',

      subtitle:'Per person, for one week. The SNAP figure is the most it pays, averaged across household sizes, for October to December ' + year + '.',
      labels:rows.map(([l, v]) => l + ' ' + cents2(v))};
    const snapRecord = m.recordFor('food-affordability.snap-max'), src = agency(snapRecord?.source?.name || record.source.name);


    const mealLine = ['Per meal, end of ' + year, (averaged ? 'Atlas average, ' : '') + src + ' · ' + year];
    const cards = finite(f.meal) && f.maxSnap > 0 ? [card('A modest meal', cents2(f.meal), {scope:m.pinPhrase(p, 'name'), period:year, desk:'food-affordability', measure:'food-affordability.meal-week', lines:mealLine, groupKey:'meal'}),
      card('Most SNAP pays for a meal', cents2(f.maxSnap), {scope:m.pinPhrase(p, 'name'), period:year, desk:'food-affordability', measure:'food-affordability.snap-max', lines:mealLine, groupKey:'snap-meal'})] : [];



    if (p.id === 'US') answer.push('The U.S. benefit is the Atlas average of all counties. The benefit is higher in Alaska and Hawaii.');
    const areaMap = 'food-affordability.snap-gap';
    return Pn.fitMove({...base, answer, margin:null, figure, people:m.peoplePhrase('food-affordability.meal-week', {}, 'short'),
      who:['A household that gets less than the most SNAP pays has more to pay another way.'],
      why:'', notIncluded:'', source:'Source: ' + (averaged ? 'Atlas average of county figures from the ' + src : src) + ' model of meal costs and SNAP benefits, ' + year + '.', cards, breakdownChart:null, mapMeasure:areaMap,

      mapLine:layer => [areaMap, 'food-affordability.share', 'food-affordability.meal-week'].includes(layer?.measure) && ['food-snap-gap', undefined].includes(page.priceMap) ?
        'The map shows what is left to pay after SNAP, by state and county, ' + year + '.' : '',
      mapFooter:() => 'Places shaded by what is left to pay for a week of these meals after the most SNAP pays. ' + src + ', ' + year + '.',

      repeats:[f.week, f.weeklySnap, Math.abs(f.gap)]});
  }



  const agencyWords = {BLS:'Bureau of Labor Statistics', BEA:'Bureau of Economic Analysis'};
  const plainAgency = name => agencyWords[String(name || '').split(' ')[0]] || agency(name);
  const FIFTHS = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
  const listWords = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);



  function studyLink(from, to, story) {
    const title = window.ATLAS_STORIES?.stories?.[story]?.[1];
    if (!title || !to) return null;
    const [a, b] = from.map(Number), [c, d] = to.map(Number);
    const words = d - c > b - a ? 'more years' : c >= a && d >= b ? 'later years' : c <= a && d <= b ? 'earlier years' : 'fewer years';
    return {story, label:'A different study, over ' + words + ': ' + title.charAt(0).toLowerCase() + title.slice(1)};
  }
  const studySpan = {'income-prices':() => window.ATLAS_INVESTIGATIONS?.rateSpan?.({view:'story', story:'income-prices'}),
    'group-inflation':() => window.ATLAS_INVESTIGATIONS?.periodFor?.({view:'story', story:'group-inflation'}, 'group-prices')?.split('-')};






  function incomePricesAccount(p, page) {
    const m = M(), Pn = P(), inv = window.ATLAS_INVESTIGATIONS, groups = window.ATLAS_SERIES?.incomePrices;
    if (!groups || groups.length !== 5 || !inv?.rateSpan) return null;
    const sel = {...page, view:'story', story:'income-prices', periodFor:page.periodFor};
    const [a, b] = inv.rateSpan(sel), rates = groups.map(s => new Map(s.observations));
    const years = [...rates[0].keys()].filter(y => +y >= a && +y <= b && rates.every(r => finite(r.get(y))));
    if (years.length < 2) return null;

    const gap = y => Math.round(10 * (rates[0].get(y) - rates[4].get(y))) / 10;
    const faster = years.filter(y => gap(y) > 0), slower = years.filter(y => gap(y) < 0), same = years.filter(y => gap(y) === 0);
    const n = years.length, span = a + ' to ' + b;

    const total = i => 100 * (years.reduce((t, y) => t * (1 + rates[i].get(y) / 100), 1) - 1), totals = [0, 1, 2, 3, 4].map(total);



    const tol = 0.05 * n, places = tol >= 0.5 ? 0 : 1, show = v => Number(v.toFixed(places)), whole = totals.map(show);


    const lead = faster.length === n ? (n === 2 ? 'Yes, in both ' + years[0] + ' and ' + years[1] + '.' : 'Yes, in every year from ' + span + '.') : slower.length === n ? (n === 2 ? 'No, in neither ' + years[0] + ' nor ' + years[1] + '.' : 'No, in no year from ' + span + '.') :
      faster.length * 2 > n ? 'Yes, in most years from ' + span + '.' : slower.length * 2 > n ? 'No, not in most years from ' + span + '.' : 'In some years from ' + span + '.';
    const pctText = v => v.toFixed(places) + '%', endsClose = Math.abs(totals[0] - totals[4]) < tol;
    const count = faster.length === n ? (n === 2 ? 'in both years' : 'in all ' + n + ' years') : 'in ' + faster.length + ' of the ' + n + ' years';

    const answer = [lead, 'Prices rose faster for the fifth of households with the lowest income ' + count + '.',
      endsClose ? 'Combining the ' + n + ' published yearly rises, the Atlas finds about ' + pctText((totals[0] + totals[4]) / 2) + ' for them and for the highest-income fifth.' :
        'Combining the ' + n + ' published yearly rises, the Atlas finds about ' + pctText(totals[0]) + ' for them and ' + pctText(totals[4]) + ' for the highest-income fifth.'];
    const order = [0, 1, 2, 3, 4].sort((x, y) => totals[y] - totals[x]), first = order[0];
    const allClose = Math.max(...totals) - Math.min(...totals) < tol, leads = totals[first] - totals[order[1]] >= tol;
    const figure = {kind:'bars', format:places ? 'signedpct1' : 'signedpct', measure:'inflation-fifths.rate', values:FIFTHS.map((g, i) => [g, whole[i]]),
      title:allClose ? 'Prices rose about the same for each group' : leads && first === 0 ? 'Prices rose most for the lowest-income fifth' :
        leads && first === 4 ? 'Prices rose most for the highest-income fifth' : 'Prices rose by different amounts for each group',


      subtitle:'Each bar combines a group’s ' + n + ' yearly rises, one for each year from ' + a + ' to ' + b + '. Each rise builds on the last. Groups are fifths of households by income and household size.',
      labels:FIFTHS.map((g, i) => g + ' ' + (whole[i] > 0 ? '+' : '') + whole[i].toFixed(places) + '%')};
    const years1 = k => k === 1 ? '1 year' : k + ' years';

    const who = [...(slower.length ? ['Prices rose faster for the highest-income fifth in ' + years1(slower.length) + (slower.length <= 4 ? ': ' + listWords(slower) : '') + '.'] : []),
      ...(same.length ? ['Both rose the same in ' + (same.length <= 4 ? listWords(same) : years1(same.length)) + ', to one decimal.'] : [])];
    const record = m.recordFor('inflation-fifths.rate'), src = plainAgency(record.source.name);
    const up = v => (v >= 0 ? 'up ' : 'down ') + Math.abs(v).toFixed(1) + '%';
    const pair = y => ['Lowest fifth: ' + up(rates[0].get(y)), 'Highest fifth: ' + up(rates[4].get(y))];



    const lastYear = String(b), us = p.id === 'US' ? '' : ', U.S.';
    const totalBox = (i, label, key) => changeBox(label + us, from100(100 + whole[i], a, b, places === 1), ['Combining its ' + n + ' published yearly rises', src + ' · ' + span],
      {scope:'U.S.', period:span, desk:'inflation-fifths', measure:'inflation-fifths.rate', groupKey:key});
    const cards = [totalBox(0, 'Lowest fifth', 'lowest'), totalBox(4, 'Highest fifth', 'highest')];

    const areaMap = 'area-prices.all-items-rate', mapSpan = m.recordFor(areaMap)?.period?.(sel);
    const mapWords = mapSpan ? mapSpan.start + ' to ' + mapSpan.end : '';

    const mapLine = !mapSpan ? '' : mapSpan.start === a && mapSpan.end === b ? 'The map shows all prices by area, same years, not by income.' :
      mapSpan.end === b && mapSpan.start > a ? 'The map shows all prices by area from ' + mapSpan.start + ', not by income.' :
      'The map shows all prices by area, ' + mapWords + ', not by income.';

    const lastBars = {kind:'bars', format:'signedpct1', measure:'inflation-fifths.rate', title:'Each group’s price rise in ' + lastYear, values:FIFTHS.map((g, i) => [g, rates[i].get(lastYear)]),
      note:'Each bar is one year’s rise, as published, to one decimal.'};
    const next = studyLink([a, b], studySpan['group-inflation'](), 'group-inflation');



    return Pn.fitMove(Pn.fitMove(Pn.fitMove({measure:'inflation-fifths.rate', people:'Households in cities and suburbs, by income', period:span, place:p,
      placement:{notIncluded:'answer', why:'answer', moved:0, pinned:['who']}, answer, margin:null, figure, who,
      source:'Source: ' + src + ' research estimates, not the official price index, ' + span + '.',
      why:'Small yearly differences add up over many years.', notIncluded:'',
      next, cards, cardsCaption:'What cost $100 for each group, combining its yearly price rises, in each year’s own dollars.', breakdownChart:lastBars, mapMeasure:areaMap,
      mapLine:layer => layer?.measure === areaMap ? mapLine : '',
      mapLabel:layer => layer?.measure === areaMap ? 'All prices, all incomes:' : '',
      mapFooter:() => 'Price areas shaded by the average yearly rise in all prices. ' + agency(m.recordFor(areaMap).source.name) + ', ' + mapWords + '.',

      repeats:[whole[0], whole[4], 100 + whole[0], 100 + whole[4], show((totals[0] + totals[4]) / 2)]})));
  }






  function groupInflationAccount(p, page) {
    const m = M(), Pn = P(), inv = window.ATLAS_INVESTIGATIONS, idx = window.ATLAS_CONTEXT?.bea?.national_price_indices_2000_100;
    if (!idx || !inv?.periodFor) return null;
    const sel = {...page, view:'story', story:'group-inflation'}, measure = 'group-prices.change';
    const shown = inv.periodFor(sel, 'group-prices'), [a, b] = shown.split('-'), x = idx[a], y = idx[b];
    if (!x || !y) return null;
    const rise = k => 100 * (y[k] / x[k] - 1), bands = ['0-20%', '20-40%', '40-60%', '60-80%', '80-100%'];

    const tenth = v => Number((Math.round(v * 100) / 100).toFixed(1)), values = bands.map(k => tenth(rise(k)));
    if (!values.every(finite)) return null;
    const span = a + ' to ' + b, spread = Math.max(...values) - Math.min(...values), close = spread < 1;
    const top = values.indexOf(Math.max(...values)), alone = values.filter(v => v === values[top]).length === 1;
    const lead = close ? 'From ' + span + ', prices rose by about the same amount for every income group.' :
      alone && top === 0 ? 'From ' + span + ', prices rose most for the fifth of households with the lowest income.' :
      alone && top === 4 ? 'From ' + span + ', prices rose most for the fifth of households with the highest income.' :
      'From ' + span + ', prices rose by different amounts for each income group.';
    const dollars = values.map(v => Math.round(100 + v)), lo = Math.min(...dollars), hi = Math.max(...dollars);

    const ends = [values[0].toFixed(1), values[4].toFixed(1)], named = !close && alone && (top === 0 || top === 4) ? top : null;
    const answer = [lead, named === 0 ? 'They rose ' + ends[0] + '%, against ' + ends[1] + '% for the fifth with the highest income.' :
        named === 4 ? 'They rose ' + ends[1] + '%, against ' + ends[0] + '% for the fifth with the lowest income.' :
        'They rose ' + ends[0] + '% for the fifth with the lowest income and ' + ends[1] + '% for the fifth with the highest.',
      named !== null ? 'What cost them $100 in ' + a + ' cost about $' + dollars[named] + ' in ' + b + '.' :
        'What cost $100 in ' + a + ' cost about ' + (lo === hi ? '$' + lo : '$' + lo + ' to $' + hi) + ' in ' + b + '.'];
    const figure = {kind:'bars', format:'signedpct1', measure, values:FIFTHS.map((g, i) => [g, values[i]]),
      title:close ? 'Prices rose about the same for each group' : alone && top === 0 ? 'Prices rose most for the lowest-income fifth' :
        alone && top === 4 ? 'Prices rose most for the highest-income fifth' : 'Prices rose by different amounts for each group',
      subtitle:'Each bar is how much prices rose for what a group buys, housing too. Groups are fifths of households by income and household size.',
      labels:FIFTHS.map((g, i) => g + ' ' + (values[i] > 0 ? '+' : '') + values[i].toFixed(1) + '%')};
    const record = m.recordFor(measure), src = plainAgency(record.source.name);
    const up = v => (v >= 0 ? 'up ' : 'down ') + Math.abs(v).toFixed(1) + '%';




    const us = p.id === 'US' ? '' : ', U.S.';

    const idxBox = (k, label, line, key) => changeBox(label + us, from100(100 + Math.round(rise(k) * 100) / 100, a, b, true), [line, src],
      {scope:'U.S.', period:a + ' and ' + b, desk:'group-prices', measure, selection:{comparison:shown}, groupKey:key});
    const cards = [idxBox('0-20%', 'Lowest fifth', 'What this group buys, housing too', 'lowest'), idxBox('80-100%', 'Highest fifth', 'What this group buys, housing too', 'highest'),
      ...(finite(rise('overall')) ? [idxBox('overall', 'All households, same study', 'The study’s figure for everyone', 'all')] : [])];

    const pairs = inv.endsFor(measure), other = pairs.find(k => k !== shown);
    const [oa, ob] = other ? other.split('-') : [], ox = idx[oa], oy = idx[ob];
    const orise = k => 100 * (oy[k] / ox[k] - 1);
    const who = ox && oy ? ['From ' + oa + ' to ' + ob + ', prices rose ' + orise('0-20%').toFixed(1) + '% for the lowest fifth and ' + orise('80-100%').toFixed(1) + '% for the highest.'] : [];
    const areaMap = 'area-prices.all-items-years', mapSpan = m.recordFor(areaMap)?.period?.(sel);
    const mapWords = mapSpan ? mapSpan.start + ' to ' + mapSpan.end : '';

    const mapLine = !mapSpan ? '' : String(mapSpan.start) === a && String(mapSpan.end) === b ? 'The map shows the official price index by area, same years. It is a different measure from this study.' :
      'The map shows the official price index by area from ' + mapSpan.start + ', the first year it has. It is a different measure from this study.';
    return Pn.fitMove({measure, people:'Households in five income groups', period:span, place:p, placement:{notIncluded:'answer', why:'answer', who:'breakdown', moved:0},
      answer, margin:null, figure, who, source:'Source: ' + src + ' research estimates, not an official price index, ' + span + '.',

      why:close ? 'Each group buys a different mix of things. Over these years, the mix made little difference.' : 'Each group buys a different mix of things, so its prices can rise by a different amount.', notIncluded:'',
      next:other ? {story:'group-inflation', label:'Would the answer change if we started in ' + oa + '?', selection:{comparison:other}} : null,

      followLabels:(link => link ? {[link.story]:link.label} : {})(studyLink([a, b], studySpan['income-prices'](), 'income-prices')),
      cards, cardsCaption:'What cost $100 in ' + a + ', by what each group buys, in each year’s own dollars.', breakdownChart:null, mapMeasure:areaMap,
      mapLine:layer => layer?.measure === areaMap ? mapLine : '',
      mapLabel:layer => layer?.measure === areaMap ? 'Official price index, not this study:' : '',
      mapFooter:() => 'Price areas shaded by the change in the official price index. ' + agency(m.recordFor(areaMap).source.name) + ', ' + mapWords + '.',

      repeats:[values[0], values[4], 100 + values[0], 100 + values[4], 100 + rise('0-20%'), 100 + rise('80-100%'), ...(finite(rise('overall')) ? [rise('overall'), 100 + rise('overall')] : [])]});
  }

  window.ATLAS_TOPIC_ACCOUNTS = Object.assign(window.ATLAS_TOPIC_ACCOUNTS || {}, {'buying-power':buyingPowerAccount, prices:pricesAccount, 'food-year':foodYearAccount, 'oct-prices':octPricesAccount, gas:gasAccount, groceries:groceriesAccount,
    'income-prices':incomePricesAccount, 'group-inflation':groupInflationAccount});
})();
