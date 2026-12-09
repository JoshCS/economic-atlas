(() => {
  'use strict';
  const GV = window.ATLAS_GROUP_VIEWS, finite = Number.isFinite;
  const M = () => window.ATLAS_MEASURES, P = () => window.ATLAS_PANEL, H = () => window.ATLAS_INCOME_BOXES, I = () => window.ATLAS_INVESTIGATIONS;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const capital = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const lowerFirst = t => t ? t[0].toLowerCase() + t.slice(1) : t;
  const money = v => '$' + Math.round(v).toLocaleString('en-US');
  const whole = n => Math.round(n).toLocaleString('en-US');

  const FIRST = 'first-screen';
  const account = (story, p, page) => window.ATLAS_TOPIC_ACCOUNTS?.[story]?.(p, {...(page || {}), view:'story', story}) || null;
  const cardOf = (story, p, page, key) => (account(story, p, page)?.cards || []).find(c => c.groupKey === key) || null;
  const kindOf = id => id === 'US' ? 'nation' : String(id).length === 2 ? 'state' : 'county';
  const placeOf = id => ({id, kind:kindOf(id), name:id === 'US' ? 'United States' : M().pinPhrase({id, kind:kindOf(id)}, 'name')});
  const pinOf = sel => placeOf(sel?.place || 'US');

  const bare = label => String(label).replace(/ · [^·]+$/, '');

  const sourceLine = text => text ? '<p class="account-excluded account-source"><button type="button" class="link-btn" data-open-tab="sources">' + esc(text) + '</button></p>' : '';


  const ROWS = {};
  const rowsBlock = spec => '<details class="gv-rows" data-gv-rows="' + esc(JSON.stringify(spec)) + '"><summary class="link-btn">See the rows behind this number</summary></details>';
  function fillRows(d) {
    if (d.dataset.filled) return;
    let spec; try { spec = JSON.parse(d.dataset.gvRows); } catch { return; }
    const t = ROWS[spec.t]?.(spec);
    if (!t) return;
    d.dataset.filled = '1';
    d.insertAdjacentHTML('beforeend', '<div class="gv-rows-body"><table class="gv-rows-table"><caption>' + esc(t.caption) + '</caption><thead><tr>' + t.columns.map(c => '<th scope="col">' + esc(c) + '</th>').join('') +
      '</tr></thead><tbody>' + t.rows.map(r => '<tr' + (r.mark ? ' class="chosen"' : '') + '>' + r.cells.map((c, i) => i ? '<td>' + esc(c) + '</td>' : '<th scope="row">' + esc(c) + '</th>').join('') + '</tr>').join('') + '</tbody></table></div>');
  }

  if (typeof document !== 'undefined') document.addEventListener('toggle', e => { const d = e.target; if (d?.matches?.('details.gv-rows') && d.open) fillRows(d); }, true);

  function in100Bars(title, sub, rows) {
    return '<figure class="figure bars tracked gv-bars" data-scale="100"><figcaption><span class="figure-title">' + esc(title) + '</span></figcaption>' + (sub ? '<p class="parts-sub">' + esc(sub) + '</p>' : '') +
      rows.map(r => '<div class="bar-row' + (r.chosen ? ' chosen' : '') + '" data-chosen="' + !!r.chosen + '"><span>' + esc(r.label) + '</span><span class="bar-track" aria-hidden="true"><i data-value="' + r.value +
        '" style="left:0%;width:' + Math.max(0, Math.min(100, r.value)).toFixed(3) + '%"></i></span><strong>' + esc(r.text) + '</strong></div>').join('') + '</figure>';
  }

  const countShare = (n, total) => !n ? 'none' : n === total ? 'all' : Math.round(100 * n / total) < 1 ? 'under 1 in 100' : Math.round(100 * n / total) + ' in 100';

  const answerBlock = (sentences, margin) => '<p class="answer gv-answer">' + esc(sentences.join(' ')) + (margin ? ' <small class="margin">' + esc(margin) + '</small>' : '') + '</p>';
  const note = (text, cls) => text ? '<p class="context ' + cls + '">' + esc(text) + '</p>' : '';


  const pinNote = (p, acc) => p.kind === 'nation' || acc?.noFigure ? '' : 'The number at the top of the map is ' + H().shortOf(p.id) + '’s own.';

  const listJoin = a => a.length <= 1 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  const PANEL = 'Show this figure in the panel';
  function reg(story, cfg) {
    GV.register(story, {
      opening: FIRST,
      backLabel: 'Select to return to the first screen',


      words: sel => cfg.mapAt && cfg.mapAt(sel) ? null : {show:PANEL, shown:'Showing in the panel; ' + cfg.mapShows(sel)},
      evenRows: true,
      keyFor: c => c?.groupKey || null,
      valid: (p, key, page) => !!cardOf(story, p, page, key),
      layer: key => key === FIRST ? cfg.base : (cfg.layer ? cfg.layer(key) : cfg.base),
      adjust: cfg.adjust || (() => {}),
      slug: key => key,
      fromSlug: text => cfg.keys.includes(text) ? text : null,
      panel(p, page, tools) {
        const acc = account(story, p, page), card = (acc?.cards || []).find(c => c.groupKey === page.groupView);
        if (!card) return null;
        const v = cfg.panel(p, page, tools, card, acc);
        if (!v) return null;


        const head = v.instead ? 'Here ' + (/^the (counties|parishes|boroughs|municipios)\b|^all\b/.test(v.instead) ? 'are ' : 'is ') + v.instead + ' instead:' : acc.instead?.heading;
        const instead = acc.noFigure && acc.instead ? '<p class="answer gv-reason">' + esc(acc.answer.join(' ')) + '</p><h2 class="account-place">' + esc(head) + '</h2>' : '';
        return {key:page.groupView, heading:v.heading, people:v.people, answerHtml:instead + v.html + rowsBlock({t:story, k:card.groupKey, p:p.id, g:Number(page.payGroup) || 0, n:page.incomeFifth || '', y:page.periodShown || ''}),
          breakdownHtml:v.breakdownHtml || '', texts:[...(instead ? [...acc.answer, head] : []), ...v.texts].filter(Boolean), model:v.model || null};
      }
    });
  }


  const SIZE_KEYS = ['under-25', '25-to-499', '500-or-more'];
  const insurance = () => (window.ATLAS_FAMILY_SECURITY || []).find(x => x.id === 'insurance-employer-size');
  reg('worker-insurance', {base:'insurance-offer-small', keys:SIZE_KEYS, mapShows:() => 'the map shows another figure',
    panel(p, page, tools, card, acc) {
      const t = insurance(), m = M();
      const [all, ...sizes] = t.rows, i = SIZE_KEYS.indexOf(card.groupKey), r = sizes[i], period = String(t.year);
      const size = r[0].replace(/^\w/, c => c.toLowerCase());
      const people = m.peoplePhrase('insurance-employer-size.table', {}, 'reader').replace(/(\d+)–(\d+)/, '$1 to $2');

      const answer = [capital(m.aboutShare(r[3], false)) + ' full-time private workers at employers with ' + size + ' had no health insurance all year in ' + period + '.',
        'That is about ' + m.countWords(r[2]) + ' of ' + m.countWords(r[1]) + ' workers.'];
      const margin = P().marginWords({value:r[3], moe:r[4]});
      const bars = in100Bars('Uninsured all year, by employer size', 'Per 100 full-time private workers at each size of employer.', [...sizes.map((x, k) => ({label:x[0], value:x[3], text:m.aboutShare(x[3], false).replace(/^about /, ''), chosen:k === i})),
        {label:'All sizes', value:all[3], text:m.aboutShare(all[3], false).replace(/^about /, ''), chosen:false}]);
      const mapNote = 'The map still shows whether employers with under 50 workers offered insurance, by state. It does not show this figure.';
      const year = 'The Atlas has this survey table for ' + period + ' only, so there is no earlier year to compare.';
      return {heading:'How many full-time workers at employers with ' + size + ' had no health insurance?', people:capital(people) + ' at employers with ' + size,
        html:answerBlock(answer, margin) + sourceLine(acc.source) + bars + note(mapNote, 'gv-map-note') + note(year, 'gv-years'),
        texts:[...answer, margin, acc.source, 'Uninsured all year, by employer size', mapNote, year], model:{answer, margin, value:r[3], count:r[2], total:r[1]}};
    }});
  ROWS['worker-insurance'] = spec => { const t = insurance(), i = SIZE_KEYS.indexOf(spec.k);
    return {caption:'Full-time private workers with no health insurance all year, ' + t.year + ', by size of employer.', columns:['Size of employer', 'Workers', 'Uninsured all year', 'Uninsured, per 100', '90% margin, per 100'],
      rows:t.rows.map((r, k) => ({mark:k === i + 1, cells:[r[0], whole(r[1]), whole(r[2]), r[3].toFixed(1), r[4].toFixed(1)]}))}; };


  const WORK_KEYS = ['with-worker', 'without-worker'];
  const WORK_LABELS = ['With a full-time worker at home', 'Without a full-time worker at home'];
  const childTable = () => (window.ATLAS_FAMILY_SECURITY || []).find(x => x.id === 'child-poverty-work');
  reg('child-poverty', {base:'child-poverty-local', keys:WORK_KEYS, mapShows:() => 'the map shows another figure',
    panel(p, page, tools, card, acc) {
      const t = childTable(), m = M();
      const [all, withW, without] = t.rows, i = WORK_KEYS.indexOf(card.groupKey), r = [withW, without][i], period = String(t.year);
      const who = ['children who lived with an adult working full time all year', 'children who lived with no adult working full time all year'][i];
      const answer = ['In ' + period + ', ' + m.aboutShare(r[4], false) + ' ' + who + ' were poor.', 'That is about ' + m.countWords(r[2]) + ' of ' + m.countWords(r[1]) + ' children.',
        'Poor means below the federal government’s official poverty line.'];

      const bars = in100Bars('Poor, per 100 children in each group', 'Full time all year means 35 hours or more a week for 50 weeks or more.',
        [{label:WORK_LABELS[0], value:withW[4], text:m.aboutShare(withW[4], false).replace(/^about /, ''), chosen:i === 0},
          {label:WORK_LABELS[1], value:without[4], text:m.aboutShare(without[4], false).replace(/^about /, ''), chosen:i === 1},
          {label:'All children', value:all[4], text:m.aboutShare(all[4], false).replace(/^about /, ''), chosen:false}]);
      const mapNote = 'The map still shows the share of all children below the poverty line, ' + m.periodPhrase('place-income.poverty-children', {}, 'words') + ', from another survey' + '. It does not show this figure.';
      const year = 'The Atlas has this survey table for ' + period + ' only, so there is no earlier year to compare.';
      return {heading:'How many ' + ['children with a full-time worker at home', 'children without a full-time worker at home'][i] + ' were poor?', people:['Children with a full-time worker at home', 'Children without a full-time worker at home'][i],
        html:answerBlock(answer) + sourceLine(acc.source) + bars + note(mapNote, 'gv-map-note') + note(year, 'gv-years'),
        texts:[...answer, acc.source, 'Poor, per 100 children in each group', mapNote, year], model:{answer, value:r[4], count:r[2], total:r[1]}};
    }});
  ROWS['child-poverty'] = spec => { const t = childTable(), i = WORK_KEYS.indexOf(spec.k);
    return {caption:'Children under 18 and children in poverty, ' + t.year + '.', columns:['Children', 'Children', 'Poor', 'Poor, per 100'],
      rows:t.rows.map((r, k) => ({mark:k === i + 1, cells:[['All children', ...WORK_LABELS][k], whole(r[1]), whole(r[2]), r[4].toFixed(1)]}))}; };




  const hostOf = acc => { let a = acc; while (a?.noFigure && a.instead) { if (!(a.instead.account?.noFigure && a.instead.account.instead)) return a.instead.place; a = a.instead.account; } return a?.place; };
  const areaName = id => id === 'US' ? 'the United States' : (id === '11' ? 'the ' : '') + H().shortOf(id);

  const countyIds = (src, st) => Object.keys(src || {}).filter(id => id.length === 5 && (st ? id.startsWith(st) : !id.startsWith('72')));
  const stateIds = src => Object.keys(src || {}).filter(id => id.length === 2 && id !== 'US' && id !== '72');
  const memo = new Map();
  const cached = (key, f) => { if (!memo.has(key)) memo.set(key, f()); return memo.get(key); };


  function fit(items, id, s, {title, value, scope, format, legendFormat, cuts}) {
    const m = items.find(x => x.id === id);
    if (!m) return;
    Object.assign(m, {title, caption:title, value, story:s.story, selection:{...s}, rangeFollows:'box', groupKey:s.groupView, ...(scope ? {scope} : {}), ...(format ? {format} : {}),
      ...(legendFormat ? {legendFormat} : {}), ...(cuts ? {cuts} : {})});
    delete m.indeterminate;
  }

  const in100Text = v => v <= 0 ? 'None' : v >= 100 ? 'All' : Math.round(v) < 1 ? 'Under 1 in 100' : Math.round(v) + ' in 100';
  const in100Key = v => Number(v.toPrecision(2)) + ' in 100';


  const shareCuts = v => { const all = Object.values(v), cuts = I().quartileCuts(all); return cuts && cuts[0] <= 0 ? I().quartileCuts(all.filter(x => x > 0)) || cuts : cuts; };
  function stateShares(tag, ids, inGroup) {
    return cached(tag, () => Object.fromEntries(ids.map(st => [st, inGroup(st)]).filter(([, x]) => x && x.total).map(([st, x]) => [st, 100 * x.n / x.total])));
  }
  const atUS = sel => !sel?.place || sel.place === 'US';
  const countyMap = what => sel => 'the map shows each ' + (atUS(sel) ? 'state' : M().stateKind(String(sel.place).slice(0, 2))) + '’s own ' + what;


  const incomeYear = (page, D) => { const c = M().chosen({...page, view:'story', story:'income'}); return D.years.includes(Number(c.shown)) ? D.years.indexOf(Number(c.shown)) : D.years.length - 1; };
  const incomeRow = (D, id, i) => { const r = D.places[id]?.[i]; return r && finite(r[0]) ? {id, value:r[0], moe:finite(r[1]) && finite(r[2]) ? (r[2] - r[1]) / 2 : null} : null; };
  const incomePool = (D, st, i, hi) => countyIds(D.places, st).map(id => incomeRow(D, id, i)).filter(Boolean).sort((a, b) => hi ? b.value - a.value : a.value - b.value);

  const incomeTies = rows => rows.slice(1).filter(r => P().beyondMargin(rows[0], r) === false);
  reg('income', {base:'place-income', keys:['highest', 'lowest'], mapAt:atUS, mapShows:sel => 'the map shows each county’s own middle household income',


    adjust(items, s) {
      const m = items.find(x => x.id === 'place-income');
      if (!m) return;
      const st = atUS(s) ? '' : String(s.place).slice(0, 2);
      const values = countyIds(window.ATLAS_PLACE_INCOME.places, st).map(id => m.value(id));
      fit(items, 'place-income', s, {title:'Middle household income, by county', value:m.value, scope:'county', cuts:I().quartileCuts(values) || m.cuts});
    },
    panel(p, page, tools, card, acc) {
      const m = M(), D = window.ATLAS_PLACE_INCOME, at = incomeYear(page, D), year = D.years[at];
      const host = hostOf(acc), st = host.kind === 'nation' ? '' : host.id.slice(0, 2), hi = card.groupKey === 'highest';
      const rows = incomePool(D, st, at, hi), x = rows[0], area = areaName(st || 'US');
      const kind = st ? m.stateKind(st) : 'county', many = st ? m.stateKind(st, true) : 'counties', word = hi ? 'highest' : 'lowest';
      const nameOf = id => st ? H().shortOf(id) : H().nameOf(id), named = nameOf(x.id);
      const ties = incomeTies(rows), tieNames = ties.map(r => nameOf(r.id));
      const tieLine = !ties.length ? [] : ties.length <= 3 ? [listJoin(tieNames) + (ties.length > 1 ? ' are' : ' is') + ' too close to call with it.'] :
        [whole(ties.length) + ' other ' + many + ' are too close to call with it.'];
      const answer = ['In ' + year + ', ' + named + ' had the ' + word + ' middle household income in ' + area + ': ' + card.value + ' a year before taxes.',
        ...(finite(x.moe) && x.moe >= 0.1 * x.value ? ['The Census Bureau puts it between about ' + '$' + (Math.round((x.value - x.moe) / 1000) * 1000).toLocaleString('en-US') + ' and $' + (Math.round((x.value + x.moe) / 1000) * 1000).toLocaleString('en-US') + '.'] : []),
        ...tieLine];
      const own = incomeRow(D, st || 'US', at);

      const three = rows.slice(0, 3);
      const chart = tools.chart({kind:'bars', format:'money', values:three.map(r => [nameOf(r.id), r.value]), margins:three.map(r => r.moe), chosen:[named],
        ...(own ? {benchmark:{label:(st ? H().shortOf(st) : 'United States') + ' as a whole', value:own.value, valueShown:true}} : {})}, {title:'The three ' + word + ' ' + many + ' in ' + area});

      const oi = D.years.findIndex((y, i) => i !== at), other = oi >= 0 ? incomePool(D, st, oi, hi)[0] : null;
      const otherLine = other ? 'In ' + D.years[oi] + ', ' + (other.id === x.id ? named + ' was the ' + word + ' too' : 'the ' + word + ' was ' + nameOf(other.id)) + ', at ' + money(other.value) + ' in ' + D.years[oi] + ' dollars.' : '';
      const mapNote = p.kind === 'nation' ? '' : 'The map shows each county’s own middle household income. ' + pinNote(p, acc);
      return {heading:'Which ' + kind + ' had the ' + word + ' middle household income in ' + area + '?', people:'All households', instead:area,
        html:answerBlock(answer) + sourceLine(acc.source || acc.instead?.account?.source) + chart + note(otherLine, 'gv-years') + note(mapNote, 'gv-map-note'),
        texts:[...answer, 'The three ' + word + ' ' + many + ' in ' + area, otherLine, mapNote], model:{answer, county:x.id, value:x.value, ties:ties.map(r => r.id), other:other ? [other.id, other.value] : null}};
    }});
  ROWS.income = spec => { const D = window.ATLAS_PLACE_INCOME, at = incomeYear({periodShown:spec.y || undefined}, D), hi = spec.k === 'highest';
    const acc = account('income', placeOf(spec.p), {}), host = hostOf(acc), st = host.kind === 'nation' ? '' : host.id.slice(0, 2), rows = incomePool(D, st, at, hi), ties = new Set(incomeTies(rows).map(r => r.id));
    const many = st ? M().stateKind(st, true) : 'counties';
    return {caption:'All ' + whole(rows.length) + ' ' + many + ' in ' + areaName(st || 'US') + ' with a figure, ' + D.years[at] + ', ' + (hi ? 'highest' : 'lowest') + ' first. In ' + D.years[at] + ' dollars.',
      columns:['County', 'Middle household income', '90% range', 'Too close to call with the ' + (hi ? 'highest' : 'lowest')],
      rows:rows.map((r, k) => ({mark:!k, cells:[st ? H().shortOf(r.id) : H().nameOf(r.id), money(r.value), finite(r.moe) ? money(r.value - r.moe) + ' to ' + money(r.value + r.moe) : 'Not published', !k ? '' : ties.has(r.id) ? 'Yes' : 'No']}))}; };


  const PAY_KEYS = ['rose', 'close', 'fell'];
  const PAY_LABELS = {rose:'Pay clearly rose', close:'Too close to call a change', fell:'Pay clearly fell'};
  const payTest = {rose:x => x.clear && x.change > 0, close:x => !x.clear, fell:x => x.clear && x.change < 0};
  const payPairs = (st, g) => { const L = window.ATLAS_INVESTIGATIONS.local; return countyIds(L.places, st).map(id => [id, H().payPair(id, g)]).filter(([, x]) => x); };
  const payCount = (st, g, key) => { const pairs = payPairs(st, g); return {n:pairs.filter(([, x]) => payTest[key](x)).length, total:pairs.length}; };
  reg('local-earnings', {base:'local-pay', keys:PAY_KEYS, mapAt:atUS, mapShows:countyMap('change in pay'),




    adjust(items, s) {
      if (!atUS(s)) return;
      const key = s.groupView, g = [0, 1, 2].includes(Number(s.payGroup)) ? Number(s.payGroup) : 0;
      const L = window.ATLAS_INVESTIGATIONS.local, v = stateShares('pay/' + key + '/' + g, stateIds(L.places), st => payCount(st, g, key));
      const title = {rose:'Share of counties where pay clearly rose', close:'Share of counties where a change in pay was too close to call', fell:'Share of counties where pay clearly fell'}[key];
      fit(items, 'local-pay', s, {title, value:id => finite(v[id]) ? v[id] : null, scope:'state', format:in100Text, legendFormat:in100Key, cuts:shareCuts(v)});
    },
    panel(p, page, tools, card, acc) {
      const m = M(), key = card.groupKey, g = [0, 1, 2].includes(Number(page.payGroup)) ? Number(page.payGroup) : 0;
      const host = hostOf(acc), st = host.kind === 'nation' ? '' : host.id.slice(0, 2), many = st ? m.stateKind(st, true) : 'counties';
      const where = (st ? H().shortOf(st) + ' ' : '') + many, c = payCount(st, g, key), share = 100 * c.n / c.total;
      const whose = ['Pay', 'Men’s pay', 'Women’s pay'][g];
      const lead = {rose:whose + ' clearly rose', close:'A change in ' + lowerFirst(whose) + ' was too close to call', fell:whose + ' clearly fell'}[key];
      const answer = [lead + ' in ' + m.countWords(c.n) + ' of the ' + m.countWords(c.total) + ' ' + where + ' with a figure, after adjusting for rising prices.',
        ...(c.n < c.total && c.total !== 100 ? ['That is ' + m.aboutShare(share, false) + '.'] : []), 'Clearly means by more than the survey’s margin of error.'];

      const bars = in100Bars('Counties by the change in middle pay', 'Per 100 ' + where + ' with a figure.', PAY_KEYS.map(k => { const x = payCount(st, g, k);
        return {label:PAY_LABELS[k], value:100 * x.n / x.total, text:countShare(x.n, x.total), chosen:k === key}; }));

      const groups = in100Bars('The same count by whose pay', 'Per 100 ' + where + ' with a figure for that group.', [[0, 'All workers'], [2, 'Women'], [1, 'Men']].map(([k, label]) => { const x = payCount(st, k, key);
        return {label, value:100 * x.n / x.total, text:countShare(x.n, x.total), chosen:k === g}; }));
      const mapNote = p.kind === 'nation' ? 'The map shades each state by the same share of its counties.' : 'The map shows each county’s own change in pay. A change inside the margin has its own colour. ' + pinNote(p, acc);
      return {heading:'In how many ' + where + ' ' + {rose:'did ' + lowerFirst(whose) + ' clearly rise', close:'was a change in ' + lowerFirst(whose) + ' too close to call', fell:'did ' + lowerFirst(whose) + ' clearly fall'}[key] + '?',
        people:capital(where) + ' with a figure', instead:'the ' + many + ' of ' + areaName(st || 'US'),
        html:answerBlock(answer) + sourceLine(acc.source || acc.instead?.account?.source) + bars + groups + note(mapNote, 'gv-map-note'),
        texts:[...answer, 'Counties by the change in middle pay', 'The same count by whose pay', mapNote], model:{answer, n:c.n, total:c.total}};
    }});
  ROWS['local-earnings'] = spec => { const acc = account('local-earnings', placeOf(spec.p), {payGroup:spec.g}), host = hostOf(acc), st = host.kind === 'nation' ? '' : host.id.slice(0, 2);
    const all = payPairs(st, spec.g), rows = all.filter(([, x]) => payTest[spec.k](x)), many = st ? M().stateKind(st, true) : 'counties', L = window.ATLAS_INVESTIGATIONS.local;
    const [early, late] = L.periods.map(x => M().spanWords(x)), name = id => st ? H().shortOf(id) : H().nameOf(id);
    return {caption:whole(rows.length) + ' of the ' + whole(all.length) + ' ' + many + ' with a figure: ' + lowerFirst(PAY_LABELS[spec.k]) + '. Middle yearly pay in ' + L.earningsDollarYear + ' dollars.',
      columns:[capital(M().stateKind(st || '00')), 'Middle pay, ' + early, 'Middle pay, ' + late, 'Change after prices'],
      rows:rows.sort((a, b) => name(a[0]).localeCompare(name(b[0]))).map(([id, x]) => ({cells:[name(id), money(x.a.value), money(x.b.value), (x.pct > 0 ? '+' : '') + x.pct.toFixed(1) + '%']}))}; };


  const FIFTH_LABELS = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
  reg('distribution', {base:'place-income-fifths', keys:['top-fifth', 'bottom-fifth'], mapAt:sel => H().fifthsRow(sel?.place || 'US').ok, mapShows:countyMap('part'),


    adjust(items, s) {
      if (s.groupView !== 'bottom-fifth') return;
      const m = items.find(x => x.id === 'place-income-fifths');
      if (!m) return;
      const value = id => { const f = H().fifthsRow(id); return f.ok ? f.shares[0].value : null; };
      const F = window.ATLAS_PLACE_FIFTHS.places, st = atUS(s) ? '' : String(s.place).slice(0, 2);
      const cuts = I().quartileCuts((st ? countyIds(F, st) : stateIds(F)).map(value));
      fit(items, 'place-income-fifths', s, {title:'Bottom fifth’s part of every $100 of income', value, cuts:cuts || m.cuts});
    },
    panel(p, page, tools, card, acc) {
      const host = hostOf(acc), id = host.kind === 'nation' ? 'US' : host.id, f = H().fifthsRow(id), i = card.groupKey === 'top-fifth' ? 4 : 0;

      const x = f.shares[i], word = i ? 'top' : 'bottom', dollars = n => '$' + n.toFixed(1);
      const lead = 'the ' + word + ' fifth of households got ' + dollars(x.value) + ' of every $100 of household income.';
      const placed = id === 'US' ? capital(lead) : 'In ' + areaName(id) + ', ' + lead;
      const answer = [placed, ...(x.moe > 2 ? ['The survey puts it between ' + dollars(x.value - x.moe) + ' and ' + dollars(x.value + x.moe) + '.'] : []),
        'A fifth is 1 in 5 households, ranked by income before taxes.'];
      const chart = tools.chart({kind:'bars', format:'dollars1', values:FIFTH_LABELS.map((l, k) => [l, f.shares[k].value]), margins:f.shares.map(s => s.moe), chosen:[FIFTH_LABELS[i]]}, {title:'Each fifth’s part of every $100'});

      let related = '';
      if (id === 'US') {
        const st = stateIds(window.ATLAS_PLACE_FIFTHS.places).map(s => H().fifthsRow(s)).filter(r => r.ok).map(r => r.shares[i].value).sort((a, b) => a - b);
        if (st.length > 1) related = 'Across the states, the ' + word + ' fifth’s part ran from ' + dollars(st[0]) + ' to ' + dollars(st.at(-1)) + '.';
      } else {
        const ws = [id.length === 5 ? id.slice(0, 2) : null, 'US'].filter(Boolean).map(w => [w, H().fifthsRow(w)]).filter(([, r]) => r.ok);
        if (ws.length) related = 'The ' + word + ' fifth got ' + ws.map(([w, r]) => dollars(r.shares[i].value) + ' in ' + areaName(w)).join(' and ') + '.';
      }
      const mapNote = id === p.id || p.kind === 'nation' ? '' : 'The map shows each county’s own part. ' + capital(H().shortOf(p.id)) + ' has no figure of its own.';
      return {heading:'How much of every $100 of income did the ' + word + ' fifth get' + (id === 'US' ? '' : ' in ' + areaName(id)) + '?', people:'All households, ranked by income', instead:areaName(id),
        html:answerBlock(answer) + sourceLine(acc.source || acc.instead?.account?.source) + chart + note(related, 'gv-related') + note(mapNote, 'gv-map-note'),
        texts:[...answer, 'Each fifth’s part of every $100', related, mapNote], model:{answer, value:x.value, related}};
    }});
  ROWS.distribution = spec => { const acc = account('distribution', placeOf(spec.p), {}), host = hostOf(acc), id = host.kind === 'nation' ? 'US' : host.id, f = H().fifthsRow(id), i = spec.k === 'top-fifth' ? 4 : 0;
    return {caption:'Each fifth’s part of every $100 of household income in ' + areaName(id) + ', ' + M().spanWords(window.ATLAS_PLACE_FIFTHS.period) + '.', columns:['Fifth', 'Part of every $100', '90% margin'],
      rows:FIFTH_LABELS.map((l, k) => ({mark:k === i, cells:[l, '$' + f.shares[k].value.toFixed(1), '$' + f.shares[k].moe.toFixed(2)]}))}; };




  const fifthIndex = v => Math.max(0, ['q1', 'q2', 'q3', 'q4', 'q5'].indexOf(v));
  reg('compare-fifths', {base:'fifth-cutoffs', keys:['state', 'united-states', 'lowest-state', 'highest-state'], mapShows:countyMap('line'),
    panel(p, page, tools, card, acc) {
      const m = M(), id = card.areaId, n = fifthIndex(page.incomeFifth), name = H().fifthNames[n];
      const cuts = H().fifthsRow(id).cuts.map(x => x.value);
      const year = m.dollarPhrase('place-income-fifths.cutoff', {}).replace(/\D/g, '');
      const said = n === 0 ? 'had up to ' + money(cuts[0]) : n === 4 ? 'had more than ' + money(cuts[3]) : 'had from ' + money(cuts[n - 1]) + ' to ' + money(cuts[n]);

      const answer = ['In ' + areaName(id) + ', the ' + name + ' fifth of households ' + said + ' a year before taxes.',
        ...(card.groupKey === 'lowest-state' || card.groupKey === 'highest-state' ? ['That is ' + (/^Among/.test(card.lines[0]) ? '' : 'the ') + lowerFirst(card.lines[0]).replace(/\.$/, '') + '.'] : [])];
      const chart = tools.chart({kind:'bars', format:'money', values:['Lowest', 'Second', 'Middle', 'Fourth'].map((l, i) => [l + ' fifth: up to', cuts[i]]), chosen:[['Lowest', 'Second', 'Middle', 'Fourth'][Math.min(n, 3)] + ' fifth: up to']},
        {title:'Where each fifth ends in ' + areaName(id)});

      const host = hostOf(acc), line = Math.min(n, 3);
      const ids = [...new Set([host.kind === 'nation' ? null : host.id, host.kind === 'county' ? host.id.slice(0, 2) : null, id, 'US'].filter(Boolean))];
      const same = ids.map(a => [a, H().fifthsRow(a).cuts?.[line]]).filter(([, c]) => c && finite(c.value) && finite(c.moe) && c.moe <= 0.3 * c.value);
      const chart2 = same.length > 1 ? tools.chart({kind:'bars', format:'money', values:same.map(([a, c]) => [a === 'US' ? 'United States' : H().shortOf(a), c.value]), chosen:[id === 'US' ? 'United States' : H().shortOf(id)]},
        {title:'The same line in each area'}) : '';
      const mapNote = host.kind === 'nation' ? 'The map shows this line for each state.' : 'The map still shows this line for each ' + M().stateKind(host.id) + ', not for ' + areaName(id) + ' as a whole. ' + pinNote(p, acc);
      return {heading:'Where does the ' + name + ' fifth ' + (n === 4 ? 'start' : 'end') + ' in ' + areaName(id) + '?', people:'All households, ranked by income', instead:areaName(id),
        html:answerBlock(answer) + sourceLine('Source: ' + m.recordFor('place-income-fifths.cutoff').source.reader + ', ' + m.spanWords(window.ATLAS_PLACE_FIFTHS.period) + ', in ' + year + ' dollars.') + chart + chart2 + note(mapNote, 'gv-map-note'),
        texts:[...answer, 'Where each fifth ends in ' + areaName(id), chart2 ? 'The same line in each area' : '', mapNote], model:{answer, area:id, cuts}};
    }});
  ROWS['compare-fifths'] = spec => { const card = cardOf('compare-fifths', placeOf(spec.p), {incomeFifth:spec.n || undefined}, spec.k); if (!card) return null;
    const c = H().fifthsRow(card.areaId).cuts, line = Math.min(fifthIndex(spec.n), 3);
    return {caption:'The income lines between the fifths in ' + areaName(card.areaId) + ', ' + M().spanWords(window.ATLAS_PLACE_FIFTHS.period) + ', household income a year before taxes.', columns:['Line', 'Amount', '90% margin'],
      rows:['Lowest', 'Second', 'Middle', 'Fourth'].map((l, k) => ({mark:k === line, cells:[l + ' fifth ends' + (k === 3 ? ' and the highest starts' : ''), money(c[k].value), money(c[k].moe)]}))}; };


  const OPP_KEYS = ['fewer', 'close', 'more'];
  const oppCount = (st, ref, skip) => H().oppCounts(st, ref, skip);

  function oppSetting(p, card) {
    const here = card.against === 'place', st = p.kind === 'nation' ? '' : p.id.slice(0, 2), us = H().oppRow('US');
    const ownCounts = st ? oppCount(st, us.low) : null, wide = !ownCounts?.total, area = wide ? '' : st;
    const ref = here ? H().oppRow(p.id).low : us.low;
    return {here, st, area, ref, c:here ? oppCount(st, ref, p.id) : wide ? oppCount('', us.low) : ownCounts};
  }
  function oppView(story) {
    reg(story, {base:'childhood-opportunity', keys:OPP_KEYS, mapAt:atUS, mapShows:countyMap('figure'),


      adjust(items, s) {


        if (!atUS(s)) {
          const m = items.find(x => x.id === 'childhood-opportunity'), st = String(s.place).slice(0, 2);
          const cuts = m && I().quartileCuts(countyIds(window.ATLAS_CONTEXT.counties, st).map(id => m.value(id)));
          if (cuts) Object.assign(m, {cuts, rangeFollows:'box'});
          return;
        }
        const card = cardOf(story, pinOf(s), s, s.groupView);
        if (!card || card.against === 'place') return;
        const us = H().oppRow('US'), key = s.groupView;
        const v = stateShares('opp/' + key, stateIds(Object.fromEntries(Object.keys(window.ATLAS_CONTEXT.counties).map(id => [id.slice(0, 2), 1]))), st => { const c = oppCount(st, us.low); return {n:c.n[key], total:c.total}; });
        const title = {fewer:'Share of counties where fewer reached the top than in the U.S.', close:'Share of counties too close to call against the U.S.', more:'Share of counties where more reached the top than in the U.S.'}[key];
        fit(items, 'childhood-opportunity', s, {title, value:id => finite(v[id]) ? v[id] : null, scope:'state', format:in100Text, legendFormat:in100Key, cuts:shareCuts(v)});
      },
      panel(p, page, tools, card, acc) {

        const m = M(), key = card.groupKey, {here, st, area, c} = oppSetting(p, card);
        const many = area ? m.stateKind(area, true) : 'counties', where = (here ? 'other ' : '') + (area ? H().shortOf(area) + ' ' : '') + many;
        const than = here ? 'than in ' + H().shortOf(p.id) : 'than in the United States', n = c.n[key];
        const of = n === 0 ? 'None of the ' + m.countWords(c.total) + ' ' + where + ' with an estimate' : n === c.total && c.total > 1 ? 'All ' + m.countWords(c.total) + ' ' + where + ' with an estimate' : m.countWords(n) + ' of the ' + m.countWords(c.total) + ' ' + where + ' with an estimate';
        const ref = than.replace(/^than in /, '');
        const what = {fewer:'had fewer children from lower-income families reach the top fifth than ' + ref + '.', close:'were too close to call against ' + ref + '.',
          more:'had more children from lower-income families reach the top fifth than ' + ref + '.'}[key];

        const answer = [capital(of + ' ' + what), ...(n && n < c.total && c.total !== 100 ? ['That is ' + m.aboutShare(100 * n / c.total, false) + '.'] : []), 'Fewer and more mean by more than the study’s margin of error.'];

        const labelOf = k => bare((acc.cards || []).find(x => x.groupKey === k)?.label || k);
        const bars = in100Bars('Counties against ' + ref, 'Per 100 ' + where + ' with an estimate.', OPP_KEYS.map(k => ({label:labelOf(k), value:100 * c.n[k] / c.total, text:countShare(c.n[k], c.total), chosen:k === key})));

        const ids = here ? countyIds(window.ATLAS_CONTEXT.counties, st).filter(id => id !== p.id).map(H().oppRow).filter(r => r.low && H().oppVersus(r.low, H().oppRow(p.id).low) === key) : [];
        const list = ids.length ? 'They are ' + listJoin(ids.sort((a, b) => b.low.value - a.low.value).map(r => H().shortOf(r.id))) + '.' : '';
        const names = list && list.split(/\s+/).length <= 25 ? list : '';
        const mapNote = p.kind === 'nation' ? 'The map shades each state by the same share of its counties.' : 'The map shows each county’s own share of children who reached the top fifth. ' + pinNote(p, acc);
        return {heading:'In how many ' + where + ' ' + {fewer:'did fewer children reach the top ' + than, close:'was it too close to call against ' + ref, more:'did more children reach the top ' + than}[key] + '?',
          people:'Children from lower-income families', instead:area ? 'the ' + many + ' of ' + H().shortOf(area) : 'all counties of the 50 states and D.C.',
          html:answerBlock(answer) + sourceLine(acc.source || acc.instead?.account?.source) + bars + note(names, 'gv-names') + note(mapNote, 'gv-map-note'),
          texts:[...answer, 'Counties against ' + ref, names, mapNote], model:{answer, n, total:c.total}};
      }});
    ROWS[story] = spec => { const p = placeOf(spec.p), card = cardOf(story, p, {}, spec.k); if (!card) return null;
      const {st, area, ref, here} = oppSetting(p, card), many = area ? M().stateKind(area, true) : 'counties';
      const ids = countyIds(window.ATLAS_CONTEXT.counties, area).filter(id => !(here && id === p.id)), rows = ids.map(H().oppRow).filter(r => r.low);
      const inGroup = rows.filter(r => H().oppVersus(r.low, ref) === spec.k), name = id => area ? H().shortOf(id) : H().nameOf(id);
      return {caption:whole(inGroup.length) + ' of the ' + whole(rows.length) + ' ' + (here ? 'other ' : '') + many + ' with an estimate: ' + lowerFirst(bare(card.label)).replace(/\.$/, '') + '.', columns:[capital(M().stateKind(area || '00')), 'Reached the top fifth, per 100', '90% margin, per 100'],
        rows:inGroup.sort((a, b) => name(a.id).localeCompare(name(b.id))).map(r => ({cells:[name(r.id), r.low.value.toFixed(1), r.low.moe.toFixed(1)]}))}; };
  }
  oppView('mobility');
  oppView('local-mobility');
})();
