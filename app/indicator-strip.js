(() => {
  'use strict';
  const finite = Number.isFinite;
  const percent = n => (n > 0 ? '+' : '') + Number(n.toFixed(1)) + '%';
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const validPay = r => r && finite(r.value) && r.value > 0 && finite(r.moe) && r.moe <= .3 * r.value;
  const normalize = p => p && p.id ? p : {id:'US',kind:'nation',name:'United States'};
  const localName = p => p.id === 'US' ? 'U.S.' : p.name;
  const cardPlace = p => p.kind === 'county' ? p.name.split(', ')[0] : localName(p);
  const reading = (label,value,scope,period,desk,extra={}) => ({label,value,scope,period,desk,...extra});

  const facts = () => window.ATLAS_MEASURES;
  const capital = text => text[0].toUpperCase() + text.slice(1);
  const covered = id => 'U.S. · ' + facts().peoplePhrase(id + '.series', {}, 'short').toLowerCase();

  function earnings(p,page) {
    const local=window.ATLAS_RENT_RECEIPTS.local, entry=local?.places?.[p.id];
    let i=Number(page.payGroup); if (!Number.isInteger(i) || i<0 || i>2) i=0;
    const group=local?.groups?.[i] || ['All earners','Men','Women'][i];
    const [a,b]=[entry?.pay?.[0]?.[i],entry?.pay?.[1]?.[i]];
    const scope=localName(p)+' · '+group, scopeLine=cardPlace(p)+' · '+group;
    const [earlier,later]=[0,1].map(i=>facts().periodPhrase('local-pay.median',{surveyPeriod:i})), inDollars=facts().dollarPhrase('local-pay.median',page);
    const period=capital(facts().dollarPhrase('local-pay.change',page))+' · '+facts().periodPhrase('local-pay.change',page);
    if (!validPay(a) || !validPay(b)) return reading('Median pay','Unavailable',scope,period,'local-pay',{measure:'local-pay.change',scopeLine,chartLabel:'Middle earner’s annual pay '+inDollars+'.'});
    const change=100*(b.value/a.value-1), clear=Math.abs(b.value-a.value)>Math.hypot(a.moe,b.moe);
    return reading('Median pay',clear?percent(change):'Change uncertain',scope,period,'local-pay',{
      measure:'local-pay.change',payEstimates:[a,b],uncertain:!clear,scopeLine,
      chartLabel:'Middle earner’s annual pay '+inDollars+'. '+money(a.value)+' in '+earlier+' (90% margin '+money(a.moe)+'), '+
        money(b.value)+' in '+later+' (90% margin '+money(b.moe)+').'
    });
  }
  function prices(id,page) {
    const index=window.ATLAS_SERIES?.series?.find(s=>s.id===id);
    if (!index) return null;
    const source=window.ATLAS_CONTEXT?.income?.endpoint_comparisons;
    const key=window.ATLAS_INVESTIGATIONS?.period?.(page) || '2019-2024';
    const field={'cpi-groceries':'groceries','cpi-all':'all_items','cpi-rent':'rent'}[id];
    const annual=field && source?.[key]?.price_growth_pct?.[field];
    const label={'cpi-groceries':'Grocery prices','cpi-all':'Consumer prices','cpi-rent':'Rent prices','cpi-gas':'Gas prices'}[id] || index.title;
    const storyPrice=page.view==='story' && ({groceries:'cpi-groceries','food-year':'cpi-groceries','oct-prices':'cpi-groceries',prices:'cpi-all',gas:'cpi-gas','rent-prices':'cpi-rent'})[page.story]===id;
    if (storyPrice) {
      const all=(index.observations||[]).filter(r=>page.story!=='oct-prices'||r[0]<='2026-10');
      const usable=all.filter(r=>finite(r[1])), map=new Map(usable);
      let end=usable.at(-1), start=usable.find(r=>r[0]==='2019-01')||usable[0];
      if (page.story==='food-year') {
        end=usable.findLast(r=>map.has((Number(r[0].slice(0,4))-1)+r[0].slice(4)));
        if (end) { const key=(Number(end[0].slice(0,4))-1)+end[0].slice(4); start=[key,map.get(key)]; }
      }
      const measure=id+(page.story==='food-year'?'.change':'.basket100');
      if (!start || !end) return reading(label,'Unavailable',covered(id),'Selected period',id,{measure});
      const ratio=end[1]/start[1];
      const value=page.story==='food-year'?percent(100*(ratio-1)):money(100*ratio);
      const pointMap=new Map(all), [sy,sm]=start[0].split('-').map(Number), [ey,em]=end[0].split('-').map(Number), points=[];
      for(let m=sy*12+sm-1;m<=ey*12+em-1;m++) {
        const key=Math.floor(m/12)+'-'+String(m%12+1).padStart(2,'0'), n=pointMap.get(key);
        points.push([key,finite(n)?100*n/start[1]:null]);
      }
      const groceryBasket=id==='cpi-groceries' && page.story!=='food-year';
      const title=groceryBasket?'Grocery basket':page.story==='food-year'?label:'Cost of a $100 basket';
      const scope=groceryBasket?'from $100 · U.S.':'U.S. · '+label.toLowerCase();
      return reading(title,value,scope,window.ATLAS_STORIES.date(start[0])+' – '+window.ATLAS_STORIES.date(end[0]),id,{
        measure,points,start:start[0],end:end[0],change:groceryBasket?percent(100*(ratio-1)):'',chartLabel:'Cost of a $100 basket · U.S. '+label.toLowerCase()
      });
    }
    const monthlyDesk=page.view==='desk' && page.desk===id;
    if (finite(annual) && !monthlyDesk) {
      const [start,end]=key.split('-').map(Number);
      const annualRows=window.ATLAS_CONTEXT?.income?.income_prices||[];
      const values=new Map(annualRows.filter(r=>r.variant==='main').map(r=>[r.year,r.price_index_12_month_mean?.[field]]));
      const points=Array.from({length:end-start+1},(_,i)=>[start+i,finite(values.get(start+i))?values.get(start+i):null]);
      return reading(label,percent(annual),covered(id),'Annual averages · '+key.replace('-','–'),'income-vs-prices',{measure:'income-vs-prices.price-growth',points,chartLabel:index.unit+' · annual averages'});
    }
    const all=index.observations||[];
    const startKey=monthlyDesk && page.start ? page.start : null;
    const endKey=monthlyDesk && page.end ? page.end : null;
    const end=endKey ? all.find(r=>r[0]===endKey) : all.at(-1);
    const missing=(period)=>reading(label,'Unavailable',covered(id),period,id,
      {measure:id+'.change',...(monthlyDesk?{start:startKey||all[0]?.[0],end:endKey||all.at(-1)?.[0]}:{})});
    if (!end || !finite(end[1])) return missing(endKey||'Selected period');
    const year=String(end[0]).slice(0,4), month=String(end[0]).slice(5);
    const prior=startKey ? all.find(r=>r[0]===startKey) : (monthlyDesk ? all[0] : all.find(r=>r[0]===(Number(year)-1)+'-'+month));
    if (!prior || !finite(prior[1]) || prior[0]>end[0]) return missing((startKey||'Starting month')+' to '+end[0]);
    const values=new Map(all);
    const [sy,sm]=prior[0].split('-').map(Number), [ey,em]=end[0].split('-').map(Number);
    const points=[];
    for (let m=sy*12+sm-1;m<=ey*12+em-1;m++) {
      const key=Math.floor(m/12)+'-'+String(m%12+1).padStart(2,'0'), n=values.get(key);
      points.push([key,finite(n)?n:null]);
    }
    return reading(label,percent(100*(end[1]/prior[1]-1)),covered(id),prior[0]+' to '+end[0],id,{measure:id+'.change',points,start:prior[0],end:end[0],chartLabel:index.unit});
  }
  function hourlyPay(basket) {
    const series=window.ATLAS_SERIES.checkoutSeries?.find(s=>s.id==='hourly-pay');
    const points=(series?.observations||[]).filter(([month])=>month>=basket.start && month<=basket.end);
    const values=new Map(points), a=values.get(basket.start), b=values.get(basket.end);
    const period=window.ATLAS_STORIES.date(basket.start)+' – '+window.ATLAS_STORIES.date(basket.end);
    const measured=finite(a) && a>0 && finite(b);

    return reading('Avg. hourly pay',measured?percent(100*(b/a-1)):'Unavailable',
      'U.S. '+facts().peoplePhrase('hourly-pay.change',{},'short').toLowerCase()+' · '+facts().dollarPhrase('hourly-pay.change',{start:basket.start,end:basket.end}),period,'hourly-pay',{
        measure:'hourly-pay.change',start:basket.start,end:basket.end,points:measured?points:[],
        chartLabel:measured?'Before tax and inflation, $'+a.toFixed(2)+' to $'+b.toFixed(2)+' per hour.':'No comparable monthly pay endpoints.'
      });
  }


  function activeMeasure(m,p) {
    if (!m || typeof m.value!=='function' || !m.desk || !m.measure) return null;
    const facts=window.ATLAS_MEASURES, unit=facts.resolve(m.measure,p,m.selection);
    const id=m.scope==='national'?'US':m.scope==='state'||m.scope==='regional'?p.id.slice(0,2):p.id;
    if (!unit || (m.scope==='county'&&p.kind!=='county') || (id==='US' && ['state','regional'].includes(m.scope))) return null;
    const n=m.value(id);
    if (!finite(n)) return null;
    const value=m.indeterminate?.(id)?'Change uncertain':(m.format?m.format(n):String(n));
    return reading(m.title,value,facts.placePhrase(m.measure,p,m.selection,'map'),m.period,m.desk,{measure:m.measure,scopeLine:facts.placePhrase(m.measure,p,m.selection,'card')});
  }
  const monthlyTopics={'food-year':'cpi-groceries','oct-prices':'cpi-groceries',prices:'cpi-all','rent-prices':'cpi-rent'};
  function monthlyStory(story,page) {
    const id=monthlyTopics[story], basket=prices(id,page);
    if(!basket?.start)return [basket].filter(Boolean);
    const {start,end,period}=basket;
    const lookup=series=>{const m=new Map(series.observations);return finite(m.get(start)) && m.get(start)>0 && finite(m.get(end)) ? m.get(end)/m.get(start):null;};
    const indexes=window.ATLAS_SERIES.series, ratio=lookup(indexes.find(s=>s.id===id));
    if(story==='rent-prices'){

      const year=facts().recordFor('cpi-rent.change').period({view:'story',story:'food-year'});
      if(year){
        const rent=prices('cpi-rent',{view:'desk',desk:'cpi-rent',start:year.start,end:year.end}), overall=prices('cpi-all',{view:'desk',desk:'cpi-all',start:year.start,end:year.end});
        const card=(c,label)=>({...c,label,period:window.ATLAS_STORIES.date(year.start)+' – '+window.ATLAS_STORIES.date(year.end)});
        return [card(rent,'Rent, twelve months'),card(overall,'All items, twelve months')];
      }
      const overall=prices('cpi-all',{view:'desk',desk:'cpi-all',start,end});
      return [{...basket,label:'Rent price change',value:percent(100*(ratio-1)),measure:id+'.change'},{...overall,period}];
    }
    const pay=hourlyPay(basket), wages=lookup(window.ATLAS_SERIES.checkoutSeries.find(s=>s.id==='hourly-pay'));
    const last=ratio && wages ? 100*(wages/ratio-1):null;
    return [basket,pay,reading(story==='prices'?'Pay buying power':'Grocery buying power',finite(last)?percent(last):'Unavailable',
      'U.S. · one hour of average pay',period,'monthly-buying-power',{measure:'monthly-buying-power.change',start,end,priceId:id,
        chartLabel:'What an hour at the average private-sector wage could buy at these prices, before taxes.'})];
  }
  window.atlasReadings=function({page={},place,measure}={}){
    const p=normalize(place), story=page.story, id=page.desk;
    const household=window.ATLAS_HOUSEHOLD_READER;
    const householdId=page.view==='story'?story:page.view==='desk'?id:null;
    if(household && Object.hasOwn(household.deskLabel,householdId))return household.readings(householdId,p,page);
    if(page.view==='story'){
      if(story==='groceries')return window.ATLAS_MEAL_AFFORDABILITY.readings(p,page.foodMode);
      if(story==='gas')return window.ATLAS_PUMP_PRICES.topicReadings(p);
      if(monthlyTopics[story])return monthlyStory(story,page);
      if(window.ATLAS_DISTRIBUTIONS.primary[story])return window.ATLAS_DISTRIBUTIONS.readings(story,page,p);
      if(window.ATLAS_PLACE_TOPIC_READINGS.ids.has(story))return window.ATLAS_PLACE_TOPIC_READINGS.readings(story,page,p);
      return window.ATLAS_TOPIC_EVIDENCE.readings(story,page,p) || [];
    }
    if(page.view!=='desk')return [];
    if(id==='food-affordability')return window.ATLAS_MEAL_AFFORDABILITY.readings(p,page.foodMode);
    if(id==='pump-prices')return window.ATLAS_PUMP_PRICES.readings(p);
    if(id==='local-pay')return [earnings(p,page)];
    if(id==='local-rent-bands'&&!page.band)return window.ATLAS_PLACE_TOPIC_READINGS.readings('rent-groups',page,p);
    if(['place','local-rent-bands','rent-history'].includes(id)){
      return [window.ATLAS_PLACE_TOPIC_READINGS.rentShareCard(p,id==='local-rent-bands'?page.band:'',id)];
    }
    if(window.ATLAS_SERIES.series.some(s=>s.id===id))return [prices(id,page)];
    const checkout=window.ATLAS_SERIES.checkoutSeries.find(s=>s.id===id);
    if(checkout){
      const start=page.start||checkout.observations[0][0],end=page.end||checkout.observations.at(-1)[0];
      if(id==='hourly-pay')return [hourlyPay({start,end})];
      const points=checkout.observations.filter(([month])=>month>=start&&month<=end);
      const val=new Map(points).get(end);

      return [reading(checkout.title,finite(val)?'$'+val.toFixed(2):'Unavailable','U.S. · '+checkout.dollarUnit,facts().periodPhrase(id+'.series',{view:'desk',desk:id,start,end},'card'),id,{measure:id+'.series',start,end,points})];
    }
    return measure?.desk===id && measure.scope!=='national'?[activeMeasure(measure,p)].filter(Boolean):[];
  };
})();
