(() => {
  'use strict';
  const date = value => new Date(value.slice(0,7) + '-01T12:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
  const dollars = n => '$' + Math.round(n).toLocaleString('en-US');
  const count = n => Math.round(n).toLocaleString('en-US');
  const article = 'https://www.stlouisfed.org/open-vault/2025/june/the-state-of-us-household-wealth';
  const study = 'https://news.educ.cam.ac.uk/23-gruijters-boom-bust';
  const generationWealth = [
    {group:'Boomers',quarter:'1989 Q3',mean:257000,wealthShare:19.5,householdShare:42.2},
    {group:'Millennials + Gen Z',quarter:'2024 Q4',mean:347000,wealthShare:10.1,householdShare:35.1}
  ];
  const age35Wealth = [
    {group:'Late boomers',born:'1957–64',median:63100,p90:373500,negativePct:8.7,serviceOwnersPct:63},
    {group:'Early millennials',born:'1980–84',median:48000,p90:457200,negativePct:14,serviceOwnersPct:42}
  ];

  const stockGains = {top:367000, lower:13000};
  const fed = 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261028a.htm';
  const scf = 'https://www.federalreserve.gov/publications/files/scf26.pdf#page=25';
  const opportunity = 'https://opportunityinsights.org/paper/land-of-opportunity/';
  const basic = (answer,context,chart,method,source,url,follow,desk) => ({answer,context,chart,method,source,url,follow,desk});
  const lowerFirst = text => text ? text[0].toLowerCase() + text.slice(1) : '';

  const age35Less = () => Math.round(100*(1-age35Wealth[1].median/age35Wealth[0].median));
  const bars = (title, values, format) => ({kind:'bars',title,values,format});
  function checkoutDetails(start,end,basketRatio) {
    const sources=window.ATLAS_SERIES?.checkoutSeries||[];
    const rows=[];
    let peak, pay;
    for(const series of sources){
      const observed=series.observations.filter(([month,n])=>month>=start && month<=end && Number.isFinite(n));
      const first=observed[0],last=observed.at(-1);
      if(first?.[0]!==start || last?.[0]!==end)continue;
      if(series.id==='hourly-pay'){
        pay={gain:100*(last[1]/first[1]/basketRatio-1),flat:100*(1/basketRatio-1)};
      } else {
        rows.push({name:series.title,unit:series.dollarUnit,first:first[1],last:last[1],id:series.id});
        if(series.id==='retail-eggs')peak=observed.reduce((high,row)=>row[1]>high[1]?row:high);
      }
    }
    const weekly=window.ATLAS_SERIES?.medianWeeklyPay;
    let median;
    if(weekly){
      const quarters=weekly.quarters.filter(q=>q.from>=start && q.through<=end);
      const baseline=new Map(quarters.filter(q=>q.from.slice(0,4)===start.slice(0,4)).map(q=>[q.from.slice(5),q]));
      const last=quarters.findLast(q=>q.from.slice(0,4)>start.slice(0,4) && baseline.has(q.from.slice(5)));
      if(last){
        const first=baseline.get(last.from.slice(5));
        const priceRatio=last.groceryIndex/first.groceryIndex, payRatio=last.pay/first.pay;
        median={first,last,months:{'01':'January–March','04':'April–June','07':'July–September','10':'October–December'}[last.from.slice(5)],
          gain:100*(payRatio/priceRatio-1),payChange:100*(payRatio-1),priceChange:100*(priceRatio-1),
          firstUrl:weekly.releases[first.from]||weekly.sourceUrl,lastUrl:weekly.releases[last.from]||weekly.sourceUrl,
          priceUrl:weekly.priceSourceUrl};
      }
    }
    return {start,end,rows,peak,pay,median};
  }


  function chosenMonths(sel,observations){
    const c=window.ATLAS_MEASURES?.chosen?.(sel)||{}, has=k=>observations.some(([m,v])=>m===k&&Number.isFinite(v));
    return c.from&&c.to&&c.from<c.to&&has(c.from)&&has(c.to)?{start:c.from,end:c.to}:null;
  }
  function prices(id,yearly=false,through='',sel={}) {
    const series = window.ATLAS_SERIES?.series.find(s=>s.id===id);
    if(!series) return {answer:'The price observations are unavailable in this copy.',follow:['burden','housing']};
    const observations=series.observations.filter(([month])=>!through || month<=through);
    const usable=observations.filter(row=>Number.isFinite(row[1]));
    if(!usable.length)return {answer:'No prices were recorded for this period.',follow:['burden','housing']};
    const picked = chosenMonths(sel,observations);
    const baseline = picked ? usable.find(row=>row[0]===picked.start) : usable.find(row=>row[0]==='2019-01') || usable[0];
    const last = picked ? usable.find(row=>row[0]===picked.end) : usable[usable.length-1];
    const names = {'cpi-groceries':'groceries','cpi-gas':'gasoline','cpi-all':'consumer goods and services','cpi-rent':'rental housing'};
    const name = names[id];
    const history = observations.filter(r=>r[0]>=baseline[0]&&r[0]<=last[0]).map(([k,v])=>[k,Number.isFinite(v)?100*v/baseline[1]:null]);
    let answer = 'The '+name+' that cost $100 in '+date(baseline[0])+' would cost about '+dollars(100*last[1]/baseline[1])+' in '+date(last[0])+', at U.S. average prices.';
    let context = 'That is the cost of buying the same mix. Your total also depends on what you buy and where you shop.';
    let checkout;
    if(id==='cpi-groceries'&&!yearly){
      const ratio=last[1]/baseline[1];
      const change=100*(ratio-1);
      answer='At U.S. grocery prices, $100 in '+date(baseline[0])+' bought about as much as '+dollars(100*ratio)+' in '+date(last[0])+'. That’s a '+Math.abs(change).toFixed(1)+'% '+(change<0?'drop':'rise')+'.';
      context='The index gives more weight to foods that take up more of Americans’ grocery spending. Your bill depends on which foods you buy, how much you buy and what your store charges.';
      checkout=checkoutDetails(baseline[0],last[0],ratio);
    }
    let pairChart;
    if(yearly) {
      const vals = new Map(usable);

      const current = picked ? last : [...usable].reverse().find(([key])=>vals.has((Number(key.slice(0,4))-1)+key.slice(4)));
      if(current) {
        const priorKey = picked ? baseline[0] : (Number(current[0].slice(0,4))-1)+current[0].slice(4);
        const delta = (current[1]/vals.get(priorKey)-1)*100;
        answer = 'In '+date(current[0])+', U.S. groceries cost '+Math.abs(delta).toFixed(1)+'% '+(delta<0?'less':'more')+' than in '+date(priorKey)+'.';

        const gapKey=(Number(last[0].slice(0,4))-1)+last[0].slice(4), gapNote=String(series.notes?.[gapKey]||'').replace(/\.$/,'');
        const why=!picked&&current[0]!==last[0]?'The latest reading is for '+date(last[0])+'. '+(vals.has(gapKey)?'':'There is no '+date(gapKey)+' reading'+(gapNote?': '+gapNote[0].toLowerCase()+gapNote.slice(1):'')+'. ')+
          'So the latest change over twelve months runs from '+date(priorKey)+' to '+date(current[0])+'.':'';
        context = (why?why+' ':'')+'A smaller increase can still leave your weekly shop more expensive.'+(why||picked?'':' The longer trend is under Over time.');

        pairChart = {kind:'bars',title:'What $100 of groceries cost',values:[[date(priorKey),100],[date(current[0]),100*current[1]/vals.get(priorKey)]],format:'dollars2',measure:'cpi-groceries.change',
          when:date(priorKey)+' and '+date(current[0]),note:'Each bar is one month’s U.S. average price level.'+(picked?'':' The two months are one year apart.')};
      }
    }
    const result=basic(answer,context,{kind:'line',title:'Cost of a '+dollars(100)+' basket over time',values:history,money:true},'Each month’s U.S. price index is divided by its '+date(baseline[0])+' value and multiplied by 100. Breaks mark unavailable months. These are national prices before seasonal adjustment.',series.source,series.sourceUrl,['food-year','burden','gas','prices'].filter(x=>x!==(yearly?'food-year':id==='cpi-gas'?'gas':id==='cpi-all'?'prices':'groceries')).slice(0,3),id);
    if(checkout)result.checkout=checkout;
    if(pairChart)result.pairChart=pairChart;
    return result;
  }


  function payAndPrices(sel={}) {
    const span=payPriceSpan(sel);

    const story=prices('cpi-all',false,'',span?{...sel,periodFrom:span.start,periodTo:span.end}:sel), M=window.ATLAS_MEASURES;
    const pay=window.ATLAS_SERIES?.checkoutSeries?.find(s=>s.id==='hourly-pay'), cpi=window.ATLAS_SERIES?.series.find(s=>s.id==='cpi-all');
    if(!span||!pay||!cpi)return story;
    const at=(s,k)=>new Map(s.observations).get(k);
    const payRatio=at(pay,span.end)/at(pay,span.start), priceRatio=at(cpi,span.end)/at(cpi,span.start);
    if(![payRatio,priceRatio].every(Number.isFinite))return story;
    const gain=100*(payRatio/priceRatio-1), month=k=>M.periodPhrase('cpi-all.series',{view:'desk',desk:'cpi-all',start:k,end:k});
    story.answer='An hour of average private-sector pay bought about '+Math.abs(gain).toFixed(1)+'% '+(gain<0?'less':'more')+' in goods and services in '+month(span.end)+' than in '+month(span.start)+'.';
    story.context='Pay is the average hourly pay on private payrolls, before taxes. Prices are U.S. averages for the same mix of goods and services.';
    story.pairChart={kind:'bars',title:'Rise in hourly pay and in consumer prices',format:'pct',measure:'monthly-buying-power.change',selection:{priceId:'cpi-all',start:span.start,end:span.end},
      values:[['Average hourly pay',100*(payRatio-1)],['Consumer prices',100*(priceRatio-1)]],
      note:'Both changes run between the same two months and are '+M.dollarPhrase('hourly-pay.change')+'.'};
    return story;
  }

  function rentAndPrices(sel={}) {
    const story=prices('cpi-rent',false,'',sel), M=window.ATLAS_MEASURES;
    const rent=window.ATLAS_SERIES?.series.find(s=>s.id==='cpi-rent'), all=window.ATLAS_SERIES?.series.find(s=>s.id==='cpi-all');
    if(!rent||!all)return story;

    const both=chosenMonths(sel,rent.observations)&&chosenMonths(sel,all.observations);
    const start=both?both.start:(rent.observations.find(([k,v])=>k==='2019-01'&&Number.isFinite(v))||rent.observations.find(([,v])=>Number.isFinite(v)))?.[0];
    const base=s=>new Map(s.observations).get(start);
    const line=s=>s.observations.filter(([k])=>k>=start&&(!both||k<=both.end)).map(([k,v])=>[k,Number.isFinite(v)?100*v/base(s):null]);
    const r=line(rent), a=line(all), rEnd=r.filter(([,v])=>Number.isFinite(v)).at(-1), aEnd=a.filter(([,v])=>Number.isFinite(v)).at(-1);
    if(!rEnd||!aEnd||!Number.isFinite(base(all)))return story;
    const month=k=>M.periodPhrase('cpi-rent.series',{view:'desk',desk:'cpi-rent',start:k,end:k});
    story.answer='Rent that cost $100 in '+month(start)+' cost about '+dollars(rEnd[1])+' in '+month(rEnd[0])+', at U.S. average prices.';
    story.context='All consumer prices rose to about '+dollars(aEnd[1])+'.';
    story.chart={kind:'line',answerLine:true,money:true,title:'Rent and all consumer prices, both from $100',measure:'cpi-rent.basket100',
      lines:[{label:'Rent',series:r},{label:'All items',series:a}],values:[['Rent',rEnd[1]],['All items',aEnd[1]]],
      note:'Both lines are '+M.dollarPhrase('cpi-rent.basket100')+'. The rent index includes tenants who did not move.'};
    return story;
  }


  function payPriceSpan(sel={}) {
    const pay=window.ATLAS_SERIES?.checkoutSeries?.find(s=>s.id==='hourly-pay'), cpi=window.ATLAS_SERIES?.series.find(s=>s.id==='cpi-all');
    if(!pay||!cpi)return null;
    const p=new Map(pay.observations), both=cpi.observations.filter(([k,v])=>Number.isFinite(v)&&Number.isFinite(p.get(k)));
    const picked=chosenMonths(sel,both);
    if(picked)return picked;
    const start=(both.find(([k])=>k==='2019-01')||both[0])?.[0], end=both.at(-1)?.[0];
    return start&&end?{start,end}:null;
  }
  const stories = {

    groceries:['Prices and food','What does a week of groceries cost {where}?',()=>prices('cpi-groceries')],
    'food-year':['Prices and food','Did groceries get cheaper over the past year?',({selection}={})=>prices('cpi-groceries',true,'',selection||{})],
    gas:['Prices and food','What happened to the cost of gas?',()=>prices('cpi-gas')],
    prices:['Prices and food','How did prices change overall?',({selection}={})=>payAndPrices(selection||{})],
    'rent-prices':['Housing','How much did rents rise?',({selection}={})=>rentAndPrices(selection||{})],

    burden:['Prices and food','Out of each $100 of income before taxes, how much went to food?',({selection}={})=>{
      const food=window.ATLAS_FOOD_BUDGETS, year=food.years.at(-1), spending=selection?.foodDenominator==='spending';
      const rows=food.table.rows.filter(r=>r[0]===year && r[1]==='All food'), first=rows[0], last=rows.at(-1), col=spending?6:7;
      const per=spending?'For every $100 spent in '+year:'For every $100 of income before taxes in '+year;
      return {...basic(per+', the lowest-income fifth spent about '+dollars(first[col])+' on food. The highest-income fifth spent about '+dollars(last[col])+'.',
        'Food includes groceries and meals out. The highest fifth spent more dollars on food, but those dollars were a smaller part of its '+(spending?'spending.':'income.'),
        bars(spending?'Food spending per $100 of total spending':'Food spending per $100 of before-tax income',rows.map(r=>[r[2],r[col]]),'dollars1'),food.table.method,food.table.source,food.table.sourceUrl,['food-budget-shares','income-prices','housing'],food.table.id),
        filters:[{key:'foodDenominator',label:'Divide food spending by',options:[['income','Income before taxes'],['spending','Total spending']],value:spending?'spending':'income'}]};
    }],


    housing:['Housing','How hard does rent hit renters {where?}?',({place,geo})=>{
      const m=window.ATLAS_SERIES?.placeMetric, v=geo?.value;
      if(!window.ATLAS_INVESTIGATIONS?.reliableRent(geo))return {answer:'There is no reliable rent estimate for '+place.name+' in this snapshot.',context:'Choose the surrounding state or another county to see its own estimate.',follow:['burden','income'],desk:'place'};
      const where=place.id==='US'?'the United States':place.name;
      const severe=window.ATLAS_PLACE_TOPIC_READINGS?.severeRent(place.id);


      const receipts=window.ATLAS_RENT_RECEIPTS, groups=[['under50','Under $50,000'],['3','$50,000 to $74,999'],['4','$75,000 or more']].map(([band,label])=>[label,receipts.get(place,band),band]);
      const shown=groups.filter(([,r])=>r?.displayable);
      const bands=shown.length>1?{kind:'bars',title:'Paying at least 30% on rent and utilities, by income',measure:'local-rent-bands.share30',selection:{band:'groups'},
        values:shown.map(([label,r])=>[label,receipts.share(r.estimate)]),margins:shown.map(([,r])=>r.estimate.moe),format:'in100',

        note:'Each bar is an estimate made from five years of survey responses. The income groups are in '+window.ATLAS_MEASURES.recordFor('local-rent-bands.share30').period({}).end+' dollars.',
        links:shown.map(([label,r,band])=>({desk:'local-rent-bands',rentBand:band,label:label+': '+r.estimate.num.toLocaleString('en-US')+' of '+r.estimate.den.toLocaleString('en-US')+' households'}))}:null;

      const missingWords=['no other income group','the other income group','the other two income groups'][groups.length-shown.length]||'the other income groups';
      const lone=shown.length===1?['Among renter households earning '+shown[0][0].replace(/^Under/,'under')+', about '+Math.floor(receipts.share(shown[0][1].estimate)+.5)+' in 100 spent at least 30% of income on rent and utilities.',
        'The survey has no reliable figure for '+missingWords+'.']:[];
      return {...basic('About '+Math.round(v)+' in every 100 eligible renter households in '+where+' spent at least 30% of income on rent and utilities.',
        'The survey counts renters who paid cash rent and reported enough information to calculate the share.',
        null,m.description+' '+(Number.isFinite(geo.moe)?'90% confidence range: plus or minus '+geo.moe.toFixed(1)+' percentage points. ':'')+m.geographyNote,'U.S. Census Bureau · American Community Survey',m.sourceUrl,['renters-kids','service','burden'],'place'),
        bands,margin:Number.isFinite(geo.moe)?{value:v,moe:geo.moe,unit:'points'}:null,...(lone.length?{points:lone}:{}),

        breakdownExtra:'<p>'+count(geo.numerator)+' of '+count(geo.denominator)+' eligible renter households spent at least 30% of their income on rent and utilities during '+m.year+'.'+(severe?.usable?' '+(t=>t[0].toUpperCase()+t.slice(1))(window.ATLAS_MEASURES.aboutShare(severe.pct,false,true))+' eligible renter households spent 50% or more of their income on rent and utilities.':'')+'</p>'};
    }],
    wealth:['Wealth & opportunity','Were millennials richer than boomers?',()=>{
      const [boomers,younger]=generationWealth;
      const desk='wealth-generations';
      return {


        ...basic('Averages favored millennials and adult Gen Z over boomers, but a separate study found the early-millennial family in the middle had about '+age35Less()+'% less.',

          'The middle-family figure is for '+lowerFirst(window.ATLAS_MEASURES.peoplePhrase('age35-study.median'))+' '+(/measured at age \d+/.exec(window.ATLAS_MEASURES.periodPhrase('age35-study.median'))||[''])[0]+', not the households '+(/about age \d+/.exec(window.ATLAS_MEASURES.peoplePhrase('wealth-generations.mean'))||[''])[0]+' behind the averages. A few very wealthy families can lift an average without lifting the family in the middle.',
          bars('Average household wealth (St. Louis Fed)',generationWealth.map(({group,mean})=>[group==='Millennials + Gen Z'?'Millennials and adult Gen Z':group,mean]),'money'),
          'Net worth is what a household owns minus what it owes. The St. Louis Fed divided each group’s total net worth by its household count and used the consumer price index to express the result in 2024 dollars. It compared the third quarter of 1989 with the fourth quarter of 2024, when the reference person in each group averaged about 34. The shares use all U.S. household wealth and all U.S. households in the respective quarters.',
          'Federal Reserve Bank of St. Louis',article,['middle','service','stocks'],desk),


        answerExtra:'<p class="next-fact">All U.S. households averaged about '+dollars(Math.round(boomers.mean*boomers.householdShare/boomers.wealthShare/1000)*1000)+' in '+boomers.quarter.slice(0,4)+' and '+
          dollars(Math.round(younger.mean*younger.householdShare/younger.wealthShare/1000)*1000)+' in '+younger.quarter.slice(0,4)+', so the younger group’s higher average was a smaller slice of all wealth.</p>',
        cards:[{title:'What did the separate study find at age 35?',measure:'age35-study.median',desk:'age35-study',
          body:'The early-millennial family in the middle had about '+dollars(age35Wealth[1].median)+' at 35, against '+dollars(age35Wealth[0].median)+' for the late-boomer family, after inflation. Near the top, at the 90th percentile, early millennials had more.'},
          {title:'How much of all U.S. household wealth did they hold?',
          body:'In 1989, boomers held $'+boomers.wealthShare.toFixed(2)+' of every $100 in U.S. household wealth and made up '+boomers.householdShare+'% of households. In 2024, the younger group held $'+younger.wealthShare.toFixed(2)+' of every $100 and made up '+younger.householdShare+'% of households.',desk}],
        tableRows:generationWealth.map(({group,quarter,mean,wealthShare,householdShare})=>[group,quarter,mean,wealthShare,householdShare])
      };
    }],
    middle:['Wealth & opportunity','What did the family in the middle have?',()=>{
      const [boomers,millennials]=age35Wealth;

      const less=Math.round(100*(1-millennials.median/boomers.median)), more=Math.round(100*(millennials.p90/boomers.p90-1));
      return {
        ...basic('In one study, the early-millennial household in the middle had about '+less+'% less wealth at age 35 than the late-boomer household.',
          'Near the top, at the 90th percentile, early millennials had about '+more+'% more. The middle household is the one halfway along a line from least to most wealth. Both amounts are adjusted for inflation.',
          {kind:'bars',title:'Net worth at age 35, one study',values:[['Middle · late boomers',boomers.median],['Middle · early millennials',millennials.median],['90th percentile · late boomers',boomers.p90],['90th percentile · early millennials',millennials.p90]],format:'money',
            note:'One study’s result. The two groups were measured at the same age.'},
          'The study compared Americans born in 1957–64 with those born in 1980–84. Table 2 reports the median and Table 4 reports the 90th percentile. The authors’ text and tables label the dollar base differently. The percentage gap within this study is comparable. Younger millennials and older boomers fall outside these two birth groups.',
          'Gruijters, Van Winkle & Fasang · authors’ study','https://api.repository.cam.ac.uk/server/api/core/bitstreams/c7b25f80-fbae-4d44-a7a0-7cdff82a88fe/content',['age-history','service','wealth'],'age35-study'),
        tableRows:age35Wealth.map(({group,median,p90,negativePct,serviceOwnersPct})=>[group,median,p90,negativePct,serviceOwnersPct]),
        born:age35Wealth.map(row=>row.born)
      };
    }],

    service:['Wealth & opportunity','How often did people in service jobs own a home at 35?',()=>{
      const [boomers,millennials]=age35Wealth, gap=boomers.serviceOwnersPct-millennials.serviceOwnersPct;
      return basic('At 35, '+gap+' fewer in every 100 early millennials on low-skilled service career paths owned a home than late boomers on similar paths.',
        'The researchers grouped people in the two birth cohorts by their work histories. Owning a home does not show who could get a loan, who wanted to buy, or why the rates differ.',
        bars('Homeowners per 100 people on these career paths',[['Late boomers',boomers.serviceOwnersPct],['Early millennials',millennials.serviceOwnersPct]],'per100'),'Researchers compared two U.S. birth cohorts (1957–64 and 1980–84) and grouped people by their work histories. This comparison alone cannot tell us which change caused the gap.','University of Cambridge · study summary',study,['middle','housing','mobility'],'age35-study');
    }],
    stocks:['Wealth & opportunity','Who benefits when stocks go up?',()=>{
      const own=[['Lower-income half',31],['Next 40%',77],['Highest tenth',97]], times=own[2][1]/own[0][1];
      const record=window.ATLAS_MEASURES;
      return {...basic('In '+record.periodPhrase('stock-ownership.share')+', families in the highest-income tenth were about '+(['','one','two','three','four','five'][Math.round(times)]||Math.round(times))+' times as likely to own stocks as families in the lower-income half.',
      'Stock held in retirement accounts counts, too. Owning stock is not the same as gaining from it. The next chart shows the change in holdings for families that held stocks.',
      bars('Families owning publicly traded stocks per 100 in each income group',own,'per100'),
      'The Fed ranks U.S. families by usual income. Stock ownership includes direct and indirect holdings. The change compares average balances among stockholders in two surveys. Purchases, sales and changes in who owned stocks can affect that average.','Federal Reserve · 2025 Survey of Consumer Finances, Box 3',scf,['wealth','middle','income'],'stock-ownership'),

      cards:[{title:'How much did stockholders’ holdings change?',measure:'stock-ownership.holdings-change',
        body:'Among families that held stocks, average holdings rose more in the highest tenth than in the lower-income half. Balances also move with purchases and sales, so this is not a measure of investment gains.',
        chart:{kind:'bars',title:'Change in average stock holdings among stockholders, '+record.periodPhrase('stock-ownership.holdings-change')+', '+record.dollarPhrase('stock-ownership.holdings-change'),
          values:[['Highest tenth',stockGains.top],['Lower-income half',stockGains.lower]],format:'money'}}],stockGains};
    }],
    mobility:['Wealth & opportunity','How often did children from low-income families reach the top?',()=>{
      const result=basic('In one U.S. study, about 4 in 100 children who started in the lowest-income fifth around Charlotte reached the highest fifth as adults. Around San Jose, about 13 in 100 did.','Where someone grew up mattered. These numbers describe historical groups of children. They cannot predict one child’s future.',bars('Reached the top income fifth as adults',[['Charlotte area',4.4],['San Jose area',12.9]],'pct'),'2014 study based on linked tax records. These are commuting areas and the family measure is parents’ income. Parents’ savings, debts and property are a different question.','Opportunity Insights · geography of mobility',opportunity,['service','income','housing'],'mobility-study');


      return result;
    }],

    fed:['The Fed','The Fed held rates steady. What does that mean for my bills?',()=>({...basic('A fixed-rate mortgage payment does not change after this decision, but the rate on a new or variable-rate loan can.','The Fed kept its main interest rate where it was in October 2026. Grocery stores and gas stations still set their own prices.',
      {html:'<figcaption><span class="figure-title">Three kinds of borrowing</span></figcaption><dl class="cases">'+[
        ['An existing fixed-rate mortgage','The monthly payment of principal and interest stays the same.'],
        ['Variable-rate debt, such as credit cards','The rate can move when the Fed changes its rate. This time it did not.'],
        ['A new loan','The lender sets the rate. The Fed’s rate is one influence.']].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>',measure:'fed.target-range',note:'One decision.'},'On October 28 the committee left its target at 3.75%–4%. The target concerns overnight borrowing by banks. It does not set retail prices or guarantee a specific loan rate.','Federal Reserve · October 28, 2026 statement',fed,['food-year','gas','housing'],null),breakdownExtra:'<p>To find out what happened at checkout, look at prices people paid.</p>'})],
    income:['Pay & income','How much money does the middle household bring in?',({place={id:'US',name:'United States'},selection={}}={})=>{

      const shown=Number(window.ATLAS_MEASURES.chosen(selection||{}).shown), data=window.ATLAS_PLACE_INCOME, at=data.years.includes(shown)?data.years.indexOf(shown):data.years.length-1;
      const r=data.places[place.id]?.[at], year=data.years[at];

      const scope=[place.name,year,window.ATLAS_MEASURES.dollarPhrase('place-income.median',{incomeYear:year})].join(' · '), follow=['renters-kids','housing','burden'];
      if(!Number.isFinite(r?.[0]))return {scope,placeSpecific:true,answer:'Census has no income estimate on these boundaries for '+place.name+' in '+year+'.',context:'Select a different county or the surrounding state.',follow,desk:'place-income',source:'U.S. Census Bureau · SAIPE',url:data.sourceUrl};
      const where=place.id==='US'?'the United States':place.name, M=window.ATLAS_MEASURES;

      const kind=place.id==='US'?'nation':String(place.id).length===2?'state':'county';
      const rows=[kind==='county'?place.id:null,kind!=='nation'?String(place.id).slice(0,2):null,'US'].filter(Boolean)
        .map(id=>[id,data.places[id]?.[at]]).filter(([,x])=>Number.isFinite(x?.[0]));
      const chart=rows.length>1?{...bars('Median household income',rows.map(([id,x])=>[M.pinPhrase({id},id.length===5?'short':'name'),x[0]]),'money'),
        margins:rows.map(([,x])=>(x[2]-x[1])/2),places:true}:null;

      const poor=Number.isFinite(r[3])&&Number.isFinite(r[6])?{title:'A separate question: how many people were poor '+M.pinPhrase(place,'title')+'?',
        body:'In '+year+', '+r[3]+'% of people and '+r[6]+'% of children under 18 '+M.pinPhrase(place,'in')+' lived below the official poverty line. These rates count people, not households.',
        chart:{...bars('People below the official poverty line, per 100 in each group',[['All people',r[3]],['Children under 18',r[6]]],'pct'),margins:[Number(((r[5]-r[4])/2).toFixed(2)),Number(((r[8]-r[7])/2).toFixed(2))],outOf100:true},desk:'place-income'}:null;
      return {...basic('In '+where+', half of households had less than '+dollars(r[0])+' in annual income before taxes in '+year+'. Half had more.',
        'A household can include several paychecks, retirement income or no income at all.'+(poor?' The next section answers a separate question: how many people lived below the poverty line.':''),
        chart,'Census combines survey and administrative records for annual local estimates. The 90% range for that middle income is '+dollars(r[1])+' to '+dollars(r[2])+'. The data table gives the ranges for poverty, too.','U.S. Census Bureau · Small Area Income and Poverty Estimates',data.sourceUrl,follow,'place-income'),scope,placeSpecific:true,cards:poor?[poor]:[],

        margin:Number.isFinite(r[1])&&Number.isFinite(r[2])?{value:r[0],moe:Math.round((r[2]-r[1])/2),unit:'$'}:null};
    }]
  };
  stories['renters-kids']=['Pay & income','What do renter households with children bring in?',()=>{
    const cube=window.ATLAS_SURVEYS.incomeCube;
    const family=cube.cells['*/2/1'], other=cube.cells['*/2/0'], year=cube.year;
    return {scope:['United States','renter households',year+' income',window.ATLAS_MEASURES.dollarPhrase('asec-cross.median-income')].join(' · '),...basic('Among U.S. renter households with children under 18, the middle household had about '+dollars(family[0])+' in total household income before taxes in '+year+'.',


      'Households with children have more people to support from that income. Below $40,000, an example cutoff: about '+Math.round(family[2])+' in 100 with children and '+Math.round(other[2])+' in 100 without. You can change the household type or region in the data table.',bars('Median yearly household income · renters',[['With children',family[0]],['Without children',other[0]]],'money'),'Weighted household records from the '+(year+1)+' Census income supplement. Income refers to '+year+'. Children and housing status describe the household at interview. This compares two groups of renters with different circumstances.','U.S. Census Bureau · CPS ASEC',window.ATLAS_SURVEYS.tables[0].sourceUrl,['housing','burden','income'],'asec-cross')};
  }];
  stories['age-history']=['Wealth & opportunity','What changed for families in their thirties?',()=>{
    const t=window.ATLAS_SURVEYS.tables.find(s=>s.id==='scf-age35-history');
    const first=t.rows[0],last=t.rows.at(-1), more=Math.round(100*(last[1]/first[1]-1));
    const column=i=>t.rows.map(r=>[r[0],r[i]]);


    const chart={kind:'dots',title:'Net worth by survey year',measure:t.id+'.table',format:'money',
      panels:[{label:'Middle family (median)',values:column(1),format:'money'},{label:'90th percentile',values:column(2),format:'money'}],
      values:[...column(1),...column(2)],note:'Each dot is one survey of different families, so the dots are not joined.'};
    const owners=column(4), fell=owners.at(-1)[1]<owners[0][1];

    const drops=t.rows.slice(1).map((r,i)=>[t.rows[i][0],r[0],100*(1-r[1]/t.rows[i][1])]), drop=drops.reduce((m,d)=>d[2]>m[2]?d:m);
    return {...basic('The middle family in its thirties had about '+Math.abs(more)+'% '+(more<0?'less':'more')+' wealth in '+last[0]+' than in '+first[0]+', after inflation.',
      'The 90th percentile is the family with more wealth than 90 in 100 families of the same age. '+(drop[2]>0?'Between '+drop[0]+' and '+drop[1]+', the middle family’s wealth fell by about '+Math.round(drop[2])+'%.':''),
      chart,t.method,t.source,t.sourceUrl,['top-wealth','middle','housing'],t.id),
      cards:[{title:'How common was owning a home?',measure:t.id+'.table',
        body:'About '+Math.round(owners[0][1])+' in 100 families in their thirties owned their home in '+first[0]+', and about '+Math.round(owners.at(-1)[1])+' in 100 in '+last[0]+'. Ownership was '+(fell?'lower':'higher')+' at the end even as the middle family’s wealth was higher.',
        chart:{kind:'dots',title:'Owned their home, families aged 30–39, by survey year',panels:[{label:'Owned their home',values:owners,format:'pct'}]}}]};
  }];
  stories['top-wealth']=['Wealth & opportunity','How much did the richest tenth own?',()=>{
    const t=window.ATLAS_SURVEYS.tables.find(s=>s.id==='scf-age35-history'),a=t.rows[0],b=t.rows.at(-1);

    return basic('Out of every $100 in wealth held by families in their thirties, the richest tenth held about $'+Math.round(b[6])+' in '+b[0]+'.',
      'Families are ranked separately in each year, so the richest tenth is not the same families each time.',
      {kind:'bars',title:'Each $100 of net worth: wealthiest tenth · other nine-tenths',values:[[a[0],a[6]],[b[0],b[6]]],format:'dollars0',outOf100:true,rest:true,
        note:'Each bar is $100 of one survey year’s wealth. The filled part is the wealthiest tenth’s share. The rest is the other nine-tenths’ share.'},
      t.method,t.source,t.sourceUrl,['age-history','service','middle'],t.id);
  }];


  stories['family-wealth']=['Wealth & opportunity','Does having wealthy parents change your starting point?',()=>({...basic('On average, adults whose parents ranked ten places higher in wealth ranked about four places higher themselves by middle age.',
    'Each generation is ranked on its own line of 100 families, from least to most wealth. In the table, each row adds to about 100. Grandparents’ wealth also helped predict where adults ended up. The link describes these families and cannot predict one person’s outcome.',
    window.ATLAS_DISTRIBUTIONS?.transitionTable?{html:window.ATLAS_DISTRIBUTIONS.transitionTable(null),measure:'psid-parent-wealth-mobility.table',snapshot:false}:null,
    'A national study used the Panel Study of Income Dynamics to link parents, children and grandparents. The researchers compared the generations at similar ages. This association cannot predict an individual outcome. The place-based study linked below looks at parents’ income.','Pfeffer & Killewald · multigenerational wealth study','https://pmc.ncbi.nlm.nih.gov/articles/PMC6296851/',['mobility','top-wealth','housing'],null)})];
  stories['income-prices']=['Prices and food','Did prices rise faster for lower-income families?',({selection}={})=>{
    const groups=window.ATLAS_SERIES.incomePrices||[];
    const low=groups.find(s=>s.id==='income-q1'),high=groups.find(s=>s.id==='income-q5');
    if(!low||!high)return {answer:'The historical income-group price estimates are unavailable in this snapshot.',follow:['burden','groceries']};
    const hs=new Map(high.observations);

    const [from,to]=window.ATLAS_INVESTIGATIONS.rateSpan(selection||{});
    const pairs=low.observations.filter(([k,v])=>Number.isFinite(v)&&Number.isFinite(hs.get(k))&&+k>=from&&+k<=to);
    const hits=pairs.filter(([k,v])=>v>hs.get(k)).length;
    const [last,lv]=pairs.at(-1);

    const gap=([k,v])=>Math.round(10*(v-hs.get(k)))/10, ties=pairs.filter(p=>gap(p)===0).length, lower=pairs.length-hits-ties;
    const years=n=>n+(n===1?' year':' years');
    const other='The highest fifth’s prices rose faster in '+years(lower)+(ties?', and the two rose by the same amount in '+years(ties):'')+'.';
    const result=basic('In '+hits+' of the '+pairs.length+' years from '+pairs[0][0]+' to '+last+', prices rose faster for the lowest-income fifth than for the highest-income fifth.',other,
      {kind:'columns',title:'Lowest fifth’s yearly price increase minus the highest fifth’s',values:pairs.map(p=>[p[0],gap(p)]),format:'points1',
        note:'Above the line, prices rose faster for the lowest fifth. A dot on the line marks a year when both rose by the same amount.'},'BLS research estimates for urban households grouped by income adjusted for household size. We compare the published annual averages of 12-month changes at their published precision. This covers all purchases, including housing.','Bureau of Labor Statistics · income-group study',low.sourceUrl,['burden','groceries','housing'],'inflation-fifths');
    return {...result,breakdownExtra:'<p>The two groups spend their money differently, so the same prices can rise by different amounts for each.</p>',sources:[{label:'BLS monthly research indexes through December 2025',url:'https://www.bls.gov/cpi/research-series/r-cpi-i.htm'}]};
  }];
  stories['oct-prices']=['Prices and food','What did the October report mean at checkout?',({selection}={})=>{
    const story=prices('cpi-groceries',false,'2026-10',selection||{});
    const series=window.ATLAS_SERIES?.series.find(s=>s.id==='cpi-groceries'), M=window.ATLAS_MEASURES;

    const span=M?.recordFor('cpi-groceries.change')?.period({...(selection||{}),view:'story',story:'oct-prices'});
    const months=new Map(series?.observations||[]), a=months.get(span?.start), b=months.get(span?.end);
    if(span&&Number.isFinite(a)&&Number.isFinite(b)){
      const change=100*(b/a-1), word=Math.abs(change)<0.05?'stayed about the same':(change<0?'fell ':'rose ')+Math.abs(change).toFixed(1)+'%';
      story.answer='U.S. grocery prices '+word+' from '+M.periodPhrase('cpi-groceries.series',{view:'desk',desk:'cpi-groceries',start:span.start,end:span.start})+' to '+M.periodPhrase('cpi-groceries.series',{view:'desk',desk:'cpi-groceries',start:span.end,end:span.end})+'.';

      const adjusted=/^unadjusted|^not seasonally/i.test(series.seasonalAdjustment||'')?'This price index is not seasonally adjusted.':/seasonally adjusted/i.test(series.seasonalAdjustment||'')?'This price index is seasonally adjusted.':'';
      story.context=[adjusted,'A change from one month to the next can reflect the usual seasonal pattern of food prices.'].filter(Boolean).join(' ');
    }
    if(series && !Number.isFinite(months.get('2025-10'))){
      story.context+=' The October 2025 reading is missing, so September is the latest month in this report that we can compare with a year earlier.';
    }

    const eggs=window.ATLAS_SERIES?.checkoutSeries?.find(s=>s.id==='retail-eggs');
    const egg=(eggs?.observations||[]).filter(([m,n])=>m<='2026-10'&&Number.isFinite(n));
    if(egg.length>2){
      const first=egg[0], last=egg.at(-1), peak=egg.reduce((h,r)=>r[1]>h[1]?r:h);
      story.pairChart={kind:'bars',title:'Large Grade A eggs, price per dozen',format:'dollars2',measure:'retail-eggs.series',where:'U.S. city average',
        when:M.periodPhrase('retail-eggs.series',{view:'desk',desk:'retail-eggs',start:first[0],end:last[0]}),
        values:[[date(first[0])+' · first month',first[1]],[date(peak[0])+' · highest',peak[1]],[date(last[0])+' · latest',last[1]]],
        note:'Each bar is one month’s average shelf price, '+M.dollarPhrase('retail-eggs.series')+'.'};
    }
    return {...story,follow:['food-year','burden','gas']};
  }];
  const baseWealth=stories.wealth[2];stories.wealth[2]=()=>({...baseWealth(),follow:['middle','age-history','service']});
  const security = id=>window.ATLAS_FAMILY_SECURITY.find(t=>t.id===id);
  stories['retirement-income']=['Pay & income','How much do older households rely on Social Security?',()=>{
    const t=security('social-security-income'),older=t.rows.find(r=>r[0]==='Reference person 65 or older');
    return basic('In about '+Math.round(older[3])+' out of every 100 older U.S. households with income, Social Security supplied at least half of the money coming in during '+t.year+'.',
      'The group includes households whose reference person was 65 or older and whose pre-tax money income was positive. Benefits received by anyone in the household count.',

      {kind:'strip',title:'Social Security as a share of household income',values:[['Half or more from Social Security',older[3]],['Some, but under half',Number((older[2]-older[3]).toFixed(2))],['No Social Security',Number((100-older[2]).toFixed(2))]],
        note:'Each part is a share of the same older households with income.'},t.method,t.source,t.sourceUrl,['income','wealth-cash','housing'],t.id);
  }];
  stories['child-poverty']=['Work & financial security','How many children were poor even with a full-time worker at home?',()=>{
    const t=security('child-poverty-work'),[all,withWorker,withoutWorker]=t.rows;


    const reverse={title:'A different question: of children living with a full-time worker, how many were poor?',
      body:'About '+Math.round(withWorker[4])+' in 100 children who lived with an adult working full time all year were poor in '+t.year+'. Among other children, about '+Math.round(withoutWorker[4])+' in 100 were poor. Each rate divides by a different group of children.',
      chart:{...bars('Children below the poverty line, per 100 children in each group',[['With a full-time, year-round worker',withWorker[4]],['Without one',withoutWorker[4]]],'pct'),outOf100:true}};
    return {...basic('Of the '+(all[2]/1e6).toFixed(1)+' million U.S. children below the official poverty line in '+t.year+', about '+(withWorker[2]/1e6).toFixed(1)+' million lived with an adult who worked full time all year.',

      'Adults and children were grouped by who lived together when surveyed.',
      {kind:'strip',title:'Poor children, by whether an adult at home worked full time all year',values:[['Lived with a full-time, year-round worker',withWorker[5]],['Did not',withoutWorker[5]]],
        note:'Each part is a share of the same poor children.'},t.method,t.source,t.sourceUrl,['worker-insurance','renters-kids','burden'],t.id),cards:[reverse]};
  }];
  stories['worker-insurance']=['Work & financial security','Does working full time mean you have health insurance?',()=>{
    const t=security('insurance-employer-size'),[all]=t.rows;
    return basic('About '+(all[2]/1e6).toFixed(1)+' million private-sector employees aged 19–64 worked full time all year in '+t.year+' and had no health insurance all year.',
      'Coverage from any source counts as insurance, such as a spouse’s plan or a public program.',


      {...bars('Workers uninsured all year, by employer size',[[all[0]+', for comparison',all[3]],...t.rows.slice(1).map(r=>[r[0],r[3]])],'pct'),
        note:'These bars use '+t.rows.slice(1).map(r=>r[0].toLowerCase()).join(', ').replace(/, ([^,]*)$/,' and $1')+'. The map’s '+window.ATLAS_MEASURES.recordFor('worker-insurance-offers.under50')?.source?.short+' figures use '+['worker-insurance-offers.under50','worker-insurance-offers.fifty-plus'].map(id=>(window.ATLAS_MEASURES.peoplePhrase(id,{},'short')||'').split(' · ')[1]).join(' and ')+'.'},
      t.method,t.source,t.sourceUrl,['child-poverty','income','wealth-cash'],t.id);
  }];
  stories['wealth-cash']=['Work & financial security','Can a family own a lot and still have little money in the bank?',()=>{
    const t=security('wealth-and-cash'),group=t.rows.find(r=>r[0]==='Net worth at least $100,000'),all=t.rows.find(r=>r[0]==='All families');

    const ratio=group[3]/all[3], words=ratio>=.5&&ratio<.6?'a little over half':ratio>=.4&&ratio<.5?'a little under half':'about '+ratio.toFixed(1)+' times';
    return basic('Yes: in '+t.year+', families worth at least $100,000 were '+words+' as likely as all families to have under $5,000 in the bank.',
      'Money in the bank means checking, savings and similar accounts. The $5,000 line is an example cutoff, not an official measure. Home equity or retirement savings can make a family look well-off while cash is short.',
      bars('Families with under $5,000 in checking, savings and similar accounts, per 100',[['Worth at least $100,000',Math.round(group[3])],['All families',Math.round(all[3])]],'per100'),
      t.method,t.source,t.sourceUrl,['age-history','top-wealth','housing'],t.id);
  }];


  const news=[
    {id:'cpi-2026-10',date:'Nov 10, 2026',source:'Bureau of Labor Statistics',title:'The October price report is out. What happened to grocery bills?',
      claim:'The October release measures changes in consumer prices. Its grocery series tracks the same mix of food bought for home.',
      period:'October 2026',population:'U.S. urban consumers',measure:'cpi-groceries',story:'oct-prices',url:'https://www.bls.gov/news.release/archives/cpi_11102026.htm'},
    {id:'fomc-2026-10',date:'Oct 28, 2026',source:'Federal Reserve',title:'The Fed held rates steady. What changes for a household?',
      claim:'The committee kept its target interest rate unchanged.',period:'October 28, 2026',population:'U.S. monetary policy',measure:'policy-decision',story:'fed',url:fed},
    {id:'scf-2025',date:'Oct 2026',source:'Federal Reserve',title:'The new family wealth survey shows what households own and owe.',
      claim:'The survey reports family assets and debts. The answer depends on which families and which part of wealth you mean.',
      period:'2025 survey',population:'U.S. families',measure:'scf-wealth-2025',choices:['age-history','top-wealth','wealth-cash'],table:'scf-wealth-2025',url:'https://www.federalreserve.gov/publications/files/scf26.pdf'}
  ];
  window.ATLAS_STORIES={stories,news,date,dollars,count,payPriceSpan,chosenMonths};
})();
