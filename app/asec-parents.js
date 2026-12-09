(() => {
  'use strict';
  const data = window.ATLAS_ASEC_PARENTS;
  const story = 'asec-parent-home', desk = 'asec-parents-age25-34';
  const historyDesk = 'asec-parent-home-history', gapDesk = 'asec-parent-employment-gap';
  const years = Object.keys(data.years), historicalYears = Object.keys(data.history);
  const fmt = n => n.toLocaleString('en-US',{maximumFractionDigits:1});
  const pct = n => fmt(n)+'%';
  const number = n => n.toLocaleString('en-US');
  const esc = val => String(val).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const groupKey = s => Object.hasOwn(data.groups,s.parentWorkGroup)?s.parentWorkGroup:'all';
  const yearKey = s => Object.hasOwn(data.years,s.parentSurveyYear)?String(s.parentSurveyYear):years.at(-1);
  const population = {all:'adults aged 25–34',employed:'employed adults aged 25–34',
    unemployed:'unemployed adults aged 25–34',outside:'adults aged 25–34 outside the labor force'};
  const select = (key,label,options,value) => ({key,label,options,value});
  const selects = list => list.map(y=>[y,y]);
  const mode = s => ['history','work'].includes(s.parentMode)?s.parentMode:'person';
  const modeFilter = s => select('parentMode','What would you like to compare?',
    [['person','A parent anywhere in the household'],['history','The householder’s child'],['work','Employed and unemployed adults']],mode(s));
  const card = (title,body,deskId=desk) => ({title,body,desk:deskId});
  function historySelection(s){
    const end=Object.hasOwn(data.history,s.parentHistoricalYear)?String(s.parentHistoricalYear):'2025';
    const start=Object.hasOwn(data.history,s.parentHistoricalStart)&& +s.parentHistoricalStart<=+end ?
      String(s.parentHistoricalStart):historicalYears[0];
    return {start,end};
  }
  function historyAnswer(start,end){
    const a=data.history[start],b=data.history[end];
    if(start===end)return 'In '+end+', '+pct(b.pct)+' of U.S. adults aged 25–34 lived in a home headed by a parent.';
    return 'The share of U.S. adults aged 25–34 living in a home headed by a parent went from '+pct(a.pct)+' in '+start+' to '+pct(b.pct)+' in '+end+'.';
  }
  const historyLimit='This count misses adults whose parent lives with them but someone else heads the home. The series cannot tell us how often people moved back or why.';
  function employment(year,baseline='2020'){
    const wave=data.years[year], gap=wave.employmentGap, firstGap=data.years[baseline].employmentGap;
    let text='In '+year+', '+pct(wave.groups.employed.pct)+' of employed adults and '+pct(wave.groups.unemployed.pct)+' of unemployed adults aged 25–34 lived with a parent. The gap was '+fmt(gap.pp)+' percentage points, with a 90% margin of '+fmt(1.645*gap.se)+' points.';
    if(year!==baseline){
      const delta=gap.pp-firstGap.pp, bound=1.96*(gap.se+firstGap.se);
      text+=' In '+baseline+', the gap was '+fmt(firstGap.pp)+' points. '+
        (Math.abs(delta)<=bound?'The surveys cannot establish whether the difference between the groups changed.':'The change in the gap exceeds the approximate sampling uncertainty.');
    }
    return text;
  }
  function historyStory(s){
    const {start,end}=historySelection(s), a=data.history[start], b=data.history[end];
    const table=data.tables.find(t=>t.id===historyDesk);
    return {scope:'United States · people aged 25–34 · Census Table AD-1',desk:historyDesk,
      filters:[modeFilter(s),select('parentHistoricalStart','Earlier survey',selects(historicalYears.filter(y=>y<=end)),start),
        select('parentHistoricalYear','Later survey',selects([...historicalYears].reverse()),end)],
      answer:historyAnswer(start,end),context:'In '+end+', this counted about '+fmt(b.child/1e6)+' million of '+fmt(b.population/1e6)+' million people. '+historyLimit,
      chart:{kind:'bars',title:'Child of the householder · ages 25–34',values:start===end?[[end,b.pct]]:[[start,a.pct],[end,b.pct]],format:'pct'},
      cards:[card('What if the parent lives in the adult child’s home?', 'A separate survey calculation can locate a parent anywhere in the household for '+years[0]+' through '+years.at(-1)+'. Choose “A parent anywhere in the household” above to see how much the count changes.',desk)],
      source:table.source,url:data.benchmarkUrl,method:table.method,sources:[{label:'Download Census Table AD-1',url:data.benchmarkFile}],
      follow:['living-with-parents','ownership-age','parent-wealth-odds']};
  }
  function workSelection(s){
    const end=yearKey(s);
    const start=years.includes(s.parentWorkStart)&&s.parentWorkStart<=end?s.parentWorkStart:years[0];
    return {start,end};
  }
  function workFigures(start,end){
    const a=data.years[start].employmentGap, b=data.years[end].employmentGap, period=data.years[end].groups;
    const change=b.pp-a.pp, margin=start===end?0:1.96*(a.se+b.se);
    return {employed:period.employed,unemployed:period.unemployed,gapPoints:b.pp,
      gapMargin90:1.645*b.se,earlierGapPoints:a.pp,changePoints:change,
      lowerChange90:change-margin,upperChange90:change+margin};
  }
  function workStory(s){
    const {start,end}=workSelection(s), evidence=workFigures(start,end);
    return {scope:'United States · employed and unemployed adults aged 25–34',desk:gapDesk,
      filters:[modeFilter(s),select('parentWorkStart','Earlier survey',selects(years.filter(y=>y<=end)),start),
        select('parentSurveyYear','Later survey',selects([...years].reverse()),end)],
      answer:employment(end,start),
      chart:{kind:'bars',title:'Lived with a parent in '+end,values:[['Employed',evidence.employed.pct],['Unemployed',evidence.unemployed.pct]],format:'pct'},
      context:'People looking for work or on layoff make up the unemployed group. People outside the labor force are counted separately. Each group has its own denominator.',
      cards:[card('Does this tell us who moved back home?', 'The survey captures where a person lived and their employment at the interview. It does not tell us which came first or what relatives contributed to the rent.',gapDesk)],
      method:data.tables.find(t=>t.id===gapDesk).method,source:'U.S. Census Bureau · CPS ASEC',url:data.years[end].sourceUrl,
      follow:['living-with-parents','ownership-age','parent-wealth-odds']};
  }
  function read({selection:s={}}={}){
    if(mode(s)==='history')return historyStory(s);
    if(mode(s)==='work')return workStory(s);
    const year=yearKey(s), group=groupKey(s), wave=data.years[year], row=wave.groups[group];
    const early=years[0];
    return {scope:'United States · people aged 25–34 · '+year+' survey',desk,
      filters:[modeFilter(s),select('parentSurveyYear','Survey year',selects([...years].reverse()),year),
        select('parentWorkGroup','Employment at interview',Object.entries(data.groups),group)],
      answer:'In '+year+', about '+Math.round(row.pct)+' in 100 '+population[group]+' in the U.S. shared a household with a parent.',
      context:'That is about '+fmt(row.withParent/1e6)+' million of '+fmt(row.population/1e6)+' million people.',


      pairChart:{kind:'bars',title:'Two ways to count, '+data.groups[group].toLowerCase()+', out of 100',outOf100:true,format:'pct',
        values:[['A parent anywhere in the household',row.pct],['Listed as the householder’s child',row.childOfHouseholderPct]],
        note:'Same people and survey year. The second count includes only adults listed as the householder’s child.'},
      chart:{kind:'line',pct:true,title:'Shared a household with a parent · '+data.groups[group].toLowerCase(),
        values:years.filter(y=>y<=year).map(y=>[y,data.years[y].groups[group].pct])},
      cards:[card('Did the gap between employed and unemployed adults change?',employment(year)+' The survey cannot tell whether losing a job led someone to move.',gapDesk),
        card('Can we go back to '+historicalYears[0]+'?',historyAnswer(historicalYears[0],historySelection({}).end)+' '+historyLimit,historyDesk),
        card('How precise is this estimate?', 'The sample included '+number(row.sample)+' people in this group. The '+year+' estimate is '+pct(row.pct)+' with a 90% margin of '+fmt(row.moe)+' percentage points. '+
          (year!==early?'In '+early+', the same measure was '+pct(data.years[early].groups[group].pct)+'. ':'')+'People were counted where the survey recorded them that year.')],
      source:'U.S. Census Bureau · '+year+' ASEC person records',url:wave.sourceUrl,
      sources:[{label:'Published Census Table AD-1',url:data.benchmarkUrl},{label:'Census survey field definitions',url:data.documentation}],
      method:data.method,follow:['living-with-parents','ownership-age','parent-wealth-odds']};
  }

  function readings(id,s){
    if(id!==story)return [];
    if(mode(s)==='work'){
      const {start,end}=workSelection(s), figures=workFigures(start,end);
      const cards=['employed','unemployed'].map(g=>{
        const a=data.years[start].groups[g],b=data.years[end].groups[g];
        return {label:data.groups[g]+' adults',value:pct(b.pct),scope:'Lived with a parent · U.S. ages 25–34',
          period:end+(start!==end?' · '+pct(a.pct)+' in '+start:''),share:b.pct,desk:gapDesk,measure:gapDesk+'.table'};
      });
      cards.push({label:'Difference between groups',value:fmt(figures.gapPoints)+' pts',scope:'Unemployed minus employed · U.S. ages 25–34',
        period:end+(start!==end?' · '+fmt(figures.earlierGapPoints)+' pts in '+start:''),desk:gapDesk,measure:gapDesk+'.table',
        chartLabel:'90% margin in '+end+': '+fmt(figures.gapMargin90)+' percentage points.'});
      return cards;
    }
    if(mode(s)==='history'){
      const {start,end}=historySelection(s);
      return [...new Set([start,end])].map(y=>({label:'Parent heads the home',value:pct(data.history[y].pct),share:data.history[y].pct,
        scope:'U.S. adults aged 25–34',period:y+' survey',desk:historyDesk,measure:historyDesk+'.table'}));
    }
    const year=yearKey(s),group=groupKey(s),r=data.years[year].groups[group];
    return [['Parent lives in home',r.pct],['Parent heads the home',r.childOfHouseholderPct]].map(([label,v])=>({
      label,value:pct(v),share:v,scope:data.groups[group]+' · ages 25–34',period:'U.S. · '+year,desk,measure:desk+'.table'}));
  }
  function tableSelection(id,s){
    if(s.story!==story)return {};
    if(id===desk)return {row:yearKey(s),additional:{1:data.groups[groupKey(s)]}};
    if(id===historyDesk){
      const {start,end}=mode(s)==='history'?historySelection(s):historySelection({});
      return {row:'selectedPair',pairedRows:[...new Set([start,end])]};
    }
    if(id===gapDesk){
      const {start,end}=mode(s)==='work'?workSelection(s):{start:years[0],end:yearKey(s)};
      return {row:start,additional:{1:end}};
    }
    return {};
  }
  function receiptData(s){
    if(mode(s)==='work'){
      const {start,end}=workSelection(s);
      return {kind:'Comparison inside one survey',population:'U.S. employed and unemployed adults aged 25–34',geography:'United States',
        years:[...new Set([start,end])],source:'Census Bureau · CPS ASEC',sourceUrl:data.years[end].sourceUrl,
        filters:{age:'25–34',employed:'A_LFSR equals 1 or 2',unemployed:'A_LFSR equals 3 or 4',outcome:'PEPAR1 or PEPAR2 names another person in the same household'},
        periods:[...new Set([start,end])].map(y=>({year:y,employed:data.years[y].groups.employed,unemployed:data.years[y].groups.unemployed,inputs:data.years[y].inputs})),
        ...workFigures(start,end),calculation:'Calculate the percentage living with a parent separately in each employment group, then subtract employed from unemployed in every replicate.',
        method:data.tables.find(t=>t.id===gapDesk).method,dataDictionary:data.documentation,
        limit:'Different survey snapshots cannot tell whether people moved in with a parent after losing a job.'};
    }
    if(mode(s)==='history'){
      const {start,end}=historySelection(s);
      return {kind:'Published survey table',population:'U.S. adults aged 25–34 at interview',geography:'United States',
        years:[...new Set([start,end])],source:'U.S. Census Bureau, historical table AD-1',sourceUrl:data.benchmarkUrl,
        download:data.benchmarkFile,sha256:data.benchmarkSha256,distribution:'Children of the householder within each survey year',
        calculation:'Add the published counts for men and women (each in thousands), then divide their combined child-of-householder count by their combined population.',
        periods:[...new Set([start,end])].map(y=>({year:y,...data.history[y]})),uncertainty:'The published cells are rounded to thousands and supply no margin of error.',
        limit:historyLimit,method:data.tables.find(t=>t.id===historyDesk).method};
    }
    const year=yearKey(s), group=groupKey(s), wave=data.years[year], row=wave.groups[group];
    const history=[2000,2025].map(y=>({year:y,...data.history[y]}));
    const filters={age:'25 through 34 inclusive at interview',work:group==='all'?'All people regardless of work status':
      'A_LFSR is '+({employed:'1 or 2',unemployed:'3 or 4',outside:'7'}[group])};
    return {kind:'Estimate from public person records',population:'U.S. '+population[group],geography:'United States',surveyYear:year,
      source:'Census Bureau, Annual Social and Economic Supplement',sourceUrl:wave.sourceUrl,denominator:row.population,
      numerator:row.withParent,unit:'Persons',sample:row.sample,sampleWithParent:row.sampleWithParent,filters,
      fields:['PH_SEQ','PPPOS','A_LINENO','A_AGE','PEPAR1','PEPAR2','A_EXPRRP','A_LFSR','MARSUPWT'],
      calculation:'Within the age and employment filters, sum the person weights when either parent pointer locates a different person in the same household. Divide by all person weights in the group. Count each person once.',
      estimatePct:row.pct,uncertainty:{level:90,marginPoints:row.moe,marginPeople:row.countMoe,populationMargin:row.populationMoe},
      comparison:{childOfHouseholderPct:row.childOfHouseholderPct,marginPoints:row.childMoe},
      validation:{allPersonWeightKeysMatched:wave.matchedPeople,ageGroupSample:wave.ageGroupSample,
        maxFullWeightDiscrepancy:wave.maxWeightDifference,independentNarrowChecks:wave.benchmark,comparisonUrl:data.benchmarkUrl},
      employmentComparison:{firstSurvey:years[0],lastSurvey:year,columns:data.tables.find(t=>t.id===gapDesk).columns,
        rows:data.tables.find(t=>t.id===gapDesk).rows.filter(r=>String(r[0])===years[0]&&String(r[1])===year)},
      historicalContext:{sourceUrl:data.benchmarkUrl,download:data.benchmarkFile,sha256:data.benchmarkSha256,periods:history,limit:historyLimit},
      dataDictionary:data.documentation,inputs:wave.inputs,method:data.method,
      limit:'Each year samples people living together at interview. It cannot tell who moved in with whom, whether they could afford a separate home, or what caused a move.'};
  }
  function receipt(s){
    const r=receiptData(s), historical=mode(s)==='history',work=mode(s)==='work';
    let groups,precision;
    if(work){
      groups=r.periods.map(p=>p.year+': '+number(p.employed.withParent)+' of '+number(p.employed.population)+' employed and '+number(p.unemployed.withParent)+' of '+number(p.unemployed.population)+' unemployed adults lived with a parent.').join(' ');
      precision='The later gap has a 90% margin of '+fmt(r.gapMargin90)+' points.'+(r.years.length>1?' The change in the gap has an approximate 90% range of '+fmt(r.lowerChange90)+' to '+fmt(r.upperChange90)+' points.':'');
    }else if(historical){
      groups=r.periods.map(p=>p.year+': '+number(p.child)+' of '+number(p.population)).join('. ');
      precision=r.uncertainty;
    }else{
      groups=number(r.numerator)+' of '+number(r.denominator)+' people. '+number(r.sample)+' survey participants were in this group.';
      precision='The 90% margin is '+fmt(r.uncertainty.marginPoints)+' percentage points. It includes uncertainty in the numerator and denominator.';
    }
    const when=r.years?r.years.join(' and '):r.surveyYear;
    return '<details class="evidence-receipt" data-receipt="asec-parents"><summary>Where does this number come from?</summary><dl>'+
      '<dt>Who and when</dt><dd>'+esc(r.population)+' · '+esc(when)+'</dd><dt>What was counted</dt><dd>'+esc(groups)+'</dd>'+
      '<dt>How</dt><dd>'+esc(r.calculation)+'</dd><dt>Uncertainty</dt><dd>'+esc(precision)+'</dd><dt>What this leaves open</dt><dd>'+esc(r.limit)+'</dd></dl>'+
      '<a href="'+esc(r.sourceUrl)+'" target="_blank" rel="noopener">U.S. Census Bureau source</a> · '+
      '<a download="economic-atlas-asec-parents-receipt.json" href="data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(r,null,2))+'">Download figures and method (JSON)</a></details>';
  }

  function planQuery(q,s={}){
    const named=Array.from(q.matchAll(/\b(?:19|20)\d{2}\b/g),m=>m[0]);
    const historical=named.some(y=>+y<+years[0]);
    const wantsWork=/employment|unemployed|employed|jobless|working|job status|out of work|labor force/i.test(q);
    const unsupported=named.some(y=>!Object.hasOwn(data.history,y));
    if(unsupported)return {status:'limitation',filters:{},text:'This Atlas has the published parent-headed-home series for '+historicalYears[0]+'–'+historicalYears.at(-1)+' and parent links anywhere in the household for '+years[0]+'–'+years.at(-1)+'. It has no comparable estimate for the requested years outside those ranges.'};
    const end=named.at(-1)||((mode(s)==='history'&&wantsWork)?historySelection(s).end:yearKey(s));
    const start=named[0]||years[0];
    if(named.length>1&&+start>+end)return {status:'limitation',filters:{},text:'Choose the earlier year first, then the later year, so the comparison has a clear direction.'};
    if(wantsWork){
      if(!Object.hasOwn(data.years,end))return {status:'limitation',filters:{},text:'Employment-specific parent links are available for '+years[0]+'–'+years.at(-1)+'. The older published table covers children of the householder and has no employment split.'};
      const first=Object.hasOwn(data.years,start)?start:years[0];
      const group=/\bunemployed\b|jobless/i.test(q)&&!(/\bemployed\b/i.test(q))?'unemployed':
        /not in the labor force|outside the labor force/i.test(q)?'outside':/\bemployed\b|working adults/i.test(q)&&!(/\bunemployed\b/i.test(q))?'employed':'all';
      const filters={parentMode:group==='all'?'work':'person',parentWorkGroup:group,parentSurveyYear:end,parentWorkStart:first};
      const selectedTrend=()=>{
        const a=data.years[first].groups[group],b=data.years[end].groups[group];
        return first===end?'In '+end+', '+pct(b.pct)+' of '+population[group]+' shared a home with a parent.':
          'Among '+population[group]+', '+pct(a.pct)+' lived with a parent in '+first+' and '+pct(b.pct)+' did in '+end+'.';
      };
      const limit=historical||(!named.length&&mode(s)==='history')?'The employment breakdown starts in '+years[0]+'. ':'';
      return {status:limit?'context':'measured',filters,text:limit+(group==='all'?employment(end,first):selectedTrend())};
    }
    if(historical){
      const from=start,to=end;
      let text=historyAnswer(from,to)+' '+historyLimit;
      if(Object.hasOwn(data.years,to))text+=' In '+to+', the broader household count was '+pct(data.years[to].groups.all.pct)+'.';
      return {status:'context',filters:{parentMode:'history',parentHistoricalStart:from,parentHistoricalYear:to,parentSurveyYear:to,parentWorkGroup:'all'},text};
    }
    const filters={parentMode:'person',parentSurveyYear:end,parentWorkGroup:groupKey(s)};
    const last=data.years[end]?.groups[filters.parentWorkGroup];
    if(!last)return {status:'limitation',filters:{},text:'The broader measure requires parent pointers and is available for survey years '+years[0]+'–'+years.at(-1)+'.'};
    const change=named.length>1?' In '+start+' the same measure was '+pct(data.years[start].groups[filters.parentWorkGroup].pct)+'.':'';
    return {status:'measured',filters,text:'In '+end+', '+pct(last.pct)+' of U.S. '+population[filters.parentWorkGroup]+' lived with a parent, counting parents anywhere in the household. The 90% margin was '+fmt(last.moe)+' percentage points.'+change};
  }
  window.ATLAS_STORIES.stories[story]=['Housing','How many people aged 25–34 live with a parent?',read];
  const mapModes={[desk]:'person',[historyDesk]:'history',[gapDesk]:'work'};
  const layerFor=s=>({person:desk,history:historyDesk,work:gapDesk})[mode(s)];
  window.ATLAS_ASEC_PARENT_READER={tables:data.tables,primary:{[story]:desk},mapModes,layerFor,readings,tableSelection,receiptData,receipt,planQuery,preview:(q,s)=>planQuery(q,s).text};
})();
