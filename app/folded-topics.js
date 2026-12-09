(() => {
  'use strict';


  const hosted = {



    'renters-kids':['income', 'breakdown'],
    'retirement-income':['income', 'breakdown'],
    'asec-parent-home':['living-with-parents', 'breakdown'],
    burden:['groceries', 'breakdown'],
    'food-budget-shares':['groceries', 'breakdown'],
    'down-payment-help':['home-entry', 'breakdown'],
    service:['ownership-age', 'breakdown'],
    'tenure-cash':['ownership-age', 'breakdown'],
    'age-history':['ownership-age', 'breakdown'],
    wealth:['ownership-age', 'breakdown'],
    middle:['ownership-age', 'breakdown'],
    'shared-growth':['distribution', 'breakdown'],
    'top-wealth':['distribution', 'breakdown'],
    stocks:['distribution', 'breakdown'],
    'cohort-distribution':['distribution', 'breakdown'],
    'joint-saving':['local-fifth-means', 'breakdown'],
    'family-wealth':['local-mobility', 'breakdown'],
    'parent-wealth-odds':['local-mobility', 'breakdown']
  };

  const deskOnly = {fed:'fed', 'wealth-cash':'wealth-and-cash'};

  const replaces = {'shared-growth':'gains'};


  const sentenceOnly = new Set(['family-wealth']);


  const onMap = {'retirement-income':'social-security-households', stocks:'dividend-returns'};

  const labels = {
    'retirement-income':'Social Security in older households’ income, United States',
    'renters-kids':'Income of renter households with children, United States',
    'age-history':'Wealth of families in their thirties over time, United States',
    'asec-parent-home':'Adults aged 25 to 34 living with a parent, United States',
    burden:'Food spending out of income, by income group, United States',
    'food-budget-shares':'Food’s share of spending, by income group, United States',
    'down-payment-help':'Family help with a first down payment, United States',
    service:'Homeownership at 35 on service career paths, United States',
    'tenure-cash':'Wealth of owners and renters in their thirties, United States',
    wealth:'Wealth by generation, United States',
    middle:'Wealth of the middle family at 35, two generations, United States',
    'shared-growth':'Who got the growth in household income, United States',
    'top-wealth':'Wealth held by the richest tenth, families in their thirties, United States',
    stocks:'Stock ownership by income, United States',
    'cohort-distribution':'Wealth of the middle family in its thirties, United States',
    'joint-saving':'Spending and income by income group, United States',
    'family-wealth':'Parents’ wealth and their children’s wealth, United States',
    'parent-wealth-odds':'Children of the wealthiest families who stay wealthy, United States',
    fed:'Federal Reserve rate decision, United States',
    'wealth-cash':'Wealth and money in the bank, United States'
  };

  const money = n => '$' + Math.round(n).toLocaleString('en-US');

  const edge = n => window.ATLAS_MEASURES?.edgeShare?.(Math.round(n)) || null;
  const in100 = n => edge(n) || Math.round(n) + ' in 100';
  const value = (v, i) => v.comparison?.values?.[i]?.[1];
  const said = (v, re, f) => { const m = String(v.answerText || '').match(re); return m ? f(m) : ''; };
  const headlines = {
    'retirement-income':v => in100(value(v, 0)) + ' get half or more of their income from it',
    'renters-kids':v => money(value(v, 0)) + ' a year for the middle household',
    'age-history':v => { const d = v.comparison?.panels?.[0]?.values || []; return d.length ? money(d[0][1]) + ' in ' + d[0][0] + ', ' + money(d.at(-1)[1]) + ' in ' + d.at(-1)[0] + ' for the middle family' : ''; },
    'asec-parent-home':v => { const e = edge(value(v, 0)); return e ? e[0].toUpperCase() + e.slice(1) : 'About ' + in100(value(v, 0)); },
    burden:v => '$' + Math.round(value(v, 0)) + ' of each $100 for the lowest fifth',
    'food-budget-shares':v => value(v, 0).toFixed(1) + '% for the lowest fifth, ' + value(v, 4).toFixed(1) + '% for the highest',
    'down-payment-help':v => in100(value(v, 0)) + ' young first-time owners',
    service:v => in100(value(v, 0)) + ' then ' + in100(value(v, 1)),
    'tenure-cash':v => money(value(v, 0)) + ' for owners, ' + money(value(v, 1)) + ' for nonowners',
    wealth:v => money(value(v, 0)) + ' then ' + money(value(v, 1)) + ' on average',
    middle:v => money(value(v, 0)) + ' then ' + money(value(v, 1)),
    'shared-growth':v => said(v, /about (\$\d+) went to the highest-income fifth and (\$\d+) to the lowest/, m => m[1] + ' of each added $100 to the highest fifth, ' + m[2] + ' to the lowest'),
    'top-wealth':v => '$' + Math.round(v.comparison.values.at(-1)[1]) + ' of each $100 in ' + v.comparison.values.at(-1)[0],
    stocks:v => v.comparison.values.map(r => r[1]).join(', ').replace(/, (\d+)$/, ' and $1') + ' in 100 families',
    'cohort-distribution':v => said(v, /had (\$[\d,]+) in (\d{4}) and (\$[\d,]+) in (\d{4})/, m => m[1] + ' in ' + m[2] + ', ' + m[3] + ' in ' + m[4]),
    'joint-saving':v => said(v, /about (\$\d+) in expenses for every \$100/, m => m[1] + ' of expenses per $100 of income for the lowest fifth'),
    'family-wealth':v => said(v, /about (\w+) places higher/, m => 'Children rank about ' + m[1] + ' places higher for every ten places of their parents'),
    'parent-wealth-odds':v => value(v, 4) + '% stay in the highest fifth',
    fed:() => '',
    'wealth-cash':v => in100(value(v, 0)) + ' against ' + in100(value(v, 1))
  };

  const folded = id => Object.hasOwn(hosted, id) || Object.hasOwn(deskOnly, id);
  const listed = id => !folded(id) && Object.hasOwn(window.ATLAS_STORIES?.stories || {}, id);
  const hostOf = id => hosted[id]?.[0] || null;
  const on = host => Object.keys(hosted).filter(id => hosted[id][0] === host);

  const shown = id => on(hostOf(id)).filter(x => hosted[x][1] === hosted[id][1]).indexOf(id) === 0;

  function target(id) {
    if (Object.hasOwn(hosted, id)) return {story:hosted[id][0], fold:id, tab:hosted[id][1], open:!shown(id)};
    if (Object.hasOwn(deskOnly, id)) return {desk:deskOnly[id], fold:id};
    return {story:id};
  }



  function links(ids, current = '') {
    const out = [];
    for (const id of ids || []) {
      const t = target(id), fold = t.fold || '';
      if (!t.story || (t.story === current && !fold) || out.some(x => x.id === t.story && x.fold === fold)) continue;
      out.push({id:t.story, fold});
    }
    return out;
  }


  const chosen = {
    burden:s => s.foodDenominator === 'spending' ? 'Food spending out of total spending, by income group, United States' : null,
    'food-budget-shares':s => s.foodPurchases === 'Groceries' ? 'Groceries’ share of spending, by income group, United States' : null,
    'cohort-distribution':s => ({mean:'Average wealth of families in their thirties, United States',
      negativePct:'Families in their thirties who owe more than they own, United States', ownerPct:'Families in their thirties who own a home, United States',
      topShare:'Wealth held by the richest tenth, families in their thirties, United States'})[s.wealthMetric] || null,
    'parent-wealth-odds':s => ({q1:'Children who end up in the lowest fifth for wealth, by parents’ wealth, United States',
      q2:'Children who end up in the second fifth for wealth, by parents’ wealth, United States', q3:'Children who end up in the middle fifth for wealth, by parents’ wealth, United States',
      q4:'Children who end up in the fourth fifth for wealth, by parents’ wealth, United States'})[s.childWealthFifth] || null
  };
  const label = (id, s) => (s && chosen[id]?.(s)) || labels[id] || '';

  const topics = () => Object.keys(window.ATLAS_STORIES?.stories || {}).filter(listed);




  function block(id, place, page = {}) {
    const P = window.ATLAS_PANEL, M = window.ATLAS_MEASURES, stories = window.ATLAS_STORIES.stories;

    const sel = {view:'story', story:id, place:place.id, ...(page.foldSel?.[id] || {})};
    const v = P.view(id, place, sel);
    const measure = v.answer.measure, asel = v.answer.selection || sel;
    const record = measure ? M.recordFor(measure) : null;
    const people = measure ? M.peoplePhrase(measure, asel, 'short') : '';
    const period = measure ? P.periodWords(measure, asel) : '';
    const dollars = measure && v.a.money !== false && /\$/.test(record?.unit || '') ? M.dollarPhrase(measure, asel) : '';
    const kind = measure ? P.kindLine(measure, asel) : null;
    const where = String(measure ? M.placePhrase(measure, place, asel, 'name') || 'United States' : 'United States').replace(/^the /, '');

    const readings = window.atlasReadings({page:sel, place});
    const rows = P.cards(readings, {place, page:sel, readings:window.atlasReadings, panel:P.panelNumbers(v), spare:P.spares(id, sel, place)});
    const main = measure ? {measure, place, selection:asel} : null;
    const cards = rows.map(r => {
      const at = r.comparisonPlace || place, csel = {...sel, ...(r.selection || {}), ...(r.start && r.end ? {start:r.start, end:r.end, cardSpan:true} : {}), place:at.id};
      const face = P.cardFace(r, at, csel), side = {measure:r.measure, place:at, selection:csel, own:r.selection || {}};
      const tag = main && !r.reason ? P.tagFor(main, side) : null;
      const rel = tag ? M.differences(main, side) : null;
      const restated = !!rel && rel.differs.length === 1 && rel.differs[0] === 'period' && !!rel.since && !M.otherDollars(main, side) && String(face.line || '').includes(rel.since);
      return {label:r.label, value:r.reason ? (r.reasonShort || (r.noFigure ? 'No figure' : 'Not published')) : r.value, line:[face.line, face.dollars].filter(Boolean).join(' · '),
        kind:r.reason || face.kind, tag:tag || null, words:restated ? '' : tag || '', measure:r.measure || null, desk:r.desk || null, place:at.id,
        comparisonPlace:r.comparisonPlace?.id || null, reason:r.reason || null, sourceUrl:r.sourceUrl || null, cube:r.cube || null, selection:r.selection || null, start:r.start || null, end:r.end || null};
    });

    const desk = v.a.desk || v.first?.desk || record?.desk || (v.comparison?.measure ? M.recordFor(v.comparison.measure)?.desk : null) || cards.find(c => c.desk)?.desk || null;
    let headline = '';
    try { headline = headlines[id]?.(v) || ''; } catch (e) { headline = ''; }
    return {id, host:hostOf(id), tab:hosted[id]?.[1] || null, shown:shown(id), title:v.a.heading || stories[id][1], label:label(id, sel), headline, measure, selection:asel, own:sel,
      filters:v.a.filters || [], period:v.first?.control === 'period' ? v.first.measure || v.first.desk : null,
      ageBridge:window.ATLAS_HOUSING?.followSelection?.(id, hostOf(id), sel)?.ageBridge || '',
      facts:[where, people, period].filter(Boolean).join(' · '), dollars:dollars ? dollars[0].toUpperCase() + dollars.slice(1) + '.' : '',
      kind:kind ? kind.kind : '', source:kind?.source || '', url:kind?.url || null,
      answer:v.answerText, margin:v.margin || null, chart:sentenceOnly.has(id) ? null : v.comparison,
      detail:{chart:sentenceOnly.has(id) ? v.comparison : null, points:[...(v.order ? [v.order] : []), ...v.points, ...v.morePoints], breakdownChart:v.breakdownChart || null,

        receipt:window.ATLAS_READER_EVIDENCE?.opening?.(sel, place) || '',
        timeChart:v.timeChart || null, rest:v.rest || [], evidence:v.a.cards || [], extra:v.a.breakdownExtra || '', cards}, desk, view:v};
  }


  function blocks(host, place, page = {}) {
    const list = on(host);
    if (!list.length) return [];
    const hv = window.ATLAS_PANEL.view(host, place, {...page, view:'story', story:host, place:place.id});
    const shown = new Set([hv.first?.key, ...(hv.rest || []).map(f => f.key)].filter(k => k && !Object.values(replaces).includes(k)));
    return list.map(id => { const b = block(id, place, page); b.detail.rest = b.detail.rest.filter(f => !shown.has(f.key)); return b; });
  }
  window.ATLAS_FOLD = {hosted, deskOnly, replaces, onMap, folded, listed, hostOf, on, shown, target, links, topics, block, blocks, label, labels};
})();
