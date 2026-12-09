(() => {
  'use strict';
  const data = () => window.ATLAS_RENTER_GROUPS, rules = () => window.ATLAS_RENTER_GROUP_RULES, M = () => window.ATLAS_MEASURES;
  const finite = Number.isFinite;
  const half = x => Math.floor(x + 0.5);
  const sign = x => !x ? 0 : x > 0 ? 1 : -1;
  const real = (d, m) => finite(d) && finite(m) && Math.abs(d) > m;

  const NAMES = ['all renters', 'renters earning under $50,000', 'renters earning $50,000 to $74,999', 'renters earning $75,000 or more'];
  const ROWS = ['All renters', 'Earning under $50,000', 'Earning $50,000 to $74,999', 'Earning $75,000 or more'];
  const BAND = {1: 'under50', 2: '3', 3: '4'};

  const KINDS = [[' County', 'counties'], [' city', 'cities'], [' Parish', 'parishes'], [' City and Borough', 'boroughs'], [' Borough', 'boroughs'],
    [' Census Area', 'census areas'], [' Municipality', 'municipalities'], [' Municipio', 'municipios'], [' Planning Region', 'planning regions']];
  const plural = a => {
    const names = (a.countyNames || []).map(n => String(n).split(', ')[0]);
    const kinds = KINDS.filter(([end]) => names.some(n => n.endsWith(end) && !(end === ' Borough' && n.endsWith(' City and Borough')))).map(([, k]) => k);
    return [...new Set(kinds)].join(' and ') || 'counties';
  };


  function areaFor(p) {
    const d = data();
    if (!d || !p) return null;
    const id = p.id === 'US' ? 'US' : String(p.id).length === 2 ? p.id : d.counties[p.id];
    return id && d.areas[id] ? {id, ...d.areas[id]} : null;
  }
  const shortCounty = name => String(name).split(', ')[0].replace(/ (County|Parish|Borough|Census Area|Municipality|City and Borough|Planning Region|Municipio)$/, '');
  const listWords = (xs, w = 'and') => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' ' + w + ' ' + xs.at(-1);

  function groupWords(a) {
    const rows = window.ATLAS_RENT_RECEIPTS?.series?.places || {};
    const stateName = M().pinPhrase({id:a.state}, 'name');
    const named = a.counties.map((id, i) => ({id, name:shortCounty(a.countyNames[i] || rows[id]?.name || id), den:rows[id]?.denominator || 0}));
    const n = named.length, kind = plural(a);
    if (n <= 3) return {short:n + ' ' + kind + ' together: ' + listWords(named.map(x => x.name)), place:listWords(named.map(x => x.name)) + ', ' + stateName, n,
      full:named.map(x => x.name)};
    const top = [...named].sort((x, y) => y.den - x.den || (x.name < y.name ? -1 : 1)).slice(0, 3).map(x => x.name);
    return {short:n + ' ' + kind + ' in ' + stateName + ' together, including ' + listWords(top), place:n + ' ' + kind + ' in ' + stateName, n,
      full:named.map(x => x.name).sort()};
  }

  function areaPlace(p) {
    const a = areaFor(p);
    if (!a) return null;
    if (a.kind === 'countyGroup') { const g = groupWords(a); return {id:a.id, name:g.place, short:g.place, prose:'these ' + g.n + ' ' + plural(a), members:a.counties, group:true}; }
    return {id:a.id, name:a.id === 'US' ? 'United States' : M().pinPhrase({id:a.id}, 'name'), members:a.counties || null, group:false};
  }


  const local = id => window.ATLAS_RENT_RECEIPTS?.local?.places?.[id] || null;
  const shareOf = r => r && r.den > 0 ? 100 * r.num / r.den : null;
  const boxOk = r => !!r && r.den > 0 && finite(r.pct) && finite(r.moe) && r.moe <= 10;

  function publishedPair(id) {
    const o = local(id)?.overall;
    if (!o || o.length !== 2 || !o.every(r => r && r.den > 0 && finite(r.moe) && r.moe <= 10)) return null;
    return o.map(r => ({share:shareOf(r), moe:r.moe}));
  }

  function bands(id) {
    const l = local(id);
    if (!l) return {};
    const pick = r => boxOk(r) ? {share:shareOf(r), moe:r.moe, num:r.num, den:r.den} : null;
    return {under50:pick(l.under50?.[1]), 3:pick(l.rent?.[1]?.[3]), 4:pick(l.rent?.[1]?.[4]), atLeast50:pick(l.atLeast50?.[1])};
  }

  function strip(id) {
    const b = bands(id);
    return b.under50 && b[3] && b[4] ? 'four' : b.under50 && b.atLeast50 ? 'three' : 'one';
  }

  function rentChange(id) {
    const P = window.ATLAS_HOUSING_COST_DATA?.periods, a = P?.p2019?.[id], b = P?.p2024?.[id];
    const x0 = a?.[0], m0 = a?.[1], x1 = b?.[0], m1 = b?.[1];
    if (![x0, m0, x1, m1].every(finite) || x0 <= 0 || x1 <= 0 || m0 > .3 * x0 || m1 > .3 * x1) return null;
    return {value:100 * (x1 / x0 - 1), moe:100 * (x1 / x0) * Math.hypot(m1 / x1, m0 / x0)};
  }
  const prices = () => { const c = window.ATLAS_LOCAL_CONTEXT?.earningsConversion; return c && finite(c['2019']) && finite(c['2024']) ? 100 * (c['2019'] / c['2024'] - 1) : null; };

  function rentLine(id, where) {
    const c = rentChange(id), pr = prices();
    if (!c || !finite(pr)) return null;
    const p = 'Prices in general rose ' + half(pr) + '%.';
    if (!real(c.value, c.moe)) return 'The typical rent' + where + ' changed little over the same years. ' + p;
    return 'The typical rent' + where + ' ' + (c.value > 0 ? 'rose ' : 'fell ') + Math.abs(half(c.value)) + '% over the same years. ' + p;
  }


  function outcome(a, k) {
    const R = rules(), r0 = a.p[0].groups[k], r1 = a.p[1].groups[k];
    if (!(R.shareUsable(r0[0], r0[4]) && R.shareUsable(r1[0], r1[4]))) return null;
    return R.groupOutcome(r0[0], r0[4], r1[0], r1[4], a.change[k][2], a.change[k][3], a.robust[k][3]);
  }

  const covered = a => !!a && outcome(a, 1) !== null && (outcome(a, 2) !== null || outcome(a, 3) !== null);


  const usableRow = r => !r.few && r.outcome !== 'uncertain';
  const ownCovered = (a, id) => covered(a) && usableRow(groupRow(a, 1, id)) && (usableRow(groupRow(a, 2, id)) || usableRow(groupRow(a, 3, id)));

  const propMoe = (n, nm, t, tm) => { const p = n / t, inner = nm * nm - p * p * tm * tm; return 100 * Math.sqrt(inner >= 0 ? inner : nm * nm + p * p * tm * tm) / t; };
  function mixFacts(a) {
    const sh = [0, 1].map(per => { const g = a.p[per].groups, t = g[0][1], tm = g[0][2]; return Object.fromEntries([1, 3].map(k => [k, [100 * g[k][1] / t, propMoe(g[k][1], g[k][2], t, tm)]])); });
    const moved = k => real(sh[1][k][0] - sh[0][k][0], Math.hypot(sh[0][k][1], sh[1][k][1])) ? sign(sh[1][k][0] - sh[0][k][0]) : 0;
    const lowDir = real(a.change[1][0], a.change[1][1]) ? sign(a.change[1][0]) : 0, hiCount = real(a.change[3][0], a.change[3][1]) ? sign(a.change[3][0]) : 0;
    const dc = a.decomp, mix = real(dc.mix[0], dc.mix[1]) ? sign(dc.mix[0]) : 0, within = real(dc.within[0], dc.within[1]) ? sign(dc.within[0]) : 0;


    return {hiShare:moved(3), loShare:moved(1), lowDir, hiCount, mix, within, mixValue:dc.mix[0], whole:dc.change[0],
      higher:moved(3) > 0 && lowDir <= 0, lower:moved(1) > 0 && hiCount <= 0};
  }
  const roundCount = n => n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : (n >= 1e4 ? half(n / 1000) * 1000 : n >= 1000 ? half(n / 100) * 100 : half(n / 10) * 10).toLocaleString('en-US');



  function lowCount(id, a) {
    const from = a.p[0].groups[1][1], to = a.p[1].groups[1][1], ok = real(a.change[1][0], a.change[1][1]);
    return {from, to, dir:ok ? sign(a.change[1][0]) : 0, shown:ok && roundCount(to) !== roundCount(from)};
  }


  const sizeWords = (n, up) => (n === 0 ? 'less than 1' : Math.abs(n)) + ' ' + (up ? 'more' : 'fewer');

  const about = n => n <= 0 ? 'almost none' : n >= 100 ? 'nearly all' : 'about ' + n + ' in 100';
  function groupRow(a, k, id) {
    const o = outcome(a, k);
    if (o === null) return {k, label:ROWS[k], few:true, text:'too few survey records to say'};
    const b = id ? bands(id)[BAND[k]] : null, L = b ? half(b.share) : half(a.p[1].groups[k][3]), n = rules().inEvery100(a.change[k][2]);
    const src = b ? 'published' : 'sample', measured = a.p[0].groups[k][3];



    if (o !== 'no clear change' && n !== 0 && (L - n < 0 || Math.abs(L - n - measured) > 1)) return {k, label:ROWS[k], one:L, outcome:'uncertain', src, text:about(L) + ' now, change too uncertain to show'};
    if (o === 'no clear change') return {k, label:ROWS[k], one:L, outcome:o, src, text:about(L) + ' now, no clear change'};
    if (n === 0) return {k, label:ROWS[k], one:L, n:0, outcome:o, src, text:about(L) + ' now, ' + sizeWords(0, o === 'rose')};
    return {k, label:ROWS[k], E:L - n, L, n, outcome:o, src, size:sizeWords(n, o === 'rose')};
  }
  function allRow(pair, label = 'All renters') {
    const [x, y] = pair, E = half(x.share), L = half(y.share), m = Math.hypot(x.moe, y.moe);
    if (!real(y.share - x.share, m)) return {k:0, label, one:L, outcome:'no clear change', margin:m, text:about(L) + ' now, no clear change'};
    const o = y.share > x.share ? 'rose' : 'fell';
    if (E === L) return {k:0, label, one:L, n:0, outcome:o, margin:m, text:about(L) + ' now, ' + sizeWords(0, o === 'rose')};
    return {k:0, label, E, L, n:L - E, outcome:o, margin:m, size:sizeWords(L - E, o === 'rose')};
  }

  const rowText = r => r.few || r.one !== undefined ? r.label + ' ' + r.text : r.label + ' ' + r.E + ' then ' + r.L + ', ' + r.size;
  function groupPublished(a) {
    const p = a.published;
    if (!p?.[0] || !p[1] || !finite(p[0][3]) || !finite(p[1][3]) || p[0][3] > 10 || p[1][3] > 10) return null;
    return p.map(r => ({share:100 * r[0] / r[1], moe:r[3]}));
  }


  const groupName = k => NAMES[k].replace('renters earning ', '');



  function rowsTitle(rows, D) {
    const g = rows.filter(r => r.k && !r.few && r.outcome !== 'uncertain'), up = g.filter(r => r.outcome === 'rose').map(r => r.k), down = g.filter(r => r.outcome === 'fell').map(r => r.k);
    const all3 = g.length === 3, list = (ks, w = 'and') => listWords(ks.map(k => 'for renters earning ' + groupName(k)), w), nc = g.filter(r => r.outcome === 'no clear change');
    if (up.length && down.length) return 'The share paying 30% or more rose ' + list(up) + (up.length > 1 ? ',' : '') + ' and fell ' + list(down);
    if (up.length || down.length) {
      const ks = up.length ? up : down, verb = up.length ? 'rose' : 'fell', gd = up.length ? 1 : -1;
      return 'The share paying 30% or more ' + verb + (all3 && ks.length === 3 ? ' at every income level' : ' ' + list(ks)) +
        (D !== gd ? ', though the overall share ' + (D === 0 ? 'did not clearly change' : D > 0 ? 'rose' : 'fell') : '');
    }
    if (!nc.length) return 'The survey cannot compare the income groups here' + (D ? ', though the overall share ' + (D > 0 ? 'rose' : 'fell') : '');
    return (all3 && nc.length === 3 ? 'No clear change at any income level' : 'No clear change ' + list(nc.map(r => r.k), 'or')) +
      (D ? ', though the overall share ' + (D > 0 ? 'rose' : 'fell') : '');
  }
  function mostMoved(a, rows, D) {
    const want = D > 0 ? 'rose' : 'fell', g = rows.filter(r => r.k && !r.few);
    const moved = g.filter(r => r.outcome === want).map(r => r.k).sort((x, y) => Math.abs(a.change[y][2]) - Math.abs(a.change[x][2]));
    if (!moved.length) return null;
    const t = moved[0];
    return g.every(r => r.k === t || Math.abs(a.change[t][2]) - Math.abs(a.change[r.k][2]) > Math.hypot(a.change[t][3], a.change[r.k][3])) ? t : null;
  }

  function longView(id, rows) {
    const h = window.ATLAS_RENTER_GROUPS_HISTORY?.places?.[id], r = rows.find(x => x.k === 2 && !x.few), R = rules();
    if (!h || !r) return null;
    const a = h.p[0][2], b = h.p[3][2];
    if (!(R.shareUsable(a[0], a[4]) && R.shareUsable(b[0], b[4])) || !real(b[3] - a[3], Math.hypot(a[4], b[4]))) return null;
    const L = r.L ?? r.one, E = L - R.inEvery100(b[3] - a[3]);

    if (Math.abs(E - a[3]) > 1) return null;
    return 'For renters earning $50,000 to $74,999, it was ' + E + ' in 100 in 2005 to 2009. It is ' + L + ' in 100 now.';
  }




  function mixSplit(a) {
    const g0 = a.p[0].groups, g1 = a.p[1].groups, w = (g, k) => g[k][1] / g[0][1];
    let first = 0, after = 0;
    for (const k of [1, 2, 3]) { const dw = w(g1, k) - w(g0, k); first += dw * g0[k][3]; after += dw * g1[k][3]; }
    const total = g1[0][3] - g0[0][3];
    return {total, first, after, lower:total ? Math.min(first / total, after / total) : null};
  }
  const partWord = f => f === null ? null : f >= 1 ? 'All' : f >= .9 ? 'Nearly all' : f >= .6 ? 'Most' : f >= .25 ? 'Part' : null;

  const sentencesIn = t => (String(t).match(/[.?!](?=\s|$)/g) || []).length;
  function firstScreen(blocks) {
    let room = 3;
    const keep = [];
    for (const [key, text] of blocks) { const n = sentencesIn(text); if (text && n <= room) { keep.push(key); room -= n; } }
    return keep;
  }



  function ownStory(id, a, where, standIn) {
    const pair = publishedPair(id), all = pair ? allRow(pair) : null;
    const D = !all || all.outcome === 'no clear change' ? 0 : all.outcome === 'rose' ? 1 : -1;
    const rows = [1, 2, 3].map(k => groupRow(a, k, id)).concat(all ? [all] : []);
    const m = mixFacts(a), rc = rentChange(id), rentRose = !!rc && rc.value > rc.moe, here = where, at = where.trim() ? where : ' here';
    const lc = lowCount(id, a), fewerLow = lc.dir < 0 && lc.shown;
    const split = mixSplit(a);
    const part = D && m.mix === D && sign(split.total) === D ? partWord(split.lower) : null;
    const higherWords = m.higher && m.mix < 0, lowerWords = m.lower && m.mix > 0;

    const g = rows.filter(r => r.k && !r.few && r.outcome !== 'uncertain'), dirs = new Set(g.map(r => r.outcome).filter(o => o === 'rose' || o === 'fell'));

    const r1 = g.find(r => r.k === 1), rr = a.u50RentChange;
    const r7Words = rr && finite(rr[0]) ? (!real(rr[0], rr[1]) ? 'Their typical rent did not clearly change after adjusting for prices.' :
      rr[0] > 0 ? 'Their typical rent rose after adjusting for prices.' : 'Their typical rent fell after adjusting for prices.') : null;
    const r7 = r1 && r1.outcome === 'fell' && r1.E !== undefined ? 'Among lower-income renters who still rent' + at + ', the share fell from ' + r1.E + ' to ' + r1.L + ' in 100.' + (r7Words ? ' ' + r7Words : '') : null;

    const moreHi = m.hiCount > 0 && m.hiShare > 0 && m.mix < 0;
    const cause = fewerLow && m.mix < 0 ? 'fewer lower-income renters live' + here : moreHi ? 'more renters' + here + ' now earn $75,000 or more' : null;

    const rowLarger = !!all && D !== 0 && g.some(r => r.E !== undefined && r.outcome === all.outcome && Math.abs(r.n) > Math.abs(all.n || 0));


    const dc = a.decomp, bothWays = m.mix < 0 && m.within > 0 && [split.first, split.after].every(x => x < -dc.mix[1] && split.total - x > dc.within[1]);
    let mixTitle = null;
    if (D < 0 && ['All', 'Nearly all', 'Most'].includes(part) && m.mix < 0 && cause && !rowLarger) mixTitle = 'The overall share fell because ' + cause;
    else if (D === 0 && dirs.size === 1 && dirs.has('rose') && bothWays && cause) mixTitle = 'The overall share did not clearly change because ' + cause;

    if (mixTitle && rentRose && !(r7 && /rent fell/.test(r7))) mixTitle += ', not because rent fell';
    let toward = null;
    if (part && D) toward = m.mix < 0 && higherWords ? 'More of the renters' + here + ' now have higher incomes.' : m.mix < 0 && m.hiShare > 0 ? 'A larger share of the renters' + here + ' now earn $75,000 or more.' :
      m.mix > 0 && lowerWords ? 'More of the renters' + here + ' now have lower incomes.' : m.mix > 0 && m.loShare > 0 ? 'A larger share of the renters' + here + ' now earn under $50,000.' : null;
    const pattern = mixTitle ? 'mix explains the overall share' : part && toward ? 'part of the change from the mix' :
      dirs.has('fell') ? 'fell in a group' : dirs.size === 1 && dirs.has('rose') && g.length === 3 && g.every(r => r.outcome === 'rose') ? 'rose in every group' :
      dirs.has('rose') ? 'rose in some groups' : 'no clear change';
    let title = mixTitle || rowsTitle(rows, D);
    if (standIn) title = 'In ' + where.trim().slice(3) + ', ' + title[0].toLowerCase() + title.slice(1);

    const sent = [], w5 = (D <= 0 && rentRose) || pattern === 'mix explains the overall share';
    if (w5) {
      if (fewerLow) sent.push(['count', 'About ' + roundCount(lc.to) + ' renter households' + here + ' earn under $50,000, down from about ' + roundCount(lc.from) + '.']);
      if (r7) sent.push(['r7', r7]);
      if (D < 0 && part && toward && m.mix < 0) sent.push(['part', toward + ' ' + part + ' of the fall comes from that.']);
      sent.push(['left', 'The survey only counts people who rent' + at + ' now. A household that left because of the rent is not in it.']);
    } else {

      if (D > 0 && m.mix === -D && m.within === D && higherWords && split.first < 0 && split.after < 0) sent.push(['less', 'For all renters it rose less, because more renters' + here + ' now have higher incomes.']);
      else if (part && D && toward) sent.push(['part', toward + ' ' + part + ' of the ' + (D > 0 ? 'rise' : 'fall') + ' comes from that.']);
      if (r7) sent.push(['r7', r7]);
    }

    let w7 = null;
    if (id !== 'US') {
      const b = bands(id)[3], us = bands('US')[3];
      if (b && us && b.share - us.share >= 10 && real(b.share - us.share, Math.hypot(b.moe, us.moe)))
        w7 = 'Rent is heavy' + at + ' even for middle earners. About ' + half(b.share) + ' in 100 renters earning $50,000 to $74,999 pay 30% or more. Across the United States it is ' + half(us.share) + ' in 100.';
    }
    const long = longView(id, rows);


    const order = w5 ? ['count', 'left', 'part', 'r7'] : ['less', 'part', 'r7'];
    const blocks = order.map(k => sent.find(x => x[0] === k)).filter(Boolean).concat([['long', long], ['w7', w7]].filter(x => x[1]));
    const first = firstScreen(blocks);

    let phone = title + '.' + ((D < 0 || dirs.has('fell') || pattern === 'mix explains the overall share') && rentRose ? ' ' + rentLine(id, where) : '');
    if (pattern !== 'mix explains the overall share' && g.length === 3 && g.every(r => r.outcome === 'rose')) {
      const t = mostMoved(a, rows, 1), r = g.find(x => x.k === t);
      phone = (standIn ? 'In ' + where.trim().slice(3) + ', the' : 'The') + ' share paying that much rose at every income level.' + (t && r?.E !== undefined ? ' It rose most for ' + NAMES[t] + ': ' + r.E + ' in 100 then, ' + r.L + ' in 100 now.' : '');
    }
    return {family:'own', covered:true, pattern, title, rows, rent:rentLine(id, where), sentences:sent, longView:long, w7, first, phone, D, mix:m, split, part, lowCount:lc};
  }

  function whyNot(p, a, split, uncertain) {
    const name = String(M().pinPhrase(p, 'short')).split(', ')[0];
    if (uncertain) return 'The survey’s household records and its published table disagree too much here to compare income groups.';
    if (!split) return 'The survey reaches too few renters here to split them by income.';
    if (String(p.id).startsWith('72')) return 'The survey’s household records for Puerto Rico are not part of this comparison.';
    if (a && a.id !== p.id && covered(a)) return 'The survey cannot compare income groups for ' + name + ' alone.';
    if (a && a.id !== p.id) return 'The survey has too few household records here, even with nearby areas, to compare income groups between the two periods.';
    return 'The survey has too few household records here to compare income groups between the two periods.';
  }


  function widerStory(p, a, standIn = false, uncertain = false) {

    const here = standIn ? ' in ' + M().pinPhrase(p, 'for') : ' here';
    const pair = publishedPair(p.id), name = String(M().pinPhrase(p, 'short')).split(', ')[0], split = strip(p.id) !== 'one';
    const rows = [], sent = [];
    let title;
    if (pair) {
      const r = allRow(pair, 'All renters in ' + name);
      rows.push(r);


      title = r.outcome === 'fell' ? 'The survey cannot say whether rent got easier to pay' + here : r.outcome === 'rose' ? 'The share rose' + here + ', but the survey cannot say for which renters' : 'No clear change' + here;
      const m = half(r.margin);

      if (r.outcome === 'no clear change' && half(pair[0].share) !== half(pair[1].share))
        sent.push(['margin', 'The survey’s margin here is about ' + m + ' in 100 either way, so it cannot tell ' + earlierWords() + ' and ' + laterWords() + ' apart.']);
      else if (r.outcome !== 'no clear change') sent.push(['margin', 'The ' + (r.outcome === 'fell' ? 'fall' : 'rise') + ' is larger than the survey’s margin of about ' + m + ' in 100.']);
      sent.push(['reason', whyNot(p, a, split, uncertain)]);
      if (r.outcome !== 'no clear change') sent.push(['so', r.outcome === 'fell' ? 'So it cannot tell whether rent got easier to pay or whether the renters living' + here + ' changed.' : 'So it cannot tell which renters the rise came from.']);
    } else {
      title = 'The survey cannot say how this changed here';
      sent.push(['margin', 'Its margin here is too wide in one of the two periods to compare them.']);
    }
    let table = null;
    if (a && covered(a) && a.id !== p.id) {
      const gp = groupPublished(a), trows = [1, 2, 3].map(k => groupRow(a, k, null)).concat(gp ? [allRow(gp)] : []);
      const st = a.state || a.id, stName = M().pinPhrase({id:st}, 'name');

      const head = a.kind === 'countyGroup' ? name + ' is one of ' + a.counties.length + ' ' + stName + ' ' + plural(a) + ' the survey groups together. For the ' + a.counties.length + ' together:' :
        'The survey’s household records here cover all of ' + M().pinPhrase({id:st}, 'for') + ' together. For ' + M().pinPhrase({id:st}, 'for') + ' as a whole:';

      const own = rows[0], wide = gp ? trows.at(-1) : null;
      const contra = own && wide && own.outcome !== 'no clear change' && wide.outcome !== own.outcome ? 'These are different areas, so their changes can differ.' : null;
      table = {head, rows:trows, contra};
    }
    const pattern = String(p.id).startsWith('72') ? 'not covered (Puerto Rico)' : !a ? 'not covered (Puerto Rico)' : uncertain ? 'groups too uncertain' :
      a.id === p.id ? 'not covered (county alone)' : !covered(a) ? 'not covered (wider area)' : !split ? 'overall-only county' : 'county group';


    const fell = rows[0]?.outcome === 'fell', rl = rentLine(p.id, here);
    const phone = title + '.' + (fell && rl ? ' ' + rl : '');
    const first = fell ? ['reason'] : firstScreen([...sent, ['table', table ? table.head + (table.contra ? ' ' + table.contra : '') : null]]);
    return {family:'wider', covered:false, pattern, title, rows, rent:rl, sentences:sent, table, split, phone, longView:null, w7:null, first, firstRows:!fell};
  }
  const earlierWords = () => M().periodPhrase('renter-groups.share30', {surveyPeriod:0}, 'words');
  const laterWords = () => M().periodPhrase('renter-groups.share30', {surveyPeriod:1}, 'words');


  function story(p, standIn = false) {
    const a = areaFor(p);
    const C = data()?.counties || {};

    const alone = a && (a.id === p.id || (String(a.id).length === 2 && p.kind === 'county' && Object.entries(C).filter(([c, x]) => x === a.id && window.ATLAS_SERIES?.places?.[c]).map(([c]) => c).join() === p.id));
    const mine = (p.kind !== 'county' || alone) && covered(a);
    const s = mine && ownCovered(a, p.id) ? ownStory(p.id, a, p.id === 'US' ? '' : standIn ? ' in ' + M().pinPhrase(p, 'for') : ' here', standIn) : widerStory(p, a, standIn, mine);
    s.area = a?.id || null;
    s.heads = [earlierWords(), laterWords()];
    s.note = 'Out of every 100 renters in each income group.';

    s.dollars = 'Incomes are adjusted for rising prices, so each group means the same thing in both periods.';
    s.time = timeParts(p, a, s);
    return s;
  }


  function timeParts(p, a, s) {
    if (!a || !covered(a)) return null;
    const R = rules(), x = a.p, earlier = earlierWords();
    const gap = x.map(v => ({value:v.gap[0], moe:v.gap[1], usable:R.medianGapUsable(v.gap[0], v.gap[1])}));
    const dollarsK = n => '$' + (Math.floor(Math.abs(n) / 1000 + 0.5) * 1000).toLocaleString('en-US');
    const [g0, g1] = gap, kind = p.id === 'US' ? 'country' : p.kind === 'state' ? 'state' : M().kindWord(p);


    const own = s.family === 'own';
    const areaIn = own ? (p.id === 'US' ? '' : ' here') : a.kind === 'countyGroup' ? ' in these ' + a.counties.length + ' ' + plural(a) : ' in ' + M().pinPhrase({id:a.id}, 'for');
    const movers = own && g1.usable ? ['Renters who moved into their home in the last five years earn ' + (half(Math.abs(g1.value) / 1000) === 0 ? 'less than $1,000' : 'about ' + dollarsK(g1.value)) + ' ' + (g1.value > 0 ? 'more' : 'less') + ' than renters who were already there.',
      !g0.usable ? 'In ' + earlier + ' there was no clear gap.' : sign(g0.value) === sign(g1.value) ? 'In ' + earlier + ' the gap was about ' + dollarsK(g0.value) + '.' : 'In ' + earlier + ', they earned about ' + dollarsK(g0.value) + ' ' + (g0.value > 0 ? 'more' : 'less') + '.',
      'This is when they moved into the home, not into the ' + kind + '.'] : null;
    const lc = lowCount(own ? p.id : null, a), where = areaIn;

    const count = lc.shown ? 'About ' + roundCount(lc.to) + ' renter households' + where + ' earn under $50,000 a year, ' + (lc.dir < 0 ? 'down' : 'up') + ' from about ' + roundCount(lc.from) + ' in ' + earlier + '.' : null;
    const robust = [1, 2, 3].filter(k => outcome(a, k) && outcome(a, k) !== 'no clear change' && Math.abs(a.robust[k][3]) > a.robust[k][4] && R.inEvery100(a.robust[k][3]) !== R.inEvery100(a.change[k][2]))
      .map(k => 'Using only 2022 to 2024: ' + sizeWords(R.inEvery100(a.robust[k][3]), a.robust[k][3] > 0).replace(/^(\d)/, 'about $1') + ' in every 100 for ' + NAMES[k] + (own ? '' : areaIn) + '.');
    const caveats = ['These numbers come from the survey’s household records and its published tables.', 'For each income group, the earlier figure is the later one less the change in the survey’s household records, shown only when it is within 1 in 100 of what those records measure.',
      'Incomes in 2020 and 2021 were unusual because of the pandemic.', ...robust];
    return {movers, moversHead:movers ? 'Renters who moved recently' : null, count, caveatsHead:'About these numbers', caveats,
      cannot:['This only counts people who rent here now.', 'A household that left because of the rent is not in it.', 'The survey cannot tell who moved here, who left, or whose pay changed.']};
  }

  const standInStory = st => story({id:st, kind:'state', name:M().pinPhrase({id:st}, 'name')}, true);


  const RULES = ['Change by income group (Census household sample, incomes in 2024 dollars):',
    'The groups are under $50,000, $50,000 to $74,999 and $75,000 or more, the same lines as the published tables. Incomes from 2015 to 2019 are raised to 2024 dollars.',
    'For each income group, the later figure is the group’s published share. The earlier figure is the later one less the change in the survey’s household records, shown only when it is within 1 in 100 of the earlier share those records measure. Otherwise the row gives the later figure and says the change is too uncertain to show.',
    'A group’s share is used only when it rests on 100 or more household records and its 90% margin is 10 or less in 100, in both surveys. Otherwise its row says there are too few survey records.',
    'A group rose or fell only when its change is larger than its 90% margin and the survey years 2022 to 2024 alone point the same way. Otherwise one value is shown, with "no clear change".',
    'The All renters row is the published pair, from table B25070. It changed only when the difference is larger than the two surveys’ combined 90% margin.',
    'The story is told where renters under $50,000 and at least one other group can be compared. Elsewhere the screen gives the place’s own published change and says why it cannot say more.',
    'The reason in a title is given only when the change from the mix of renters is larger than its margin and makes up at least 60 in 100 of the change both ways of splitting it, and no income group on the screen moved more than all renters did. Below that, from 25 in 100, the mix is said to be part of the change.',
    '"More of the renters now have higher incomes" is said only when the share of renters at $75,000 or more rose beyond its margin and the count under $50,000 did not rise beyond its margin.',
    'The typical rent is the middle rent, from table B25064. Its change is said only when it is larger than its 90% margin. Prices: the Census Bureau’s factor from 2019 to 2024 dollars.',
    'Whole numbers in every 100 round halves away from zero.',
    'A county whose own sample is too small, or whose survey areas cross its borders, takes the figure of a group of whole counties, named above its rows.',
    'Not covered: Puerto Rico (the household files used hold the 50 states and the District of Columbia).'];
  const LIMITS = ['The survey cannot tell who moved here, who left, or whose pay changed.'];
  function sourceNotes(p) {
    const d = data(), a = areaFor(p), g = a?.kind === 'countyGroup' ? groupWords(a) : null;
    return [{head:'Change by income group', lines:[...RULES, ...LIMITS, ...(g ? ['The ' + g.n + ' ' + plural(a) + ' in this comparison: ' + listWords(g.full) + '.'] : [])]},
      {head:'Household sample file', text:'data/renter-groups.js, built by the Atlas from the ' + d.source + '.', url:d.sourceUrl, link:'Census, PUMS'}];
  }

  function table(p) {
    const a = areaFor(p), d = data();
    if (!a) return null;
    const name = areaPlace(p).name, [e, l] = d.periods.map(s => s.replace('-', ' to ')), mixReal = real(a.decomp.mix[0], a.decomp.mix[1]), withinReal = real(a.decomp.within[0], a.decomp.within[1]);
    const rows = [0, 1, 2, 3].map(k => [name, ROWS[k], ...[0, 1].flatMap(per => [a.p[per].groups[k][3], a.p[per].groups[k][4], a.p[per].groups[k][0]]), a.change[k][2], a.change[k][3], a.robust[k][3], outcome(a, k) || 'too few records']);
    rows.push([name, 'Change from the mix of renters', null, null, null, null, null, null, a.decomp.mix[0], a.decomp.mix[1], null, mixReal ? 'larger than its margin' : 'within its margin']);
    rows.push([name, 'Change inside the income groups', null, null, null, null, null, null, a.decomp.within[0], a.decomp.within[1], null, withinReal ? 'larger than its margin' : 'within its margin']);
    return {title:'Renters paying 30% or more inside income groups in 2024 dollars', place:name,
      columns:['Area', 'Income group (2024 dollars)', e + ' share paying 30% or more (%)', '90% margin', 'Household records', l + ' share paying 30% or more (%)', '90% margin', 'Household records',
        'Change (in every 100)', '90% margin', 'Change using only 2022 to 2024', 'Result'], rows,
      method:'Census household sample (PUMS), renter households paying cash rent with household income above zero. Incomes from ' + e + ' are raised by ' + d.factor2019to2024 + ' to 2024 dollars. ' +
        'Margins are 90%. ' + d.rules.text + ' The mix change is how much of the overall change comes from a change in how many renters are in each income group.', sources:d.sourceLinks};
  }
  window.ATLAS_RENT_CHANGE = {areaFor, areaPlace, groupWords, story, standInStory, strip, bands, rowText, outcome, covered, sourceNotes, table, RULES, LIMITS, NAMES, ROWS};
})();
