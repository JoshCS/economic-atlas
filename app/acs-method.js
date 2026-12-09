(() => {
  'use strict';
  const originalLocal=window.ATLAS_LOCAL_CONTEXT, originalSeries=window.ATLAS_SERIES;
  const variance=window.ATLAS_RENT_VARIANCE;
  const latest=1, groups=variance.groups;
  const localPlaces={...originalLocal.places}, seriesPlaces={...originalSeries.places};
  for(const [id,record] of Object.entries(variance.places)){
    const base=originalLocal.places[id];
    const corrected=(group,periods)=>[periods[0],{...periods[latest],moe:record.margins[groups.indexOf(group)]}];
    const overall=corrected('all',base.overall);
    localPlaces[id]={...base,overall,under50:corrected('under50',base.under50),atLeast50:corrected('atLeast50',base.atLeast50),
      rent:[base.rent[0],base.rent[latest].map((band,i)=>({...band,moe:record.margins[groups.indexOf(String(i))]}))]};
    seriesPlaces[id]={...originalSeries.places[id],moe:overall[latest].moe};
  }
  const local={...originalLocal,places:localPlaces};
  const series={...originalSeries,places:seriesPlaces,placeMetric:{...originalSeries.placeMetric,
    moeMethod:'County and county-equivalent 2020–2024 shares use Census variance replicates or its boundary formula. Other geographies use the published-cell approximation.',
    moeSourceUrl:'https://www.census.gov/programs-surveys/acs/data/variance-tables.html'}};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const format=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'unavailable';
  const groupsByBand=['Under $20,000','$20,000–$34,999','$35,000–$49,999','$50,000–$74,999','$75,000 or more'];
  const denominators={'0':[25],'1':[29],'2':[33],'3':[37],'4':[41],under50:[25,29,33],atLeast50:[37,41],all:[2,3,4,5,6,7,8,9,10]};
  function geo(id){
    if(id==='US')return {code:'0100000US',query:'us:1',kind:'nation'};
    if(/^\d{2}$/.test(id))return {code:'0400000US'+id,query:'state:'+id,kind:'state'};
    if(/^\d{5}$/.test(id))return {code:'0500000US'+id,query:'county:'+id.slice(2)+'&in=state:'+id.slice(0,2),kind:'county'};
    return null;
  }
  function get(place,band='',year=2024){
    const id=typeof place==='string'?place:place?.id, group=String(band??'')||'all';
    const index=[2019,2024].indexOf(+year), region=geo(id);
    if(!region || !Object.hasOwn(localPlaces,id) || !Object.hasOwn(denominators,group) || index<0)return null;
    const name=originalSeries.places[id].name;
    const table=group==='all'?'B25070':'B25106';
    const denominator=denominators[group], numerator=group==='all'?[7,8,9,10]:denominator.map(n=>n+3);
    const variable=i=>table+'_'+String(i).padStart(3,'0')+'E';
    const isBand=/^\d$/.test(group);
    const title=isBand?groupsByBand[Number(group)]:({all:'All eligible renters',under50:'Household income under $50,000',atLeast50:'Household income of $50,000 or more'})[group];
    const lookup=placeData=>isBand?placeData.rent[index]?.[+group]:placeData[group==='all'?'overall':group][index];
    const source=originalLocal.files.find(f=>f.year===+year&&f.table===table);
    const observed=lookup(localPlaces[id]);
    const estimate=observed?{num:observed.num,den:observed.den,pct:observed.pct,moe:observed.moe}:{num:null,den:null,pct:null,moe:null};
    const status=!observed?'missing-period':estimate.den===0?'empty-denominator':
      !Number.isFinite(estimate.pct)||!Number.isFinite(estimate.moe)?'missing-estimate':estimate.moe>10?'too-imprecise':'supported';
    const fields=[...new Set([...numerator,...denominator])];
    const raw={};
    const exact=index===latest?variance.places[id]:null;
    if(table==='B25070' && exact) exact.overallCells.forEach((count,i)=>{raw[variable(i+2)]=count;});
    if(table==='B25106'){
      const bands=originalLocal.places[id].rent[index];
      if(bands)bands.forEach((b,i)=>{const n=25+4*i;raw[variable(n)]=b.den;raw[variable(n+3)]=b.num;});
      if(exact){
        raw[variable(45)]=exact.excluded[0];
        raw[variable(46)]=exact.excluded[1];
        raw[variable(24)]=originalLocal.places[id].overall[index].den+exact.excluded[0]+exact.excluded[1];
      }
    }
    const vre=exact?variance.inputs['2024-county-'+table.toLowerCase()+'.zip']:null;
    const boundary=exact?.boundary?.includes(groups.indexOf(group));
    const archive=year==2024?variance.inputs['2024-'+table.toLowerCase()+'-metadata.json']:null;
    const marginMethod=!exact?'Approximation using published count margins, summed in quadrature and propagated as a subset proportion, with the ratio fallback.':
      boundary?'Census boundary method (equations 4–5) for a zero, 100% or zero-variance percentage.':'Census successive difference replication. Recompute the share in each of the 80 replicates and take 1.645 times its design standard error.';
    let comparison=null;
    if(group==='under50' && exact){
      const all=localPlaces[id].overall[latest];
      const margin=exact.under50MinusAllMoe;
      const difference=estimate.den>0 && all.den>0 ? Number((100*(estimate.num/estimate.den-all.num/all.den)).toFixed(2)) : null;
      comparison={label:'Under $50,000 minus all eligible renters',difference,margin,unit:'percentage points',confidence:90,
        displayable:status==='supported' && Number.isFinite(all.moe) && all.moe<=10 && Number.isFinite(margin) && margin<=10,
        allNumerator:all.num,allDenominator:all.den,
        method:'The two groups overlap. Recalculate both shares within each B25106 replicate and take the difference before measuring its sampling error. An interval is withheld for empty, boundary or zero-variance cases.'};
    }
    return {
      schema:'economic-atlas/rent-receipt/v1',status,displayable:status==='supported',kind:'Derived from public survey counts',
      place:{id,name,level:region.kind},period:originalLocal.periods[index],incomeGroup:title,table,
      who:'Renter households paying cash rent with a measurable rent-to-income share'+(group==='all'?'.':', in the selected income group.'),
      what:'Gross rent, including tenant-paid utilities, equal to 30% or more of household income.',
      exclusions:'Renters with zero or negative income and households paying no cash rent fall outside the income groups. Group quarters are outside renter households.',
      estimate,uncertainty:{level:90,unit:'percentage points',method:marginMethod,
        summaryFileApproximation:lookup(originalLocal.places[id])?.moe??null,
        designBasedMargin:exact?estimate.moe:null,source:vre?.url||originalLocal.moeSourceUrl,
        guidance:exact?variance.inputs['2024-variance-guidance.pdf'].url:originalLocal.moeSourceUrl,
        threshold:'The Atlas withholds a headline or map color above a 10-point margin or when the share or margin is missing.'},
      comparison,calculation:{formula:'100 × sum(numerator fields) / sum(denominator fields)',numeratorFields:numerator.map(variable),
        denominatorFields:denominator.map(variable),cells:raw,
        excludedCountyCounts:exact?{zeroOrNegativeIncome:exact.excluded[0],noCashRent:exact.excluded[1]}:null},
      sources:{table:'https://data.census.gov/table/ACSDT5Y'+year+'.'+table+'?g='+region.code,
        definitions:'https://api.census.gov/data/'+year+'/acs/acs5/groups/'+table+'.html',
        apiQuery:'https://api.census.gov/data/'+year+'/acs/acs5?get=NAME,'+fields.flatMap(i=>[variable(i),variable(i).replace(/E$/,'M')]).join(',')+'&for='+region.query,
        summaryFile:source,replicateFile:vre,fieldDefinitionsFile:archive,
        endpointWeights:boundary?variance.inputs['2024-average-weights.csv']:null,
        independentCountyCheck:exact?{checked:variance.sourceChecked,status:variance.apiStatus}:null},
      limits:'These are estimated households, not a count of survey interviews. This does not measure missed rent, eviction or what caused a household’s housing costs.'
    };
  }
  function render(place,band='',year=2024){
    const r=get(place,band,year);
    if(!r)return '';
    const count=r.estimate, status=r.status;
    const finding=r.displayable?('About '+format(count.num)+' of '+format(count.den)+' eligible households spent at least 30% of their income on rent and utilities. The estimate is '+format(count.pct)+'%, with a 90% margin of ±'+format(count.moe)+' percentage points.'):
      status==='missing-period'?'This survey period has no matching observation on these boundaries.':
      status==='empty-denominator'?'The survey estimated zero eligible households for this group. A percentage cannot be calculated.':
      'The survey is too imprecise to give a reliable percentage for this group in this place. The download includes the available counts and margins.';
    let contrast='';
    if(r.comparison?.displayable){
      const c=r.comparison;
      contrast='<p>The under-$50,000 share was '+format(Math.abs(c.difference))+' percentage points '+(c.difference>=0?'above':'below')+' the rate for all eligible renters. The 90% margin for that difference is ±'+format(c.margin)+' points.</p>';
    }
    const href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(r,null,2));
    return '<details class="method rent-receipt"><summary>Where does this number come from?</summary>'+
      '<p class="evidence-scope">'+esc(r.place.name)+' · '+esc(r.period)+' · '+esc(r.incomeGroup)+'</p><p>'+esc(finding)+'</p>'+
      contrast+'<p>'+esc(r.who)+' '+esc(r.exclusions)+'</p><p>'+esc(r.uncertainty.method)+'</p>'+
      '<p><a href="'+esc(r.sources.table)+'" target="_blank" rel="noopener noreferrer">Census table '+esc(r.table)+'</a> · '+
      '<a download="atlas-rent-'+esc(r.place.id)+'-'+esc(String(band||'all'))+'-'+esc(year)+'.json" href="'+esc(href)+'">Download the calculation (JSON)</a></p></details>';
  }



  const share=estimate=>estimate&&Number.isFinite(estimate.num)&&Number.isFinite(estimate.den)&&estimate.den>0?100*estimate.num/estimate.den:estimate?.pct??null;
  window.ATLAS_RENT_RECEIPTS={get,render,local,series,share};
})();
