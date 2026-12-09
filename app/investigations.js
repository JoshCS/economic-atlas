(() => {
  'use strict';
  const context = window.ATLAS_CONTEXT;
  const local = window.ATLAS_RENT_RECEIPTS.local;
  const series = window.ATLAS_RENT_RECEIPTS.series;
  const {dollars, count} = window.ATLAS_STORIES;
  const urls = {
    income: 'https://www.census.gov/data/tables/time-series/demo/income-poverty/historical-income-households.html',
    cpi: 'https://www.bls.gov/cpi/data.htm',
    spending: 'https://www.bls.gov/cex/tables.htm',
    bea: 'https://www.bea.gov/data/special-topics/distribution-of-personal-income',
    rent: 'https://data.census.gov/table/ACSDT5Y2024.B25106',
    pay: 'https://data.census.gov/table/ACSDT5Y2024.B20017',
    opportunity: 'https://www.census.gov/programs-surveys/ces/data/public-use-data/opportunity-atlas-data-tables.html',
    houses: 'https://www.fhfa.gov/data/house-price-index'
  };


  const pct = n => n.toFixed(1) + '%', pctKey = n => Number(n.toFixed(1)) + '%';
  const signed = n => (n > 0 ? '+' : '') + pct(n), signedKey = n => (n > 0 ? '+' : '') + pctKey(n);
  const nearest = n => Math.round(n) + '%';
  const finite = Number.isFinite;
  const round = n => Math.round(n * 100) / 100;

  const tenth = n => Math.sign(n) * Math.round(Math.abs(n) * 10) / 10;



  const ends = Object.keys(context.income.endpoint_comparisons).sort((a, b) => a.slice(5).localeCompare(b.slice(5)) || a.localeCompare(b));
  const fifths = ['Lowest fifth','Second fifth','Middle fifth','Fourth fifth','Highest fifth'];
  const labelRange = v => typeof v === 'object' && v !== null ? v.low + '–' + v.high : v;
  const loc = p => local.places[p.id];
  const state = p => context.bea.states[p.id.slice(0,2)];
  const county = p => context.counties[p.id];



  const all = list => Array.isArray(list) && list.length > 0 && list.every(finite);
  const holds = {
    'income-vs-prices.buying-power':k => { const v = context.income.endpoint_comparisons[k]; return !!v && all(v.nominal_income_pct) && finite(v.price_growth_pct?.all_items); },
    'income-vs-prices.price-growth':k => finite(context.income.endpoint_comparisons[k]?.price_growth_pct?.all_items),
    'income-vs-prices.share-of-gain':k => { const v = context.income.endpoint_comparisons[k]; return !!v && all(v.share_of_real_aggregate_income_increase_by_fifth_pct) && all(v.real_mean_income_pct); },
    'group-prices.change':k => k.split('-').every(y => Object.values(context.bea.national_price_indices_2000_100[y] || {}).some(finite))
  };
  const deskMeasure = {'income-vs-prices':'income-vs-prices.buying-power', 'group-prices':'group-prices.change'};
  const endsFor = id => { const test = holds[deskMeasure[id] || id]; return test ? ends.filter(test) : []; };

  const periodFor = (s, id) => endsFor(id).includes(s.comparison) ? s.comparison : '2019-2024';
  const period = s => periodFor(s, 'income-vs-prices');
  const bands = () => local.bands;
  const bars = (title,values,format='pct') => ({kind:'bars',title,values,format});
  function reliableRent(row) {
    return !!row && finite(row.value) && finite(row.moe) && row.moe <= 10 && row.denominator > 0;
  }



  function rentWithheld(row) {
    if (reliableRent(row)) return '';
    if (row && row.denominator === 0) return 'empty';
    if (!row || !finite(row.value) || !finite(row.moe)) return 'unpublished';
    return 'margin';
  }

  const withheldWords = {margin:'The survey’s margin is too wide to give a reliable figure for ', empty:'Too few renter households were surveyed to give a figure for ',
    unpublished:'The Census Bureau does not publish this figure for '};
  const rentWithheldText = (row, where) => { const k = rentWithheld(row); return k ? withheldWords[k] + where + '.' : ''; };

  function bandRate(row) {
    return row && finite(row.pct) && finite(row.moe) && row.moe <= 10 ? window.ATLAS_RENT_RECEIPTS.share(row) : null;
  }
  function usablePay(row) {
    return row && finite(row.value) && row.value > 0 && finite(row.moe) && row.moe <= .30 * row.value;
  }
  function payPair(p,i) {
    const entry=loc(p);
    const a=entry?.pay?.[0]?.[i], b=entry?.pay?.[1]?.[i];
    if (!usablePay(a) || !usablePay(b)) return null;
    const change=b.value-a.value;
    return {a,b,change,pct:100*change/a.value,clear:Math.abs(change)>Math.hypot(a.moe,b.moe)};
  }
  const sources = (...pairs) => pairs.map(([label,url])=>({label,url}));
  function table(id,title,scope,source,url,method,columns,rows,extra={}) {
    return {id,title,scope,source,sourceUrl:url,method,columns,rows,...extra};
  }

  const shortSpan=text=>{const [a,b]=String(text).split('–');return a+'–'+String(b).slice(-2);};
  const [earlier,later]=local.periods.map(shortSpan), dates=earlier+' and '+later, payDollars=local.earningsDollarYear;
  const payMethod='ACS five-year estimates for residents aged 16 or older with earnings, including part-time and self-employed workers. Dollar figures for both periods use '+payDollars+' purchasing power. Each period measures a different group of earners. Hours, employment and the mix of workers can all change. Margins use the 90% confidence level. A missing prior estimate can reflect a boundary change.';
  const rentMethod='ACS '+later+'. Rent and utilities as a share of household income among renters with a calculable share. Each rate is within the named annual income band. Counts are survey estimates. Margins are approximate 90% margins in percentage points.';

  const inPlace=p=>window.ATLAS_MEASURES.pinPhrase(p,'in'), titlePlace=p=>window.ATLAS_MEASURES.pinPhrase(p,'title');
  const homeYears=()=>window.ATLAS_ANNUAL_HOME_PRICES.years;

  const ceYears=()=>[...new Set(context.income.consumer_expenditure.filter(r=>r.classification==='income_fifth').map(r=>r.year))].sort((a,b)=>a-b);
  const ceYear=s=>{const y=ceYears(), c=Number(window.ATLAS_MEASURES?.chosen?.(s||{}).shown);return y.includes(c)?c:y.at(-1);};


  const ceMethod='The 2025 survey includes a sample redesign and a collection interruption.';
  const ceRedesign=Number((/The (\d{4}) survey includes a sample redesign/.exec(ceMethod)||[])[1]);

  const homeSpan=s=>{const y=window.ATLAS_ANNUAL_HOME_PRICES?.years||[], c=window.ATLAS_MEASURES?.chosen?.(s||{})||{}, a=Number(c.from), b=Number(c.to);return y.includes(a)&&y.includes(b)&&a<b?[a,b]:[y[0],y.at(-1)];};

  const homeChange=(id,s)=>{
    const [a,b]=homeSpan(s), y=window.ATLAS_ANNUAL_HOME_PRICES?.years||[];
    if(a===y[0]&&b===y.at(-1))return window.ATLAS_PLACE_TOPIC_READINGS?.priceRecord(id)?.change??(id.length===5?context.counties[id]?.hpi_change_pct_2019_2025:undefined);
    const v=window.ATLAS_ANNUAL_HOME_PRICES?.places[id], x=v?.[y.indexOf(a)], z=v?.[y.indexOf(b)];
    return finite(x)&&finite(z)&&x>0?Number((100*(z/x-1)).toFixed(3)):null;
  };
  const incomeMethod='Census H-3 before-tax household money income and BLS national annual-average prices. Income includes pay, pensions and other sources. Each fifth contains different households over time. Changes use nominal income and nominal prices over the same calendar years. Full-year price comparisons end in 2024 because a 2025 month is missing.';
  const incomeYears=new Map(context.income.income_prices.map(row=>[row.year,row]));
  function buyingPower(first,last,group,price){
    const incomeRatio=last.mean_nominal_usd[group]/first.mean_nominal_usd[group];
    const priceRatio=last.price_index_12_month_mean[price]/first.price_index_12_month_mean[price];
    return 100*(incomeRatio/priceRatio-1);
  }
  const beaMethod='BEA prototype. Households are ranked using income adjusted for household size. Shares refer to total personal income, which includes more sources than Census money income. Reported ranges are retained. The 2024 national estimates are provisional.';
  const regionByState={};
  for(const [region,states] of Object.entries({1:'09 23 25 33 44 50 34 36 42',2:'17 18 26 39 55 19 20 27 29 31 38 46',3:'10 11 12 13 24 37 45 51 54 01 21 28 47 05 22 40 48',4:'04 08 16 30 32 35 49 56 02 06 15 41 53'})){
    for(const code of states.split(' '))regionByState[code]=region;
  }
  const regionFor=id=>id==='US'?'*':regionByState[id.slice(0,2)]||null;



  const R=(key,label,kind,levels,period,population,unit,dollarYear,source,extra={})=>({key,label,kind,geo:{levels},period,population,unit,dollarYear,source,...extra});

  const who=(key,label,short=null)=>({key,label,short});
  const src=(name,url,table=null,short=null)=>({name,table,url:url||null,short});
  const span=(type,start,end,label,short)=>({type,start,end,label,...(short?{short}:{})});
  const places3=['nation','state','county'], usOnly=['nation'];
  function pooledSpan(text) {
    const [a,b]=String(text).split('–').map(Number), end=b<100?Math.floor(a/100)*100+b:b;
    return span('pooled-5-year',a,end,a+'–'+String(end).slice(2));
  }
  const oneYear=y=>y?span('single-year',y,y,String(y)):null;
  const latestPooled=()=>pooledSpan(local.periods[1]);

  const eitherPooled=s=>pooledSpan(local.periods[s.surveyPeriod===0||s.surveyPeriod===local.periods[0]?0:1]);
  const bothPooled=()=>{const a=pooledSpan(local.periods[0]),b=pooledSpan(local.periods[1]);return span('pooled-5-year',a.start,b.end,a.label+' and '+b.label);};

  const eitherOf=get=>s=>{const list=get();return list?pooledSpan(list[s.surveyPeriod===0||s.surveyPeriod===list[0]?0:s.surveyPeriod===1||s.surveyPeriod===list[1]?1:shownWave(s,list)]):null;};
  const bothOf=get=>()=>{const list=get();if(!list)return null;const a=pooledSpan(list[0]),b=pooledSpan(list[1]);return span('pooled-5-year',a.start,b.end,a.label+' and '+b.label);};
  const livingPeriods=()=>window.ATLAS_LIVING_ARRANGEMENTS?.periods, ownerPeriods=()=>window.ATLAS_OWNERSHIP_AGE?.periods;


  const shownWave=(s,list)=>{const i=(list||[]).indexOf(window.ATLAS_MEASURES?.chosen?.(s||{}).shown);return i>=0?i:(list||[]).length-1;};

  const wavePeriods=(get,extra)=>s=>{const list=get();return list?.length>1?{mode:'one',grain:'survey',keys:['periodShown'],options:list.map(k=>[k,k]),value:list[shownWave(s,list)],
    span:k=>pooledSpan(k),short:k=>pooledSpan(k).label,format:'pct',...extra(s)}:null;};
  const endpoints=s=>{const [a,b]=period(s).split('-').map(Number);return span('yearly-series',a,b,a+' and '+b);};
  const gainEndpoints=s=>{const [a,b]=periodFor(s,'income-vs-prices.share-of-gain').split('-').map(Number);return span('yearly-series',a,b,a+' and '+b);};

  const pairPeriods=measure=>s=>({mode:'pair',grain:'year',keys:['comparison'],options:endsFor(measure).map(k=>[k,k.replace('-','–')]),value:periodFor(s,measure)});
  const priceEndpoints=s=>{const [a,b]=periodFor(s,'group-prices').split('-').map(Number);return span('yearly-series',a,b,a+' and '+b);};
  const acs='U.S. Census Bureau, American Community Survey';



  const saipeYear=s=>{const years=window.ATLAS_PLACE_INCOME?.years||[], c=Number(window.ATLAS_MEASURES?.chosen?.(s||{}).shown);return years.includes(+s?.incomeYear)?+s.incomeYear:years.includes(c)?c:years.at(-1);};
  const saipe=s=>oneYear(saipeYear(s));
  const saipeSource=()=>({...src('U.S. Census Bureau, Small Area Income and Poverty Estimates',window.ATLAS_PLACE_INCOME?.sourceUrl,null,'Census SAIPE'),reader:'Census Bureau income estimates',plain:'Census Bureau, Small Area Income and Poverty Estimates'});
  const households=who('households','All households in the place');
  const earners=who('resident-earners','Residents aged 16 or older with earnings, including part-time and self-employed workers',s=>local.groups[Number(s.payGroup)||0]);
  const payGroups=[{key:'payGroup',values:local.groups,whole:'0',default:'0'}];
  const eligibleRenters=who('renters-calculable-share','Renter households paying cash rent with a calculable rent-to-income share','All eligible renter households');

  const bandCard=s=>s.band==='under50'?'Renter households · Under $50,000':s.band!==''&&s.band!==undefined&&local.bands[Number(s.band)]?'Renter households · '+local.bands[Number(s.band)]:null;
  const bandRenters={...eligibleRenters,card:s=>bandCard(s)||(typeof bandRenters.short==='function'?bandRenters.short(s):eligibleRenters.short),short:s=>s.band==='groups'?'Renter households by income group':s.band==='under50'?'Renter income · under $50,000':s.band!==''&&s.band!==undefined&&local.bands[Number(s.band)]?'Renter income · '+local.bands[Number(s.band)]:eligibleRenters.short};
  const rentBands=[{key:'band',values:['',...local.bands.map((_,i)=>String(i)),'under50'],whole:''}];
  const youngAdults=who('adults-18-34-in-households','People aged 18–34 living in households');
  const occupiedHomes=who('occupied-homes-by-householder-age','Occupied homes, by age of the person listed as householder',s=>'Householder age · '+window.ATLAS_OWNERSHIP_AGE.ages[window.ATLAS_HOUSING.ageKey(s)]);
  const ownerAges=[{key:'ownershipAge',values:'age groups in ATLAS_OWNERSHIP_AGE.ages',whole:'0',default:'2'}];
  const opportunity={geo:{levels:['nation','county'],widen:false}};

  const cohortYears={born:'1978–83',measured:'2014–15'};
  const cohort7883={...span('cohort',1978,2015,'Children born '+cohortYears.born+', adult incomes measured in '+cohortYears.measured,'Born '+cohortYears.born+' · outcomes in '+cohortYears.measured),...cohortYears};
  const fifthsSpan=()=>window.ATLAS_PLACE_FIFTHS?.period?pooledSpan(window.ATLAS_PLACE_FIFTHS.period):null;
  const usFifths=who('us-households-by-income-fifth','U.S. households by income fifth. Each year ranks its own households');
  const censusIncome=src('U.S. Census Bureau, historical household income tables H-2 and H-3',urls.income);
  const measures = [
    ['place-income','Household income and poverty by place','Place comparisons',[
      R('median','Median household income','model',places3,saipe,{...who('households','All households in the place','Household income before taxes'),reader:'All households'},'$ per year','nominal',saipeSource,

        {periods:s=>{const d=window.ATLAS_PLACE_INCOME, y=d?.years||[], at=saipe(s)?.end;return y.length?{mode:'one',grain:'year',keys:['periodShown'],options:y.map(x=>[x,String(x)]),value:at,format:'money',

          name:'Middle household income',per:'households',why:()=>'unpublished',at:(p,k)=>{const r=d.places[p.id]?.[y.indexOf(+k)];return r&&finite(r[0])?{value:r[0],moe:finite(r[1])&&finite(r[2])?(r[2]-r[1])/2:null}:null;}}:null;}}),
      R('poverty-all','People of all ages below the poverty line','model',places3,saipe,who('poverty-universe','People for whom poverty status is determined'),'%',null,saipeSource),
      R('poverty-children','Children below the poverty line','model',places3,saipe,who('poverty-universe-children','Children aged 0–17 for whom poverty status is determined'),'%',null,saipeSource)]],
    ['local-pay','Earnings by sex over time','Place comparisons',[
      R('median','Median annual earnings of residents','survey estimate',places3,eitherPooled,earners,'$ per year',local.earningsDollarYear,{...src(acs,urls.pay,'B20017','ACS'),reader:'Census Bureau survey'},{breakdowns:payGroups,reliable:usablePay,reliability:'Usable when the value is above zero and the 90% margin is 30% of the value or less.'}),
      R('change','Change in median earnings after inflation','calculation',places3,bothPooled,earners,'%',local.earningsDollarYear,{...src(acs,urls.pay,'B20017','ACS'),reader:'Census Bureau survey'},{breakdowns:payGroups,inputs:['local-pay.median'],reliability:'Clear when the change is larger than the combined 90% margin.'})]],
    ['local-rent-bands','Rent as a share of income, by income group','Place comparisons',[
      R('share30','Share spending at least 30% of income on rent and utilities, within an income group','survey estimate',places3,s=>pooledSpan(local.periods[shownWave(s,local.periods)]),bandRenters,'%',null,src(acs,urls.rent,'B25106','ACS'),{breakdowns:rentBands,reliable:bandRate,reliability:'Shown when the 90% margin is 10 points or less.',


        periods:wavePeriods(()=>local.periods,s=>({name:'Renter households paying 30% or more in the chosen income group',per:'renter households',
          noCompare:()=>'Each survey sets its income groups in its own year’s dollars, so a group is not the same in both surveys. They cannot be compared.',
          at:(p,k)=>{const r=window.ATLAS_RENT_RECEIPTS.get(p,String(s.band??''),Number(String(k).slice(-4)));return r?.displayable?{value:window.ATLAS_RENT_RECEIPTS.share(r.estimate),moe:r.estimate.moe}:null;}}))}),
      R('households','Households spending at least 30%, within an income group','survey estimate',places3,latestPooled,bandRenters,'households',null,src(acs,urls.rent,'B25106'),{breakdowns:rentBands,reliability:'Shown only when the share is shown.'}),
      R('eligible','Renter households in the income group with a measured share','survey estimate',places3,latestPooled,bandRenters,'households',null,src(acs,urls.rent,'B25106'),{breakdowns:rentBands,reliability:'Shown only when the share is shown.'})]],
    ['living-with-parents','Young adults living in a home headed by a parent','Place comparisons',[
      R('share','Young adults living in a home headed by a parent','survey estimate',places3,eitherOf(livingPeriods),youngAdults,'%',null,()=>src(acs,window.ATLAS_LIVING_ARRANGEMENTS?.sourceUrl,'B09021','ACS'),{reliability:'A share is shown when its 90% margin is 10 in every 100 or less.',
        periods:wavePeriods(livingPeriods,()=>({name:'People aged 18 to 34 in a home headed by a parent',per:'people aged 18 to 34',

          why:(p,k)=>{const x=window.ATLAS_LIVING_ARRANGEMENTS?.places?.[p.id]?.periods?.[livingPeriods().indexOf(k)];return x&&finite(x.pct)&&finite(x.moe)?'margin':'unpublished';},
          at:(p,k)=>{const x=window.ATLAS_LIVING_ARRANGEMENTS?.places?.[p.id]?.periods?.[livingPeriods().indexOf(k)];return window.ATLAS_HOUSING.usableLiving(x)?{value:window.ATLAS_HOUSING.livingShare(x),moe:x.moe}:null;},

          diffMoe:p=>window.ATLAS_LIVING_ARRANGEMENTS?.places?.[p.id]?.change?.moe}))}),
      R('change','Change in the share living in a home headed by a parent','calculation',places3,bothOf(livingPeriods),youngAdults,'in every 100',null,()=>src(acs,window.ATLAS_LIVING_ARRANGEMENTS?.sourceUrl,'B09021','ACS'),{inputs:['living-with-parents.share']})]],
    ['ownership-age','Homeownership by age','Place comparisons',[
      R('rate','Homeownership rate by age of householder','survey estimate',places3,eitherOf(ownerPeriods),occupiedHomes,'%',null,()=>src(acs,window.ATLAS_OWNERSHIP_AGE?.sourceUrl,'B25007','ACS'),{breakdowns:ownerAges,reliability:'A share is shown when its 90% margin is 10 in every 100 or less.',
        periods:wavePeriods(ownerPeriods,s=>({why:(p,k)=>window.ATLAS_HOUSING.ownershipAt(p.id,s).rates[ownerPeriods().indexOf(k)]?'margin':'unpublished',name:'Owned their home, '+(window.ATLAS_HOUSING.ageKey(s)===0?'households of all ages':'households headed by someone aged '+window.ATLAS_OWNERSHIP_AGE.ages[window.ATLAS_HOUSING.ageKey(s)]),per:'households',
          at:(p,k)=>{const r=window.ATLAS_HOUSING.ownershipAt(p.id,s).rates[ownerPeriods().indexOf(k)];return r?.reliable?{value:r.value,moe:r.moe}:null;}}))}),
      R('change','Change in the homeownership rate','calculation',places3,bothOf(ownerPeriods),occupiedHomes,'in every 100',null,()=>src(acs,window.ATLAS_OWNERSHIP_AGE?.sourceUrl,'B25007','ACS'),{breakdowns:ownerAges,inputs:['ownership-age.rate']})]],
    ['home-values','How single-family home values changed','Place comparisons',[
      R('change','Change in single-family home values','model',places3,s=>{const y=window.ATLAS_ANNUAL_HOME_PRICES?.years;if(!y)return null;const [a,b]=homeSpan(s);return span('yearly-series',a,b,a+' to '+b);},who('gse-mortgage-homes','Single-family homes with mortgages bought or guaranteed by Fannie Mae or Freddie Mac','Single-family homes'),'% change in index','nominal',{...src('FHFA annual house price indexes',urls.houses,null,'FHFA'),reader:'Federal Housing Finance Agency',plain:'Federal Housing Finance Agency, house price index'},{reliability:'Shown when the first and last yearly index are numbers.',
        periods:s=>{const y=window.ATLAS_ANNUAL_HOME_PRICES?.years;return y?{mode:'range',grain:'year',keys:['periodFrom','periodTo'],options:y.map(x=>[x,String(x)]),value:homeSpan(s)}:null;}}),

      R('year-change','Change in single-family home values in the latest year','model',places3,()=>{const y=window.ATLAS_ANNUAL_HOME_PRICES?.years;return y?span('yearly-series',y.at(-2),y.at(-1),y.at(-2)+' to '+y.at(-1)):null;},who('gse-mortgage-homes','Single-family homes with mortgages bought or guaranteed by Fannie Mae or Freddie Mac','Single-family homes'),'% change in index','nominal',src('FHFA annual house price indexes',urls.houses,null,'FHFA'),{reliability:'Shown when the last two yearly indexes are numbers.'})]],
    ['childhood-opportunity','Adult outcomes by childhood county','Place comparisons',[
      R('top-fifth','Children who reached the top income fifth as adults','model',null,cohort7883,who('children-1978-83-parents-p25','Children born '+cohortYears.born+' whose parents were at the 25th income percentile, by childhood county','Parents at the 25th income percentile'),'%',null,src('Census Bureau and Opportunity Insights, Opportunity Atlas',urls.opportunity),{...opportunity,reliability:'A county is shown when its code matches and 1.645 times the standard error is 10 points or less.'}),
      R('adult-rank','Mean adult income rank','model',null,cohort7883,who(s=>[25,75].includes(+s.parentPercentile)?'children-1978-83-parents-p'+s.parentPercentile:'children-1978-83-by-parent-percentile',s=>'Children born '+cohortYears.born+', parents at the '+([25,75].includes(+s.parentPercentile)?s.parentPercentile+'th':'25th or the 75th')+' income percentile',s=>[25,75].includes(+s.parentPercentile)?'Parents at the '+s.parentPercentile+'th income percentile':'Parents at the 25th or the 75th income percentile'),'rank 0–100',null,src('Census Bureau and Opportunity Insights, Opportunity Atlas',urls.opportunity),{...opportunity,breakdowns:[{key:'parentPercentile',values:[25,75],inKey:true}]})]],
    ['place-income-fifths','Household income shares and local cutoffs by fifth','Place comparisons',[
      R('share','Share of household income received by each fifth','survey estimate',places3,fifthsSpan,who('households-ranked-in-place','All households in the place, ranked within the place by before-tax money income','Households ranked within each place'),'%',null,()=>({...src(acs,window.ATLAS_PLACE_FIFTHS?.sourceUrl,'B19082','ACS'),reader:'Census Bureau survey'}),{breakdowns:[{key:'fifth',values:fifths}],reliability:'The headline is shown when its 90% margin is 10 in every 100 or less.'}),
      R('cutoff','Upper income cutoff of each fifth','survey estimate',places3,fifthsSpan,households,'$ per year',()=>fifthsSpan()?.end??null,()=>({...src(acs,window.ATLAS_PLACE_FIFTHS?.cutoffUrl,'B19080','ACS'),reader:'Census Bureau survey'}),{reliability:'Used when the 90% margin is 30% of the cutoff or less.'})]],
    ['state-income','How income is divided within a state','Place comparisons',[
      R('tenth-share','Share of personal income received by the top and bottom tenth','model',['nation','state'],()=>oneYear(context.bea.state_years.at(-1)),who('households-ranked-in-state-size-adjusted','Households ranked within the state by income adjusted for household size','Households ranked within each state'),'%',null,src('BEA, distribution of personal income',urls.bea,null,'BEA prototype'),{breakdowns:[{key:'tenth',values:['bottom','top']}]})]],
    ['income-vs-prices','Household income growth and prices','National comparisons',[
      R('buying-power','Change in what mean household income could buy','calculation',usOnly,endpoints,usFifths,'%','real',censusIncome,{periods:pairPeriods('income-vs-prices.buying-power')}),
      R('share-of-gain','Share of the increase in real aggregate household income going to each fifth','calculation',usOnly,gainEndpoints,usFifths,'%','real',censusIncome),
      R('price-growth','Change in annual average prices','calculation',usOnly,endpoints,who('us-urban-consumers','U.S. urban consumers'),'%',null,src('Bureau of Labor Statistics, CPI-U annual averages',urls.cpi))]],
    ['income-history','Income and income shares since 1967','National comparisons',[
      R('series','Mean income and income share by fifth, by year','published statistic',usOnly,()=>{const y=context.income.income_prices.map(r=>r.year),a=Math.min(...y),b=Math.max(...y);return span('yearly-series',a,b,a+' to '+b);},who('us-households-by-income-fifth-and-top-5','U.S. households by income fifth, plus the top 5%'),'$ per year and %',['nominal',2025],censusIncome)]],
    ['spending-patterns','Where household spending goes','National comparisons',[
      R('share','Share of spending going to housing and groceries','calculation',usOnly,s=>{const y=context.income.consumer_expenditure.map(r=>r.year);return oneYear(y.includes(+s?.tableYear)?+s.tableYear:ceYear(s));},who('us-consumer-units-by-income-fifth','U.S. consumer units by before-tax income fifth'),'%',null,{...src('BLS Consumer Expenditure Surveys',urls.spending),reader:'Bureau of Labor Statistics',plain:'Bureau of Labor Statistics, Consumer Expenditure Surveys'},
        {periods:s=>{const y=ceYears();return {mode:'one',grain:'year',keys:['periodShown'],options:y.map(x=>[x,String(x)]),value:ceYear(s),format:'pct',
          name:'Housing and groceries, share of what the lowest-income fifth spent',per:'dollars spent',

          noCompare:(a,b)=>[+a,+b].includes(ceRedesign)?'The '+ceRedesign+' survey design changed, so it is not compared.':'',
          at:(p,k)=>{const r=context.income.consumer_expenditure.find(x=>x.year===+k&&x.classification==='income_fifth'&&x.group==='bottom fifth');return r&&r.total_spending>0?{value:100*(r.housing+r.food_at_home)/r.total_spending}:null;}};}})]],
    ['bea-distribution','Personal income shares and prices by income group','National comparisons',[
      R('share','Share of U.S. personal income by income rank','model',usOnly,()=>oneYear(context.bea.state_years.at(-1)),who('us-households-size-adjusted','U.S. households ranked by income adjusted for household size'),'%',null,src('BEA, distribution of personal income',urls.bea))]],
    ['group-prices','Price changes for what each income group buys','National comparisons',[
      R('change','Price change for what each income group buys','model',usOnly,priceEndpoints,who('us-households-by-income-fifth-size-adjusted','U.S. households by income fifth, ranked by size-adjusted income'),'%',null,src('BEA income-specific PCE price indexes',urls.bea),{reliability:'Offered only for year pairs from 2000 on, when the price indexes begin.',periods:pairPeriods('group-prices.change')})]]
  ];
  function getTable(id,p,s) {
    const meta=measures.find(m=>m[0]===id);
    if(!meta) return null;
    const [,title]=meta;
    const t=(...args)=>table(id,title,...args);
    if(id==='place-income'){
      const data=window.ATLAS_PLACE_INCOME, years=data.years;
      const rows=(data.places[p.id]||[]).map((r,i)=>[years[i],p.name,...r]);
      return t(p.name,'U.S. Census Bureau · SAIPE',data.sourceUrl,'Annual Small Area Income and Poverty Estimates. Income is the household median in dollars of that year. Poverty rates use people for whom poverty status can be determined. Child poverty covers ages 0–17. Each estimate has Census’s 90% interval. A direct year-to-year purchasing-power comparison would also need an inflation adjustment.',
        ['Year','Place','Median household income ($)','90% low ($)','90% high ($)','All ages in poverty (%)','90% low (all ages, %)','90% high (all ages, %)','Children in poverty (%)','90% low (children, %)','90% high (children, %)'],rows,



        {sources:sources(...[...new Set(rows.map(r=>r[0]))].map(y=>['Census SAIPE · '+y+' estimates',y===years.at(-1)?data.sourceUrl:data.sourceUrl.replaceAll(String(years.at(-1)),String(y))]))});
    }
    if(id==='local-pay') {
      const data=loc(p);
      const rows=local.groups.map((g,i)=>{
        const a=data?.pay?.[0]?.[i], b=data?.pay?.[1]?.[i], pair=payPair(p,i);
        return [p.name,g,a?.value,a?.moe,b?.value,b?.moe,pair?round(pair.pct):null];
      });
      return t(p.name,'Census · ACS B20017',urls.pay,payMethod,['Place','Workers',earlier+' median ('+payDollars+' $)','90% margin ($)',later+' median ('+payDollars+' $)','90% margin ($), later period','Change after prices (%)'],rows);
    }
    if(id==='local-rent-bands') {
      const labels=s.band==='under50'?['Under $50,000 combined']:bands();
      const rows=labels.map((band,i)=>{
        const r=s.band==='under50'?loc(p)?.under50?.[1]:loc(p)?.rent?.[1]?.[i];
        return [p.name,band,r?.num,r?.den,r?.pct,r?.moe,finite(bandRate(r))?'Shown':'Estimate unavailable or too imprecise for map'];
      });


      if(s.band!=='under50')labels.forEach((band,i)=>{const r=loc(p)?.rent?.[0]?.[i];if(r)rows.push([p.name,band+' ('+earlier+' survey, its own dollars)',r.num,r.den,r.pct,r.moe,finite(bandRate(r))?'Earlier survey':'Estimate unavailable or too imprecise']);});
      return t(p.name,'Census · ACS B25106',urls.rent,rentMethod,['Place',later+' renter income','Households spending at least 30% of income on rent and utilities','Eligible renter households in this income group','Share of this group (%)','90% margin (points)','Display'],rows);
    }
    if(id==='home-values' || id==='childhood-opportunity') {
      const entries=p.kind==='county' ? [county(p)].filter(Boolean) : Object.values(context.counties).filter(c=>p.id==='US'||c.state_fips===p.id);
      const coverage=p.kind==='county'?p.name:p.id==='US'?'U.S. counties · one row per county':'Counties in '+p.name+' · one row per county';
      if(id==='home-values'){

        const latest=key=>{const pts=window.ATLAS_PLACE_TOPIC_READINGS?.priceRecord(key)?.points, a=pts?.at(-2)?.[1], b=pts?.at(-1)?.[1];
          return finite(a)&&finite(b)&&a>0?[a,Number((100*(b/a-1)).toFixed(3))]:[null,null];};
        const aggregateIds=p.id==='US'?['US',...Object.keys(series.places).filter(k=>/^\d{2}$/.test(k))]:[p.id.slice(0,2),'US'];
        const aggregateRows=aggregateIds.flatMap(key=>{
          const r=window.ATLAS_PLACE_TOPIC_READINGS?.priceRecord(key);
          return r?[[key,key==='US'?'United States':series.places[key].name,r.first,r.last,r.change,...latest(key)]]:[];
        });
        const countyRows=entries.map(c=>[c.fips,c.place,c.hpi_2019,c.hpi_2025,c.hpi_change_pct_2019_2025,...latest(c.fips)]);
        return t(p.name+' · FHFA annual indexes','FHFA · annual house price indexes','https://www.fhfa.gov/data/hpi/datasets',
          homeYears()[0]+'–'+homeYears().at(-1)+' changes in nominal single-family home values. FHFA estimates each place separately from repeat sales and appraisals on mortgages bought or guaranteed by Fannie Mae or Freddie Mac. Compare the percentage changes across places. The raw indexes use place-specific starting levels.',
          ['FIPS','Place',homeYears()[0]+' index',homeYears().at(-1)+' index','Change (%)',homeYears().at(-2)+' index','Change '+homeYears().at(-2)+' to '+homeYears().at(-1)+' (%)'],p.kind==='county'?[...countyRows,...aggregateRows]:[...aggregateRows,...countyRows]);
      }
      const national=window.ATLAS_NATIONAL_MOBILITY;
      const addNational=p.id==='US'&&national;

      const rows=entries.map(c=>[c.fips,c.place,c.reached_top_fifth_parent_p25_pct,finite(c.reached_top_fifth_parent_p25_se_pp)?Number((1.645*c.reached_top_fifth_parent_p25_se_pp).toFixed(2)):null,c.adult_income_rank_parent_p25,c.adult_income_rank_parent_p75,c.opportunity_match==='matched_code'?c.probability_display_status:c.opportunity_match]);
      if(addNational)rows.unshift(['US','United States',national.reached_top_fifth_parent_p25_pct,null,national.adult_income_rank_parent_p25,national.adult_income_rank_parent_p75,'Published nationwide estimates; no margin published']);
      return t(addNational?'United States and childhood counties':coverage,'Census · Opportunity Atlas',urls.opportunity,'Children born in 1978–83. The percentage reaching the top income fifth is for lower-income parents: 1 in 4 parents earned less and 3 in 4 earned more. Adult household income ranks were measured in 2014–15. County estimates include sampling and privacy noise. National estimates use published pooled Table 7 percentile cells. This release provides no matching statewide row.',
        ['County code','Childhood place','Reached top fifth (%)','90% margin (in 100)','Average adult income rank, lower-income parents','Average adult income rank, higher-income parents','Coverage'],rows);
    }
    if(id==='place-income-fifths'){
      const data=window.ATLAS_PLACE_FIFTHS, groups=data.places[p.id];
      const rows=groups?fifths.map((group,i)=>{
        const share=groups[0]?.[2*i], margin=groups[0]?.[2*i+1];
        return [p.name,data.period,group,share??null,margin??null,i<4?groups[1][2*i]:null,i<4?groups[1][2*i+1]:null,
          !finite(share)?'Share unpublished':margin>10?'Share too imprecise for headline':'Shown'];
      }):[];
      return t(p.name+' · '+data.period,'Census · American Community Survey B19082',data.sourceUrl,
        'Each place ranks its own households on annual money income before taxes, including households with zero income. Each fifth contains about one in five households. Its share divides that group’s total income by all household income in the place. The '+data.period+' survey expresses cutoff amounts in '+fifthsSpan().end+' dollars. Margins are Census 90% margins. A share with a margin above 10 in every 100 is available in the table only. A cutoff marked $250,000+ falls in the highest open-ended income interval. The highest fifth has no upper cutoff.',
        ['Place','Survey years','Household income group','Share of all household income (%)','Share 90% margin (in 100)','Upper income cutoff ('+fifthsSpan().end+' $)','Cutoff 90% margin ($)','Headline status'],rows,{sources:sources(['Census · local household income cutoffs B19080',data.cutoffUrl])});
    }
    if(id==='state-income') {
      const states=p.id==='US'?Object.values(context.bea.states):[state(p)].filter(Boolean);
      const rows=states.flatMap(st=>context.bea.state_years.map((year,i)=>{
        const a=st.personal_income;
        return [st.name,year,labelRange(a.bottom10_share_pct[i]),labelRange(a.top10_share_pct[i]),a.median_real_2017_usd[i],a.mean_real_2017_usd[i]];
      }));
      const coverage=p.id==='US'?'50 states and D.C. · separate state estimates':states.length?states[0].name+' · statewide income distribution':'No state estimate for '+p.name;
      const method=beaMethod+' Each state ranks its own households. The shares show how much of that state’s income went to each group.';
      return t(coverage,'BEA · state distributions',urls.bea,method,['State','Year','Bottom tenth share (%)','Top tenth share (%)','Median (2017 $)','Mean (2017 $)'],rows);
    }
    if(id==='income-vs-prices') {

      const key=periodFor(s,'income-vs-prices.share-of-gain'),v=context.income.endpoint_comparisons[key];
      const [first,last]=key.split('-').map(year=>incomeYears.get(Number(year)));
      const rows=fifths.map((g,i)=>[key,g,v.nominal_income_pct[i],v.price_growth_pct.all_items,v.price_growth_pct.groceries,v.price_growth_pct.rent,v.real_mean_income_pct[i],v.share_of_real_aggregate_income_increase_by_fifth_pct[i],
        first.mean_nominal_usd[i],last.mean_nominal_usd[i],
        ...['groceries','all_items','rent'].map(price=>{const b=buyingPower(first,last,i,price);return finite(b)?round(b):null;})]);
      return t('United States','Census · historical household income',urls.income,incomeMethod+' To find the change in buying power, divide the income ratio by the price-index ratio before subtracting one. The figures use annual average prices for urban consumers and group mean household income before taxes. Census adjusted its survey questions in 2013 and its processing in 2017. The changes shown are point estimates.',
        ['Years','Income group','Mean income growth before inflation (%)','All prices (%)','Groceries (%)','Rent prices (%)','Real mean income growth, Census deflator (%)','Share of total real income growth (%)',
         'Starting annual mean income (current $)','Ending annual mean income (current $)','Change in grocery buying power (%)','Change in buying power, all items (%)','Change in buying power, rent (%)'],
        rows,{sources:sources(['BLS · consumer prices',urls.cpi])});
    }
    if(id==='income-history') {
      const rows=context.income.income_prices.flatMap(r=>context.income.income_column_order.map((g,i)=>[r.year,g,r.mean_nominal_usd[i],r.mean_real_2025_usd[i],r.share_aggregate_income_pct[i],r.price_index_12_month_mean.all_items,r.price_index_12_month_mean.groceries,r.price_index_12_month_mean.rent]));
      return t('United States','Census · tables H-2 and H-3',urls.income,incomeMethod+' The top 5% overlap the top fifth. Income values in constant dollars use the Census deflator and 2025 base. Census introduced survey and processing changes in 2013 and 2017.',['Year','Income group','Mean income (current $)','Mean income (2025 $)','Share of total income (%)','All-items CPI','Grocery CPI','Rent CPI'],rows,{sources:sources(['BLS · consumer prices',urls.cpi])});
    }
    if(id==='group-prices'){
      const span=periodFor(s,'group-prices'), [from,to]=span.split('-');
      const indices=context.bea.national_price_indices_2000_100;
      const groups=['0-20%','20-40%','40-60%','60-80%','80-100%'];
      const rows=groups.map((band,i)=>{
        const a=indices[from]?.[band], b=indices[to]?.[band];
        return [span,fifths[i],a,b,finite(a)&&finite(b)?round(100*(b/a-1)):null];
      });
      return t('United States','BEA · income-specific PCE price indexes',urls.bea,'BEA research series from 2000. Each income group has its own mix of personal consumption expenditures. These all-purchases indexes and the grocery CPI cover different purchases. Separate surveys rank their households independently.',['Years','Income fifth','Starting index (2000 = 100)','Ending index','Price change (%)'],rows);
    }
    if(id==='spending-patterns'){
      const rows=context.income.consumer_expenditure.map(r=>[r.year,r.group,r.total_spending,r.food_at_home,r.housing,r.groceries_pct_of_total_spending,r.housing_pct_of_total_spending,r.income_before_tax,r.income_before_tax>0?round(100*r.food_at_home/r.income_before_tax):null,r.total_spending>0?round(100*(r.housing+r.food_at_home)/r.total_spending):null]);
      return t('United States','BLS · Consumer Expenditure Surveys',urls.spending,'Annual U.S. averages for consumer units. Income fifths and housing tenure are separate breakdowns. The spending shares divide each category by mean total spending. The grocery-to-income column divides mean grocery spending by mean before-tax income. The combined housing and grocery share uses mean total spending as its denominator. '+ceMethod+'',['Year','Group','Annual spending ($)','Groceries ($)','Housing ($)','Groceries / spending (%)','Housing / spending (%)','Income before taxes ($)','Groceries / before-tax income (%)','Housing and groceries / spending (%)'],rows);
    }
    const rows=Object.entries(context.bea.national_income_share_pct).flatMap(([year,definition])=>Object.keys(definition.personal_income).map(group=>[year,group,definition.personal_income[group],definition.disposable_personal_income[group],context.bea.national_price_indices_2000_100[year]?.[group]]));
    return t('United States','BEA · distributional accounts',urls.bea,beaMethod+' Price indexes are research estimates for personal consumption, with 2000 equal to 100. Overlapping fifths and tenths are listed separately.',['Year','Income rank','Share of personal income (%)','Share after taxes (%)','Group price index'],rows);
  }

  const questions = {
    'local-earnings':['Pay & income','Did earnings {where} keep up with rising prices?','local-pay'],
    'rent-groups':['Housing','Which renters pay 30% or more, by how much they earn?','local-rent-bands'],
    buying:['Housing','How much have home values changed {where}?','home-values'],
    'local-mobility':['Wealth & opportunity','What happened to children who grew up {where}?','childhood-opportunity'],
    distribution:['Pay & income','How was income divided between the top and bottom?','place-income-fifths'],
    'shared-growth':['Pay & income','Who got the increase in household income?','income-vs-prices'],
    'buying-power':['Prices and food','Did household incomes keep up with grocery prices?','income-vs-prices'],
    'spending-mix':['Prices and food','How much room was there in different households’ budgets?','spending-patterns'],
    'group-inflation':['Prices and food','Did different households face different price increases?','group-prices']
  };
  const routes = {
    groceries:['comparison','pay','groupPrices'], prices:['comparison','pay','groupPrices'],
    'oct-prices':['comparison','pay','groupPrices'], 'food-year':['spending','pay'],
    gas:['pay'], burden:['spending','rent'], 'income-prices':['comparison','pay'],
    'rent-prices':['comparison','rent','rentTrend'],housing:['rent','rentTrend'], 'renters-kids':['rent','pay'],
    income:['pay','state'], fed:['rent','spending'], wealth:['liquidity','houses'],
    'age-history':['houses'], 'wealth-cash':['houses'], middle:['houses'], service:['houses'],
    mobility:['mobility'], 'family-wealth':['mobility'], 'parent-wealth-odds':['mobility'], 'top-wealth':['state'],
    'retirement-income':['rent'], 'child-poverty':['rent'], 'worker-insurance':['pay'],
    'local-earnings':['pay','comparison'], 'rent-groups':['rent','rentTrend'],
    buying:['houses'], 'local-mobility':['mobility'], distribution:['state','gains'],
    'shared-growth':['gains','state'], 'buying-power':['comparison','pay','groupPrices'],
    'spending-mix':['spending'],'group-inflation':['groupPrices','spending']
  };

  const fact=(key,title,scope,body,desk,options={})=>({key,title,scope,body,desk,...options});
  const M=()=>window.ATLAS_MEASURES;
  function compare(s) {
    const [first,last]=period(s).split('-').map(year=>incomeYears.get(Number(year)));
    const price=['prices','income-prices','local-earnings'].includes(s.story)?'all_items':s.story==='rent-prices'?'rent':'groceries';
    const noun={all_items:'goods and services',groceries:'groceries',rent:'months of rent'}[price];

    const national=['local-earnings','buying','rent-groups','housing'].includes(s.story)?'Across the United States, did':'Did';
    const title={all_items:national+' household income keep up with prices?',groceries:national+' income keep up with grocery prices?',rent:national+' household income keep up with rent?'}[price];
    const costLabel={all_items:'Same goods and services',groceries:'Same groceries',rent:'Same rental'}[price];
    const difference=i=>{
      const change=tenth(buyingPower(first,last,i,price));
      return pct(Math.abs(change))+(change<0?' fewer':' more');
    };
    const months=price==='groceries'?'monthly grocery prices':'monthly price readings';
    const body='From '+first.year+' to '+last.year+', average before-tax household income could buy '+difference(0)+' '+noun+' in the bottom 20% by income. In the top 20% it could buy '+difference(4)+'. '+last.year+' is the latest year in the Atlas with both household income and all 12 '+months+'.';
    const bill=100*last.price_index_12_month_mean[price]/first.price_index_12_month_mean[price];


    const chart=s.story==='buying-power'?{kind:'bars',title:'Change in what average income could buy in '+noun,format:'signedpct',
      values:fifths.map((g,i)=>[g,tenth(buyingPower(first,last,i,price))]),note:'Each bar is the change from '+first.year+' to '+last.year+'. A bar left of the zero line means fewer '+noun+'.'}:
      bars('What if a $100 budget in '+first.year+' grew with household income?',[[costLabel+' in '+last.year,bill],
      ...[[0,'bottom 20%'],[2,'middle 20%'],[4,'top 20%']].map(([i,label])=>['Budget · '+label,100*last.mean_nominal_usd[i]/first.mean_nominal_usd[i]])],'money');
    let foot='Households can move between fifths over time.';
    let also;
    if(price==='groceries'){
      const spending=context.income.consumer_expenditure.filter(r=>r.year===last.year && r.classification==='income_fifth');
      const low=spending.find(r=>r.group==='bottom fifth'),high=spending.find(r=>r.group==='top fifth');
      if(low?.income_before_tax>0 && high?.income_before_tax>0){
        foot='In a separate '+last.year+' spending survey, groceries alone took about '+dollars(100*low.food_at_home/low.income_before_tax)+' out of every $100 of before-tax income in the bottom fifth, and '+dollars(100*high.food_at_home/high.income_before_tax)+' in the top fifth. '+foot;
        also=['spending-patterns','See grocery spending by income'];
      }
    }
    return fact('comparison',title,'United States · '+first.year+'–'+last.year+' · full calendar years',body,'income-vs-prices',{measure:'income-vs-prices.buying-power',control:'period',chart,foot,also,method:incomeMethod});
  }
  function gains(s) {
    const key=periodFor(s,'income-vs-prices.share-of-gain'),v=context.income.endpoint_comparisons[key].share_of_real_aggregate_income_increase_by_fifth_pct;
    return fact('gains','Who received the additional income?','United States · '+key.replace('-','–'),
      'For every $100 added to total household income after inflation, about $'+Math.round(v[4])+' went to the highest-income fifth and $'+Math.round(v[0])+' to the lowest.'+(s.story==='shared-growth'?'':' Households can move between fifths over time.'),
      'income-vs-prices',{measure:'income-vs-prices.share-of-gain',control:'period',chart:s.story==='shared-growth'?gainsTable(key):bars('Share of the total increase',fifths.map((g,i)=>[g,v[i]]))});
  }


  function gainsTable(key){
    const v=context.income.endpoint_comparisons[key], [first,last]=key.split('-').map(year=>incomeYears.get(Number(year)));
    const share=n=>'$'+n.toFixed(1), change=n=>(n>0?'+':'')+n.toFixed(1)+'%', millions=n=>(n/1000).toFixed(1)+' million';
    const head='<tr><th scope="col"><span class="sr-only">Income group</span></th><th scope="col">Of each $100 added</th><th scope="col">Change per household</th></tr>';
    const rows=fifths.map((g,i)=>'<tr><th scope="row">'+g+'</th><td>'+share(v.share_of_real_aggregate_income_increase_by_fifth_pct[i])+'</td><td>'+change(v.real_mean_income_pct[i])+'</td></tr>').join('');
    const counts=first&&last&&finite(first.households_thousands)&&finite(last.households_thousands)?
      '<p class="figure-note">Households: '+millions(last.households_thousands)+' in '+last.year+', '+millions(first.households_thousands)+' in '+first.year+'. Each fifth gained about '+millions((last.households_thousands-first.households_thousands)/5)+', so its total can rise while its mean falls. Households can move between fifths over time.</p>':'';
    const html='<table class="paired-rows gains-table"><caption class="figure-title">Who got the increase, after inflation</caption><thead>'+head+'</thead><tbody>'+rows+'</tbody></table>'+counts;
    return {html,note:'Two years compared.'};
  }
  function pay(p,s) {
    const i=Number(s.payGroup)||0, g=local.groups[i], pair=payPair(p,i);
    const name=['earners','men with earnings','women with earnings'][i];
    const scope=p.name+' · '+dates, title='What happened to earnings '+titlePlace(p)+'?';
    if(!pair) return fact('pay',title,scope,
      'There is no reliable comparison for '+name+' '+inPlace(p)+' across these two surveys. You can inspect each estimate or choose another group.','local-pay',{measure:'local-pay.change',control:'pay',wider:p.kind==='county',unavailable:true});
    const change=pair.change;
    const direction=change>=0?'higher':'lower';
    let body='Median annual earnings for '+(['workers','men with earnings','women with earnings'][i])+' '+inPlace(p)+' were '+dollars(pair.a.value)+' in '+earlier+' and '+dollars(pair.b.value)+' in '+later+', both in '+payDollars+' dollars. ';


    const groups=[[0,'All earners'],[2,'Women'],[1,'Men']].map(([k,label])=>[label,payPair(p,k)]).filter(([,x])=>x);
    const chart=s.story==='local-earnings'&&groups.length>1?{...bars('Change in median earnings after inflation',groups.map(([label,x])=>[x.clear?label:label+' · within the margin',Number(x.pct.toFixed(1))]),'pct'),
      note:'Both surveys are in '+payDollars+' dollars. A label marked within the margin is a change the survey cannot tell from zero.'}:null;

    if(!chart||!pair.clear)body+=pair.clear?'That was '+pct(Math.abs(pair.pct))+' '+direction+' after inflation.':'The difference is small enough that the survey cannot tell whether purchasing power rose or fell.';
    const men=payPair(p,1),women=payPair(p,2);
    const breakdown=!chart&&i===0&&men?.clear&&women?.clear?'Median earnings changed by '+signed(men.pct)+' for men and '+signed(women.pct)+' for women. ':'';

    const apart=s.story==='buying'&&M().relation({measure:'local-pay.change',place:p,selection:s},{measure:'home-values.change',place:p,selection:s}).relation==='context only'?
      ' This pay figure covers other years than the home values and is adjusted for inflation. The two percentages cannot be compared directly.':'';
    return fact('pay',title,scope,body.trim(),'local-pay',{measure:'local-pay.change',control:'pay',method:payMethod,chart,
      foot:breakdown+'Hours and jobs can change between surveys. The dollar adjustment uses national prices.'+apart});
  }
  function rent(p,s) {

    const w=shownWave(s,local.periods), latest=w===local.periods.length-1, when=shortSpan(local.periods[w]);
    const rows=loc(p)?.rent?.[w], scope=p.name+' · '+when, options={measure:'local-rent-bands.share30',control:'band',method:rentMethod};
    const i=s.band===''||s.band===undefined ? -1 : Number(s.band);
    const usable=(rows||[]).map((r,i)=>[bands()[i],bandRate(r)]).filter(r=>finite(r[1]));
    const earlierAll=r=>r&&finite(r.num)&&finite(r.den)&&r.den>0&&finite(r.moe)&&r.moe<=10?{value:window.ATLAS_RENT_RECEIPTS.share(r),moe:r.moe}:null;
    const all=latest?series.places[p.id]:earlierAll(loc(p)?.overall?.[w]), overall=(latest?reliableRent(all):!!all)&&finite(all?.value);



    const own=s.story==='rent-groups';
    const bandChart=chosen=>usable.length>=2&&(own||!chosen.length)?{...bars('Renters spending at least 30% of income',usable),...(own?{chosen,
      benchmark:overall?{label:M().peoplePhrase('place.share30',{},'short').toLowerCase(),value:all.value,valueShown:chosen.length>0}:null,
      note:'Each bar is an estimate made from five years of survey responses. The opening question uses three income groups. These five split its under $50,000 group into three.'}:{})}:null;
    if(s.band==='under50'||(i>=0 && i<bands().length)) {
      const combined=s.band==='under50';
      const r=combined?loc(p)?.under50?.[w]:rows?.[i],v=bandRate(r);
      const label=combined?'under $50,000':bands()[i].toLowerCase();
      return fact('rent','How far did rent stretch this group?',scope,finite(v)?
        'Among renter households earning '+label+' '+inPlace(p)+', '+window.ATLAS_MEASURES.aboutShare(v,false)+' spent at least 30% of their income on rent and utilities. That represents about '+count(r.num)+' households.':
        'The survey cannot give a reliable rent share for this income group '+inPlace(p)+'.','local-rent-bands',{...options,unavailable:!finite(v),wider:!finite(v)&&p.kind==='county',margin:finite(v)?{value:v,moe:r.moe,unit:'points'}:null,
          chart:bandChart(combined?bands().slice(0,3):[bands()[i]])});
    }



    const stateId=p.kind==='county'?p.id.slice(0,2):null;
    if(latest&&stateId&&!reliableRent(series.places[p.id])&&reliableRent(series.places[stateId])){
      const st={id:stateId,kind:'state',name:window.ATLAS_MEASURES.pinPhrase({id:stateId},'name')}, f=rent(st,s);
      const why={margin:'The survey’s margin is too wide for ',empty:'Too few renter households were surveyed in ',unpublished:'The Census Bureau does not publish this figure for '}[rentWithheld(series.places[p.id])];
      return {...f,body:why+p.name+', so '+st.name+' is shown instead. '+f.body,comparisonPlace:st,wider:false,margin:null};
    }
    if(!overall || usable.length<2)return fact('rent','Which renters were stretched?',scope,'There is too little reliable information to compare rent across income groups '+inPlace(p)+'.','local-rent-bands',{...options,unavailable:true,wider:p.kind==='county'});
    const group=loc(p)?.under50?.[w], lower=bandRate(group);
    const lead=inPlace(p)[0].toUpperCase()+inPlace(p).slice(1);

    const n100=(v,noun)=>window.ATLAS_MEASURES.edgeShare(Math.round(v),noun)||Math.round(v)+' in 100';
    const body=finite(lower)?lead+', '+n100(all.value,true)+' eligible renter households spent at least 30% of income on rent and utilities. Among renter households earning under $50,000, '+n100(lower)+' paid 30% or more of their income on rent and utilities.':
      lead+', '+n100(all.value,true)+' eligible renter households spent at least 30% of their income on rent and utilities. The survey gives too little precision for the combined under-$50,000 group.';
    return fact('rent','Which renters were stretched?',scope,body,'local-rent-bands',
      {...options,chart:bandChart([]),margin:finite(all.moe)?{value:all.value,moe:all.moe,unit:'points'}:null});
  }
  function rentTrend(p) {
    const pair=loc(p)?.overall;
    if(!pair || pair.length!==2 || !pair.every(r=>finite(bandRate(r)))) return null;
    const [a,b]=pair;
    return fact('rentTrend','Did this change across all renters?',p.name+' · '+dates,


      'Across renters with a measured rent share, '+pct(bandRate(a))+' spent at least 30% of income on housing in '+earlier+' and '+pct(bandRate(b))+' did in '+later+'. '+window.ATLAS_PANEL.changeSentence({value:bandRate(a),moe:a.moe},{value:bandRate(b),moe:b.moe}),
      'rent-history',{measure:'rent-history.change'});
  }
  function spending(s) {
    const rows=context.income.consumer_expenditure, year=ceYear(s);
    const groups=rows.filter(r=>r.year===year && r.classification==='income_fifth');
    if(s.story==='spending-mix'){
      const share=r=>100*(r.housing+r.food_at_home)/r.total_spending;


      const parts=r=>{const raw=[r.housing,r.food_at_home,r.total_spending-r.housing-r.food_at_home].map(v=>100*v/r.total_spending), base=raw.map(Math.floor);
        let left=100-base.reduce((a,b)=>a+b,0);for(const i of raw.map((v,i)=>[v-Math.floor(v),i]).sort((a,b)=>b[0]-a[0]).map(x=>x[1])){if(left<=0)break;base[i]++;left--;}return {raw,shown:base};};
      const rows=[[groups[0],'Lowest fifth'],[groups[2],'Middle fifth'],[groups.at(-1),'Highest fifth']].map(([r,label])=>({label,...parts(r)}));
      const names=['Housing','Groceries','Everything else'];
      const html='<figcaption><span class="figure-title">Out of each $100 spent</span></figcaption>'+rows.map(r=>'<div class="stack-row"><span class="stack-name">'+r.label+'</span><span class="stack-bar" aria-hidden="true">'+
        r.raw.map((v,i)=>'<i class="stack-'+i+'" style="width:'+v.toFixed(3)+'%"></i>').join('')+'</span><span class="stack-words">'+r.shown.map((v,i)=>names[i]+' $'+v).join(' · ')+'</span></div>').join('')+
        '<p class="figure-note">Housing is darkest, groceries are striped and everything else is light. Housing counts costs of both owners and renters.</p>';
      const low=rows[0].shown, high=rows.at(-1).shown;
      return fact('spending','How much went to housing and groceries?','United States · '+year,
        'Of every $100 spent, housing and groceries took about $'+(low[0]+low[1])+' in the lowest-income fifth and $'+(high[0]+high[1])+' in the highest fifth. What was left still had to cover transportation, healthcare and other expenses.',
        'spending-patterns',{measure:'spending-patterns.share',foot:'These shares compare each group’s average spending.',
          chart:{html,note:'Housing counts costs of both owners and renters.',values:rows.flatMap(r=>r.shown.map((v,i)=>[r.label+' '+names[i],v])),format:'dollars0'}});
    }
    const housing=['housing','rent-groups','retirement-income'].includes(s.story);
    const field=housing?'housing_pct_of_total_spending':'groceries_pct_of_total_spending',item=housing?'housing':'groceries';
    return fact('spending','What does that cost mean for a budget?','United States · '+year,
      'Out of every $100 spent, the lowest-income fifth spent about '+dollars(groups[0][field])+' on '+item+'. The highest fifth spent about '+dollars(groups.at(-1)[field])+'. A rise in '+item+' prices leaves less money for other purchases when a bigger share of each dollar already goes there.',
      'spending-patterns',{measure:'spending-patterns.share',foot:'These are shares of total spending for U.S. households grouped by income. The survey measures those spending patterns separately from local earnings.'});
  }
  function groupPrices(p,s) {
    const key=periodFor(s,'group-prices'),t=getTable('group-prices',p,s);
    const a=t.rows[0][4],b=t.rows[4][4],title='Did different families face different price increases?';
    if(!finite(a)||!finite(b))return fact('groupPrices',title,'United States · '+key.replace('-','–'),
      'The income-group price series starts in 2000. A comparison from 2000 or 2019 is available.','group-prices',{measure:'group-prices.change',unavailable:true,control:s.story==='group-inflation'?'period':undefined});
    const ce=context.income.consumer_expenditure, spendingYear=Math.max(...ce.map(r=>r.year));
    const baskets=ce.filter(r=>r.year===spendingYear&&r.classification==='income_fifth');
    const expense=s.story==='prices'?'housing':'groceries';
    const field=expense==='housing'?'housing_pct_of_total_spending':'groceries_pct_of_total_spending';
    return fact('groupPrices',title,'United States · '+key.replace('-','–'),
      'Across the things each group bought, prices rose '+pct(a)+' for the lowest-income fifth and '+pct(b)+' for the highest. '+(Math.abs(a-b)<1?'From '+key.replace('-',' to ')+', the lowest and highest fifths saw about the same rise: '+pct(a)+' and '+pct(b)+'.':'The mix of purchases differed across groups.'),
      'group-prices',{measure:'group-prices.change',control:s.story==='group-inflation'?'period':undefined,
        foot:s.story==='group-inflation' || expense==='groceries'?'These prices cover all purchases, including housing. BEA ranks U.S. households by income after accounting for how many people live together.':
        'The same increase can still hit budgets differently. In '+spendingYear+', '+expense+' took about '+dollars(baskets[0][field])+' of every $100 the lowest fifth spent, compared with '+dollars(baskets.at(-1)[field])+' for the highest fifth. That spending survey sorts its own households by income before tax. Its groups can differ from the groups used for prices.',
        also:s.story==='group-inflation' || expense==='groceries'?undefined:['spending-patterns','See the spending breakdown']});
  }
  function houses(p,s={}) {
    const value=homeChange(p.id,s);

    const [from,to]=homeSpan(s), scope=p.name+' · '+from+'–'+String(to).slice(2), options={measure:'home-values.change'};


    const rows=[p,...(p.kind==='county'?[{id:p.id.slice(0,2),kind:'state'}]:[]),...(p.id==='US'?[]:[{id:'US',kind:'nation'}])].map(x=>{
      const change=homeChange(x.id,s);

      return [x.kind==='nation'?'United States':x.kind==='state'?M().pinPhrase(x,'name'):M().pinPhrase(x,'short'),finite(change)?Number(change.toFixed(1)):null];
    });
    const own=s.story==='buying';
    const chart=own&&rows.length>1?{...bars('Change in single-family home values',rows),chosen:[rows[0][0]],gapText:'No figure',
      note:'Each bar is the change in the same FHFA index from '+from+' to '+to+'.'}:null;
    if(!finite(value))return fact('houses','How did buying change?',scope,p.kind==='county'?'This county has no comparable pair of home-price readings for '+from+' and '+to+'.':'A comparable pair of annual home-price readings is unavailable for this place.','home-values',{...options,unavailable:true,chart});
    return fact('houses','How did buying change?',scope,'Single-family home values '+inPlace(p)+' '+(value>=0?'rose ':'fell ')+pct(Math.abs(value))+' from '+from+' to '+to+', '+M().dollarPhrase('home-values.change')+'.'+(own?' These are prices only. The home purchase question compares a payment with income.':' Someone trying to buy faced a different starting price. The monthly payment would also depend on the deposit and the loan rate.'),'home-values',{...options,chart});
  }
  function mobility(p,story) {
    const national=p.id==='US',c=national?window.ATLAS_NATIONAL_MOBILITY:county(p),v=c?.reached_top_fifth_parent_p25_pct, se=c?.reached_top_fifth_parent_p25_se_pp;
    const options={measure:'childhood-opportunity.top-fifth'}, scope=p.name+' · children born '+cohort7883.born;
    if(!finite(v)||v<0||v>100||(!national&&(c?.opportunity_match!=='matched_code'||!finite(se)||1.645*se>10)))return fact('mobility','Where did children end up as adults?',scope,p.kind==='county'?'A reliable historical estimate on matching county boundaries is unavailable for this county.':'The study reports outcomes for individual childhood counties. Choose a county in '+p.name+' to see its estimate.','childhood-opportunity',{...options,unavailable:true});


    const own=story==='local-mobility', us=window.ATLAS_NATIONAL_MOBILITY, range=(x,e)=>finite(e)?[x-1.645*e,x+1.645*e]:null;
    const chance=own&&!national&&finite(us?.reached_top_fifth_parent_p25_pct)?{kind:'intervals',title:'Reached the top income fifth as adults',measure:options.measure,format:'pct',
      values:[[M().pinPhrase(p,'short'),v],['United States',us.reached_top_fifth_parent_p25_pct]],intervals:[range(v,se),null],
      note:(finite(se)?'County 90% range: '+pct(v-1.645*se)+' to '+pct(v+1.645*se)+'. ':'')+'No U.S. range is published.'}:null;
    const ranks=[25,75].map(n=>[n,c?.['adult_income_rank_parent_p'+n],c?.['adult_income_rank_parent_p'+n+'_se']]).filter(([,r,e])=>finite(r)&&r>=0&&r<=100&&(national||(finite(e)&&1.645*e<=10)));
    const ladder=own&&ranks.length?[{title:'Where did these children land on the income ladder?',measure:'childhood-opportunity.adult-rank',desk:'childhood-opportunity',
      body:'Each dot is the children’s average place on the national income ladder as adults, from 0 at the bottom to 100 at the top. The middle is 50.',
      chart:{kind:'intervals',title:'Average adult income rank, by parents’ income percentile',axis:[0,100],format:'rank',
        values:ranks.map(([n,r])=>['Parents at the '+n+'th percentile',r]),intervals:ranks.map(([,r,e])=>range(r,e))}}]:undefined;
    return fact('mobility','Where did children end up as adults?',scope,
      'Among children raised '+inPlace(p)+' whose parents’ household income was at the 25th percentile, an estimated '+pct(v)+' reached the highest-income fifth as adults. Their adult incomes were measured in '+cohort7883.measured+', wherever they then lived.',
      'childhood-opportunity',{...options,chart:chance,cards:ladder,foot:'At the 25th percentile, about one quarter of families had lower income. The study followed this earlier generation and measured parental income.'+

        (story==='mobility'&&M().relation({measure:'childhood-opportunity.top-fifth',place:p},{measure:'mobility-study.top-fifth',place:p}).relation==='context only'?' This figure uses parents at the 25th income percentile, one county and a different study. It cannot be compared directly with the two commuting-area figures above.':'')});
  }
  function localIncomeDistribution(p,s){
    const t=getTable('place-income-fifths',p,s), available=t.rows.filter(r=>r[7]==='Shown');
    const low=t.rows[0], high=t.rows[4];
    let body='Census has no published shares for these boundaries.';
    if(high?.[7]==='Shown' && low?.[7]==='Shown'){
      body='Out of every $100 of household income '+inPlace(p)+', the highest-income fifth received about '+dollars(high[3])+'. The lowest-income fifth received about '+dollars(low[3])+'. Each group contains about one in five households.';
    }else if(available.length){
      body='Census estimates that the lowest-income fifth received about '+dollars(low[3])+' of every $100 of household income '+inPlace(p)+'. The top fifth’s estimate has a wide margin of error. The data table shows the estimate and its range.';
    }
    const cutoff=low?.[5],margin=low?.[6];
    const foot=finite(cutoff)&&finite(margin)&&margin<=.3*cutoff?
      'The upper income cutoff for the lowest fifth '+inPlace(p)+' was about '+dollars(cutoff)+' before taxes, '+M().dollarPhrase('place-income-fifths.cutoff',s)+'. Each place has its own cutoff.':
      'Households are ranked separately in each place. The table includes any income cutoffs Census published for this place.';
    return fact('state','How was household income divided?',p.name+' · ACS '+M().periodPhrase('place-income-fifths.share',s),body,'place-income-fifths',{
      measure:'place-income-fifths.share',control:'incomeDefinition',chart:available.length?bars('Of every $100 of household income',available.map(r=>[r[2],r[3]]),'dollars1'):null,
      foot,unavailable:available.length===0});
  }
  function distribution(p) {
    const st=state(p),y=context.bea.state_years.at(-1);
    const national=context.bea.national_income_share_pct[y]?.personal_income;
    if(p.id!=='US'&&!st)return fact('state','How was income divided?',p.name,'The state distribution tables cover the 50 states and DC.','state-income',{measure:'state-income.tenth-share',unavailable:true});
    const a=st?st.personal_income.bottom10_share_pct.at(-1):national['0-10%'];
    const b=st?st.personal_income.top10_share_pct.at(-1):national['90-100%'];
    return fact('state','How was income divided?',(st?st.name:'United States')+' · '+y,
      'The highest-income tenth received '+labelRange(b)+'% of all personal income in '+(st?st.name:'the United States')+'. The lowest tenth received '+labelRange(a)+'%. This includes income from work and other sources.',
      st?'state-income':'bea-distribution',{measure:st?'state-income.tenth-share':'bea-distribution.share',foot:st&&p.kind==='county'?'This describes the state. The county you selected stays pinned.':beaMethod});
  }


  const beaScope='A separate comparison: BEA personal income in tenths, not Census household income in fifths. BEA ranks households by income adjusted for household size.';
  function distributionForStory(story,p,s){
    if(story!=='distribution')return distribution(p);
    if(s.layer==='state-income')return {...distribution(p),control:'incomeDefinition',scopeNote:beaScope};
    if(s.layer==='bea-distribution')return {...distribution({id:'US',name:'United States',kind:'nation'}),control:'incomeDefinition',scopeNote:beaScope};
    return localIncomeDistribution(p,s);
  }
  function liquidity() {
    const t=window.ATLAS_FAMILY_SECURITY.find(r=>r.id==='wealth-and-cash'), r=t.rows.find(r=>r[0]==='Net worth at least $100,000');
    return fact('liquidity','How much wealth was available to spend?','United States · '+t.year,'Among families worth at least $100,000, '+nearest(r[3])+' held less than $5,000 in checking, savings and similar accounts. A home can add to a family’s wealth even when cash is tight.',t.id,{measure:t.id+'.table'});
  }
  function facts(story,p,s) {
    const builders={comparison:()=>compare(s),groupPrices:()=>groupPrices(p,s),gains:()=>gains(s),pay:()=>pay(p,s),rent:()=>rent(p,s),rentTrend:()=>rentTrend(p),spending:()=>spending(s),houses:()=>houses(p,s),mobility:()=>mobility(p,story),state:()=>distributionForStory(story,p,s),liquidity};
    const keys=routes[story] || (p.kind==='county' && ['ownership-age','home-entry','tenure-cash'].includes(story)?['houses','rent']:[]);
    return keys.filter(k=>!(p.kind!=='county'&&((k==='houses'&&story!=='buying')||(k==='mobility'&&story!=='local-mobility')))).map(k=>builders[k]()).filter(Boolean);
  }

  measures.push(['rent-history','Change in the share of renters stretched by housing costs','Place comparisons',[
    R('change','Change in the share of renters spending at least 30%','calculation',places3,bothPooled,eligibleRenters,'percentage points',null,src(acs,series.placeMetric.sourceUrl,'B25070','ACS'),{inputs:['rent-history.share30'],reliability:'Needs both periods. Marked uncertain when the change is within the combined 90% margin.'}),
    R('share30','Renter households spending at least 30% of income on rent and utilities','survey estimate',places3,eitherPooled,eligibleRenters,'%',null,src(acs,series.placeMetric.sourceUrl,'B25070','ACS'),{reliability:'Shown when the 90% margin is 10 percentage points or less.'}),
    R('share50','Renter households spending at least 50% of income on rent and utilities','survey estimate',places3,latestPooled,eligibleRenters,'%',null,()=>src(acs,window.ATLAS_SEVERE_RENT?.source?.url,'B25070','ACS'),{reliability:'Usable when the 90% margin is 10 points or less.'})]]);



  const pumsPeriods=()=>window.ATLAS_RENTER_GROUPS?.periods.map(x=>x.replace('-','–')), pumsSource=()=>src(window.ATLAS_RENTER_GROUPS?.source,window.ATLAS_RENTER_GROUPS?.sourceUrl,null,'Census household sample');
  const pumsRenters=who('renters-cash-rent-income-above-zero','Renter households paying cash rent, with household income above zero','renter households paying cash rent, with household income above zero');
  measures.push(['renter-groups','Renters paying 30% or more inside income groups in 2024 dollars','Place comparisons',[
    R('change30','Change in the share paying 30% or more of income on rent and utilities, inside income groups in 2024 dollars','calculation',['pums-area'],bothOf(pumsPeriods),pumsRenters,'in every 100',2024,pumsSource,{reliability:'A group rose or fell only when its share rests on 100 or more records with a margin of 10 or less in both surveys, its change is larger than its 90% margin, and the 2022 to 2024 years point the same way.'}),
    R('share30','Share paying 30% or more of income on rent and utilities, inside an income group in 2024 dollars','calculation',['pums-area'],eitherOf(pumsPeriods),pumsRenters,'%',2024,pumsSource,{reliability:'Usable at 100 or more household records and a 90% margin of 10 or less.'}),
    R('mix','Change in the overall share from the mix of renters by income','calculation',['pums-area'],bothOf(pumsPeriods),pumsRenters,'in every 100',2024,pumsSource,{reliability:'Stated only when larger than its 90% margin.'}),
    R('gap','Middle household income of recent movers minus that of longer-term renters','calculation',['pums-area'],eitherOf(pumsPeriods),pumsRenters,'$ per year',2024,pumsSource,{reliability:'Stated only when larger than its 90% margin.'})]]);
  function tableFor(id,p,s) {
    if(id==='living-with-parents')return window.ATLAS_HOUSING.livingTable(p);
    if(id==='ownership-age')return window.ATLAS_HOUSING.localTable(p,s);
    if(id==='renter-groups'){const t=window.ATLAS_RENT_CHANGE?.table(p);return t?table(id,t.title,t.place,'Census · household sample (PUMS)',window.ATLAS_RENTER_GROUPS.sourceUrl,t.method,t.columns,t.rows,{sources:t.sources}):null;}
    if(id!=='rent-history')return getTable(id,p,s);
    const rows=local.periods.map((period,i)=>{
      const r=loc(p)?.overall?.[i];
      const severe=i===1?window.ATLAS_PLACE_TOPIC_READINGS?.severeRent(p.id):null;
      return [p.name,period,r?.num,r?.den,r?.pct,r?.moe,severe?.pct,severe?.moe];
    });
    return table(id,'Change in the share of renters stretched by housing costs',p.name,'Census · ACS B25070',series.placeMetric.sourceUrl,
      'Renters with a calculable rent-to-income ratio in two nonoverlapping five-year surveys. Each share is within the full eligible renter population for that period. Geographic boundary changes can prevent comparison. The 2020–24 severe-burden share uses the same eligible renters, counting those spending at least half their household income on rent and utilities. County margins use Census variance replicates with the Census boundary formula where needed. U.S. and state margins use published cell margins.',
      ['Place','Survey years','Households spending at least 30% of income on rent and utilities','Eligible renter households','Share spending at least 30% (%)','90% margin for the 30% threshold (points)','Share spending at least 50% of income on rent and utilities (%)','90% margin for the 50% threshold (points)'],rows);
  }
  const links={
    'local-earnings':['buying-power','rent-groups','shared-growth'],
    'rent-groups':['housing','local-earnings','buying'],buying:['home-entry','ownership-age','rent-groups'],
    'local-mobility':['parent-wealth-odds','family-wealth','distribution'],distribution:['shared-growth','local-earnings','top-wealth'],
    'shared-growth':['distribution','buying-power','income'],'buying-power':['local-earnings','spending-mix','shared-growth'],
    'spending-mix':['rent-groups','compare-fifths','joint-saving'],'group-inflation':['income-prices','buying-power','spending-mix']
  };
  const existingLinks={
    groceries:['buying-power','burden','food-year'],prices:['buying-power','income-prices','local-earnings'],
    'oct-prices':['food-year','buying-power','burden'],housing:['rent-groups','buying','local-earnings','ownership-age'],
    income:['local-earnings','renters-kids','shared-growth'],mobility:['local-mobility','family-wealth','income'],
    wealth:['cohort-distribution','middle','wealth-cash'],
    middle:['cohort-distribution','age-history','service'],
    'age-history':['cohort-distribution','top-wealth','middle'],
    'top-wealth':['cohort-distribution','age-history','middle'],
    'family-wealth':['parent-wealth-odds','down-payment-help','local-mobility'],
    'wealth-cash':['tenure-cash','joint-saving','cohort-distribution']
  };
  for(const [id,[group,title,desk]] of Object.entries(questions)){
    window.ATLAS_STORIES.stories[id]=[group,title,({place,selection})=>{
      const [first]=facts(id,place,selection);
      return {answer:first.body,context:'',follow:links[id],desk:first.desk||desk,primary:first,cards:first.cards,...(first.scopeNote?{answerExtra:'<p class="next-fact comparison-scope">'+first.scopeNote+'</p>'}:{})};
    }];
  }


  function mapMeasures(deck,s) {
    const M=window.ATLAS_MEASURES;
    const spec=(id,title,measure,desk,story,cuts,value,format=pct)=>({id,title,measure,selection:s,desk,story,cuts,value,format,...(format===pct?{legendFormat:pctKey}:format===signed?{legendFormat:signedKey}:{}),...M.layerFacts(measure,s)});
    const group=Number(s.payGroup)||0;

    const own=s, ownAge=window.ATLAS_HOUSING.ageKey(own);
    const ownBand=ownAge===0?'households of all ages':'households headed by someone aged '+window.ATLAS_OWNERSHIP_AGE.ages[ownAge];
    const rentBand=s.band==='under50'?s.band:s.band!==''&&s.band!==undefined?Number(s.band):null;


    const rentWave=shownWave(s,local.periods), rentLatest=rentWave===local.periods.length-1;
    const earlierRent=r=>r&&finite(r.num)&&finite(r.den)&&r.den>0&&finite(r.moe)&&r.moe<=10?window.ATLAS_RENT_RECEIPTS.share(r):null;
    const mappedRent=id=>rentBand===null ? (rentLatest?(reliableRent(series.places[id])?series.places[id].value:null):earlierRent(local.places[id]?.overall?.[rentWave])) : bandRate(rentBand==='under50'?local.places[id]?.under50?.[rentWave]:local.places[id]?.rent?.[rentWave]?.[rentBand]);
    const items=[
      spec('rent','Renters paying 30% or more of income on rent and utilities','place.share30','place','housing',[40,50,60],id=>reliableRent(series.places[id])?series.places[id].value:null),
      spec('local-rent-bands','Renters paying 30% or more','local-rent-bands.share30','local-rent-bands','rent-groups',rentBand===null?[40,50,60]:[30,60,85],mappedRent),

      spec('place-income','Middle household income','place-income.median','place-income','income',[55000,75000,100000],id=>{const d=window.ATLAS_PLACE_INCOME, i=d.years.indexOf(saipeYear(s));return d.places[id]?.[i]?.[0]??null;},dollars),
      spec('local-pay','Change in earnings after inflation','local-pay.change','local-pay','local-earnings',[-5,0,10],id=>{const r=payPair({id},group);return r?.pct??null;},signed),
      spec('living-with-parents','Young adults in a home headed by a parent','living-with-parents.share','living-with-parents','living-with-parents',[25,35,45],id=>{

        const r=window.ATLAS_LIVING_ARRANGEMENTS.places[id]?.periods[shownWave(s,livingPeriods())];
        return window.ATLAS_HOUSING.usableLiving(r) ? r.pct : null;
      }),





      {...spec('ownership-age','Homeownership by age','ownership-age.rate','ownership-age','ownership-age',[[70,75,80],[10,15,25],[45,55,65],[60,70,75],[70,75,80],[75,80,85],[75,80,85],[80,85,90],[80,85,90],[70,75,85]][window.ATLAS_HOUSING.ageKey(own)]||[35,50,65],id=>{
        const result=window.ATLAS_HOUSING.ownershipAt(id,own).rates[shownWave(own,ownerPeriods())];
        return result?.reliable ? result.value : null;
      }),selection:own,...M.layerFacts('ownership-age.rate',own),band:ownBand,rangeFollows:'age',

      unavailable:id=>{const c=window.ATLAS_OWNERSHIP_AGE?.places?.[id]?.[shownWave(own,ownerPeriods())]?.[window.ATLAS_HOUSING.ageKey(own)];return c&&c[0]===0&&c[2]===0?'Too few households in the survey to give a figure':null;}},
      spec('home-values','Change in single-family home values','home-values.change','home-values','buying',[25,50,75],id=>homeChange(id,s),signed),
      spec('childhood-opportunity','Children who reached the top income fifth','childhood-opportunity.top-fifth','childhood-opportunity','local-mobility',[5,10,15],id=>{
        if(id==='US')return window.ATLAS_NATIONAL_MOBILITY?.reached_top_fifth_parent_p25_pct??null;
        const r=context.counties[id], v=r?.reached_top_fifth_parent_p25_pct;return r?.opportunity_match==='matched_code'&&finite(v)&&v>=0&&v<=100&&finite(r.reached_top_fifth_parent_p25_se_pp)&&1.645*r.reached_top_fifth_parent_p25_se_pp<=10?v:null;
      }),

      spec('place-income-fifths','Top fifth’s part of every $100 of income','place-income-fifths.share','place-income-fifths','distribution',[44,48,52],id=>{
        const shares=window.ATLAS_PLACE_FIFTHS.places[id]?.[0];
        return shares&&shares[9]<=10?shares[8]:null;
      },v=>'$'+v.toFixed(1)),
      spec('state-income','Share of income going to the top tenth','state-income.tenth-share','state-income','distribution',[33,36,39],id=>{const v=context.bea.states[id]?.personal_income.top10_share_pct.at(-1);return finite(v)?v:null;})
    ];
    const jobs=window.ATLAS_AREA_WAGES;
    items.push(spec('workplace-pay','Average weekly pay per job','workplace-pay.weekly','workplace-pay','',[900,1100,1400],
      id=>jobs.rows[id]?.at(-1),dollars));
    const food=window.ATLAS_MEAL_AFFORDABILITY;

    const gap=n=>n<0?dollars(-n)+' above the meal cost':dollars(n);
    for(const [id,title,field,key,cuts,format] of [
      ['food-meal-week','Weekly meal cost','week','meal-week',[65,75,85],dollars],

      ['food-income-share','Example: one person’s meals as a share of the middle household’s income','share','share',[4,6,8],pct],
      ['food-snap-gap','Weekly gap at maximum SNAP','gap','snap-gap',[5,10,20],gap]]){
      items.push(spec(id,title,'food-affordability.'+key,'food-affordability','groceries',cuts,geo=>food.forId(geo)[field],format));
    }
    const pump=window.ATLAS_PUMP_SERIES;
    const gasLayer=spec('pump-prices','Regular gas per gallon','pump-prices.latest','pump-prices','gas',[3.75,4.25,5],
      geo=>pump.series[geo]?.prices.at(-1),v=>'$'+v.toFixed(2));
    gasLayer.unavailable=id=>pump.regionForState[id]?'EIA publishes a regional price here':'Outside EIA’s state and regional coverage';

    gasLayer.missingLabel='No state price. EIA publishes a regional price';

    gasLayer.areaValue=place=>window.ATLAS_PUMP_PRICES.priceArea(place).row.prices.at(-1);
    items.push(gasLayer);
    const payLayer=items.find(m=>m.id==='local-pay');
    const meal=window.ATLAS_COUNTY_MEALS;
    if(meal)items.push(spec('county-meal','Cost of a modest meal','county-meal.cost','county-meal','',
      [3,3.5,4],id=>meal.rows[id],n=>'$'+n.toFixed(2)));
    payLayer.indeterminate=id=>payPair({id},group)?.clear===false;

    if(rentBand===null)items.find(m=>m.id==='local-rent-bands').mapTable='place';


    const deskStory={'cpi-all':'prices','cpi-groceries':'oct-prices','cpi-gas':'','cpi-rent':'rent-prices','income-vs-prices':'buying-power','income-history':'shared-growth','spending-patterns':'spending-mix','bea-distribution':'distribution','group-prices':'group-inflation','asec-income-2025':'','scf-age35-history':'age-history','scf-wealth-2025':'','wealth-generations':'wealth','child-poverty-work':'child-poverty','insurance-employer-size':'worker-insurance','social-security-income':'retirement-income','wealth-and-cash':'wealth-cash','age35-study':'middle','stock-ownership':'stocks','mobility-study':'mobility','inflation-fifths':'income-prices'};
    items.push(...(window.ATLAS_HOUSEHOLD_READER?.maps(spec,s)||[]));

    items.push(...(window.ATLAS_MAP_DEFAULTS?.maps(spec,s)||[]));
    for(const item of deck){
      if(['area-grocery-prices','monthly-buying-power','renter-groups'].includes(item.id))continue;
      if(items.some(m=>m.desk===item.id))continue;
      if(item.id==='asec-cross'){
        const cube=window.ATLAS_SURVEYS.incomeCube, dims=s.cube||['*','*','*'];
        const regional=spec(item.id,'Household income by Census region','asec-cross.median-income',item.id,'',[75000,85000,95000],
          id=>regionByState[id]?cube.cells[[regionByState[id],dims[1],dims[2]].join('/')]?.[0]:null,dollars);
        regional.unavailable=id=>regionByState[id]?'No regional estimate for this group':'Outside this survey’s coverage';
        items.push(regional);continue;
      }
      if(item.id==='rent-history'){
        items.push(spec(item.id,'Change in renters spending at least 30% on housing','rent-history.change',item.id,'housing',[-3,0,3],id=>{
          const pair=local.places[id]?.overall;if(!pair || pair.length!==2 || !pair.every(r=>finite(bandRate(r))))return null;

          return bandRate(pair[1])-bandRate(pair[0]);
        },v=>(v>0?'+':'')+Number(v.toFixed(1))+' percentage points'));


        items.at(-1).legendFormat=v=>Number(v.toFixed(1))+'';
        items.at(-1).unitNote='Change in the share, in percentage points.';
        items.at(-1).indeterminate=id=>{
          const pair=local.places[id]?.overall;
          return pair?.length===2 && pair.every(r=>finite(bandRate(r))) && Math.abs(pair[1].pct-pair[0].pct)<=Math.hypot(pair[0].moe,pair[1].moe);
        };
        continue;
      }

      const months=item.observations;
      const yearly=item.id==='cpi-groceries'&&s.view==='story'&&['food-year','oct-prices'].includes(s.story);
      const measure=yearly?item.id+'.change':M.leading(item.id);
      const story=Object.keys(window.ATLAS_DISTRIBUTIONS.primary).find(k=>window.ATLAS_DISTRIBUTIONS.primary[k]===item.id);
      const m=spec(item.id,item.title,measure,item.id,story||deskStory[item.id]||'',[],()=>null);
      if(months?.length){
        const end=M.recordFor(item.id+'.series').period(s).end;
        const endpoint=months.find(([month])=>month===end)?.[1];
        m.value=()=>finite(endpoint)?endpoint:null;
        m.format=n=>item.dollarUnit?'$'+n.toFixed(2)+' '+item.dollarUnit:n.toLocaleString('en-US',{maximumFractionDigits:2})+' index points';
        if(!finite(endpoint))m.note='No U.S. reading for '+M.periodPhrase(item.id+'.series',{...s,start:end,end},'short');

        if(item.id.startsWith('cpi-')){m.reading='The price series is a U.S. average.';if(finite(endpoint))m.note='';}
      }
      if(item.id==='mobility-study'){
        m.reading=M.placePhrase(measure,{id:'US'},s,'full');m.note+='. Select the county opportunity layer for county estimates.';
      }
      items.push(m);
    }

    followPeriodCuts(items,s);

    window.ATLAS_GROUP_VIEWS?.adjustLayers(items,s);
    return window.ATLAS_MAP_DEFAULTS?.group(items,s)||items;
  }



  const periodKeys=['periodFor','periodFrom','periodTo','periodShown','periodCompare','comparison','incomeYear','housingFrom','housingTo','careFrom','careYear','buyerStart','buyerEnd'];
  const nice=v=>{if(!finite(v)||v===0)return 0;const step=10**(Math.floor(Math.log10(Math.abs(v)))-1);return Number((Math.round(v/step)*step).toFixed(Math.max(0,-Math.log10(step))));};
  function quartileCuts(values){
    const v=[...values].filter(finite).sort((a,b)=>a-b);
    if(v.length<4)return null;
    const q=p=>{const i=(v.length-1)*p, lo=Math.floor(i), hi=Math.ceil(i);return v[lo]+(v[hi]-v[lo])*(i-lo);};
    const cuts=[.25,.5,.75].map(q).map(nice);
    return cuts.every((c,i)=>!i||c>cuts[i-1])?cuts:null;
  }
  function followPeriodCuts(items,s){
    if(s.view!=='story')return;
    const plain=Object.fromEntries(Object.entries(s).filter(([k])=>!periodKeys.includes(k)));
    const counties=Object.keys(window.ATLAS_SERIES?.places||{}).filter(id=>id.length===5);
    for(const m of items){
      if(m.story!==s.story||!m.measure||typeof m.value!=='function')continue;
      if(M().layerFacts(m.measure,s).period===M().layerFacts(m.measure,plain).period)continue;
      const values=counties.map(id=>{try{return m.value(id);}catch{return null;}});
      const cuts=quartileCuts(m.group==='BLS price areas'?[...new Set(values.filter(finite))]:values);
      if(!cuts)continue;
      m.cuts=cuts;m.rangeFollows=m.rangeFollows?m.rangeFollows+' and the dates':'dates';
    }
  }


  const periodKey=s=>{const c=window.ATLAS_MEASURES?.chosen?.(s)||{};return [c.from,c.to,c.shown].some(v=>v!==null&&v!==undefined)?'/period:'+[c.from,c.to,c.shown].join(','):'';};
  const layerKey=s=>(s.view==='story'&&['food-year','oct-prices','burden','food-budget-shares'].includes(s.story)?s.story+'/'+(s.foodBudgetYear||''):'')+(window.ATLAS_MAP_DEFAULTS?'/'+window.ATLAS_MAP_DEFAULTS.key(s):'')+periodKey(s);

  function deck(){
    const home=window.ATLAS_HOUSEHOLD_READER;
    const tables=[...(window.ATLAS_SURVEYS?.tables||[]),...(window.ATLAS_FAMILY_SECURITY||[]),...window.ATLAS_DISTRIBUTIONS.tables];
    return [...measures.map(([id,title,type])=>({id,title,type,integrated:true})),...Object.entries(home.deskLabel).map(([id,title])=>({id,title,type:'Household costs',placeTable:true})),
      ...series.series.map(s=>({...s,type:'Prices'})),...(series.checkoutSeries||[]),...groceryTables,placeDesk,...tables.map(t=>({...t,type:'Households'})),asecCross,...editorials.map(t=>({...t,type:'Research'})),...(window.ATLAS_MAP_DEFAULTS?.desks()||[])];
  }


  const stories=window.ATLAS_STORIES.stories, bundle=series;
  const editorials=[
    ['age35-study','Homeownership on service career paths at age 35','Age 35 · two birth cohorts','service',['Birth cohort','Homeownership (%)']],
    ['stock-ownership','Stock ownership by family income','2025','stocks',['Income group','Families owning stock (%)']],
    ['mobility-study','Childhood income and adult outcomes','2014 study','mobility',['Commuting area','Reached top income fifth (%)']]
  ].map(([id,title,year,key,columns])=>{
    const a=stories[key][2]();return {id,title,year,columns,rows:a.chart.values,method:a.method,sourceUrl:a.url,source:a.source};
  });

  const cohortTable=editorials.find(t=>t.id==='age35-study');
  const age35Wealth=stories.middle[2]();
  cohortTable.title='Wealth and homeownership at age 35';
  cohortTable.columns=['Birth cohort','Median net worth (inflation-adjusted $)','90th percentile net worth (inflation-adjusted $)','Negative net worth (%)','Homeowners in service careers (%)'];
  cohortTable.rows=age35Wealth.tableRows;
  cohortTable.method=age35Wealth.method;
  cohortTable.source='Gruijters, Van Winkle & Fasang';cohortTable.sourceUrl=age35Wealth.url;
  const fedWealth=stories.wealth[2]();
  editorials.push({id:'wealth-generations',title:'Average wealth at a similar age',year:'1989 and 2024',
    columns:['U.S. generation group','Observation','Mean household net worth (2024 $)','Share of U.S. household wealth (%)','Share of U.S. households (%)'],
    rows:fedWealth.tableRows,method:fedWealth.method,source:fedWealth.source,sourceUrl:fedWealth.url});

  const fedStory=stories.fed[2]();
  editorials.push({id:'fed',title:'Federal Reserve rate decision',year:'October 28, 2026',universe:'Overnight lending between banks',
    columns:['Decision','Lower end of the target range (%)','Upper end of the target range (%)','Change at the meeting (percentage points)'],rows:[['October 28, 2026',3.75,4,0]],
    method:fedStory.method,source:fedStory.source,sourceUrl:fedStory.url});
  editorials.push({id:'stretched-renter-spending',title:'What U.S. renters with heavy housing bills spent on other needs',year:'2023',universe:'U.S. renters in the bottom quarter by total spending',
    columns:['Year','Expense','Spending difference vs. unburdened group (%)'],rows:[[2023,'Food',-48],[2023,'Health care',-50],[2023,'Transportation',-47],[2023,'Retirement',-38]],
    method:'Harvard’s Joint Center for Housing Studies compared average spending for two groups of renters in the lowest spending quarter. The severely burdened group spent over half of total spending on housing. Each percentage measures the difference from the unburdened group. These figures describe different households in one year. They cannot tell us what happened to a particular household after its rent went up.',
    source:'Joint Center for Housing Studies · tabulation of the 2023 Consumer Expenditure Survey',sourceUrl:'https://www.jchs.harvard.edu/sites/default/files/research/files/harvard_jchs_rental_affordability_airgood-obrycki_2024.pdf',
    sources:[{label:'See the spending definition',url:'https://www.jchs.harvard.edu/sites/default/files/media-files/2025-03/harvard_jchs_rental_affordability_airgood-obrycki_030725.pdf'}]});
  if(bundle.incomePrices?.length){
    const series=bundle.incomePrices;
    editorials.push({id:'inflation-fifths',title:'Annual inflation by income fifth',year:'Published annual averages',columns:['Year',...series.map((s,i)=>['Lowest fifth (%)','Second fifth (%)','Middle fifth (%)','Fourth fifth (%)','Highest fifth (%)'][i])],rows:series[0].observations.map(([year])=>[year,...series.map(s=>new Map(s.observations).get(year))]),method:'BLS research series. Income groups account for household size. Rates are the average of 12-month changes.',source:series[0].source,sourceUrl:series[0].sourceUrl});
  }
  const groceryTables=[{id:'food-affordability',title:'Local meal costs and household income',source:'Urban Institute and U.S. Census Bureau'},
    {id:'workplace-pay',title:'Average weekly wages by place of work',source:'BLS Quarterly Census of Employment and Wages'},
    {id:'pump-prices',title:'Regular gasoline at the pump',source:'U.S. Energy Information Administration'},
    {id:'monthly-buying-power',title:'What an hour of pay could buy',source:'Bureau of Labor Statistics'},{id:'area-grocery-prices',title:'Grocery prices for the selected area',source:'BLS food at home'},
    {id:'county-meal',title:'Estimated cost of a modest meal by county',source:'Urban Institute'}].map(t=>({...t,type:t.id==='workplace-pay'?'Place comparisons':'Prices',placeTable:true}));
  const placeDesk={id:'place',title:'Rent burden by place',type:'Places'};
  const asecCross={id:'asec-cross',title:'Household income by region, housing and children',type:'Households'};

  const mealYear=()=>oneYear(window.ATLAS_FOOD_AFFORDABILITY?.year);
  const mealSource=(name,word,short)=>()=>src(name,window.ATLAS_FOOD_AFFORDABILITY?.sources?.find(s=>s.label.includes(word))?.url,null,short);
  const urban=mealSource('Urban Institute, SNAP Meal Gap','Urban','Urban Institute');
  const mealKinds={kindAt:{county:'model',state:'calculation',nation:'calculation'}};
  const onePerson=who('one-person-modest-meals','One person. Prices follow food spending of food-secure households at or below 130% of poverty','One person · 21 modest meals');

  const monthsOf=(start,end)=>window.ATLAS_MEASURES.monthSpan('monthly',start,end);


  const pumpSpan=(s={})=>{const m=window.ATLAS_PUMP_SERIES?.months;if(!m)return null;const a=m.includes(s.pumpStart)?s.pumpStart:m[0],b=m.includes(s.pumpEnd)?s.pumpEnd:m.at(-1);return monthsOf(a<=b?a:m[0],a<=b?b:m.at(-1));};
  const pumpLatest=()=>{const m=window.ATLAS_PUMP_SERIES?.months.at(-1);return m?monthsOf(m,m):null;};

  const pumpYear=()=>{const m=window.ATLAS_PUMP_SERIES?.months;if(!m)return null;const b=m.at(-1),a=(+b.slice(0,4)-1)+b.slice(4);return m.includes(a)?monthsOf(a,b):null;};


  const pumpPeriods=(s,place)=>{
    const m=window.ATLAS_PUMP_SERIES?.months, P=window.ATLAS_PUMP_PRICES;if(!m||!P||!place)return null;


    const row=P.priceArea(place).row, c=window.ATLAS_MEASURES.chosen(s), has=k=>m.includes(k)&&Number.isFinite(row.prices[m.indexOf(k)]);
    return {mode:'one',grain:'month',keys:['periodShown'],options:m.filter((k,i)=>Number.isFinite(row.prices[i])).map(k=>[k,window.ATLAS_MEASURES.shortMonth(k)]),
      value:has(c.shown)?c.shown:m.findLast((k,i)=>Number.isFinite(row.prices[i])),answerCompares:true};
  };

  const rateYearsAll=()=>(bundle.incomePrices?.[0]?.observations||[]).map(o=>Number(o[0]));
  const rateSpan=s=>{const y=rateYearsAll(), c=window.ATLAS_MEASURES.chosen(s||{}), a=Number(c.from), b=Number(c.to);return y.includes(a)&&y.includes(b)&&a<b?[a,b]:[y[0],y.at(-1)];};
  const pumpLevels=['state','eia-region','nation'], pumpPeople=who('eia-retail-outlets','Retail outlets in the price area. The price includes taxes','Retail price including taxes');
  const pumpSource=()=>src('U.S. Energy Information Administration',window.ATLAS_PUMP_SERIES?.url,null,'EIA');
  const blsAreas=['bls-metro-area','census-division'], blsPeople=who('urban-consumers-in-bls-area','Urban consumers in the BLS area');
  const blsSpan=()=>{const g=window.ATLAS_AREA_GROCERIES;return g?monthsOf(g.fromMonth,g.through):null;};

  const blsSource=()=>src('Bureau of Labor Statistics, CPI-U food at home by area',window.ATLAS_AREA_GROCERIES?.geographyUrl);

  const cardMonths=s=>{const all=series.series.find(x=>x.id==='cpi-groceries')?.observations||[];return s.start&&s.end?monthsOf(s.start,s.end):all.length?monthsOf(all[0][0],all.at(-1)[0]):null;};
  const deskRecords={
    fed:[R('target-range','Federal funds target range','policy decision',usOnly,span('edition','2026-10-28','2026-10-28','October 28, 2026 decision'),who('overnight-bank-lending','Overnight lending between banks'),'%',null,src('Federal Reserve, October 28, 2026 statement',fedStory.url))],
    'food-affordability':[
      R('meal-week','Cost of 21 modest meals for one person','model',places3,mealYear,onePerson,'$ per week','nominal',urban,mealKinds),
      R('weekly-income','Median household income per week','calculation',places3,mealYear,households,'$ per week','nominal',mealSource('U.S. Census Bureau, Small Area Income and Poverty Estimates','Census')),
      R('share','One person’s meals as a share of median household income','calculation',places3,mealYear,{...who('one-person-modest-meals','One person’s food against a whole household’s income','Example: one person’s meals against the middle household’s income'),card:'Example · one person’s meals'},'%',null,mealSource('Urban Institute and U.S. Census Bureau','Urban','Urban / Census'),{inputs:['food-affordability.meal-week','food-affordability.weekly-income']}),

      R('snap-max','Maximum SNAP benefit per person per week','model',['snap-benefit-area'],mealYear,who('per-person-enrolled-household-sizes','Per person, averaged across enrolled household sizes','SNAP households of all sizes'),'$ per week','nominal',urban),
      R('snap-gap','Weekly meal cost minus maximum SNAP','calculation',places3,mealYear,who('one-person-modest-meals','Per person'),'$ per week','nominal',urban,{inputs:['food-affordability.meal-week','food-affordability.snap-max']})],
    'workplace-pay':[
      R('weekly','Average weekly wage per covered job','administrative count',places3,()=>oneYear(window.ATLAS_AREA_WAGES?.years.at(-1)),who('covered-jobs-at-workplace','Covered jobs counted at the workplace, part-time and full-time','Jobs counted at workplaces'),'$ per week','nominal',()=>src('Bureau of Labor Statistics, Quarterly Census of Employment and Wages',window.ATLAS_AREA_WAGES?.sourceUrl,null,'BLS QCEW'))],
    'pump-prices':[
      R('latest','Regular gasoline, retail price per gallon in the latest month','survey estimate',pumpLevels,pumpLatest,pumpPeople,'$ per gallon','nominal',pumpSource,{periods:pumpPeriods}),
      R('gallon','Regular gasoline, retail price per gallon','survey estimate',pumpLevels,pumpSpan,pumpPeople,'$ per gallon','nominal',pumpSource,{periods:pumpPeriods}),
      R('fill15','Cost of 15 gallons','calculation',pumpLevels,pumpSpan,pumpPeople,'$','nominal',pumpSource,{inputs:['pump-prices.gallon']}),
      R('peak','Highest monthly price in the displayed period','calculation',pumpLevels,pumpSpan,pumpPeople,'$ per gallon','nominal',pumpSource,{inputs:['pump-prices.gallon']}),
      R('change12','Change in the regular gasoline price over twelve months','calculation',pumpLevels,pumpYear,pumpPeople,'%','nominal',pumpSource,{inputs:['pump-prices.gallon']})],
    'monthly-buying-power':[
      R('change','Change in what one hour of average pay could buy','calculation',usOnly,cardMonths,who('us-private-payroll-workers','Workers on U.S. private nonfarm payrolls. Prices are for urban consumers','Private payroll workers'),'%','real',src('BLS Current Employment Statistics and CPI-U',urls.cpi),{breakdowns:[{key:'priceId',values:['cpi-all','cpi-groceries']}],

        periods:s=>{const pay=new Map(series.checkoutSeries?.find(x=>x.id==='hourly-pay')?.observations||[]), cpi=series.series.find(x=>x.id==='cpi-all')?.observations||[];
          const both=cpi.filter(([k,v])=>Number.isFinite(v)&&Number.isFinite(pay.get(k)));
          return both.length&&s.start&&s.end?{mode:'range',grain:'month',keys:['periodFrom','periodTo'],options:window.ATLAS_MEASURES.monthOptions(both),value:[s.start,s.end]}:null;}})],
    'area-grocery-prices':[
      R('index','Food-at-home price index for the BLS area','published statistic',blsAreas,blsSpan,blsPeople,'index',null,blsSource),
      R('basket','Cost today of groceries that cost $100 in the first month','calculation',blsAreas,cardMonths,blsPeople,'$','nominal',blsSource,{inputs:['area-grocery-prices.index']})],
    'county-meal':[
      R('cost','Estimated cost of a modest meal','model',['county'],()=>oneYear(Number(window.ATLAS_COUNTY_MEALS?.period)||null),who('per-person-per-meal','Per person per meal'),'$ per meal','nominal',()=>src('Urban Institute',window.ATLAS_COUNTY_MEALS?.sourceUrl,null,'Urban Institute'))],
    place:[
      R('share30','Renter households spending at least 30% of income on rent and utilities','survey estimate',places3,s=>{const w=shownWave(s,local.periods);return w===local.periods.length-1?pooledSpan(series.placeMetric.year):pooledSpan(local.periods[w]);},{...eligibleRenters,reader:'Renter households',counted:'renter households the survey could measure'},'%',null,{...src(series.placeMetric.source,series.placeMetric.sourceUrl,'B25070','ACS'),reader:'Census Bureau survey',plain:'Census Bureau, American Community Survey'},{reliable:reliableRent,reliability:'Shown when the 90% margin is 10 points or less and the denominator is above zero.',

        periods:wavePeriods(()=>local.periods,()=>({name:'Renter households paying 30% or more',per:'renter households',
          why:(p,k)=>{const r=loc(p)?.overall?.[local.periods.indexOf(k)];return r&&r.den===0?'empty':r&&finite(r.num)&&finite(r.den)&&finite(r.moe)?'margin':'unpublished';},
          at:(p,k)=>{const r=loc(p)?.overall?.[local.periods.indexOf(k)];return r&&finite(r.num)&&finite(r.den)&&r.den>0&&finite(r.moe)&&r.moe<=10?{value:window.ATLAS_RENT_RECEIPTS.share(r),moe:r.moe}:null;}}))})],
    'asec-cross':[
      R('median-income','Median household income by region, housing and children','survey estimate',['nation','census-region'],()=>{const y=Number(window.ATLAS_SURVEYS?.incomeCube?.year)||null;return y?span('single-year',y,y,String(y),y+' income · '+(y+1)+' CPS ASEC'):null;},who('us-households-by-region-tenure-children','U.S. households in the selected region, tenure and children group',s=>{const cube=window.ATLAS_SURVEYS.incomeCube,dims=s.cube||['*','*','*'];return 'Median before-tax income · '+[1,2].map(i=>cube.dimensions[i].options[dims[i]]).join(' · ');}),'$ per year','nominal',()=>src('U.S. Census Bureau, CPS ASEC',window.ATLAS_SURVEYS?.tables?.[0]?.sourceUrl),{breakdowns:[{key:'cube',values:'region, housing and children'}]})],
    'age35-study':[
      R('median','Median and 90th-percentile net worth at age 35','published study estimate',usOnly,span('cohort',1957,1984,'Born 1957–64 and born 1980–84, measured at age 35'),who('two-us-birth-cohorts','Two U.S. birth cohorts',s=>s.cohort===0?'Late boomers':s.cohort===1?'Early millennials':'Two U.S. birth cohorts'),'$','real',src('Gruijters, Van Winkle and Fasang',age35Wealth.url),{breakdowns:[{key:'cohort',values:[0,1],whole:''}]}),
      R('service-owners','Homeowners at age 35 on low-skilled service career paths','published study estimate',usOnly,span('cohort',1957,1984,'Born 1957–64 and born 1980–84, measured at age 35'),who('service-career-paths-two-cohorts','People on low-skilled service career paths in two U.S. birth cohorts'),'%',null,src('University of Cambridge study summary',stories.service[2]().url))],
    'stock-ownership':[
      R('share','Families owning stock, by income group','survey estimate',usOnly,span('single-year',2025,2025,'2025'),who('us-families-by-usual-income','U.S. families ranked by usual income'),'%',null,src('Federal Reserve, 2025 Survey of Consumer Finances',stories.stocks[2]().url)),
      R('holdings-change','Change in average stock holdings among families that held stocks','survey estimate',usOnly,span('edition',2022,2025,'2022 and 2025'),who('us-stockholding-families','U.S. families that held stocks, ranked by usual income','Families that held stocks'),'$','real',src('Federal Reserve, 2025 Survey of Consumer Finances',stories.stocks[2]().url))],
    'mobility-study':[
      R('top-fifth','Children from the bottom fifth who reached the top fifth','published study estimate',['commuting-zone'],span('cohort',null,null,'2014 study'),who('children-from-lowest-income-fifth','Children who started in the lowest family-income fifth'),'%',null,src('Opportunity Insights, geography of mobility',stories.mobility[2]().url),{geo:{levels:['commuting-zone'],fixed:{id:'charlotte+san-jose',name:'Charlotte and San Jose commuting areas',prose:'the Charlotte and San Jose commuting areas',label:'Two U.S. commuting areas'}}})],
    'wealth-generations':[
      R('mean','Average household wealth at a similar age','published statistic',usOnly,span('edition',1989,2024,'1989 Q3 and 2024 Q4'),who('us-households-by-generation','U.S. households by generation, reference person about age 34',s=>s.generation?'U.S. households · '+String(s.generation).toLowerCase().replace('gen z','adult Gen Z')+', about age 34':'U.S. households by generation, reference person about age 34'),'$',2024,src('Federal Reserve Bank of St. Louis',fedWealth.url),{breakdowns:[{key:'generation',values:fedWealth.tableRows.map(r=>r[0]),whole:''}]})],
    'stretched-renter-spending':[
      R('gap','Spending difference between severely burdened and unburdened renters','published study estimate',usOnly,span('single-year',2023,2023,'2023'),who('us-renters-bottom-spending-quarter','U.S. renters in the bottom quarter by total spending'),'%',null,src('Joint Center for Housing Studies, 2023 Consumer Expenditure Survey tabulation','https://www.jchs.harvard.edu/sites/default/files/research/files/harvard_jchs_rental_affordability_airgood-obrycki_2024.pdf'))],
    'inflation-fifths':bundle.incomePrices?.length?[
      R('rate','Annual inflation rate by income fifth','model',usOnly,s=>{const [a,b]=rateSpan(s);return span('yearly-series',a,b,a+' to '+b);},who('series:'+bundle.incomePrices[0].geography,bundle.incomePrices[0].geography),'%',null,src(bundle.incomePrices[0].source,bundle.incomePrices[0].sourceUrl),{breakdowns:[{key:'incomeFifth',values:fifths}],
        periods:s=>({mode:'range',grain:'year',keys:['periodFrom','periodTo'],options:rateYearsAll().map(y=>[y,String(y)]),value:rateSpan(s)})})]:[]
  };
  for(const item of [...groceryTables,placeDesk,asecCross,...editorials])item.records=deskRecords[item.id]||[];

  const weeklyPay=series.medianWeeklyPay;
  const sourceOnly={
    'family-wealth':[R('rank-slope','Child wealth rank gained per ten places of parent wealth rank','published study estimate',usOnly,span('cohort',null,null,'Parents and children compared at similar ages'),who('us-psid-families-three-generations','U.S. PSID families across three generations'),'rank places',null,src('Pfeffer and Killewald, multigenerational wealth study',stories['family-wealth'][2]().url))],
    'median-weekly-pay':[R('quarter','Median weekly pay of full-time wage and salary workers','published statistic',usOnly,()=>{const q=weeklyPay?.quarters||[];return span('yearly-series',q[0]?.from??null,q.at(-1)?.through??null,'Matching quarters one or more years apart');},who('us-full-time-wage-salary-workers','Full-time U.S. wage and salary workers'),'$ per week','nominal',src('Bureau of Labor Statistics, series '+weeklyPay?.seriesId,weeklyPay?.sourceUrl))]
  };

  const buyingPowerShown=(key,i,price)=>{const [a,b]=key.split('-').map(year=>incomeYears.get(Number(year)));return a&&b?tenth(buyingPower(a,b,i,price)):NaN;};
  window.ATLAS_INVESTIGATIONS={buyingPowerShown,measures,desks:{groceryTables,place:placeDesk,asecCross,editorials},deck,layerKey,sourceOnly,tableFor,mapMeasures,facts,questions,links,existingLinks,period,ends,endsFor,periodFor,rateSpan,quartileCuts,regionFor,reliableRent,rentWithheld,rentWithheldText,local,
    priceStories:{'cpi-groceries':'oct-prices','cpi-all':'prices','cpi-gas':'gas','cpi-rent':'rent-prices'}};
})();
