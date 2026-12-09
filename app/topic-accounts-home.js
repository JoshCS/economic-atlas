(() => {
  'use strict';
  const M = () => window.ATLAS_MEASURES, P = () => window.ATLAS_PANEL;
  const finite = Number.isFinite;

  const whole = v => (Math.round(v) || 0) + '%', signedWhole = v => { const r = Math.round(v) || 0; return (r > 0 ? '+' : r < 0 ? '-' : '') + Math.abs(r) + '%'; };
  const capital = t => t ? t[0].toUpperCase() + t.slice(1) : t;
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


  const sourceWords = record => {
    const s = record?.source || {}, name = String(s.name || '').replace(/^U\.S\. /, '');
    return {plain:s.plain || name, reader:s.reader || name.split(',')[0] + ' survey'};
  };

  const about = (share, noun = false) => M().aboutShare(share, true, noun);


  const aboutAll = values => { const f = values.every(v => !/ in 100$/.test(M().shareWords(v))); return (v, noun = false) => M().aboutShare(v, f, noun); };




  const rangeWords = (value, lower, upper) => !finite(lower) || !finite(upper) || Math.max(value - lower, upper - value) <= 2 ? [] :
    ['Our best estimate is ' + (M().edgeShare(Math.round(value)) || Math.round(value) + ' in 100') + '.', 'The survey puts it ' + M().rangeShare(lower, upper) + '.'];

  const fitOne = acc => {
    const empty = {notIncluded:a => !a.notIncluded, why:a => !a.why, who:a => !a.who?.length, next:a => !a.next};
    let x = P().fitMove(acc);
    while (x !== acc && x.placement?.moved > (acc.placement?.moved || 0)) {
      const key = Object.keys(x.placement).find(k => k !== 'moved' && k !== 'pinned' && x.placement[k] !== acc.placement?.[k]);
      if (!key || !empty[key]?.(x)) break;
      const y = P().fitMove(x); if (y === x) break; acc = x; x = y;
    }
    return x;
  };


  function instead(p, page, reason, build) {
    const w = named(wider(p)), inner = w ? build(w, {...page, shownInstead:true}) : null;
    const shown = inner?.noFigure ? inner.instead : inner ? {place:w, account:inner} : null;
    return {noFigure:true, place:p, answer:reason, breakdownChart:null,
      instead:shown ? {place:shown.place, account:[...Array(reason.length + 1)].reduce(a => fitOne(a), shown.account), heading:'Here is ' + shortName(shown.place) + ' instead:'} : null,


      cards:shown ? shown.account.cards.map(x => ({...x, comparisonPlace:x.comparisonPlace || shown.place,
        label:(a => String(x.label).includes(a) ? x.label : x.label + ', ' + a)((x.comparisonPlace || shown.place).id === 'US' ? 'United States' : shortName(x.comparisonPlace || shown.place))})) : [],
      cardsCaption:shown ? shown.place.name + ' is shown instead.' + (shown.account.cardsCaption ? ' ' + shown.account.cardsCaption + '.' : '') : '',
      repeats:shown?.account?.repeats || []};
  }



  function examples(ids, value, heading) {
    const rows = ids.map(id => [id, value(id)]).filter(([, v]) => finite(v)).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
    if (rows.length < 3) return null;
    const pick = [rows[0], rows[Math.floor((rows.length - 1) / 2)], rows.at(-1)].map(([id]) => ({id, name:M().pinPhrase({id, kind:'county'}, 'name')}));
    return {heading, places:pick};
  }
  const countyIds = p => Object.keys(window.ATLAS_CONTEXT?.counties || {}).filter(id => id.length === 5 && !id.startsWith('72') && (p.kind !== 'state' || id.startsWith(p.id)));

  function careExamples(C, p, age, year) {
    const ids = countyIds(p), surveyed = ids.filter(id => C.read(id, year, age).grade === 'survey' && finite(C.read(id, year, age).value));


    return examples(surveyed.length >= 3 ? surveyed : ids, id => { const r = C.read(id, year, age); return finite(r.value) ? r.value : null; },
      'Open a county: the lowest, middle and highest ' + (surveyed.length >= 3 ? 'survey ' : '') + 'price for ' + age + ' care ' + (p.kind === 'state' ? 'in ' + M().pinPhrase(p, 'name') + ' ' : '') + 'in ' + year + '.');
  }
  window.ATLAS_PLACE_EXAMPLES = examples;

  function carePool(C, p, age, end) {
    const priced = countyIds(p).filter(id => finite(C.read(id, end, age).value)), survey = priced.filter(id => C.read(id, end, age).grade === 'survey');
    return survey.length >= 3 ? {ids:survey, kind:'survey price', priced} : {ids:priced, kind:'price', priced};
  }


  function examplesBoxes(C, p, age, end) {
    const m = M(), picks = careExamples(C, p, age, end);

    if (!picks) return p.kind === 'state' ? examplesBoxes(C, {id:'US', kind:'nation', name:'United States'}, age, end) : [];
    const money0 = n => '$' + Math.round(n).toLocaleString('en-US'), yearly = v => 52 * Math.round(v), src = String(m.recordFor('childcare-prices.weekly').source.name).replace(/^U\.S\. /, '').split(',')[0];
    const rank = ['Lowest', 'Middle', 'Highest'];

    const P0 = carePool(C, p, age, end), pool = P0.ids, surveyed = P0.kind === 'survey price';


    const kind = P0.kind, among = (p.kind === 'state' ? ' in ' + m.pinPhrase(p, 'name') : '');
    const sameAs = v => pool.filter(id => C.read(id, end, age).value === v).length - 1;
    const allYear = P0.priced.map(id => yearly(C.read(id, end, age).value)), lo = Math.min(...allYear), hi = Math.max(...allYear);
    const fig = {kind:'bars', format:'money', measure:'childcare-prices.yearly', title:'A year of ' + age + ' care at three counties, ' + end, subtitle:'52 weeks at the middle weekly price, in ' + end + ' dollars.',
      values:picks.places.map(x => [x.name, yearly(C.read(x.id, end, age).value)])};
    fig.labels = picks.places.map(x => x.name + ' ' + money0(yearly(C.read(x.id, end, age).value)));
    return picks.places.map((x, k) => { const r = C.read(x.id, end, age), short = x.name.split(', ')[0];
      return card(x.name, money0(yearly(r.value)), {scope:x.name, period:String(end), desk:'childcare-prices', measure:'childcare-prices.yearly', selection:{careYear:end, careAge:age},
        comparisonPlace:{id:x.id, kind:'county', name:x.name},

        lines:[rank[k] + ' ' + kind + ' · 52 weeks at ' + money0(r.value) + (r.grade === 'estimated' ? ', an estimate' : ''), src + ' · ' + end],
        view:{key:'county-' + x.id, heading:'What did a year of ' + age + ' care cost in ' + short + '?', people:capital(age) + ' care', period:String(end),
          answer:['In ' + x.name + ', a year of full-time ' + age + ' care at a center cost about ' + money0(yearly(r.value)) + ' in ' + end + '.', 'That is 52 weeks at ' + money0(r.value) + '.',
            ...(r.grade === 'estimated' ? ['The Labor Department estimated this price.'] : []),
            'It is the ' + rank[k].toLowerCase() + ' of ' + pool.length.toLocaleString('en-US') + ' counties’ ' + kind + 's' + among + '.',
            ...(sameAs(r.value) > 0 ? [sameAs(r.value).toLocaleString('en-US') + ' other ' + (sameAs(r.value) === 1 ? 'county has' : 'counties have') + ' the same price.'] : [])],
          notes:surveyed && allYear.length > pool.length ? ['Other counties have estimated prices. A year of care runs from ' + money0(lo) + ' to ' + money0(hi) + ' across all ' + allYear.length.toLocaleString('en-US') + ' counties with a price' + among + '.'] : [],
          figure:{...fig, chosen:[x.name]},

          map:{layer:'childcare-prices', fields:s => ({counties:true, title:'A year of ' + age + ' care at a center, ' + end, selection:{...s, careAge:age, careYear:end},
            reading:x.name + ' · ' + money0(yearly(r.value)),
            value:id => { const v = C.read(id, end, age).value; return finite(v) ? yearly(v) : null; }, qualifier:id => C.read(id, end, age).filled,
            format:v => money0(v), legendFormat:v => '$' + Number(v.toPrecision(2)).toLocaleString('en-US'),
            footer:() => 'Counties shaded by the price of a year of full-time ' + age + ' care at a center, 52 weeks. ' + src + ', ' + end + '.'})},
          desk:{desk:'childcare-prices', measure:'childcare-prices.yearly', selection:{careYear:end, careAge:age}}}}); });
  }





  const ageWords = label => String(label).replace('–', ' to ').replace(/\+$/, ' and older');
  function ownershipAgeAccount(p, page) {
    const m = M(), Pn = P(), A = window.ATLAS_OWNERSHIP_AGE, H = window.ATLAS_HOUSING;
    if (!A || !H) return null;
    const measure = 'ownership-age.rate', record = m.recordFor(measure), src = sourceWords(record);
    const age = H.ageKey(page), c = m.chosen({...page, view:'story', story:'ownership-age'});
    const w = A.periods.includes(c.shown) ? A.periods.indexOf(c.shown) : A.periods.length - 1, period = m.spanWords(A.periods[w]);
    const who = i => i === 0 ? 'households' : 'households headed by someone aged ' + ageWords(A.ages[i]);
    const group = i => i === 0 ? 'all ages' : 'aged ' + ageWords(A.ages[i]);
    const at = i => H.ownershipAt(p.id, {ownershipAge:String(i)});
    const own = at(age), now = own.rates[w];
    const base = {measure, people:capital(who(age)), period, place:p,
      placement:{notIncluded:'under-answer', why:'answer', moved:0, pinned:['notIncluded']},
      source:'Source: ' + src.plain + ', ' + period + '.',
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the share of ' + who(age) + ' that owned their home. ' + src.reader + ', ' + period + '.',
      next:{story:'living-with-parents', label:'How many young adults live in a home headed by a parent ' + m.pinPhrase(p, 'title') + '?'}};
    if (!now?.reliable) {

      const cell = A.places[p.id]?.[w]?.[age], none = !now && cell && cell[0] === 0 && cell[2] === 0;


      const reason = [none ? 'There were too few households in the survey in ' + m.pinPhrase(p, 'for') + ', to give a figure for ' + (age === 0 ? 'all ages' : 'this age group') + '.' :

        (!now ? 'The source does not publish a figure for ' + (age === 0 ? 'households' : 'this age group') + ' in ' : 'The survey’s margin is too wide to give a reliable figure for ' + (age === 0 ? 'households' : 'this age group') + ' in ') +
        m.pinPhrase(p, 'for') + (!now ? ' in ' + period : '') + '.'];
      return {...base, ...instead(p, page, reason, ownershipAgeAccount)};
    }

    const j = age === 0 ? 2 : age + 1 < A.ages.length ? age + 1 : age - 1, other = at(j).rates[w];
    const answer = [placed(p, about(now.value, true) + ' ' + who(age) + ' owned their home in ' + period + '.'),
      ...(other?.reliable ? [(age === 0 ? 'For ' + who(j) + ', it was ' : 'For ages ' + ageWords(A.ages[j]) + ', it was ') + about(other.value) + '.'] : []),
      ...rangeWords(now.value, now.lower, now.upper)];



    const groups = A.ages.map((g, i) => ({i, label:ageWords(g), r:at(i).rates[w]})).slice(1);
    const over = k => groups.slice(k).every(x => x.r?.reliable && x.r.lower > 50);
    const from = groups.findIndex((x, k) => over(k));
    const figure = {kind:'bars', format:'pct1', outOf100:true, measure, selection:{ownershipAge:String(age)},
      title:from >= 0 ? 'More than half own their home once the head is ' + groups[from].label.split(' ')[0] + ' or older' : 'Owning a home, by the age of the head of the household',
      subtitle:'Out of 100 households, by the age of the person whose name the home is in.',
      values:groups.map(x => [x.label, x.r?.reliable ? x.r.value : null]), margins:groups.map(x => x.r?.reliable ? x.r.moe : null),
      gapText:'No reliable figure', ...(age > 0 ? {chosen:[ageWords(A.ages[age])]} : {})};
    figure.labels = groups.map(x => x.label + ' ' + (x.r?.reliable ? m.shareText(x.r.value) : figure.gapText));





    const p0 = m.spanWords(A.periods[0]), p1 = m.spanWords(A.periods[1]);
    const span = p0.split(' to ')[0] + ' to ' + p1.split(' to ').at(-1);
    const pair = i => { const [x, y] = at(i).rates; return {i, x:x?.reliable ? x : null, y:y?.reliable ? y : null}; };
    const shownAges = [age, ...(other?.reliable ? [j] : [])].map(pair).filter(g => g.y);

    const ofCounts = (a, b) => (a >= 1e6 && b >= 1e6 ? [a, b].map(n => m.countWords(n)) : [a, b].map(n => Math.round(n).toLocaleString('en-US'))).join(' of ');
    const slugAge = i => i === 0 ? 'all-ages' : 'aged-' + ageWords(A.ages[i]).replace(/ /g, '-').replace(/-and-older$/, '-and-older');
    const levelsOf = g => {
      if (!g.x) return {one:true, from:null, to:{text:m.shareText(g.y.value), when:p1}, size:'The survey has no reliable figure for ' + p0 + '.', close:true, noEarlier:true};
      const lv = Pn.changeLevels({value:g.x.value, moe:g.x.moe, period:p0}, {value:g.y.value, moe:g.y.moe, period:p1});
      return lv.close ? {...lv, one:true} : lv;
    };
    const ageView = g => {
      const lv = levelsOf(g), people = who(g.i), say = aboutAll([g.y.value, ...(g.x ? [g.x.value] : [])]);

      const rows = groups.map(x => ({label:x.label, items:at(x.i).rates.map((r, k) => r?.reliable ? {period:m.spanWords(A.periods[k]), value:r.value, text:m.shareText(r.value)} : null).filter(Boolean)})).filter(r => r.items.length);
      const figure = Pn.pairsFigure({measure, title:'Every age group in both surveys', subtitle:'Out of 100 households, by the age of the person whose name the home is in.', rows});
      const size = lv.noEarlier ? lv.size : lv.close ? 'Little or no change. The difference is within the survey’s margin.' : 'That is ' + lv.size + '.';
      return {key:slugAge(g.i), heading:'How has owning a home changed for ' + people + ' ' + m.pinPhrase(p, 'title') + '?', people:capital(people), period:p0 + ' and ' + p1,
        answer:[placed(p, say(g.y.value, true) + ' ' + people + ' owned their home in ' + p1 + '.'), ...(g.x ? ['In ' + p0 + ', it was ' + say(g.x.value) + '.'] : []), size],
        figure, notes:['That is ' + ofCounts(g.y.o, g.y.o + g.y.r) + ' households in ' + p1 + '.'],
        map:{layer:'ownership-age', fields:s => { const sel = {...s, ownershipAge:String(g.i)}, wv = A.periods.indexOf(m.chosen({...sel, view:'story', story:'ownership-age'}).shown);
          const value = id => { const r = H.ownershipAt(id, sel).rates[wv >= 0 ? wv : A.periods.length - 1]; return r?.reliable ? r.value : null; };
          return {title:'Owned their home, ' + group(g.i), value, selection:sel, band:people, rangeFollows:'age',
            footer:(s.place && s.place !== 'US' ? 'Counties' : 'States') + ' shaded by the share of ' + people + ' that owned their home. ' + src.reader + ', ' + period + '.'}; }},
        desk:{desk:'ownership-age', measure:'ownership-age.change', selection:{ownershipAge:String(g.i)}}};
    };
    const cards = shownAges.map(g => { const lv = levelsOf(g);
      return card(g.i === 0 ? 'All ages' : capital(group(g.i)), lv.one ? m.shareText(g.y.value) + ' in ' + p1 : m.shareText(g.x.value) + ' in ' + p0 + ', ' + m.shareText(g.y.value) + ' in ' + p1,
        {kind:'then-now', valueLines:lv.one ? [m.shareText(g.y.value) + ' in ' + p1] : [m.shareText(g.x.value) + ' in ' + p0, m.shareText(g.y.value) + ' in ' + p1], levels:lv, scope:shortName(p), period:p0 + ' and ' + p1,
          desk:'ownership-age', measure:'ownership-age.change', selection:{ownershipAge:String(g.i)}, close:lv.close,
          lines:[ofCounts(g.y.o, g.y.o + g.y.r) + ' households owned, ' + p1, src.reader + ' · ' + span], view:ageView(g)}); });




    const moves = acc => [fitOne, fitOne, ...(answer.length > 2 ? [fitOne] : []), ...(c.compare ? [fitOne] : [])].reduce((x, f) => f(x), acc);
    return moves({...base, answer, margin:null, figure, who:[],

      why:'In ' + (window.ATLAS_TENURE_CASH?.years?.at(-1) ?? '') + ', families in their thirties who owned a home had far more wealth than those who did not.',



      notIncluded:page.shownInstead ? '' : 'The head is the person the home is owned or rented by, as listed first on the survey. A young adult in a parent’s home counts under the parent’s age.',
      cards, cardsCaption:cards.length ? 'Households owning their home, by age of the head' : '',


      repeats:[now.value, ...(other?.reliable ? [other.value] : [])]});
  }






  function livingAccount(p, page) {
    const m = M(), Pn = P(), L = window.ATLAS_LIVING_ARRANGEMENTS, H = window.ATLAS_HOUSING;
    if (!L || !H) return null;
    const measure = 'living-with-parents.share', record = m.recordFor(measure), src = sourceWords(record);
    const c = m.chosen({...page, view:'story', story:'living-with-parents'});
    const w = L.periods.includes(c.shown) ? L.periods.indexOf(c.shown) : L.periods.length - 1, period = m.spanWords(L.periods[w]);

    const people = m.spanWords(String(m.peoplePhrase(measure, {}))).replace(/(\d+)–(\d+)/, '$1 to $2');
    const ages = (/aged [\d]+ to [\d]+/.exec(people) || [''])[0];
    const at = (id, i = w) => { const x = L.places[id]?.periods?.[i]; return H.usableLiving(x) ? {value:H.livingShare(x), moe:x.moe, num:x.num, den:x.den} : null; };
    const now = at(p.id);
    const base = {measure, people, period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + src.plain + ', ' + period + '.',
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the share of people ' + ages + ' living in a home headed by a parent. ' + src.reader + ', ' + period + '.',
      next:{story:'ownership-age', label:'How common is owning a home at my age ' + m.pinPhrase(p, 'title') + '?'}};
    if (!now) {

      const x = L.places[p.id]?.periods?.[w];
      const reason = [(x && finite(x.pct) && finite(x.moe) ? 'The survey’s margin is too wide to give a reliable figure for people ' : 'The source does not publish a figure for people ') + ages + ' in ' + m.pinPhrase(p, 'for') + '.'];
      return {...base, ...instead(p, page, reason, livingAccount)};
    }
    const answer = [placed(p, about(now.value, true) + ' people ' + ages + ' lived in a home headed by a parent in ' + period + '.'),
      'That means the home was owned or rented in a parent’s name.'];
    const margin = {value:now.value, moe:now.moe};

    const states = Object.keys(L.places).filter(id => /^\d{2}$/.test(id) && !['11', '72'].includes(id)).map(id => ({id, r:at(id)})).filter(x => x.r);
    const low = states.reduce((a, b) => b.r.value < a.r.value ? b : a), high = states.reduce((a, b) => b.r.value > a.r.value ? b : a);
    const chain = [p.id, ...(p.kind === 'county' ? [p.id.slice(0, 2)] : []), ...(p.id !== 'US' ? ['US'] : [])];
    const ids = [...new Set([high.id, ...chain, low.id])];
    const name = id => id === 'US' ? 'United States' : id === p.id ? shortName(p) : m.pinPhrase({id, kind:id.length === 2 ? 'state' : 'county'}, 'name');
    const rows = ids.map(id => ({id, label:name(id) + (id === high.id ? ', highest state' : id === low.id ? ', lowest state' : ''), r:at(id)})).filter(x => x.r).sort((a, b) => b.r.value - a.r.value);


    const differs = (a, b) => Pn.beyondMargin(b, a) ? (a.value > b.value ? 'higher' : 'lower') : 'same';
    const wides = chain.slice(1).map(id => [id, at(id)]).filter(([, r]) => r);
    const ways = [...new Set(wides.map(([, r]) => differs(now, r)))];
    const title = p.id === 'US' ? 'It ranges from about ' + m.shareWords(low.r.value) + ' to about ' + m.shareWords(high.r.value) + ' across the states' :
      ways.length === 1 && ways[0] !== 'same' ? (ways[0] === 'higher' ? 'More common than in ' : 'Less common than in ') + wides.map(([id]) => id === 'US' ? 'the United States' : name(id)).join(' or ') :
      'Where ' + shortName(p) + ' stands';
    const figure = {kind:'bars', format:'pct1', outOf100:true, measure, title,
      subtitle:'People ' + ages + ' in a home headed by a parent, out of 100. The 50 states do not include Washington, D.C.',
      values:rows.map(x => [x.label, x.r.value]), margins:rows.map(x => x.r.moe), chosen:[rows.find(x => x.id === p.id).label]};
    figure.labels = rows.map(x => x.label + ' ' + m.shareText(x.r.value));





    const p0 = m.spanWords(L.periods[0]), p1 = m.spanWords(L.periods[1]);
    const span = p0.split(' to ')[0] + ' to ' + p1.split(' to ').at(-1);
    const areaIds = [p.id, ...(p.kind === 'county' ? [p.id.slice(0, 2)] : p.kind === 'state' ? ['US'] : [])];
    const pairs = areaIds.map(id => ({id, x:at(id, 0), y:at(id, 1), d:L.places[id]?.change})).filter(g => g.y && (g.id === p.id || g.x));

    const ofCounts = (a, b) => (a >= 1e6 && b >= 1e6 ? [a, b].map(n => m.countWords(n)) : [a, b].map(n => Math.round(n).toLocaleString('en-US'))).join(' of ');
    const levelsOf = g => {
      if (!g.x || !finite(g.d?.moe)) return {one:true, from:null, to:{text:m.shareText(g.y.value), when:p1}, size:'The survey has no comparison with ' + p0 + ' here.', close:true, noEarlier:true};
      const lv = Pn.changeLevels({value:g.x.value, period:p0}, {value:g.y.value, period:p1}, 'percent', {diffMoe:g.d.moe});
      return lv.close ? {...lv, one:true} : lv;
    };
    const areaOf = id => id === p.id ? p : {id, kind:id === 'US' ? 'nation' : 'state', name:name(id)};
    const areaView = g => {
      const lv = levelsOf(g), where = areaOf(g.id), say = aboutAll([g.y.value, ...(g.x ? [g.x.value] : [])]);
      const rowsOf = [...new Set([g.id, ...chain])].map(id => ({label:name(id), items:[0, 1].map(k => at(id, k) ? {period:m.spanWords(L.periods[k]), value:at(id, k).value, text:m.shareText(at(id, k).value)} : null).filter(Boolean)})).filter(r => r.items.length);
      const size = lv.noEarlier ? lv.size : lv.close ? 'Little or no change. The difference is within the survey’s margin.' : 'That is ' + lv.size + '.';

      const own = g.id === p.id;
      return {key:own ? (g.id === 'US' ? 'united-states' : 'area-' + g.id) : 'wider-' + (g.id === 'US' ? 'us' : g.id), heading:'How has the share of young adults in a parent’s home changed ' + m.pinPhrase(where, 'title') + '?',
        people:people, period:p0 + ' and ' + p1,
        answer:[placed(where, say(g.y.value, true) + ' people ' + ages + ' lived in a home headed by a parent in ' + p1 + '.'), ...(g.x ? ['In ' + p0 + ', it was ' + say(g.x.value) + '.'] : []), size],
        notes:['That is ' + ofCounts(g.y.num, g.y.den) + ' people ' + ages + ' living in households in ' + p1 + '.'],
        figure:Pn.pairsFigure({measure, title:'This place and its wider areas in both surveys', subtitle:'People ' + ages + ' in a home headed by a parent, out of 100.', rows:rowsOf}),


        ...(own ? {map:{layer:'living-with-parents', fields:() => ({title:'Change in young adults in a parent’s home',
          value:id => { const x = at(id, 0), y = at(id, 1); return x && y ? Math.round(10 * (Number(y.value.toFixed(1)) - Number(x.value.toFixed(1)))) / 10 : null; },
          format:v => v === 0 ? 'No change in every 100' : Math.abs(v).toFixed(1) + (v > 0 ? ' more' : ' fewer') + ' in every 100',
          legendFormat:v => (v > 0 ? '+' : '') + Number(v.toFixed(1)),
          footer:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the change in the share of people ' + ages + ' living in a home headed by a parent, between ' + p0 + ' and ' + p1 + '. ' + src.reader + '.'})}} :


          {map:{layer:'living-with-parents', fields:() => ({reading:(g.id === 'US' ? 'United States' : name(g.id)) + ' · ' + m.shareText(g.y.value)})},
            mapNote:'The map’s heading gives the figure for ' + (g.id === 'US' ? 'the United States' : name(g.id)) + '. Its colors still show the share by place.'}),
        desk:{desk:'living-with-parents', measure:'living-with-parents.change', selection:{}}};
    };
    const cards = pairs.map(g => { const lv = levelsOf(g);
      return card(name(g.id), lv.one ? m.shareText(g.y.value) + ' in ' + p1 : m.shareText(g.x.value) + ' in ' + p0 + ', ' + m.shareText(g.y.value) + ' in ' + p1,
        {kind:'then-now', valueLines:lv.one ? [m.shareText(g.y.value) + ' in ' + p1] : [m.shareText(g.x.value) + ' in ' + p0, m.shareText(g.y.value) + ' in ' + p1], levels:lv, scope:name(g.id), period:p0 + ' and ' + p1,
          desk:'living-with-parents', measure:'living-with-parents.change', close:lv.close, ...(g.id !== p.id ? {comparisonPlace:areaOf(g.id)} : {}),

          lines:[ofCounts(g.y.num, g.y.den) + ' people ' + ages + ' in households, ' + p1, src.reader + ' · ' + span], view:areaView(g)}); });


    const moves = acc => [...(rows.length > 3 ? [fitOne] : []), ...(Pn.marginWords(margin) ? [fitOne] : []), ...(c.compare ? [fitOne] : [])].reduce((x, f) => f(x), acc);
    return moves({...base, answer, margin, figure, who:[],
      why:'They do not count as households of their own in rent and ownership figures.',
      notIncluded:'Not counted: people in dorms, barracks and similar places, and young adults whose name the home is in.',
      cards, cardsCaption:cards.length ? 'People ' + ages + ' in a home headed by a parent' : '',


      repeats:[now.value, ...pairs.map(g => g.y.value)]});
  }





  function buyingAccount(p, page) {
    const m = M(), Pn = P(), H = window.ATLAS_ANNUAL_HOME_PRICES;
    if (!H) return null;
    const measure = 'home-values.change', record = m.recordFor(measure), src = sourceWords(record), years = H.years;
    const c = m.chosen({...page, view:'story', story:'buying'}), a0 = Number(c.from), b0 = Number(c.to);
    const [start, end] = years.includes(a0) && years.includes(b0) && a0 < b0 ? [a0, b0] : [years[0], years.at(-1)];
    const period = start + ' to ' + end;
    const series = id => { const v = H.places[id]; return v ? years.map((y, i) => [y, v[i]]).filter(([y]) => y >= start && y <= end) : null; };
    const usable = id => { const r = series(id); return r && finite(r[0][1]) && finite(r.at(-1)[1]) && r[0][1] > 0 ? r : null; };
    const rise = r => 100 * (r.at(-1)[1] / r[0][1] - 1), pct = v => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
    const homes = m.peoplePhrase(measure, {}, 'reader');
    const base = {measure, people:homes, period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + src.plain + ', ' + period + '.',
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the change in single-family home values. ' + src.reader + ', ' + period + '.',
      next:{story:'home-entry', label:m.worded(window.ATLAS_STORIES.stories['home-entry'][1], p)}};
    const own = usable(p.id);
    if (!own) {
      const reason = ['The source does not publish home values for ' + m.pinPhrase(p, 'for') + '.'];

      const shown = {...base, ...instead(p, page, reason, buyingAccount)};
      delete shown.breakdownChart;
      return shown;
    }
    const r = rise(own), per100 = 100 * own.at(-1)[1] / own[0][1];
    const answer = [placed(p, 'single-family home values ' + (r >= 0 ? 'rose ' : 'fell ') + Math.abs(r).toFixed(1) + '% from ' + start + ' to ' + end + '.'),
      'Each $100 of home value in ' + start + ' was worth about $' + Math.round(per100) + ' in ' + end + '.',

      'These values are not adjusted for inflation.'];

    const line = (id, label) => ({label, series:usable(id).map(([y, v]) => [String(y), 100 * v / usable(id)[0][1]])});
    const lines = [line(p.id, p.id === 'US' ? 'United States' : shortName(p)), ...(p.id !== 'US' && usable('US') ? [line('US', 'United States')] : [])];

    const half = r > 0 ? own.find(([, v]) => v / own[0][1] - 1 > 0.5 * (r / 100)) : null;
    const title = half && half[0] < end ? 'More than half of the rise came by ' + half[0] : 'Home values from ' + start + ' to ' + end;
    const figure = {kind:'line', answerLine:true, money:true, measure, title,
      subtitle:'Each line starts at $100 in ' + start + '. Not adjusted for inflation.', lines, values:lines.map(l => [l.label, l.series.at(-1)[1]])};
    figure.labels = lines.map(l => l.label + ' · $' + Math.round(l.series.at(-1)[1]));

    const st = p.kind === 'county' ? usable(p.id.slice(0, 2)) : null;
    const who = st ? ['Across ' + m.pinPhrase({id:p.id.slice(0, 2), kind:'state'}, 'name') + ', they ' + (rise(st) >= 0 ? 'rose ' : 'fell ') + Math.abs(rise(st)).toFixed(1) + '%.'] : [];

    const steps = own.slice(1).map(([y, v], i) => ({from:own[i][0], to:y, change:100 * (v / own[i][1] - 1)}));
    const top = steps.reduce((x, y) => y.change > x.change ? y : x), last = steps.at(-1);




    const changeOf = (id, a, b) => { const v = H.places[id], i = years.indexOf(a), k = years.indexOf(b); return v && finite(v[i]) && finite(v[k]) && v[i] > 0 ? 100 * (v[k] / v[i] - 1) : null; };
    const stepView = st => {
      const say = Math.round(100 + st.change);

      const fig = {kind:'bars', format:'pct0', measure, title:'Each year’s change from ' + start + ' to ' + end,
        subtitle:'Change in single-family home values from one year to the next. Not adjusted for inflation.',
        values:steps.map(x => [x.from + ' to ' + x.to, x.change]), chosen:[st.from + ' to ' + st.to]};
      fig.labels = steps.map(x => x.from + ' to ' + x.to + ' ' + whole(x.change));
      return {key:'from-' + st.from + '-to-' + st.to, heading:'How much did home values change from ' + st.from + ' to ' + st.to + ' ' + m.pinPhrase(p, 'title') + '?',
        people:homes, period:st.from + ' to ' + st.to,
        answer:[placed(p, 'a single-family home worth $100 in ' + st.from + ' was worth about $' + say + ' in ' + st.to + '.'),
          'Values ' + (st.change >= 0 ? 'rose ' : 'fell ') + whole(Math.abs(st.change)) + ' that year.', 'These values are not adjusted for inflation.'],
        figure:fig,
        map:{layer:'home-values', fields:() => ({title:'Change in single-family home values, ' + st.from + ' to ' + st.to, value:id => changeOf(id, st.from, st.to), format:signedWhole,
          footer:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the change in single-family home values from ' + st.from + ' to ' + st.to + '. ' + src.reader + '.'})},
        desk:{desk:'home-values', measure:'home-values.change', selection:{periodFrom:st.from, periodTo:st.to}}};
    };
    const box = (label, st) => { const lv = Pn.changeLevels({value:100, period:String(st.from)}, {value:100 + st.change, period:String(st.to)}, 'money');
      return card(label, lv.from.text + ' in ' + st.from + ', ' + lv.to.text + ' in ' + st.to, {kind:'then-now', valueLines:[lv.from.text + ' in ' + st.from, lv.to.text + ' in ' + st.to], levels:lv,
        scope:shortName(p), period:st.from + ' to ' + st.to, desk:'home-values', measure:'home-values.change', selection:{periodFrom:st.from, periodTo:st.to},
        lines:['Single-family home values, not adjusted for inflation', src.reader + ' · ' + st.from + ' to ' + st.to], view:stepView(st)}); };
    const cards = [box('Biggest rise in one year', top), ...(last.to !== top.to ? [box('The last year', last)] : [])];

    return fitOne({...base, answer, margin:null, figure, who,
      why:'A home that costs more needs a bigger down payment.',
      notIncluded:'Counted: single-family homes with loans that Fannie Mae or Freddie Mac, two big mortgage companies, bought or backed.',
      cards, cardsCaption:'What $100 of home value at the start of a year was worth at its end', repeats:[r, per100]});
  }






  const money0 = n => '$' + Math.round(n).toLocaleString('en-US');
  function historyAccount(p, page) {
    const m = M(), Pn = P(), Hs = window.ATLAS_HOUSING_COST_HISTORY;
    if (!Hs || page.housingMeasure === 'ownership') return null;
    const annual = page.housingWindow === 'annual', years = Hs.years[annual ? 'annual' : 'pooled'];
    const to = years.includes(+page.housingTo) ? +page.housingTo : years.at(-1), from = years.includes(+page.housingFrom) ? Math.min(+page.housingFrom, to) : years[0];
    const measure = 'housing-cost-history.pace', rentRec = m.recordFor('housing-cost-history.rent'), src = sourceWords(rentRec);
    const row = (id, k) => Hs.observations(id, k, annual ? 'annual' : 'pooled').filter(r => r.year === from || r.year === to);
    const name = r => m.spanWords(r.period);
    const span = m.spanWords(annual ? from + ' to ' + to : Hs.periodName(from).split('–')[0] + '–' + Hs.periodName(to).split('–')[1]);
    const when = annual ? 'from ' + from + ' to ' + to : 'from the ' + m.spanWords(Hs.periodName(from)) + ' survey to the ' + m.spanWords(Hs.periodName(to)) + ' survey';

    const base = {measure, people:'Renters', period:span, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},

      heading:'How much has the typical rent changed' + (p.id === 'US' ? '' : ' ' + m.pinPhrase(p, 'title')) + '?',
      source:'Source: ' + src.plain + ', ' + span + '.', mapMeasure:'housing-cost-history.rent',

      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the typical rent and utilities, ' + m.spanWords(m.periodPhrase('housing-cost-history.rent', page)) + '. ' + src.reader + '.',


      next:{story:'housing', label:m.worded(window.ATLAS_STORIES.stories.housing[1], p)}};


    if (from === to) {

      const r1 = row(p.id, 'rent')[0], dollarsYear = annual ? to : (String(m.spanWords(Hs.periodName(to))).match(/\d{4}(?!.*\d{4})/) || [''])[0];
      return {...base, noFigure:true, instead:null, breakdownChart:null, repeats:[], noDollars:true,
        cards:r1?.usable ? [card('Typical rent and utilities', money0(r1.value), {scope:shortName(p), period:name(r1), desk:'housing-cost-history', measure:'housing-cost-history.rent',
          lines:['A month, in ' + dollarsYear + ' dollars', src.reader + ' · ' + name(r1)]})] : [],
        answer:[...(r1 && finite(r1.value) ? [] : ['The survey has no ' + name({period:annual ? String(to) : Hs.periodName(to)}) + ' figure here.']), 'Choose two different surveys to see how the typical rent changed.']};
    }

    const [ra, rb] = row(p.id, 'rent');
    const bad = [ra, rb].find(r => !r?.usable);
    if (bad || !ra) {

      const what = 'typical rent';
      const r0 = bad || ra, where = m.pinPhrase(p, 'for') + ', in ' + name(r0) + '.';
      const reason = [r0?.value === null || r0?.value === undefined ? 'The survey has no ' + what + ' figure for ' + where : 'The survey’s margin is too wide to give a reliable figure for the ' + what + ' in ' + where];

      const shown = {...base, ...instead(p, page, reason, historyAccount)};
      delete shown.breakdownChart;
      return shown;
    }

    const change = (a, b) => ({value:100 * (b.value / a.value - 1), moe:100 * (b.value / a.value) * Math.hypot(b.moe / b.value, a.moe / a.value)});
    const rent = change(ra, rb);




    const pct0 = c => Math.abs(Math.round(c.value)) + '%', moved = c => (c.value >= 0 ? 'rose ' : 'fell ') + pct0(c);
    const range = (what, c) => c.moe > 2 ? ['The survey puts the change in ' + what + ' between about ' + Math.round(c.value - c.moe) + '% and ' + Math.round(c.value + c.moe) + '%.'] : [];


    const conv = window.ATLAS_LOCAL_CONTEXT?.earningsConversion || {}, lastYear = k => annual ? k : Number((String(m.spanWords(Hs.periodName(k))).match(/\d{4}(?!.*\d{4})/) || [])[0]);
    const f0 = conv[lastYear(from)], f1 = conv[lastYear(to)], prices = finite(f0) && finite(f1) && f1 > 0 ? 100 * (f0 / f1 - 1) : null;

    const span2 = annual ? 'between ' + from + ' and ' + to : 'between ' + m.spanWords(Hs.periodName(from)) + ' and ' + m.spanWords(Hs.periodName(to));


    const close = c => !(Math.abs(c.value) > c.moe);
    const inDollars = annual ? 'In ' + from + ' dollars, then ' + to + ' dollars' : 'In ' + lastYear(from) + ' dollars, then ' + lastYear(to) + ' dollars';
    const answer = [placed(p, 'the typical rent ' + (close(rent) ? 'changed little ' + span2 + '. The difference is within the survey’s margin.' : moved(rent) + ' ' + span2 + '.')),


      ...(finite(prices) ? ['Prices in general rose about ' + Math.round(prices) + '%, by the Labor Department’s measure of consumer prices.'] : []),
      ...(close(rent) ? [] : range('rent', rent))];
    const beyond = finite(prices) ? (rent.value - rent.moe > prices ? 'more' : rent.value + rent.moe < prices ? 'less' : 'same') : null;
    const figure = {kind:'bars', format:'pct0', measure, values:[['Typical rent', rent.value], ...(finite(prices) ? [['Prices in general', prices]] : [])],



      margins:[close(rent) ? rent.moe : null, ...(finite(prices) ? [null] : [])],

      title:close(rent) ? (beyond === 'less' ? 'The typical rent changed little, while prices in general rose more' : 'The typical rent changed little') :
        beyond === 'more' ? 'Rent rose more than prices in general' : beyond === 'less' ? 'Rent rose less than prices in general' : beyond === 'same' ? 'Rent rose about as much as prices in general' : 'The change in the typical rent',
      subtitle:'The typical rent is the middle one. Half are higher and half lower. ' + inDollars + '.'};

    figure.labels = figure.values.map(([l, v]) => l + ' ' + whole(v));
    const who = ['Rent counts renters who pay rent in money.'];
    const why = '';



    const own = inDollars.toLowerCase();
    const levels = (a, b, unit) => [money0(a.value) + ' in ' + name(a), money0(b.value) + ' in ' + name(b)];








    const rentLv = (() => { const lv = Pn.changeLevels({value:ra.value, period:name(ra)}, {value:rb.value, period:name(rb)}, 'money', {diffMoe:rent.moe * ra.value / 100}); return lv.close ? {...lv, one:true} : lv; })();
    const withPrices = finite(prices) ? ra.value * (1 + prices / 100) : null;

    const priceLv = finite(prices) ? Pn.changeLevels({value:ra.value, period:String(lastYear(from))}, {value:withPrices, period:String(lastYear(to))}, 'money') : null;
    const pricesWords = 'by the Labor Department’s measure of consumer prices';


    const changeAt = id => { const [x, y] = row(id, 'rent'); return x?.usable && y?.usable ? change(x, y) : null; };
    const areas = [p.id, ...(p.kind === 'county' ? [p.id.slice(0, 2)] : []), ...(p.id !== 'US' ? ['US'] : [])].map(id => ({id, c:changeAt(id)})).filter(x => x.c);
    const areaName = id => id === 'US' ? 'United States' : id === p.id ? shortName(p) : m.pinPhrase({id, kind:id.length === 2 ? 'state' : 'county'}, 'name');
    const areaFigure = {kind:'bars', format:'pct0', measure, title:'The typical rent’s change, here and in wider areas', subtitle:'Change ' + span2 + '. ' + inDollars + '.',
      values:areas.map(x => [areaName(x.id), x.c.value]), margins:areas.map(x => close(x.c) ? x.c.moe : null), chosen:[areaName(p.id)]};
    areaFigure.labels = areas.map(x => areaName(x.id) + ' ' + whole(x.c.value));
    const rentView = {key:'typical-rent', heading:'How much did the typical rent change ' + m.pinPhrase(p, 'title') + ' ' + span2 + '?', people:'Renters', period:span,
      answer:[placed(p, 'the typical rent and utilities went from ' + money0(ra.value) + ' a month in ' + name(ra) + ' to ' + money0(rb.value) + ' in ' + name(rb) + '.'),
        close(rent) ? 'Little or no change. The difference is within the survey’s margin.' : 'That is ' + rentLv.size.toLowerCase() + '.', ...(close(rent) ? [] : range('rent', rent))],
      figure:areaFigure, notes:['Each rent is ' + own + '. So the change between them is not adjusted for inflation.'],
      map:{layer:'housing-cost-history', fields:() => ({title:'Change in the typical rent and utilities', value:id => changeAt(id)?.value ?? null,
        format:signedWhole, legendFormat:v => String(Number(v.toPrecision(2))) + '%',
        footer:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the change in the typical rent and utilities ' + span2 + '. ' + src.reader + '.'})},
      desk:{desk:'housing-cost-history', measure:'housing-cost-history.rent', selection:{}}};
    const priceView = finite(prices) ? {key:'rent-with-prices', heading:'What would the rent be if it had risen like prices in general?', people:'Renters', period:span,
      answer:['Prices in general rose about ' + Math.round(prices) + '% from ' + lastYear(from) + ' to ' + lastYear(to) + ', ' + pricesWords + '.',

        placed(p, 'a rent of ' + money0(ra.value) + ' in ' + lastYear(from) + ' dollars that rose the same would be about ' + priceLv.to.text + ' a month in ' + lastYear(to) + ' dollars.'),
        'The typical rent in ' + name(rb) + ' was ' + money0(rb.value) + '.'],
      figure, mapNote:'The map still shows the typical rent by place. Prices in general are measured for the whole country.',
      desk:{desk:'housing-cost-history', measure:'housing-cost-history.rent', selection:{}}} : null;
    const cards = [card('Typical rent and utilities', rentLv.one ? money0(rb.value) + ' in ' + name(rb) : levels(ra, rb).join(', '), {kind:'then-now', valueLines:rentLv.one ? [money0(rb.value) + ' in ' + name(rb)] : levels(ra, rb), levels:rentLv,
        scope:shortName(p), period:span, desk:'housing-cost-history', measure:'housing-cost-history.rent',



        lines:[rentLv.one ? 'A month, in ' + lastYear(to) + ' dollars. It was ' + money0(ra.value) + ' in ' + lastYear(from) + ' dollars.' : 'A month, ' + own, src.reader + ' · ' + span], view:rentView}),
      ...(priceLv ? [card('If rent had risen like prices', priceLv.from.text + ' in ' + lastYear(from) + ', ' + priceLv.to.text + ' in ' + lastYear(to), {kind:'then-now',
        valueLines:[priceLv.from.text + ' in ' + lastYear(from), priceLv.to.text + ' in ' + lastYear(to)], levels:priceLv, scope:shortName(p), period:lastYear(from) + ' to ' + lastYear(to), desk:'housing-cost-history', measure:'housing-cost-history.rent',

        lines:['What ' + money0(ra.value) + ' in ' + lastYear(from) + ' dollars is in ' + lastYear(to) + ' dollars', 'Labor Department consumer prices · ' + lastYear(from) + ' to ' + lastYear(to)], view:priceView})] : [])];


    const moves = acc => [fitOne].reduce((x, f) => f(x), acc);
    return moves({...base, answer, margin:null, figure, who, why, notIncluded:'', cards, noDollars:true,




      next:{story:'housing', label:m.worded(window.ATLAS_STORIES.stories.housing[1], p)},

      mapLine:layer => layer?.measure === 'housing-cost-history.rent' ? 'The map shows the typical rent in ' + m.spanWords(m.periodPhrase('housing-cost-history.rent', page)) + '.' : '',

      repeats:[rb.value]});
  }






  function childcareAccount(p, page) {
    const m = M(), C = window.ATLAS_CHILDCARE;
    if (!C) return null;
    const measure = 'childcare-prices.weekly', record = m.recordFor(measure);
    const age = page.careAge === 'preschool' ? 'preschool' : 'infant', other = age === 'infant' ? 'preschool' : 'infant';

    const src = String(record.source.name).replace(/^U\.S\. /, '').split(',')[0], money0 = n => '$' + Math.round(n).toLocaleString('en-US');
    const county = /^\d{5}$/.test(p.id);

    const have = county ? C.years.filter(y => finite(C.read(p.id, y, age).value)) : [];
    const offered = have.length ? have : C.years;
    const end = offered.includes(+page.careYear) ? +page.careYear : offered.includes(2022) ? 2022 : offered.at(-1);
    const start0 = offered.includes(+page.careFrom) ? +page.careFrom : (offered.find(y => y >= 2019) ?? offered[0]);
    const years = C.years.filter(y => y >= Math.min(start0, end) && y <= end), start = years[0];
    const period = start === end || !county ? String(end) : start + ' to ' + end;


    const base = {measure, people:capital(age) + ' care', period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0}, noDollars:true,
      source:'Source: ' + record.source.name.replace(/^U\.S\. /, '') + ', ' + period + '.',
      mapFooter:() => 'Counties shaded by the weekly price of full-time ' + age + ' care at a center. ' + src + ', ' + end + '.',
      next:{story:'basic-costs', label:m.worded(window.ATLAS_STORIES.stories['basic-costs'][1], p)}};



    const noPrices = p.kind === 'state' && !careExamples(C, p, age, end);
    if (!county) return {...base, noFigure:true, instead:null, breakdownChart:null, repeats:[],
      answer:noPrices ? ['The Labor Department publishes no child care prices for ' + m.pinPhrase(p, 'name') + '.', 'The boxes show three counties elsewhere in the United States.'] :
        ['Choose a county to see what child care providers charged there.'],
      placePicks:careExamples(C, p, age, end),




      cards:examplesBoxes(C, p, age, end), cardsCaption:(() => { const q = carePool(C, noPrices ? {id:'US', kind:'nation'} : p, age, end);
        return 'A year of full-time ' + age + ' care at a center, in ' + end + ' dollars, at three of the ' + q.ids.length.toLocaleString('en-US') + (noPrices ? ' U.S.' : '') +
          ' counties with a ' + q.kind + (p.kind === 'state' && !noPrices ? ' in ' + m.pinPhrase(p, 'name') : ''); })()};
    const r = C.read(p.id, end, age);
    if (!finite(r.value)) return {...base, noFigure:true, instead:null, breakdownChart:null, repeats:[], cards:[],
      answer:['The Labor Department publishes no price for ' + age + ' care at a center in ' + m.pinPhrase(p, 'for') + ' in ' + end + '.']};

    const answer = [placed(p, 'full-time ' + age + ' care at a center cost about ' + money0(r.value) + ' a week in ' + end + '.'), ...P().sentences(r.plain)];
    const rows = years.map(y => ({year:y, ...C.read(p.id, y, age)}));
    const shown = rows.filter(x => finite(x.value)), est = shown.filter(x => x.grade === 'estimated').length;
    const survey = x => x.grade === 'survey', a = shown[0], b = shown.at(-1);
    const title = shown.length > 1 && survey(a) && survey(b) ? (b.value >= a.value ? 'Up ' : 'Down ') + Math.abs(Math.round(100 * (b.value / a.value - 1))) + '% from ' + a.year + ' to ' + b.year :
      est === shown.length ? (shown.length > 1 ? 'Every price shown is an estimate' : 'This price is an estimate') : est ? est + ' of these ' + shown.length + ' prices ' + (est === 1 ? 'is an estimate' : 'are estimates') : 'The weekly price of ' + age + ' care';
    const figure = {kind:'bars', format:'money', measure, selection:{careAge:age}, title,
      subtitle:'The middle price for a week of ' + age + ' care, in each year’s own dollars. Each estimate is marked.',
      values:rows.map(x => [String(x.year), finite(x.value) ? x.value : null]), gapText:'No price', rowEstimates:rows.map(x => x.grade === 'estimated'),
      chosen:[String(end)]};
    figure.labels = rows.map(x => x.year + ' ' + (finite(x.value) ? money0(x.value) + (x.grade === 'estimated' ? ' estimate' : '') : 'No price'));


    if (rows.length > 8) Object.assign(figure, {kind:'line', money:true, answerLine:true, lines:[{label:capital(age) + ' care', series:rows.map(x => [String(x.year), finite(x.value) ? x.value : null])}],
      values:[[capital(age) + ' care', b.value]], subtitle:'Each year’s own dollars. A break in the line is a year with no price.', labels:[capital(age) + ' care · $' + Math.round(b.value)]});




    const careView = x => {
      const ys = years.map(y => ({year:y, ...C.read(p.id, y, x.age)})), first = ys.find(z => finite(z.value)), lastP = C.read(p.id, end, x.age);
      const yearly = v => 52 * Math.round(v);
      const fig = {kind:'bars', format:'money', measure:'childcare-prices.yearly', title:'A year of ' + x.age + ' care, each year',
        subtitle:'52 weeks at the middle weekly price, in each year’s own dollars. Each estimate is marked.',
        values:ys.map(z => [String(z.year), finite(z.value) ? yearly(z.value) : null]), gapText:'No price', rowEstimates:ys.map(z => z.grade === 'estimated'), chosen:[String(end)]};
      fig.labels = ys.map(z => z.year + ' ' + (finite(z.value) ? money0(yearly(z.value)) + (z.grade === 'estimated' ? ' estimate' : '') : 'No price'));
      const both = first && first.year !== end && survey(first) && survey(lastP);
      const lv = both ? P().changeLevels({value:first.value, period:String(first.year)}, {value:lastP.value, period:String(end)}, 'money') : null;
      const changeWords = both ? ['From ' + first.year + ' to ' + end + ', the weekly price went from ' + lv.from.text + ' to ' + lv.to.text + '. That is ' + lv.size.toLowerCase() + '.',

        'Both are survey prices, each in its own year’s dollars.'] :
        first && first.year !== end ? ['Some of these prices are estimates, so the change is not stated.'] : [];
      return {key:x.age + '-care', heading:'What did a year of ' + x.age + ' care cost ' + m.pinPhrase(p, 'title') + '?', people:capital(x.age) + ' care', period:String(end),
        answer:[placed(p, 'a year of full-time ' + x.age + ' care at a center cost about ' + money0(yearly(x.value)) + ' in ' + end + '.'), 'That is 52 weeks at ' + money0(x.value) + '.',
          ...(x.grade === 'estimated' ? ['The Labor Department estimated this price.'] : []), ...changeWords],
        figure:fig,
        map:{layer:'childcare-prices', fields:s => { const sel = {...s, careAge:x.age, careYear:end};
          return {counties:true, title:'A year of ' + x.age + ' care at a center, ' + end, selection:sel, value:id => { const v = C.read(id, end, x.age).value; return finite(v) ? yearly(v) : null; },
            qualifier:id => C.read(id, end, x.age).filled, format:v => money0(v), legendFormat:v => '$' + Number(v.toPrecision(2)).toLocaleString('en-US'),
            footer:() => 'Counties shaded by the price of a year of full-time ' + x.age + ' care at a center, 52 weeks. ' + src + ', ' + end + '.'}; }},
        desk:{desk:'childcare-prices', measure:'childcare-prices.yearly', selection:{careYear:end, careAge:x.age}}};
    };
    const year = x => card('A year of ' + x.age + ' care', money0(52 * Math.round(x.value)), {scope:shortName(p), period:String(end), desk:'childcare-prices',
      measure:'childcare-prices.yearly', selection:{careYear:end, careAge:x.age},
      lines:['52 weeks at ' + money0(x.value) + ', in ' + end + ' dollars' + (x.grade === 'estimated' ? ', an estimate' : ''), src + ' · ' + end], view:careView(x)});
    const o = C.read(p.id, end, other);
    const cards = [year({age, ...r}), ...(finite(o.value) ? [year({age:other, ...o})] : [])];


    const n = figure.kind === 'line' ? 6 : rows.length;
    const moves = acc => [...(n > 4 ? [fitOne] : []), ...(n > 5 ? [fitOne] : [])].reduce((x, f) => f(x), acc);
    return moves({...base, answer, margin:null, figure, who:[], why:'',
      notIncluded:'Not included: help with the cost, part-time care and care at home.', cards,

      repeats:[r.value]});
  }





  const fifths = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
  function fifthMeansAccount(p, page) {
    const m = M(), F = window.ATLAS_MEAN_FIFTHS, S = window.ATLAS_PLACE_FIFTHS;
    if (!F) return null;
    const measure = 'local-fifth-means.mean', record = m.recordFor(measure), src = sourceWords(record);
    const years = Object.keys(F).map(Number).sort((a, b) => a - b), year = years.includes(+page.incomeYear) ? +page.incomeYear : years.at(-1);
    const period = m.spanWords((year - 4) + '–' + String(year).slice(2));
    const n = [1, 2, 3, 4, 5].includes(+page.costFifth) ? +page.costFifth : 1;
    const read = (id, i) => { const row = F[year]?.[id] || [], v = row[(i - 1) * 2], e = row[(i - 1) * 2 + 1];
      return finite(v) && finite(e) && e <= 0.3 * Math.abs(v) ? {value:v, moe:e} : null; };
    const money0 = x => '$' + Math.round(x).toLocaleString('en-US');
    const lower = i => fifths[i - 1][0].toLowerCase() + fifths[i - 1].slice(1);
    const base = {measure, people:'Households ranked by income', period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0},
      source:'Source: ' + src.plain + ', ' + period + '.',
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the average income of the ' + lower(n) + ' of households. ' + src.reader + ', ' + period + '.',
      next:{story:'basic-costs', label:m.worded(window.ATLAS_STORIES.stories['basic-costs'][1], p)}};
    const all = [1, 2, 3, 4, 5].map(i => read(p.id, i));
    if (!all[n - 1] || all.filter(Boolean).length < 2) {
      const row = F[year]?.[p.id];
      const reason = [(row ? 'The survey’s margin is too wide to give a reliable average for the ' + lower(n) + ' of households in ' : 'The source does not publish these averages for ') + m.pinPhrase(p, 'for') + '.'];
      return {...base, ...instead(p, page, reason, fifthMeansAccount)};
    }
    const now = all[n - 1], j = n === 5 ? 1 : 5, other = all[j - 1];
    const times = other ? (n === 5 ? now.value / other.value : other.value / now.value) : null;


    const [hi, lo] = n === 5 ? [now, other] : [other, now];
    const tLo = other ? Math.round((hi.value - hi.moe) / (lo.value + lo.moe)) : null, tHi = other ? Math.round((hi.value + hi.moe) / Math.max(1, lo.value - lo.moe)) : null;
    const timesWords = tLo === tHi ? 'about ' + tLo + ' times' : 'between about ' + tLo + ' and ' + tHi + ' times';
    const answer = [placed(p, 'the ' + lower(n) + ' of households averaged ' + money0(now.value) + ' a year before taxes in ' + period + '.'),
      ...(other ? [n === 5 ? 'That is ' + timesWords + ' the ' + lower(1) + ', which averaged ' + money0(other.value) + '.' :
        'The ' + lower(j) + ' averaged ' + money0(other.value) + (times >= 1.5 ? ', ' + timesWords + ' as much' : '') + '.'] : []),

      ...(now.moe > 0.05 * now.value ? ['The survey puts the ' + lower(n) + ' between about ' + money0(now.value - now.moe) + ' and ' + money0(now.value + now.moe) + '.'] : [])];

    const steps = all.slice(1).map((x, i) => x && all[i] ? x.value - all[i].value : -Infinity);
    const top = steps.indexOf(Math.max(...steps)) === 3;
    const figure = {kind:'bars', format:'money', measure, selection:{costFifth:n}, title:top ? 'The biggest jump is to the highest fifth' : 'Average income of each fifth',
      subtitle:'Households in five groups of the same size, from low income to high.',
      values:fifths.map((f, i) => [f, all[i] ? all[i].value : null]), margins:all.map(x => x ? x.moe : null), gapText:'No reliable figure', chosen:[fifths[n - 1]]};
    figure.labels = fifths.map((f, i) => f + ' ' + (all[i] ? money0(all[i].value) : figure.gapText));


    const shares = S && S.period === (year - 4) + '–' + String(year).slice(2) ? S.places[p.id]?.[0] : null;



    const shareOf = (id, i) => { const r = S?.places?.[id]?.[0]; return r && finite(r[(i - 1) * 2]) && finite(r[(i - 1) * 2 + 1]) && r[(i - 1) * 2 + 1] <= 10 ? r[(i - 1) * 2] : null; };
    const partView = i => {
      const fig = {kind:'bars', format:'dollars0', outOf100:true, measure:'place-income-fifths.share', title:'Each fifth’s part of every $100 of income',
        subtitle:'All household income before taxes, split among five groups of the same size.', values:fifths.map((f, k) => [f, finite(shares[k * 2]) ? shares[k * 2] : null]), gapText:'No reliable figure', chosen:[fifths[i - 1]]};
      fig.labels = fifths.map((f, k) => f + ' ' + (finite(shares[k * 2]) ? '$' + Math.round(shares[k * 2]) : fig.gapText));
      return {key:lower(i).replace(/ /g, '-') + '-part', heading:'What part of all income did the ' + lower(i) + ' of households get ' + m.pinPhrase(p, 'title') + '?', people:'Households ranked by income', period,
        answer:[placed(p, 'the ' + lower(i) + ' of households got about $' + Math.round(shares[(i - 1) * 2]) + ' of every $100 of household income in ' + period + '.'), 'That is income before taxes.'],
        notes:all[i - 1] ? ['The ' + lower(i) + ' averaged ' + money0(all[i - 1].value) + ' a year.'] : [], figure:fig,
        map:{layer:'place-income-fifths', fields:() => ({title:fifths[i - 1] + '’s part of every $100 of income', value:id => shareOf(id, i), format:v => '$' + Math.round(v),
          legendFormat:v => '$' + String(Number(v.toPrecision(2))),
          footer:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the ' + lower(i) + '’s part of every $100 of household income. ' + src.reader + ', ' + period + '.'})},
        desk:{desk:'place-income-fifths', measure:'place-income-fifths.share', selection:{fifth:i}}};
    };


    const part = i => shares && finite(shares[(i - 1) * 2]) ? card(fifths[i - 1] + '’s part of all income', '$' + Math.round(shares[(i - 1) * 2]),
      {scope:shortName(p), period, desk:'place-income-fifths', measure:'place-income-fifths.share', selection:{fifth:i},

        lines:['Of every $100 of all household income, before taxes', src.reader + ' · ' + period], view:partView(i)}) : null;


    const monthView = {key:lower(n).replace(/ /g, '-') + '-month', heading:'What did the ' + lower(n) + ' of households have a month ' + m.pinPhrase(p, 'title') + '?', people:'Households ranked by income', period,
      answer:[placed(p, 'the ' + lower(n) + ' of households averaged about ' + money0(now.value / 12) + ' a month before taxes in ' + period + '.'), 'That is a twelfth of ' + money0(now.value) + ' a year.'],
      figure:(() => { const f = {kind:'bars', format:'money', measure, title:'Each fifth’s average, a month', subtitle:'A twelfth of the yearly average, before taxes.',
        values:fifths.map((x, k) => [x, all[k] ? all[k].value / 12 : null]), gapText:'No reliable figure', chosen:[fifths[n - 1]]};
        f.labels = fifths.map((x, k) => x + ' ' + (all[k] ? money0(all[k].value / 12) : f.gapText)); return f; })(),
      map:{layer:'local-fifth-means', fields:s => ({title:fifths[n - 1] + '’s average income, a month', selection:{...s, costFifth:n}, value:id => { const r = read(id, n); return r ? r.value / 12 : null; },
        format:v => money0(v), legendFormat:v => '$' + Number(v.toPrecision(2)).toLocaleString('en-US'),
        footer:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the ' + lower(n) + '’s average income for a month, before taxes. ' + src.reader + ', ' + period + '.'})},
      desk:{desk:'local-fifth-means', measure, selection:{costFifth:n, incomeYear:year}}};
    const cards = shares ? [part(n), part(j)].filter(Boolean) : [card(fifths[n - 1] + ', a month', money0(now.value / 12), {scope:shortName(p), period, desk:'local-fifth-means', measure,
      selection:{costFifth:n}, lines:['A twelfth of the yearly average, before taxes', src.reader + ' · ' + period], view:monthView})];


    const moves = acc => [...(p.kind !== 'nation' ? [fitOne] : []), ...(answer.length > 2 ? [fitOne] : [])].reduce((x, f) => f(x), acc);
    return moves({...base, answer, margin:null, figure, who:[],


      why:'',
      notIncluded:'Not counted: help that is not cash, such as food stamps.', cards,

      repeats:[now.value, ...(other ? [other.value] : [])]});
  }






  function spendingAccount(p, page) {
    const m = M(), ctx = window.ATLAS_CONTEXT?.income?.consumer_expenditure;
    if (!ctx) return null;
    const measure = 'spending-patterns.share', record = m.recordFor(measure);
    const rows = ctx.filter(r => r.classification === 'income_fifth'), years = [...new Set(rows.map(r => r.year))].sort((a, b) => a - b);
    const c = m.chosen({...page, view:'story', story:'spending-mix'});
    const year = years.includes(+c.shown) ? +c.shown : years.at(-1);
    const groups = ['bottom fifth', 'second fifth', 'middle fifth', 'fourth fifth', 'top fifth'].map(g => rows.find(r => r.year === year && r.group === g));
    if (groups.some(g => !g)) return null;
    const share = r => 100 * (r.housing + r.food_at_home) / r.total_spending;

    const per100 = r => Math.round(share(r)), left = r => 100 - per100(r);
    const words = sourceWords(record), src = words.plain, reader = words.reader, money0 = n => '$' + Math.round(n).toLocaleString('en-US');
    const [low, , , , high] = groups, period = String(year);


    const answer = ['In ' + year + ', housing and groceries took about $' + per100(low) + ' of every $100 spent by the lowest-income fifth of households.',
      'For the highest-income fifth, they took about $' + per100(high) + '.',
      'That left $' + left(low) + ' and $' + left(high) + ' of every $100 spent for everything else.'];
    const labels = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
    const falling = groups.every((g, i) => i === 0 || share(g) < share(groups[i - 1]));
    const figure = {kind:'bars', format:'dollars0', outOf100:true, measure, selection:{tableYear:year},

      title:falling ? 'Per $100 spent: the lower the income, the more goes to housing and groceries' : 'Per $100 spent: housing and groceries, by income',

      subtitle:'The average household in each fifth. A fifth is one in five households, ranked by income before taxes. Housing is rent or a home loan, bills like power and water, and things for the home.',
      values:groups.map((g, i) => [labels[i], share(g)])};
    figure.labels = groups.map((g, i) => labels[i] + ' $' + per100(g));



    const per100income = r => 100 * r.total_spending / r.income_before_tax;
    const fifthWords = ['lowest-income fifth', 'second fifth', 'middle fifth', 'fourth fifth', 'highest-income fifth'];
    const incomeFigure = {kind:'bars', format:'dollars0', measure, selection:{tableYear:year}, title:'Spent for every $100 of income, by fifth',
      subtitle:'Spending against income before taxes, ' + year + '. People do not report all their income to the survey.',
      values:groups.map((g, i) => [labels[i], per100income(g)])};
    incomeFigure.labels = groups.map((g, i) => labels[i] + ' $' + Math.round(per100income(g)));
    const fifthView = (i, r) => ({key:i === 0 ? 'lowest-fifth' : 'highest-fifth', heading:'How much did the ' + fifthWords[i] + ' spend for every $100 of income?', people:'U.S. households by income', period,
      answer:['In ' + year + ', the ' + fifthWords[i] + ' of households spent about $' + Math.round(per100income(r)) + ' for every $100 of income before taxes.',
        'On average, that is ' + money0(r.total_spending) + ' spent on an income of ' + money0(r.income_before_tax) + '.',
        ...(r.total_spending > r.income_before_tax ? ['The survey says people do not report all their income.', 'Some also spend savings, loans or help from others.'] : [])],
      figure:{...incomeFigure, chosen:[labels[i]]},
      mapNote:'The map still shows renters paying 30% or more of income on rent, by place. This figure is for the whole country.',
      desk:{desk:'spending-patterns', measure, selection:{tableYear:year}}});
    const box = (label, r, i) => card(label, '$' + Math.round(per100income(r)), {scope:'U.S.', period, desk:'spending-patterns', measure, selection:{tableYear:year},


      lines:['Average: ' + money0(r.total_spending) + ' spent, ' + money0(r.income_before_tax) + ' income, ' + year + ' dollars', reader + ' · ' + year], view:fifthView(i, r)});


    const cards = [box('Spent per $100 of income, U.S. lowest fifth', low, 0), box('Spent per $100 of income, U.S. highest fifth', high, 4)];
    const rentLayer = 'local-rent-bands.share30';




    const moves = acc => [fitOne, fitOne, fitOne, ...(year !== years.at(-1) ? [fitOne] : []), ...(c.compare ? [fitOne] : [])].reduce((x, f) => f(x), acc);
    return moves({measure, people:'U.S. households by income', period, place:p, placement:{notIncluded:'answer', why:'answer', moved:0, pinned:['who']},
      answer, margin:null, source:'Source: ' + src + ', ' + year + '.', figure,

      who:low.total_spending > low.income_before_tax ? ['The lowest fifth spent more than its income.', 'The survey says people do not report all their income.', 'Some also spend savings, loans or help from others.'] : [],
      why:'What is left must cover transport, health care and everything else.',
      notIncluded:'The survey calls a household a consumer unit: people who live together and share money.',
      next:{story:'rent-groups', label:m.worded(window.ATLAS_STORIES.stories['rent-groups'][1], p)},

      cards, mapMeasure:rentLayer,

      mapLine:layer => layer?.measure === rentLayer ? 'The map shows renters paying 30% or more of income on rent, by place, ' + m.spanWords(m.periodPhrase(rentLayer, {})) + '. The answer is for the whole country.' : '',
      mapLabel:layer => layer?.measure === rentLayer ? 'Renters paying 30% or more, not the answer:' : '',
      mapFooter:level => (level === 'county' ? 'Counties' : 'States') + ' shaded by the share of renters paying 30% or more of income on rent. ' + sourceWords(m.recordFor(rentLayer)).reader + ', ' + m.spanWords(m.periodPhrase(rentLayer, {})) + '.',

      repeats:[share(low), share(high)]});
  }

  window.ATLAS_TOPIC_ACCOUNTS = Object.assign(window.ATLAS_TOPIC_ACCOUNTS || {}, {'ownership-age':ownershipAgeAccount, 'living-with-parents':livingAccount, buying:buyingAccount, 'housing-cost-history':historyAccount, 'childcare-prices':childcareAccount, 'local-fifth-means':fifthMeansAccount, 'spending-mix':spendingAccount});
})();
