(() => {
  'use strict';
  const acs = window.ATLAS_OWNERSHIP_AGE;
  const scf = window.ATLAS_TENURE_CASH;
  const entry = window.ATLAS_HOME_ENTRY;
  const living = window.ATLAS_LIVING_ARRANGEMENTS;
  const help = window.ATLAS_DOWN_PAYMENT_HELP;
  const money = n => n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  const decimal = n => n.toLocaleString('en-US',{maximumFractionDigits:1});
  const percent = n => decimal(n)+'%';
  const number = n => n.toLocaleString('en-US');
  const people = n => n >= 1e6 ? decimal(n/1e6)+' million' : number(n);
  const select = (key,label,options,value) => ({key,label,options,value:String(value)});
  const bars = (title,values,format) => ({kind:'bars',title,values,format});
  const card = (title,body,desk,sourceMetric) => ({title,body,desk,sourceMetric});
  const nationwide = {id:'US',name:'United States',kind:'nation'};

  const facts = () => window.ATLAS_MEASURES;
  const surveyed = (measure,i) => facts().periodPhrase(measure,{surveyPeriod:i});
  const inPlace = p => facts().pinPhrase(p,'in');
  const ageKey = s => acs.ages[s.ownershipAge] !== undefined ? Number(s.ownershipAge) : 2;

  const ageControl = s => select('ownershipAge','Age of the householder',acs.ages.map((age,i)=>[String(i),String(age).replace('–',' to ').replace(/\+$/,' and older')]),ageKey(s));
  const ageLabel = i => i===0 ? 'of all ages' : 'aged '+acs.ages[i];






  function ownershipRate(cell) {
    if(!cell)return null;
    const [o,om,r,rm]=cell;
    if(![o,r].every(Number.isFinite) || o+r===0)return null;
    const value=100*o/(o+r);
    if(![om,rm].every(Number.isFinite))return {value,o,r};
    const t=o+r, p=o/t, tm=Math.hypot(om,rm), inner=om*om-p*p*tm*tm;
    const moe=100*Math.sqrt(inner>=0?inner:om*om+p*p*tm*tm)/t;
    return {o,r,value,lower:Math.max(0,value-moe),upper:Math.min(100,value+moe),moe,reliable:moe<=10};
  }
  function ownershipAt(placeId,s) {
    const i=ageKey(s), row=acs.places[placeId]||[];
    const cells=[row[0]?.[i],row[1]?.[i]];
    const rates=cells.map(c=>ownershipRate(c));
    const [a,b]=rates;

    let difference=null;
    if(Number.isFinite(a?.moe) && Number.isFinite(b?.moe)){const m=Math.hypot(a.moe,b.moe), d=b.value-a.value;difference={value:d,lower:d-m,upper:d+m,moe:m};}
    return {rates,cells,difference};
  }
  const ownershipMethod='Census ACS B25007 covers occupied homes. Age refers to the person listed as householder. Someone living in a parent’s household is represented under that householder’s age. Each five-year survey is a separate snapshot. Every figure on this topic uses one margin: the 90% margin of the share, from the Census Bureau’s formula for a proportion. The 90% bounds are the share minus and plus that margin. A share is shown when its margin is 10 in every 100 or less; a bar is marked wide when its margin is at least a tenth of the share. A change is stated when it is larger than the two surveys’ margins combined; the table’s range for the change is that combined margin. A new county identifier has no earlier comparison.';
  function localTable(p,s) {
    const {cells,rates,difference}=ownershipAt(p.id,s);
    return {scope:p.name,source:'Census · ACS B25007',sourceUrl:acs.sourceUrl,method:ownershipMethod,
      columns:['Place','Householder age','Survey years','Owner households','Owner margin (90%)','Renter households','Renter margin (90%)','Owned (%)','Lower 90% (%)','Upper 90% (%)','Change (in every 100)','Change lower 90% (in every 100)','Change upper 90% (in every 100)'],
      rows:acs.periods.map((period,i)=>[p.name,acs.ages[ageKey(s)],period,...(cells[i]||[null,null,null,null]),rates[i]?.value,rates[i]?.lower,rates[i]?.upper,...(i&&difference?[difference.value,difference.lower,difference.upper]:[null,null,null])])};
  }

  const waveOf=(s,list)=>{const i=(list||[]).indexOf(facts().chosen(s||{}).shown);return i>=0?i:(list||[]).length-1;};
  function ownership(s,p=nationwide){
    const {rates,difference}=ownershipAt(p.id,s), w=waveOf(s,acs.periods);
    const [before]=rates, now=rates[w];

    const who=ageKey(s)===0?'households of all ages':'households headed by someone aged '+acs.ages[ageKey(s)];
    const place=p.id==='US'?'the United States':p.name;
    const [earlier,later]=[0,1].map(i=>surveyed('ownership-age.rate',i));

    const aboutN=v=>{const t=facts().aboutShare(v,false,true);return t[0].toUpperCase()+t.slice(1);};
    const answer=now?.reliable?aboutN(now.value)+' '+who+' in '+place+' owned their home in '+surveyed('ownership-age.rate',w)+'.':
      'The survey gives too little precision to say how common homeownership was for '+who+' in '+place+'.';
    const context=now?.reliable?'That represents about '+number(now.o)+' owner households and '+number(now.r)+' renter households. Each home counts once. A 30-year-old living in a home headed by a 60-year-old parent appears in the parent’s age group.':'The underlying table shows the available counts and their uncertainty. A broader age group or the surrounding state may give a clearer reading.';
    let trend='This place has no matching earlier observation for this age comparison.';
    if(before && rates[1] && difference){
      trend='The estimates were '+percent(before.value)+' in '+earlier+' and '+percent(rates[1].value)+' in '+later+'. ';




      trend+=window.ATLAS_PANEL.changeSentence({value:before.value,moe:before.moe},{value:rates[1].value,moe:rates[1].moe});
    }else if(before && rates[1])trend='Both periods have estimates. The survey provides too little precision for this place to judge the change.';
    const shown=rates.map((r,i)=>[acs.periods[i],r]).filter(([,r])=>r?.reliable), values=shown.map(([k,r])=>[k,r.value]);
    return {scope:p.name+' · occupied homes',placeSpecific:true,desk:'ownership-age',answer,context,filters:[ageControl(s)],

      chart:values.length?{...bars('Owned their home, out of 100 households',values,'pct'),outOf100:true,margins:shown.map(([,r])=>r.moe)}:null,

      cards:[card('Has the ownership rate changed '+facts().pinPhrase(p,'title')+'?',trend,'ownership-age'),
        ...([0,1,2,3].includes(ageKey(s)) ? [card('What about young adults living with a parent?',livingStory(s,p).answer+' This counts '+facts().peoplePhrase('living-with-parents.share').toLowerCase()+', not households. The ownership figure above counts households by the age of the householder.','living-with-parents')] : [])],method:ownershipMethod,
      source:'U.S. Census Bureau · American Community Survey',url:acs.sourceUrl,
      follow:['living-with-parents','home-entry','tenure-cash']};
  }
  const tenureMetrics={median:'Net worth',nonhome:'Net worth without home equity',cash:'Money in transaction accounts',negativePct:'Owe more than they own',wealthLowCashPct:'Worth $100,000 with under $5,000 in cash accounts'};
  function tenure(s){
    const pair=s.wavePair==='earlier'?scf.sensitivity:scf;
    const other=pair===scf?scf.sensitivity:scf, key=Object.hasOwn(tenureMetrics,s.tenureMetric)?s.tenureMetric:'median';
    const format=key.endsWith('Pct')?percent:money;
    const gapFormat=key.endsWith('Pct')?v=>decimal(v)+' points':money;
    const [early,late]=pair.years, [owners,others]=pair.groups;
    const desk=pair===scf?'scf-tenure-cash':'scf-tenure-cash-sensitivity';
    const gap=pair.gapChange[key], gapOther=other.gapChange[key];
    const direction=gap.lower>0?'The owner–nonowner gap widened. ':gap.upper<0?'The owner–nonowner gap narrowed. ':'The survey does not settle whether the owner–nonowner gap widened or narrowed. ';
    const latePair=pair.groups.map(g=>format(g.later[key].estimate));
    const answer={
      median:'In '+late+', the middle homeowner family in its thirties had '+latePair[0]+' in net worth. Among renters and other nonowners, the middle family had '+latePair[1]+'.',
      nonhome:'In '+late+', the middle owner family in its thirties had '+latePair[0]+' in net worth outside the main home. Among nonowners, the middle family had '+latePair[1]+'. Net worth outside the main home leaves out the home’s value and the debt on it.',
      cash:'In '+late+', the middle homeowner family in its thirties had '+latePair[0]+' in checking, savings and similar accounts. The middle nonowner family had '+latePair[1]+'.',
      negativePct:'In '+late+', '+latePair[0]+' of owner families in their thirties owed more than they owned. Among nonowners the figure was '+latePair[1]+'.',
      wealthLowCashPct:'In '+late+', '+latePair[0]+' of homeowners in their thirties had at least $100,000 in net worth and less than $5,000 in transaction accounts. Among nonowners, '+latePair[1]+' met both conditions.'
    }[key];
    const equity=pair.gapWideningWithEquityMinusWithout;

    const monetary=!key.endsWith('Pct');
    const real=monetary?'All dollar amounts are '+facts().dollarPhrase(desk+'.table')+'. ':'';

    const equityPair=key==='median'||key==='nonhome';
    const ranged=(label,g)=>[label,g];
    const gapRows=equityPair?[ranged('With home equity',pair.gapChange.median),ranged('Without home equity',pair.gapChange.nonhome)]:[ranged(tenureMetrics[key],gap)];
    const crosses=g=>g.lower<=0&&g.upper>=0;
    const without=pair.gapChange.nonhome;
    const moved=g=>g.lower>0?'widened by '+money(g.estimate):g.upper<0?'narrowed by '+money(-g.estimate):'changed by '+money(g.estimate)+', and its range includes zero';
    const gapBody=equityPair?'With home equity, the median gap '+moved(pair.gapChange.median)+'. Without home equity, it '+moved(without)+'.'+
        ' Counting the home accounts for '+money(equity.estimate)+' of the change, with a 95% range of '+money(equity.lower)+' to '+money(equity.upper)+'.':
      direction+'The change was '+gapFormat(gap.estimate)+', with an approximate 95% range of '+gapFormat(gap.lower)+' to '+gapFormat(gap.upper)+(crosses(gap)?', which includes zero.':'.');
    const gapChart={kind:'intervals',title:'Change in the owner–nonowner gap'+(equityPair?' in median net worth':'')+', '+early+' to '+late,
      values:gapRows.map(([l,g])=>[l,g.estimate]),intervals:gapRows.map(([,g])=>[g.lower,g.upper]),format:monetary?'smoney':'spts',markZero:true,
      note:'Each line is an approximate 95% range. A range that includes zero leaves room for either a widening or a narrowing.'};
    return {scope:'United States · families whose reference person was aged 30–39',desk,answer,
      filters:[select('tenureMetric','What to compare',Object.entries(tenureMetrics),key),select('wavePair','Survey years',[['recent',scf.years.join(' and ')],['earlier',scf.sensitivity.years.join(' and ')]],pair===scf?'recent':'earlier')],
      context:real+'In '+early+', the corresponding estimates were '+format(owners.earlier[key].estimate)+' for owners and '+format(others.earlier[key].estimate)+' for nonowners.',

      chart:{...bars(tenureMetrics[key]+' · '+late,[['Homeowners',owners.later[key].estimate],['Nonowners',others.later[key].estimate]],key.endsWith('Pct')?'pct':'money'),note:'One period. Compare groups, not years.'},
      money:monetary,
      cards:[{...card(equityPair?'How much did the gap change, with and without the home?':'How much did the gap change?',gapBody,desk,equityPair?'Difference between median gaps with and without primary-home equity':undefined),chart:gapChart},
        card('Does the result depend on the dates?', 'Comparing '+other.years.join(' with ')+' gives a change in the gap of '+gapFormat(gapOther.estimate)+'. '+(gapOther.lower<=0&&gapOther.upper>=0?'That comparison leaves room for either direction.':'Its approximate 95% range stays '+(gapOther.lower>0?'above':'below')+' zero.'),pair===scf?'scf-tenure-cash-sensitivity':'scf-tenure-cash')],
      method:'Each SCF wave sampled different families. Ownership refers to the main home. The survey includes people who rent or live elsewhere without owning in the nonowner group. Transaction accounts include checking, savings and similar accounts and can include earmarked funds. Medians include zero balances. The survey supports comparisons of balance sheets across groups; it cannot isolate the effect of buying a home. The intervals include sampling and imputation uncertainty.',
      source:'Federal Reserve · Survey of Consumer Finances',url:scf.sourceUrl,follow:['ownership-age','home-entry','cohort-distribution']};
  }
  const buyerAge=s=>['25-34','35-44'].includes(s.buyerAge)?s.buyerAge:'all';
  const buyerLabel={'all':'All households','25-34':'Householder aged 25–34','35-44':'Householder aged 35–44'};
  function buyerYears(s){
    const end=entry.years.includes(+s.buyerEnd)&&+s.buyerEnd>entry.years[0]?+s.buyerEnd:entry.years.at(-1);
    const start=entry.years.includes(+s.buyerStart)&&+s.buyerStart<end?+s.buyerStart:Math.min(1992,end-1);
    return [start,end];
  }
  function purchaseYear(year,age){
    const annual=entry.annual[year];
    return age==='all'?annual:{...annual,...annual.ageGroups[age]};
  }
  function buyer(s){
    const [start,end]=buyerYears(s);
    const age=buyerAge(s);
    const a=purchaseYear(start,age), b=purchaseYear(end,age);
    const selectYears=years=>years.map(y=>[y,String(y)]);
    const who=age==='all'?'the median U.S. household income':'the median income of U.S. households headed by someone aged '+age.replace('-','–');
    const label=buyerLabel[age];

    const per100=v=>'$'+Math.round(v), share=v=>Math.round(v)+'%';
    const head='<tr><th scope="col"><span class="sr-only">Cost</span></th><th scope="col">'+start+'</th><th scope="col">'+end+'</th></tr>';
    const rows=[['Principal and interest per $100 of monthly income',per100(a.paymentPctIncome),per100(b.paymentPctIncome)],['A 20% down payment as a share of a year’s income',share(a.downPctIncome),share(b.downPctIncome)]];
    const html='<table class="paired-rows"><caption class="figure-title">Two costs of buying a new home (model scenario), U.S., '+start+' and '+end+'</caption><thead>'+head+'</thead><tbody>'+
      rows.map(r=>'<tr><th scope="row">'+r[0]+'</th><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join('')+'</tbody></table>'+
      '<p class="assumptions">Model assumptions: a new single-family home at the year’s median U.S. sale price, with 20% down. The loan is a 30-year fixed loan at that year’s average rate. Income is '+who+' before taxes in the same year. Property taxes, insurance and upkeep are left out.</p>';
    return {scope:'United States · buying a newly built single-family home · illustrative loan',desk:'home-entry-scenario',

      filters:[select('buyerAge','Whose income?',Object.entries(buyerLabel).map(([k,l])=>[k,l.replace('–',' to ')]),age),select('buyerStart','Earlier year',selectYears(entry.years.filter(y=>y<end)),start),select('buyerEnd','Later year',selectYears(entry.years.slice(1)),end)],


      answer:'Between '+start+' and '+end+' in this model, a 20% down payment went from '+share(a.downPctIncome)+' to '+share(b.downPctIncome)+' of a year’s income. '+
        (per100(a.paymentPctIncome)===per100(b.paymentPctIncome)?'The monthly payment took about the same share of income in both years, about '+per100(b.paymentPctIncome)+' of every $100.':
          'The monthly payment went from about '+per100(a.paymentPctIncome)+' to '+per100(b.paymentPctIncome)+' of every $100 of monthly income.'),
      context:'The comparison uses income before tax.',
      chart:{html,measure:'home-entry-scenario.table',selection:{tableYears:[start,end]}},
      breakdownExtra:'<p>In '+end+' that meant having '+money(b.downPayment)+' up front, then paying '+money(b.monthlyPI)+' a month on a 30-year fixed loan. The average mortgage rate was '+percent(a.ratePct)+' in '+start+' and '+percent(b.ratePct)+' in '+end+'.</p>',
      tableYears:[start,end],
      cards:[card('What went into the monthly payment?', 'In '+start+', the new-home price was '+money(a.price)+' and the average mortgage rate was '+percent(a.ratePct)+', giving '+money(a.monthlyPI)+' a month. In '+end+', '+money(b.price)+' at '+percent(b.ratePct)+' gave '+money(b.monthlyPI)+' a month. Each payment is in that year’s dollars. Taxes, insurance, closing costs and maintenance are extra.','home-entry-scenario'),
        card('Whose budget does this describe?', 'The income used for '+end+' is '+money(b.medianIncome)+' before taxes. It covers '+label.toLowerCase()+'. The price covers new houses sold nationally. Actual first-time buyers may earn a different amount, buy an existing home, or put down less.','home-entry-scenario')],
      method:entry.method,source:entry.tables[0].sourceLinkLabel,url:entry.sourceUrl,sources:entry.tables[0].sources,
      follow:['down-payment-help','ownership-age','tenure-cash']};
  }
  function livingTable(p) {
    const data=living.places[p.id];
    return {scope:p.name,source:'Census · ACS B09021',sourceUrl:living.sourceUrl,method:living.method,
      columns:['Place','Survey years','18–34 and child of householder','Count margin (90%)','People aged 18–34 in households','Denominator margin (90%)','Share (%)','90% margin (in every 100)','Change (in every 100)','Change margin (90%, in every 100)'],
      rows:living.periods.map((period,i)=>{
        const x=data?.periods[i], d=i ? data?.change : null;
        return [p.name,period,x?.num,x?.numMoe,x?.den,x?.denMoe,x?.pct,x?.moe,d?.pct,d?.moe];
      })};
  }
  const livingNote='Each row is one five-year survey. The two surveys have no years in common.';
  const usableLiving=x=>Number.isFinite(x?.pct)&&Number.isFinite(x?.moe)&&x.moe<=10;


  const livingShare=x=>x&&Number.isFinite(x.num)&&x.den>0?100*x.num/x.den:x?.pct;
  function livingStory(s,p=nationwide) {
    const data=living.places[p.id], [a,later]=data?.periods||[], change=data?.change, w=waveOf(s,living.periods), b=(data?.periods||[])[w];
    const present=usableLiving(b);
    const where=p.id==='US'?'the United States':p.name;
    const answer=present?'In '+where+', '+facts().aboutShare(livingShare(b),false,true)+' people aged 18–34 lived in a home headed by a parent in '+surveyed('living-with-parents.share',w)+'.':
      'The survey cannot give a reliable share for people aged 18–34 in a home headed by a parent in '+where+'.';
    const reliableChange=usableLiving(a)&&usableLiving(later)&&Number.isFinite(change?.moe);

    const trend=reliableChange?'The estimate went from '+percent(livingShare(a))+' to '+percent(livingShare(later))+'. '+window.ATLAS_PANEL.changeSentence({value:livingShare(a)},{value:livingShare(later)},{diffMoe:change.moe}):'The two periods do not provide a precise comparison for this place.';
    const values=(data?.periods||[]).flatMap((v,i)=>usableLiving(v)?[[living.periods[i],v.pct]]:[]);
    return {scope:p.name+' · '+facts().peoplePhrase('living-with-parents.share').toLowerCase(),placeSpecific:true,desk:'living-with-parents',answer,
      margin:present?{value:b.pct,moe:b.moe,unit:'points'}:null,
      context:(present?'That is about '+people(b.num)+' out of '+people(b.den)+' people aged 18–34 living in households. ':'')+'The Census recorded each person’s relationship to the householder. A young adult who heads the household where a parent also lives falls outside this count.',

      chart:values.length?{html:window.ATLAS_HOUSING_COST_HISTORY.plot((data?.periods||[]).map((v,i)=>({period:living.periods[i],year:Number(String(living.periods[i]).slice(-4)),
        value:Number.isFinite(v?.pct)?v.pct:null,moe:Number.isFinite(v?.moe)?v.moe:null,usable:usableLiving(v)})),'ownership','Living in a home headed by a parent, out of 100')+'<p class="figure-note">'+livingNote+'</p>',measure:'living-with-parents.share',note:livingNote}:null,
      cards:[card('Did the share change?',trend,'living-with-parents')],

      method:living.method,source:'U.S. Census Bureau · American Community Survey',url:living.sourceUrl,follow:['asec-parent-home','ownership-age','down-payment-help']};
  }
  function familyHelp(){
    const first=help.firstHome, table=help.tables.find(t=>t.id==='shed-home-funding-2015');
    const row=table.rows.find(r=>r[0]==='Loan or gift from family/friends');
    return {scope:'United States · owners under 35 surveyed in 2015',desk:'shed-first-home-funding-2015',


      answer:'Among owners under 35 still in their first home in '+facts().periodPhrase('shed-first-home-funding-2015.table')+', '+first.familyOrFriendsPct+' in 100 said a loan or gift from family or friends helped fund their down payment.',
      context:'The Fed asked people who had bought their current home since 2001. Buyers could name more than one source.',
      chart:{...bars('Sources of the down payment, out of 100 owners',[['Loan or gift from family or friends',first.familyOrFriendsPct],
        ['That help as the only source'+(help.firstHome.exclusiveApproximate?' (approximate)':''),first.exclusiveFamilyOrFriendsPct],['Personal savings',first.personalSavingsPct]],'pct'),outOf100:true,
        note:'The second row is part of the first. A buyer could name savings and help together.'},
      cards:[card('Who is missing from that number?', 'People who never bought and people who had already moved on from their first home are outside this group. The survey combined relatives and friends. It gives us no separate percentage for parents or for people who could have bought without help.','shed-first-home-funding-2015'),
        card('What if you include repeat buyers?', 'Among surveyed owners under 35 who bought their current home since 2001, '+percent(row[1])+' used a loan or gift from family or friends. Across eligible owners of all ages the figure was '+percent(row[2])+'.',table.id)],
      method:help.method,source:'Federal Reserve · 2015 household well-being survey',url:help.sourceUrl,follow:['home-entry','parent-wealth-odds','living-with-parents']};
  }
  const stories=window.ATLAS_STORIES.stories;
  const routes={'ownership-age':ownership,'tenure-cash':tenure,'home-entry':buyer,'living-with-parents':livingStory,'down-payment-help':familyHelp};
  const primary={'ownership-age':'ownership-age','tenure-cash':'scf-tenure-cash','home-entry':'home-entry-scenario','living-with-parents':'living-with-parents','down-payment-help':'shed-first-home-funding-2015'};
  const titles={'living-with-parents':'How many young adults live in a home headed by a parent?','down-payment-help':'How often did young buyers get help with the down payment?','ownership-age':'How common is owning a home at my age {where}?','tenure-cash':'How much wealth did homeowners and renters have in their thirties?','home-entry':'How hard was it to buy a new home then and now?'};
  for(const [id,fn] of Object.entries(routes))stories[id]=['Housing',titles[id],({selection={},place=nationwide}={})=>fn(selection,place)];
  function followSelection(from,to,s){
    if(from==='home-entry'&&to==='ownership-age'){
      const i={all:0,'25-34':2,'35-44':3}[buyerAge(s)];
      return {ownershipAge:String(i),ageBridge:''};
    }
    if(from==='ownership-age'&&to==='home-entry'){
      const i=ageKey(s), sameAge={0:'all',2:'25-34',3:'35-44'}[i];
      return {buyerAge:sameAge||'all',ageBridge:sameAge?'':'The purchase example uses all household incomes. The income table has no separate '+acs.ages[i]+' age group.'};
    }
    if(from==='tenure-cash'&&to==='ownership-age')return {ownershipAge:'2',ageBridge:'The national wealth survey selected ages 30–39. The county survey splits those ages between 25–34 and 35–44; you can examine each group here.'};
    return {ageBridge:''};
  }
  function tableSelection(id,s){
    if(s.story==='home-entry'&&id==='home-entry-scenario')return {row:'selectedPair',pairedRows:buyerYears(s).map(String),additional:{1:buyerLabel[buyerAge(s)]}};
    if(s.story==='tenure-cash'&&id.startsWith('scf-tenure-cash'))return {additional:{1:scf.metricLabels[s.tenureMetric||'median']}};
    return {};
  }
  function readings(story,s,p=nationwide){
    const desk=primary[story];
    if(story==='down-payment-help'){
      const first=help.firstHome;
      return [['Used family or friend help',first.familyOrFriendsPct],['Used only that help',first.exclusiveFamilyOrFriendsPct],['Used personal savings',first.personalSavingsPct]].map(([label,v])=>({
        label,value:percent(v),share:v,scope:'U.S. first-home owners under 35',period:facts().periodPhrase(desk+'.table')+' survey · sources can overlap',desk,measure:desk+'.table'}));
    }
    if(story==='home-entry'){

      const [start,end]=buyerYears(s), age=buyerAge(s), b=purchaseYear(end,age), a=purchaseYear(start,age);
      return [['New-home price',b.price,a.price],['20% down payment',b.downPayment,a.downPayment],[age==='all'?'Median household income':'Median income · '+buyerLabel[age].toLowerCase(),b.medianIncome,a.medianIncome]].map(([label,later,earlier])=>({

        label,value:money(later),scope:'U.S. · '+buyerLabel[age],period:end+' · '+money(earlier)+' in '+start,bars:[[start,earlier],[end,later]],desk,measure:desk+(/income/i.test(label)?'.income':'.table'),selection:{tableYear:end}}));
    }
    if(story==='tenure-cash'){
      const pair=s.wavePair==='earlier'?scf.sensitivity:scf;
      const key=Object.hasOwn(tenureMetrics,s.tenureMetric)?s.tenureMetric:'median';
      const monetary=!key.endsWith('Pct'), fmt=monetary?money:percent;
      const [start,end]=pair.years, gap=pair.gapChange[key];
      const targets=pair.groups.map((g,i)=>({label:i?'Nonowners':'Homeowners',value:fmt(g.later[key].estimate),
        scope:tenureMetrics[key]+' · U.S. ages 30–39',period:end+' · '+fmt(g.earlier[key].estimate)+' in '+start+(monetary?' · '+facts().dollarPhrase(desk+'.table'):''),
        bars:[[start,g.earlier[key].estimate],[end,g.later[key].estimate]],desk:pair===scf?desk:'scf-tenure-cash-sensitivity'}));
      for(const target of targets)target.measure=target.desk+'.table';
      const clear=gap.lower>0||gap.upper<0;
      targets.push({label:'Change in the gap',value:clear?(monetary?money(gap.estimate):decimal(gap.estimate)+' pts'):'Uncertain',
        scope:'Owners minus nonowners · U.S. ages 30–39',period:start+'–'+end+(monetary?' · '+facts().dollarPhrase(desk+'.table'):' · percentage points'),
        chartLabel:'95% range: '+(monetary?money(gap.lower):decimal(gap.lower))+' to '+(monetary?money(gap.upper):decimal(gap.upper))+'.',desk:targets[0].desk,measure:targets[0].measure});
      return targets;
    }
    const owner=story==='ownership-age', periods=owner?acs.periods:living.periods;
    const records=owner?ownershipAt(p.id,s):living.places[p.id];
    const values=owner?records.rates.map(r=>r?.reliable?r.value:null):
      periods.map((_,i)=>usableLiving(records?.periods[i])?livingShare(records.periods[i]):null);
    const group=owner?'Householder '+ageLabel(ageKey(s)):'Adults aged 18–34';
    const label=owner?'Owned their home':'Parent heads the home';
    const result=periods.map((y,i)=>({label,value:Number.isFinite(values[i])?percent(values[i]):'Unavailable',

      share:values[i],scope:p.name+' · '+group,period:surveyed(desk+(owner?'.rate':'.share'),i)+' survey',desk,measure:desk+(owner?'.rate':'.share'),selection:{surveyPeriod:i}}));
    const delta=owner?records.difference:records?.change;
    if(values.every(Number.isFinite)&&delta){
      const value=owner?delta.value:delta.pct;
      const clear=owner?delta.lower>0||delta.upper<0:Number.isFinite(delta.moe)&&Math.abs(value)>delta.moe;


      result.push({label:'Change in share',value:clear?(value>0?'+':'')+decimal(value)+(Math.abs(Number(decimal(value)))===1?' percentage point':' percentage points'):'Too close to call a change',scope:p.name+' · '+group,
        period:facts().periodPhrase(desk+'.change'),bars:periods.map((year,i)=>[year,values[i]]),desk,measure:desk+'.change'});
    }
    return result;
  }
  window.ATLAS_HOUSING={buyerYears,titles,primary,followSelection,ownershipAt,localTable,livingTable,usableLiving,livingShare,ageControl,ageKey,tableSelection,readings,tables:[...scf.tables,...entry.tables,...help.tables]};
})();
