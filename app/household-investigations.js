(() => {
  'use strict';
  const ids = {
    history: 'housing-cost-history', budget: 'basic-costs', income: 'local-fifth-means', care: 'childcare-prices'
  };
  const titles = {

    [ids.history]: 'How much has the typical rent changed?',
    [ids.budget]: 'What does it cost to cover the basics {where}?',
    [ids.income]: 'What do households at different incomes have to live on?',
    [ids.care]: 'What did a week of child care cost {where}?'
  };

  const measures = {rent:'Monthly rent and utilities', ownership:'Households owning their home'};
  const ranks = ['Lowest fifth','Second fifth','Middle fifth','Fourth fifth','Highest fifth'];
  const scope = {rent:'Renters paying cash rent',income:'Renter households',ownership:'Occupied homes'};
  const money = n => Number.isFinite(n) ? '$'+Math.round(n).toLocaleString('en-US') : 'Unavailable';
  const print = (m,n) => m==='ownership' && Number.isFinite(n) ? n.toFixed(1)+'%' : money(n);
  const text = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const census = 'https://data.census.gov/table/ACSDT5Y2024.B19081';
  const dol = 'https://www.dol.gov/agencies/wb/topics/featured-childcare';
  const choose = (field,label,options,current) => '<label>'+text(label)+'<select data-household="'+field+'">'+options.map(([key,value])=>'<option value="'+text(key)+'"'+(String(key)===String(current)?' selected':'')+'>'+text(value)+'</option>').join('')+'</select></label>';
  const group = controls => '<div class="hh-controls">'+controls.join('')+'</div>';
  const metric = s => Object.hasOwn(measures,s.housingMeasure)?s.housingMeasure:'rent';
  const mode = s => s.housingWindow==='annual'?'annual':'pooled';
  const rank = s => [1,2,3,4,5].includes(+s.costFifth)?+s.costFifth:1;
  const careAge = s => s.careAge==='preschool'?'preschool':'infant';

  function careYears(s){
    const all=window.ATLAS_CHILDCARE.years, id=String(s.place||'');
    if(id.length!==5)return all;
    const have=all.filter(y=>Number.isFinite(window.ATLAS_CHILDCARE.read(id,y,careAge(s)).value));
    return have.length?have:all;
  }
  const careYear = s => { const list=careYears(s); return list.includes(+s.careYear)?+s.careYear:list.includes(2022)?2022:list.at(-1); };
  function careRange(s){
    const end=careYear(s), years=window.ATLAS_CHILDCARE.years, offered=careYears(s);
    const start=offered.includes(+s.careFrom)?+s.careFrom:(offered.find(y=>y>=2019)??offered[0]);
    return years.filter(y=>y>=Math.min(start,end)&&y<=end);
  }
  function careRows(p,s){
    return careRange(s).map(y=>({year:y,...window.ATLAS_CHILDCARE.read(p.id,y,careAge(s))}));
  }

  const history=()=>window.ATLAS_HOUSING_COST_HISTORY;
  function periods(s) {
    const years=history().years[mode(s)];
    const to=years.includes(+s.housingTo)?+s.housingTo:years.at(-1);
    const from=years.includes(+s.housingFrom)?Math.min(+s.housingFrom,to):years[0];
    return {years,from,to};
  }
  function timeControls(s) {
    const {years,from,to}=periods(s);
    const options=years.map(y=>[y,mode(s)==='annual'?y:history().periodName(y)]);
    return group([choose('housingMeasure','Measure',Object.entries(measures),metric(s)),
      choose('housingWindow','Survey', [['pooled','Five years together'],['annual','Single years']],mode(s)),
      choose('housingFrom','From',options,from),choose('housingTo','Through',options,to)]);
  }

  const incomeYears=()=>Object.keys(window.ATLAS_MEAN_FIFTHS).map(Number).sort((a,b)=>a-b);
  const incomeYear=s=>incomeYears().includes(+s.incomeYear)?+s.incomeYear:incomeYears().at(-1);
  const incomePeriod=y=>(y-4)+'–'+String(y).slice(2);
  function mean(id,n,y){
    const row=window.ATLAS_MEAN_FIFTHS[y]?.[id]||[];
    const value=row[(n-1)*2]??null, moe=row[(n-1)*2+1]??null;
    return {value,moe,usable:Number.isFinite(value)&&Number.isFinite(moe)&&moe<=0.3*Math.abs(value)};
  }
  const budgetYear=s=>+s.budgetYear===2022?2022:2026;
  function costs(p,s){return window.ATLAS_BASIC_COSTS.forPlace(p,s.budgetProfile||'adult',budgetYear(s));}
  function sameYearCare(p,s) {
    if(budgetYear(s)!==2022||s.budgetProfile!=='preschool')return null;
    const r=window.ATLAS_CHILDCARE.read(p.id,2022,'preschool');
    return Number.isFinite(r.value)?r:null;
  }

  const R=(key,label,kind,levels,period,population,unit,dollarYear,source,extra={})=>({key,label,kind,geo:{levels},period,population,unit,dollarYear,source,...extra});
  const who=(key,label,short=null)=>({key,label,short});
  const src=(name,url,table=null,short=null)=>({name,table,url:url||null,short});
  const places3=['nation','state','county'];
  function surveySpan(s){
    const {to}=periods(s);
    return mode(s)==='annual'?{type:'single-year',start:to,end:to,label:String(to)}:{type:'pooled-5-year',start:to-4,end:to,label:history().periodName(to)};
  }
  const budgetSpan=s=>{const y=budgetYear(s);return {type:'edition',start:y+'-09',end:y+'-09',label:window.ATLAS_BASIC_COSTS.periods[y],grain:'month'};};
  const budgetSource=i=>()=>window.ATLAS_BASIC_COST_DATA?.sources?.[i]?.url;
  const profilesList=[{key:'budgetProfile',values:['adult','parent','preschool','family'],default:'adult'}];
  const example=who('example-household','The example household','Selected household size');
  const careNote=(p,s)=>{const r=window.ATLAS_CHILDCARE.read(p.id,careYear(s),careAge(s));return r.grade==='survey'||r.value===null?null:r.note;};

  const needsReader=()=>window.ATLAS_BASIC_NEEDS;
  const profileIds=['adult','parent','preschool','family'];
  const profileId=s=>profileIds.includes(s.budgetProfile)?s.budgetProfile:'adult';
  const profileLabel=s=>window.ATLAS_BASIC_COSTS.profiles.find(x=>x.id===profileId(s)).label;
  const profileShort={adult:'One adult',parent:'One adult + child age 6–8',preschool:'One adult + child, just turned 4',family:'Two adults + two children'};
  const foodPlan=s=>s.budgetFood==='thrifty'?'thrifty':'low-cost';


  const careOn=s=>profileId(s)!=='adult'&&s.budgetCare!==false&&s.budgetCare!=='false';
  const careWords=s=>profileId(s)==='preschool'?'full-time child care':'child care outside school hours';

  const householdOptions=(s,budget)=>window.ATLAS_BASIC_COSTS.profiles.map(x=>[x.id,(profileShort[x.id]||x.label)+
    (budget&&x.id!=='adult'?(s.budgetCare===false||s.budgetCare==='false'?', without child care':', with child care'):'')]);
  const careBox=s=>'<label class="hh-check"><input type="checkbox" data-household="budgetCare" data-invert="1"'+(careOn(s)?'':' checked')+'> Leave out child care</label>';
  const needsAsk=s=>[profileId(s),{foodPlan:foodPlan(s),includeCare:careOn(s)}];
  const needsMemo=new Map();
  function needs(p,s,care=careOn(s)){
    const reader=needsReader(), id=typeof p==='string'?p:p?.id;
    if(!reader)return null;
    const key=[id,profileId(s),foodPlan(s),care].join('/');
    if(!needsMemo.has(key)){
      if(needsMemo.size>40000)needsMemo.clear();
      needsMemo.set(key,reader.forPlace(id,profileId(s),{foodPlan:foodPlan(s),includeCare:care}));
    }
    return needsMemo.get(key);
  }
  const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
  function needsSpan(){
    const label=needsReader()?.period, [month,year]=String(label).split(' '), key=year+'-'+String(monthNames.indexOf(month)+1).padStart(2,'0');
    return label?{type:'edition',start:key,end:key,label,grain:'month'}:null;
  }

  const partDollars=d=>/^\d{4} \(/.test(d.dollarMonth||'')?Number(d.dollarMonth.slice(0,4)):'nominal';

  const partLevels={rent:['hud-fmr-area'],food:['nation-part','state','city'],'health-premium':['state'],'health-oop':['census-region'],transport:['county','state'],
    mobile:['census-region'],internet:['nation-part','state'],civic:['census-region'],other:['census-region'],care:['county'],taxes:['state']};
  const partNames={rent:'rent and utilities',food:'food','health-premium':'health insurance premium','health-oop':'out-of-pocket medical costs',transport:'transportation',
    mobile:'mobile phone',internet:'home internet',civic:'civic engagement',other:'other necessities',care:'child care',taxes:'taxes'};
  const needsBreakdowns=[{key:'budgetProfile',values:profileIds,default:'adult'},{key:'budgetFood',values:['low-cost','thrifty'],default:'low-cost'}];
  function needsRecords(){
    const reader=needsReader();
    if(!reader)return [];

    const household=who('basic-needs-household',s=>profileLabel(s),s=>profileShort[profileId(s)]+(profileId(s)==='adult'?'':careOn(s)?', with child care':', without child care'));
    const partSpan=d=>{const y=partDollars(d);return y==='nominal'?needsSpan:()=>({type:'single-year',start:y,end:y,label:String(y)});};
    const parts=reader.parts.map(d=>R('part-'+d.id,d.label,d.kind,partLevels[d.id]||[],partSpan(d),household,'$ per month',partDollars(d),src(d.source.name+' · '+(partNames[d.id]||d.label.toLowerCase()),d.source.url),
      {part:partNames[d.id]||d.label.toLowerCase(),breakdowns:needsBreakdowns,geo:{levels:partLevels[d.id]||[],needs:{part:d.id,ask:needsAsk}}}));

    const model=src('Economic Atlas basic needs model, built from the public sources of each part','#basic-needs-method',null,'Atlas model');

    const mixed=()=>{const odd=reader.parts.filter(d=>partDollars(d)!=='nominal');return 'in '+reader.period+' dollars'+(odd.length?', except '+listed(odd.map(d=>(d.id==='health-premium'?'the ':'')+(partNames[d.id]||d.label.toLowerCase())+' in '+partDollars(d)+' dollars')):'');};
    const extra=inputs=>({inputs,breakdowns:needsBreakdowns,dollarText:mixed,reliability:'Shown only when every part has a figure for the county.'});
    return [...parts,
      R('needs-monthly','Monthly cost of basic needs, including taxes','calculation',['county'],needsSpan,household,'$ per month','nominal',model,extra(reader.parts.map(d=>'basic-costs.part-'+d.id))),
      R('needs-annual','Income needed each year before taxes to cover basic costs','model',['county'],needsSpan,who('basic-needs-household',s=>profileLabel(s),s=>careOn(s)?'Selected household, '+careWords(s)+' included':'Selected household, child care left out'),'$ per year','nominal',model,extra(['basic-costs.needs-monthly'])),
      R('needs-hourly','Hourly wage for each full-time worker','calculation',['county'],needsSpan,household,'$ per hour','nominal',model,extra(['basic-costs.needs-annual'])),
      R('needs-rent-share','Rent and utilities as a share of the monthly budget','calculation',['county'],needsSpan,household,'%',null,model,extra(['basic-costs.part-rent','basic-costs.needs-monthly']))];
  }

  const familyIncome=()=>window.ATLAS_FAMILY_INCOME;

  const likeTable={

    adult:[['B19215_011E','Women living alone','Women living alone'],['B19215_004E','Men living alone','Men living alone']],
    parent:[['B19126_010E','Single mothers with own children under 18','Single mothers'],['B19126_007E','Single fathers with own children under 18','Single fathers']],
    family:[['B19126_003E','Married couples with own children under 18','Married couples with children'],['B19119_004E','All families of four people','Families of four']]
  };
  const likeRows=s=>likeTable[profileId(s)==='preschool'?'parent':profileId(s)];
  const likeRow=s=>+s.incomeRow===1?1:0;
  function likeValue(placeId,column){
    const f=familyIncome(), i=f?f.columns.findIndex(c=>c.id===column):-1, pair=i>=0?f.places[placeId]?.[i]:null;
    return {value:Number.isFinite(pair?.[0])?pair[0]:null,moe:Number.isFinite(pair?.[1])?pair[1]:null};
  }
  function likeSpan(){
    const f=familyIncome();
    return f?{type:'pooled-5-year',start:Number(String(f.period).slice(0,4)),end:f.dollarYear,label:f.period}:null;
  }
  function likeRecords(){
    const f=familyIncome();
    if(!f)return [];
    const link=f.sourceLinks.find(l=>/b19126\.dat$/.test(l.url))?.url;
    return [R('like-income','Median income of households like the example household','survey estimate',['county','state','nation'],likeSpan,
      who('households-like-example',s=>likeRows(s)[likeRow(s)][1],s=>likeRows(s)[likeRow(s)][2]),'$ per year',f.dollarYear,src(f.source,link,'B19126','ACS'),
      {breakdowns:[{key:'budgetProfile',values:profileIds,default:'adult'},{key:'incomeRow',values:[0,1],default:'0'}],reliability:'Shown with its 90% margin. A margin of at least 10% of the estimate is marked wide.'})];
  }
  const acsHistory='U.S. Census Bureau, American Community Survey';
  const historyUrl=key=>()=>src(acsHistory,window.ATLAS_HOUSING_COST_DATA?.sources?.p2024?.[key],{rent:'B25064',income:'B25119',ownership:'B25003'}[key],'ACS');


  const historyPeriods=s=>{const {years,from,to}=periods(s);return {mode:'range',grain:mode(s)==='annual'?'year':'survey',keys:['housingFrom','housingTo'],options:years.map(y=>[y,mode(s)==='annual'?String(y):history().periodName(y)]),value:[from,to]};};
  const carePeriods=s=>String(s.place||'').length===5?{mode:'range',grain:'year',keys:['careFrom','careYear'],options:careYears(s).map(y=>[y,String(y)]),value:[careRange(s)[0],careYear(s)]}:null;

  const meanPeriods=s=>({mode:'one',grain:'survey',keys:['incomeYear'],options:incomeYears().map(y=>[y,incomePeriod(y)]),value:incomeYear(s),
    span:y=>({type:'pooled-5-year',start:+y-4,end:+y}),format:'money',name:'Mean household income of this group',per:'households',
    at:(p,y)=>{const r=mean(p.id,rank(s),+y);return r.usable?{value:r.value,moe:r.moe}:null;}});
  const records={
    [ids.history]:[
      R('rent','Median monthly rent and utilities','survey estimate',places3,surveySpan,who('renters-paying-cash-rent',scope.rent),'$ per month','nominal',historyUrl('rent'),{reliability:'Usable when the 90% margin is 30% of the value or less.',periods:historyPeriods}),
      R('income','Median income of renter households','survey estimate',places3,surveySpan,who('renter-households','Renter households, including those paying no cash rent',scope.income),'$ per year','nominal',historyUrl('income'),{reliability:'Usable when the 90% margin is 30% of the value or less.',periods:historyPeriods}),
      R('ownership','Households owning their home','survey estimate',places3,surveySpan,who('occupied-homes',scope.ownership),'%',null,historyUrl('ownership'),{reliability:'Usable when the 90% margin is 10 points or less.',periods:historyPeriods}),
      R('pace','Percentage change in the typical rent between two periods','calculation',places3,s=>{const {from,to}=periods(s);return {type:mode(s)==='annual'?'single-year':'pooled-5-year',start:from,end:to,label:'The two selected periods'};},who('renters-paying-cash-rent',scope.rent),'%','nominal',()=>historyUrl('rent')(),{inputs:['housing-cost-history.rent','housing-cost-history.income'],reliability:'Needs both endpoints usable and above zero.'})],
    [ids.budget]:[
      R('rent','Monthly rent and basic utilities (HUD Fair Market Rent)','published benchmark',['hud-fmr-area'],budgetSpan,who('hud-recent-mover-renters','Recent-mover renters in the HUD rent area, about the 40th percentile rent'),'$ per month','nominal',()=>src('HUD Fair Market Rents',budgetSource(0)()),{part:'rent',breakdowns:profilesList,geo:{levels:['hud-fmr-area'],at:budgetYear},reliability:'Unavailable for counties that span several HUD rent areas and for unmatched counties.'}),
      R('food','Monthly groceries (USDA Thrifty Food Plan)','model',['usda-food-plan-area'],budgetSpan,who('example-household-meals-at-home','The example household, with all meals prepared at home'),'$ per month','nominal',()=>src('USDA Thrifty Food Plan monthly reports',budgetSource(2)()),{part:'food',breakdowns:profilesList,reliability:'Anchorage and Hawaii have the four-person example only, and no 2022 figure.'}),
      R('total','Rent and food combined','calculation',null,budgetSpan,example,'$ per month','nominal',()=>src('HUD and USDA',budgetSource(0)(),null,'HUD + USDA'),{inputs:['basic-costs.rent','basic-costs.food'],breakdowns:profilesList,reliability:'Available only when both inputs are available.'}),
      R('with-care','Rent, food and full-year center care','calculation',null,()=>({type:'edition',start:2022,end:2022,label:'September 2022 rent and food, 2022 child care study year'}),who('one-adult-child-just-turned-four','One adult and a child who just turned four'),'$ per month','nominal',()=>src('HUD, USDA and U.S. Department of Labor',dol),{inputs:['basic-costs.total',['childcare-prices.weekly',{careYear:2022,careAge:'preschool'}]],reliability:'Shown when the county has a 2022 preschool price.'}),
      R('change','Change in the rent-and-food budget between the two September price dates','calculation',null,()=>({type:'edition',start:2022,end:2026,label:window.ATLAS_BASIC_COSTS.periods[2022]+' and '+window.ATLAS_BASIC_COSTS.periods[2026]}),example,'$ per month','nominal',()=>src('HUD and USDA',budgetSource(0)()),{inputs:['basic-costs.total'],breakdowns:profilesList,reliability:'Withheld when the HUD rent area changed between the two years.'}),
      R('spending-hint','Average monthly transportation and health care spending','published statistic',['nation'],{type:'single-year',start:2022,end:2022,label:'2022'},who('ce-household-types','One-parent families, four-person households, or one-person consumer units'),'$ per month','nominal',()=>src('BLS Consumer Expenditure Survey 2022, tables 7 and 11',blsExpenses)),
      ...needsRecords(),...likeRecords()],
    [ids.income]:[
      R('mean','Mean household income of one fifth of the place’s households','survey estimate',places3,s=>{const y=incomeYear(s);return {type:'pooled-5-year',start:y-4,end:y,label:incomePeriod(y)};},who('households-ranked-in-place','All households in the place, owners and renters, ranked within the place','Households ranked within each place'),'$ per year',s=>incomeYear(s),src(acsHistory,census,'B19081','ACS'),{breakdowns:[{key:'costFifth',values:[1,2,3,4,5],default:'1'}],reliability:'Usable when the 90% margin is 30% of the value or less.',periods:meanPeriods})],
    [ids.care]:[
      R('weekly','Median weekly price of center-based child care','survey estimate',['county'],s=>({type:'single-year',start:careYear(s),end:careYear(s),label:String(careYear(s))}),who('full-time-center-care-one-child','Full-time center-based care for one child, before subsidies',s=>careAge(s)==='infant'?'Infant care':'Preschool care'),'$ per week','nominal',()=>src('U.S. Department of Labor, National Database of Childcare Prices',window.ATLAS_CHILDCARE?.sourceUrl,null,'Labor Dept.'),{part:'child care',breakdowns:[{key:'careAge',values:['infant','preschool'],default:'infant'}],geo:{levels:['county'],shared:'pricing area',caution:careNote},reliability:'Each price carries a grade: survey, converted, estimated or unknown.',periods:carePeriods}),


            R('yearly','Price of 52 weeks of center-based child care','calculation',['county'],s=>({type:'single-year',start:careYear(s),end:careYear(s),label:String(careYear(s))}),who('full-time-center-care-one-child','Full-time center-based care for one child, before subsidies',s=>careAge(s)==='infant'?'Infant care':'Preschool care'),'$ per year','nominal',()=>src('U.S. Department of Labor, National Database of Childcare Prices',window.ATLAS_CHILDCARE?.sourceUrl,null,'Labor Dept.'),{part:'child care',breakdowns:[{key:'careAge',values:['infant','preschool'],default:'infant'}],geo:{levels:['county'],shared:'pricing area',caution:careNote},reliability:'Each price carries a grade: survey, converted, estimated or unknown.',inputs:['childcare-prices.weekly']}),
            R('change','Change in the median weekly price of center-based child care','calculation',['county'],s=>{const r=careRange(s);return {type:'yearly-series',start:r[0],end:r.at(-1),label:r[0]+' to '+r.at(-1)};},who('full-time-center-care-one-child','Full-time center-based care for one child, before subsidies',s=>careAge(s)==='infant'?'Infant care':'Preschool care'),'%','nominal',()=>src('U.S. Department of Labor, National Database of Childcare Prices',window.ATLAS_CHILDCARE?.sourceUrl,null,'Labor Dept.'),{part:'child care',breakdowns:[{key:'careAge',values:['infant','preschool'],default:'infant'}],geo:{levels:['county'],shared:'pricing area',caution:careNote},reliability:'Each price carries a grade: survey, converted, estimated or unknown.',inputs:['childcare-prices.weekly']})]
  };


  const facts=()=>window.ATLAS_MEASURES;
  function budgetWhere(p,s){
    const m=facts(), food=m.resolve('basic-costs.food',p,s), foodArea=m.placePhrase('basic-costs.food',p,s,'area');
    return 'The rent is for '+m.placePhrase('basic-costs.rent',p,s,'area')+(food.sameAsPin?', and the food cost is for ':', and food costs the same across ')+foodArea+(foodArea.endsWith('.')?'':'.');
  }


  const coverage=()=>({placeSpecific:true});
  function countyHint(id,p,s){
    const has=id===ids.budget?code=>(needs(code,s)||costs(code,s)).available:code=>Number.isFinite(window.ATLAS_CHILDCARE.read(code,careYear(s),careAge(s)).value);
    const example=p.id==='US'?'37119':Object.keys(window.ATLAS_SERIES.places).find(code=>code.length===5&&code.startsWith(p.id)&&has(code));
    const action=example&&has(example)?' · <button class="link-btn" data-example-county="'+text(example)+'">Try '+text(window.ATLAS_SERIES.places[example].name.split(',')[0])+'</button>':'';
    return '<button class="link-btn" data-pick-county>Find a county</button>'+action;
  }
  function reading(label,value,scope,period,desk,extras={}){return {label,value,scope,period,desk,...extras};}
  function historyInfo(p,s){
    const m=metric(s),{from,to}=periods(s);
    const rows=window.ATLAS_HOUSING_COST_HISTORY.observations(p.id,m,mode(s)).filter(r=>r.year>=from&&r.year<=to);
    return {m,rows,a:rows[0],b:rows.at(-1)};
  }
  function historyAnswer(p,s){
    const {m,a,b}=historyInfo(p,s);
    const named=facts().pinPhrase(p,'for');
    if(!b.usable)return b.value===null?'There is no '+b.period+' figure for '+named+' in this survey.':'The '+b.period+' estimate for '+named+' is too uncertain to give a clear answer.';
    const who=' '+facts().pinPhrase(p,'in')+' during '+b.period+'.';
    const lead=m==='ownership'?(t=>t[0].toUpperCase()+t.slice(1))(facts().aboutShare(b.value,false,true))+' occupied homes were owned by the people living in them'+who:
      m==='income'?'The middle renter household had '+money(b.value)+' a year in before-tax income'+who:
      'The middle rent was '+money(b.value)+' a month, including utilities'+who;
    if(a.year===b.year)return lead;
    if(!a.usable)return lead+' The earlier period has no reliable estimate to compare.';


    if(m==='ownership')return lead+' The share was '+a.value.toFixed(1)+'% in '+a.period+' and '+b.value.toFixed(1)+'% in '+b.period+'. '+window.ATLAS_PANEL.changeSentence({value:a.value,moe:a.moe},{value:b.value,moe:b.moe});
    if(Math.abs(b.value-a.value)<=Math.hypot(a.moe,b.moe))return lead+' The survey cannot tell whether that changed since '+a.period+'.';
    const diff=b.value-a.value;
    const amount=m==='ownership'?Math.abs(diff).toFixed(1)+' percentage points':money(Math.abs(diff))+(m==='rent'?' a month':' a year');
    return lead+' That’s '+amount+(diff>0?' more':' less')+' than in '+a.period+(m==='ownership'?'.':', before adjusting for inflation.');
  }
  const fifthSelect = s=>choose('costFifth','Households ranked by income',ranks.map((n,i)=>[i+1,n]),rank(s));
  function controls(id,s) {
    if(id===ids.history)return timeControls(s);
    if(id===ids.budget){

      const rentFood=s.view==='desk'&&s.budgetTable==='rent-food'||!needsReader();
      const who=choose('budgetProfile','Who is in the household?',householdOptions(s,!rentFood),s.budgetProfile||'adult');
      if(rentFood)return group([who,yearSelect(s)]);
      const care=profileId(s)==='adult'?'':careBox(s);
      return group([who,choose('budgetFood','Food budget',[['low-cost','USDA Low-Cost plan'],['thrifty','USDA Thrifty plan (the plan SNAP benefits are based on)']],foodPlan(s)),care]);
    }
    if(id===ids.income)return group([fifthSelect(s),choose('incomeYear','Survey period',incomeYears().map(y=>[y,incomePeriod(y)]),incomeYear(s))]);
    return group([choose('careAge','Child’s age',[['infant','Infant'],['preschool','Preschool']],careAge(s)),choose('careFrom','From',careYears(s).map(y=>[y,y]),careRange(s)[0]),choose('careYear','Through',careYears(s).map(y=>[y,y]),careYear(s))]);
  }


  const bare=(field,options,current)=>'<select data-household="'+field+'">'+options.map(([key,value])=>'<option value="'+text(key)+'"'+(String(key)===String(current)?' selected':'')+'>'+text(value)+'</option>').join('')+'</select>';
  const item=(key,label,options,current)=>({key,label,select:bare(key,options,current)});
  function controlList(id,s){
    const roles=window.ATLAS_PANEL.controlRole, list=[];
    const add=x=>list.push({role:roles(x.key),...x});
    if(id===ids.history){
      const {years,from,to}=periods(s), options=years.map(y=>[y,mode(s)==='annual'?y:history().periodName(y)]);
      add(item('housingMeasure','Measure',Object.entries(measures),metric(s)));
      add(item('housingWindow','Survey',[['pooled','Five years together'],['annual','Single years']],mode(s)));
      add(item('housingFrom','From',options,from));add(item('housingTo','Through',options,to));
    }else if(id===ids.budget){
      add(item('budgetProfile','Who is in the household?',householdOptions(s,!!needsReader()),s.budgetProfile||'adult'));
      if(needsReader()){
        add(item('budgetFood','Food budget',[['low-cost','USDA Low-Cost plan'],['thrifty','USDA Thrifty plan (the plan SNAP benefits are based on)']],foodPlan(s)));
        if(profileId(s)!=='adult')list.push({key:'budgetCare',role:'other',html:careBox(s)});
      }
    }else if(id===ids.income){
      add(item('costFifth','Households ranked by income',ranks.map((n,i)=>[i+1,n]),rank(s)));
      add(item('incomeYear','Survey period',incomeYears().map(y=>[y,incomePeriod(y)]),incomeYear(s)));
    }else{
      add(item('careAge','Child’s age',[['infant','Infant'],['preschool','Preschool']],careAge(s)));

      if(String(s.place||'').length===5){add(item('careFrom','From',careYears(s).map(y=>[y,y]),careRange(s)[0]));add(item('careYear','Through',careYears(s).map(y=>[y,y]),careYear(s)));}
    }
    return list;
  }
  function answer(id,p,s){
    if(id===ids.history)return historyAnswer(p,s);
    if(id===ids.income){
      const n=rank(s), r=mean(p.id,n,incomeYear(s));
      const where=facts().pinPhrase(p,'in');
      return r.usable?where[0].toUpperCase()+where.slice(1)+', the '+ranks[n-1].toLowerCase()+' of households averaged '+money(r.value)+' a year before taxes.':'The survey cannot give a reliable average for this income group '+where+'.';
    }
    if(id===ids.care){
      if(p.id.length!==5)return 'Choose a county to see what child care providers charged there.';
      const r=window.ATLAS_CHILDCARE.read(p.id,careYear(s),careAge(s));

      return Number.isFinite(r.value)?'The middle price for '+careAge(s)+' care at a center was about '+money(r.value)+' a week in '+facts().periodPhrase('childcare-prices.weekly',s)+'. '+r.plain:'The source has no price for this county, age and year.';
    }
    if(p.id.length!==5)return 'This budget needs a county. Choose a county to see what basic costs add up to there.';
    const b=needs(p,s);
    if(!b)return rentFoodAnswer(p,s);
    if(!b.available)return missingText(p,s,b);

    const verb=profileId(s)==='adult'?' needs':' need', workers=b.earners===1?'for one full-time worker.':'for each of '+(['','one','two','three','four'][b.earners]||b.earners)+' full-time workers.';
    return profileLabel(s)+verb+' about '+money(b.monthly)+' a month in '+facts().placePhrase('basic-costs.needs-monthly',p,s,'card')+' to cover basic costs.'+(b.careIncluded?' This includes child care.':'')+' That is '+
      money(b.annual)+' a year before taxes, or '+cents(b.hourlyWage)+' an hour '+workers;
  }
  const cents=n=>'$'+n.toFixed(2);
  const signedMoney=n=>n<0?'−'+money(-n):money(n);
  function rentFoodAnswer(p,s){
    const v=costs(p,s);
    return v.available?'Rent and groceries together come to about '+money(v.monthly)+' a month. '+budgetWhere(p,s):v.reason||'We could not match both costs to this county.';
  }

  function missingText(p,s,b){
    const list=b.missing||[];
    if(list.length>2)return 'No full budget can be shown for this county. Most of the sources have no figure for it.';

    if(list.length===1&&list[0].id==='care'){
      const off=needs(p,s,false);
      return 'No child care price is published for this county, so the budget with child care cannot be shown. '+list[0].reason+
        (off?.available?' Without child care, '+profileLabel(s).toLowerCase()+(profileId(s)==='adult'?' needs':' need')+' about '+money(off.monthly)+' a month.':'');
    }
    const lines=['No full budget can be shown for this household in this county.',...list.map(m=>'Missing: '+m.label.toLowerCase()+'. '+m.reason)];
    if(list.some(m=>m.id==='food')&&foodPlan(s)==='low-cost'){
      const other={...s,budgetFood:'thrifty'};
      if(needs(p,other)?.available)lines.push('The USDA Thrifty plan gives a full budget for this household.');
      else if(needs(p,{...other,budgetProfile:'family'})?.available)lines.push('The USDA Thrifty plan gives a full budget for two adults and two children only.');
    }
    return lines.join(' ');
  }
  const deskLabel = {'housing-cost-history':'Rent and ownership by period','basic-costs':'Basic needs budget by household','local-fifth-means':'Mean income by local fifth','childcare-prices':'Weekly child care prices by county'};
  const related = {
    [ids.history]:['rent-groups',ids.income,ids.budget],
    [ids.budget]:[ids.income,ids.care,'rent-groups'],
    [ids.income]:['rent-groups',ids.budget,'spending-mix'],
    [ids.care]:[ids.budget,ids.income,'rent-groups']
  };

  const label = (id,p,s)=>id===ids.history?[p.name,scope[metric(s)],mode(s)==='annual'?'single-year surveys':'five-year surveys',metric(s)==='ownership'?'':'not adjusted for inflation'].filter(Boolean).join(' · '):id===ids.income?[p.name,incomePeriod(incomeYear(s)),'All households',facts().dollarPhrase('local-fifth-means.mean',s)].join(' · '):id===ids.care?[p.id.length===5?p.name:'County child care centers',facts().dollarPhrase('childcare-prices.weekly',s)].join(' · '):'Example household · '+facts().periodPhrase(needsReader()?'basic-costs.needs-monthly':'basic-costs.total',s)+' prices';
  function rowsList(rows){
    return '<dl class="hh-values">'+rows.map(([k,v,sub])=>'<div><dt>'+text(k)+'</dt><dd>'+text(v)+'</dd>'+(sub?'<small>'+text(sub)+'</small>':'')+'</div>').join('')+'</dl>';
  }
  const extras=[['transport','Transportation'],['medical','Health care'],['care','Child care'],['phone','Phone and internet'],['other','Other monthly costs']];
  const blsExpenses='https://www.bls.gov/opub/reports/consumer-expenditures/2022/home.htm';
  function spendingReference(profile){

    if(profile==='parent'||profile==='preschool')return {group:'one-parent families with a child under 18',transport:8625,medical:3185,table:7};
    if(profile==='family')return {group:'four-person households',transport:18714,medical:7288,table:11};
    return {group:'people who lived alone or paid their own way in a shared home',transport:6479,medical:3770,table:11};
  }
  function spendingHint(s){
    if(budgetYear(s)!==2022)return '';
    const r=spendingReference(s.budgetProfile), tx=(r.transport/12).toFixed(2), med=(r.medical/12).toFixed(2);
    return '<details class="hh-bench"><summary>What did other households spend?</summary><p>In 2022, '+r.group+' across the U.S. averaged '+money(+tx)+' a month for transportation and '+money(+med)+' for health care. Transportation includes buying vehicles as well as fuel, fares and other travel costs. The figures average a full year of spending across households at different incomes.</p>'+
      '<button type="button" class="link-btn" data-cost-hint="transport" data-dollars="'+tx+'">Use '+money(+tx)+' for transportation</button> <button type="button" class="link-btn" data-cost-hint="medical" data-dollars="'+med+'">Use '+money(+med)+' for health care</button> <a href="'+blsExpenses+'" target="_blank" rel="noopener">BLS spending survey, table '+r.table+'</a></details>';
  }
  function assumptions(p,s,b){
    const key=p.id+'/'+(s.budgetProfile||'adult')+'/'+(s.budgetYear||2026), saved=s.familyExtras?.[key]||{};
    const care=sameYearCare(p,s);
    const entered=extras.every(([k])=>typeof saved[k]==='number'&&Number.isFinite(saved[k])&&saved[k]>=0);
    return '<details class="method hh-extra"'+(s.editingBudget===key?' open':'')+'><summary>Add my other monthly costs</summary><p>Enter what this household would pay each month. Enter 0 for a cost it doesn’t have. Include only bills outside rent, utilities and groceries.</p><form id="family-outlays">'+
      spendingHint(s)+extras.map(([k,l])=>'<label>'+l+' ($)<input type="number" name="'+k+'" min="0" max="1000000" step=".01" required value="'+text(saved[k]??'')+'"></label>').join('')+
      (care?'<button type="button" class="link-btn" data-use-care="'+(Math.round(care.value*52/12*100)/100)+'">Use the 2022 preschool price ('+money(care.value*52/12)+'/month)</button>':'')+
      '<label>Take-home income ($/month, optional)<input type="number" min="0" max="10000000" step=".01" name="takehome" value="'+text(saved.takehome??'')+'"></label>'+
      '<button class="primary">Add up my budget</button></form>'+(entered?'<p class="reader-contrast" role="status">Your monthly bills come to '+money(b.monthly+extras.reduce((total,[k])=>total+saved[k],0))+', using your entries and the rent and food estimates.'+balance(saved,b)+'</p>':'')+'</details>';
  }
  function balance(saved,b){
    if(!Number.isFinite(saved.takehome))return ' This is money needed after taxes.';
    const remaining=saved.takehome-b.monthly-extras.reduce((t,[key])=>t+saved[key],0);
    return remaining>=0?' That leaves '+money(remaining)+' from your monthly take-home income.':' Your monthly bills exceed your take-home income by '+money(-remaining)+'.';
  }
  const hudMethods='https://www.huduser.gov/portal/datasets/fmr/fmr2026/FY26-Public-FMR-Methodology.pdf';

  function budgetContext(p,s,b){
    const care=sameYearCare(p,s);
    const c=care?'<h2>What if this child needs care?</h2><p>In 2022 a full week of center-based preschool care was about '+money(care.value)+'. '+text(care.plain)+' At 52 weeks a year, that adds about '+money(care.value*52/12)+' a month. Rent, food and care together would cost about '+money(b.monthly+care.value*52/12)+' a month. That total adds three figures. The rent and food figures keep the areas named above.</p><p class="context">The child just turned four. The food plan covers ages 4–5 and the child care price covers ages 3–4½. Families who need fewer weeks or get help will pay a different amount.</p>':'';
    return c+rentFoodChange(p,s)+assumptions(p,s,b)+'<button class="link-btn" data-desk="basic-costs" data-budget-table="rent-food">Open the rent and food table</button>';
  }

  function rentFoodChange(p,s){
    const change=window.ATLAS_BASIC_COSTS.compare(p,s.budgetProfile||'adult');
    if(change.available)return '<p>The same rent-and-food example cost '+money(change.before.monthly)+' in '+text(change.before.period)+' and '+money(change.after.monthly)+' in '+text(change.after.period)+'. That’s '+money(Math.abs(change.change))+(change.change>=0?' more':' less')+' a month, before adjusting for inflation.</p>'+
      '<p class="context">HUD changed its method between these years: it added private rent data, changed its recent-mover rule, counted newly built homes and adopted new metro areas. <a href="'+hudMethods+'" target="_blank" rel="noopener">HUD’s list of method changes</a></p>';
    if(change.before.available&&change.after.available)return '<p>The two rent figures are for different areas. The counties or towns in this rent area changed between the two years, so no change is shown.</p>';
    return '<p class="context">'+text(change.reason)+'</p>';
  }
  function yearSelect(s){return choose('budgetYear','Price the rent and food example in',window.ATLAS_BASIC_COSTS.years.map(y=>[y,window.ATLAS_BASIC_COSTS.periods[y]]),budgetYear(s));}

  function rentFoodFold(p,s){
    const years=window.ATLAS_BASIC_COSTS.years, open=s.showBudgetHistory===undefined?budgetYear(s)===years[0]:!!s.showBudgetHistory;
    return '<details class="method hh-budget-history"'+(open?' open':'')+'><summary>How did rent and food costs change from '+years[0]+' to '+years.at(-1)+'?</summary>'+
      group([yearSelect(s)])+rentFoodBody(p,s)+'</details>';
  }

  function rentFoodHistory(p,s){
    const years=window.ATLAS_BASIC_COSTS.years;
    return '<section class="hh-budget-history"><h2>How did rent and food costs change from '+years[0]+' to '+years.at(-1)+'?</h2>'+group([yearSelect(s)])+rentFoodBody(p,s)+'</section>';
  }
  function rentFoodBody(p,s){
    const b=costs(p,s);
    if(!b.available)return (Number.isFinite(b.rent)?rowsList([['Published rent and utilities',money(b.rent),b.area+' · '+(b.bedrooms===0?'studio':b.bedrooms+' bedrooms')]]):'')+
      '<p class="context">'+text(b.reason||b.note)+'</p>'+rentFoodChange(p,s);
    return '<p>'+text(rentFoodAnswer(p,s))+'</p>'+rowsList([['Rent and utilities',money(b.rent),b.area+' · '+(b.bedrooms===0?'studio rental':b.bedrooms+'-bedroom rental')],['Groceries, USDA Thrifty plan',money(b.food),b.foodScope+' · meals prepared at home']])+
      '<p class="context">The rent figure prices a modest rental for someone entering the market. It can differ from what a longtime tenant pays. The food plan gives households of this size a food budget. Health care, transportation, child care and taxes are outside this subtotal.</p>'+budgetContext(p,s,b);
  }

  const partOrder=['rent','food','health-premium','health-oop','transport','mobile','internet','civic','other','care','taxes'];
  function partsOf(b){return [...b.parts,...(b.taxes?[b.taxes]:[])].sort((x,y)=>partOrder.indexOf(x.id)-partOrder.indexOf(y.id));}
  function needsParts(p,s,b){
    const M=facts();
    const shown=partsOf(b).map(part=>{
      const id='basic-costs.part-'+part.id;
      return {id:part.id,row:[part.label,signedMoney(part.dollars??part.monthly),[M.resolve(id,p,s)?.short,M.recordFor(id)?.kind].filter(Boolean).join(' · ')]};
    });
    const rows=[...shown,...(b.missing||[]).map(m=>({id:m.id,row:[m.label,'No figure',m.reason]}))]
      .sort((x,y)=>partOrder.indexOf(x.id)-partOrder.indexOf(y.id)).map(x=>x.row);
    if(b.available)rows.push(['Total each month',money(b.monthly),'Sum of the rows above · '+M.recordFor('basic-costs.needs-monthly').kind]);
    return '<h2>What the budget counts</h2>'+rowsList(rows);
  }
  const listed=names=>names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0];
  function needsLimits(p,s,b){
    const M=facts(), groups=new Map();

    for(const part of b.parts){
      const unit=M.resolve('basic-costs.part-'+part.id,p,s);
      if(!unit||!['state','census-region','nation-part','nation'].includes(unit.level))continue;
      if(!groups.has(unit.prose))groups.set(unit.prose,[]);
      groups.get(unit.prose).push(partNames[part.id]||part.label.toLowerCase());
    }
    return '<h2>What this budget is not</h2><p>It is not a poverty line or an official standard.</p><p>It is a snapshot of one month. It cannot be compared with other years or with other calculators’ releases.</p>'+
      (groups.size?'<p>Some parts are the same across a whole state, region or the country. They do not show local differences.</p><ul class="hh-wide">'+
        [...groups].map(([area,names])=>'<li>Same across '+text(area)+': '+text(listed(names))+'.</li>').join('')+'</ul>':'');
  }
  function likeLine(placeId,column){
    const r=likeValue(placeId,column);
    if(r.value===null)return null;
    return {...r,text:money(r.value),margin:r.moe===null?'No published margin':'90% margin ±'+money(r.moe)+(r.moe>=0.1*r.value?' · wide margin':'')};
  }
  function needsIncome(p,s,b){
    if(!familyIncome())return '';
    const M=facts(), state={id:p.id.slice(0,2)}, stateName=M.pinPhrase(state,'name');
    const rows=likeRows(s).map(([column,people],i)=>{
      const own=likeLine(p.id,column), wider=own?null:likeLine(state.id,column);
      return {i,people,own,wider,row:own?[people,own.text,own.margin]:[people,'No reliable estimate for this county',wider?stateName+' figure: '+wider.text+' · '+wider.margin:'No state figure either']};
    });
    const pick=rows.find(r=>r.own)||rows.find(r=>r.wider);
    let ratio='';
    if(b.available&&pick){
      const value=(pick.own||pick.wider).value, where=pick.own?M.pinPhrase(p,'title'):'in '+stateName;
      const r=b.annual/value;
      ratio='<p>This budget needs about '+(r>=1?r.toFixed(1)+' times':Math.round(100*r)+'% of')+' the median income of '+text(pick.people[0].toLowerCase()+pick.people.slice(1))+' '+text(where)+'.</p>';
    }

    const sel={...s,incomeRow:pick?.i??0}, rel=M.relation({measure:'basic-costs.needs-annual',place:p,selection:s},{measure:'basic-costs.like-income',place:p,selection:sel});
    const period=rel.differs.includes('period')?'<p class="context">The incomes are from the '+text(M.periodPhrase('basic-costs.like-income',sel))+' survey, '+text(M.dollarPhrase('basic-costs.like-income',sel))+
      '. The budget uses '+text(M.periodPhrase('basic-costs.needs-annual',s))+' prices. The Atlas does not adjust these incomes for inflation.</p>':'';
    const alone=profileId(s)==='adult'?'<p class="context">These incomes count people living alone aged 15 to 64. People aged 65 and over are left out.</p>':'';
    return '<h2>What do households like this one earn '+text(M.pinPhrase(p,'title'))+'?</h2>'+rowsList(rows.map(r=>r.row))+ratio+period+alone;
  }
  function needsBody(p,s){
    const b=needs(p,s);
    return needsParts(p,s,b)+needsLimits(p,s,b)+needsIncome(p,s,b)+rentFoodFold(p,s);
  }

  function timeDollars(id,p,s){
    if(id!==ids.history)return '';
    const {from,to}=periods(s);
    if(from===to||metric(s)==='ownership')return '';
    return 'Over time, the '+(mode(s)==='annual'?String(from):history().periodName(from))+' figures are in '+from+' dollars.';
  }
  function historyBody(p,s){
    const {rows,m}=historyInfo(p,s);
    const figures=rows.map(r=>{
      if(!Number.isFinite(r.value))return [r.period,'No estimate',r.status];
      const margin=Number.isFinite(r.moe)?'90% survey margin ±'+(m==='ownership'?r.moe.toFixed(1)+' percentage points':money(r.moe)):'No usable survey margin';
      return [r.period,print(m,r.value),margin+(r.usable?'':' · Too uncertain for comparison')];
    });
    return window.ATLAS_HOUSING_COST_HISTORY.plot(rows,m)+'<details class="method hh-history"><summary>Read each estimate and its margin</summary>'+rowsList(figures)+'</details><p class="context">'+(mode(s)==='pooled'?'Each row combines five years of interviews. The periods have no years in common.':'Each row uses one year of interviews. Small counties often have too few answers for a single-year estimate.')+' '+(m==='ownership'?'Only occupied homes count.':'Amounts use the dollars of the year shown, or the last year in each five-year period.')+'</p>';
  }


  function bodyParts(id,p,s){
    const M=facts();
    if(id===ids.history){
      const {rows,m}=historyInfo(p,s);
      const figures=rows.map(r=>{
        if(!Number.isFinite(r.value))return [r.period,'No estimate',r.status];
        const margin=Number.isFinite(r.moe)?'90% survey margin ±'+(m==='ownership'?r.moe.toFixed(1)+' percentage points':money(r.moe)):'No usable survey margin';
        return [r.period,print(m,r.value),margin+(r.usable?'':' · Too uncertain for comparison')];
      });

      return {comparison:{html:window.ATLAS_HOUSING_COST_HISTORY.plot(rows,m)},
        time:'<h2>Each estimate and its margin</h2>'+rowsList(figures)+'<p class="context">'+(mode(s)==='pooled'?'Each row combines five years of interviews. The periods have no years in common.':'Each row uses one year of interviews. Small counties often have too few answers for a single-year estimate.')+' '+(m==='ownership'?'Only occupied homes count.':'Amounts use the dollars of the year shown, or the last year in each five-year period.')+'</p>',
        breakdown:'',note:''};
    }
    if(id===ids.income){
      const n=rank(s), all=[1,2,3,4,5].map(i=>[ranks[i-1],mean(p.id,i,incomeYear(s))]).filter(([,r])=>r.usable);
      const chart=all.length>1?{kind:'bars',title:'Mean household income by fifth',values:all.map(([k,r])=>[k,r.value]),format:'money',margins:all.map(([,r])=>r.moe),measure:'local-fifth-means.mean',selection:{costFifth:n},chosen:[ranks[n-1]]}:null;
      return {comparison:chart,breakdown:p.id==='US'||p.kind!=='nation'?body(id,p,s):'',time:'',note:''};
    }
    if(id===ids.care){
      if(p.id.length!==5)return {comparison:null,breakdown:countyHint(id,p,s),time:'',note:''};


      const year=careYear(s), both=['infant','preschool'].map(age=>({age,...window.ATLAS_CHILDCARE.read(p.id,year,age)}));
      const guess=both.map(r=>r.grade==='estimated');
      const ages=both.some(r=>Number.isFinite(r.value))?{kind:'bars',title:'Weekly center price by age',format:'money',measure:ids.care+'.weekly',selection:{},
        values:both.map(r=>[r.age==='infant'?'Infant':'Preschool',Number.isFinite(r.value)?r.value:null]),chosen:[careAge(s)==='infant'?'Infant':'Preschool'],
        rowEstimates:guess,gapText:'No price',note:'One year. Compare ages, not years.'+(guess.some(Boolean)?' Outlined bars are prices the Labor Department estimated.':'')}:null;
      return {comparison:ages,breakdown:'',time:body(id,p,s),note:''};
    }
    if(p.id.length!==5)return {comparison:null,breakdown:countyHint(id,p,s),time:'',note:''};
    if(!needsReader())return {comparison:null,breakdown:rentFoodBody(p,s),time:'',note:''};
    const b=needs(p,s);
    let comparison=null;
    if(b?.available&&familyIncome()){
      const rows=likeRows(s).map(([column,people])=>[people,likeLine(p.id,column)]).filter(([,r])=>r);
      if(rows.length)comparison={kind:'bars',format:'money',measure:'basic-costs.like-income',selection:{incomeRow:0},
        values:[['Income this budget needs',b.annual],...rows.map(([people,r])=>[people,r.value])],margins:[null,...rows.map(([,r])=>r.moe)],
        fullTitle:'Yearly income needed and median income of similar households, '+M.placePhrase('basic-costs.needs-annual',p,s,'card')+', '+M.periodPhrase('basic-costs.needs-annual',s)+' and '+M.periodPhrase('basic-costs.like-income',s),
        note:'The incomes are not adjusted for inflation to the budget’s month.'};
    }
    return {comparison,breakdown:needsParts(p,s,b)+needsLimits(p,s,b)+needsIncome(p,s,b),time:rentFoodHistory(p,s),note:methodNote()};
  }

  function methodNote(){
    const n=needsReader()?.note;
    if(!n)return '';
    return '<section class="source-item" id="basic-needs-method"><h3>How the basic needs budget is built</h3><h4>What it is</h4><ul>'+n.what.map(t=>'<li>'+text(t)+'</li>').join('')+'</ul><h4>What it is not</h4><ul>'+n.not.map(t=>'<li>'+text(t)+'</li>').join('')+'</ul>'+

      '<h4>The parts</h4><p class="method-columns">Each line gives '+text(listed(n.columns.slice(1).map(c=>c.toLowerCase())))+'.</p><dl>'+n.parts.map(r=>'<dt>'+text(r[0])+'</dt><dd>'+r.slice(1).map(text).join(' · ')+'</dd>').join('')+'</dl></section>';
  }
  function body(id,p,s){
    if(id===ids.history)return historyBody(p,s);
    if(id===ids.income){
      const n=rank(s), spendingTable=window.ATLAS_CE_DISTRIBUTION.tables.find(t=>t.id==='ce-budget-fifths'), rows=spendingTable.rows;
      const expenses=rows.filter(r=>r[0]===incomeYear(s)&&r[1]===n&&['Transportation','Food at home','Healthcare'].includes(r[2]));

      const years=incomeYears(), shared=years.length>1?years.at(-1)-4<=years[0]?[years.at(-1)-4,years[0]]:null:null;
      return '<p class="context">Each fifth holds one in five households '+text(facts().pinPhrase(p,'in'))+', including owners and renters.'+(shared?' The two survey periods share '+['one year','two years','three years','four years'][shared[1]-shared[0]]+', '+shared[0]+' through '+shared[1]+'.':'')+'</p>'+
        '<div><h2>What did people spend nationwide?</h2><p class="evidence-scope">United States · '+incomeYear(s)+' · '+text(ranks[n-1].toLowerCase())+' of '+text(spendingTable.universe.replace(/^U\.S\. /,'').replace(/ ranked in fifths by /,', ranked by '))+'</p><p>A separate survey ranks people across the U.S. by income, grouping those who share major bills. In '+incomeYear(s)+', the '+ranks[n-1].toLowerCase()+' averaged these monthly costs.</p>'+
        rowsList(expenses.map(r=>[r[2]==='Food at home'?'Groceries':r[2],money(r[3]/12)]))+
        (p.id==='US'?'':'<p class="context">The same income can rank differently '+text(facts().pinPhrase(p,'in'))+'. The spending survey gives a national average for this group.</p>')+
        '<button class="link-btn" data-ce-spending>Check this group’s spending figures</button></div>';
    }
    if(id===ids.care){
      if(p.id.length!==5)return countyHint(id,p,s);
      const rows=careRows(p,s), r=rows.at(-1), start=rows[0];
      const comparison=rows.length>1 && Number.isFinite(start.value) && Number.isFinite(r.value)?
        '<p>In '+start.year+' the figure was '+money(start.value)+' a week'+(start.filled?', '+start.filled:'')+'. Both amounts are in dollars from those years.</p>':'';
      const max=Math.max(1,...rows.filter(x=>Number.isFinite(x.value)).map(x=>x.value));
      const prices=rows.length>1?'<figure class="care-chart"><figcaption>Weekly center price, '+careAge(s)+' care</figcaption>'+rows.map(row=>{
        const observed=Number.isFinite(row.value);
        return '<div class="care-chart-row"><span>'+row.year+'</span><span class="care-track">'+(observed?'<i class="'+(row.grade==='estimated'?'estimated':'')+'" style="width:'+100*row.value/max+'%"></i>':'')+'</span><strong>'+ (observed?money(row.value):'No price')+'</strong></div>';
      }).join('')+'<p class="context">Outlined bars use prices the Labor Department estimated. The source table explains each year.</p></figure>':'';
      return comparison+prices+'<p>Families may pay a different amount if they use part-time care, receive help, or use care at home. The family budget can use a preschool price from the same year when you select September 2022.</p>';
    }
    if(p.id.length!==5)return countyHint(id,p,s);
    return needsReader()?needsBody(p,s):rentFoodBody(p,s);
  }
  function table(id,p,s) {
    if(id===ids.history){
      const t=window.ATLAS_HOUSING_COST_HISTORY.table(p,metric(s),mode(s));
      const selected=new Set(historyInfo(p,s).rows.map(r=>r.period));
      return {...t,rows:t.rows.filter(r=>selected.has(r[2]))};
    }
    if(id===ids.budget){

      if(needsReader()&&!(s.view==='desk'&&s.budgetTable==='rent-food'))return needsTable(p,s);
      const t=window.ATLAS_BASIC_COSTS.table(p,s.budgetProfile||'adult',budgetYear(s));
      const c=sameYearCare(p,s), b=costs(p,s);
      if(c&&b.available){
        const monthly=Math.round(c.value*52/12*100)/100;
        t.rows.push(['Preschool center care, 52 weeks per year',monthly,facts().placePhrase('childcare-prices.weekly',p,{careYear:2022,careAge:'preschool'},'full'),'DOL · 2022 · '+c.note],['Rent, food and full-year center care',Math.round((b.monthly+monthly)*100)/100,facts().placePhrase('basic-costs.with-care',p,s,'full'),'Illustrative 2022 household: child just turned four']);
        t.sources=[...t.sources,{label:'County child care prices and methods',url:dol}];
        t.method+=' The optional care example uses the weekly center price times 52, divided by 12. The food plan covers ages 4–5 and the care survey covers ages 36–54 months.';
      }
      return t;
    }
    if(id===ids.income){
      const n=rank(s),r=mean(p.id,n,incomeYear(s));
      return {scope:[p.name,incomePeriod(incomeYear(s)),'all households',facts().dollarPhrase('local-fifth-means.mean',s)].join(' · '),columns:['Place ID','Place','Survey period','Local income group','Mean household income ('+incomeYear(s)+' $)','90% margin ($)','Precision'],rows:[[p.id,p.name,incomePeriod(incomeYear(s)),ranks[n-1],r.value,r.moe,r.usable?'Published estimate':r.value===null?'Unavailable':'Wide or missing margin']],method:'Households in each place are ranked by before-tax household income, then divided into five groups of roughly equal size. The mean is the average within that group. Figures use '+incomeYear(s)+' dollars. The two survey windows share years, so we show each separately.',source:'Census · B19081',sourceUrl:census.replace('2024',incomeYear(s))};
    }
    const age=careAge(s),years=careRange(s);
    return {scope:(facts().placePhrase('childcare-prices.weekly',p,s,'full')||p.name)+' · '+years[0]+'–'+years.at(-1)+' · dollars of each study year',columns:['County ID','County','Study year','Center care age','Median weekly price ($)','Source note'],rows:p.id.length===5?careRows(p,s).map(r=>[p.id,p.name,r.year,age,r.value,r.note]):[],method:'Median weekly price for center-based care in the selected age group. The source identifies estimated and converted prices. County boundaries follow the study year.',source:'U.S. Department of Labor · National Database of Childcare Prices',sourceUrl:dol};
  }

  function needsTable(p,s){
    const M=facts(), reader=needsReader(), b=p.id.length===5?needs(p,s):null;
    const kind=id=>M.recordFor(id)?.kind||'', where=id=>M.placePhrase(id,p,s,'full')||'';
    const rows=b?partsOf(b).map(part=>[part.label,part.monthly,'month',where('basic-costs.part-'+part.id),kind('basic-costs.part-'+part.id),part.source.name+' · '+part.sourceYear]):[];
    if(b?.available)rows.push(
      ['Total each month',b.monthly,'month',where('basic-costs.needs-monthly'),kind('basic-costs.needs-monthly'),'Sum of the rows above'],
      ['Income needed each year before taxes',b.annual,'year',where('basic-costs.needs-annual'),kind('basic-costs.needs-annual'),'Twelve times the monthly total'],
      ['Hourly wage for each full-time worker',b.hourlyWage,'hour',where('basic-costs.needs-hourly'),kind('basic-costs.needs-hourly'),b.hoursPerEarner.toLocaleString('en-US')+' hours a year for '+(b.earners>1?'each of '+(['','one','two','three','four'][b.earners]||b.earners)+' earners':'one earner')]);
    const plan=reader.foodPlans.find(x=>x.id===foodPlan(s))?.label;
    const scope=[b?.available?M.placePhrase('basic-costs.needs-monthly',p,s,'scope'):p.name,profileLabel(s),plan,careOn(s)?'with '+careWords(s):'',M.periodPhrase('basic-costs.needs-monthly',s)].filter(Boolean).join(' · ');
    const sources=[...M.sourcesFor(reader.parts.map(d=>'basic-costs.part-'+d.id)),...(familyIncome()?.sourceLinks||[]).filter(l=>/\.dat$/.test(l.url))];
    const method=[b?b.note:'Choose a county to see its basic needs budget.','Each part keeps its own area, kind and source.',
      'Taxes are the federal and state income tax and payroll tax on the pre-tax wages that leave exactly this budget.',b&&!b.available?b.reason:''].filter(Boolean).join(' ');
    return {title:'What does it cost to cover the basics?',columns:['Cost','Amount ($)','Per','Where the figure applies','Kind of figure','Source and year'],rows,scope,method,

      source:'Economic Atlas basic needs model',sourceUrl:'#basic-needs-method',sources};
  }


  function needsCards(p,s){
    const M=facts(), id=ids.budget, b=p.id.length===5?needs(p,s):null;

    const face=(measure,sel=s,dollars=false)=>({scope:[M.placePhrase(measure,p,sel,'map'),M.peoplePhrase(measure,sel,'short')].filter(Boolean).join(' · '),
      scopeLine:[M.placePhrase(measure,p,sel,'card'),M.peoplePhrase(measure,sel,'short')].filter(Boolean).join(' · '),
      period:[capitalize(M.recordFor(measure).kind),M.periodPhrase(measure,sel,'card'),dollars?M.dollarPhrase(measure,sel):''].filter(Boolean).join(' · ')});
    const monthly='basic-costs.needs-monthly';
    if(!b){
      const period=[capitalize(M.recordFor(monthly).kind),M.periodPhrase(monthly,s,'card')].join(' · ');
      return [reading('Monthly basic costs','Pick a county','Counties only · '+M.peoplePhrase(monthly,s,'short'),period,id,{measure:monthly})];
    }

    const gap=b.available?null:(b.missing||[]).map(m=>m.reason).filter(Boolean).join(' ')||b.reason||null;
    const first=face(monthly), cards=[reading('Monthly basic costs',b.available?money(b.monthly):'Unavailable',first.scope,first.period,id,{measure:monthly,scopeLine:first.scopeLine,...(gap?{missing:gap}:{})})];
    if(familyIncome()){
      const sel={...s,incomeRow:0}, own=likeValue(p.id,likeRows(s)[0][0]), card=face('basic-costs.like-income',sel,true);
      cards.push(reading('Median income',own.value===null?'Unavailable':money(own.value),card.scope,card.period,id,{measure:'basic-costs.like-income',scopeLine:card.scopeLine}));
    }
    const rent=b.parts.find(part=>part.id==='rent'), share=face('basic-costs.needs-rent-share');
    cards.push(reading('Rent share of budget',b.available&&rent?Math.round(100*rent.monthly/b.monthly)+'%':'Unavailable',share.scope,share.period,id,{measure:'basic-costs.needs-rent-share',scopeLine:share.scopeLine,...(gap?{missing:gap}:{})}));
    return cards;
  }
  const capitalize=t=>t?t[0].toUpperCase()+t.slice(1):t;
  function readings(id,p,s){
    const local=p.name;
    if(id===ids.history){
      const {m,a,b}=historyInfo(p,s);

      return (a.year===b.year?[b]:[a,b]).map(r=>reading(measures[m],r.usable?print(m,r.value):'Unavailable',local+' · '+scope[m],r.period,id,{measure:id+'.'+m,selection:{housingTo:r.year}}));
    }
    if(id===ids.income){const n=rank(s),v=mean(p.id,n,incomeYear(s));return [reading(ranks[n-1],v.usable?money(v.value):'Unavailable',local+' · household mean',facts().periodPhrase('local-fifth-means.mean',s)+' · '+facts().dollarPhrase('local-fifth-means.mean',s),id,{measure:'local-fifth-means.mean'})];}
    if(id===ids.care){





      if(p.id.length!==5)return [reading('Weekly center care','Pick a county','County center prices',String(careYear(s)),id,{measure:'childcare-prices.weekly',selection:{careYear:careYear(s)}})];
      const year=careYear(s), rows=careRows(p,s), first=rows[0], last=rows.at(-1), full=facts().placePhrase('childcare-prices.weekly',p,s,'full'), where=facts().placePhrase('childcare-prices.weekly',p,s,'card');
      const ages=['infant','preschool'].map(age=>({age,...window.ATLAS_CHILDCARE.read(p.id,year,age)}));

      const yearly=ages.map(r=>reading('A year of '+r.age+' care',Number.isFinite(r.value)?money(52*Math.round(r.value)):'Unavailable',full,[year,r.filled].filter(Boolean).join(' · '),id,
        {chartLabel:r.note,measure:'childcare-prices.yearly',selection:{careYear:year,careAge:r.age},scopeLine:where,

          ...(Number.isFinite(r.value)?{}:{missing:'The source publishes no price for this county in '+year+'.'})}));


      const survey=r=>r.grade==='survey';
      const change=rows.length>1&&Number.isFinite(first.value)&&Number.isFinite(last.value)&&first.value>0&&survey(first)&&survey(last)?
        [reading(capitalize(careAge(s))+' price since '+first.year,(last.value>=first.value?'+':'')+(100*(last.value/first.value-1)).toFixed(1)+'%',full,first.year+' to '+last.year,id,
          {measure:'childcare-prices.change',selection:{careYear:year,careFrom:first.year},scopeLine:where})]:[];
      return [...yearly,...change];
    }
    if(needsReader())return needsCards(p,s);
    const b=costs(p,s);
    if(!b.available)return [reading('Rent and groceries',p.id.length===5?'Unavailable':'Pick a county',local,facts().periodPhrase('basic-costs.total',s)+' prices',id,{measure:'basic-costs.total'})];


    const priced=facts().periodPhrase('basic-costs.total',s), fiscal=facts().recordFor('basic-costs.rent').period(s).start.slice(0,4);
    return [reading('Monthly rent',money(b.rent),b.area,'HUD · FY '+fiscal,id,{measure:'basic-costs.rent'}),reading('Monthly groceries',money(b.food),b.foodScope,'USDA · '+priced,id,{measure:'basic-costs.food'}),
      reading('Two monthly bills',money(b.monthly),facts().placePhrase('basic-costs.total',p,s,'scope'),'Rent + food · '+priced+' prices',id,{scopeLine:facts().placePhrase('basic-costs.total',p,s,'card'),measure:'basic-costs.total'})];
  }

  const needsCuts={adult:[36000,40000,45000],parent:[55000,60000,70000],preschool:[55000,60000,70000],family:[75000,85000,95000]};
  function maps(spec,s) {
    const m=metric(s),{to}=periods(s), n=rank(s);

    function cached(fn){const values=new Map();return id=>{if(!values.has(id))values.set(id,fn(id));return values.get(id);};}

    return [
      spec(ids.history,measures[m],ids.history+'.'+m,ids.history,ids.history,m==='rent'?[800,1200,1800]:m==='ownership'?[50,65,80]:[35000,50000,75000],cached(id=>{const r=window.ATLAS_HOUSING_COST_HISTORY.observations(id,m,mode(s)).find(r=>r.year===to);return r?.usable?r.value:null;}),v=>print(m,v)),

      spec(ids.income,'Average income · '+ranks[n-1].toLowerCase(),'local-fifth-means.mean',ids.income,ids.income,[[12000,18000,25000],[30000,50000,65000],[50000,75000,100000],[80000,120000,160000],[150000,220000,300000]][n-1],id=>{const r=mean(id,n,incomeYear(s));return r.usable?r.value:null;},money),


      ...(needsReader()?[{...spec('basic-needs','Income needed for basic costs','basic-costs.needs-annual',ids.budget,ids.budget,needsCuts[profileId(s)],
        cached(id=>{const v=needs(id,s);return v?.available?v.annual:null;}),money),unavailable:id=>{const v=needs(id,s);return v&&v.missing?.length===1&&v.missing[0].id==='care'?'No child care price for this county':'No full budget for this household';}}]:[]),

      spec(ids.budget,'Monthly rent and food budget','basic-costs.total',ids.budget,ids.budget,[1300,1800,2500],cached(id=>{const v=costs(id,s);return v.available?v.monthly:null;}),money),

      {...spec(ids.care,'Weekly center-based child care','childcare-prices.weekly',ids.care,ids.care,[125,200,300],id=>window.ATLAS_CHILDCARE.read(id,careYear(s),careAge(s)).value,money),
        qualifier:id=>window.ATLAS_CHILDCARE.read(id,careYear(s),careAge(s)).filled}
    ];
  }
  for(const [id,title] of Object.entries(titles)){

    window.ATLAS_STORIES.stories[id]=['Housing',title,({place=pDefault,selection={}}={})=>({answer:answer(id,place,selection),scope:label(id,place,selection),...coverage(id,place,selection),follow:related[id],desk:id,margin:margin(id,place,selection),
      ...(id===ids.history&&metric(selection)==='ownership'?{heading:'How has homeownership changed '+facts().pinPhrase(place,'title')+'?'}:{})})];
  }
  const pDefault={id:'US',name:'United States',kind:'nation'};

  function margin(id,p,s){
    if(id===ids.income){const r=mean(p.id,rank(s),incomeYear(s));return r.usable?{value:r.value,moe:r.moe,unit:'$'}:null;}
    if(id===ids.history){const {m,b}=historyInfo(p,s);return b?.usable&&Number.isFinite(b.moe)?{value:b.value,moe:b.moe,unit:m==='ownership'?'points':'$'}:null;}
    return null;
  }


  function alsoShown(id,p,s){
    if(id===ids.income)return ['ce-budget-fifths.table'];
    if(id!==ids.budget||p.id.length!==5)return [];
    const b=needs(p,s), older=costs(p,s).available;
    return [...(b?partsOf(b).map(part=>'basic-costs.part-'+part.id):[]),...(b&&familyIncome()?['basic-costs.like-income']:[]),
      ...(older?['basic-costs.rent','basic-costs.food',...(budgetYear(s)===2022?['basic-costs.spending-hint']:[]),...(sameYearCare(p,s)?['childcare-prices.weekly']:[])]:[])];
  }

  const layerFor=needsReader()?{[ids.budget]:'basic-needs'}:{};

  window.ATLAS_HOUSEHOLD_READER={ids,titles,deskLabel,records,timeDollars,controls,controlList,body,bodyParts,table,readings,maps,extras,budgetWhere,alsoShown,layerFor,likeTable,likeValue};
})();
