(() => {
  'use strict';
  const data=window.ATLAS_FOOD_AFFORDABILITY, desk='food-affordability';
  const money=n=>'$'+Math.round(n).toLocaleString('en-US');
  const valid=n=>Number.isFinite(n)&&n>0;
  function forId(id){
    const [meal,income,lower,upper,maxSnap]=data.rows[id]||[];
    const week=valid(meal)?meal*21:null;
    const weeklyIncome=valid(income)?income/52:null;
    const weeklySnap=valid(maxSnap)?maxSnap*21:null;
    const share=week&&weeklyIncome?100*week/weeklyIncome:null;
    const gap=week&&weeklySnap?week-weeklySnap:null;
    return {meal,income,lower,upper,maxSnap,week,weeklyIncome,weeklySnap,share,gap};
  }


  function snapArea(id){
    const code=String(id);
    if(!/^\d{2}(?:\d{3})?$/.test(code)||!valid(data.rows[code]?.[4]))return null;
    const state=code.slice(0,2);
    if(state==='02')return {id:'alaska',name:'Alaska',onlyState:'02'};
    if(state==='15')return {id:'hawaii',name:'Hawaii',onlyState:'15'};
    return {id:'mainland',name:'48 contiguous states and D.C.',short:'48 states and D.C.',article:true};
  }

  const referenceSets=new Map();
  function reference(p,field,value){
    if(!valid(value))return {};
    const counties=p.kind==='county',size=counties?5:2,peers=counties?'counties':'states and D.C.',key=size+'-'+field;
    if(!referenceSets.has(key)){
      const values=Object.keys(data.rows).filter(id=>id.length===size&&id!=='US')
        .map(id=>forId(id)[field]).filter(valid).sort((a,b)=>a-b);
      const quantile=q=>{
        const position=q*(values.length-1),i=Math.floor(position),fraction=position-i;
        return values[i]+fraction*((values[i+1]??values[i])-values[i]);
      };
      referenceSets.set(key,[quantile(.1),quantile(.9)]);
    }
    const [low,high]=referenceSets.get(key);
    return {reference:{low,high,value,peers},chartLabel:'Middle 80% of '+peers+': '+money(low)+' to '+money(high)+'. The dot marks the selected figure.'};
  }
  function readings(p,mode){
    const f=forId(p.id),name=p.id==='US'?'U.S.':p.name.split(',')[0], facts=window.ATLAS_MEASURES;

    const card=(key,label,value,scope,period,extra={})=>({label,value,scope:(facts.placePhrase(desk+'.'+key,p,{},'card')||name)+' · '+scope,period:[facts.periodPhrase(desk+'.'+key,{}),period].filter(Boolean).join(' · '),desk,measure:desk+'.'+key,...extra});
    const price=card('meal-week','Week of meals',valid(f.week)?money(f.week):'Unavailable','one person','',reference(p,'week',f.week));
    if(mode==='snap'){
      const coverage=f.week&&f.weeklySnap?100*f.weeklySnap/f.week:null;
      return [price,card('snap-max','Avg. max SNAP',valid(f.weeklySnap)?money(f.weeklySnap):'Unavailable','per person','Q4 · household sizes combined'),
        card('snap-gap',f.gap<0?'Above meal cost':'Weekly shortfall',Number.isFinite(f.gap)?'$'+Math.abs(f.gap).toFixed(2):'Unavailable','per person','Q4 · at maximum SNAP',
          {share:coverage===null?undefined:Math.min(100,coverage),chartLabel:'Share of the modeled week of food covered by the maximum benefit.'})];
    }
    return [price,card('weekly-income','Weekly income',valid(f.weeklyIncome)?money(f.weeklyIncome):'Unavailable','middle household','before tax · annual ÷ 52',reference(p,'weeklyIncome',f.weeklyIncome)),
      card('share','Food share',valid(f.share)?f.share.toFixed(1)+'%':'Unavailable','example · one person','of median household income',
        {kind:valid(f.share)&&f.share<=100?'donut':undefined,share:f.share,chartLabel:'Share of one week of median household income needed for 21 modest meals for one person.'})];
  }
  function table(p){
    const f=forId(p.id);
    return {columns:['Place ID','Place','Year','Estimated meal ($ per person)','21 meals ($ per person)','Annual median household income ($)','Income lower 90% bound ($)','Income upper 90% bound ($)','Weekly median income ($, annual ÷ 52)','One person’s meals / median household income (%)','Q4 maximum SNAP ($ per person per meal)','21-meal cost minus maximum benefit ($)'],
      rows:[f.meal,f.income].some(valid)?[[p.id,p.name,data.year,f.meal,f.week,f.income,f.lower,f.upper,f.weeklyIncome,f.share,f.maxSnap,f.gap].map(v=>typeof v==='number'&&!Number.isInteger(v)?+v.toFixed(3):v)]:[],
      sources:data.sources,source:data.sources[0].label,sourceUrl:data.sources[0].url,
      method:[data.method,data.stateMethod,data.snapMethod,data.incomeIntervals,data.coverage].join(' '),scope:p.name+' · '+data.year};
  }
  function answer(p,mode){
    const f=forId(p.id),where=p.id==='US'?'the U.S.':p.name;
    if(!valid(f.week))return {lead:'There is no published meal estimate for '+p.name+' for '+data.year+'.',detail:'Choose a covered place or open the national price history below.'};
    const lead='In '+where+', a week of modest meals for one person cost about '+money(f.week)+' at the end of '+data.year+'.';

    const snapUnit=window.ATLAS_MEASURES.resolve(desk+'.snap-max',p,{}), snapWhere=window.ATLAS_MEASURES.placePhrase(desk+'.snap-max',p,{},'area');
    const snapLead=!snapUnit||snapUnit.sameAsPin?'The study puts the maximum SNAP benefit at about ':'The maximum SNAP benefit is the same across '+snapWhere.replace(/\.$/,'')+'. It is about ';

    const snapChart=valid(f.weeklySnap)&&Number.isFinite(f.gap)?{kind:'bars',title:'A week of meals and the maximum SNAP benefit, per person',format:'dollars2',measure:desk+'.snap-gap',
      values:[['Week of meals',f.week],['Maximum SNAP benefit',f.weeklySnap],[f.gap<0?'Benefit above the meal cost':'Gap to cover',Math.abs(f.gap)]],
      note:'The benefit benchmark averages the maximum benefit across household sizes for the last three months of '+window.ATLAS_MEASURES.periodPhrase(desk+'.snap-max',{})+', per person.'}:null;
    if(mode==='snap')return {lead,comparison:snapChart,detail:valid(f.weeklySnap)?snapLead+money(f.weeklySnap)+' a week per person, averaged across household sizes. A single adult’s own maximum can differ. '+(f.gap>=0?'That leaves $'+f.gap.toFixed(2)+' a week to cover.':'That is $'+(-f.gap).toFixed(2)+' above this meal budget.')+' Households receiving less than the maximum would have more to cover.':'The study has no comparable maximum benefit for this place.'};
    return {lead,detail:valid(f.share)?'The middle household had about '+money(f.weeklyIncome)+' a week before taxes. As an example, one person’s meals would take '+f.share.toFixed(1)+'% of the middle household’s income. A household living on $30,000 a year would need '+(100*f.week*52/30000).toFixed(1)+'% for the same food.':'Census has no comparable household income estimate for '+p.name+'. You can still compare the meal price with food assistance.'};
  }
  window.ATLAS_MEAL_AFFORDABILITY={forId,readings,table,answer,reference,snapArea,year:data.year};
})();
