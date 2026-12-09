(() => {
  'use strict';
  const finite = Number.isFinite;
  const H = () => window.ATLAS_RENT_HISTORY, G = () => window.ATLAS_RENTER_GROUPS_HISTORY, M = () => window.ATLAS_MEASURES;

  const in100 = v => M().aboutShare(v, false), capital0 = t => t[0].toUpperCase() + t.slice(1);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const half = x => Math.floor(x + 0.5);
  const words = per => per.replace('-', ' to ');

  const pct = v => (Math.floor(v * 10 + 0.5) / 10).toFixed(1) + '%';
  const listWords = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);

  const GROUPS = ['all renters', 'renters earning under $50,000', 'renters earning $50,000 to $74,999', 'renters earning $75,000 or more'];
  const GROUP_ROWS = ['All renters', 'Earning under $50,000', 'Earning $50,000 to $74,999', 'Earning $75,000 or more'];

  const whole = v => { const n = half(v); return n <= 0 ? 'Almost none' : n >= 100 ? 'Nearly all' : n + ' in 100'; };
  const CAUTION_2020 = 'The 2020 to 2024 figure includes 2020. Census asks for care when comparing it with earlier five-year figures.';

  const YEARLY_LINE = 'Yearly figures come from one year of survey responses and exist only for larger places. They cannot be compared with the five-year figures above.';
  const NO_2020 = 'No 2020 figure was published.';
  const CAUTION_2010 = 'Census asks for care when comparing 2010 with 2009.';
  const endYear = per => Number(per.slice(-4));

  const level = v => v && v[4] > 0 && finite(v[0]) && finite(v[7]) ? {share: 100 * v[0] / v[4], moe: v[7], usable: v[7] <= 10} : null;
  const breaksOf = id => H()?.boundary?.[id]?.breaks || [];

  const crosses = (id, a, b) => breaksOf(id).some(y => Math.min(a, b) < y && y <= Math.max(a, b));
  const clear = (a, b) => Math.abs(a.share - b.share) > Math.hypot(a.moe, b.moe);


  function fiveYear(id) {
    const h = H(), rows = h?.fiveYear?.places?.[id];
    if (!rows) return null;
    const periods = h.fiveYear.periods;
    const items = periods.map((per, i) => ({per, name: words(per), end: endYear(per), i, ...(level(rows[i]) || {share: null, moe: null, usable: false})}));

    const shown = items.filter(x => x.usable);
    const latest = shown.at(-1);
    const seg = latest ? shown.filter(x => !crosses(id, x.end, latest.end)) : [];
    const breakAfter = items.slice(0, -1).map((x, i) => breaksOf(id).find(y => x.end < y && y <= items[i + 1].end) || null);
    return {items, seg, latest, breakAfter, breaks: breaksOf(id)};
  }
  function fiveYearSentence(id) {
    const f = fiveYear(id);
    if (!f) return [];
    const out = [];
    const crossed = f.breaks.filter(y => f.items.some(x => x.usable && x.end < y) && f.latest && f.latest.end >= y);
    if (crossed.length) out.push('This county’s borders changed in ' + listWords(crossed.map(String)) + '. We do not compare figures from before and after that year.');
    if (f.seg.length < 2) { out.push(f.seg.length ? 'There are too few reliable figures here to compare periods.' : 'The survey’s margin is too wide here for a reliable figure in any period.'); return out; }
    const byShare = [...f.seg].sort((a, b) => b.share - a.share), hi = byShare[0], lo = byShare.at(-1);

    const clearHi = f.seg.every(x => x === hi || (hi.share - x.share > Math.hypot(hi.moe, x.moe) && half(hi.share) > half(x.share)));
    const clearLo = f.seg.every(x => x === lo || (x.share - lo.share > Math.hypot(lo.moe, x.moe) && half(x.share) > half(lo.share)));
    const L = f.latest;
    const parts = [...(clearHi && hi !== L ? ['highest in ' + hi.name] : []), ...(clearLo && lo !== L ? ['lowest in ' + lo.name] : [])];
    if (parts.length) out.push('The share was ' + parts.join(' and ') + '.');
    if (clearHi && hi === L) out.push('It is at its highest now, in ' + L.name + '.');
    else if (clearLo && lo === L) out.push('It is at its lowest now, in ' + L.name + '.');
    else if (hi !== L && lo !== L && clear(hi, L) && clear(lo, L)) out.push('It is not at a record now.');
    else if (!parts.length) out.push('No period stands out as clearly highest or lowest.');
    else out.push('Now it is within the survey’s margin of its ' + (hi === L || !clear(hi, L) ? 'highest' : 'lowest') + '.');
    return out;
  }
  function fiveYearHtml(id) {
    const f = fiveYear(id);
    if (!f || !f.items.some(x => x.usable)) return '';
    const row = x => '<div class="bar-row rh-row' + (x.usable ? '' : ' gap') + '" data-period="' + esc(x.per) + '"><span>' + esc(x.name) + '</span><span class="' + (x.usable ? 'bar-track' : 'bar-space') + '" aria-hidden="true">' +
      (x.usable ? '<i data-value="' + x.share + '" style="left:0%;width:' + x.share.toFixed(3) + '%"></i>' : '') + '</span><strong>' + (x.usable ? whole(x.share) : 'Too uncertain') + '</strong></div>';
    const rows = f.items.map((x, i) => row(x) + (f.breakAfter[i] ? '<p class="rh-break" data-break="' + f.breakAfter[i] + '">Borders changed in ' + f.breakAfter[i] + '. Do not compare across this line.</p>' : '')).join('');
    const said = fiveYearSentence(id);
    return '<section class="rh-block rh-five"><h2 class="label-head rh-head">The overall share since 2005</h2>' +
      '<p class="context rh-sub">Renter households paying 30% or more of their income on rent and utilities, in each five-year period.</p>' +
      '<figure class="figure bars tracked rh-bars" data-scale="100">' + rows + '</figure>' +
      '<p class="rh-said">' + esc(said.join(' ')) + '</p>' +
      '<p class="context rh-notes">' + esc(['Each bar is an estimate made from five years of survey responses. These four periods share no years.', ...(f.items[3]?.usable ? [CAUTION_2020] : [])].join(' ')) + '</p></section>';
  }


  function yearly(id) {
    const h = H(), rows = h?.oneYear?.places?.[id];
    if (!rows) return null;
    const years = h.oneYear.years;
    const pts = years.map((y, i) => ({year: y, ...(level(rows[i]) || {share: null, moe: null, usable: false})}));
    const all = [];
    for (let y = years[0]; y <= years.at(-1); y++) all.push(pts.find(p => p.year === y) || {year: y, share: null, usable: false, missing: true});
    const ok = all.filter(p => p.usable);

    const last = ok.at(-1), seg = last ? ok.filter(p => !crosses(id, p.year, last.year)) : [];
    const lo = seg.length ? seg.reduce((a, b) => b.share < a.share ? b : a) : null, hi = seg.length ? seg.reduce((a, b) => b.share > a.share ? b : a) : null;
    const ohio = id === '39' || id.startsWith('39');
    return {all, ok, lo, hi, seg, ohio};
  }



  function runs(years) {
    const out = [];
    for (const yr of [...years].sort((a, b) => a - b)) { const last = out.at(-1); if (last && (yr === last[1] + 1 || (yr === 2021 && last[1] === 2019))) last[1] = yr; else out.push([yr, yr]); }
    return out.map(([a, b]) => a === b ? String(a) : a + ' to ' + b);
  }
  function yearlySentence(y) {
    if (!y.lo || !y.hi || y.lo === y.hi || !(y.hi.share - y.lo.share > Math.hypot(y.hi.moe, y.lo.moe))) return 'The yearly figures stay inside the survey’s margins.';
    const ties = end => y.seg.filter(p => p === end || !(Math.abs(p.share - end.share) > Math.hypot(p.moe, end.moe))).map(p => p.year);
    const lo = ties(y.lo), hi = ties(y.hi);
    const both = lo.some(yr => hi.includes(yr)), listable = years => !both && runs(years).length <= 3 && years.length * 2 < y.seg.length;
    if (lo.length === 1 && hi.length === 1)
      return 'In the yearly figures, the share was lowest in ' + y.lo.year + ', ' + in100(y.lo.share) + '. It was highest in ' + y.hi.year + ', ' + in100(y.hi.share) + '.';
    const end = (word, years, p) => !listable(years) ? null : years.length === 1 ? 'The ' + word + ' was in ' + p.year + '.' : 'The ' + word + ' years were ' + listWords(runs(years)) + ', which cannot be told apart.';
    return ['In the yearly figures, the share was ' + M().rangeShare(y.lo.share, y.hi.share).replace(/^at /, '') + '.', end('lowest', lo, y.lo), end('highest', hi, y.hi)].filter(Boolean).join(' ');
  }
  function yearlyHtml(id) {
    const y = yearly(id);
    if (!y || y.ok.length < 2) return '';
    const W = 360, Ht = 140, x0 = 43, x1 = 341, top = 14, bottom = 112;
    const first = y.all[0].year, lastYear = y.all.at(-1).year;
    const lo = Math.floor(Math.min(...y.ok.map(p => p.share)) - 1), hi = Math.ceil(Math.max(...y.ok.map(p => p.share)) + 1);
    const X = yr => x0 + (x1 - x0) * (yr - first) / (lastYear - first), Y = v => bottom - (bottom - top) * (v - lo) / (hi - lo || 1);

    let d = '', prev = null;
    for (const p of y.all) {
      if (!p.usable) { prev = null; continue; }
      const join = prev && p.year - prev.year === 1 && !crosses(id, prev.year, p.year);
      d += (join ? ' L' : ' M') + X(p.year).toFixed(2) + ' ' + Y(p.share).toFixed(2);
      prev = p;
    }
    const at = (px, py, cls, text) => '<span class="' + cls + '" style="left:' + (100 * px / W).toFixed(2) + '%;top:' + (100 * py / Ht).toFixed(2) + '%">' + esc(text) + '</span>';
    const dots = y.ok.map(p => '<circle class="rh-dot" data-year="' + p.year + '" data-value="' + p.share + '" cx="' + X(p.year).toFixed(2) + '" cy="' + Y(p.share).toFixed(2) + '" r="2.2"/>').join('');
    const gap2020 = '<line class="rh-gap" x1="' + X(2020).toFixed(2) + '" x2="' + X(2020).toFixed(2) + '" y1="' + top + '" y2="' + bottom + '"/>';
    const marks = [y.lo, y.hi].filter(Boolean).map((p, i) => at(X(p.year), Y(p.share), 'axis rh-label rh-' + (i ? 'high' : 'low'), p.year + ': ' + pct(p.share))).join('');
    const svg = '<div class="chart-wrap rh-yearly-wrap"><svg class="chart rh-yearly" viewBox="0 0 ' + W + ' ' + Ht + '" role="img" aria-label="' + esc('Each year from ' + first + ' to ' + lastYear + ': ' + y.ok.map(p => p.year + ' ' + pct(p.share)).join(', ') + '. ' + NO_2020) + '">' +
      '<line class="grid" x1="' + x0 + '" x2="' + x1 + '" y1="' + bottom + '" y2="' + bottom + '"/>' + gap2020 + '<path class="series" d="' + d.trim() + '"/>' + dots + '</svg>' +
      at(x0, 128, 'axis x-first', String(first)) + at(x1, 128, 'axis x-last', String(lastYear)) + at(X(2020), 128, 'axis rh-gap-label', '2020: not published') + at(36, Y(hi), 'axis y', hi + '%') + at(36, Y(lo), 'axis y', lo + '%') + marks + '</div>';
    const said = yearlySentence(y);
    const notes = [NO_2020, ...(y.ohio && y.all.find(p => p.year === 2008)?.usable === false ? ['No 2008 figure was obtained for Ohio.'] : []), CAUTION_2010];
    return '<section class="rh-block rh-year"><h2 class="label-head rh-head">Each year, for larger places</h2><p class="rh-line">' + esc(YEARLY_LINE) + '</p>' +
      '<figure class="figure line rh-yearly-fig">' + svg + '</figure><p class="rh-said">' + esc(said) + '</p><p class="context rh-notes">' + esc(notes.join(' ')) + '</p></section>';
  }


  function groupsHistory(id) {
    const g = G(), h = g?.places?.[id];
    if (!h) return null;
    const periods = g.periods, rule = r => r && r[0] >= 100 && finite(r[4]) && r[4] <= 10;
    const groups = [1, 2, 3].map(k => ({k, levels: h.p.map(per => per[k]).map(r => rule(r) ? {share: r[3], moe: r[4]} : null),
      steps: periods.slice(0, -1).map((per, i) => { const c = h.change[per + '>' + periods[i + 1]][k]; const both = rule(h.p[i][k]) && rule(h.p[i + 1][k]);
        return {from: words(per), to: words(periods[i + 1]), value: c[2], moe: c[3], real: both && Math.abs(c[2]) > c[3], usable: both}; })}));
    const gap = h.validation.map(v => v.published[0] - v.sample[0]), meanGap = gap.reduce((t, v) => t + v, 0) / gap.length;


    const pub = window.ATLAS_RENT_CHANGE?.bands(id) || {}, band = {1: 'under50', 2: '3', 3: '4'}, R = window.ATLAS_RENTER_GROUP_RULES;
    for (const g of groups) {
      const last = g.levels.at(-1), b = pub[band[g.k]];
      if (!last) { g.chain = g.levels.map(() => null); continue; }
      const L = b ? half(b.share) : half(last.share);
      g.chain = g.levels.map((l, i) => !l ? null : i === g.levels.length - 1 ? L : L - R.inEvery100(last.share - l.share));


      if (g.levels.some((l, i) => l && Math.abs(g.chain[i] - l.share) > 1)) { g.chain = g.levels.map(l => l ? half(l.share) : null); g.measured = true; }
    }
    return {name: h.name, periods: periods.map(words), groups, meanGap};
  }
  function groupsTitle(x) {
    const every = dir => x.groups.filter(g => g.steps.every(s => s.real && Math.sign(s.value) === dir));
    const up = every(1), down = every(-1), name = g => GROUPS[g.k].replace('renters earning ', '');
    if (up.length) return 'For renters earning ' + listWords(up.map(name)) + ', the share rose in every period';
    if (down.length) return 'For renters earning ' + listWords(down.map(name)) + ', the share fell in every period';
    return 'No income group rose in every period';
  }
  function groupsSentences(x) {
    const out = [];
    for (const g of x.groups.filter(g => g.steps.every(s => s.real && Math.sign(s.value) === Math.sign(g.steps[0].value)) && g.levels.every(Boolean)))
      out.push('For ' + GROUPS[g.k] + ': ' + (g.chain.some(n => M().edgeShare(n)) ? listWords(g.chain.map(n => M().edgeShare(n) || n + ' in 100')) : listWords(g.chain.map(String)) + ' in 100') + '.');


    for (const g of x.groups) { const none = g.steps.filter(s => s.usable && !s.real);
      if (!none.length) continue;

      out.push(none.length === g.steps.length ? 'No clear change in any step for ' + GROUPS[g.k] + '.' : 'No clear change between ' + none.map(s => s.from + ' and ' + s.to).join(' or between ') + ' for ' + GROUPS[g.k] + '.'); }
    return out;
  }
  function groupsHtml(p) {
    const county = p.kind === 'county', id = p.id === 'US' ? 'US' : p.id.slice(0, 2), x = groupsHistory(id);
    if (!x) return '';
    const state = county ? M().pinPhrase({id}, 'for') : null;
    const rows = x.groups.map(g => '<p class="pairs-head rh-group">' + esc(GROUP_ROWS[g.k]) + '</p>' + g.levels.map((l, i) =>
      '<div class="bar-row rh-grow' + (l ? '' : ' gap') + '" data-group="' + g.k + '" data-period="' + esc(x.periods[i]) + '"><span>' + esc(x.periods[i]) + '</span><span class="' + (l ? 'bar-track' : 'bar-space') + '" aria-hidden="true">' +
      (l ? '<i data-value="' + g.chain[i] + '" style="left:0%;width:' + Math.max(0, Math.min(100, g.chain[i])).toFixed(3) + '%"></i>' : '') + '</span><strong>' + (l ? whole(g.chain[i]) : 'Too few records') + '</strong></div>').join('')).join('');

    const below = 'They can differ a little from the published figures.';


    return '<section class="rh-block rh-groups">' + (county ? '<h2 class="label-head rh-head rh-state">' + esc(capital(state) + ' as a whole, for comparison') + '</h2><p class="rh-why">' +
      esc('The household sample’s earlier surveys cannot be matched to counties, so this part is for ' + state + ' as a whole.') + '</p>' : '<p class="figure-title rh-groups-title">' + esc(groupsTitle(x)) + '</p>') +
      '<p class="context rh-sub">' + esc('Out of every 100 renters in each income group. Incomes are adjusted for rising prices. The latest figure is the published share; each earlier one is worked out from the change in the survey’s household records.') + '</p>' +
      '<figure class="figure bars tracked rh-gbars" data-scale="100">' + rows + '</figure>' + (county ? '' : '<p class="rh-said">' + esc(groupsSentences(x).join(' ')) + '</p>') + '<p class="context rh-notes">' + esc(CAUTION_2020) + '</p></section>';
  }
  const capital = t => t ? t[0].toUpperCase() + t.slice(1) : t;

  function html(p) {
    if (!H()) return '';
    const id = p.id;
    return '<div class="rent-history">' + fiveYearHtml(id) + yearlyHtml(id) + (p.kind === 'county' ? '' : groupsHtml(p)) + '</div>';
  }
  const stateHtml = p => H() && p.kind === 'county' ? '<div class="rent-history rent-history-state">' + groupsHtml(p) + '</div>' : '';



  const compareOptions = p => G()?.places?.[p.id === 'US' ? 'US' : p.kind === 'state' ? p.id : '__'] ? G().periods.slice(0, 2).reverse().map(per => [per.replace('-', '–'), per.replace('-', '–')]) : [];



  function earlier(p, key) {
    const g = G(), id = p.id === 'US' ? 'US' : p.id, h = g?.places?.[id];
    const i = g ? g.periods.indexOf(String(key).replace('–', '-')) : -1;


    if (!h || i < 0 || i >= g.periods.length - 2) return null;
    const last = g.periods.length - 1, rule = r => r && r[0] >= 100 && finite(r[4]) && r[4] <= 10;
    const from = words(g.periods[i]), to = words(g.periods[last]);




    const pub = H()?.fiveYear?.places?.[id], A = level(pub?.[i]), B = level(pub?.[last]);
    const pubOk = !!(A?.usable && B?.usable);
    const pubRow = () => { const x = half(A.share), y = half(B.share), close = Math.abs(B.share - A.share) <= Math.hypot(A.moe, B.moe);
      const outcome = close ? 'no clear change' : B.share > A.share ? 'rose' : 'fell', n = Math.abs(y - x);
      return {label: 'All renters', k: 0, n: close ? 0 : Math.sign(B.share - A.share) * n, outcome, value: 0, moe: 0,
        size: close ? 'no clear change' : (n === 0 ? 'less than 1' : n) + ' ' + (outcome === 'rose' ? 'more' : 'fewer') + ' in every 100'}; };
    const rows = [1, 2, 3, 0].map(k => { if (k === 0) return pubOk ? pubRow() : null; const a = h.p[i][k], b = h.p[last][k];
      if (!rule(a) || !rule(b)) return null;
      const d = Math.round((b[3] - a[3]) * 100) / 100, m = Math.hypot(a[4], b[4]), outcome = Math.abs(d) > m ? (d > 0 ? 'rose' : 'fell') : 'no clear change';
      const n = Math.sign(d) * half(Math.abs(d));
      return {label: k ? GROUP_ROWS[k] : 'All renters', k, n: outcome === 'no clear change' ? 0 : n, outcome, value: d, moe: m,
        size: outcome === 'no clear change' ? 'no clear change' : (n === 0 ? 'less than 1' : Math.abs(n)) + ' ' + (outcome === 'rose' ? 'more' : 'fewer') + ' in every 100'}; }).filter(Boolean);
    if (rows.length < 2) return null;
    const by = k => rows.find(r => r.k === k), g1 = by(1), g2 = by(2), g3 = by(3), g0 = by(0);
    const since = 'Since ' + from + ', ';
    let title, though = null;

    if (g1 && g2 && g1.outcome === g2.outcome && g1.outcome !== 'no clear change') {
      though = g0 && g0.outcome !== g1.outcome ? g0.outcome : null;
      title = since + 'it ' + g1.outcome + (g3 && g3.outcome === g1.outcome ? ' at every income level' : ' for renters earning under $75,000') + (though ? ', though the overall share ' + (though === 'no clear change' ? 'did not clearly change' : though) : '');
    }
    else if (g1 && g2 && g1.outcome === 'no clear change' && g2.outcome === 'no clear change') title = since + (g3 && g3.outcome === 'no clear change' ? 'no clear change at any income level' : 'no clear change for renters earning under $75,000');
    else { const moved = [g1, g2].filter(r => r && r.outcome !== 'no clear change').map(r => r.outcome + ' for ' + GROUPS[r.k]); title = since + 'it ' + (moved.length ? listWords(moved) : 'did not clearly change'); }



    const pubSize = (a, b) => { const x = half(a.share), y = half(b.share);
      if (Math.abs(b.share - a.share) <= Math.hypot(a.moe, b.moe)) return window.ATLAS_PANEL.withinMargin;
      return (x === y ? 'Less than 1' : String(Math.abs(y - x))) + ' ' + (b.share > a.share ? 'more' : 'fewer') + ' in every 100.'; };
    const mix = though ? mixWhy(h, i, last, from, to, though, g1.outcome, g0) : null;
    const what = A?.usable && B?.usable ? [(half(A.share) === half(B.share) ? 'In the published figures, ' + in100(B.share) + ' in both ' + from + ' and ' + to + '.' : 'In the published figures, ' + in100(A.share) + ' in ' + from + ', ' + in100(B.share) + ' in ' + to + '.') + ' ' + pubSize(A, B),
      ...(mix || ['The household sample cannot split this change into the mix of renters and changes inside each group for these years.'])] : (mix || []);
    return {figure: {title, scope: null, rows: rows.map(({k, value, moe, ...r}) => r), years: 'Change in every 100 renters in each group, ' + from + ', then ' + to + '.',
      notes: ['From the survey’s household records. Incomes are adjusted for rising prices, so each group means the same thing in both periods.', ...(pubOk ? ['The All renters row is from the published figures, as the boxes are.'] : []), CAUTION_2020]}, whatChanged: what, from, to};
  }




  function mixWhy(h, i, last, from, to, overall, groups, row) {
    const part = (per, k) => { const t = h.p[per][0][1], n = h.p[per][k][1], p = n / t, tm = h.p[per][0][2], nm = h.p[per][k][2], inner = nm * nm - p * p * tm * tm;
      return {share: 100 * p, moe: 100 * Math.sqrt(inner >= 0 ? inner : nm * nm + p * p * tm * tm) / t}; };
    const moved = k => { const a = part(i, k), b = part(last, k); return Math.abs(b.share - a.share) > Math.hypot(a.moe, b.moe) ? Math.sign(b.share - a.share) : 0; };
    const higher = moved(3) > 0 && moved(1) < 0, lower = moved(3) < 0 && moved(1) > 0;

    const fits = groups === 'rose' ? higher : groups === 'fell' ? lower : false;
    if (!fits) return ['The household sample cannot say why the overall share moved differently from the income groups for these years.'];
    const top = [i, last].map(per => half(part(per, 3).share));

    return [(overall === 'no clear change' ? 'The overall share did not clearly change' : 'The overall share ' + overall + ' by ' + (row.n === 0 ? 'less than 1' : 'about ' + Math.abs(row.n)) + ' in every 100') + ' because more of the renters counted now have ' + (higher ? 'higher' : 'lower') + ' incomes.',
      capital0(in100(top[1])) + ' earned $75,000 or more, adjusted for prices, in ' + to + ', against ' + in100(top[0]) + ' in ' + from + '.'];
  }
  const RULES = ['The four five-year periods shown share no years: 2005 to 2009, 2010 to 2014, 2015 to 2019 and 2020 to 2024. Five-year periods that share years are never compared.',
    'One-year figures exist only for places with 65,000 or more people. They are drawn on their own chart, never on the same axis as five-year figures, and never set beside them.',
    'There is no one-year figure for 2020. The survey could not collect enough answers that year.',
    CAUTION_2020, 'Census asks for care when comparing the 2010 one-year figure with 2009, because the population totals the survey is weighted to changed.',
    'A county whose borders changed is not compared across the year of the change.',
    'Highest, lowest and "not at a record" are said only when the figure differs from every other figure by more than the two figures’ combined 90% margins. Otherwise the range is given, with the years that cannot be told apart. A share is shown only when its 90% margin is 10 points or less.',
    'Earlier comparisons by income (Compare with 2010 to 2014 or 2005 to 2009) use the household sample for the U.S. and states only; its earlier surveys cannot be matched to counties. A group rose or fell only when its change is larger than the two periods’ combined 90% margin. The 2022 to 2024 check and the split by the mix of renters are not available for those years, so neither is used.',
    'For those comparisons, the All renters row and the line under the figure use the published figures, as the boxes do: their size is the difference of the two numbers shown, or "Little or no change" inside the combined 90% margin. When every income group moved one way and all renters did not, the title says so. The reason is given only when the share of renters under $50,000 and the share at $75,000 or more both moved beyond their 90% margins the way that explains it.'];
  function sourceNotes() {
    const h = H();
    return h ? [{head: 'Comparing periods', lines: RULES}, {head: 'Published figures since 2005', text: 'data/rent-history.js, table B25070 from the Census Bureau’s American Community Survey summary files, 2005 to 2025.', url: h.sourceUrl, link: 'Census, summary files'},
      {head: 'Census guidance on comparing years', text: 'The Census Bureau’s pages on comparing survey data across years.', url: h.comparisonUrl, link: 'Census, comparing ACS data'}] : [];
  }
  window.ATLAS_RENT_HISTORY_VIEW = {fiveYear, fiveYearSentence, yearly, yearlySentence, groupsHistory, groupsTitle, groupsSentences, html, stateHtml, compareOptions, earlier, sourceNotes, RULES,
    CAUTION_2020, YEARLY_LINE, NO_2020, level};
})();
