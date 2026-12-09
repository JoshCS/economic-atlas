(() => {
  'use strict';
  const ids=new Set(['housing','rent-groups','local-earnings','buying','local-mobility']);
  const pct=n=>Number(n.toFixed(1))+'%';
  const signed=n=>(n>0?'+':'')+pct(n);
  const money=n=>'$'+Math.round(n).toLocaleString('en-US');
  const count=n=>Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(n);
  const finite=Number.isFinite;
  const card=(label,value,scope,period,desk,extras={})=>({label,value,scope,period,desk,...extras});
  const name=p=>p.id==='US'?'U.S.':p.name.split(', ')[0];

  const facts=()=>window.ATLAS_MEASURES;
  const period=(measure,s,form)=>facts().periodPhrase(measure,s||{},form), dollars=(measure,s)=>facts().dollarPhrase(measure,s||{});
  const capital=text=>text[0].toUpperCase()+text.slice(1);
  function severeRent(id){
    const row=window.ATLAS_RENT_RECEIPTS.series.places[id],moe=window.ATLAS_SEVERE_RENT?.margin90[id];
    const pct=finite(row?.severe)&&row.denominator>0?100*row.severe/row.denominator:null;
    return {pct,moe,usable:finite(pct)&&finite(moe)&&moe<=10};
  }
  const rentThreshold='Spent at least 30% of household income on rent and utilities';
  const rentQuestion='Which renters spent at least 30% of household income on rent and utilities?';
  const rentGroups={'':'All incomes',under50:'Income under $50k',0:'Income under $20k',
    1:'Income $20k to under $35k',2:'Income $35k to under $50k',3:'Income $50k to under $75k',4:'Income $75k or more'};

  function rentShareCard(p,band='',desk=band?'local-rent-bands':'rent-history'){
    const receipt=window.ATLAS_RENT_RECEIPTS.get(p,band);
    const r=receipt?.estimate, shown=receipt?.displayable;
    const label=rentGroups[band], group=band==='under50'?'Under $50,000':receipt?.incomeGroup||label;
    const scope=name(p)+' · '+group+' · renter households';
    const counts=shown?r.num.toLocaleString('en-US')+' of '+r.den.toLocaleString('en-US')+' households':'No reliable estimate';
    const survey=period(desk+'.share30');

    const question=rentQuestion+' Income groups are in '+facts().recordFor(desk+'.share30').period({}).end+' dollars.';
    const share=shown?window.ATLAS_RENT_RECEIPTS.share(r):null;
    return card(label,shown?pct(share):'Unavailable',scope,survey+' survey',desk,{
      measure:desk+'.share30',rentBand:band,selection:{band}, rentQuestion:question, scopeLine:rentThreshold, groupScopeLine:counts, periodLine:name(p)+' · '+survey,
      chartLabel:rentThreshold+'. '+counts+'.', ...(shown?{kind:'donut',share}:{})
    });
  }


  function housingCards(p){
    const pair=window.ATLAS_RENT_RECEIPTS.local.places[p.id]?.overall, periods=window.ATLAS_RENT_RECEIPTS.local.periods;
    const row=window.ATLAS_RENT_RECEIPTS.series.places[p.id], ok=r=>finite(r?.pct)&&finite(r.moe)&&r.moe<=10;

    const both=pair?.length===2&&pair.every(ok), R=window.ATLAS_RENT_RECEIPTS, M=facts();
    const change=both?window.ATLAS_PANEL.thenNowCard({label:'Share paying 30% or more',measure:'rent-history.change',desk:'rent-history',scope:name(p),
      earlier:{share:R.share(pair[0]),moe:pair[0].moe,period:M.periodPhrase('rent-history.share30',{surveyPeriod:0},'words')},

      later:{share:R.share(pair[1]),moe:pair[1].moe,period:M.periodPhrase('rent-history.share30',{surveyPeriod:1},'words')}}):
      card('Share paying 30% or more','Unavailable',name(p),period('rent-history.change'),'rent-history',{measure:'rent-history.change'});
    const shown=window.ATLAS_INVESTIGATIONS.reliableRent(row);
    const households=card('Households paying 30% or more',shown?(row.numerator>=1e6?count(row.numerator):row.numerator.toLocaleString('en-US')):'Unavailable',name(p),period('place.share30'),'local-rent-bands',
      {measure:'local-rent-bands.households',selection:{band:''},chartLabel:shown?row.numerator.toLocaleString('en-US')+' of '+row.denominator.toLocaleString('en-US')+' eligible renter households.':'',rentBand:''});
    const severe=severeRent(p.id);
    const half=card('Paying half of income or more',severe.usable?pct(severe.pct):'Unavailable',name(p),period('rent-history.share50'),'rent-history',
      {measure:'rent-history.share50',...(severe.usable?{share:severe.pct,chartLabel:'90% margin ±'+severe.moe+' percentage points.'}:{})});
    return [change,households,half];
  }




  const lineOf=measure=>Number((/(\d+)%/.exec(facts().recordFor(measure)?.label||'')||[])[1]);
  function rentFigures(p){
    const R=window.ATLAS_RENT_RECEIPTS, row=R.series.places[p.id];
    if(!row||!window.ATLAS_INVESTIGATIONS.reliableRent(row))return null;
    const pair=R.local.places[p.id]?.overall, ok=r=>finite(r?.num)&&finite(r?.den)&&r.den>0&&finite(r.moe)&&r.moe<=10;
    const severe=severeRent(p.id), under50=R.get(p,'under50');
    return {num:row.numerator,den:row.denominator,share:100*row.numerator/row.denominator,moe:row.moe,left:row.notComputed,

      severe:severe.usable?row.severe:null,severeShare:severe.usable?severe.pct:null,

      pair:pair?.length===2&&pair.every(ok)?pair.map(r=>({share:R.share(r),moe:r.moe})):null,
      under50:under50?.displayable?R.share(under50.estimate):null};
  }









  const storyPicker={patterns:{},register(topic,list){this.patterns[topic]=list;},
    pick(topic,inputs){const hit=(this.patterns[topic]||[]).find(x=>x.test(inputs));return {topic,inputs,pattern:hit?hit.id:null};}};




  function medianChange(id,col){
    const a=window.ATLAS_HOUSING_COST_DATA?.periods?.p2019?.[id], b=window.ATLAS_HOUSING_COST_DATA?.periods?.p2024?.[id];
    const x0=a?.[col], m0=a?.[col+1], x1=b?.[col], m1=b?.[col+1];
    if(![x0,m0,x1,m1].every(finite)||x0<=0||x1<=0||m0>.3*x0||m1>.3*x1)return null;
    const R=x1/x0;
    return {value:100*(R-1),moe:100*Math.sqrt(m1**2+R*R*m0**2)/x0,from:x0,to:x1};
  }
  const usableShare=x=>finite(x?.share)&&finite(x.moe)&&x.moe<=10;
  function rentInputs(p){
    const R=window.ATLAS_RENT_RECEIPTS, loc=R.local.places[p.id], C=window.ATLAS_RENT_COUNTS, margins=C?.places?.[p.id], paid=C?.paying?.[p.id];
    const share=r=>r&&r.den>0?{share:100*r.num/r.den,moe:r.moe}:null;
    const overall=loc?.overall?.[0]&&loc.overall[1]?loc.overall.map(share):null;
    const under50=loc?.under50?.[0]&&loc.under50[1]?loc.under50.map(share):null;

    const factor=window.ATLAS_LOCAL_CONTEXT.earningsConversion?.['2019'], prices=finite(factor)?100*(factor-1):null;
    const count=per=>loc.rent[per].slice(0,3).reduce((t,b)=>t+b.den,0), root=per=>Math.sqrt(margins[per].slice(0,3).reduce((t,m)=>t+m*m,0));
    const lowCount=loc?.rent?.[0]&&loc.rent[1]&&margins?.[0]&&margins[1]?{from:count(0),to:count(1),value:count(1)-count(0),moe:Math.hypot(root(0),root(1))}:null;

    const payCount=loc?.overall?.[0]&&loc.overall[1]&&finite(paid?.[0])&&finite(paid[1])?{from:loc.overall[0].num,to:loc.overall[1].num,value:loc.overall[1].num-loc.overall[0].num,moe:Math.hypot(paid[0],paid[1])}:null;
    return {overall:overall&&overall.every(usableShare)?overall:null,rent:medianChange(p.id,0),income:medianChange(p.id,2),prices,lowCount,payCount,
      under50:under50&&under50.every(usableShare)?under50:null};
  }

  const beyond=(d,m)=>Math.abs(d)>m;
  const shareMove=x=>{const [a,b]=x.overall; return {d:b.share-a.share,m:Math.hypot(a.moe,b.moe)};};
  storyPicker.register('housing',[

    {id:'E',test:x=>!x.overall},


    {id:'MIX',test:x=>(shareMove(x).d<0||!beyond(shareMove(x).d,shareMove(x).m))&&!!x.lowCount&&x.lowCount.value<0&&-x.lowCount.value>x.lowCount.moe},

    {id:'COUNT',test:x=>!!x.payCount&&beyond(x.payCount.value,x.payCount.moe)},

    {id:'SAME',test:x=>!beyond(shareMove(x).d,shareMove(x).m)},

    {id:'MOVE',test:()=>true}]);
  const whole=n=>Math.round(n);

  const tenth=n=>Number(n.toFixed(1));
  const pctWords=(what,c)=>{const n=tenth(c.value);return !beyond(c.value,c.moe)?what+' did not clearly change':n>0?what+' rose '+n.toFixed(1)+'%':n<0?what+' fell '+(-n).toFixed(1)+'%':what+' barely changed';};

  const aboutCount=n=>n>=1e6?facts().countWords(n):(n>=1000?Math.round(n/100)*100:Math.round(n/10)*10).toLocaleString('en-US');



  function rentStory(p){
    const x=rentInputs(p), pick=storyPicker.pick('housing',x), id=pick.pattern, line=lineOf('place.share30');
    const earlier=facts().periodPhrase('rent-history.share30',{surveyPeriod:0},'words');
    const fifty=window.ATLAS_RENT_RECEIPTS.local.bands[3].split('–')[0];
    const numbers=x.rent&&x.income?{rent:pctWords('Rent',x.rent)+'.',income:pctWords('The typical renter household’s income',x.income)+'.',
      prices:finite(x.prices)?'Prices rose about '+whole(x.prices)+'% over the same years.':'',
      note:['These are for all renters together.','They do not show what happened to renters at any one income.'],
      typical:'Typical means the middle one: half are higher and half are lower.'}:null;
    if(id==='E')return {...pick,lead:[],story:['There is not enough survey data here to say how this changed.'],numbers,cannot:[]};
    const [a,b]=x.overall, move=shareMove(x);

    const later=facts().periodPhrase('rent-history.share30',{surveyPeriod:1},'words');

    const equal=whole(a.share)===whole(b.share);

    const in100=v=>facts().aboutShare(v,false);
    const thenNow=equal?'About the same share as in '+earlier+'.':capital(in100(a.share))+' in '+earlier+', '+in100(b.share)+' in '+later+'.';
    if(id==='MIX'){
      const u=x.under50, uMove=u?{d:u[1].share-u[0].share,m:Math.hypot(u[0].moe,u[1].moe)}:null;
      const remain=u?'Among those who remain, '+in100(u[1].share)+' pay '+line+'% or more, '+
        (beyond(uMove.d,uMove.m)?(uMove.d>0?'higher':'lower')+' than before.':'about the same as before.'):'';

      const dn=Math.abs(whole(b.share)-whole(a.share));
      const lines=['The overall share '+(beyond(move.d,move.m)?'fell '+(dn===0?'by less than 1':'by about '+dn)+' in every 100':'barely moved')+', but that does not mean rent got easier.',
        'There are about '+aboutCount(-x.lowCount.value)+' fewer renter households earning under '+fifty+' here.',...(remain?[remain]:[])];
      return {...pick,lead:lines,story:lines,numbers,
        cannot:['The survey cannot tell whether there are fewer renter households under '+fifty+' because renters earned more or because they left.']};
    }
    if(id==='COUNT'){
      const c=x.payCount, lines=[thenNow,'About '+aboutCount(Math.abs(c.value))+' '+(c.value>0?'more':'fewer')+' renter households pay '+line+'% or more than in '+earlier+'.'];
      return {...pick,lead:lines,story:lines,numbers,cannot:[]};
    }

    const lines=[id==='SAME'?'About the same share as before.':'A '+(move.d>0?'larger':'smaller')+' share than before'+(equal?', by less than 1 in every 100.':'.'),...(equal?[]:[thenNow])];
    return {...pick,lead:lines,story:lines,numbers,cannot:[]};
  }




  function incomeSplit(p){
    const R=window.ATLAS_RENT_RECEIPTS, get=k=>{const r=R.get(p,k);return r?.displayable?{share:R.share(r.estimate),num:r.estimate.num,den:r.estimate.den}:null;};
    const under=get('under50'), mid=get('3'), top=get('4'), fiftyUp=get('atLeast50');
    const g=(band,label,long,x)=>({band,label,groupLabel:'Renters earning '+long,words:'those '+(long.startsWith('under')?long:'at '+long),...x});
    if(under&&mid&&top)return {key:'four',groups:[g('under50','Under $50,000','under $50,000',under),g('3','$50,000 to $74,999','$50,000 to $74,999',mid),g('4','$75,000 or more','$75,000 or more',top)]};
    if(under&&fiftyUp)return {key:'three',groups:[g('under50','Under $50,000','under $50,000',under),g('atLeast50','$50,000 or more','$50,000 or more',fiftyUp)]};
    return {key:'one',groups:[]};
  }




  function rentAccount(p,page,standIn=false){
    const M=facts(), P=window.ATLAS_PANEL, measure='place.share30', f=rentFigures(p);
    const period=M.periodPhrase(measure,{},'words'), people=M.peoplePhrase(measure,{},'reader'), renters=people.toLowerCase();
    const line=lineOf(measure), source=M.recordFor(measure).source;
    const boxSource=when=>source.reader+' · '+when;
    const base={measure,people,period,placement:{notIncluded:'answer',why:'answer',moved:0},
      source:'Source: '+source.plain+', '+period+'.',
      mapFooter:level=>(level==='county'?'Counties':'States')+' shaded by this share. '+source.reader+', '+period+'.'};
    if(!f){


      const wider=p.kind==='county'?{id:p.id.slice(0,2),kind:'state'}:p.kind==='state'?{id:'US',kind:'nation'}:null;
      const w=wider&&{...wider,name:M.pinPhrase(wider,'name')}, inner=w?rentAccount(w,undefined,w.kind==='state'):null;
      const reason=window.ATLAS_INVESTIGATIONS.rentWithheldText(window.ATLAS_RENT_RECEIPTS.series.places[p.id],M.pinPhrase(p,'for'));

      const next=inner?.rentPage?{story:'basic-costs',label:'What does it cost to cover the basics '+M.pinPhrase(p,'title')+'?'}:inner?.next?{...inner.next,label:'Compare '+name(w)+' renters by income'}:null;
      return {...base,noFigure:true,answer:[reason],rentPage:!!inner?.rentPage,heading:inner?.heading?headingFor(p):undefined,
        instead:inner?{place:w,account:P.fitMove(P.fitMove({...inner,placement:{...inner.placement,...(inner.placement.notIncluded==='under-answer'?{who:'breakdown'}:{})}})),heading:'Here is '+name(w)+' instead:'}:null,next,cards:inner?inner.cards.map(c=>({...c,comparisonPlace:w})):[],
        cardsCaption:inner?w.name+' is shown instead.'+(inner.cardsCaption?' '+inner.cardsCaption+'.':''):'',phone:inner?.phone||null};
    }
    const [a,b]=f.pair||[], earlier=M.periodPhrase('rent-history.share30',{surveyPeriod:0},'words'), later=M.periodPhrase('rent-history.share30',{surveyPeriod:1},'words');
    const under=100*(f.den-f.num)/f.den, two=f.severe===null;
    const split=incomeSplit(p);



    const boxShares=[f.share,...split.groups.map(g=>g.share)], fractions=false;
    const words=s=>fractions?M.shareWords(s):Math.round(s)+' in 100';
    const about=s=>M.aboutShare(s,fractions), About=s=>capital(about(s));


    const tail=' '+renters+' pay '+line+'% or more of their income on rent and utilities.';
    const placed=p.kind==='nation'?'':M.pinPhrase(p,'title').replace(/^in/,'In')+', '+M.aboutShare(f.share,fractions,true)+tail;
    const opening=placed&&placed.split(/\s+/).length<=25?placed:capital(M.aboutShare(f.share,fractions,true))+tail;

    const answer=[opening,...(two?[]:[About(f.severeShare)+' pay 50% or more.'])];
    const figure=P.partsFigure({
      title:About(two?f.share:f.severeShare)+' pay '+(two?line+'% or more':'50% or more of their income'),
      subtitle:'Each part shows how many '+renters+' were in that group.',
      parts:two?[{label:'Under '+line+'% of income',share:under},{label:line+'% or more',share:f.share,count:f.num}]:
        [{label:'Under '+line+'% of income',share:under},{label:line+'% to under 50%',share:100*(f.num-f.severe)/f.den},{label:'50% or more',share:f.severeShare,count:f.severe}],
      bracket:two?null:{from:1,label:line+'% or more',share:f.share,count:f.num},measure,form:'in100'});

    const shownCounts=[f.num,f.den,...(two?[]:[f.severe]),...(finite(f.left)?[f.left,f.den+f.left]:[])];
    const unit=shownCounts.every(n=>n>=1e6)?n=>M.countWords(n):n=>Math.round(n).toLocaleString('en-US');
    const outOf=(n,d)=>unit(n)+' of '+unit(d)+' '+renters;


    const four=split.key==='four', countLine=(n,d)=>outOf(n,d);
    const box=(label,share,num,den,extra)=>card(label,About(share),name(p),period,'local-rent-bands',{measure:'local-rent-bands.share30',wordsValue:true,lines:[countLine(num,den),four?source.reader:boxSource(period)],...extra});



    const named=(l,share,num,extra)=>card('Renters paying '+l+' or more of their income on rent and utilities',About(share),name(p),period,'local-rent-bands',
      {measure:'local-rent-bands.share30',wordsValue:true,lines:[outOf(num,f.den),boxSource(period)],...extra});
    const cards=[named(line+'%',f.share,f.num,{selection:{band:''},rentBand:'',groupLabel:'All renters'}),
      ...(two?[]:[named(lineOf('rent-history.share50')+'%',f.severeShare,f.severe,{measure:'rent-history.share50',desk:'rent-history',selection:{band:''},rentBand:'severe',groupLabel:'Renters paying 50% or more'})])];
    const groupCards=split.groups.map(g=>box(g.label,g.share,g.num,g.den,{selection:{band:g.band},rentBand:g.band,groupLabel:g.groupLabel}));
    const all=f.den+(finite(f.left)?f.left:0), pinExcluded=finite(f.left)&&f.left>all/10;

    const approx=n=>n>=1e6?'about '+unit(n):unit(n);
    const notIncluded=finite(f.left)?'The survey could measure '+unit(f.den)+' '+renters+'. '+capital(approx(f.left))+' more paid no rent in money or had no income. In all, '+approx(all)+'.':'';


    const ch=window.ATLAS_RENT_CHANGE?.story(p,standIn)||null;
    const RH=window.ATLAS_RENT_HISTORY_VIEW, cmp=page?M.chosen({...page,view:'story',story:'housing'}).compare:null;
    const early=cmp&&RH?RH.earlier(p,cmp):null;

    const cf=early?{...early.figure,earlierView:true,sentences:early.whatChanged}:ch;
    const rules=['How the change is told when the household sample cannot split a place by income (each test at the survey’s 90% margins):',
      'The place’s own published share in each survey, as one value when the two cannot be told apart.',
      'Why the survey cannot say more: too few renters to split by income, or household records that cover a wider area.',
      'The wider area’s rows, under a heading that names the area and says the place belongs to it.',
      'The boxes: renters paying 30% or more, and renters paying 50% or more where that share passes the 10-point margin rule.',
      'Tables: B25070 (the share and its count), B25106 (income groups and their counts), B25064 (middle rent). Prices: the Census Bureau’s factor from 2019 to 2024 dollars.'];

    const pinned=[...(pinExcluded?['notIncluded']:[]),...(early?['who']:[]),'why30'];
    const groupArea=!!ch&&ch.family==='wider'&&!!ch.table;
    const acc0={...base,place:p,
      placement:{...base.placement,notIncluded:pinExcluded?'under-answer':'answer',pinned},
      answer,margin:{value:f.share,moe:f.moe},figure,who:early?early.whatChanged:[],whoHead:early?'What changed':null,
      changeFigure:cf?(early?{...cf,link:null,link2:null}:cf):null,ownChange:null,

      phone:early?null:ch?.phone||null,
      story2:{groupArea,compare:early?cmp:null},
      alsoMeasures:ch&&(ch.family==='own'||ch.table)?['renter-groups.change30']:[],
      whoLink:early?{tab:'time',label:'See how it changed'}:null,
      leadMoves:2,leadUnpins:['who','changeFigure','ownChange'],
      why30:{head:'Why '+line+'%?',text:['The federal housing department, HUD, calls rent and utilities over '+line+'% of income a burden.','Over 50% is a severe burden.']},
      halfLink:early&&!two?{tab:'breakdown',label:'How many pay 50% or more?'}:null,
      why:'A household that pays 50% of its income on rent and utilities has only the other 50% for everything else.',
      notIncluded,
      next:{story:'rent-groups',label:'Which renters pay '+line+'% or more, by how much they earn?'},

      cards,cardsCaption:'',
      noIncomeSplit:!split.groups.length,

      time:ch?{explain:early?null:ch,overall:a&&b?{earlier:{share:a.share,moe:a.moe,period:earlier},later:{share:b.share,moe:b.moe,period:later}}:null,parts:ch.time,earlier,later}:null,
      sourceNotes:[{head:'Why 30%',text:'HUD calls housing costs over 30% of income a burden, and over 50% a severe burden.',url:'https://www.huduser.gov/portal/datasets/cp/CHAS/bg_chas.html',link:'HUD, CHAS data'},
        ...(window.ATLAS_RENT_CHANGE?window.ATLAS_RENT_CHANGE.sourceNotes(p):[]),
        ...(RH?RH.sourceNotes():[]),
        {head:'Map colours for an income group',lines:['The breaks are the quartiles of the group’s 2020 to 2024 shares among the places the map shows. Only shares whose 90% margin is 10 or less count (county margins from the Census variance replicates), the rule the map and the boxes use.']},
        {head:'Two bases for the income groups',lines:['The Answer tab’s chart of income groups uses the survey’s household records for both periods. Break it down uses the published table for 2020 to 2024, and Over time takes the later figure from it. So a group can differ by 1 in 100 between tabs.']},
        ...(groupArea?(k=>[{head:'A '+k+' inside a group',lines:['The household sample cannot compare income groups for this '+k+' alone, so its rows are for a wider area, named above them. The first screen gives this '+k+'’s own published change first.']}])(M.kindWord(p)):[]),
        {head:'How the change is told',lines:rules}],
      story:{pattern:ch?.pattern||'no figure',split:split.key,change:ch?.pattern||'not covered',changeArea:ch?.area||null,family:ch?.family||null},
      repeats:[f.num,f.severe,f.share,...boxShares.flatMap(s=>(words(s).replace(/ in 100\b/,'').match(/\d+/g)||[]).map(Number)),
        ...(!two?[Math.round(f.severeShare)]:[])].filter(finite)};

    if(early||!window.ATLAS_RENT_PAGE)return [...Array(6)].reduce(x=>P.fitMove(x),acc0);




    const acc={...acc0,heading:headingFor(p),groupCards,cardsCaption:'',
      placement:{...acc0.placement,figure:'breakdown',why:'breakdown',who:'breakdown',why30:'answer',notIncluded:'answer',pinned:[]},
      next:{story:'basic-costs',label:'What does it cost to cover the basics'+(p.kind==='nation'?' where you live':' '+M.pinPhrase(p,'title'))+'?'},
      sourceNotes:[...acc0.sourceNotes,...window.ATLAS_RENT_PAGE.sourceNotes()]};
    acc.rentPage=window.ATLAS_RENT_PAGE.model(p,acc,{standIn});
    return acc;
  }

  const headingFor=p=>'How hard does rent hit renters'+(p.kind==='nation'?'':' '+facts().pinPhrase(p,'title'))+'?';
  function rentCards(p,s,topic){
    if(topic==='housing')return rentAccount(p).cards;
    const band=String(s.band??'');


    const series=window.ATLAS_RENT_RECEIPTS.series.places, reliable=window.ATLAS_INVESTIGATIONS.reliableRent;
    if(topic==='rent-groups'&&!band&&p.kind==='county'&&!reliable(series[p.id])&&reliable(series[p.id.slice(0,2)])){
      const st={id:p.id.slice(0,2),kind:'state',name:facts().pinPhrase({id:p.id.slice(0,2)},'name')};
      return ['','0','4'].map(key=>({...rentShareCard(st,key),comparisonPlace:st}));
    }
    if(!band||!Object.hasOwn(rentGroups,band))return ['','0','4'].map(key=>rentShareCard(p,key));
    const rate=rentShareCard(p,band), r=window.ATLAS_RENT_RECEIPTS.get(p,band);

    if(!r?.displayable)return [rate];
    const {num,den}=r.estimate;
    const countCard=(title,n,meaning,key)=>card(title,count(n),rate.scope,rate.period,rate.desk,{
      measure:rate.desk+'.'+key,rentBand:band,selection:{band},scopeLine:meaning,periodLine:name(p)+' · '+rate.label+' · '+period(rate.desk+'.share30'),
      chartLabel:n.toLocaleString('en-US')+' renter households. '+meaning+'.'
    });
    return [rate,countCard('Households spending 30%+',num,'Of income on rent and utilities','households'),
      countCard('Households in this group',den,'Renters with a measured rent-to-income share','eligible')];
  }
  function earnings(p,s){
    const data=window.ATLAS_RENT_RECEIPTS.local,i=/^[0-2]$/.test(String(s.payGroup))?+s.payGroup:0;
    const group=data.groups[i], row=data.places[p.id], pair=[row?.pay?.[0]?.[i],row?.pay?.[1]?.[i]];
    const usable=r=>finite(r?.value)&&r.value>0&&finite(r.moe)&&r.moe<=.30*r.value;
    const scope=name(p)+' · '+group, desk='local-pay', [a,b]=pair;
    const comparable=pair.every(usable), clear=comparable && Math.abs(b.value-a.value)>Math.hypot(a.moe,b.moe);
    return [card('Median pay',comparable?(clear?signed(100*(b.value/a.value-1)):'Change uncertain'):'Unavailable',scope,capital(dollars('local-pay.change'))+' · '+period('local-pay.change'),desk,
      {measure:'local-pay.change',...(comparable?{payEstimates:pair,uncertain:!clear,chartLabel:'Annual earnings at the middle, '+dollars('local-pay.median')+'.'}:{})}),
      ...pair.map((r,j)=>card(j?'Later median pay':'Earlier median pay',usable(r)?money(r.value):'Unavailable',scope,
        period('local-pay.median',{surveyPeriod:j?1:0})+' · '+dollars('local-pay.median'),desk,{measure:'local-pay.median'}))];
  }
  function priceRecord(id){
    const values=window.ATLAS_ANNUAL_HOME_PRICES?.places[id],years=window.ATLAS_ANNUAL_HOME_PRICES?.years;
    if(!values || !finite(values[0]) || !finite(values.at(-1)))return null;
    const change=Number((100*(values.at(-1)/values[0]-1)).toFixed(3));
    return {first:values[0],last:values.at(-1),change,points:values.map((n,i)=>[years[i],n])};
  }
  function prices(p){
    const places=[{id:p.id,label:'Home price growth',name:name(p)}];
    if(p.kind==='county'){
      const st=window.ATLAS_SERIES.places[p.id.slice(0,2)];
      if(st)places.push({id:p.id.slice(0,2),name:st.name,label:'Statewide growth',wider:{id:p.id.slice(0,2),kind:'state',name:st.name}});
    }
    if(p.id!=='US')places.push({id:'US',name:'U.S.',label:'U.S. growth',wider:{id:'US',kind:'nation',name:'United States'}});
    return places.map(k=>{
      const r=priceRecord(k.id);

      return card(k.label,r?signed(r.change):'Unavailable',k.name+' · single-family homes',period('home-values.change')+' · '+dollars('home-values.change'),'home-values',
        {measure:'home-values.change',...(k.wider?{comparisonPlace:k.wider}:{}),...(r?{points:r.points,chartLabel:k.name+' annual house price index. Rates compare changes within a place.'}:{})});
    });
  }


  function latestPrices(p){
    const places=[{id:p.id,label:'Home prices, latest year',name:name(p)}];
    if(p.kind==='county'){
      const st=window.ATLAS_SERIES.places[p.id.slice(0,2)];
      if(st)places.push({id:p.id.slice(0,2),name:st.name,label:'Statewide, latest year',wider:{id:p.id.slice(0,2),kind:'state',name:st.name}});
    }
    if(p.id!=='US')places.push({id:'US',name:'U.S.',label:'U.S., latest year',wider:{id:'US',kind:'nation',name:'United States'}});
    return places.map(k=>{
      const r=priceRecord(k.id), pts=r?.points, a=pts?.at(-2)?.[1], b=pts?.at(-1)?.[1];
      const change=finite(a)&&finite(b)&&a>0?100*(b/a-1):null;
      return card(k.label,finite(change)?signed(change):'Unavailable',k.name+' · single-family homes',period('home-values.year-change')+' · '+dollars('home-values.year-change'),'home-values',
        {measure:'home-values.year-change',...(k.wider?{comparisonPlace:k.wider}:{}),...(r?{points:r.points,chartLabel:k.name+' annual house price index. Rates compare changes within a place.'}:{})});
    });
  }
  function mobility(p){
    const desk='childhood-opportunity',national=p.id==='US',period=facts().periodPhrase(desk+'.top-fifth',{},'short');
    const topFifth={measure:desk+'.top-fifth'};
    if(p.kind==='state')return [card('Statewide estimate','Unavailable',name(p)+' · choose a childhood county',period,desk,topFifth)];
    const row=national?window.ATLAS_NATIONAL_MOBILITY:window.ATLAS_CONTEXT.counties[p.id];
    const canShow=(value,se)=>finite(value)&&value>=0&&value<=100&&(national||
      (row.opportunity_match==='matched_code'&&finite(se)&&1.645*se<=10));
    if(!row)return [card('Reached top fifth','Unavailable',name(p)+' · parents at 25th percentile',period,desk,topFifth)];
    const top=row.reached_top_fifth_parent_p25_pct, goodTop=canShow(top,row.reached_top_fifth_parent_p25_se_pp);
    return [card('Reached top fifth',goodTop?pct(top):'Unavailable',name(p)+' · parents at 25th percentile',period,desk,goodTop?{...topFifth,share:top}:topFifth),
      ...[25,75].map(n=>{
        const rank=row['adult_income_rank_parent_p'+n],good=canShow(rank,row['adult_income_rank_parent_p'+n+'_se']);
        return card('Adult income rank',good?Number(rank.toFixed(1))+' / 100':'Unavailable',name(p)+' · parents at '+n+'th percentile',period,desk,{measure:desk+'.adult-rank',selection:{parentPercentile:n},...(good?{share:rank}:{})});
      })];
  }
  function readings(topic,s,p){
    if(topic==='housing'||topic==='rent-groups')return rentCards(p,s,topic);
    if(topic==='local-earnings')return earnings(p,s);
    if(topic==='buying')return prices(p);
    if(topic==='local-mobility')return mobility(p);
    return [];
  }


  window.ATLAS_PLACE_TOPIC_READINGS={ids,readings,priceRecord,latestPrices,severeRent,rentShareCard,rentAccount,housingCards};
})();
