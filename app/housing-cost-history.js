(() => {
  'use strict';
  const data = window.ATLAS_HOUSING_COST_DATA;
  const metrics = {
    rent: {title:'Median monthly gross rent', unit:'$ per month', column:0, detail:'B25064', supplement:'K202511',
      people:'renters paying cash rent', method:'Monthly gross rent includes the rent and usual tenant-paid utility costs.'},
    income: {title:'Median income of renter households', unit:'$ per year', column:2, detail:'B25119',
      people:'renter households', method:'Income includes the before-tax money income of household members. This group includes renters who pay no cash rent.'},
    ownership: {title:'Households owning their home', unit:'%', column:4, detail:'B25003', supplement:'K202502',
      people:'occupied homes', method:'The ownership rate divides owner-occupied homes by all occupied homes. Vacant homes are excluded.'}
  };


  const keyYears = letter => Object.keys(data.periods).filter(key => key[0] === letter).map(key => Number(key.slice(1))).sort((a,b) => a-b);
  const pooled = keyYears('p'), published = keyYears('a');
  const annual = Array.from({length:published.at(-1)-published[0]+1}, (_, i) => published[0]+i);
  const periodName = year => (year-4)+'–'+String(year).slice(2);
  const periodNames = Object.fromEntries(pooled.map(year => [year, periodName(year)]));

  const runs = years => years.reduce((list, year) => { const last = list.at(-1); if (last && year === last[1]+1) last[1] = year; else list.push([year, year]); return list; }, [])
    .map(([a, b]) => a === b ? String(a) : a+'–'+String(b).slice(2));
  const listed = items => new Intl.ListFormat('en-US').format(items);
  const gap2020 = 'Census did not release its usual one-year estimates in 2020.';
  const has = Number.isFinite;
  const dollars = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  const lookup = id => metrics[id] || metrics.rent;
  const format = (metric, value) => metric === 'ownership' ? value.toFixed(1)+'%' : dollars.format(value);
  const scopeName = place => typeof place === 'string' ? (window.ATLAS_SERIES?.places?.[place]?.name || place) : place.name;
  const idOf = place => typeof place === 'string' ? place : place.id;
  const official = 'https://www.census.gov/programs-surveys/acs/data/data-tables.html';

  function observations(placeId, metric='rent', mode='pooled') {
    const spec = lookup(metric);
    const isAnnual = mode === 'annual';
    return (isAnnual ? annual : pooled).map(year => {
      const key = (isAnnual ? 'a' : 'p') + year;
      const row = data.periods[key]?.[placeId];
      const value = row?.[spec.column] ?? null;
      const moe = row?.[spec.column+1] ?? null;
      const bit = metric === 'ownership' ? 2 : metric === 'rent' ? 1 : 0;
      const supplemental = Boolean(isAnnual && (row?.[8] & bit));
      const tableId = supplemental ? spec.supplement : spec.detail;
      const source = isAnnual ? (supplemental ? 'ACS 1-year supplemental' : 'ACS 1-year detailed') : 'ACS 5-year';
      const available = has(value);


      const usable = available && has(moe) && (metric === 'ownership' ? moe <= 10 : moe <= Math.abs(value)*0.30);
      const status = !available ? (isAnnual && year === 2020 ? gap2020 : 'No estimate on these boundaries')
        : !has(moe) ? 'No usable margin' : !usable ? 'Wide survey margin' : 'Published estimate';
      const sourceKey = metric + (supplemental ? 'Supplement' : '');
      return {period:isAnnual ? String(year) : periodNames[year], year, value, moe, usable, status,
        source:source+' · '+tableId, sourceUrl:data.sources[key]?.[sourceKey] || null,
        owners:metric === 'ownership' ? row?.[7] ?? null : null,
        occupied:metric === 'ownership' ? row?.[6] ?? null : null};
    });
  }

  function method(metric, mode) {
    const time = mode === 'annual'
      ? 'Each estimate uses one year of interviews. '+gap2020+' Smaller counties have fewer annual measures.'
      : 'Each estimate pools five years of interviews. Compare the two nonoverlapping periods.';
    const detail = metric === 'ownership' ? 'The rate’s approximate 90% margin uses the Census subset formula and its ratio fallback when needed. A boundary rate with no usable margin stays out of comparisons.'
      : 'Dollars use the purchasing power of the year shown, or the last year of a five-year period. The displayed dollar change includes inflation.';


    const apart = metric === 'rent' ? 'The data table also gives the middle income of all renter households, including those paying no cash rent. That income is for all renters together. It does not show what happened to renters at any one income.' : '';
    return [lookup(metric).method,time,detail,apart].filter(Boolean).join(' ');
  }

  function table(place, metric='rent', mode='pooled') {
    const spec = lookup(metric);
    const rows = observations(idOf(place),metric,mode);
    const scope = scopeName(place)+' · '+spec.people;
    const period = mode === 'annual' ? listed(runs(published))+' yearly surveys' : listed(pooled.map(periodName))+' surveys';
    const columns = ['Place ID','Place','Survey period',spec.title+' ('+spec.unit+')',
      '90% margin ('+(metric === 'ownership' ? 'percentage points' : spec.unit)+')','Status','Census source','Source URL'];
    if (metric === 'ownership') columns.push('Owner-occupied homes','All occupied homes');

    const income = metric === 'rent' ? observations(idOf(place),'income',mode) : null;
    if (income) columns.push(metrics.income.title+' ('+metrics.income.unit+')','Income 90% margin ('+metrics.income.unit+')','Income status');
    return {title:spec.title,scope,year:period,source:'U.S. Census Bureau · American Community Survey',
      sourceUrl:rows.filter(r => r.sourceUrl).at(-1)?.sourceUrl || official,
      sources:[{label:'Census guidance on comparing survey years',url:data.comparison},
        {label:'How Census estimates survey uncertainty',url:data.errors}],
      method:method(metric,mode), columns,
      rows:rows.map(r => {
        const fields = [idOf(place),scopeName(place),r.period,r.value,r.moe,r.status,r.sourceUrl ? r.source : null,r.sourceUrl];
        if (metric === 'ownership') fields.push(r.owners,r.occupied);
        if (income) { const x = income.find(i => i.year === r.year); fields.push(x?.value ?? null, x?.moe ?? null, x?.status ?? null); }
        return fields;
      })};
  }

  function read(place, metric='rent', mode='pooled') {
    const spec = lookup(metric);
    const rows = observations(idOf(place),metric,mode);

    const last = rows.at(-1);
    const name = scopeName(place);
    const scope = name+' · '+spec.people;
    let answer;
    if (!has(last.value)) {
      answer = 'Census has no '+(mode === 'annual' ? 'single-year' : 'five-year')+' estimate for '+name+' in '+last.period+' for this measure.';
    } else if (metric === 'ownership') {
      answer = 'In '+last.period+', '+(window.ATLAS_MEASURES?.aboutShare?.(last.value,false,true) ?? 'about '+Math.round(last.value)+' in 100')+' occupied homes in '+name+' were owned by the people who lived there.';
    } else if (metric === 'income') {
      answer = 'In '+last.period+', the renter household in the middle in '+name+' had '+format(metric,last.value)+' a year in before-tax income.';
    } else {
      answer = 'In '+last.period+', the middle renter in '+name+' paid '+format(metric,last.value)+' a month for rent and utilities.';
    }
    const margin = has(last.moe) ? 'The 90% survey margin is ±'+(metric === 'ownership' ? last.moe.toFixed(1)+' percentage points' : dollars.format(last.moe))+'.' : '';
    const caveat = last.value != null && !last.usable ? 'The estimate is too uncertain for a close comparison.' : '';
    const fallback = !has(last.value) && mode === 'annual' ? 'The five-year view covers smaller places.' : '';
    return {scope,answer,context:[margin,caveat,fallback].filter(Boolean).join(' '),source:'U.S. Census Bureau · American Community Survey',
      sourceUrl:last.sourceUrl || official, method:method(metric,mode), observations:rows};
  }


  function plot(rows, metric='rent', title=null) {
    const share = metric === 'ownership';
    const label = title || {rent:'Monthly rent and utilities',income:'Yearly renter household income',ownership:'Share of homes owned by their residents'}[metric];
    const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const canPlot = r => r.usable && has(r.value) && has(r.moe) && r.moe >= 0;
    const visible = rows.filter(canPlot);
    if (!visible.length) {
      let message='Choose a survey period to see the figures.';
      if (rows.length) {
        const first=rows[0], last=rows.at(-1);
        const period=first===last ? first.period : first.period+' through '+last.period;
        message=rows.some(r=>has(r.value)) ? 'The available figures for '+period+' have wide or missing survey margins.' :
          'Census has no estimate for this place and measure for '+period+'.';
        if (rows.some(r=>r.year===2020)) message=first===last ? gap2020 : message+' '+gap2020;
      }
      return '<figure class="hh-interval-plot"><figcaption><strong>'+label+'</strong><span>'+escape(message)+'</span></figcaption></figure>';
    }
    let low = 0, high = 100;
    const first = Math.min(...visible.map(r=>r.value-r.moe));
    const last = Math.max(...visible.map(r=>r.value+r.moe));


    if (!share || last-first < 40) {

      const span = last-first || Math.max(Math.abs(first)*0.1, 10);
      const power = 10**Math.floor(Math.log10(span/4));
      const step = [1,2,5,10].find(n=>n*power >= span/4)*power;
      low = Math.floor((first-span*0.04)/step)*step;
      high = Math.ceil((last+span*0.04)/step)*step;
      if (metric==='rent' || share) low=Math.max(0,low);
      if (share) high=Math.min(100,high);
    }
    const pos = n => (100*Math.max(0,Math.min(1,(n-low)/(high-low)))).toFixed(3)+'%';
    const axisLabel = n => share ? Number(n.toFixed(2))+'%' : dollars.format(n);
    const scale = '<div class="hh-interval-scale" aria-hidden="true"><span>'+
      axisLabel(low)+'</span><span>'+axisLabel((low+high)/2)+'</span><span>'+axisLabel(high)+'</span></div>'+
      (low > 0 ? '<p class="hh-interval-start">The scale starts at '+axisLabel(low)+', not at zero.</p>' : '');
    const items = rows.map(r => {
      const period = '<span class="hh-interval-period">'+escape(r.period)+'</span>';
      if (!canPlot(r)) {
        const status = !has(r.value) ? (r.year===2020 ? 'No 2020 survey estimate' : 'No estimate') :
          !has(r.moe) ? 'No survey margin' : 'Too uncertain to compare';
        return '<li>'+period+'<span class="hh-interval-gap">'+status+'</span></li>';
      }


      const track = '<span class="hh-interval-track" aria-hidden="true" style="--left:'+pos(r.value-r.moe)+
        ';--right:'+pos(r.value+r.moe)+';--point:'+pos(r.value)+'"><i></i><b></b></span>';
      const margin = share ? r.moe.toFixed(1)+' percentage points' : dollars.format(r.moe);
      return '<li>'+period+track+'<span class="hh-interval-amount">'+format(metric,r.value)+
        '<span class="sr-only">, 90 percent survey margin, plus or minus '+margin+'</span></span></li>';
    }).join('');
    return '<figure class="hh-interval-plot"><figcaption><strong>'+label+'</strong><span>The dot is the estimate. The line shows its 90% survey range.</span></figcaption>'+
      '<ul role="list">'+items+'</ul>'+scale+'</figure>';
  }

  window.ATLAS_HOUSING_COST_HISTORY = {observations,table,read,plot,years:{annual,pooled},periodName};
})();
