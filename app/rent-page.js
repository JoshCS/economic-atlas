(() => {
  'use strict';
  const finite = Number.isFinite;
  const M = () => window.ATLAS_MEASURES;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const half = x => Math.floor(x + 0.5);
  const money = v => '$' + Math.round(v).toLocaleString('en-US');
  const cents = v => '$' + v.toFixed(2);
  const real = (d, m) => finite(d) && finite(m) && Math.abs(d) > m;
  const C_THEN = '#8fb4a6', C_NOW = '#1f6f5c', C_PAY = '#1f6f5c', C_RENT = '#c2602b';
  const US_LINE = 'For the United States:';







  let basicCache = null;

  const GROUP_WORDS = {rent: 'rent', food: 'food', health: 'health care', transport: 'transport', 'phone-internet': 'phone, internet', civic: 'other needs', other: 'other needs'};
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function cpiTo2024(period) {
    const obs = window.ATLAS_SERIES?.series?.find(s => s.id === 'cpi-all')?.observations || [];
    const m = /^(\w+) (\d{4})$/.exec(String(period || '')), ym = m ? m[2] + '-' + String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0') : null;
    const at = obs.find(o => o[0] === ym)?.[1], y24 = obs.filter(o => o[0].startsWith('2024-')).map(o => o[1]);
    return finite(at) && y24.length === 12 ? y24.reduce((a, b) => a + b, 0) / 12 / at : null;
  }

  const famWords = care => ({care, tail: care ? 'with child care' : 'without child care', head: 'Family of four, ' + (care ? 'with child care' : 'without child care'),
    prefix: 'Family of four’s basic month, ' + (care ? 'with child care' : 'without child care') + ': '});
  function basicMonth() {
    const N = window.ATLAS_BASIC_NEEDS;
    if (!N?.budgetFor) return null;
    if (basicCache && basicCache.period === N.period) return basicCache;
    const factor = cpiTo2024(N.period);
    const a = N.budgetFor('US', 'adult'), f = N.budgetFor('US', 'family');
    if (!a.available || !f.available || !finite(a.monthly) || !finite(f.monthly) || !finite(factor)) return null;
    const year = String(N.period).split(' ').at(-1);
    const groups = [...new Set((N.parts || []).filter(x => GROUP_WORDS[x.group]).map(x => GROUP_WORDS[x.group]))];
    const what = groups.length > 1 ? groups.slice(0, -1).join(', ') + ' and ' + groups.at(-1) : groups.join('');
    const fam = famWords(f.careIncluded), n = v => Number(v).toLocaleString('en-US');
    basicCache = {period: N.period, year, factor, adult: a.monthly * factor, family: f.monthly * factor, adultCounty: a.county.id, familyCounty: f.county.id, fam,
      line: 'Basic month' + (fam.care ? ', with child care for the family' : '') + ': our own estimate from public sources, in 2024 prices', sourceShort: 'our estimate from public sources', what,
      careLine: fam.care ? 'The family’s budget also counts child care.' : '',
      where: 'the county where the typical renter lives', caveat: 'It is not a government standard.',
      method: 'The basic month is the Atlas’s own estimate from public sources. For each county it adds ' + what + ' for the household, and the taxes on the pay needed. ' +
        (fam.care ? 'The family’s budget also counts child care outside school hours for its two children. ' : '') +
        'For the United States, counties are put in order of cost and counted by their renter households. The figure is the county in the middle of that count. ' +
        (fam.care ? 'The family’s figure uses the ' + n(f.countiesInMiddle) + ' counties with a published child care price. One adult’s figure uses ' + n(a.countiesInMiddle) + ' counties. ' : '') +
        'It is for ' + N.period + ' and is moved to 2024 prices with the consumer price index. It is not a government standard.',


      county(id, prof) { const x = N.budgetFor(id, prof); return x?.available && finite(x.monthly) ? {monthly: x.monthly * factor, care: !!x.careIncluded} : null; }};
    return basicCache;
  }


  let placesCache = null;
  const usableMoney = (v, m) => finite(v) && finite(m) && v > 0 && m <= .3 * v;
  const crosses = id => (window.ATLAS_RENT_HISTORY?.boundary?.[id]?.breaks || []).some(y => y > 2019 && y <= 2024);
  const placeName = id => window.ATLAS_SERIES?.places?.[id]?.name || id;
  function places() {
    if (placesCache) return placesCache;
    const P = window.ATLAS_HOUSING_COST_DATA?.periods, a = P?.p2019, b = P?.p2024;
    if (!a || !b) return null;
    const rows = [];
    for (const id of Object.keys(b)) {
      if (!/^\d{5}$/.test(id) || id.startsWith('72')) continue;
      const x = a[id], y = b[id];
      if (!x || !y || !usableMoney(x[0], x[1]) || !usableMoney(y[0], y[1])) continue;
      if (!(y[6] - y[7] >= 10000) || crosses(id)) continue;
      rows.push({id, name: placeName(id), r19: x[0], r24: y[0], rise: y[0] - x[0]});
    }
    rows.sort((p, q) => q.rise - p.rise || (p.id < q.id ? -1 : 1));
    const avg = (l, k) => l.reduce((t, r) => t + r[k], 0) / l.length;
    const group = l => ({rows: l, r19: half(avg(l, 'r19')), r24: half(avg(l, 'r24'))});


    const F = window.ATLAS_RENT_HISTORY?.fiveYear?.places || {}, sh = [];
    for (const id of Object.keys(F)) {
      if (!/^\d{5}$/.test(id) || id.startsWith('72')) continue;
      const p0 = F[id][2], p1 = F[id][3];
      if (!p0 || !p1 || !(p0[4] > 0) || !(p1[4] > 0) || !finite(p0[7]) || !finite(p1[7]) || p0[7] > 10 || p1[7] > 10 || !(p1[4] >= 10000) || crosses(id)) continue;
      sh.push({id, name: placeName(id), now: 100 * p1[0] / p1[4]});
    }
    sh.sort((p, q) => p.now - q.now || (p.id < q.id ? -1 : 1));
    placesCache = {n: rows.length, most: group(rows.slice(0, 10)), least: group(rows.slice(-10).reverse()), us: {r19: a.US[0], r24: b.US[0]},
      low: sh[0], high: sh.at(-1), nShare: sh.length};
    return placesCache;
  }


  const rules = () => window.ATLAS_RENTER_GROUP_RULES;
  const RC = () => window.ATLAS_RENT_CHANGE;
  const GROUP_LABELS = ['', 'Under $50,000', '$50,000 to $74,999', '$75,000 or more'];

  function groupChart(p) {
    const a = RC()?.areaFor(p);
    if (!a) return null;
    const rows = [];
    for (const k of [1, 2, 3]) {
      const g0 = a.p[0].groups[k], g1 = a.p[1].groups[k];
      if (!(rules().shareUsable(g0[0], g0[4]) && rules().shareUsable(g1[0], g1[4]))) continue;
      const E = half(g0[3]), L = half(g1[3]), o = RC().outcome(a, k);
      const d = L - E;

      const box = o === 'no clear change' ? 'No clear change' : d === 0 ? 'Less than 1 ' + (o === 'fell' ? 'fewer' : 'more') + ' in 100' : d > 0 ? '+' + d + ' more in 100' : Math.abs(d) + ' fewer in 100';
      rows.push({k, label: GROUP_LABELS[k], then: g0[3], now: g1[3], E, L, d, outcome: o, box});
    }
    if (rows.length < 2 || !rows.some(r => r.k === 1)) return null;
    const own = a.id === p.id || (p.id === 'US' && a.id === 'US');
    let area = null;
    if (!own) {
      if (a.kind === 'countyGroup') { const g = RC().groupWords(a); area = 'For ' + g.short + '. The survey groups this ' + M().kindWord(p) + ' with them.'; }
      else area = 'For ' + M().pinPhrase({id: a.id}, 'for') + ' as a whole. The survey cannot split this ' + M().kindWord(p) + ' alone.';
    }
    return {area: a, own, areaLine: area, rows, periods: window.ATLAS_RENTER_GROUPS.periods.map(x => x.replace('-', ' to '))};
  }



  function totals(p, gc) {
    const pair = window.ATLAS_RENT_RECEIPTS?.local?.places?.[p.id]?.overall;
    const ok = pair?.length === 2 && pair.every(r => r && r.den > 0 && finite(r.moe) && r.moe <= 10);
    if (!ok) return null;
    const s = pair.map(r => ({share: 100 * r.num / r.den, moe: r.moe})), m = Math.hypot(s[0].moe, s[1].moe), dd = s[1].share - s[0].share;
    const D = !real(dd, m) ? 0 : dd > 0 ? 1 : -1;
    let E = half(s[0].share), L = half(s[1].share), basis = 'published';
    const a = gc?.own ? gc.area : null;
    if (a) {
      const n = rules().inEvery100(a.change[0][2]), e = L - n;
      if (Math.abs(e - a.p[0].groups[0][3]) <= 1 && Math.sign(n) === D) { E = e; basis = 'records change'; }
    }
    return {E, L, D, basis, pair: s};
  }
  const rentRose = id => {
    const P = window.ATLAS_HOUSING_COST_DATA?.periods, x = P?.p2019?.[id], y = P?.p2024?.[id];
    if (!x || !y || !usableMoney(x[0], x[1]) || !usableMoney(y[0], y[1])) return null;
    const v = 100 * (y[0] / x[0] - 1), mo = 100 * (y[0] / x[0]) * Math.hypot(y[1] / y[0], x[1] / x[0]);
    return real(v, mo) && v > 0 ? half(v) : null;
  };
  function whySection(p, t, gc, here, standIn) {
    const S = [];
    if (!t) return {head: 'What this number cannot show', sentences: ['The survey’s margin here is too wide to compare the two periods.', 'The count only asks yes or no: is rent 30% of income or more?']};
    const {E, L, D} = t, n = Math.abs(L - E);
    if (D > 0 && n <= 3) S.push('On this count, little seems to change.', 'It was ' + E + ' in 100 five years ago and ' + L + ' now.');
    else if (D > 0) S.push('On this count, the share rose' + here + ' from ' + E + ' in 100 five years ago to ' + L + ' now.');
    else if (D === 0) S.push('On this count, there was no clear change' + here + '.', 'It is about ' + L + ' in 100 now.');
    else {
      S.push('On this count, the share fell' + here + ', from ' + E + ' in 100 five years ago to ' + L + ' now.');
      const rr = rentRose(p.id);

      const count = (RC()?.story(p, standIn)?.sentences || []).find(x => x[0] === 'count')?.[1];
      if (rr) S.push('That can happen when the renters living' + (here || ' here') + ' change.', ...(count ? [count] : []), 'The typical rent' + (here || ' here') + ' still rose ' + rr + '% over the same years.');
      else S.push('That does not mean rent got easier.');
    }
    const u = gc?.rows.find(r => r.k === 1);
    if (D > 0 && u && gc.own && u.outcome !== 'fell' && gc.rows.every(r => r === u || r.d > u.d))
      S.push('Renters earning under $50,000 moved least, from ' + u.E + ' to ' + u.L + ' in 100.');
    const S2 = [];
    if (D > 0) S2.push(n <= 3 ? 'That is not the real picture.' : 'That is not the whole picture.');
    S2.push('The count only asks yes or no: is rent 30% of income or more?');
    if (u && u.E >= 50) {
      const who = gc.own ? (standIn ? 'In ' + M().pinPhrase(p, 'for') + ' five years ago, about ' : '') : (gc.area.kind === 'countyGroup' ? 'In the group of ' + gc.area.counties.length + ' above, five years ago about ' : 'In ' + M().pinPhrase({id: gc.area.id}, 'for') + ' as a whole, five years ago about ');
      S2.push((who || 'Five years ago, about ') + u.E + ' in 100 renters earning under $50,000 were already over that line.', 'So the count cannot show how much harder rent got for them.');
    } else S2.push('So the count cannot show how much harder rent got for renters already over that line.');
    return {head: D > 0 ? 'Why this number hides how bad it got' : 'What this number cannot show', sentences: S, sentences2: S2};
  }

  function fifthsModel() {
    const F = window.ATLAS_RENTER_FIFTHS?.fifths;
    if (!F) return null;
    const [y0, y1] = F.years, a = F.rows[y0], b = F.rows[y1];
    const names = ['Poorest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Richest fifth'];
    return {y0, y1, names, a, b, caution: F.caution, source: F.source, how: F.how};
  }

  function model(p, acc, opts = {}) {
    const us = p.id === 'US', standIn = !!opts.standIn;
    const here = us ? '' : standIn ? ' in ' + M().pinPhrase(p, 'for') : ' here';
    const place = us ? 'United States' : M().pinPhrase(p, 'for');
    const T = [];
    const say = t => { if (t) T.push(t); return t; };

    const s1 = {answer: acc.answer.map(say), margin: say(window.ATLAS_PANEL.marginWords(acc.margin)), lede: say('Since 1981 the federal government has treated rent above 30% of income as too much.')};
    const gc = groupChart(p), t = totals(p, gc);


    const differ = gc && !gc.own && t && t.D !== 0 && gc.rows.some(r => r.outcome !== 'no clear change' && (r.outcome === 'rose') !== (t.D > 0));
    if (gc) {
      s1.fig = {title: say('Renters paying 30% or more, out of every 100, by income'), area: say(gc.areaLine ? gc.areaLine + (differ ? ' These are different areas, so their changes can differ.' : '') : ''), key: gc.periods.map(say), keynote: say('Incomes in 2024 dollars.'),
        rows: gc.rows.map(r => ({...r, labelText: say(r.label), thenText: say(String(r.E)), nowText: say(String(r.L)), boxText: say(r.box)}))};
    }

    const w = whySection(p, t, gc, here, standIn);
    const s2 = {head: say(w.head), sentences: w.sentences.map(say), sentences2: (w.sentences2 || []).map(say), totals: t};

    const F = fifthsModel(), title = x => us ? x : 'United States: ' + x[0].toLowerCase() + x.slice(1);
    let s3 = null, s5 = null;
    if (F) {
      const ch = F.a.map((r, i) => half((F.b[i].per100 - r.per100) * 100) / 100);
      const jumped = ch[0] > 0 && ch.slice(1).every(c => c > 0 && ch[0] >= 3 * c);
      s3 = {head: say('Who got hit hardest, and who was barely touched'), usLine: us ? '' : say(US_LINE),
        title: say(title(jumped ? 'For the poorest renters, rent’s share of pay jumped. For everyone else, it rose a little.' : 'Rent’s share of pay, by fifth of renters')),
        sub: say('Of every $100 the typical renter earns, how much goes to rent and utilities. Renters are split into five equal groups by income, called fifths.'),
        key: [say(String(F.y0)), say(String(F.y1))],
        rows: F.names.map((n, i) => ({label: say(n), then: F.a[i].per100, now: F.b[i].per100, thenText: say(cents(F.a[i].per100)), nowText: say(cents(F.b[i].per100)),
          change: ch[i], boxText: say((ch[i] >= 0 ? '+' : '−') + cents(Math.abs(ch[i])) + ' per $100'), short: i === 0 && jumped})),
        notes: [say('After rent, the typical renter in the poorest fifth had ' + money(F.a[0].left24) + ' a month left in ' + F.y0 + '. In ' + F.y1 + ' it was ' + money(F.b[0].left24) + '. Both are in 2024 dollars.'),
          say('Caution: the poorest renters report very low incomes, which are less reliable. Most of their rise came after 2020.')],
        src: say('Source: Census Bureau survey records, renters who pay rent in money, ' + F.y0 + ' and ' + F.y1 + '.')};
    }

    const PL = places();
    let s4 = null;
    if (PL) {
      const row = (label, r19, r24, cls) => ({label, r19, r24, rise: r24 - r19, cls});
      const rows = [row('10 counties where rent rose least', PL.least.r19, PL.least.r24, ''), row('United States', PL.us.r19, PL.us.r24, 'us'), row('10 counties where rent rose most', PL.most.r19, PL.most.r24, '')];
      const pid = standIn ? null : p.id;
      if (pid && pid !== 'US') {
        const P = window.ATLAS_HOUSING_COST_DATA.periods, x = P.p2019[pid], y = P.p2024[pid];
        if (x && y && usableMoney(x[0], x[1]) && usableMoney(y[0], y[1]) && !crosses(pid)) {

          const r = row(M().pinPhrase(p, 'title').replace(/^in /, '').replace(/^the /, 'The '), x[0], y[0], 'here');
          r.within = !real(y[0] - x[0], Math.hypot(x[1], y[1]));

          const at = rows.findIndex(q => q.rise > r.rise);
          rows.splice(at < 0 ? rows.length : at, 0, r);
        }
      }
      const top = Math.max(...rows.map(r => Math.max(r.r19, r.r24)));
      const ratio = PL.most.r24 - PL.most.r19, lo = PL.least.r24 - PL.least.r19, times = ratio / lo;
      const tw = Number.isInteger(times) ? times + ' times' : 'more than ' + Math.floor(times) + ' times';
      s4 = {head: say('It varies a lot by place'), title: say('Where rent rose most, it rose ' + tw + ' as much as where it rose least'),
        sub: say('Typical monthly rent and utilities, dollars as paid at the time. ' + (rows.length > 3 ? 'Each county group is the average of ten counties.' : 'Each group is the average of ten counties.')),
        key: [say('2015 to 2019'), say('2020 to 2024')], top,
        rows: rows.map(r => ({...r, labelText: say(r.label), thenText: say(money(r.r19)), nowText: say(money(r.r24)),
          boxText: say(r.within ? 'No clear change' : (r.rise >= 0 ? '+' : '−') + money(Math.abs(r.rise)) + ' a month')})),
        note: say('The share paying 30% or more varies too. In 2020 to 2024 it was about ' + half(PL.low.now) + ' in 100 in ' + PL.low.name + ', and about ' + half(PL.high.now) + ' in 100 in ' + PL.high.name + '.'),
        src: say('Counties with at least 10,000 renter households. Source: Census Bureau survey, by county. County names are under Sources.'), places: PL};
    }

    const B = basicMonth();
    if (F && B) {
      const head = say('A better way to see it: pay against the cost of the basics');

      let county = null;
      const cid = p.kind === 'county' ? p.id : null;
      if (cid) {
        const h = window.ATLAS_HOUSING_COST_DATA?.periods?.p2024?.[cid], ad = B.county(cid, 'adult'), fa = B.county(cid, 'family');
        if (h && usableMoney(h[2], h[3]) && ad && fa) {
          const inc = half(h[2] / 12), A = half(ad.monthly), Fm = half(fa.monthly), name = M().pinPhrase(p, 'title').replace(/^in /, '');

          const fam = famWords(fa.care), off = fa.care ? '' : ' without child care';
          const t = inc < A ? 'In ' + name + ', the typical renter household earns less than one adult needs for the basics' :
            inc < Fm ? 'In ' + name + ', the typical renter household earns enough for one adult’s basics, but not a family of four’s' + (fa.care ? '' : ', even without child care') :
              'In ' + name + ', the typical renter household earns more than a family of four needs for the basics' + off;
          county = {title: say(t), sub: say('Typical monthly household pay before tax of renters here, 2020 to 2024, in 2024 dollars. A basic month here is ' + money(A) + ' for one adult and ' + money(Fm) + ' for a family of four ' + fam.tail + ', in 2024 prices.' +
              (fa.care ? '' : ' No child care price is published for this county.')),
            inc, A, Fm, fam, heads: [say('One adult'), say(fam.head)], label: say('Typical renter household here'), barText: say(money(inc)),
            boxes: [[A, 'adult'], [Fm, 'family']].map(([b, k]) => ({kind: k, gap: inc - b, text: say(money(Math.abs(inc - b)) + (inc - b >= 0 ? ' over' : ' short'))})),
            note: say('A renter household here may be one person or a family. A basic month costs a different amount in each county.')};
        }
      }
      const A = half(B.adult), Fm = half(B.family), pay = F.b.map(r => r.pay);
      const shortK = pay.filter(v => v < A).length, monotone = pay.every((v, i) => (v < A) === (i < shortK));
      const ord = ['', 'fifth', 'two fifths', 'three fifths', 'four fifths'];
      const t4 = !monotone || shortK === 0 || shortK === 5 ? 'Typical pay of each fifth of renters against a basic month' :
        'The poorest ' + ord[shortK] + ' of renters earn' + (shortK === 1 ? 's' : '') + ' less than one adult needs for the basics';
      const mid = pay[2];
      const midNote = mid < A ? 'In the middle fifth, even a renter living alone cannot cover the basics.' : mid < Fm ? 'In the middle fifth, a renter living alone can cover the basics. A family of four cannot.' : 'In the middle fifth, a family of four can cover the basics.';
      const s1r = [0, 2, 4].map(i => ({label: F.names[i], pay: F.b[i].pay - F.a[i].pay, rent: F.b[i].rent - F.a[i].rent}));
      const midAhead = s1r[1].pay >= s1r[1].rent;

      const bridge = 'The chart above asks whether pay covers a basic month. The chart below asks whether the pay raise kept up with the rent rise. ' +
        (midAhead ? 'The middle fifth’s raise kept up, ' + (mid < Fm ? 'but its pay is still short for a family of four.' : mid < A ? 'but its pay is still short for one adult.' : 'and its pay covers a basic month.') :
          'The middle fifth’s raise did not keep up with its rent rise.');
      const poorBehind = s1r[0].rent > s1r[0].pay, richAhead = s1r[2].pay >= 2 * s1r[2].rent;
      const t5 = (poorBehind ? 'Rent rose more than pay for the poorest renters.' : 'Pay rose more than rent for the poorest renters.') + (richAhead ? ' For the richest, pay rose far more than rent.' : '');

      const lede = poorBehind && shortK > 0 ? 'Many renters already earn less than a basic month costs. For the poorest, rent rose ' + money(s1r[0].rent - s1r[0].pay) + ' more than pay, so they fell further behind.' :
        shortK > 0 ? 'Many renters already earn less than a basic month costs.' : '';
      const top4 = Math.max(...pay), top5 = Math.max(...s1r.flatMap(r => [r.pay, r.rent]));
      const factor = window.ATLAS_RENTER_GROUPS?.factor2019to2024;
      s5 = {head, county, usLine: us ? '' : say(US_LINE), lede: say(lede),
        fig4: {title: say(title(t4)), line: say(B.line),
          sub: say('A basic month is what a household must earn before tax to pay for the basics and its taxes. ' + (us ? 'It is ' : 'For the United States, it is ') + money(A) + ' for one adult and ' + money(Fm) + ' for a family of four (two adults, two children) ' + B.fam.tail + '. Bars show typical monthly household pay before tax in ' + F.y1 + ', by fifth of renters.'),
          key: say('Typical pay'), heads: [say('Pay against a basic month'), say('One adult'), say(B.fam.head)], fam: B.fam, top: top4, A, Fm,
          rows: F.names.map((n, i) => ({label: say(n), pay: pay[i], payText: say(money(pay[i])),
            boxes: [[A, 'adult'], [Fm, 'family']].map(([b, k]) => ({kind: k, gap: pay[i] - b, text: say(money(Math.abs(pay[i] - b)) + (pay[i] - b >= 0 ? ' over' : ' short'))}))})),
          notes: [say(midNote), say('The basics are ' + B.what + '. ' + (B.careLine ? B.careLine + ' ' : '') + 'The budget is for ' + B.where + '. ' + B.caveat)], src: say('Sources: Census Bureau survey records; ' + B.sourceShort + '.')},
        bridge: say(bridge),
        fig5: {title: say(title(t5)), sub: say('How much typical monthly pay and monthly rent went up from ' + F.y0 + ' to ' + F.y1 + ', in dollars as paid.'),
          key: [say('Pay went up'), say('Rent went up')], head: say('Raise left after the rent rise'), top: top5,
          rows: s1r.map(r => ({...r, labelText: say(r.label), payText: say('+' + money(r.pay)), rentText: say('+' + money(r.rent)), gap: r.pay - r.rent,
            boxText: say(money(Math.abs(r.pay - r.rent)) + (r.pay - r.rent >= 0 ? ' ahead' : ' short'))})),
          note: say((finite(factor) ? 'Prices in general also rose, by about ' + half(100 * (factor - 1)) + '% over these years. ' : '') + 'The poorest renters’ reported incomes are less reliable.'),
          src: say('Source: Census Bureau survey records, renters who pay rent in money, ' + F.y0 + ' and ' + F.y1 + '.')},
        basic: B};
    }

    const Wd = window.ATLAS_RENTER_FIFTHS?.wealth;
    let s6 = null;
    if (Wd) {
      const r = Wd.owner / Wd.renter, tens = Math.floor(r / 10) * 10;
      const k = v => v >= 100000 ? '$' + (half(v / 1000) * 1000).toLocaleString('en-US') : v >= 10000 ? '$' + (half(v / 100) * 100).toLocaleString('en-US') : '$' + (half(v / 50) * 50).toLocaleString('en-US');
      s6 = {head: say('Renters also own far less than homeowners'), usLine: us ? '' : say(US_LINE),
        title: say(title('The typical homeowner owns more than ' + tens + ' times what the typical renter owns')),
        sub: say('Net worth of the middle family in each group, ' + Wd.year + '. Renters include people who live rent free.'), top: Wd.owner,
        rows: [['Typical homeowner', Wd.owner], ['Typical renter', Wd.renter], ['Typical renter, not counting the car', Wd.renterNoCar]].map(([l, v]) => ({label: say(l), value: v, text: say(k(v))})),
        notes: Wd.renterNoCar < Wd.renter / 2 ? [say('Most of what the typical renter owns is a car. A home tends to rise in value. A car loses value.')] : [],
        src: say('Source: Federal Reserve, Survey of Consumer Finances, ' + Wd.year + '. The last bar leaves out the car’s value after car loans.')};
    }
    return {place: p, us, standIn, s1, s2, s3, s4, s5, s6, texts: T};
  }


  const bar = (frac, text, color, res, light = false) => '<div class="bar' + (light ? ' lt' : '') + '"><i style="width:calc((100% - ' + res + 'px) * ' + Math.max(frac, 0).toFixed(4) + ');background:' + color + '"></i><b>' + esc(text) + '</b></div>';
  function chart(rows, o = {}) {
    const cls = 'ch' + (o.small ? ' small' : '') + (o.nobox ? ' nobox' : '');
    let h = '<div class="' + cls + '" style="--res:' + (o.res || 64) + 'px;--lab:' + (o.lab || 118) + 'px;--box:' + (o.box || 96) + 'px;--pbox:' + (o.pbox || 150) + 'px">';
    if (o.key) h += '<div class="ckey">' + o.key.map(([t, c]) => '<span><i style="background:' + c + '"></i>' + esc(t) + '</span>').join('') + (o.keynote ? '<em>' + esc(o.keynote) + '</em>' : '') + '</div>';
    if (o.heads) h += '<div class="chead"><span></span><span></span><span class="bh c' + o.heads.length + '">' + (o.headsTop ? '<span class="top">' + esc(o.headsTop) + '</span>' : '') + o.heads.map(x => '<span>' + esc(x) + '</span>').join('') + '</span></div>';
    for (const r of rows) {
      h += '<div class="crow ' + (r.cls || '') + '"><div class="cl">' + esc(r.label) + '</div><div class="cb">' + r.bars.map(b => bar(b[0], b[1], b[2], o.res || 64, b[3])).join('') + '</div>' +

        '<div class="boxes">' + (r.boxes || []).map(b => '<span class="box ' + (b[1] || '') + ((b[2] || '').length > 34 ? ' two' : '') + '"><span class="bp">' + esc(b[2] || '') + '</span>' + esc(b[0]) + '</span>').join('') + '</div></div>';
    }
    return h + '</div>';
  }
  const cap = (id, title, sub, extra = '') => '<figure class="fig" id="' + id + '"><figcaption><span class="ft">' + esc(title) + '</span>' + extra + (sub ? '<span class="fs">' + esc(sub) + '</span>' : '') + '</figcaption>';
  const notes = (l, c = 'note') => l.filter(Boolean).map(t => '<p class="' + c + '">' + esc(t) + '</p>').join('');
  const usLine = t => t ? '<p class="us-line">' + esc(t) + '</p>' : '';
  const ADULT = 'One adult’s basic month: ';
  function html(m, account) {
    const s1 = m.s1, s2 = m.s2;
    let h = '<div class="rent-page" data-place="' + esc(m.place.id) + '"' + (m.standIn ? ' data-stand-in="1"' : '') + '>';
    h += '<section class="rp-s1" data-sec="1"><p class="answer">' + esc(s1.answer.join(' ')) + (s1.margin ? ' <small class="margin">' + esc(s1.margin) + '</small>' : '') + '</p><p class="lede">' + esc(s1.lede) + '</p>';
    if (s1.fig) {
      const f = s1.fig;
      h += cap('fig1', f.title, '', f.area ? '<span class="fs area-line">' + esc(f.area) + '</span>' : '') + chart(f.rows.map(r => ({label: r.labelText, bars: [[r.then / 100, r.thenText, C_THEN, true], [r.now / 100, r.nowText, C_NOW]],
        boxes: [[r.boxText, '', '']]})), {key: [[f.key[0], C_THEN], [f.key[1], C_NOW]], small: true, res: 28, box: 112, pbox: 130, keynote: f.keynote}) + '</figure>';
    }
    h += '</section><section class="rp-s2" data-sec="2"><h2 class="sec" id="s2">' + esc(s2.head) + '</h2><p class="body">' + esc(s2.sentences.join(' ')) + '</p>' + (s2.sentences2.length ? '<p class="body">' + esc(s2.sentences2.join(' ')) + '</p>' : '') + '</section>';
    if (m.s3) {
      const s = m.s3;
      h += '<section class="rp-s3" data-sec="3"><h2 class="sec" id="s3">' + esc(s.head) + '</h2>' + usLine(s.usLine) + cap('fig2', s.title, s.sub) +
        chart(s.rows.map(r => ({label: r.label, bars: [[r.then / 100, r.thenText, C_THEN, true], [r.now / 100, r.nowText, C_NOW]], boxes: [[r.boxText, r.short ? 'short' : '', '']]})),
          {key: [[s.key[0], C_THEN], [s.key[1], C_NOW]], res: 60, box: 112, pbox: 130}) + notes(s.notes) + notes([s.src], 'src') + '</figure></section>';
    }
    if (m.s4) {
      const s = m.s4;
      h += '<section class="rp-s4" data-sec="4"><h2 class="sec" id="s3b">' + esc(s.head) + '</h2>' + cap('fig3', s.title, s.sub) +
        chart(s.rows.map(r => ({label: r.labelText, cls: r.cls, bars: [[r.r19 / s.top, r.thenText, C_THEN, true], [r.r24 / s.top, r.nowText, C_NOW]], boxes: [[r.boxText, '', '']]})),
          {key: [[s.key[0], C_THEN], [s.key[1], C_NOW]], res: 56, lab: 128, box: 112, pbox: 128}) + notes([s.note]) + notes([s.src], 'src') + '</figure></section>';
    }
    if (m.s5) {
      const s = m.s5, f4 = s.fig4, f5 = s.fig5, c = s.county;
      h += '<section class="rp-s5" data-sec="5"><h2 class="sec" id="s4">' + esc(s.head) + '</h2>';
      if (c) h += cap('fig4c', c.title, c.sub) + chart([{label: c.label, cls: 'here', bars: [[c.inc / Math.max(c.inc, c.Fm), c.barText, C_PAY]],
        boxes: c.boxes.map(b => [b.text, b.gap < 0 ? 'short' : '', b.kind === 'adult' ? ADULT : c.fam.prefix])}], {key: [['Typical pay', C_PAY]], heads: c.heads, headsTop: 'Pay against a basic month', res: 66, lab: 112, box: 184, pbox: 290}) + notes([c.note]) + '</figure>';
      h += usLine(s.usLine) + (s.lede ? '<p class="body">' + esc(s.lede) + '</p>' : '') + '<div id="pair">' +
        cap('fig4', f4.title, f4.sub, '<span class="srcline" id="budget-source">' + esc(f4.line) + '</span>') +
        chart(f4.rows.map(r => ({label: r.label, bars: [[r.pay / f4.top, r.payText, C_PAY]], boxes: r.boxes.map(b => [b.text, b.gap < 0 ? 'short' : '', b.kind === 'adult' ? ADULT : f4.fam.prefix])})),
          {key: [[f4.key, C_PAY]], heads: f4.heads.slice(1), headsTop: f4.heads[0], res: 66, lab: 112, box: 184, pbox: 290}) + notes(f4.notes) + notes([f4.src], 'src') + '</figure>' +
        '<p class="bridge" id="bridge">' + esc(s.bridge) + '</p>' + cap('fig5', f5.title, f5.sub) +
        chart(f5.rows.map(r => ({label: r.labelText, bars: [[r.pay / f5.top, r.payText, C_PAY], [r.rent / f5.top, r.rentText, C_RENT]], boxes: [[r.boxText, r.gap < 0 ? 'short' : '', 'Raise left after rent rise: ']]})),
          {key: [[f5.key[0], C_PAY], [f5.key[1], C_RENT]], heads: [f5.head], res: 58, box: 104, pbox: 270}) + notes([f5.note]) + notes([f5.src], 'src') + '</figure></div></section>';
    }
    if (m.s6) {
      const s = m.s6;
      h += '<section class="rp-s6" data-sec="6"><h2 class="sec" id="s5">' + esc(s.head) + '</h2>' + usLine(s.usLine) + cap('fig6', s.title, s.sub) +
        chart(s.rows.map(r => ({label: r.label, bars: [[r.value / s.top, r.text, C_NOW]]})), {res: 70, lab: 150, nobox: true}) + notes(s.notes) + notes([s.src], 'src') + '</figure></section>';
    }
    return h + '</div>';
  }

  function sourceNotes() {
    const PL = places(), F = window.ATLAS_RENTER_FIFTHS, B = basicMonth(), out = [];
    if (PL) {
      const line = r => r.name + ': ' + money(r.r19) + ' to ' + money(r.r24) + ', +' + money(r.rise) + ' a month.';
      out.push({head: 'The counties in "It varies a lot by place"', lines: ['Counties with at least 10,000 renter households, whose typical rent has a margin of 30% of the figure or less in both periods, and whose borders did not change. ' + PL.n + ' counties pass.',
        'Typical rent is the middle gross rent (table B25064), 2015 to 2019 in 2019 dollars and 2020 to 2024 in 2024 dollars, as paid.',
        'The ten counties where rent rose most:', ...PL.most.rows.map(line), 'The ten counties where rent rose least:', ...PL.least.rows.map(line),
        'The share paying 30% or more by county uses ' + PL.nShare + ' counties: at least 10,000 renter households counted and a 90% margin of 10 or less in both periods.']});
    }
    if (F) out.push({head: 'How the fifths are made', lines: [F.fifths.how, 'Renter households are those paying cash rent with household income above zero. Each survey year is split on its own.',
      'Of every $100 is the typical household’s rent and utilities divided by its income. Money left after rent is in 2024 dollars. Pay and rent rises are in dollars as paid.',
      'Source: ' + F.fifths.source + '. File: data/renter-fifths.js.']},
      {head: 'Caution on the poorest fifth', lines: [F.fifths.caution]},
      {head: 'Renter and homeowner wealth', lines: [F.wealth.who, 'The typical renter without the car: ' + F.wealth.noCar, 'Source: ' + F.wealth.source + '.'], url: F.wealth.sourceUrl});
    if (B) out.push({head: 'The basic month', lines: [B.method, 'One adult: ' + placeName(B.adultCounty) + '. Family of four (two adults, two children), ' + B.fam.tail + ': ' + placeName(B.familyCounty) + '.']});
    return out;
  }
  window.ATLAS_RENT_PAGE = {model, html, basicMonth, places, sourceNotes, US_LINE};
})();
