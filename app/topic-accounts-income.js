(() => {
  'use strict';
  const M = () => window.ATLAS_MEASURES, P = () => window.ATLAS_PANEL;
  const finite = Number.isFinite;
  const capital = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const thousand = n => '$' + (Math.round(n / 1000) * 1000).toLocaleString('en-US');
  const hundred = n => '$' + (Math.round(n / 100) * 100).toLocaleString('en-US');
  const card = (label, value, extra) => ({label, value, ...extra});
  const kindOf = id => id === 'US' ? 'nation' : String(id).length === 2 ? 'state' : 'county';
  const nameOf = id => id === 'US' ? 'United States' : M().pinPhrase({id, kind:kindOf(id)}, 'name');

  const shortOf = id => id === 'US' ? 'United States' : String(nameOf(id)).split(', ')[0];
  const wider = p => p.kind === 'county' ? {id:p.id.slice(0, 2), kind:'state'} : p.kind === 'state' ? {id:'US', kind:'nation'} : null;
  const named = w => w && {...w, name:nameOf(w.id)};

  const areaTag = id => ' · ' + (id === 'US' ? 'U.S.' : shortOf(id));
  const tagged = (cards, id) => cards.map(x => ({...x, label:x.label + areaTag(id)}));
  const title = (id, p) => M().worded(window.ATLAS_STORIES.stories[id][1], p);

  const placed = (p, sentence) => {
    const s = M().pinPhrase(p, 'title').replace(/^in/, 'In') + ', ' + sentence;
    return s.split(/\s+/).length <= 25 ? s : capital(sentence);
  };


  const moneyRange = (value, moe, who) => finite(moe) && moe >= 0.1 * Math.abs(value) ?
    [who + ' puts it between about ' + thousand(value - moe) + ' and ' + thousand(value + moe) + '.'] : [];




  const tiedRows = sorted => { const a = sorted[0], out = [a];
    for (const b of sorted.slice(1, 3)) { if (P().beyondMargin(a, b) === false) out.push(b); else break; }
    return out; };
  const tiedNames = rows => rows.map(x => (x.id === '11' ? 'the ' : '') + shortOf(x.id)).join(' and ');





  function incomeAccount(p, page) {
    const m = M(), Pn = P(), D = window.ATLAS_PLACE_INCOME;
    if (!D) return null;
    const c = m.chosen({...page, view:'story', story:'income'});
    const at = D.years.includes(Number(c.shown)) ? D.years.indexOf(Number(c.shown)) : D.years.length - 1, year = D.years[at];
    const measure = 'place-income.median', record = m.recordFor(measure), source = record.source;
    const row = id => { const r = D.places[id]?.[at]; return r && finite(r[0]) ? {id, value:r[0], low:r[1], high:r[2], moe:finite(r[1]) && finite(r[2]) ? (r[2] - r[1]) / 2 : null} : null; };
    const period = String(year);
    const base = {measure, people:m.peoplePhrase(measure, {}, 'reader'), period, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + source.reader + ', ' + period + '.', mapMeasure:measure,
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the middle household’s income. ' + source.reader + ', ' + period + '.',
      next:{story:'local-earnings', label:title('local-earnings', p)}};
    const own = row(p.kind === 'nation' ? 'US' : p.id);
    if (!own) {

      const w = named(wider(p)), inner = w ? incomeAccount(w, page) : null;
      const answer = ['The Census Bureau does not publish this figure for ' + m.pinPhrase(p, 'for') + '.'];
      return {...base, place:p, noFigure:true, answer, breakdownChart:null,
        instead:inner ? {place:w, account:Pn.fitMove(inner), heading:'Here is ' + (w.id === 'US' ? 'the United States' : w.name) + ' instead:'} : null,
        cards:inner ? inner.cards.map(x => ({...x, comparisonPlace:x.comparisonPlace || w})) : [], cardsCaption:inner ? w.name + ' is shown instead.' : '', repeats:inner?.repeats || []};
    }

    const range = moneyRange(own.value, own.moe, 'The Census Bureau');


    const F = window.ATLAS_PLACE_FIFTHS, cuts = F?.places?.[p.kind === 'nation' ? 'US' : p.id]?.[1];
    const cut = i => cuts && finite(cuts[2 * i]) && finite(cuts[2 * i + 1]) && cuts[2 * i + 1] <= 0.3 * cuts[2 * i] ? cuts[2 * i] : null;
    const split = finite(cut(0)) && finite(cut(3)) ? ['A Census Bureau survey for ' + m.spanWords(F.period) + ' shows the spread.', 'A fifth of households had under ' + money(cut(0)) + ', and a fifth had over ' + money(cut(3)) + '.'] : [];
    const answer = [placed(p, 'the middle household brought in ' + money(own.value) + ' in ' + period + ', before taxes.'),
      'Half of all households had less, and half had more.', 'That is about ' + hundred(own.value / 12) + ' a month.', ...split, ...range];

    const states = Object.keys(D.places).filter(id => id.length === 2 && id !== 'US').map(row).filter(Boolean).sort((a, b) => b.value - a.value);
    const counties = st => Object.keys(D.places).filter(id => id.length === 5 && id.startsWith(st)).map(row).filter(Boolean);

    const versus = (a, b) => Pn.beyondMargin(a, b) === false ? 'about the same as' : a.value > b.value ? 'higher than' : 'lower than';
    let rows, figTitle;
    if (p.kind === 'nation') {


      const tops = tiedRows(states), bottoms = tiedRows([...states].reverse());
      rows = [...tops, own, ...[...bottoms].reverse()];
      figTitle = 'Highest in ' + tiedNames(tops) + ', lowest in ' + tiedNames(bottoms);
    } else {
      const ws = p.kind === 'county' ? [row(p.id.slice(0, 2)), row('US')].filter(Boolean) : [row('US')].filter(Boolean);
      rows = [own, ...ws];
      const words = ws.map(x => [versus(own, x), x.id === 'US' ? 'the United States' : shortOf(x.id)]);
      figTitle = capital(words.length === 2 && words[0][0] === words[1][0] ? words[0][0] + ' ' + words[0][1] + ' and ' + words[1][1] : words.map(x => x.join(' ')).join(', '));
    }
    const label = x => x.id === 'US' ? 'United States' : shortOf(x.id);
    const figure = {kind:'bars', format:'money', measure, title:figTitle, subtitle:'Each bar is the middle household’s income before taxes.',
      values:rows.map(x => [label(x), x.value]), margins:rows.map(x => x.moe), chosen:[label(own)]};
    figure.labels = [figure.subtitle, ...rows.map(x => label(x) + ' ' + money(x.value))];


    const inner = p.kind === 'nation' ? states : p.kind === 'state' ? counties(p.id) : [];

    const all = p.kind === 'state' ? Object.keys(D.places).filter(id => id.length === 5 && id.startsWith(p.id)).length : inner.length;

    const below = inner.filter(x => versus(x, own) === 'lower than').length;
    const dc = inner.find(x => x.id === '11');

    const who = !inner.length ? [] : p.kind === 'nation' ? ['In ' + below + ' of the ' + (inner.length - (dc ? 1 : 0)) + ' states' + (dc ? ' and the ' + shortOf('11') : '') + ', the middle household clearly had less.', 'That is less than the middle for the whole country.'] :

      ['In ' + below + ' of the ' + inner.length + ' ' + M().stateKind(p.id, true) + (all > inner.length ? ' with a figure' : '') + ' here, the middle household clearly had less than the state’s middle.'];


    const pool = (p.kind === 'nation' ? Object.keys(D.places).filter(id => id.length === 5).map(row).filter(Boolean) : counties(p.id.slice(0, 2))).sort((a, b) => b.value - a.value);
    const area = p.kind === 'nation' ? 'the United States' : shortOf(p.id.slice(0, 2));



    const kind = p.kind === 'nation' ? 'county' : M().stateKind(p.id), many = p.kind === 'nation' ? 'counties' : M().stateKind(p.id, true);
    const box = (word, x, groupKey) => card(word + ' ' + kind + ' estimate in ' + (p.kind === 'nation' ? 'the U.S.' : area) + ': ' + (p.kind === 'nation' ? nameOf(x.id) : shortOf(x.id)), money(x.value), {scope:nameOf(x.id), period, desk:'place-income', measure, groupKey, areaId:x.id,


      lines:['Of ' + m.countWords(pool.length) + ' ' + many + ' with a figure' + (finite(x.moe) && x.moe >= 0.1 * x.value ? ' · wide margin' : ''), source.reader.replace(/ income estimates$/, '') + ' · ' + m.dollarPhrase(measure, {incomeYear:year}).replace(/^in /, '')]});

    const cards = pool.length > 1 ? [['Highest', pool[0], 'highest'], ['Lowest', pool.at(-1), 'lowest']].filter(([, x]) => x.id !== own.id).map(([w, x, k]) => box(w, x, k)) : [];


    const moves = acc => [Pn.fitMove, ...(range.length ? [Pn.fitMove] : []), ...(split.length ? [Pn.fitMove] : [])].reduce((a, f) => f(a), acc);
    return moves({...base, place:p, answer, margin:null, figure, who, why:'Half of all households had less than this a year, before taxes, to pay for rent, food and the rest.',
      notIncluded:'', cards, breakdownChart:null,


      repeats:[own.value, ...cards.map(x => Number(x.value.replace(/[$,]/g, ''))), ...(split.length ? [cut(0), cut(3)] : [])]});
  }





  const usablePay = x => !!x && finite(x.value) && x.value > 0 && finite(x.moe) && x.moe <= 0.3 * x.value;
  function payPair(id, g) {
    const e = window.ATLAS_INVESTIGATIONS.local.places[id]?.pay, a = e?.[0]?.[g], b = e?.[1]?.[g];
    if (!usablePay(a) || !usablePay(b)) return null;
    const change = b.value - a.value;
    return {a, b, change, pct:100 * change / a.value, clear:P().beyondMargin(a, b) === true};
  }
  function earningsAccount(p, page) {
    const m = M(), Pn = P(), L = window.ATLAS_INVESTIGATIONS?.local;
    if (!L) return null;
    const g = [0, 1, 2].includes(Number(page.payGroup)) ? Number(page.payGroup) : 0;
    const measure = 'local-pay.change', record = m.recordFor(measure), source = record.source;
    const [early, late] = L.periods.map(x => m.spanWords(x)), span = early.split(' to ')[0] + ' to ' + late.split(' to ').at(-1);
    const dollars = String(L.earningsDollarYear);
    const sourceWords = source.reader;

    const groupWords = ['workers', 'men with earnings', 'women with earnings'][g];
    const base = {measure, people:capital(L.groups[g].toLowerCase()), period:early + ' and ' + late, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + sourceWords + ', ' + early + ' and ' + late + '.', mapMeasure:measure,

      mapFooter:level => (p.kind === 'nation' && {rose:'pay clearly rose', close:'a change in pay was too close to call', fell:'pay clearly fell'}[page.groupView] ?
        'States shaded by the share of their counties where ' + {rose:'pay clearly rose', close:'a change in pay was too close to call', fell:'pay clearly fell'}[page.groupView] + '. ' :
        (level === 'county' ? 'Counties' : 'States') + ' shaded by the change in middle pay after inflation. ') + sourceWords + ', ' + early + ' and ' + late + '.',

      next:{story:'housing-cost-history', label:'How much has the typical rent changed' + (p.id === 'US' ? '' : ' ' + m.pinPhrase(p, 'title')) + '?'}};
    const own = payPair(p.kind === 'nation' ? 'US' : p.id, g);
    if (!own) {

      const e = L.places[p.id]?.pay, xs = [e?.[0]?.[g], e?.[1]?.[g]];

      const gone = [early, late].filter((w, i) => !xs[i] || !finite(xs[i].value));
      const reason = gone.length ? 'The Census Bureau does not publish middle pay for ' + groupWords + ' in ' + m.pinPhrase(p, 'for') + (gone.length > 1 ? ' in either survey.' : ' in ' + gone[0] + '.') :
        'The survey’s margin is too wide to compare pay for ' + groupWords + ' in ' + m.pinPhrase(p, 'for') + '.';
      const w = named(wider(p)), inner = w ? earningsAccount(w, {...page, shownInstead:true}) : null;
      return {...base, place:p, noFigure:true, answer:[reason], breakdownChart:null,




        instead:inner ? {place:w, account:(a => ({...a, placement:{...a.placement, why:'breakdown'}}))(Pn.fitMove(Pn.fitMove(inner))), heading:'Here is ' + (w.id === 'US' ? 'the United States' : w.name) + ' instead:'} : null,
        cards:inner ? tagged(inner.cards, w.id).map(x => ({...x, comparisonPlace:x.comparisonPlace || w})) : [], cardsCaption:inner ? w.name + ' is shown instead. ' + inner.cardsCaption : '', repeats:inner?.repeats || []};
    }



    const up = own.change > 0, earners = ['people with earnings', 'men with earnings', 'women with earnings'][g];

    const where = p.kind === 'nation' ? '' : p.kind === 'state' ? ' in ' + shortOf(p.id) : ' here';

    const whose = p.kind === 'state' ? (g ? ' of ' + ['', 'men', 'women'][g] : '') : ' of ' + earners;

    const verdict = !own.clear ? 'The survey cannot tell whether the middle yearly earnings' + whose + where + ' changed, after adjusting for rising prices.' :
      'The middle yearly earnings' + whose + where + ' were ' + (up ? 'higher' : 'lower') + ' in ' + late + ' than in ' + early + ', after adjusting for rising prices.';

    const who0 = 'the middle ' + ['worker', 'man with earnings', 'woman with earnings'][g];
    const levels = placed(p, who0 + ' earned ' + money(own.b.value) + ' a year in ' + late + (own.clear ? (up ? ', up from ' : ', down from ') : ' and ') + money(own.a.value) + ' in ' + early + ', in ' + dollars + ' dollars.');

    const answer = [verdict, levels, ...(page.shownInstead ? [] : ['Half earned more, and half earned less.']),


      ...(p.kind === 'county' ? ['The adjustment uses prices for the whole country, not prices here.'] : []),
      own.clear ? 'The ' + (up ? 'rise' : 'fall') + ' is larger than the survey’s margin of error.' : 'The difference is inside the survey’s margin of error.'];

    const compared = 'This compares the middle earner in each period. It does not follow anyone’s own pay.';


    const said = x => !x.clear ? 'too close to call' : (x.change > 0 ? 'up ' : 'down ') + Math.abs(x.pct).toFixed(1) + '%';
    const groups = [[2, 'Women'], [1, 'Men']].map(([k, label]) => [k, label, payPair(p.kind === 'nation' ? 'US' : p.id, k)]).filter(([, , x]) => x);
    const women = groups.find(x => x[0] === 2)?.[2], men = groups.find(x => x[0] === 1)?.[2];
    const both = women && men && women.clear && men.clear && Math.sign(women.change) === Math.sign(men.change);
    const figure = !groups.length ? null : Pn.pairsFigure({measure:'local-pay.median', title:both ? 'Pay ' + (women.change > 0 ? 'rose' : 'fell') + ' after inflation for women and for men' : 'Middle pay in the two surveys',

      subtitle:'Middle yearly pay of ' + m.peoplePhrase('local-pay.median', {}).replace(/^Residents/, 'residents') + '.',
      rows:groups.map(([k, label, x]) => ({label:label + ': ' + said(x), items:[[early, x.a.value], [late, x.b.value]].map(([period, value]) => ({period, value, text:money(value)}))}))});

    const gap = women && men ? men.b.value - women.b.value : null;
    const who = g === 0 && finite(gap) && Pn.beyondMargin(women.b, men.b) === true ? ['In ' + late + ', women’s middle pay was ' + money(Math.abs(gap)) + (gap > 0 ? ' less' : ' more') + ' than men’s.'] : [];

    const why = '';


    const st = p.kind === 'nation' ? '' : p.id.slice(0, 2), area = p.kind === 'nation' ? 'the United States' : shortOf(st);

    const ids = Object.keys(L.places).filter(id => id.length === 5 && id.startsWith(st) && (p.kind !== 'nation' || !id.startsWith('72')));
    const pairs = ids.map(id => payPair(id, g)).filter(Boolean);
    const count = [['Pay clearly rose', x => x.clear && x.change > 0, 'rose'], ['Too close to call a change', x => !x.clear, 'close'], ['Pay clearly fell', x => x.clear && x.change < 0, 'fell']]
      .map(([label, f, key]) => [label, pairs.filter(f).length, key]).filter(([, n]) => n > 0);




    const many = st ? M().stateKind(st, true) : 'counties';
    const cards = count.map(([label, n, key]) => card(label + (p.kind === 'county' ? areaTag(st) : ''), (n === pairs.length ? 'All' : capital(M().aboutShare(100 * n / pairs.length, false, true))) + ' ' + many, {scope:area, period:span, desk:'local-pay', measure, groupKey:key, longValue:true,
      lines:[m.countWords(n) + ' of ' + m.countWords(pairs.length) + ' ' + (st ? shortOf(st) + ' ' : '') + many, sourceWords + ' · ' + early + ', then ' + late]}));





    return Pn.fitMove(Pn.fitMove(Pn.fitMove({...base, place:p, placement:{...base.placement, notIncluded:'under-answer', pinned:['why', 'notIncluded']}, answer, margin:null, figure, who, why, notIncluded:compared, cards, breakdownChart:null,

      cardsCaption:capital(st ? M().stateKind(st, true) : 'counties') + ' in ' + area + ', of ' + m.countWords(pairs.length) + ' with a figure' + (g ? ', by the pay of ' + groupWords : '') + '. Clearly means by more than the survey’s margin of error.',



      repeats:[own.pct, own.a.value, own.b.value, ...cards.map(c => Number(String(c.value).match(/\d+/)?.[0])).filter(finite)]})));
  }





  const fifthLabels = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
  function fifthsRow(id) {
    const r = window.ATLAS_PLACE_FIFTHS?.places?.[id];
    const shares = r?.[0] ? [0, 1, 2, 3, 4].map(i => ({value:r[0][2 * i], moe:r[0][2 * i + 1]})) : null;
    const cuts = r?.[1] ? [0, 1, 2, 3].map(i => ({value:r[1][2 * i], moe:r[1][2 * i + 1]})) : null;
    return {shares, cuts, ok:!!shares && shares.every(x => finite(x.value) && finite(x.moe) && x.moe <= 10)};
  }
  function distributionAccount(p, page) {
    if (['state-income', 'bea-distribution'].includes(page.layer)) return null;
    const m = M(), Pn = P(), F = window.ATLAS_PLACE_FIFTHS;
    if (!F) return null;
    const measure = 'place-income-fifths.share', period = m.spanWords(F.period), sourceWords = m.recordFor(measure).source.reader;
    const dollars = m.dollarPhrase('place-income-fifths.cutoff', {});
    const base = {measure, people:m.peoplePhrase(measure, {}, 'reader'), period, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + sourceWords + ', ' + period + '.', mapMeasure:measure,

      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the ' + (page.groupView === 'bottom-fifth' ? 'bottom' : 'top') + ' fifth’s part of every $100 of income. ' + sourceWords + ', ' + period + '.',
      next:{story:'compare-fifths', label:title('compare-fifths', p)}};
    const f = fifthsRow(p.kind === 'nation' ? 'US' : p.id);
    if (!f.ok) {
      const reason = !f.shares || f.shares.some(x => !finite(x.value)) ? 'The Census Bureau does not publish these shares for ' + m.pinPhrase(p, 'for') + '.' :
        'The survey’s margin is too wide to give these shares for ' + m.pinPhrase(p, 'for') + '.';
      const w = named(wider(p)), inner = w ? distributionAccount(w, page) : null;
      return {...base, place:p, noFigure:true, answer:[reason], breakdownChart:null,
        instead:inner ? {place:w, account:Pn.fitMove(Pn.fitMove(inner)), heading:'Here is ' + (w.id === 'US' ? 'the United States' : w.name) + ' instead:'} : null,
        cards:inner ? tagged(inner.cards, w.id).map(x => ({...x, comparisonPlace:x.comparisonPlace || w})) : [], cardsCaption:inner ? w.name + ' is shown instead.' : '', repeats:inner?.repeats || []};
    }

    const sh = f.shares.map(x => x.value), top = sh[4], low = sh[0], whole = n => '$' + n.toFixed(1);




    const tm = f.shares[4].moe, lm = f.shares[0].moe, rLo = Math.round((top - tm) / (low + lm)), rHi = Math.round((top + tm) / Math.max(1e-9, low - lm));
    const ratio = rLo === rHi ? 'That is about ' + rLo + ' times as much.' : 'That is between about ' + rLo + ' and ' + rHi + ' times as much.';
    const answer = [placed(p, 'out of every $100 of household income, the top fifth of households got ' + whole(top) + '.'),
      'The bottom fifth got ' + whole(low) + '.', ...(tm > 2 ? [] : [ratio]),

      'Each fifth is one in five households, ranked by income before taxes, with cash benefits counted.',
      ...(tm > 2 ? ['The survey puts the top fifth’s part between ' + whole(top - tm) + ' and ' + whole(top + tm) + '.'] : [])];

    const figure = {kind:'bars', format:'dollars1', measure, title:top > 50 ? 'The top fifth got more than the other four together' : 'The top fifth got the biggest part',
      subtitle:'Each bar is one fifth’s part of every $100.', values:fifthLabels.map((l, i) => [l, sh[i]]), margins:f.shares.map(x => x.moe), chosen:['Highest fifth']};
    figure.labels = [figure.subtitle, ...fifthLabels.map((l, i) => l + ' $' + sh[i].toFixed(1))];

    let who = [];
    if (p.kind === 'nation') {

      const st = Object.keys(F.places).filter(id => id.length === 2 && id !== 'US' && id !== '72').map(id => [id, fifthsRow(id)]).filter(([, x]) => x.ok).map(([id, x]) => [id, x.shares[4].value]).sort((a, b) => a[1] - b[1]);
      if (st.length > 1) who = ['Across the states, the top fifth’s part ran from ' + whole(st[0][1]) + ' to ' + whole(st.at(-1)[1]) + '.'];
    } else {
      const ws = [p.kind === 'county' ? p.id.slice(0, 2) : null, 'US'].filter(Boolean).map(id => [id, fifthsRow(id)]).filter(([, x]) => x.ok);
      if (ws.length) who = ['The top fifth got ' + ws.map(([id, x]) => whole(x.shares[4].value) + ' in ' + (id === 'US' ? 'the United States' : shortOf(id))).join(' and ') + '.'];
    }




    const part = (label, i, who, groupKey) => card(label, '$' + sh[i].toFixed(1) + ' of every $100', {scope:m.pinPhrase(p, 'name'), period, desk:'place-income-fifths', measure, groupKey,
      lines:['The 1 in 5 households with the ' + who + ' income' + (f.shares[i].moe > 2 ? ' · wide margin' : ''), sourceWords + ' · ' + period]});
    const cards = [part('Top fifth’s part of all income', 4, 'most', 'top-fifth'), part('Bottom fifth’s part of all income', 0, 'least', 'bottom-fifth')];
    return Pn.fitMove({...base, place:p, answer, margin:null, figure, who, why:'The more the top fifth gets, the less is left for everyone else.', notIncluded:'', cards, breakdownChart:null,

      repeats:[top, ...sh]});
  }





  const fifthNames = ['lowest', 'second', 'middle', 'fourth', 'highest'];




  function fifthsBoxes(p, n, self) {
    const m = M(), F = window.ATLAS_PLACE_FIFTHS, measure = 'place-income-fifths.cutoff', period = m.spanWords(F.period), sourceWords = m.recordFor(measure).source.reader;
    const year = m.dollarPhrase(measure, {}).replace(/\D/g, ''), line = Math.min(n, 3), verb = n === 4 ? 'starts' : 'ends';
    const usable = x => x && finite(x.value) && finite(x.moe) && x.moe <= 0.3 * x.value;
    const at = id => { const c = fifthsRow(id).cuts?.[line]; return usable(c) ? {id, value:c.value, moe:c.moe} : null; };
    const areaWords = id => id === 'US' ? 'the United States' : (id === '11' ? 'the ' : '') + shortOf(id);
    const box = (x, note, groupKey) => card('Where the ' + fifthNames[n] + ' fifth ' + verb + ' in ' + areaWords(x.id), money(x.value), {scope:nameOf(x.id), period, desk:'place-income-fifths', measure, groupKey, areaId:x.id,
      lines:[note, sourceWords + ' · in ' + year + ' dollars']});
    const plain = 'Household income a year, before taxes';
    if (p.kind === 'nation') {
      const st = Object.keys(F.places).filter(id => id.length === 2 && id !== 'US' && id !== '72').map(at).filter(Boolean).sort((a, b) => a.value - b.value);
      if (st.length < 2) return [];

      const end = (rows, word) => P().beyondMargin(rows[0], rows[1]) === true ? capital(word) + ' of the states and D.C.' : 'Among the ' + word + ' of the states and D.C.';
      return [box(st[0], end(st, 'lowest'), 'lowest-state'), box(st.at(-1), end([...st].reverse(), 'highest'), 'highest-state')];
    }
    return [...(self ? [p.id] : []), ...(p.kind === 'county' ? [p.id.slice(0, 2)] : []), 'US'].map(at).filter(Boolean)
      .map(x => box(x, plain, x.id === 'US' ? 'united-states' : 'state'));
  }
  function fifthsAccount(p, page) {
    const m = M(), Pn = P(), F = window.ATLAS_PLACE_FIFTHS;
    if (!F) return null;
    const measure = 'place-income-fifths.cutoff', period = m.spanWords(F.period), sourceWords = m.recordFor(measure).source.reader;
    const dollars = m.dollarPhrase(measure, {}), year = dollars.replace(/\D/g, '');
    const usableCut = x => x && finite(x.value) && finite(x.moe) && x.moe <= 0.3 * x.value;
    const n = Math.max(0, ['q1', 'q2', 'q3', 'q4', 'q5'].indexOf(page.incomeFifth));
    const base = {measure, placeMeasure:measure, people:m.peoplePhrase(measure, {}, 'reader'), period, noDollars:true, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + sourceWords + ', ' + period + ', in ' + year + ' dollars.', mapMeasure:measure,

      mapLine:layer => layer?.id === 'fifth-cutoffs' ? 'The map shows where the ' + fifthNames[n] + ' fifth ' + (n === 4 ? 'starts' : 'ends') + ', same survey and years.' : '',
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by where the ' + fifthNames[n] + ' fifth ' + (n === 4 ? 'starts' : 'ends') + '. ' + sourceWords + ', ' + period + '.',
      next:{story:'distribution', label:title('distribution', p)}};
    const f = fifthsRow(p.kind === 'nation' ? 'US' : p.id), cuts = f.cuts;
    if (!cuts || !cuts.every(usableCut)) {
      const reason = !cuts || cuts.some(x => !finite(x.value)) ? 'The Census Bureau does not publish these income lines for ' + m.pinPhrase(p, 'for') + '.' :
        'The survey’s margin is too wide to give these income lines for ' + m.pinPhrase(p, 'for') + '.';
      const w = named(wider(p)), inner = w ? fifthsAccount(w, page) : null;

      return {...base, place:p, noFigure:true, answer:[reason],
        instead:inner ? {place:w, account:Pn.fitMove(Pn.fitMove(inner)), heading:'Here is ' + (w.id === 'US' ? 'the United States' : w.name) + ' instead:'} : null,
        cards:inner ? fifthsBoxes(w, n, w.id !== 'US') : [], cardsCaption:inner ? w.name + ' is shown instead.' : '', repeats:inner?.repeats || []};
    }
    const v = cuts.map(x => x.value);


    const lead = n === 0 ? 'the lowest fifth of households had up to ' + money(v[0]) + ' a year before taxes.' :
      n === 4 ? 'the highest fifth of households had more than ' + money(v[3]) + ' a year before taxes.' :
      'the ' + fifthNames[n] + ' fifth of households had from ' + money(v[n - 1]) + ' to ' + money(v[n]) + ' a year before taxes.';
    const answer = [placed(p, lead), 'A fifth is one in five households, ranked by income.',
      n === 4 ? 'The lowest fifth had up to ' + money(v[0]) + '.' : 'The highest fifth had more than ' + money(v[3]) + '.'];

    const figure = {kind:'bars', format:'money', measure, title:'The middle fifth ran from ' + money(v[1]) + ' to ' + money(v[2]),
      subtitle:'Income a year before taxes, in ' + year + ' dollars. The highest fifth starts where the fourth ends.',
      values:['Lowest', 'Second', 'Middle', 'Fourth'].map((l, i) => [l + ' fifth: up to', v[i]]), margins:cuts.map(x => x.moe),

      chosen:[['Lowest', 'Second', 'Middle', 'Fourth'][Math.min(n, 3)] + ' fifth: up to']};
    figure.labels = [figure.subtitle, ...figure.values.map(([l, x]) => l + ' ' + money(x))];
    const who = ['Each place ranks its own households, so the lines differ from place to place.'];





    const cards = fifthsBoxes(p, n);
    return Pn.fitMove({...base, place:p, answer, margin:null, figure, who, why:'You can set your own household’s income before taxes beside these lines.', notIncluded:'', cards,

      repeats:[...v]});
  }






  const usNation = {id:'US', kind:'nation', name:'United States'};
  function childPovertyAccount(p, page) {
    const m = M(), Pn = P(), t = (window.ATLAS_FAMILY_SECURITY || []).find(x => x.id === 'child-poverty-work');
    if (!t) return null;
    const [all, withW, without] = t.rows, measure = 'child-poverty-work.table', record = m.recordFor(measure), period = String(t.year);
    const mapMeasure = 'place-income.poverty-children', mapRecord = m.recordFor(mapMeasure), mapYear = m.periodPhrase(mapMeasure, {}, 'words');
    const share = withW[5], moe = withW[6];
    const answer = ['In ' + period + ', about ' + m.countWords(withW[2]) + ' of the ' + m.countWords(all[2]) + ' poor children ' + m.pinPhrase(usNation, 'in') + ' lived with an adult who worked full time all year.',


      'Poor means below the federal government’s official poverty line.'];
    const figure = Pn.partsFigure({measure,
      title:'Of poor children, about ' + m.shareWords(share) + ' had a full-time worker at home',
      subtitle:'Each part is a share of the same poor children. Full time all year means 35 hours or more a week for 50 weeks or more.',
      parts:[{label:'With a full-time worker at home', share:withW[5], count:withW[2]}, {label:'Without a full-time worker at home', share:without[5], count:without[2]}]});



    const who = ['A different question: of the ' + m.countWords(withW[1]) + ' children with such a worker, ' + m.aboutShare(withW[4], false) + ' were poor.',
      'Of the ' + m.countWords(without[1]) + ' without such a worker, ' + m.aboutShare(without[4], false) + ' were.'];
    const src = record.source.reader;


    const box = (label, row, groupKey) => card(label, capital(m.aboutShare(row[4], false)), {scope:'U.S.', period, desk:'child-poverty-work', measure, selection:{childGroup:'all'}, groupKey, wordsValue:true,
      lines:[m.countWords(row[2]) + ' poor of ' + m.countWords(row[1]) + ' children', src + ' · ' + period]});

    const us = p.kind === 'nation' ? '' : ' · U.S.';

    const cards = [box('With a full-time worker at home' + us, withW, 'with-worker'), box('Without a full-time worker at home' + us, without, 'without-worker')];
    return Pn.fitMove({measure, people:m.peoplePhrase(measure, {}, 'reader'), period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},

      answer, margin:{value:share, moe}, figure, who, why:'Some children were poor even with a full-time worker at home.',
      notIncluded:'', source:'Source: ' + src + ', ' + period + '.', cards, breakdownChart:null, mapMeasure,

      cardsCaption:'Children who were poor, per 100 children in each group.',

      mapLabel:layer => layer?.measure === mapMeasure ? 'All children below the poverty line, ' + mapYear + ':' : '',
      mapLine:layer => layer?.measure === mapMeasure ? 'The map shows the share of all children below the poverty line, ' + mapYear + ', from another survey.' : '',

      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the share of children under 18 below the official poverty line, a model estimate. ' + mapRecord.source.reader + ', ' + mapYear + '.',
      next:{story:'worker-insurance', label:title('worker-insurance', p)},


      repeats:[withW[2], all[2], share, without[5], without[2], withW[1], without[1], withW[4], without[4], Math.round(withW[4]), Math.round(without[4])]});
  }




  function insuranceAccount(p, page) {
    const m = M(), Pn = P(), t = (window.ATLAS_FAMILY_SECURITY || []).find(x => x.id === 'insurance-employer-size');
    if (!t) return null;
    const [all, ...sizes] = t.rows, measure = 'insurance-employer-size.table', record = m.recordFor(measure), period = String(t.year);
    const mapMeasure = 'worker-insurance-offers.under50', mapRecord = m.recordFor(mapMeasure), mapYear = m.periodPhrase(mapMeasure, {}, 'words');

    const people = m.peoplePhrase(measure, {}, 'reader').replace(/(\d+)–(\d+)/, '$1 to $2');
    const answer = ['Not always: about ' + m.shareWords(all[3]) + ' ' + people.toLowerCase() + ' had no health insurance all year in ' + period + '.',
      'That is about ' + m.countWords(all[2]) + ' people.', 'Full time all year means 35 hours or more a week for 50 weeks or more.'];
    const lower = label => label.replace(/^\w/, c => c.toLowerCase());
    const clearDown = sizes.every((r, i) => i === 0 || (sizes[i - 1][3] > r[3] && Pn.beyondMargin({value:sizes[i - 1][3], moe:sizes[i - 1][4]}, {value:r[3], moe:r[4]}) === true));
    const figure = {kind:'bars', format:'pct1', measure, title:clearDown ? 'The smaller the employer, the more often uninsured' : 'Uninsured all year, by employer size',
      subtitle:'Employer size counts every location.', values:sizes.map(r => [r[0], r[3]]), margins:sizes.map(r => r[4]),

      benchmark:{label:'all sizes', value:all[3], valueShown:true}, benchNote:'Employer size counts every location. The map uses firms under 50 and firms of 50 or more.'};
    figure.labels = [...sizes.map(r => r[0] + ' ' + m.shareText(r[3])), 'Dashed line: all sizes, ' + m.shareText(all[3]) + '.', figure.benchNote];
    const src = record.source.reader;





    const us = p.kind === 'nation' ? '' : ' · U.S.';
    const cards = sizes.map((r, i) => card('Uninsured · ' + lower(r[0]) + us, capital(m.aboutShare(r[3], false)), {scope:'U.S.', period, desk:'insurance-employer-size', measure, wordsValue:true,
      groupKey:['under-25', '25-to-499', '500-or-more'][i], lines:[m.countWords(r[2]) + ' of ' + m.countWords(r[1]) + ' workers', src + ' · ' + period]}));
    return Pn.fitMove({measure, people:capital(people), period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      answer, margin:null, figure, who:[], why:'These workers had no coverage from any source all year, not even a spouse’s plan or a public program.',
      notIncluded:'', source:'Source: ' + src + ', ' + period + '.', cards, breakdownChart:null, mapMeasure,

      cardsCaption:capital(people) + ' with no health insurance all year, per 100 at each size of employer.',
      mapLabel:layer => layer?.measure === mapMeasure ? 'Offered insurance at firms under 50, not coverage:' : '',

      mapLine:layer => layer?.measure === mapMeasure ? 'The map shows whether employers with under 50 workers offered insurance, which is not the same as workers having it.' : '',

      mapFooter:() => 'States shaded by the share of employees at firms under 50 that offer health insurance. ' + String(mapRecord.source.name).split(',')[0] + ', ' + mapYear + '.',
      next:{story:'child-poverty', label:title('child-poverty', p)},


      repeats:[all[3], all[2], ...sizes.flatMap(r => [r[3], r[2], Math.round(r[3]), r[1]])]});
  }






  const oppMeasure = 'childhood-opportunity.top-fifth';

  const OPP_VIEW_WORDS = {fewer:'fewer children reached the top fifth than in the United States', close:'the difference from the United States was too close to call', more:'more children reached the top fifth than in the United States'};


  function oppRow(id) {
    const us = window.ATLAS_NATIONAL_MOBILITY, high = window.ATLAS_OPPORTUNITY_P75?.places || {};
    if (id === 'US') return us && finite(us.reached_top_fifth_parent_p25_pct) ? {id, low:{value:us.reached_top_fifth_parent_p25_pct, moe:null},
      high:finite(high.US?.[0]) ? {value:high.US[0], moe:null} : null} : null;
    const c = window.ATLAS_CONTEXT?.counties?.[id];
    if (!c) return {id, why:'missing'};
    if (c.opportunity_match === 'boundary_review') return {id, why:'boundary'};
    if (c.opportunity_match === 'no_historical_code_match') return {id, why:'nomatch'};
    const v = c.reached_top_fifth_parent_p25_pct, se = c.reached_top_fifth_parent_p25_se_pp;
    if (c.opportunity_match !== 'matched_code' || !finite(v) || v < 0 || v > 100 || !finite(se)) return {id, why:'missing'};
    if (1.645 * se > 10) return {id, why:'wide'};
    const [hv, hs] = high[id] || [];
    return {id, low:{value:v, moe:1.645 * se}, high:finite(hv) && finite(hs) && 1.645 * hs <= 10 ? {value:hv, moe:1.645 * hs} : null};
  }



  const in100 = v => M().aboutShare(v, false);


  const oppRange = (x, lead) => !(finite(x?.moe) && x.moe > 2) ? [] : [capital(lead + 'the study puts it ' + M().rangeShare(x.value - x.moe, x.value + x.moe) + '.')];

  const oppVersus = (x, ref) => P().beyondMargin(ref, x, {missingIsZero:true}) === false ? 'close' : x.value < ref.value ? 'fewer' : 'more';
  function oppReason(r, p) {
    const m = M(), at = m.pinPhrase(p, 'for');
    return {boundary:'The county’s lines changed after the study, so the study’s estimate cannot be matched to ' + at + '.',
      nomatch:'The study’s list of counties has no match for ' + at + ', so there is no estimate.',
      wide:'The study’s margin of error is too wide to give a figure for ' + at + '.'}[r.why] || 'The study published no estimate for ' + at + '.';
  }

  function oppCounts(st, ref, skip) {
    const ids = Object.keys(window.ATLAS_CONTEXT?.counties || {}).filter(id => id.length === 5 && (st ? id.startsWith(st) : !id.startsWith('72')) && id !== skip);
    const rows = ids.map(oppRow).filter(r => r.low);
    const n = {fewer:0, close:0, more:0};
    for (const r of rows) n[oppVersus(r.low, ref)]++;
    return {n, total:rows.length};
  }

  function oppBoxes(counts, area, here, st, tag = '') {
    const m = M(), src = String(m.recordFor(oppMeasure).source.name).split(', ').at(-1), born = m.spanWords(m.recordFor(oppMeasure).period({}).born);

    const than = here ? 'than in this ' + here : 'than in the U.S.', many = st ? M().stateKind(st, true) : 'counties';


    if (!counts.total) return [];


    const value = k => { const n = counts.n[k], share = 100 * n / counts.total;
      return !n ? 'No ' + many : n === counts.total ? 'All ' + many : share >= 99.5 ? 'Nearly all ' + many : capital(M().aboutShare(share, false, true)) + ' ' + many; };
    const of = n => !n ? 'None of the ' + m.countWords(counts.total) : m.countWords(n) + ' of ' + m.countWords(counts.total);
    return [['fewer', 'Fewer reached the top ' + than], ['close', 'Too close to call'], ['more', 'More reached the top ' + than]].map(([k, label]) =>
      card(label + tag, value(k), {scope:area, period:'born ' + born, desk:'childhood-opportunity', measure:oppMeasure, groupKey:k, against:here ? 'place' : 'us', longValue:true, ...(st ? {comparisonPlace:named({id:st, kind:'state'})} : {}),
        lines:[of(counts.n[k]) + (here ? ' other ' : ' ') + (area === 'the United States' ? '' : shortOf(area) + ' ') + many, src + ' · born ' + born]}));
  }
  function opportunityAccount(story) {
    const both = story === 'local-mobility';
    return function account(p, page) {
      const m = M(), Pn = P();
      if (!window.ATLAS_CONTEXT || !window.ATLAS_NATIONAL_MOBILITY) return null;
      const record = m.recordFor(oppMeasure), per = record.period({}), born = m.spanWords(per.born), adult = m.spanWords(per.measured).replace(' to ', ' and ');
      const source = String(record.source.name), short = source.split(', ').at(-1);
      const people = both ? 'Children from lower- and higher-income families' : 'Children from lower-income families';
      const us = oppRow('US');
      const base = {measure:oppMeasure, placeMeasure:oppMeasure, people, period:'Born ' + born + ', adult incomes in ' + adult, noDollars:true,
        placement:{notIncluded:'answer', why:'answer', moved:0, pinned:['notIncluded']}, source:'Source: ' + source + ', estimates from tax records.', mapMeasure:oppMeasure,


        ...(both ? {} : {mapLine:layer => layer?.measure !== oppMeasure ? '' : p.kind === 'nation' && OPP_VIEW_WORDS[page.groupView] ? 'The map shows each state’s share of counties in the box shown.' : 'The map shows the same figure for each county, by where the children grew up.'}),

        mapFooter:() => (OPP_VIEW_WORDS[page.groupView] && p.kind === 'nation' ? 'States shaded by the share of their counties where ' + OPP_VIEW_WORDS[page.groupView] + '. ' :
          'Counties shaded by how many children from lower-income families reached the top fifth. ') + short + ', born ' + born + '.',
        next:both ? {story:'distribution', label:title('distribution', p)} : {story:'local-mobility', label:title('local-mobility', p)}};
      const st = p.kind === 'nation' ? '' : p.id.slice(0, 2);


      const study = !both ? window.ATLAS_STORIES.stories.mobility[2]({place:p, selection:page}) : null;
      const studyChart = study?.chart ? {...study.chart, title:'A different study: two commuting areas', note:study.answer + ' That 2014 study started from the bottom fifth of family income, not from the county figures above.'} : null;



      const usBoxes = () => { const c0 = st ? oppCounts(st, us.low) : null, wide = !c0?.total, area = wide ? 'the United States' : nameOf(st), c = wide ? oppCounts('', us.low) : c0;


        const tag = !st ? '' : wide ? areaTag('US') : p.kind === 'county' ? areaTag(st) : '';
        return {cards:oppBoxes(c, area, false, wide ? '' : st, tag), cardsCaption:(st && wide ? 'The study has no county estimate in ' + shortOf(st) + '. ' : '') +
          (wide ? 'Counties' : capital(M().stateKind(st, true))) + ' with an estimate in ' + (wide ? 'the 50 states and D.C.' : shortOf(st)) + ', by where the children grew up. Fewer and more mean by more than the study’s margin of error.'}; };
      const own = p.kind === 'nation' ? us : p.kind === 'county' ? oppRow(p.id) : {id:p.id, why:'state'};
      if (!own?.low) {

        const reason = own?.why === 'state' ? 'The study gives figures for counties and for the whole country, not for states.' : oppReason(own || {why:'missing'}, p);
        const usPlace = {id:'US', kind:'nation', name:'United States'}, inner = account(usPlace, {...page, shownInstead:true});
        return {...base, place:p, noFigure:true, answer:[reason], breakdownChart:both ? null : studyChart, ...usBoxes(),


          instead:inner ? {place:usPlace, account:Pn.fitMove(Pn.fitMove(Pn.fitMove(inner))), heading:'Here is the United States instead:'} : null, repeats:inner?.repeats || []};
      }
      const low = own.low, high = both ? own.high : null;

      const sentences = ['The top fifth is the 20 in 100 adults their age whose households had the most income.',
        'These children were born from ' + born + ' and are counted where they grew up.'];

      const answer = [placed(p, M().aboutShare(low.value, false, true) + ' children from lower-income families reached the top fifth as adults.').replace(/^In District of/, 'In the District of'),
        ...oppRange(low, both ? 'for lower-income families, ' : ''),
        ...(high ? ['From higher-income families, ' + in100(high.value) + ' did.', ...oppRange(high, 'for higher-income families, ')] :


          both ? ['For higher-income families, the study’s margin is too wide to give a figure.'] : []), ...sentences];


      const bench = p.kind === 'nation' ? {label:'20 in 100, if family income made no difference', value:20} : null;

      const lowWords = 'Lower-income means 1 in 4 parents earned less and 3 in 4 earned more.';
      let figure;
      if (both && high) {

        const rLo = (high.value - (high.moe || 0)) / (low.value + (low.moe || 0)), rHi = (high.value + (high.moe || 0)) / Math.max(1e-9, low.value - (low.moe || 0));
        const times = Math.round(high.value / low.value), clear = oppVersus(high, low) === 'more';



        const exact = !(low.moe > 0) && !(high.moe > 0), ratio = high.value / low.value;
        const t = exact && ratio >= 1.5 ? 'About ' + ratio.toFixed(1) + ' times as often from higher-income families' :
          Math.round(rLo) === Math.round(rHi) && times >= 2 ? 'About ' + times + ' times as often from higher-income families' :
          clear ? 'More often from higher-income families' : 'About as often from both kinds of family';
        figure = {kind:'bars', format:'pct1', measure:oppMeasure, title:t, subtitle:lowWords + ' Higher-income means 3 in 4 earned less and 1 in 4 earned more.',
          values:[['Lower-income families', low.value], ['Higher-income families', high.value]], margins:[low.moe, high.moe], benchmark:bench};
      } else {
        const rows = p.kind === 'nation' ? [['United States', low]] : [[shortOf(p.id), low], ['United States', us.low]];
        const v = p.kind === 'nation' ? null : oppVersus(low, us.low);
        figure = {kind:'bars', format:'pct1', measure:oppMeasure, title:!v ? 'Fewer than the 20 in 100 that an equal chance would give' :
          v === 'close' ? 'About the same as in the United States' : (v === 'fewer' ? 'Fewer' : 'More') + ' than in the United States',
          subtitle:lowWords, values:rows.map(([l, x]) => [l, x.value]), margins:rows.map(([, x]) => x.moe), benchmark:bench, chosen:[rows[0][0]]};
      }
      if (!bench) delete figure.benchmark;
      figure.labels = [...figure.values.map(([l, x]) => l + ' ' + m.shareText(x)), ...(bench ? ['Dashed line: ' + bench.label] : []), figure.subtitle];

      const who = both && high && p.kind !== 'nation' && us.high ? ['In the United States, ' + in100(us.low.value) + ' from lower-income families did.', capital(in100(us.high.value)) + ' from higher-income families did.'] : [];
      let boxes = usBoxes();
      const others = both && p.kind === 'county' ? oppCounts(st, low, p.id) : null;

      if (others?.total) {
        const c = others;
        boxes = {cards:oppBoxes(c, nameOf(st), M().kindWord(p), st, areaTag(st)), cardsCaption:'Children from lower-income families in the other ' + shortOf(st) + ' ' + M().stateKind(st, true) + ' with an estimate, against ' + shortOf(p.id) + '. Fewer and more mean by more than the study’s margin of error.'};
      }



      const ranged = answer.some(t => /study puts it|margin is too wide/.test(t)), moves = (p.kind === 'nation' && !both ? 0 : 1) + (ranged ? 2 : 0);
      return Array.from({length:moves}).reduce(a => Pn.fitMove(a), {...base, ...(both && !high ? {people:'Children from lower-income families'} : {}), place:p, answer, margin:null, figure, who, ...boxes,

        why:both ? 'The chance to reach the top was far from equal.' : 'The chance to reach the top differed a lot by county.',


        notIncluded:page.shownInstead ? 'This is an estimate from tax records, for children born long ago.' : 'This is an estimate from tax records, for children born long ago, not for children today.',
        ...(both ? {} : {breakdownChart:studyChart}),



        repeats:[low.value, ...(high ? [high.value] : []), ...(p.kind === 'nation' ? [] : [us.low.value]),
          ...boxes.cards.map(c => Number(String(c.value).match(/\d+/)?.[0])).filter(finite)]});
    };
  }

  window.ATLAS_TOPIC_ACCOUNTS = Object.assign(window.ATLAS_TOPIC_ACCOUNTS || {}, {income:incomeAccount, 'local-earnings':earningsAccount, distribution:distributionAccount, 'compare-fifths':fifthsAccount, 'child-poverty':childPovertyAccount, 'worker-insurance':insuranceAccount,
    mobility:opportunityAccount('mobility'), 'local-mobility':opportunityAccount('local-mobility')});

  window.ATLAS_INCOME_BOXES = {payPair, oppRow, oppVersus, oppCounts, fifthsRow, fifthsBoxes, fifthNames, tiedRows, shortOf, nameOf};
})();
