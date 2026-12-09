(() => {
  'use strict';
  const M = () => window.ATLAS_MEASURES, P = () => window.ATLAS_PANEL;
  const finite = Number.isFinite;
  const capital = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const card = (label, value, extra) => ({label, value, ...extra});

  const digits = t => [...String(t).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(x => x[0].replace(/,/g, '')).filter(x => x !== '100');

  const placed = (p, sentence) => {
    if (p.kind === 'nation') return capital(sentence);
    const s = M().pinPhrase(p, 'title').replace(/^in/, 'In') + ', ' + sentence;
    return s.split(/\s+/).length <= 25 ? s : capital(sentence);
  };
  const shortName = p => p.id === 'US' ? 'the United States' : String(p.name || M().pinPhrase(p, 'name')).split(', ')[0];
  const wider = p => p.kind === 'county' ? {id:p.id.slice(0, 2), kind:'state'} : p.kind === 'state' ? {id:'US', kind:'nation'} : null;
  const named = w => w && {...w, name:M().pinPhrase(w, 'name')};



  const bandWords = label => M().plainText(label);
  const lower = label => label.replace(/^Under/, 'under');
  function rentGroupFigures(p, wave) {
    const R = window.ATLAS_RENT_RECEIPTS, L = R.local, year = Number(String(L.periods[wave]).slice(-4));
    const read = band => { const r = R.get(p, band, year); return r?.displayable ? {num:r.estimate.num, den:r.estimate.den, moe:r.estimate.moe, share:R.share(r.estimate)} : null; };
    const bands = L.bands.map((label, i) => ({i, label:bandWords(label), key:String(i), ...(read(String(i)) || {missing:true})}));

    const latest = wave === L.periods.length - 1, row = R.series.places[p.id];
    const allRow = latest ? (window.ATLAS_INVESTIGATIONS.reliableRent(row) ? {num:row.numerator, den:row.denominator, moe:row.moe, left:row.notComputed} : null) : read('');
    const all = allRow ? {...allRow, share:100 * allRow.num / allRow.den} : null;
    return {bands, all, under50:read('under50'), year, latest, row};
  }
  function rentGroupsAccount(p, page) {
    const m = M(), Pn = P(), R = window.ATLAS_RENT_RECEIPTS, L = R.local;
    const c = m.chosen({...page, view:'story', story:'rent-groups'});
    const wave = L.periods.includes(c.shown) ? L.periods.indexOf(c.shown) : L.periods.length - 1;
    const f = rentGroupFigures(p, wave);
    const period = m.spanWords(L.periods[wave]), measure = 'place.share30', record = m.recordFor(measure), source = record.source;
    const line = Number((/(\d+)%/.exec(record.label) || [])[1]), renters = m.peoplePhrase(measure, {}, 'reader');
    const reliable = f.bands.filter(b => !b.missing);

    const band = String(page.band ?? ''), chosen = band === 'under50' ? {label:'Under ' + L.bands[3].split('–')[0], key:'under50', ...(f.under50 || {missing:true})} :
      /^[0-4]$/.test(band) ? f.bands[Number(band)] : null;
    const base = {measure, people:renters, period, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + source.plain + ', ' + period + '.', mapMeasure:'local-rent-bands.share30',
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the share of ' + (chosen ? renters.toLowerCase() + ' earning ' + lower(chosen.label) : 'all ' + renters.toLowerCase()) +
        ' paying ' + line + '% or more. ' + source.reader + ', ' + period + '.'};
    const next = {story:'housing-cost-history', label:'How much has the typical rent changed' + (p.id === 'US' ? '' : ' ' + m.pinPhrase(p, 'title')) + '?'};



    const comparable = reliable.length >= 3 && !f.bands[0].missing;
    if (chosen ? chosen.missing && !comparable : !comparable) {
      const own = window.ATLAS_INVESTIGATIONS.rentWithheldText(f.row, m.pinPhrase(p, 'for'));
      const failing = chosen ? [R.get(p, chosen.key, f.year)?.estimate] : f.bands.filter(b => b.missing).map(b => R.get(p, b.key, f.year)?.estimate);
      const margin = failing.every(e => e && e.den > 0 && finite(e.moe));
      const where = f.all ? 'here.' : 'in ' + m.pinPhrase(p, 'for') + '.';

      const allWords = f.all ? (Math.round(f.all.share) >= 100 ? 'nearly all' : 'about ' + m.shareWords(f.all.share)) : '';

      const range = f.all ? Pn.marginWords({value:f.all.share, moe:f.all.moe}) : '';
      const reason = f.latest && own ? [own] : [...(f.all ? [placed(p, allWords + ' ' + renters.toLowerCase() + ' paid ' + line + '% or more of their income on rent and utilities.'), ...(range ? Pn.sentences(range) : [])] : []),
        chosen ? (margin ? 'The survey’s margin is too wide to give a reliable figure for those earning ' : 'Too few renter households were surveyed to give a figure for those earning ') + lower(chosen.label) + ' ' + where :
          (margin ? 'The survey’s margin is too wide to compare them by income ' : 'Too few renter households were surveyed to compare them by income ') + where];
      const w = named(wider(p)), inner = w ? rentGroupsAccount(w, page) : null;


      const fitted = a => [...Array(Math.min(reason.length, 3))].reduce(x => Pn.fitMove(x), a);
      return {...base, noFigure:true, place:p, answer:reason, next, breakdownChart:null,
        instead:inner ? {place:w, account:fitted(inner.noFigure ? inner.instead.account : inner), heading:'Here is ' + shortName(w) + ' instead:'} : null,
        cards:inner ? inner.cards.map(x => ({...x, comparisonPlace:inner.noFigure ? inner.instead.place : w})) : [], cardsCaption:inner ? w.name + ' is shown instead.' : '',
        repeats:[...(inner?.repeats || []), ...(f.all ? [f.all.share] : [])]};
    }
    const first = reliable[0], last = reliable.at(-1), words = x => m.shareWords(x.share);

    const about = x => m.aboutShare(x.share, true, true);


    const steeper = comparable && first.share - last.share > Math.hypot(first.moe, last.moe);
    const dollars = String(f.year);
    let answer, margin = null;
    if (chosen && chosen.missing) {
      const e = R.get(p, chosen.key, f.year)?.estimate;
      answer = [(e && e.den > 0 && finite(e.moe) ? 'The survey’s margin is too wide to give a reliable figure for ' : 'Too few renter households were surveyed to give a figure for ') +
        renters.toLowerCase() + ' earning ' + lower(chosen.label) + ' ' + m.pinPhrase(p, 'title') + '.'];
    } else if (chosen) {
      answer = [placed(p, about(chosen) + ' ' + renters.toLowerCase() + ' earning ' + lower(chosen.label) + ' a year paid ' + line + '% or more of their income on rent and utilities.')];
      margin = {value:chosen.share, moe:chosen.moe};
    } else {
      answer = [placed(p, steeper ? 'renters who earned less were far more likely to pay ' + line + '% or more of their income on rent and utilities.' :
        'renters in the lowest and highest income groups paid ' + line + '% or more of their income on rent and utilities about as often.'),
        capital(about(first)) + ' ' + renters.toLowerCase() + ' earning ' + lower(first.label) + ' a year did.'];

      margin = {value:first.share, moe:first.moe};
    }
    const chosenLabels = chosen ? (band === 'under50' ? f.bands.slice(0, 3).map(b => b.label) : [chosen.label]) : [];
    const figure = {kind:'bars', format:'pct1', measure:'local-rent-bands.share30', selection:{band:'groups'},
      title:steeper ? 'The less they earn, the more pay ' + line + '% or more' : 'Paying ' + line + '% or more, by income',

      subtitle:'Income per year before taxes, in ' + dollars + ' dollars.', benchNote:'Income per year before taxes, in ' + dollars + ' dollars.',
      values:f.bands.map(b => [b.label, b.missing ? null : b.share]), margins:f.bands.map(b => b.missing ? null : b.moe), gapText:'No reliable figure',
      ...(chosenLabels.length ? {chosen:chosenLabels} : {}),
      benchmark:f.all ? {label:'all ' + renters.toLowerCase(), value:f.all.share, valueShown:true} : null};
    figure.labels = [...f.bands.map(b => b.label + ' ' + (b.missing ? figure.gapText : m.shareText(b.share))), ...(f.all ? ['Dashed line: all ' + renters.toLowerCase() + ', ' + m.shareText(f.all.share) + '.'] : [])];

    const comp = f.latest ? Pn.rentComposition(p) : null, fifty = L.bands[3].split('–')[0];
    let who = [];
    if (comp && finite(comp.share)) {
      const b = R.local.places[p.id].rent[1], low = b.slice(0, 3), sum = (list, k) => list.reduce((t, x) => t + x[k], 0);
      who = [renters + ' earning under ' + fifty + ' were about ' + m.shareWords(100 * sum(low, 'den') / sum(b, 'den')) + ' of all ' + renters.toLowerCase() + '.',
        'They were ' + m.aboutShare(100 * sum(low, 'num') / sum(b, 'num')) + ' of those paying ' + line + '% or more.'];
    }

    const top = Number(String(L.bands[0]).replace(/[^\d]/g, ''));
    const why = 'Earning ' + lower(bandWords(L.bands[0])) + ' and paying ' + line + '% or more leaves at most about ' + money(top * (1 - line / 100)) + ' a year, before taxes, for all the rest.';
    const boxLine = b => ['Paid ' + line + '% or more, out of ' + m.countWords(b.den) + ' ' + renters.toLowerCase() + ' in this group', source.reader + ' · ' + period];
    const box = b => card('Earning ' + lower(b.label), m.countWords(b.num), {scope:shortName(p), period, desk:'local-rent-bands', measure:'local-rent-bands.households',
      selection:{band:b.key}, rentBand:b.key, lines:boxLine(b)});



    const said = new Set(digits([...answer, ...who, why].join(' ')));
    const drawn = n => reliable.some(b => b.share.toFixed((n.split('.')[1] || '').length) === n);
    const cards = (chosen && !chosen.missing ? [box(chosen)] : [first, last].map(box)).filter(x => !digits(x.value).some(n => said.has(n) || drawn(n)));
    const left = f.latest && finite(f.all?.left) ? f.all.left : null;

    const fit = acc => Pn.marginWords(margin) ? Pn.fitMove(Pn.fitMove(acc)) : Pn.fitMove(acc);
    return fit({...base, place:p, answer, margin, figure, who, why,
      notIncluded:left !== null ? 'Not included: about ' + m.countWords(left) + ' ' + renters.toLowerCase() + ' that paid no rent in money or had no income.' : '',
      next, cards, breakdownChart:null,

      repeats:[...(f.all ? [f.all.share] : []), ...(chosen && !chosen.missing ? [chosen.share] : chosen ? [] : [first.share])]});
  }




  function rentPricesAccount(p, page) {
    const m = M(), Pn = P(), S = window.ATLAS_SERIES?.series || [];
    const rent = S.find(s => s.id === 'cpi-rent'), all = S.find(s => s.id === 'cpi-all');
    if (!rent || !all) return null;
    const value = (s, k) => new Map(s.observations).get(k);
    const both = k => finite(value(rent, k)) && finite(value(all, k));
    const months = rent.observations.map(r => r[0]).filter(both);
    const c = m.chosen({...page, view:'story', story:'rent-prices'});
    const picked = c.from && c.to && c.from < c.to && both(c.from) && both(c.to);
    const start = picked ? c.from : months.includes('2019-01') ? '2019-01' : months[0], end = picked ? c.to : months.at(-1);
    const month = k => m.periodPhrase('cpi-rent.series', {view:'desk', desk:'cpi-rent', start:k, end:k});
    const measure = 'cpi-rent.basket100', record = m.recordFor(measure), source = record.source;

    const span = month(start) + ' to ' + month(end), short = start.slice(0, 4) === end.slice(0, 4) ? span : start.slice(0, 4) + ' to ' + end.slice(0, 4);
    const base100 = (s, k) => 100 * value(s, k) / value(s, start);
    const r = base100(rent, end), a = base100(all, end), dollar = n => '$' + Math.round(n);
    const faster = Math.round(r) > Math.round(a), slower = Math.round(r) < Math.round(a);
    const line = s => s.observations.filter(([k]) => k >= start && k <= end).map(([k, v]) => [k, finite(v) ? base100(s, k) : null]);
    const answer = ['Rent that cost $100 in ' + month(start) + ' cost about ' + dollar(r) + ' in ' + month(end) + '.',
      ...(faster ? ['That is faster than prices overall.', 'They rose to about ' + dollar(a) + '.'] : slower ? ['That is slower than prices overall.', 'They rose to about ' + dollar(a) + '.'] :
        ['Prices overall rose about the same, to about ' + dollar(a) + '.'])];
    const figure = {kind:'line', answerLine:true, money:true, measure,
      title:faster ? 'Rent rose faster than all prices' : slower ? 'Rent rose more slowly than all prices' : 'Rent and all prices rose about the same',

      subtitle:'Both start at $100 in ' + month(start) + '. All prices include rent. The rent line counts all renters, also those who did not move.',
      lines:[{label:'Rent', series:line(rent)}, {label:'All prices', series:line(all)}], values:[['Rent', r], ['All prices', a]]};
    figure.labels = ['Rent · ' + dollar(r), 'All prices · ' + dollar(a)];



    const where = m.placePhrase(measure, p, {}, 'card');
    const boxSource = source.reader + ' · ' + short;
    const from100 = (v, lines, extra) => { const shown = Math.round(v), d = shown - 100;
      const levels = {from:{text:'$100', when:month(start)}, to:{text:'$' + shown, when:month(end)}, size:d === 0 ? 'No change' : (d > 0 ? 'Up ' : 'Down ') + Math.abs(d) + '%', close:false};
      return {kind:'then-now', levels, valueLines:['$100 in ' + month(start), '$' + shown + ' in ' + month(end)], value:'$100 in ' + month(start) + ', $' + shown + ' in ' + month(end), lines, ...extra}; };
    const us = p.id === 'US' ? '' : ', U.S.';
    const cards = [card('Rent' + us, '', from100(r, ['Rent of all renters, not only people who moved', boxSource], {scope:where, period:span, desk:'cpi-rent', measure:'cpi-rent.change', selection:{start, end, cardSpan:true}, groupKey:'rent'})),
      card('All prices' + us, '', from100(a, ['All prices include rent', boxSource], {scope:where, period:span, desk:'cpi-all', measure:'cpi-all.change', selection:{start, end, cardSpan:true}, groupKey:'all-prices'}))];
    const areaMap = 'area-prices.all-items';
    return Pn.fitMove({measure, people:m.peoplePhrase(measure, {}, 'reader'), period:span, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      answer, margin:null, figure, who:[], source:'Source: ' + source.plain + ', ' + span + '.',
      why:faster ? 'When rent rises faster than other prices, renters need bigger raises to keep up.' : '', notIncluded:'',
      next:{story:'housing-cost-history', label:'How much has the typical rent changed' + (p.id === 'US' ? '' : ' ' + m.pinPhrase(p, 'title')) + '?'},
      cards, cardsCaption:'Each from $100, not adjusted for inflation.', breakdownChart:null, mapMeasure:areaMap,

      mapLine:layer => layer?.measure === areaMap ? 'The map shows all prices by area, same months. The Atlas has no rent price index by area.' : '',

      mapLabel:layer => layer?.measure === areaMap ? 'All prices, not rent:' : '',
      mapFooter:() => 'Price areas shaded by the change in all prices. ' + m.recordFor(areaMap).source.name.split(',')[0] + ', ' + span + '.',

      repeats:[r, a]});
  }





  function homeEntryAccount(p, page) {
    const m = M(), Pn = P(), E = window.ATLAS_HOME_ENTRY, H = window.ATLAS_HOUSING;
    if (!E || !H) return null;
    const [start, end] = H.buyerYears(page), age = ['25-34', '35-44'].includes(page.buyerAge) ? page.buyerAge : 'all';
    const year = y => age === 'all' ? E.annual[y] : {...E.annual[y], ...E.annual[y].ageGroups[age]};
    const a = year(start), b = year(end), per100 = v => Math.round(v);
    const measure = 'home-entry-scenario.table', t = E.tables[0];


    const ageWords = g => bandWords(E.ageLabels[g]).toLowerCase().replace(/^householder/, 'householders');


    const da = Math.round(a.downPctIncome), db = Math.round(b.downPctIncome);


    const u = v => Math.round(v) + '%', ofYear = ' of a year’s income', ofMonth = ' of a month’s income';

    const down = (age === 'all' ? 'In this example, a' : 'This example uses ' + ageWords(age) + '. A') + ' 20% down payment took ' + u(b.downPctIncome) + ofYear + ' in ' + end +
      (db > da ? ', up from ' : db < da ? ', down from ' : ', the same as ') + u(a.downPctIncome) + ' in ' + start + '.';
    const same = per100(a.paymentPctIncome) === per100(b.paymentPctIncome);
    const monthly = same ? 'The monthly payment took about ' + u(b.paymentPctIncome) + ofMonth + ' in both years.' :
      'The monthly payment went from about ' + u(a.paymentPctIncome) + ' to about ' + u(b.paymentPctIncome) + ofMonth + '.';
    const years = start + ' and ' + end;
    const figure = Pn.pairsFigure({measure,
      title:db > da && same ? 'A bigger down payment, the same monthly share' : db > da ? 'A bigger down payment' : 'The down payment and the monthly payment',



      subtitle:'Not a survey of buyers. A new home at the middle price, 20% down, a 30-year loan, and the middle income (half earn more) before taxes. Lenders usually ask for 20% down.',
      rows:[{label:'Down payment, as a share of a year’s income', items:[[start, a.downPctIncome, u(a.downPctIncome)], [end, b.downPctIncome, u(b.downPctIncome)]].map(([period, value, text]) => ({period:String(period), value, text}))},
        {label:'Monthly payment, as a share of a month’s income', items:[[start, a.paymentPctIncome, u(a.paymentPctIncome)], [end, b.paymentPctIncome, u(b.paymentPctIncome)]].map(([period, value, text]) => ({period:String(period), value, text}))}]});

    const young = E.annual[end].ageGroups['25-34'];
    const whoLine = age === '25-34' || !young ? [] : ['For ' + ageWords('25-34') + ', the down payment took ' + u(young.downPctIncome) + ofYear + ' in ' + end + '.'];





    const per = v => Math.round(v);


    const sizeOf = (x, y) => per(y) === per(x) ? 'Less than 1 ' + (y > x ? 'more' : 'fewer') + ' in every 100' : Math.abs(per(y) - per(x)) + (per(y) > per(x) ? ' more' : ' fewer') + ' in every 100';
    const lvOf = field => ({from:{text:u(a[field]), when:String(start)}, to:{text:u(b[field]), when:String(end)}, size:sizeOf(a[field], b[field]), close:false});
    const lenders = 'Lenders usually ask for 20% down. With less, the buyer usually pays for loan insurance.';
    const allYears = Object.keys(E.annual).map(Number).filter(y => finite(year(y)?.downPctIncome)).sort((x, y) => x - y);
    const lineFig = (field, title, label) => { const f = {kind:'line', answerLine:true, pct0:true, measure, title, subtitle:'Each year of the example, ' + allYears[0] + ' to ' + allYears.at(-1) + '. ' + label + '.',
      lines:[{label:'U.S. example', series:allYears.map(y => [String(y), year(y)[field]])}], values:[['U.S. example', b[field]]]};
      f.labels = ['U.S. example · ' + u(b[field])]; return f; };
    const own = m.dollarPhrase(measure) === 'not adjusted for inflation' ? 'each year’s own dollars' : m.dollarPhrase(measure);
    const moneyLv = field => Pn.changeLevels({value:a[field], period:String(start)}, {value:b[field], period:String(end)}, 'money');
    const said = (what, field) => what + ' went from ' + moneyLv(field).from.text + ' to ' + moneyLv(field).to.text + ', ' + moneyLv(field).size.toLowerCase() + ', in ' + own + '.';

    const incomeWords = (age === 'all' ? 'The middle household income' : 'The middle income of ' + ageWords(age)) + ', from a Census Bureau survey,';
    const mapNote = 'The map still shows home value against income by place. This example is for the whole country.';
    const views = {
      down:{key:'down-payment', heading:'How big was a 20% down payment against a year’s income?', people:E.ageLabels[age], period:years,
        answer:[(age === 'all' ? 'In this example, a' : 'In this example for ' + ageWords(age) + ', a') + ' 20% down payment took ' + u(b.downPctIncome) + ofYear + ' in ' + end + '.',
          'In ' + start + ', it took ' + u(a.downPctIncome) + '.', said('The down payment', 'downPayment'), said(incomeWords, 'medianIncome')],
        notes:[lenders], mapNote, figure:lineFig('downPctIncome', 'The down payment against a year’s income, every year', 'Percent of a year’s income'),
        desk:{desk:'home-entry-scenario', measure, selection:{tableYears:[start, end]}}},
      monthly:{key:'monthly-payment', heading:'How big was the monthly payment against a month’s income?', people:E.ageLabels[age], period:years,
        answer:[(age === 'all' ? 'In this example, the' : 'In this example for ' + ageWords(age) + ', the') + ' monthly payment took ' + u(b.paymentPctIncome) + ofMonth + ' in ' + end + '.',
          'In ' + start + ', it took ' + u(a.paymentPctIncome) + '.', said('The monthly payment', 'monthlyPI'), 'That is the loan payment, before taxes and insurance.'],
        mapNote, figure:lineFig('paymentPctIncome', 'The monthly payment against a month’s income, every year', 'Percent of a month’s income'),
        desk:{desk:'home-entry-scenario', measure, selection:{tableYears:[start, end]}}}};
    const box = (label, field, line, src, view) => { const lv = lvOf(field);
      return card(label, lv.from.text + ' in ' + start + ', ' + lv.to.text + ' in ' + end, {kind:'then-now', valueLines:[lv.from.text + ' in ' + start, lv.to.text + ' in ' + end], levels:lv,
        scope:'U.S.', period:years, desk:'home-entry-scenario', measure, selection:{tableYears:[start, end]}, lines:[line, src + ' · ' + years], view}); };
    const sources = String(t.source).split(/, | and /);
    const cards = [box('20% down payment, U.S. example', 'downPctIncome', 'Of a year’s income', sources.slice(0, 2).join(' and '), views.down),
      box('Monthly payment, U.S. example', 'paymentPctIncome', 'Of a month’s income', sources.at(-1) + ' loan rates', views.monthly)];
    const homeValue = 'home-value-income.ratio';






    const moves = acc => age === 'all' ? Pn.fitMove(Pn.fitMove(acc)) : [1, 2, 3, 4].reduce(x => Pn.fitMove(x), acc);
    return moves({measure, people:E.ageLabels[age], period:years, place:p,
      placement:{notIncluded:'answer', why:'answer', moved:0, pinned:age === 'all' ? ['why'] : []},
      answer:[down, monthly], margin:null, figure, who:whoLine,
      source:'Source: ' + t.source + ', ' + years + '.',
      why:'A family has to save the down payment before it can buy at all.',
      notIncluded:'Not included: property taxes, insurance, upkeep and closing costs.',
      next:{story:'ownership-age', label:'How common is owning a home at my age ' + m.pinPhrase(p, 'title') + '?'},


      cards, breakdownChart:null, mapMeasure:homeValue, noDollars:true,


      mapLine:layer => { if (layer?.measure !== homeValue) return ''; const v = window.ATLAS_HOME_VALUE_INCOME?.places?.[p.kind === 'nation' ? 'US' : p.id]?.[2];

        const years = m.periodPhrase(homeValue, {}, 'words');
        return finite(v) ? 'The map shows home value at ' + v.toFixed(2) + ' times income, ' + years + '.'
          : 'The map shows home value as a multiple of income, ' + years + '.'; },
      mapLabel:layer => layer?.measure === homeValue ? 'Home value against income, not the example:' : '',

      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by home value as a multiple of yearly income. ' + m.recordFor(homeValue).source.name.replace(/^U\.S\. /, '').split(',')[0] + ' survey, ' + m.periodPhrase(homeValue, {}, 'words') + '.',

      repeats:[per(b.downPctIncome), per(b.paymentPctIncome)]});
  }




  const partGroups = [['Rent and utilities', ['rent']], ['Taxes', ['taxes']], ['Child care', ['care']], ['Transportation', ['transport']], ['Food', ['food']],
    ['Health care', ['health-premium', 'health-oop']], ['Phone, internet, other', ['mobile', 'internet', 'civic', 'other']]];
  const exampleRows = new Map();
  function basicCostsAccount(p, page) {
    const m = M(), Pn = P(), N = window.ATLAS_BASIC_NEEDS, H = window.ATLAS_HOUSEHOLD_READER;
    if (!N || !H?.likeTable) return null;
    const profile = N.profiles.find(x => x.id === page.budgetProfile) || N.profiles[0];
    const food = page.budgetFood === 'thrifty' ? 'thrifty' : 'low-cost';

    const care = profile.id !== 'adult' && page.budgetCare !== false && page.budgetCare !== 'false';
    const measure = 'basic-costs.needs-annual', record = m.recordFor(measure), period = m.periodPhrase(measure, {});
    const household = bandWords(profile.label).toLowerCase();

    const householdNamed = household + (profile.id === 'adult' ? '' : care ? ', with child care' : ', without child care');



    const src = 'Our estimate · ' + m.mainDollars(measure, {}) + ' dollars';
    const base = {measure, people:profile.label + (profile.id === 'adult' ? '' : care ? ', with child care' : ', without child care'), period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0}, mapMeasure:measure,
      source:'Source: our estimate from public sources, ' + period + '. It is not a government standard.',



      mapFooter:() => 'Counties shaded by yearly income needed: ' + householdNamed + '. ' + record.source.short + ', ' + period + '.',
      next:{story:'local-fifth-means', label:'How much income do households ' + m.pinPhrase(p, 'title') + ' have?'}};



    if (!/^\d{5}$/.test(p.id)) {


      const ids = Object.keys(window.ATLAS_CONTEXT?.counties || {}).filter(id => id.length === 5 && !id.startsWith('72') && (p.kind !== 'state' || id.startsWith(p.id)));
      const k = p.id + '|' + profile.id + '|' + food + '|' + care;
      if (!exampleRows.has(k)) exampleRows.set(k, ids.map(id => [id, N.forPlace(id, profile.id, {foodPlan:food, includeCare:care})]).filter(([, x]) => x.available && finite(x.annual)).sort((a, b) => a[1].annual - b[1].annual || (a[0] < b[0] ? -1 : 1)));
      const rows = exampleRows.get(k), annual = new Map(rows.map(([id, x]) => [id, x.annual]));
      return {...base, noFigure:true, noDollars:true, answer:['This budget needs a county.'], instead:null, breakdownChart:null, repeats:[],
      placePicks:window.ATLAS_PLACE_EXAMPLES?.(ids, id => annual.has(id) ? annual.get(id) : null,
        'Open a county: the lowest, middle and highest need for ' + householdNamed + (p.kind === 'state' ? ' in ' + m.pinPhrase(p, 'name') : '') + '.') || null,


      cards:rows.length < 3 ? [card('Income needed for basic costs', 'Pick a county', {scope:m.pinPhrase(p, 'name'), period, measure, desk:'basic-costs', lines:['Choose a county on the map', src]})] :
        [['Lowest', rows[0], 'low'], ['Middle', rows[Math.floor((rows.length - 1) / 2)], 'mid'], ['Highest', rows.at(-1), 'high']].map(([w, [id, x], key]) =>
          card(w + ': ' + m.pinPhrase({id, kind:'county'}, 'name'), '$' + x.hourlyWage.toFixed(2) + ' an hour', {scope:m.pinPhrase({id, kind:'county'}, 'name'), period, measure, desk:'basic-costs', comparisonPlace:{id, kind:'county', name:m.pinPhrase({id, kind:'county'}, 'name')},
            groupKey:key, lines:['Full-time pay needed, ' + householdNamed, src]})),
      cardsCaption:'Full-time pay needed in three example counties' + (p.kind === 'state' ? ' in ' + m.pinPhrase(p, 'name') : '') + '.' +
        (care ? ' Counties with no child care price are left out.' : '')};
    }
    const b = N.forPlace(p.id, profile.id, {foodPlan:food, includeCare:care});
    if (!b.available) {

      const list = b.missing || [];

      const careOnly = care && list.length === 1 && list[0].id === 'care';


      const reason = [careOnly ? 'The budget with child care cannot be shown here.' : 'No full budget can be shown for this household here.', ...(list.length > 2 ? ['Most of the sources have no figure for this county.'] : list.map(x => x.reason))];
      const other = careOnly ? basicCostsAccount(p, {...page, budgetCare:false}) :
        food === 'low-cost' && list.some(x => x.id === 'food') ? basicCostsAccount(p, {...page, budgetFood:'thrifty'}) : null;
      const inner = other && !other.noFigure ? other : null;
      return {...base, noFigure:true, answer:reason, breakdownChart:null,


        instead:inner ? {place:p, account:(reason.length > 1 ? Pn.fitMove : a => a)(Pn.fitMove(Pn.fitMove(inner))), heading:careOnly ? 'Here is the same budget without child care:' : 'Here is the ' + N.foodPlans.find(x => x.id === 'thrifty').label.replace(/Food Plan$/, 'food plan') + ' instead:'} : null,
        cards:inner ? inner.cards : [card('Income needed for basic costs', 'No figure', {scope:m.pinPhrase(p, 'name'), period, measure, desk:'basic-costs', missing:reason.slice(1).join(' '), lines:[reason[1] || reason[0], src]})],
        repeats:inner?.repeats || []};
    }
    const thousand = n => '$' + (Math.round(n / 1000) * 1000).toLocaleString('en-US'), hundred = n => '$' + (Math.round(n / 100) * 100).toLocaleString('en-US');
    const who0 = profile.id === 'adult' ? capital(household) + ' needs' : 'A household of ' + household + ' needs';
    const answer = [placed(p, who0[0].toLowerCase() + who0.slice(1) + ' to earn about ' + thousand(b.annual) + ' a year to cover basic costs and taxes.'),
      'That is about ' + hundred(b.monthly) + ' a month.'];

    if (b.careIncluded) answer.push('This budget includes child care.');


    const amount = id => id === 'taxes' ? b.taxes?.monthly ?? b.taxes?.dollars : (b.parts.find(x => x.id === id)?.monthly ?? b.parts.find(x => x.id === id)?.dollars);
    const rows = partGroups.map(([label, ids]) => [label, ids.map(amount).filter(finite), ids]).filter(([, v]) => v.length).map(([label, v, ids]) => [label, 12 * v.reduce((t, x) => t + x, 0), ids])
      .sort((x, y) => y[1] - x[1]);

    const figure = {kind:'bars', format:'money', measure, values:rows.map(([l, v]) => [l, v]), title:'The biggest part is ' + rows[0][0].toLowerCase(),
      links:rows.map(([l, , ids]) => ({desk:'basic-costs', measure:ids.length === 1 && ids[0] !== 'taxes' ? 'basic-costs.part-' + ids[0] : measure, label:l})),

      subtitle:'', labels:rows.map(([l, v]) => l + ' ' + money(v))};


    const like = H.likeTable[profile.id === 'preschool' ? 'parent' : profile.id] || [];

    const F = window.ATLAS_FAMILY_INCOME, ages = column => (/(\d+) to (\d+) years/.exec(F?.columns?.find(c => c.id === column)?.label || '') || []).slice(1);
    const named = (column, people) => { const [, y] = ages(column); return y ? people.replace(/^(\S+)/, '$1 under ' + (Number(y) + 1)) : people; };
    const shown = like.map(([column, , people]) => [named(column, people.toLowerCase()), H.likeValue(p.id, column)]).filter(([, r]) => finite(r.value) && finite(r.moe) && r.moe < 0.1 * r.value);

    const lines = shown.length ? ['Half of ' + shown[0][0] + ' here earn under ' + money(shown[0][1].value) + ' a year' +
      (shown[1] ? ', half of ' + shown[1][0] + ' under ' + money(shown[1][1].value) : '') + '.'] : [];
    const who = lines.length ? [...lines, 'These incomes are from ' + m.periodPhrase('basic-costs.like-income', {}, 'words') + ', in ' + m.mainDollars('basic-costs.like-income', {}) + ' dollars.'] : [];
    const hours = b.hoursPerEarner / 52;
    const cards = [card('Full-time pay needed', '$' + b.hourlyWage.toFixed(2) + ' an hour', {scope:m.pinPhrase(p, 'name'), period, measure, desk:'basic-costs', groupKey:'hourly',
      lines:[(b.earners === 1 ? 'One worker, ' : 'Each of ' + b.earners + ' workers, ') + hours + ' hours a week, all year', src]})];
    if (profile.id !== 'adult') {


      const o = N.forPlace(p.id, profile.id, {foodPlan:food, includeCare:!care});
      if (o.available) cards.push(card(care ? 'Without child care' : profile.id === 'preschool' ? 'With full-time child care' : 'With child care', '$' + o.hourlyWage.toFixed(2) + ' an hour', {scope:m.pinPhrase(p, 'name'), period, measure, desk:'basic-costs', groupKey:'other-care',
        lines:['The same budget ' + (care ? 'without' : 'with') + ' care for the ' + (profile.children > 1 ? 'children' : 'child'), src]}));
    }



    const moves = acc => [Pn.fitMove, ...(profile.id !== 'adult' ? [Pn.fitMove] : []), ...(care ? [Pn.fitMove] : [])].reduce((a, f) => f(a), acc);
    return moves({...base, answer, margin:null, figure, who, why:'A household that earns less cannot pay for all of it.',

      notIncluded:'', cards,

      repeats:[b.annual]});
  }

  window.ATLAS_TOPIC_ACCOUNTS = {'rent-groups':rentGroupsAccount, 'rent-prices':rentPricesAccount, 'home-entry':homeEntryAccount, 'basic-costs':basicCostsAccount};
})();
