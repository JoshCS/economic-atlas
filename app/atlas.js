(() => {
  'use strict';
  const {stories,news,date,dollars,count}=window.ATLAS_STORIES, storyDate=date;
  const bundle=window.ATLAS_RENT_RECEIPTS.series || window.ATLAS_SERIES || {series:[],places:{},placeMetric:{}};
  const investigations=window.ATLAS_INVESTIGATIONS;

  const FOLD=window.ATLAS_FOLD;

  const GV=window.ATLAS_GROUP_VIEWS;
  const surveys=[...(window.ATLAS_SURVEYS?.tables||[]),...(window.ATLAS_FAMILY_SECURITY||[]),...window.ATLAS_DISTRIBUTIONS.tables];
  const $=sel=>document.querySelector(sel);
  const out=$('#workspace-content');
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const link=(url,label)=>/^https:\/\//.test(url||'')?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:'';
  const sourceLinks=items=>(items||[]).map(s=>link(s.url,s.label)).join(' ');
  const us={id:'US',kind:'nation',name:'United States'};
  const placeIndex=new Map([[us.id,us]]);
  for(const [id,row] of Object.entries(bundle.places)) {
    if(id!=='US')placeIndex.set(id,{id,name:row.name,kind:id.length===2?'state':'county',stateId:id.length===5?id.slice(0,2):undefined});
  }
  for(const item of window.atlasPlaces||[]) if(item.id!=='US')placeIndex.set(item.id,{...item,name:bundle.places[item.id]?.name||item.name});
  const places=[...placeIndex.values()];
  const postalCodes=Object.fromEntries('01 AL;02 AK;04 AZ;05 AR;06 CA;08 CO;09 CT;10 DE;11 DC;12 FL;13 GA;15 HI;16 ID;17 IL;18 IN;19 IA;20 KS;21 KY;22 LA;23 ME;24 MD;25 MA;26 MI;27 MN;28 MS;29 MO;30 MT;31 NE;32 NV;33 NH;34 NJ;35 NM;36 NY;37 NC;38 ND;39 OH;40 OK;41 OR;42 PA;44 RI;45 SC;46 SD;47 TN;48 TX;49 UT;50 VT;51 VA;53 WA;54 WV;55 WI;56 WY;72 PR'.split(';').map(row=>row.split(' ')));
  const normalized=s=>' '+s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';
  const stateNames=places.filter(p=>p.kind==='state');
  const countyNames=places.filter(p=>p.kind==='county').map(p=>({p,phrase:normalized(p.name.split(',')[0])}));
  function candidatePlaces(query){
    const words=normalized(query);
    const explicit=countyNames.filter(({phrase})=>words.includes(phrase));


    const leading=normalized(query.split(':')[0]);
    const countyHits=explicit.length?explicit:countyNames.filter(({phrase})=>{
      const short=phrase.replace(/ (county|parish|borough|census area|municipality) $/,' ');
      return short!==phrase && (short===leading || words.includes(' in'+short) || words.includes(' describe'+short) || ['rent','housing','income','earnings','poverty','population','employment'].some(concept=>words.includes(' the'+short+concept+' ')));
    });
    if(!countyHits.length)return stateNames.filter(p=>words.includes(normalized(p.name)));
    let rest=words;
    for(const phrase of new Set(countyHits.map(hit=>hit.phrase)))rest=rest.replace(phrase,' ');
    const namedStates=stateNames.filter(p=>rest.includes(normalized(p.name))).map(p=>p.id);
    if(namedStates.length)return countyHits.map(hit=>hit.p).filter(p=>namedStates.includes(p.id.slice(0,2)));
    const qualified=countyHits.filter(({p,phrase})=>{
      const abbr=postalCodes[p.id.slice(0,2)]?.toLowerCase();
      return abbr && words.includes(phrase+abbr+' ');
    });
    return (qualified.length?qualified:countyHits).map(hit=>hit.p);
  }
  function questionFilters(query){
    const women=/\b(women|woman|female)\b/i.test(query),men=/\b(men|man|male)\b/i.test(query);
    const filters={};
    const fifths=[/lowest|bottom|poorest|first/i,/second/i,/middle|third/i,/fourth/i,/highest|top|richest|fifth fifth/i];
    const ranked=query.match(/\b(lowest|bottom|poorest|first|second|middle|third|fourth|highest|top|richest)\s+(?:income[ -])?(?:fifth|quintile|20\s*%)/i);
    if(ranked)filters.incomeFifth='q'+(fifths.findIndex(r=>r.test(ranked[1]))+1);
    if(/thirties|30s|30[–-]39/i.test(query))filters.rankUniverse='thirties';
    if(women||men)filters.payGroup=women&&men?'0':women?'2':'1';
    if(/rent|hous/i.test(query) && /\b(under|below|less than)\s*\$?50(?:,?000|k)\b/i.test(query))filters.band='under50';
    const years=[...query.matchAll(/\b(20[012]\d)\b/g)].map(m=>m[1]);
    const parentYear=years.at(-1);
    if(parentYear&&Object.hasOwn(window.ATLAS_ASEC_PARENTS.years,parentYear))filters.parentSurveyYear=parentYear;
    if(/unemployed|jobless/i.test(query))filters.parentWorkGroup='unemployed';
    else if(/outside the labo[u]?r force/i.test(query))filters.parentWorkGroup='outside';
    else if(/\bemployed\b/i.test(query))filters.parentWorkGroup='employed';
    const buyerAge=query.match(/\b(25|35)\s*[-–]\s*(34|44)\b/);
    const ageBand=buyerAge?.[0].replace(/\s/g,'').replace('–','-');
    if(['25-34','35-44'].includes(ageBand)){filters.buyerAge=ageBand;filters.ownershipAge=ageBand==='25-34'?'2':'3';}
    return filters;
  }
  function placeFromQuestion(q){const found=candidatePlaces(q);return found.length===1?found[0]:null;}
  const format=(v,f)=>f==='money'?dollars(v):f==='dollars1'?'$'+v.toFixed(1):f==='dollars2'?'$'+v.toFixed(2):f==='pct'?Number(v.toFixed(1))+'%':f==='pct0'?(Math.round(v)||0)+'%':f==='pct1'?v.toFixed(1)+'%':f==='signedpct'?(v>0?'+':'')+Number(v.toFixed(1))+'%':f==='signedpct1'?(v>0?'+':'')+v.toFixed(1)+'%':f==='points1'?(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1)+' pts':

    f==='smoney'?(v<0?'-':'+')+dollars(Math.abs(v)):f==='spts'?(v<0?'-':'+')+Math.abs(v).toFixed(1)+' pts':f==='dollars0'?'$'+Math.round(v):f==='rank'?v.toFixed(1):

    f==='in100'?(Math.round(v)<=0?'Almost none':Math.round(v)>=100?'Nearly all':Math.round(v)+' in 100'):String(v);

  const filterDefaults={comparison:'2019-2024',payGroup:'0',band:''};
  const topicFilters=['comparison','payGroup','band','ownershipAge','budgetProfile','budgetFood','budgetCare','budgetYear','showBudgetHistory','costFifth','incomeYear','showIncomeContext',
    'careAge','careFrom','careYear','housingMeasure','housingWindow','housingFrom','housingTo','foodMode','priceMap','tenureMetric','wavePair','buyerAge','buyerStart','buyerEnd',
    'parentMode','parentSurveyYear','parentWorkGroup','parentWorkStart','parentHistoricalStart','parentHistoricalYear','incomeFifth','rankUniverse','savingYear','childWealthFifth',
    'wealthMetric','foodBudgetYear','tableYear','ageBridge','foodDenominator',

    'periodFor','periodFrom','periodTo','periodShown','periodCompare',

    'groupView'];
  const freshFilters=()=>Object.fromEntries(topicFilters.map(k=>[k,Object.hasOwn(filterDefaults,k)?filterDefaults[k]:undefined]));
  let page={view:'story',story:'housing',place:'US',origin:'',original:'',desk:'place',search:'',showResults:false,layer:'rent',...filterDefaults};
  const history=[];


  const forward=[];
  let stepNow=0, silentPops=0, stampNextStep=false;
  const browserStep=()=>{const n=window.history.state?.atlasStep;return Number.isInteger(n)?n:null;};
  function recordStep(){
    history.push({...page});if(history.length>80)history.shift();
    forward.length=0;stepNow++;
    const stamp=stampNextStep;stampNextStep=false;
    try{const url=new URL(location.href);
      const hasExample=url.searchParams.has('example');if(hasExample)url.searchParams.delete('example');
      window.history[stamp?'replaceState':'pushState']({atlasStep:stepNow},'',hasExample?url.href:undefined);}catch(e){}
  }
  let wireIndex=0, lookupOrder=[], globe, csvData=null;
  let layers, mapMeasures=[], mapFilterKey, heldMap=null, drawnHold;



  let mapView=null;


  const defaultView=()=>topicFilters.every(k=>{const v=page[k], d=Object.hasOwn(filterDefaults,k)?filterDefaults[k]:undefined;return v===d||v===undefined&&d===undefined||(v===''||v===null)&&d===undefined;});
  const mapSel=()=>heldMap||mapView||page;
  const place=()=>placeIndex.get(page.place)||us;
  const mapPlace=()=>placeIndex.get(mapSel().place)||us;
  const dataForPlace=()=>bundle.places[page.place];
  function speak(msg){$('#announcer').textContent=msg;}
  function focusReading(){
    const heading=out.querySelector('h1');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
  const readingViewportTop = () => Math.max(0,$('.mast').getBoundingClientRect().bottom);

  function go(changes, remember=true, reveal=true, kind=''){
    if(remember)recordStep();
    const old=page, oldPlace=page.place;
    const changedLayer=Object.hasOwn(changes,'layer') && changes.layer!==page.layer;
    const newQuestion=['story','view','desk'].some(k=>Object.hasOwn(changes,k)&&changes[k]!==old[k]);
    page={...page,priceMap:changedLayer?undefined:page.priceMap,...(newQuestion&&!Object.hasOwn(changes,'tab')?{tab:undefined}:{}),...((newQuestion||kind==='filter')&&!Object.hasOwn(changes,'fold')?{fold:undefined}:{}),...(newQuestion?{foldSel:undefined,foldOpen:undefined}:{}),...(Object.hasOwn(changes,'story')&&changes.story!==old.story?{groupView:undefined}:{}),...changes};
    if(newQuestion)revealedFold=null;
    page=unfold(page,old);
    mapView=null;
    if(!heldMap && oldPlace!==page.place) focusMap();
    render();

    if(oldPlace!==page.place&&page.view==='story'&&matchMedia('(max-width:730px)').matches){const s=$('#phone-answer'),r=s?.getBoundingClientRect();if(s&&!s.hidden&&(r.top<0||r.bottom>innerHeight))s.scrollIntoView({block:'nearest'});}
    if(['story','desk'].includes(page.view))speak(out.querySelector('h1')?.textContent||'Updated');
    if(changes.view && reveal){
      focusReading();
      const top=out.getBoundingClientRect().top;
      if(top<readingViewportTop() || (matchMedia('(max-width:730px)').matches && top>innerHeight/2))$('#investigation').scrollIntoView({block:'start'});
    }

    if(page.view==='story'&&page.fold&&(Object.hasOwn(changes,'fold')||FOLD.folded(changes.story)))revealFold();
  }

  function unfold(p,before=null){
    if(p.view!=='story'||!FOLD.folded(p.story))return p;
    const t=FOLD.target(p.story);

    if(t.desk)return {...p,...deskSelection(t.desk,{},p),story:before&&FOLD.listed(before.story)?before.story:'housing',fold:undefined};
    return {...p,...freshFilters(),story:t.story,layer:storyLayer(t.story),fold:t.fold,tab:t.tab};
  }
  function showStep(before){mapView=null;if(!heldMap && before!==page.place)focusMap();render();focusReading();}

  function back(){
    if(!history.length)return;
    const before=page.place;forward.push({...page});page=history.pop();stepNow--;showStep(before);
    if(browserStep()!==null&&browserStep()!==stepNow){silentPops++;try{window.history.back();}catch(e){silentPops--;}}
  }
  function browserMoved(event){
    if(silentPops>0){silentPops--;return;}
    const target=Number.isInteger(event.state?.atlasStep)?event.state.atlasStep:null;
    if(target===null)return;
    const before=page.place;let moved=false;
    while(stepNow>target&&history.length){forward.push({...page});page=history.pop();stepNow--;moved=true;}
    while(stepNow<target&&forward.length){history.push({...page});page=forward.pop();stepNow++;moved=true;}
    stepNow=target;
    if(moved){showStep(before);return;}

    const story=linkedStory();
    if(story&&(page.view!=='story'||story!==page.story||linkedGroup()!==(page.groupView||'')))go({...freshFilters(),view:'story',story,layer:storyLayer(story),groupView:linkedGroup()||undefined,original:'',rootQuestion:'',origin:'',ageBridge:''},false,false);
  }
  function focusMap(){
    const p=mapPlace();
    if(!globe)return;
    if(p.id==='US')globe.reset();
    else if((window.atlasPlaces||[]).some(x=>x.id===p.id))globe.focus(p);
    else if(p.kind==='county')globe.focus(placeIndex.get(p.id.slice(0,2))||us);
    else globe.focus(p);
  }


  function selectPlace(p,fromGlobe=false,onMap=fromGlobe){
    if(!p)return;
    if(p.id===page.place && p.id===mapPlace().id){
      if(!fromGlobe)focusMap();
      $('#place-input').value='';$('#place-results').hidden=true;
      return;
    }
    recordStep();page={...page,place:p.id};if(mapView)mapView={...mapView,place:p.id};
    if(page.view==='desk'&&page.desk==='asec-cross')page.cube=[investigations.regionFor(p.id),...(page.cube||['*','*','*']).slice(1)];
    if(heldMap&&onMap){
      heldMap={...heldMap,place:p.id};
      if(heldMap.view==='desk'&&heldMap.desk==='asec-cross')heldMap.cube=[investigations.regionFor(p.id),...(heldMap.cube||['*','*','*']).slice(1)];
    }
    if(!fromGlobe&&(!heldMap||onMap))focusMap();
    $('#place-input').value='';$('#place-results').hidden=true;render();speak('Selected '+place().name);
  }



  function chart(c,opts={}){
    if(!c)return '';
    const caption=opts.title||c.title, tag=P.tagHtml(opts.tag,esc);
    const head=`<figcaption>${tag}<span class="figure-title">${esc(caption)}</span></figcaption>`;
    const note=opts.note?'<p class="figure-note">'+esc(opts.note)+'</p>':'';


    const date=k=>/^\d{4}$/.test(String(k))?String(k):storyDate(k);
    if(c.kind==='columns'){
      const rows=c.values.filter(([,v])=>Number.isFinite(v));
      if(!rows.length)return '';
      const hi=Math.max(0,...rows.map(r=>r[1])), lo=Math.min(0,...rows.map(r=>r[1])), span=hi-lo||1;

      const Y=v=>6+74*(hi-v)/span, w=298/rows.length, zero=Y(0);
      const cols=rows.map(([k,v],i)=>{const x=43+i*w+w*.18, bw=w*.64;
        return v===0?`<circle class="end tie" cx="${(x+bw/2).toFixed(2)}" cy="${zero.toFixed(2)}" r="2.6"><title>${esc(k+': '+format(v,c.format))}</title></circle>`:
          `<rect class="column" x="${x.toFixed(2)}" y="${Math.min(zero,Y(v)).toFixed(2)}" width="${bw.toFixed(2)}" height="${Math.abs(Y(v)-zero).toFixed(2)}"><title>${esc(k+': '+format(v,c.format))}</title></rect>`;}).join('');
      const at=(px,py,cls,text)=>'<span class="'+cls+'" style="left:'+(100*px/360).toFixed(2)+'%;top:'+(100*py/100).toFixed(2)+'%">'+esc(text)+'</span>';
      const ticks=[hi,0,lo].filter((v,i,a)=>a.indexOf(v)===i&&(v===0||Math.abs(Y(v)-zero)>=22)).map(v=>at(40,Y(v),'axis y',format(v,c.format))).join('');
      const said=rows.map(([k,v])=>k+' '+format(v,c.format)).join(', ');
      return `<figure class="figure line columns${opts.estimate?' estimate':''}">${head}<div class="chart-wrap"><svg class="chart" viewBox="0 0 360 100" role="img" aria-label="${esc(caption+': '+said)}"><line class="zero" x1="43" x2="341" y1="${zero.toFixed(2)}" y2="${zero.toFixed(2)}"/>${cols}</svg>${ticks}${at(43+w/2,92,'axis x-first',rows[0][0])}${at(341-w/2,92,'axis x-last',rows.at(-1)[0])}</div>${note}</figure>`;
    }
    if(c.kind==='strip')return strip(c,head,note);



    if(c.kind==='pairs'){const top=Math.max(...c.rows.flatMap(r=>r.items.map(x=>x.value)).filter(Number.isFinite),0)||1;
      return '<figure class="figure bars pairs">'+head+(c.subtitle?'<p class="parts-sub">'+esc(c.subtitle)+'</p>':'')+c.rows.map(r=> '<p class="pairs-head">'+esc(r.label)+'</p>'+r.items.map((x,i)=>'<div class="bar-row'+(i===r.items.length-1?' chosen':'')+'" data-chosen="'+(i===r.items.length-1)+'"><span>'+esc(x.period)+'</span><span class="bar-space" aria-hidden="true"><i data-value="'+x.value+'" style="left:0;width:'+(100*x.value/top).toFixed(3)+'%"></i></span><strong>'+esc(x.text)+'</strong></div>').join('')).join('')+note+'</figure>';}
    if(c.kind==='parts')return parts(c,head);
    if(c.kind==='bars'){
      const rows=c.values.filter(([,v])=>Number.isFinite(v));

      const bench=c.benchmark&&Number.isFinite(c.benchmark.value)?c.benchmark:null;
      const track=!!(c.outOf100||c.format==='per100')&&rows.every(([,v])=>v>=0&&v<=100);
      const hi=track?100:Math.max(0,...rows.map(r=>r[1]),...(bench?[bench.value]:[])), lo=track?0:Math.min(0,...rows.map(r=>r[1]));
      const span=hi-lo||1, zero=100*(0-lo)/span;
      const margins=c.margins||[];
      const shown=c.gapText?c.values:rows;
      return `<figure class="figure bars${track?' tracked':''}${opts.estimate?' estimate':''}" data-scale="${track?100:'max'}">${head}${shown.map(([k,v],i)=>{
        const chosen=(c.chosen||[]).includes(k), at=c.gapText?i:c.values.indexOf(rows[i]);
        const chosenAttr=c.chosen?` data-chosen="${chosen}"`:'';
        if(!Number.isFinite(v))return `<div class="bar-row gap${chosen?' chosen':''}"${chosenAttr}><span>${esc(k)}</span><span class="bar-space" aria-hidden="true"></span><strong>${esc(c.gapText)}</strong></div>`;
        const wide=Number.isFinite(margins[c.gapText?at:i])&&margins[c.gapText?at:i]>=0.1*Math.abs(v), guess=!!c.rowEstimates?.[at];
        const left=v<0?zero-100*(-v)/span:zero, width=100*Math.abs(v)/span;
        const go=c.links?.[i];

        const name=go?`<button class="link-btn bar-link" data-desk="${esc(go.desk)}"${go.rentBand!==undefined?` data-rent-band="${esc(go.rentBand)}"`:''}${go.measure?` data-measure="${esc(go.measure)}"`:''} aria-label="${esc(go.label+'. Open the source table')}">${esc(k)}</button>`:`<span>${esc(k)}</span>`;

        const rest=c.rest&&track?' · '+format(100-v,c.format):'';
        const line=bench?`<b class="bench" style="left:${(100*(bench.value-lo)/span).toFixed(3)}%"></b>`:'';
        return `<div class="bar-row${wide?' wide':''}${chosen?' chosen':''}${guess?' estimate-row':''}"${chosenAttr}>${name}<span class="${track?'bar-track':'bar-space'}" aria-hidden="true">${lo<0?'<b class="zero-line" style="left:'+zero.toFixed(3)+'%"></b>':''}<i data-value="${v}" style="left:${left.toFixed(3)}%;width:${width.toFixed(3)}%"></i>${line}</span><strong>${esc(format(v,c.format)+rest)}${wide?' <small>wide margin</small>':''}${guess?' <small>estimate</small>':''}</strong></div>`;
      }).join('')}${bench?`<p class="figure-note bench-key" data-benchmark="${bench.value}">Dashed line: ${esc(bench.label)}${bench.valueShown?', '+esc(format(bench.value,c.format)):''}${c.benchNote?'. '+esc(c.benchNote):''}</p>`:''}${note}</figure>`;
    }


    const ownNote=note||(c.note?'<p class="figure-note">'+esc(c.note)+'</p>':'');
    if(c.kind==='intervals'){
      const rows=c.values.map(([k,v],i)=>({k,v,lo:c.intervals?.[i]?.[0],hi:c.intervals?.[i]?.[1]})).filter(r=>Number.isFinite(r.v));
      const ends=rows.flatMap(r=>[r.v,r.lo,r.hi]).filter(Number.isFinite);
      let lo=c.axis?c.axis[0]:Math.min(0,...ends), hi=c.axis?c.axis[1]:Math.max(0,...ends);

      if(!c.axis){const span=(hi-lo)||1, p=10**Math.floor(Math.log10(span/20)), step=[1,2,5,10].find(n=>n*p>=span/20)*p;lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;if(hi===lo)hi=lo+step;}
      const pos=n=>(100*(n-lo)/((hi-lo)||1)).toFixed(3)+'%';
      const zero=lo<0&&hi>0?`<span class="interval-zero" style="left:${pos(0)}"></span>`:'';
      const ranged=r=>Number.isFinite(r.lo)&&Number.isFinite(r.hi);
      const crosses=r=>ranged(r)&&r.lo<0&&r.hi>0;
      const axisValue=r=>c.format==='smoney'?(r<0?'-':'')+dollars(Math.abs(r)):c.format==='spts'?Number(r.toFixed(1))+' pts':c.format==='rank'?String(Number(r.toFixed(1))):format(r,c.format);

      const near=n=>Math.abs((n-0)/((hi-lo)||1))<.15;
      const scale=c.axis?`<div class="interval-axis" aria-hidden="true"><div class="interval-scale"><span>${esc(axisValue(lo))}</span><span>${esc(axisValue(hi))}</span></div></div>`:
        `<div class="interval-axis" aria-hidden="true"><div class="interval-scale"><span>${zero&&near(lo)?'':esc(axisValue(lo))}</span>${zero?'<span class="interval-scale-zero" style="left:'+pos(0)+'">'+esc(axisValue(0))+'</span>':''}<span>${zero&&near(hi)?'':esc(axisValue(hi))}</span></div></div>`;
      return `<figure class="figure intervals${opts.estimate?' estimate':''}">${head}${rows.map(r=>`<div class="bar-row interval-row"><span>${esc(r.k)}</span><span class="interval-space" aria-hidden="true">${zero}${ranged(r)?`<span class="interval-range" style="left:${pos(r.lo)};width:${(100*(r.hi-r.lo)/((hi-lo)||1)).toFixed(3)}%"></span>`:''}<span class="interval-point" data-value="${r.v}" style="left:${pos(r.v)}"></span></span><strong>${esc(format(r.v,c.format))}${c.markZero&&crosses(r)?' <small>range includes zero</small>':''}</strong></div>`).join('')}${scale}${ownNote}</figure>`;
    }

    if(c.kind==='dots'){
      const panels=(c.panels||[{label:'',values:c.values,format:c.format}]).map(pn=>({...pn,values:pn.values.filter(([,v])=>Number.isFinite(v))})).filter(pn=>pn.values.length);
      if(!panels.length)return '';
      const at=(px,py,cls,text,H)=>'<span class="'+cls+'" style="left:'+(100*px/360).toFixed(2)+'%;top:'+(100*py/H).toFixed(2)+'%">'+esc(text)+'</span>';

      return `<figure class="figure dots">${head}${panels.map((pn,n)=>{
        const years=pn.values.map(([k])=>Number(k)), x0=Math.min(...years), x1=Math.max(...years), top=Math.max(...pn.values.map(([,v])=>v))||1;
        const x=k=>43+250*(Number(k)-x0)/Math.max(1,x1-x0), y=v=>40-32*v/top;
        const first=pn.values[0], last=pn.values.at(-1), years_=n===panels.length-1, H=years_?52:44;
        return `<div class="dots-panel"><p class="dots-label">${esc(pn.label)}</p><div class="chart-wrap"><svg class="chart" viewBox="0 0 360 ${H}" role="img" aria-label="${esc(pn.label+': '+pn.values.map(([k,v])=>k+' '+format(v,pn.format)).join(', '))}"><line class="grid" x1="43" x2="293" y1="40" y2="40"/>${pn.values.map(([k,v])=>`<circle class="end" data-value="${v}" cx="${x(k).toFixed(2)}" cy="${y(v).toFixed(2)}" r="3"/>`).join('')}</svg>${at(36,40,'axis y','0',H)}${at(x(first[0]),y(first[1]),'axis dots-first',format(first[1],pn.format),H)}${at(x(last[0])+5,y(last[1]),'axis dots-last',format(last[1],pn.format),H)}${years_?at(43,49,'axis x-start',String(first[0]),H)+at(293,49,'axis x-end',String(last[0]),H):''}</div></div>`;
      }).join('')}${ownNote}</figure>`;
    }

    if(c.lines){
      const all=c.lines.flatMap(l=>l.series.filter(([,v])=>Number.isFinite(v)));
      if(!all.length)return '';
      const keys=all.map(([k])=>k).sort(), s0=keys[0], s1=keys.at(-1), mk=k=>Number(k.slice(0,4))*12+Number(k.slice(5,7)||1);
      const lo=Math.min(...all.map(([,v])=>v)), hi=Math.max(...all.map(([,v])=>v)), padL=(hi-lo)*.11||1;
      const X=k=>43+298*(mk(k)-mk(s0))/Math.max(1,mk(s1)-mk(s0)), Y=v=>99-84*(v-lo+padL)/(hi-lo+2*padL);

      const fmt=v=>c.money?'$'+Math.round(v):c.pct0?Math.round(v)+'%':String(Number(v.toFixed(1)));
      const at=(px,py,cls,text)=>'<span class="'+cls+'" style="left:'+(100*px/360).toFixed(2)+'%;top:'+(100*py/128).toFixed(2)+'%">'+esc(text)+'</span>';
      const paths=c.lines.map((l,i)=>{let d='',pen=false,prev=null;for(const [k,v] of l.series){if(!Number.isFinite(v)){pen=false;continue;}const gap=prev!==null&&k.length===7&&mk(k)-prev>1;d+=(pen&&!gap?' L':' M')+X(k).toFixed(2)+' '+Y(v).toFixed(2);pen=true;prev=mk(k);}
        return '<path class="series'+(i?' second':'')+'" d="'+d+'"/>';}).join('');
      const ends=c.lines.map(l=>{const e=l.series.filter(([,v])=>Number.isFinite(v)).at(-1);return {l,e};});


      const top=ends.reduce((t,x,i)=>Y(x.e[1])<Y(ends[t].e[1])?i:t,0);
      const words=ends.map(({l,e},i)=>at(X(e[0]),Y(e[1]),'axis line-end '+(i===top?'above':'below'),l.label+' · '+fmt(e[1]))).join('');
      const said=ends.map(({l,e})=>l.label+' '+fmt(e[1])).join('; ');
      return `<figure class="figure line lines">${head}<div class="chart-wrap"><svg class="chart" viewBox="0 0 360 128" role="img" aria-label="${esc(caption+' · '+date(s0)+' to '+date(s1)+' · '+said)}">${lo<=100&&hi>=100?`<line class="grid" x1="43" x2="341" y1="${Y(100)}" y2="${Y(100)}"/>`:''}${paths}${ends.map(({e},i)=>`<circle class="end" cx="${X(e[0])}" cy="${Y(e[1])}" r="3.2"/>`).join('')}</svg>${lo<=100&&hi>=100?at(36,Y(100),'axis y',fmt(100)):''}${at(43,118,'axis x-start',date(s0))}${at(341,118,'axis x-end',date(s1))}${words}</div>${note}</figure>`;
    }

    const rows=c.series||c.values;
    const observed=rows.filter(([,v])=>Number.isFinite(v));
    if(!observed.length)return '';
    const start=rows[0][0],end=rows.at(-1)[0];
    const monthKey=k=>Number(k.slice(0,4))*12+Number(k.slice(5,7)||1);
    const vals=observed.map(row=>row[1]);const min=Math.min(...vals),max=Math.max(...vals);
    const pad=(max-min)*.11||1;
    const x=k=>43+298*(monthKey(k)-monthKey(start))/Math.max(1,monthKey(end)-monthKey(start));
    const y=v=>99-84*(v-min+pad)/(max-min+2*pad);
    const short=v=>c.cents?'$'+v.toFixed(2):c.money?'$'+Math.round(v):c.pct?Number(v.toFixed(1))+'%':Number(v.toFixed(1));
    const legendV=[max,(min+max)/2,min].filter((v,i,a)=>a.indexOf(v)===i);
    let path='',pen=false,lastKey=null;
    for(const [k,v] of rows){
      if(!Number.isFinite(v)){pen=false;continue;}
      const gap=lastKey!==null && k.length===7 && monthKey(k)-lastKey>1;
      path+=(pen&&!gap?' L':' M')+x(k).toFixed(2)+' '+y(v).toFixed(2);
      pen=true;lastKey=monthKey(k);
    }
    const last=observed.at(-1), lastLabel=short(last[1])+' · '+date(last[0]);

    const at=(px,py,cls,text)=>'<span class="'+cls+'" style="left:'+(100*px/360).toFixed(2)+'%;top:'+(100*py/128).toFixed(2)+'%">'+esc(text)+'</span>';

    if(c.labels){
      const dots=c.labels.map(([k,v])=>`<circle class="end" cx="${x(k)}" cy="${y(v)}" r="3.7"/>`).join('');
      const words=c.labels.map(([k,v,text,role])=>at(x(k),y(v),'axis point-label point-'+(role||'mid'),text)).join('');
      const said=c.labels.map(([,,text])=>text).join('; ');
      return `<figure class="figure line labelled${opts.estimate?' estimate':''}">${head}<div class="chart-wrap"><svg class="chart" viewBox="0 0 360 128" role="img" aria-label="${esc(caption+' · '+said)}"><line class="grid" x1="43" x2="341" y1="${y(min)}" y2="${y(min)}"/><path class="series" d="${path}"/>${dots}</svg>${words}</div>${note}</figure>`;
    }
    return `<figure class="figure line${opts.estimate?' estimate':''}">${head}<div class="chart-wrap"><svg class="chart" viewBox="0 0 360 128" role="img" aria-label="${esc(caption+' · '+date(start)+' to '+date(end)+', '+short(vals[0])+' to '+short(last[1]))}">${legendV.map(v=>`<line class="grid" x1="43" x2="341" y1="${y(v)}" y2="${y(v)}"/>`).join('')}<path class="series" d="${path}"/><circle class="end" cx="${x(last[0])}" cy="${y(last[1])}" r="3.7"/></svg>${legendV.map(v=>at(36,y(v),'axis y',short(v))).join('')}${at(43,118,'axis x-start',date(start))}${at(341,118,'axis x-end',date(end))}${at(x(last[0]),y(last[1]),'axis end-label',lastLabel)}</div>${note}</figure>`;
  }


  function strip(c,head,note){
    const rows=c.values.filter(([,v])=>Number.isFinite(v)&&v>=0), total=rows.reduce((t,[,v])=>t+v,0);
    if(!rows.length||!(total>0))return '';
    const shares=rows.map(([,v])=>100*v/total), whole=shares.map(Math.floor);
    shares.map((v,i)=>[v-whole[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,100-whole.reduce((t,v)=>t+v,0)).forEach(([,i])=>whole[i]++);

    const label=i=>{const e=wording.edgeShare(whole[i]);return e?e[0].toUpperCase()+e.slice(1):whole[i]+' in 100';};
    return `<figure class="figure strip" data-scale="100">${head}<div class="strip-bar" role="img" aria-label="${esc(rows.map(([k],i)=>k+': '+label(i)).join('; '))}">${rows.map(([,v],i)=>`<i class="strip-part part-${i}" data-value="${v}" style="width:${shares[i].toFixed(3)}%"></i>`).join('')}</div>`+
      `<ul class="strip-key">${rows.map(([k],i)=>`<li><span class="strip-swatch part-${i}" aria-hidden="true"></span><span>${esc(k)}</span><strong>${label(i)}</strong></li>`).join('')}</ul>${note}</figure>`;
  }



  const keepTogether=t=>t.replace(/\(([^()]*)\)/g,'<span class="keep-line">($1)</span>');
  function parts(c,head){
    const total=c.values.reduce((t,[,v])=>t+(Number.isFinite(v)?v:0),0);
    if(!(total>0))return '';
    const widths=c.values.map(([,v])=>100*v/total), n=widths.length, role=i=>i===0?'p-first':i===n-1?'p-last':'p-mid';
    const start=i=>widths.slice(0,i).reduce((t,v)=>t+v,0), b=c.bracket;
    const sub=c.subtitle?'<p class="parts-sub">'+esc(c.subtitle)+'</p>':'';
    const over=b?'<p class="parts-over">'+esc(b.text)+'</p><div class="parts-bracket" aria-hidden="true" style="margin-left:'+start(b.from).toFixed(3)+'%"></div>':'';
    const bar='<div class="parts-bar" role="img" aria-label="'+esc(c.labels.join('; ')+(b?'; '+b.text:''))+'">'+widths.map((w,i)=>'<i class="parts-part '+role(i)+'" data-value="'+c.values[i][1]+'" style="width:'+w.toFixed(3)+'%"></i>').join('')+'</div>';
    const key='<div class="parts-key">'+c.labels.map((t,i)=>'<span class="parts-label '+role(i)+'" style="flex-grow:'+widths[i].toFixed(3)+'">'+keepTogether(esc(t))+'</span>').join('')+'</div>';
    return '<figure class="figure parts" data-scale="100">'+head+sub+over+bar+key+'</figure>';
  }





  const whoNotes=(t,c='who-scope')=>t?'<p class="context '+c+'">'+esc(t)+'</p>':'';











  const edge=n=>n<=0?'almost none':n>=100?'nearly all':String(n);
  const rentRows=(rows,heads)=>'<div class="cf-table" role="table">'+(rows.some(r=>r.E!==undefined)||rows.length>1?'<div class="cf-head" role="row"><span class="cf-name" role="columnheader"><span class="sr-only">Group</span></span><span class="cf-then" role="columnheader">'+esc(heads[0])+'</span><span class="cf-arrow" aria-hidden="true"></span><span class="cf-now" role="columnheader">'+esc(heads[1])+'</span><span class="cf-size" role="columnheader"><span class="sr-only">Change</span></span></div>':'')+
    rows.map(r=>'<div class="cf-row'+(r.E===undefined?' cf-one':'')+(r.outcome==='no clear change'||r.few?' cf-none':'')+'" role="row" data-k="'+r.k+'"><span class="cf-name" role="rowheader">'+esc(r.label)+'</span>'+
      (r.E===undefined?'<span class="cf-span" role="cell">'+esc(r.text)+'</span>':'<span class="cf-then" role="cell">'+edge(r.E)+'</span><span class="cf-arrow" aria-hidden="true">→</span><span class="sr-only"> then </span><span class="cf-now" role="cell">'+edge(r.L)+'</span><span class="cf-size" role="cell">'+esc(r.size)+'</span>')+'</div>').join('')+'</div>';


  const rentStoryHtml=(s,links=[],full=false)=>{
    if(!s)return '';
    const lk=links.filter(Boolean).map(l=>' <button type="button" class="link-btn" data-open-tab="'+esc(l.tab)+'">'+esc(l.label)+'</button>').join('');
    const on=k=>full||!s.first||s.first.includes(k), own=s.family==='own', showRows=full||s.firstRows!==false, groups=showRows&&s.rows.some(r=>r.k);
    const fig='<figure class="figure change-figure rent-figure" data-pattern="'+esc(s.pattern)+'"><p class="figure-title cf-title">'+esc(s.title)+'</p>'+(groups?'<p class="context cf-years">'+esc(s.note+' '+s.dollars)+'</p>':'')+(showRows&&s.rows.length?rentRows(s.rows,s.heads):'')+
      (s.longView&&on('long')?'<p class="cf-long" data-fit-block="long">'+esc(s.longView)+'</p>':'')+'</figure>';
    const said=s.sentences.filter(x=>on(x[0])).map(x=>x[1]);
    const rent=s.rent?'<p class="rent-line">'+esc(s.rent)+'</p>':'';
    const why=said.length?'<p class="rent-why">'+esc(said.join(' '))+'</p>':'';
    const w7=s.w7&&on('w7')?'<p class="rent-w7" data-fit-block="w7">'+esc(s.w7)+'</p>':'';
    const table=s.table&&on('table')?'<section class="cf-wider"><h3 class="cf-wider-head">'+esc(s.table.head)+'</h3><p class="context cf-years" data-fit-short="'+esc(s.note)+'" data-fit-long="'+esc(s.note+' '+s.dollars)+'">'+esc(s.note+' '+s.dollars)+'</p>'+rentRows(s.table.rows,s.heads)+(s.table.contra?'<p class="context cf-contra">'+esc(s.table.contra)+'</p>':'')+'</section>':'';

    return '<div class="rent-story" data-family="'+esc(s.family)+'">'+fig+(own||!showRows?rent+why:why+rent)+w7+table+(lk?'<p class="context cf-note">'+lk.trim()+'</p>':'')+'</div>';
  };
  const changeFigureHtml=(cf,whoHere=true,links)=>{if(!cf)return '';if(!cf.earlierView&&cf.family)return rentStoryHtml(cf,links);const top=Math.max(10,...cf.rows.map(r=>Math.abs(r.n)));
    const needs=cf.needsWhatChanged&&cf.plainTitle, title=needs&&!whoHere?cf.plainTitle:cf.title;

    return '<figure class="figure change-figure" data-fit-block="figure"'+(needs?' data-cause-title="'+esc(cf.title)+'" data-plain-title="'+esc(cf.plainTitle)+'"':'')+'><p class="figure-title cf-title">'+esc(title)+'</p>'+(cf.scope?'<p class="context cf-scope">'+esc(cf.scope)+'</p>':'')+'<p class="context cf-years">'+esc(cf.years)+'</p>'+
    '<div class="cf-rows" role="list">'+cf.rows.map(r=>'<div class="cf-row'+(r.outcome==='no clear change'?' cf-none':'')+'" role="listitem"><span class="cf-name">'+esc(r.label)+'</span><span class="cf-bar" aria-hidden="true">'+(r.n?'<i class="'+(r.n>0?'cf-up':'cf-down')+'" data-n="'+r.n+'" style="width:'+(50*Math.min(1,Math.max(.04,Math.abs(r.n)/top))).toFixed(2)+'%"></i>':'')+'</span><span class="cf-size">'+esc(r.size)+'</span></div>').join('')+'</div>'+
    '<p class="context cf-note">'+esc(cf.notes.join(' '))+[cf.link,cf.link2].filter(Boolean).map(l=>' <button type="button" class="link-btn" data-open-tab="'+esc(l.tab)+'">'+esc(l.label)+'</button>').join('')+'</p></figure>';};

  const ownChangeHtml=oc=>oc?'<div class="change-box own-change" data-fit-block="figure"><p class="change-label">'+esc(oc.title)+'</p>'+changeHtml(oc.levels)+'<p class="context cf-note">'+esc(oc.note)+[oc.link,oc.link2].filter(Boolean).map(l=>' <button type="button" class="link-btn" data-open-tab="'+esc(l.tab)+'">'+esc(l.label)+'</button>').join('')+'</p></div>':'';


  const rentPageHtml=acc=>acc.noFigure?'<p class="answer">'+esc(acc.answer.join(' '))+'</p>'+(acc.instead?.account?.rentPage?'<h2 class="account-place">'+esc(acc.instead.heading)+'</h2>'+window.ATLAS_RENT_PAGE.html(acc.instead.account.rentPage):''):window.ATLAS_RENT_PAGE.html(acc.rentPage);
  function accountHtml(acc,after=''){

    const picks=acc.placePicks?'<h2 class="account-place">'+esc(acc.placePicks.heading)+'</h2><div class="account-next place-picks">'+acc.placePicks.places.map(x=>'<button type="button" class="topic-button" data-pick="'+esc(x.id)+'">'+esc(x.name)+'</button>').join('')+'</div>':'';
    if(acc.noFigure)return '<p class="answer"'+(acc.phone?' data-phone="'+esc(acc.phone)+'"':'')+'>'+esc(acc.answer.join(' '))+'</p>'+after+picks+(acc.instead?'<h2 class="account-place">'+esc(acc.instead.heading)+'</h2>'+accountHtml(acc.instead.account):'');
    const f=acc.figure, margin=P.marginWords(acc.margin), under=acc.placement?.notIncluded==='under-answer';

    return '<p class="answer"'+(acc.phone?' data-phone="'+esc(acc.phone)+'"':'')+'>'+esc(acc.answer.join(' '))+(margin?' <small class="margin">'+esc(margin)+'</small>':'')+'</p>'+
      (under&&acc.notIncluded?'<p class="account-excluded"'+(acc.changeFigure?.family?' data-fit-block="excluded"':'')+'>'+esc(acc.notIncluded)+'</p>':'')+
      (acc.source?'<p class="account-excluded account-source"'+(acc.changeFigure?.family?' data-fit-block="source"':'')+'><button type="button" class="link-btn" data-open-tab="sources">'+esc(acc.source)+'</button></p>':'')+after+(acc.placement?.changeFigure==='breakdown'?'':changeFigureHtml(acc.changeFigure,!!acc.who?.length&&acc.placement?.who!=='breakdown',[{tab:'time',label:'See how it changed'}]))+(acc.placement?.ownChange==='breakdown'?'':ownChangeHtml(acc.ownChange))+(f&&acc.placement?.figure!=='breakdown'?chart(f,{title:f.title,note:f.kind==='parts'||f.kind==='pairs'||f.benchNote?'':f.subtitle||''}):'')+

      (acc.who?.length&&acc.placement?.who!=='breakdown'?(acc.whoHead&&!acc.changeFigure?'<h2 class="label-head">'+esc(acc.whoHead)+'</h2>':'')+'<div class="account-who'+(acc.changeFigure?' who-runin" data-fit-block="who':'')+'">'+(acc.whoHead&&acc.changeFigure?'<h2 class="label-head">'+esc(acc.whoHead)+'</h2>':'')+whoNotes(acc.whoNote)+'<p>'+esc(acc.who.join(' '))+(acc.whoLink?' <button type="button" class="link-btn" data-open-tab="'+esc(acc.whoLink.tab)+'">'+esc(acc.whoLink.label)+'</button>':'')+(acc.halfLink&&acc.whoLink?' <button type="button" class="link-btn" data-open-tab="'+esc(acc.halfLink.tab)+'">'+esc(acc.halfLink.label)+'</button>':'')+'</p>'+whoNotes(acc.whoAfter,'who-dollars')+'</div>':'')+

      (acc.why30&&acc.placement?.why30!=='breakdown'?'<div class="account-why30"'+(acc.changeFigure||acc.ownChange?' data-fit-block="why30"':'')+'><h2 class="label-head">'+esc(acc.why30.head)+'</h2><p class="account-why">'+esc(acc.why30.text.join(' '))+'</p></div>':'')+
      (acc.why&&acc.placement?.why!=='breakdown'?'<h2 class="label-head">Why it matters</h2><p class="account-why">'+esc(acc.why)+'</p>':'')+
      (acc.notIncluded&&acc.placement?.notIncluded==='answer'?'<p class="account-excluded">'+esc(acc.notIncluded)+'</p>':'');
  }


  const changeSide=x=>'<span class="change-side"><strong class="change-value">'+esc(x.text)+'</strong><span class="change-when">'+esc(x.when)+'</span></span>';


  const pairSide=x=>'<span class="change-side"><span class="change-name">'+esc(x.name)+'</span><strong class="change-value">'+esc(x.text)+'</strong></span>';

  const changeHtml=lv=>lv.one?'<span class="change change-one"><span class="change-pair">'+changeSide(lv.to)+'</span><span class="change-size">'+esc(lv.size)+'</span></span>':lv.pair?'<span class="change change-two"><span class="change-pair">'+pairSide(lv.from)+'<span class="sr-only">, </span>'+pairSide(lv.to)+'</span><span class="change-when">'+esc(lv.when)+'</span><span class="change-size">'+esc(lv.size)+'</span></span>':
    '<span class="change"><span class="change-pair">'+changeSide(lv.from)+'<span class="change-arrow" aria-hidden="true">→</span><span class="sr-only"> then </span>'+changeSide(lv.to)+'</span><span class="change-size">'+esc(lv.size)+'</span></span>';
  const changeWords=lv=>lv.one?lv.to.text+' in '+lv.to.when+'. '+lv.size:lv.pair?lv.from.name+': '+lv.from.text+', '+lv.to.name+': '+lv.to.text+', '+lv.when+'. '+lv.size:lv.from.text+' in '+lv.from.when+', then '+lv.to.text+' in '+lv.to.when+'. '+lv.size;
  const fallback = ()=>'<p class="context">No observations for this selection.</p>';

  const wording=window.ATLAS_MEASURES;

  const worded=text=>wording.worded(text,place());
  const titleOf=id=>worded(stories[id][1]);


  const buttonStory=(id,cls='topic-button',change='',fold='',label='')=>`<button class="${cls}" data-story="${esc(id)}"${fold?' data-fold="'+esc(fold)+'"':''}>${esc(label||(fold?FOLD.label(fold):titleOf(id)))}${change?'<span class="follow-change">'+esc(change)+'</span>':''}</button>`;
  const trail=()=>history.length?'<div class="trail"><button data-back aria-label="Back one step">‹ Back</button></div>':'';
  function tags(){
    const first=page.rootQuestion && page.rootQuestion!==page.original?'Started with “'+esc(page.rootQuestion)+'”<br>':'';
    return first||page.original?`<p class="origin-note">${first}${page.original?'You asked “'+esc(page.original)+'”':''}</p>`:'';
  }
  function controls(fact) {

    const keyOf={'income-definition':'incomeDefinition','comparison-period':'comparison','ownership-age-filter':'ownershipAge','pay-group':'payGroup','rent-band':'band'};
    const select=(id,label,options,value)=>{const html=`<select id="${id}">${options.map(([k,l])=>opt(k,l,value)).join('')}</select>`;
      const only=page.view==='story'&&!mapShows({key:keyOf[id],select:html});
      return `<label class="evidence-control">${esc(label)}${only?panelOnly({panelOnly:true}):''} ${html}</label>`;};
    if(fact.control==='incomeDefinition')return select('income-definition','Income measure',[
      ['place-income-fifths','Census household income in fifths'],['state-income','A separate comparison: BEA personal income in tenths']
    ],['state-income','bea-distribution'].includes(page.layer)?'state-income':'place-income-fifths');
    if(fact.control==='period')return select('comparison-period','Compare the years',investigations.endsFor(fact.measure||fact.desk).map(k=>[k,k.replace('-','–')]),investigations.periodFor(page,fact.measure||fact.desk));
    if(fact.control==='ownershipAge'){
      const f=window.ATLAS_HOUSING.ageControl(page);
      return select('ownership-age-filter',f.label,f.options,f.value);
    }
    if(fact.control==='pay')return select('pay-group','Show earnings for',investigations.local.groups.map((g,i)=>[i,g]),page.payGroup);
    if(fact.control==='band')return select('rent-band','Renter household income',[['','All income groups'],['under50','Under $50,000 combined'],...investigations.local.bands.map((v,i)=>[i,v])],page.band);
    return '';
  }
  function factCard(f,primary=false,insert='',extraControls='') {
    const secondary=f.also?'<button class="link-btn" data-desk="'+esc(f.also[0])+'">'+esc(f.also[1])+'</button>':'';
    const tableLink=f.desk?`<button class="link-btn" data-desk="${esc(f.desk)}">See the underlying figures</button>`:'';
    const wider=f.wider?'<button class="link-btn" data-wider>See the state comparison</button>':'';
    return `<section class="evidence-card" data-evidence="${esc(f.key)}"><p class="evidence-scope">${esc(f.scope)}</p>${primary?'':'<h2>'+esc(f.title)+'</h2>'}${primary?'':controls(f)}<p class="${primary?'answer':'evidence-body'}">${esc(f.body)}</p>${extraControls}${primary?controls(f):''}${insert}${chart(f.chart)}${f.foot?'<p class="evidence-foot">'+esc(f.foot)+'</p>':''}<div class="evidence-links">${tableLink}${secondary}${wider}</div></section>`;
  }
  const release=()=>news.find(n=>n.id===page.origin);

  function releaseParts(n){
    const f=frames.news(n);if(!f)return '';
    return '<h2 class="label-head">Published in this release</h2>'+f.published.map(t=>'<p>'+esc(t)+'</p>').join('')+
      (f.history.length?'<h2 class="label-head">The longer history</h2>'+f.history.map(t=>'<p>'+esc(t)+'</p>').join(''):'');
  }
  function sourceFrame(){
    const n=release();
    return n?`<details class="release-frame"><summary>Release that started this investigation · ${esc(n.source)}</summary>${releaseParts(n)}<p>${esc(n.claim)}</p><p>${esc(n.period)} · ${esc(n.population)}</p>${link(n.url,'Read the original release')}</details>`:'';
  }
  function checkoutPanel(item){
    if(!item || !item.rows.length)return '';
    const amount=n=>'$'+n.toFixed(2);
    const rows=item.rows.map(r=>'<tr><th scope="row"><button class="link-btn" data-desk="'+esc(r.id)+'">'+esc(r.name)+'</button><small>'+esc(r.unit)+'</small></th><td>'+amount(r.first)+'</td><td>'+amount(r.last)+'</td></tr>').join('');
    const peak=item.peak?'In '+date(item.peak[0])+', a dozen large Grade A eggs averaged '+amount(item.peak[1])+', the highest U.S. price recorded over this stretch.':'';
    const movement=n=>Math.abs(n).toFixed(1)+'% '+(n<0?'less':'more');
    const median=item.median;
    let medianText='';
    if(median){
      const firstYear=median.first.from.slice(0,4),lastYear=median.last.from.slice(0,4);
      const weeklyChange=median.payChange>=0?'rose':'fell',priceChange=median.priceChange>=0?'rose':'fell';
      const result=Math.abs(median.gain)<1
        ? 'The middle paycheck could buy almost the same amount of groceries, an estimated '+movement(median.gain)+'.'
        : 'The middle paycheck could buy an estimated '+movement(median.gain)+' groceries.';
      medianText='<p>Median weekly pay for full-time U.S. wage and salary workers '+weeklyChange+' from '+dollars(median.first.pay)+' in '+median.months+' '+firstYear+' to '+dollars(median.last.pay)+' in the same months of '+lastYear+'. Pay '+weeklyChange+' '+Math.abs(median.payChange).toFixed(1)+'% before tax and grocery prices '+priceChange+' '+Math.abs(median.priceChange).toFixed(1)+'%. '+result+'</p>'+
        '<p class="context">The cards above use average hourly pay and single months. This paragraph uses median weekly pay and whole quarters, so its percentages differ. The dollar amounts are '+esc(wording.dollarPhrase('median-weekly-pay.quarter'))+'.</p>'+
        '<div class="evidence-links">'+link(median.firstUrl,'BLS earnings · '+firstYear)+' '+link(median.lastUrl,'BLS earnings · '+lastYear)+' '+link(median.priceUrl,'BLS grocery prices')+'</div>';
    }
    const hourly=item.pay?'<p>At the average U.S. private-sector wage, one hour of work bought '+movement(item.pay.gain)+' groceries in '+date(item.end)+' than in '+date(item.start)+'. For someone whose hourly pay stayed the same, it bought '+movement(item.pay.flat)+'. These figures use pay before tax.</p><button class="link-btn" data-desk="hourly-pay">See hourly pay by month</button>':'';
    const pay=medianText||hourly?'<details class="method checkout-pay"><summary>Did pay keep up with groceries?</summary>'+medianText+hourly+'</details>':'';
    return '<section class="evidence-card checkout-items"><h2>What happened to eggs and milk?</h2><p class="evidence-body">'+esc(peak)+'</p><table><caption>Average shelf prices across U.S. cities</caption><thead><tr><th scope="col">Item</th><th scope="col">'+date(item.start)+'</th><th scope="col">'+date(item.end)+'</th></tr></thead><tbody>'+rows+'</tbody></table>'+pay+'</section>';
  }
  function groceryOpening(p,national){
    const food=window.ATLAS_MEAL_AFFORDABILITY, a=food.answer(p,page.foodMode), area=window.ATLAS_LOCAL_GROCERIES.forPlace(p);
    const {start,end}=national.checkout;
    const region=window.ATLAS_LOCAL_GROCERIES.basket(area,start,end);
    const separate=region?'<p>In the '+esc(area.name)+', the groceries that cost $100 in '+date(start)+' cost about '+dollars(region.cost)+' in '+date(end)+'. All counties covered by that survey share its price trend.</p><button class="link-btn" data-desk="area-grocery-prices">See the area price index</button>':'';
    const [meals,earnings]=food.readings(p,'income');
    const band=r=>dollars(r.low)+' to '+dollars(r.high);
    const compare=meals.reference?'<details class="method"><summary>How does this compare with other places?</summary><p>A week of meals cost '+band(meals.reference)+' in the middle 80% of '+esc(meals.reference.peers)+'.'+(earnings.reference?' For weekly household income, the middle 80% ranged from '+band(earnings.reference)+'.':'')+' Each area counts once. The shaded line shows that range and the dot marks this selection.</p></details>':'';
    return '<p class="evidence-scope">'+esc([p.name,food.year,wording.dollarPhrase('food-affordability.meal-week',page)].join(' · '))+'</p><p class="answer">'+esc(a.lead)+'</p><p class="context">'+esc(a.detail)+'</p>'+
      '<label class="evidence-control">Compare the food bill with <select id="food-mode">'+opt('income','Household income',page.foodMode||'income')+opt('snap','Maximum SNAP benefit',page.foodMode)+'</select></label>'+
      '<button class="link-btn" data-desk="food-affordability">See food prices, income and benefit figures</button>'+
      '<details class="method"><summary>Whose grocery bill does this describe?</summary><p>The food estimate prices 21 modest meals for one person. It uses a food budget based on lower-income households that had enough to eat. The income estimate includes all households. The income comparison feeds one person. Families with several mouths to feed need a different budget. The $30,000 example holds the food bill fixed. SNAP figures use the study’s per-person maximum in the last three months of the year.</p></details>'+

      compare+'<details class="method original-price"><summary>What happened to grocery prices more recently?</summary>'+separate+
      '<p>'+esc(national.answer)+'</p>'+chart(national.chart)+'<p class="context">'+esc(national.method)+'</p><button class="link-btn" data-story="oct-prices">Explore the national grocery report</button></details>';
  }
  function pumpOpening(p){
    const t=window.ATLAS_PUMP_PRICES.table(p),cards=window.ATLAS_PUMP_PRICES.readings(p);
    return '<p class="evidence-scope">'+esc(t.scope)+'</p><p class="answer">'+esc(cards[0]?.value||'Unavailable')+' per gallon of regular gas · '+esc(t.latestMonth)+'</p><p>'+esc(t.summary||t.method)+'</p><button class="link-btn" data-desk="pump-prices">See monthly pump prices</button><details class="method"><summary>How did gasoline prices move nationwide?</summary><button class="link-btn" data-desk="cpi-gas">Open the U.S. gasoline price index</button></details>';
  }


  const P=window.ATLAS_PANEL;
  const frames=window.ATLAS_FRAMES;

  const topicMeasure=()=>{if(page.view!=='story'||!stories[page.story])return '';const p=place();return P.answerMeasure(page.story,page,stories[page.story][2]({place:p,geo:bundle.places[p.id],selection:page})).measure||'';};
  const tabNames=[['answer','Answer'],['breakdown','Break it down'],['time','Over time'],['sources','Sources']];
  const bareSelect=(attrs,options,value)=>'<select '+attrs+'>'+options.map(([k,l])=>opt(k,l,value)).join('')+'</select>';

  function topicControls(a,first,own){
    const list=[];
    if(own)list.push(...household.controlList(page.story,page));
    for(const f of a.filters||[])list.push({key:f.key,role:P.controlRole(f.key),label:f.label,distribution:true,select:bareSelect('data-distribution-filter="'+esc(f.key)+'"',f.options,f.value)});
    const c=first?.control;
    if(c==='incomeDefinition')list.push({key:c,role:'other',label:'Income measure',select:bareSelect('id="income-definition"',[['place-income-fifths','Census household income in fifths'],['state-income','A separate comparison: BEA personal income in tenths']],['state-income','bea-distribution'].includes(page.layer)?'state-income':'place-income-fifths')});
    if(c==='period')list.push({key:'comparison',role:'period',label:'Compare the years',select:bareSelect('id="comparison-period"',investigations.endsFor(first.desk).map(k=>[k,k.replace('-','–')]),investigations.periodFor(page,first.desk))});
    if(c==='pay')list.push({key:'payGroup',role:'people',label:'Show earnings for',select:bareSelect('id="pay-group"',investigations.local.groups.map((g,i)=>[i,g]),page.payGroup)});

    if(c==='band')list.push({key:'band',role:'people',label:'Renter household income',select:bareSelect('id="rent-band"',[['','All income groups'],['under50','Under $50,000 combined'],...investigations.local.bands.map((v,i)=>[i,v.replace('–',' to ')])],page.band)});
    if(c==='ownershipAge'){const f=window.ATLAS_HOUSING.ageControl(page);list.push({key:c,role:'people',label:f.label,select:bareSelect('id="ownership-age-filter"',f.options,f.value)});}
    if(page.story==='groceries')list.push({key:'foodMode',role:'other',label:'Compare the food bill with',select:'<select id="food-mode">'+opt('income','Household income',page.foodMode||'income')+opt('snap','Maximum SNAP benefit',page.foodMode)+'</select>'});
    return list;
  }

  const panelOnly=c=>c.panelOnly?'<small class="panel-only" title="The map does not show this choice">Panel only</small>':'';
  const labelled=c=>c.html?c.html.replace(/<\/label>$/,panelOnly(c)+'</label>'):'<label class="panel-control"><span>'+esc(c.label)+panelOnly(c)+'</span>'+c.select+'</label>';

  function mapShows(c){
    if(!c.key||!storyLayer(page.story))return true;
    if(['incomeDefinition','foodMode'].includes(c.key))return true;
    const options=c.select?[...c.select.matchAll(/value="([^"]*)"/g)].map(m=>m[1].replace(/&amp;/g,'&')):/type="checkbox"/.test(c.html||'')?[true,false]:[];
    const now=drawnKey(page);
    for(const v of options){
      if(String(v)===String(page[c.key]??''))continue;
      let sel={...page,[c.key]:v};
      if(c.distribution&&!window.ATLAS_MAP_DEFAULTS?.decided(page.story))sel={...sel,layer:stories[page.story][2]({place:place(),selection:sel}).desk||page.layer};
      if(drawnKey(sel)!==now)return true;
    }
    return false;
  }


  function periodFact(pc,own,v){
    const ownKeys=new Set(own?household.controlList(page.story,page).map(c=>c.key):[]);
    const filterKeys=new Set((v.a.filters||[]).map(f=>f.key));
    const attr=key=>key==='comparison'?'id="comparison-period"':ownKeys.has(key)?'data-household="'+esc(key)+'"':filterKeys.has(key)?'data-distribution-filter="'+esc(key)+'"':'data-period="'+esc(key)+'"';
    const sel=(key,label,options,value)=>bareSelect(attr(key)+' aria-label="'+esc(label)+'"',options,value);
    const words=o=>o.map(([k,l])=>[k,wording.spanWords(l)]);
    let html='';


    const spans=pc.mode==='range'&&v.account&&pc.options.some(([,l])=>/\d{4}[–-]\d{2}\b/.test(String(l)));
    if(pc.mode==='range')html='<span class="'+(spans?'period-inline':'period-range')+'" data-period-range>'+sel(pc.keys[0],pc.grain==='month'?'Start month':'From',spans?words(pc.options):pc.options,pc.value[0])+'<span class="period-to">to</span>'+sel(pc.keys[1],pc.grain==='month'?'End month':'Through',spans?words(pc.options):pc.options,pc.value[1])+'</span>';
    else if(pc.mode==='pair')html=sel(pc.keys[0],'Years compared',pc.options,pc.value);
    else{
      if(pc.fixed&&!pc.allowed.length)return null;


      if(!pc.allowed.length){const only=!periodOnMap(pc);return {key:pc.keys[0],role:'period',select:'<span class="period-control period-single" data-period-mode="one">'+sel(pc.keys[0],'Period shown',words(pc.options),pc.value)+(only?panelOnly({panelOnly:true}):'')+'</span>',panelOnly:false};}


      if(pc.fixed){const own=wording.spanWords(pc.options.find(([k])=>String(k)===String(pc.value))[1]);
        return {key:'periodCompare',role:'period',select:'<span class="period-control period-fixed" data-period-mode="one">'+sel('periodCompare','Compare with',[['',own],...words(pc.allowed).map(([k,l])=>[k,'Compare with '+l])],pc.compare)+'</span>',panelOnly:false};}

      html='<span class="period-inline">'+sel(pc.keys[0],'Period shown',words(pc.options),pc.value)+



        sel('periodCompare','Compare with',[['',(d=>d?'with '+(v.account?wording.spanWords(d[1]):(pc.short?.(d[0])||d[1])):'Compare')(v.account?.defaultCompare&&pc.allowed.find(([k])=>String(k)===String(v.account.defaultCompare)))],...pc.allowed.map(([k,l])=>[k,'with '+(v.account?wording.spanWords(l):(pc.short?.(k)||l))])],pc.compare)+'</span>';
    }
    return {key:pc.keys[0],role:'period',select:'<span class="period-control" data-period-mode="'+pc.mode+'">'+html+'</span>',panelOnly:!periodOnMap(pc)};
  }

  function periodOnMap(pc){
    if(!storyLayer(page.story))return true;
    const o=pc.options.map(([k])=>k), now=drawnKey(page);

    const tries=pc.mode==='range'?[[o[String(pc.value[0])===String(o[0])?1:0],pc.value[1]],[pc.value[0],o[o.length-2]]]:[[o.find(k=>String(k)!==String(pc.value))]];
    return tries.some(alt=>{const sel={...page,periodFor:page.story};pc.keys.forEach((k,i)=>{if(alt[i]!==undefined)sel[k]=alt[i];});return drawnKey(sel)!==now;});
  }
  function factItem(name,text,note,control){
    const value=control?control.select+panelOnly(control):'<span class="fact-value">'+esc(text||'Not stated')+'</span>';
    const tag=control?'label':'div';

    const options=control?[...control.select.matchAll(/<option([^>]*)>([^<]*)</g)]:[], chosen=(options.find(m=>/\bselected\b/.test(m[1]))||options[0]||[])[2]||'';
    return '<'+tag+' class="fact'+(control?' fact-control':'')+(chosen.length>22?' fact-wide':'')+'"><span class="fact-label">'+name+'</span>'+value+(note?'<span class="fact-note">'+esc(note)+'</span>':'')+'</'+tag+'>';
  }
  const isLine=c=>c&&c.kind!=='bars';

  function chartNote(c,measure,sel){
    if(!c||c.note===null)return '';
    if(c.note)return c.note;
    const p=measure?wording.recordFor(measure)?.period(sel):null;
    if(!p||c.kind!=='bars')return '';
    const keys=c.values.map(([k])=>String(k));
    if(keys.every(k=>/^\d{4}[–-]\d{2,4}$/.test(k))||p.type==='pooled-5-year')return 'Each bar is an estimate made from five years of survey responses.';
    if(keys.every(k=>/^\d{4}$/.test(k)))return 'Each bar is one survey year.';
    if(p.type==='cohort')return 'Compare groups, not years.';
    if(p.type==='edition'&&/ and /.test(p.label||''))return 'Two dates. Each bar is one group at its own date.';
    return c.places?'One period. Compare places, not years.':'One period. Compare groups, not years.';
  }
  function comparisonFigure(c,answer,place){
    if(!c)return '';
    const measure=c.measure||answer.measure, sel={...answer.selection,...(c.selection||{})};
    const kind=wording.recordFor(measure)?.kind;
    const estimate=['model','Atlas estimate'].includes(kind);

    const unitA=answer.measure?wording.resolve(answer.measure,place,answer.selection):null, unitC=wording.resolve(measure,place,sel);
    const omitWhere=!!unitA&&!!unitC&&!unitA.parts&&!unitC.parts&&unitA.level===unitC.level&&unitA.id===unitC.id;
    const pA=answer.measure?wording.recordFor(answer.measure)?.period(answer.selection):null, pC=wording.recordFor(measure)?.period(sel);
    const omitWhen=!c.when&&!!pA&&!!pC&&pA.label===pC.label;
    const title=c.fullTitle||P.chartTitle({...c,title:c.title+(estimate?' (estimate)':''),omitWhere,omitWhen},measure,place,sel);
    const tag=c.measure||c.selection?P.tagFor({...answer,place},{measure,place,selection:sel,own:c.selection||{}}):null;
    return c.html?'<figure class="figure paired">'+(tag?'<figcaption>'+P.tagHtml(tag,esc)+'</figcaption>':'')+c.html+'</figure>':chart(c,{title,tag,estimate,note:chartNote(c,measure,sel)});
  }


  function foldedBlock(b,place,open=true){
    const d=b.detail, answer={measure:b.measure,selection:b.selection};
    const kind=b.kind?'<p class="kind-line">'+esc(b.kind)+(b.source?' · '+(b.url?link(b.url,b.source):esc(b.source)):'')+'</p>':'';


    const kindWord=String(b.kind||'').toLowerCase();
    const cards=d.cards.length?'<h4 class="folded-sub">More figures</h4><ul class="folded-cards">'+d.cards.map(c=>'<li class="folded-card"><b class="folded-value">'+esc(c.value)+'</b> <span class="folded-name">'+esc(c.label)+'</span> · <span class="folded-line">'+esc(c.line)+'</span>'+(c.words?' · <span class="folded-differs">'+esc(c.words)+'</span>':'')+(String(c.kind||'').split(' · ')[0].toLowerCase()!==kindWord?' · <span class="folded-kind">'+esc(c.kind)+'</span>':'')+'</li>').join('')+'</ul>':'';
    const evidence=d.evidence.map(c=>'<section class="evidence-card"><h4 class="folded-sub">'+esc(c.title)+'</h4><p class="evidence-body">'+esc(c.body)+'</p>'+chart(c.chart)+
      (c.desk?'<button class="link-btn" data-desk="'+esc(c.desk)+'" data-fold-id="'+esc(b.id)+'"'+(c.sourceMetric?' data-table-metric="'+esc(c.sourceMetric)+'"':'')+'>See the underlying figures</button>':'')+'</section>').join('');
    const more=(d.chart?comparisonFigure(d.chart,answer,place):'')+(d.points.length?'<ul class="points">'+d.points.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+
      (d.breakdownChart?comparisonFigure(d.breakdownChart,answer,place):'')+d.rest.map(f=>factCard(f)).join('')+evidence+(d.extra||'')+
      (d.receipt||'')+(d.timeChart?chart(d.timeChart,{title:P.chartTitle(d.timeChart,b.measure,place,b.selection)}):'')+cards+
      (b.desk?'<button class="link-btn" data-desk="'+esc(b.desk)+'" data-fold-id="'+esc(b.id)+'">Open the data table</button>':'');

    const pick=(key,label,options,value)=>'<label class="panel-control"><span>'+esc(label)+'</span>'+bareSelect('data-fold-filter="'+esc(key)+'" data-fold-id="'+esc(b.id)+'"',options,value)+'</label>';
    const controls=[...b.filters.map(f=>pick(f.key,f.label,f.options,f.value)),

      ...(b.period?[pick('comparison','Compare the years',investigations.endsFor(b.period).map(k=>[k,k.replace('-',' and ')]),investigations.periodFor(b.own,b.period))]:[])].join('');
    const figure=b.chart?comparisonFigure(b.chart,answer,place):'';

    const dollarsSaid=!!b.dollars&&figure.replace(/<[^>]+>/g,' ').toLowerCase().includes(b.dollars.toLowerCase().replace(/\.$/,''));
    return '<details class="folded-block" id="folded-'+esc(b.id)+'" data-folded="'+esc(b.id)+'"'+(open?' open':'')+'><summary class="folded-row"><span class="folded-title">'+esc(b.label)+'</span>'+(b.headline?'<span class="folded-headline">'+esc(b.headline)+'</span>':'')+'</summary>'+
      '<p class="folded-facts">'+esc(b.facts)+(b.dollars&&!dollarsSaid?'. '+esc(b.dollars):'')+'</p>'+kind+(controls?'<div class="panel-controls folded-controls">'+controls+'</div>':'')+'<p class="folded-answer">'+esc(b.answer)+marginText(b.margin)+'</p>'+(b.view.a.answerExtra||'')+(b.ageBridge?'<p class="scope-note">'+esc(b.ageBridge)+'</p>':'')+
      foldMap(b)+figure+'<details class="folded-more" data-fold-more="'+esc(b.id)+'"'+(page.foldOpen?.[b.id]?' open':'')+'><summary>Show more national detail</summary>'+more+'</details></details>';
  }

  function foldMap(b){
    const id=FOLD.onMap[b.id], layer=id&&(heldMap?investigations.mapMeasures(deck,page):mapMeasures).find(m=>m.id===id);
    const line=layer?window.ATLAS_MAP_DEFAULTS?.mapLine(page.story,layer,page):'';
    return line?'<p class="fold-map"><button type="button" class="link-btn" data-fold-layer="'+esc(id)+'">'+esc(line.replace(/^Map: /,'On the map: '))+'</button></p>':'';
  }


  function nationalContext(blocks,tab,place){
    const list=blocks.filter(b=>b.tab===tab);
    if(!list.length)return '';
    const first=list.some(b=>b.id===page.fold)?page.fold:list[0].id;


    const mapped=list.some(b=>Object.hasOwn(FOLD.onMap||{},b.id));
    return '<section class="national-context" data-national-context><h2 class="label-head">National context</h2><p class="context">'+(mapped?'These figures are for the whole United States, not for states or counties.':'These figures are for the whole United States. The map does not show them.')+'</p>'+
      list.map(b=>foldedBlock(b,place,b.id===first||!!page.foldOpen?.['block-'+b.id])).join('')+'</section>';
  }
  let revealedFold=null;

  function revealFold(){
    const el=out.querySelector('[data-folded="'+page.fold+'"]');
    if(!el||el.closest('[role="tabpanel"]')?.hidden)return;
    el.open=true;
    if(matchMedia('(max-width:730px)').matches){$('#investigation').scrollIntoView({block:'start'});return;}
    el.scrollIntoView({block:'start'});
  }
  function marginText(m){
    if(!m||!Number.isFinite(m.moe))return '';
    const amount=m.unit==='$'?dollars(m.moe):m.moe.toFixed(1)+' percentage points';
    return ' <small class="margin">'+(m.moe>=0.1*Math.abs(m.value)?'Wide margin: ':'')+'90% margin: plus or minus '+esc(amount)+'</small>';
  }

  function rentHistoryFigure(p){
    const pair=investigations.local.places[p.id]?.overall;
    if(!pair||pair.length!==2||!pair.every(r=>Number.isFinite(r?.pct)&&Number.isFinite(r.moe)&&r.moe<=10))return '';
    const periods=investigations.local.periods;


    const share=r=>Number(window.ATLAS_RENT_RECEIPTS.share(r).toFixed(1));
    const fig=chart({kind:'bars',title:'',values:pair.map((r,i)=>[periods[i],share(r)]),format:'pct',margins:pair.map(r=>r.moe)},
      {title:P.chartTitle({title:'Renter households spending at least 30% of income'},'rent-history.change',p,{}),note:'Each bar is an estimate made from five years of survey responses.'});

    const [a,b]=pair, R=window.ATLAS_RENT_RECEIPTS;
    return fig+'<p>'+esc(P.shareDirection({value:R.share(a),moe:a.moe},{value:R.share(b),moe:b.moe}))+'</p>';
  }



  function accountTime(tm){


    if(tm.explain!==undefined){
      const c=tm.parts;
      if(!c)return '';
      return (c.movers?'<h2 class="label-head change-movers-head">'+esc(c.moversHead)+'</h2><p class="change-movers">'+esc(c.movers.join(' '))+'</p>':'')+
        (c.count?'<p class="change-count">'+esc(c.count)+'</p>':'')+
        '<h2 class="label-head mix-cannot-head">What this cannot see</h2><p class="mix-left">'+esc(c.cannot.join(' '))+'</p>'+
        '<h2 class="label-head change-caveats-head">'+esc(c.caveatsHead)+'</h2><ul class="change-caveats">'+c.caveats.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
    }
    const box=tm.box?'<div class="change-box"><p class="change-label">'+esc(tm.box.label)+'</p>'+changeHtml(tm.box.levels)+tm.box.lines.map(l=>'<p class="change-line">'+esc(l)+'</p>').join('')+'</div>'+
      '<p class="context">Each figure is an estimate made from five years of survey responses.</p>':'';
    const nums=tm.numbers?'<h2 class="label-head mix-numbers-head">What the numbers are</h2><ul class="mix-numbers">'+[tm.numbers.rent,tm.numbers.income,tm.numbers.prices].filter(Boolean).map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul><p class="context mix-note">'+esc(tm.numbers.note.join(' '))+'</p><p class="context mix-typical">'+esc(tm.numbers.typical)+'</p>':'';


    const c=tm.change;
    if(c){
      const row=r=>'<div class="group-row" role="listitem"><span class="group-name">'+esc(r.label)+'</span>'+(r.from?'<span class="group-pair">'+esc(r.from)+' <span aria-hidden="true">→</span><span class="sr-only"> then </span> '+esc(r.to)+'</span><span class="group-size">'+esc(r.size)+'</span>':'<span class="group-size">'+esc(r.reason)+'</span>')+'</div>';
      const gf=tm.groupFigure?'<section class="group-figure-time"><h2 class="label-head group-figure-head">'+esc(tm.groupFigure.head)+'</h2>'+changeFigureHtml({...tm.groupFigure.figure,scope:null},tm.groupFigure.whatChanged.length>0).replace(' data-fit-block="figure"','')+(tm.groupFigure.whatChanged.length?'<p class="group-figure-changed">'+esc(tm.groupFigure.whatChanged.join(' '))+'</p>':'')+'</section>':'';
      return box+gf+'<h2 class="label-head change-groups-head">'+esc(c.groupsHead)+'</h2>'+(c.scope?'<p class="context change-scope">'+esc(c.scope)+'</p>':'')+'<p class="context change-sample">'+esc(c.sample.join(' '))+'</p>'+
        '<div class="group-rows change-rows" role="list" aria-label="'+esc(c.groupsHead)+'">'+c.rows.map(row).join('')+'</div>'+
        '<h2 class="label-head change-mix-head">'+esc(c.mixHead)+'</h2><p class="change-mix">'+esc(c.mix.join(' '))+'</p>'+
        (c.movers?'<h2 class="label-head change-movers-head">'+esc(c.moversHead)+'</h2><p class="change-movers">'+esc(c.movers.join(' '))+'</p>':'')+
        (c.count?'<p class="change-count">'+esc(c.count)+'</p>':'')+
        '<h2 class="label-head mix-cannot-head">What this cannot see</h2><p class="mix-left">'+esc(c.cannot.join(' '))+'</p>'+
        '<h2 class="label-head change-caveats-head">'+esc(c.caveatsHead)+'</h2><ul class="change-caveats">'+c.caveats.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'+nums;
    }

    return box+'<p class="mix-story">'+esc(tm.story.join(' '))+'</p>'+
      (tm.state?'<h2 class="label-head mix-state">'+esc(tm.state.head)+'</h2><p class="mix-state-story">'+esc(tm.state.story.join(' '))+'</p>':'')+nums+
      '<h2 class="label-head mix-cannot-head">What this cannot see</h2><p class="mix-left">'+esc(tm.cannot.join(' '))+'</p>';
  }
  function sourcesList(ids,place,answerMethod,answer){
    const seen=new Set(), desks=new Set(), blocks=[];
    for(const id of ids){
      const r=wording.recordFor(id);
      if(!r||seen.has(id))continue;
      seen.add(id);
      const sel=id===answer.measure?answer.selection:page;

      const row=(k,v)=>'<dt>'+k+'</dt><dd>'+(v||'Not stated')+'</dd>';
      const srcLink=r.source?.url?'<a href="'+esc(r.source.url)+'"'+(/^https:/.test(r.source.url)?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(r.source.name)+'</a>':esc(r.source?.name||'');
      const money=/\$/.test(r.unit||'');
      blocks.push('<section class="source-item"><h3>'+esc(r.labelFor(sel))+'</h3><dl>'+row('Source',srcLink)+row('Table or series',esc(r.source?.table||''))+row('Period',esc(wording.periodPhrase(id,sel)||''))+
        row('Dollars',esc(money?(wording.dollarPhrase(id,sel)||'').replace(/^./,c=>c.toUpperCase()):'Not a dollar figure'))+row('Kind',esc(P.kindLine(id,sel)?.kind||''))+row('What it counts',esc(wording.peoplePhrase(id,sel)||''))+
        row('Method note',esc(id===answer.measure&&answerMethod?answerMethod:r.reliability||''))+
        row('Download',r.desk&&!desks.has(r.desk)?(desks.add(r.desk),'<button class="link-btn" data-desk="'+esc(r.desk)+'">Open the data table</button>'):r.desk?'See the table above':'')+'</dl></section>');
    }
    return blocks.join('');
  }


  function mapShowsLine(own){
    const layer=(heldMap?investigations.mapMeasures(deck,page):mapMeasures).find(m=>m.id===page.layer), text=(own&&layer&&typeof own==='function'?own(layer):own)||window.ATLAS_MAP_DEFAULTS?.mapLine(page.story,layer,page)||'';
    return text?'<p class="fact-note map-shows" data-map-shows'+(heldMap?' hidden':'')+'>'+esc(text)+'</p>':'';
  }
  function storyPage(){
    const [group,title]=stories[page.story];
    const p=place(), hasMap=(window.atlasPlaces||[]).some(x=>x.id===page.place);
    const v=P.view(page.story,p,page);
    const {a,first,rest,own,local,answer,timeChart,next,margin}=v, localGroceries=v.groceries, isGas=v.gas, household_=v.parts;

    const gv=GV?.current(page,p)?GV.panel(page.story,p,page,{chart}):null;
    const comparison=v.comparison;


    const foldBlocks=FOLD.on(page.story).length?FOLD.blocks(page.story,p,page):[];
    const replaced=new Set(foldBlocks.map(b=>FOLD.replaces[b.id]).filter(Boolean));

    const pc=v.period, pcKeys=new Set(pc?[...pc.keys,'periodCompare']:[]);
    const controls=topicControls(a,first,own).filter(c=>!pcKeys.has(c.key)).map(c=>({...c,panelOnly:!mapShows(c)}));
    const people=controls.find(c=>c.role==='people'), period=pc?periodFact(pc,own,v):controls.find(c=>c.role==='period');
    const pairs=controls.filter(c=>c.role==='pair'), others=controls.filter(c=>c!==people&&c!==period&&!pairs.includes(c));




    const where=gv?.placeText?{text:gv.placeText,note:''}:v.account?.placeMeasure?P.placeFact(v.account.placeMeasure,p,{}):answer.measure?P.placeFact(answer.measure,p,answer.selection):{text:wording.pinPhrase(p,'name'),note:''};

    const who=gv?gv.people:v.account?v.account.people:answer.measure?wording.peoplePhrase(answer.measure,answer.selection,'short'):'';
    const when=gv?.period||(v.account?v.account.period:answer.measure?P.periodWords(answer.measure,answer.selection):'');



    const answerDollars=!gv?.period&&answer.measure&&a.money!==false&&!v.account?.noDollars&&/\$/.test(wording.recordFor(answer.measure)?.unit||'')?wording.dollarPhrase(answer.measure,answer.selection):'';
    const laterDollars=own&&answerDollars?household.timeDollars(page.story,p,page):'';
    const dollarsNote=answerDollars?answerDollars[0].toUpperCase()+answerDollars.slice(1)+'.'+(laterDollars?' '+laterDollars:''):'';

    const refusedLine=pc?.refused?'<p class="fact-note period-refused">'+esc(pc.refused)+'</p>':'';
    const factsRow='<div class="facts-row">'+factItem('Place',where.text,where.note)+factItem('People',who?who[0].toUpperCase()+who.slice(1):'',null,gv?.period?null:people)+factItem('Period',when,null,gv?.period?null:period)+(dollarsNote?'<p class="fact-note facts-dollars">'+esc(dollarsNote)+'</p>':'')+mapShowsLine(v.account?.mapLine)+refusedLine+'</div>'+
      '<button type="button" class="link-btn show-on-map" data-show-on-map hidden>Show on map</button>';
    const k=answer.measure?P.kindLine(answer.measure,answer.selection):null;
    const kindHtml=k&&!v.account?'<p class="kind-line">'+esc(k.kind)+(k.source?' · '+(k.url?'<a href="'+esc(k.url)+'"'+(/^https:/.test(k.url)?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(k.source)+'</a>':esc(k.source)):'')+'</p>':'';

    let time='';
    if(timeChart)time+=chart(timeChart,{title:P.chartTitle(timeChart,answer.measure,p,answer.selection)});
    if(pairs.length)time='<div class="tools-line">'+pairs.map(labelled).join('')+'</div>'+time;




    if(local)time+=(v.account?.time?.explain?'<section class="rent-explain">'+rentStoryHtml(v.account.time.explain,[],true)+'</section>':'')+(window.ATLAS_RENT_HISTORY_VIEW?.html(p)||'')+(v.account?.time?accountTime(v.account.time):rentHistoryFigure(p))+(window.ATLAS_RENT_HISTORY_VIEW?.stateHtml(p)||'');
    if(localGroceries){
      const {start,end}=a.checkout||{};
      const area=window.ATLAS_LOCAL_GROCERIES.forPlace(p), region=start?window.ATLAS_LOCAL_GROCERIES.basket(area,start,end):null;
      time+=(region?'<p>In the '+esc(area.name)+', the groceries that cost $100 in '+date(start)+' cost about '+dollars(region.cost)+' in '+date(end)+'. All counties covered by that survey share its price trend.</p><button class="link-btn" data-desk="area-grocery-prices">See the area price index</button>':'')+
        '<p>'+esc(a.answer)+'</p>'+chart(a.chart,{title:P.chartTitle(a.chart,'cpi-groceries.series',{id:'US',kind:'nation'},{})})+'<p class="context">'+esc(a.method||'')+'</p><button class="link-btn" data-story="oct-prices">Explore the national grocery report</button>';
    }

    time+=household_.time;
    const chartIsTime=comparison&&comparison.kind==='bars'&&comparison.values.every(([k])=>/^\d{4}(?:[–-]\d{2,4})?$/.test(String(k)));

    const chartSaysPeriod=!!comparison&&(!!comparison.note||/^(?:One period|Two dates|Compare groups)\b/.test(chartNote(comparison,comparison.measure||answer.measure,{...answer.selection,...(comparison.selection||{})})));

    const snapshot=!time&&!chartIsTime&&!chartSaysPeriod&&comparison?.snapshot!==false&&answer.measure?P.snapshotLine(answer.measure,answer.selection):'';

    const shownPoints=v.points, morePoints=v.morePoints;

    const followLinks=FOLD.links([...new Set(a.primary?a.follow:(investigations.existingLinks[page.story]||a.follow||[]))],page.story);
    const follow=followLinks;

    const followNow=follow.slice(0,v.room), followMore=follow.slice(v.room);
    const receipt=window.ATLAS_READER_EVIDENCE.opening(page,p);
    const cut=receipt.indexOf('<details'), contrast=cut>0?receipt.slice(0,cut):cut<0?receipt:'', receiptDetails=cut>=0?receipt.slice(cut):'';
    const quick=page.story==='cohort-distribution'?'<div class="reader-next"><button data-quick="metric">'+(page.wealthMetric==='mean'?'See the middle family':'See the average')+'</button><button data-investigate="tenure-cash">Compare owners and renters</button></div>':
      (page.story==='housing'||page.story==='rent-groups')?'<div class="reader-next"><button data-quick="rent">'+(page.story==='rent-groups'&&page.band==='under50'?'Compare other incomes':'Show renters under $50,000')+'</button><button data-investigate="local-earnings">'+esc(worded('Did pay keep up {where}?'))+'</button></div>':'';

    const widerOption=page.story==='local-earnings'&&first?.unavailable&&first?.wider&&placeIndex.get(page.place.slice(0,2))?'<p class="wider-option"><button class="link-btn" data-wider>'+esc('Show '+wording.pinPhrase({id:page.place.slice(0,2)},'name')+' instead')+'</button></p>':'';
    const acc=v.account, accFollow=acc?follow.filter(l=>l.id!==acc.next?.story||l.fold):[];

    const accOwn=acc?.noFigure?acc.instead?.account:acc;
    const compareLine=v.compare?'<p class="next-fact period-compare">'+esc(v.compare)+'</p>':'';

    const nextMoved=(acc?.noFigure?acc.instead?.account:acc)?.placement?.next==='more';


    const noAnswer=!!acc?.noFigure&&!acc.instead;
    const nextNote=acc?.next&&!noAnswer?P.followDollars(page.story,acc.next.story,p,page):'';
    const nextButton=acc?.next?(nextNote?'<p class="follow-note">'+esc(nextNote)+'</p>':'')+'<button class="topic-button" data-story="'+esc(acc.next.story)+'"'+(acc.next.selection?' data-next-sel="'+esc(JSON.stringify(acc.next.selection))+'"':'')+'>'+esc(acc.next.label)+'</button>':'';
    const accountTab=acc?(v.changeLead?.text?'<p class="change-lead"'+(mapSel().layer===page.layer?'':' hidden')+'><b>'+esc(v.changeLead.head)+'</b> '+esc(v.changeLead.text)+'</p>':'')+(acc.rentPage&&window.ATLAS_RENT_PAGE?rentPageHtml(acc):accountHtml(acc,compareLine))+
      (acc.next&&!nextMoved?'<div class="follow account-next"><h2 class="label-head">Next question</h2>'+nextButton+'</div>':'')+
      '<details class="follow-input"><summary>'+(accFollow.length||nextMoved?'More questions and your own follow-up':'Ask a different follow-up')+'</summary>'+(nextMoved?nextButton:'')+accFollow.map(l=>{const n=l.fold||noAnswer?'':P.followDollars(page.story,l.id,p,page);return (n?'<p class="follow-note">'+esc(n)+'</p>':'')+buttonStory(l.id,'topic-button',P.followChange(page.story,l.fold||l.id,p),l.fold,l.fold?'':acc.followLabels?.[l.id]);}).join('')+'<form id="follow-form" class="input-row"><input id="follow-input" aria-label="Your follow-up" placeholder="What else would you like to know?" maxlength="300" required><button class="primary">Find</button></form></details>':'';
    const answerTab=gv?gv.answerHtml:acc?accountTab:(v.changeLead?.text?'<p class="change-lead"'+(mapSel().layer===page.layer?'':' hidden')+'><b>'+esc(v.changeLead.head)+'</b> '+esc(v.changeLead.text)+'</p>':'')+'<p class="answer">'+esc(v.answerText)+marginText(margin)+'</p>'+compareLine+widerOption+(a.answerExtra||'')+(v.order?'<p class="next-fact">'+esc(v.order)+'</p>':'')+(v.mapTwin?'<p class="next-fact map-twin">'+esc(v.mapTwin)+'</p>':'')+comparisonFigure(comparison,answer,p)+(next?'<p class="next-fact">'+esc(next)+'</p>':'')+
      (snapshot?'<p class="snapshot">'+esc(snapshot)+'</p>':'')+
      (shownPoints.length?'<h2 class="label-head">What to know</h2><ul class="points">'+shownPoints.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'')+

      (followNow.length?'<div class="follow"><h2 class="label-head">Follow this question</h2>'+followNow.map(l=>{const id=l.fold||l.id, note=a.followNotes?.[id]||P.followDollars(page.story,id,p,page);return (note?'<p class="follow-note">'+esc(note)+'</p>':'')+buttonStory(l.id,'',P.followChange(page.story,id,p),l.fold);}).join('')+'</div>':'')+
      '<details class="follow-input"><summary>'+(followMore.length?'More questions and your own follow-up':'Ask a different follow-up')+'</summary>'+followMore.map(l=>buttonStory(l.id,'topic-button','',l.fold)).join('')+'<form id="follow-form" class="input-row"><input id="follow-input" aria-label="Your follow-up" placeholder="What else would you like to know?" maxlength="300" required><button class="primary">Find</button></form></details>';

    const ageBridge=page.ageBridge&&window.ATLAS_HOUSING.primary[page.story]?'<p class="scope-note">'+esc(page.ageBridge)+'</p>':'';
    const extraCards=(a.cards||[]).map(c=>`<section class="evidence-card"><h2>${esc(c.title)}</h2><p class="evidence-body">${esc(c.body)}</p>${chart(c.chart)}${c.desk?`<button class="link-btn" data-desk="${esc(c.desk)}" ${c.sourceMetric?'data-table-metric="'+esc(c.sourceMetric)+'"':''}>See the underlying figures</button>`:''}</section>`).join('');
    const probe=local?'<section class="hh-questions"><h2>What does that leave to live on?</h2>'+
      '<details class="rent-tradeoff"><summary>What other bills get squeezed?</summary><p class="evidence-scope">United States · 2023 spending survey</p><p>Researchers looked at renters in the lowest-spending quarter. Those who spent over 50% of their budget on rent and utilities spent 48% less on food and 50% less on health care than renters with lighter housing costs.</p><p class="context">The researchers could see housing, food and health bills for the same households. The county map uses income to measure rent burden. This study uses total spending, and its results cover the U.S.</p><button class="link-btn" data-desk="stretched-renter-spending">See the four spending comparisons</button></details>'+
      [['rent-groups','Which renters are stretched the most?'],['housing-cost-history','How much has the typical rent changed?'],['basic-costs',household.titles['basic-costs']],['local-fifth-means','How much income do households {where} have?'],['childcare-prices','What did child care cost {where}?']].map(([id,label])=>'<button data-investigate="'+id+'">'+esc(worded(label))+'<span aria-hidden="true">→</span></button>').join('')+'</section>':'';
    const groceryMore=localGroceries?(()=>{
      const food=window.ATLAS_MEAL_AFFORDABILITY, [meals,earnings]=food.readings(p,'income'), band=r=>dollars(r.low)+' to '+dollars(r.high);
      return '<button class="link-btn" data-desk="food-affordability">See food prices, income and benefit figures</button>'+
        '<details class="method" open><summary>Whose grocery bill does this describe?</summary><p>The food estimate prices 21 modest meals for one person. It uses a food budget based on lower-income households that had enough to eat. The income estimate includes all households. The income comparison feeds one person. Families with several mouths to feed need a different budget. The $30,000 example holds the food bill fixed. SNAP figures use the study’s per-person maximum in the last three months of the year.</p></details>'+
        (meals.reference?'<details class="method"><summary>How does this compare with other places?</summary><p>A week of meals cost '+band(meals.reference)+' in the middle 80% of '+esc(meals.reference.peers)+'.'+(earnings.reference?' For weekly household income, the middle 80% ranged from '+band(earnings.reference)+'.':'')+' Each area counts once. The shaded line shows that range and the dot marks this selection.</p></details>':'');
    })():'';

    const movedFigure=accOwn?.figure&&accOwn.placement?.figure==='breakdown'?chart(accOwn.figure,{title:accOwn.figure.title,note:''}):'';
    const breakdown=(gv?gv.breakdownHtml:'')+(accOwn?.placement?.changeFigure==='breakdown'?changeFigureHtml(accOwn.changeFigure,!!accOwn.who?.length&&accOwn.placement?.who==='breakdown'):'')+(accOwn?.placement?.ownChange==='breakdown'?ownChangeHtml(accOwn.ownChange):'')+movedFigure+(others.length?'<div class="panel-controls">'+others.map(labelled).join('')+'</div>':'')+ageBridge+(v.breakdownChart?comparisonFigure(v.breakdownChart,answer,p):'')+(accOwn?.who?.length&&accOwn.placement?.who==='breakdown'?'<div class="account-who">'+whoNotes(accOwn.whoNote)+'<p>'+esc(accOwn.who.join(' '))+'</p>'+whoNotes(accOwn.whoAfter,'who-dollars')+'</div>':'')+(accOwn?.why&&accOwn.placement?.why==='breakdown'?'<h2 class="label-head">Why it matters</h2><p class="account-why">'+esc(accOwn.why)+'</p>':'')+

      (accOwn?.changeFigure?.family&&accOwn.notIncluded&&accOwn.placement?.notIncluded!=='under-answer'?'<p class="account-excluded bd-excluded">'+esc(accOwn.notIncluded)+'</p>':'')+
      (accOwn?.why30&&accOwn.placement?.why30==='breakdown'?'<div class="account-why30"><h2 class="label-head">'+esc(accOwn.why30.head)+'</h2><p class="account-why">'+esc(accOwn.why30.text.join(' '))+'</p></div>':'')+
      (morePoints.length?'<div class="more-points">'+morePoints.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'')+
      (a.breakdownExtra||'')+(contrast?contrast:'')+quick+groceryMore+household_.breakdown+
      (page.story==='wealth'?'<p class="inline-source"><button class="link-btn" data-study-detail="middle">Compare the two families in the middle →</button></p>':'')+
      rest.filter(f=>!replaced.has(f.key)).map(f=>factCard(f)).join('')+extraCards+(localGroceries||isGas?'':checkoutPanel(a.checkout))+probe+
      (page.story==='local-earnings'?'<button class="link-btn" data-desk="workplace-pay">'+esc(worded('What do jobs located {where} pay?'))+'</button>':'')+
      (local&&!hasMap&&page.place!=='US'?'<p class="scope-note">This place has newer boundaries. The globe shows the surrounding state.</p>':'');

    const cards=window.atlasReadings({page,place:p,measure:mapMeasures.find(m=>m.id===page.layer)});
    const sourceTable=own?household.table(page.story,p,page):null;
    const opening=localGroceries?window.ATLAS_MEAL_AFFORDABILITY.table(p):isGas?window.ATLAS_PUMP_PRICES.table(p):sourceTable;
    const sourced=opening?{method:opening.method,url:opening.sourceUrl,source:opening.source,sources:opening.sources}:a;
    const shownMeasures=[...foldBlocks.map(b=>b.measure),answer.measure,comparison?.measure,...cards.map(c=>c.measure),first?.measure,...rest.map(f=>f.measure),...(a.cards||[]).map(c=>c.measure||wording.leading(c.desk)),
      ...(accOwn?.alsoMeasures||[]),...(localGroceries?['area-grocery-prices.index','cpi-groceries.series']:[]),...(local?['local-rent-bands.share30','rent-history.change','stretched-renter-spending.gap']:[]),...(own?household.alsoShown(page.story,p,page):[]),
      ...(!localGroceries&&!isGas&&a.checkout?[...a.checkout.rows.map(r=>r.id+'.series'),'hourly-pay.series','median-weekly-pay.quarter']:[])].filter(Boolean);
    const plain=label=>String(label||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const recordUrls=new Set(shownMeasures.map(id=>wording.recordFor(id)?.source?.url).filter(Boolean));
    const extraLinks=[...(sourced.url&&!recordUrls.has(sourced.url)?[{url:sourced.url,label:sourced.source}]:[]),...(sourced.sources||[]).filter(s=>!recordUrls.has(s.url))];
    const desk=own?page.story:(a.desk||first?.desk);



    const excluded=accOwn?.notIncluded&&(accOwn.placement?.notIncluded==='sources'||accOwn.changeFigure?.family)?'<section class="source-item account-excluded-source"><h3>'+esc('Who is not counted '+wording.pinPhrase(accOwn.place||p,'title'))+'</h3><p>'+esc(accOwn.notIncluded)+'</p></section>':'';
    const notes=(accOwn?.sourceNotes||[]).map(n=>'<section class="source-item account-source-note"><h3>'+esc(n.head)+'</h3>'+(n.lines?n.lines.map(l=>'<p>'+esc(l)+'</p>').join(''):'<p>'+esc(n.text)+(n.url?' '+link(n.url,n.link||n.url):'')+'</p>')+'</section>').join('');
    const sources=excluded+notes+sourcesList(shownMeasures,p,sourced.method,answer)+'<section class="source-item card-tags" hidden></section>'+(isGas?'<p class="source-links"><button class="link-btn" data-desk="pump-prices">See monthly pump prices</button> <button class="link-btn" data-desk="cpi-gas">Open the U.S. gasoline price index</button></p>':'')+(household_.note||'')+
      (extraLinks.length?'<h3 class="source-extra-head">Other sources on this screen</h3><p class="source-links">'+sourceLinks(extraLinks.filter((s,i,l)=>l.findIndex(x=>plain(x.label)===plain(s.label))===i))+'</p>':'')+
      receiptDetails+(desk?(shownMeasures.some(id=>wording.recordFor(id)?.desk===desk)?'':'<button class="link-btn" data-desk="'+esc(desk)+'">Open the data table</button>'):'<button class="link-btn" data-all-tables>Browse source tables</button>');
    const jump=tab=>{const b=foldBlocks.find(x=>x.id===page.fold&&x.tab===tab);return b?'<p class="fold-jump"><button type="button" class="link-btn" data-fold-jump="'+esc(b.id)+'">National context: '+esc(b.label)+'</button></p>':'';};
    const content={answer:answerTab,breakdown:breakdown+(page.story==='rent-groups'?'<p>'+esc(P.rentComposition(p).text)+'</p>':''),time,sources};

    for(const id of ['breakdown','time']){
      const html=String(content[id]||'');
      if(!html.replace(/<[^>]+>/g,'').trim()||!/<select|type="checkbox"/.test(html))continue;
      const t=document.createElement('template');t.innerHTML=html;
      t.content.querySelectorAll('select,option,button,label,a,h2,h3,summary,input').forEach(e=>e.remove());
      if(!t.content.textContent.trim())content[id]+='<p class="context">'+(id==='time'?'These years change the answer and the cards.':'These choices change the answer and the cards.')+'</p>';
    }

    for(const id of ['breakdown','time']){const nc=nationalContext(foldBlocks,id,p);if(nc)content[id]=jump(id)+content[id]+nc;}
    const shownTabs=tabNames.filter(([id])=>id==='answer'||id==='sources'||String(content[id]).replace(/<[^>]+>/g,'').trim());

    const wanted=page.tab||(page.story==='basic-costs'&&+page.budgetYear===2022&&page.showBudgetHistory===undefined?'time':'answer');
    const current=shownTabs.some(([id])=>id===wanted)?wanted:'answer';
    const panelIds={answer:'reading-answer',breakdown:'reading-compare',time:'reading-time',sources:'reading-sources'};

    return `${trail()}${tags()}<div class="kicker">${esc(group)}</div><h1>${esc(gv?worded(gv.heading):acc?.heading||a.heading||worded(title))}</h1>${sourceFrame()}<div class="panel-body"${first?' data-evidence="'+esc(first.key)+'"':''}>${factsRow}${kindHtml}
      <div class="panel-tabs" role="tablist" aria-label="Parts of this answer">${shownTabs.map(([id,label])=>`<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="${panelIds[id]}" aria-selected="${id===current}" tabindex="${id===current?0:-1}">${label}</button>`).join('')}</div>
      ${shownTabs.map(([id])=>`<section id="${panelIds[id]}" class="tab-panel" role="tabpanel" aria-labelledby="tab-${id}" tabindex="-1"${id===current?'':' hidden'}>${content[id]}</section>`).join('')}</div>`;
  }
  function showTab(id){
    const tabs=[...out.querySelectorAll('[data-tab]')];
    if(!tabs.some(t=>t.dataset.tab===id))id='answer';
    page={...page,tab:id};
    for(const t of tabs){const on=t.dataset.tab===id;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;out.querySelector('#'+t.getAttribute('aria-controls')).hidden=!on;}
    if(id==='answer'&&defaultView())fitAnswer();
  }
  const topicInputs={
    'basic-costs':/family budget|living wage|basic (needs|expenses)|rent and (food|groceries)|budget for (a |my )?family/i,
    'childcare-prices':/child ?care|day ?care|preschool.*cost/i,
    'housing-cost-history':/rent.*(?:changed|over time|since|by year)|homeownership.*(?:changed|time|year)|(?:earlier|yearly|annual) rent/i,
    'local-fifth-means':/average income.*(?:fifth|quintile)|(?:fifth|quintile).*average income/i,
    'food-budget-shares':/food.*budget|share.*spend.*food|share.*food|food.*share/i,
    'asec-parent-home':/25.{1,3}34.*parent|parent.*25.{1,3}34|asec.*parent/i,
    'parent-wealth-odds':/parents?.*(wealth|rich|poor|money)|wealthy parents|rich parents|parental wealth|born (rich|poor)|wealth mobility|wealth.*generations/i,
    'living-with-parents':/liv(?:e|es|ing).*parents?|parents?.*(?:home|household)|moving back home/i,
    'down-payment-help':/family help|help.*down.?payment|down.?payment.*(help|gift|famil|parent)|parent.*(pay|help|deposit|buy)/i,
    'ownership-age':/homeownership|home.?owners?.*(age|here|county)|own.*home.*(age|county|here)|young.*homeowner/i,
    'tenure-cash':/home equity|cash.*home|house rich|homeowner.*(rent|wealth)|renters?.*(owner|wealth)|wealth.*homeowner/i,
    'home-entry':/mortgage payments?|down payment|downpayment|first.time buyer|buy.*(?:new home|first home|house)|home affordability/i,
    'cohort-distribution':/boomer|millennial|same age|age.*wealth|own.*parents|generational wealth/i,
    'compare-fifths':/quintile|income rank|income (group|fifth)|(?:lowest|bottom|middle|highest|top) fifth|same income/i,
    'joint-saving':/sav(e|ing).*income|money left|after spending|outspend|spend.*earn|income and spending/i,
    'local-earnings':/earnings|wage|paycheck|pay.*inflation|salary/i,
    'rent-groups':/rent.*(income|afford|stretched|under|below)|income.*rent/i,
    buying:/home price|house price|home value|buying a home|buy a house/i,
    'local-mobility':/childhood|upward mobility|grow up|grew up/i,
    distribution:/income distribution|income inequality|richest.*income/i,
    'shared-growth':/who.*(gain|benefit)|income growth|share.*gain/i,
    'buying-power':/purchasing power|pay.*prices|income.*prices|keep up|basket|affordability/i,
    'group-inflation':/inflation.*(group|rich|poor|incom)|different.*price.*increase|prices.*(different|incom)/i,
    'spending-mix':/spend.*budget|expenses|monthly budget/i,
    'retirement-income':/social security|pension|retirement income/i,
    'child-poverty':/child poverty|poverty|working poor|full.time.*(poor|child)|poor.*work/i,
    'worker-insurance':/health insurance|uninsured|health coverage|insured|small employer/i,
    'wealth-cash':/liquid|savings account|cash on hand|cash poor|emergency fund|money in the bank/i,
    groceries:/grocery|grocer|supermarket|food prices|food bill|checkout|shopping basket/i,
    'food-year':/cheaper|cooling|slowing|last year|this year|inflation is down/i,
    burden:/afford food|food budget|hit hardest|spend on food|share.*food|food.*share/i,
    housing:/rent|housin|landlord|utilities|mortgage|buy a house/i,
    wealth:/millennial|boomer|generation|richer|wealth gap/i,
    middle:/median.*wealth|middle.*wealth|typical.*wealth/i, service:/career|service job|service work/i,
    fed:/federal reserve|\bfed\b|interest rate|rate cut/i,
    income:/paycheck|income|salary|wages|earnings|pay rise/i,stocks:/stock|market rally|investing|wall street/i,
    mobility:/opportunit|poor family|grew up|chance|born poor|parents?.*income/i, gas:/\bgas\b|gasoline|fuel/i,prices:/inflation|consumer prices|cost of living|price index/i,
    'renters-kids':/kids|children|family income/i,'age-history':/thirties|30s|age 30|age 35/i,'top-wealth':/top.*(tenth|10|wealth)|wealth inequality|richest/i,'income-prices':/lower.income|inflation.*poor/i,'family-wealth':/parents?.*(wealth|rich|money)|parental wealth|inherit/i};
  let visiblePlan=null;
  const planLabels={measured:'What the figures show',context:'How to read this',limit:'What the data can establish',clarify:'Choose a starting point'};
  function planContent(plan){
    const d=plan.definition;
    const fields=d?'<dl>'+[['Who',d.unit],['Where',d.geography],['When',d.period],['How',d.calculation]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>':'';
    const actions=plan.choices.map(({id,fold})=>buttonStory(id,'topic-button','',fold)).join('');
    return '<section class="question-plan" data-plan-status="'+esc(plan.status)+'"><h2>'+esc(planLabels[plan.status])+'</h2><p class="plan-answer">'+esc(plan.answer)+'</p><div class="plan-actions">'+actions+'</div>'+((fields||plan.source)?'<details class="plan-method"><summary>How this question is checked</summary>'+fields+(plan.source?'<p class="plan-source">'+link(plan.source.url,plan.source.name)+'</p>':'')+'</details>':'')+'</section>';
  }
  function topicPage(){
    visiblePlan=null;
    const groups=[...new Set(FOLD.topics().map(k=>stories[k][0]))];
    const query=page.search?.trim()||'';
    let matches=Object.keys(topicInputs).filter(k=>topicInputs[k].test(query));
    const knownRelease=news.find(n=>n.url.replace(/\/$/,'')===query.replace(/\/$/,''));
    if(page.showResults&&knownRelease)return `${trail()}<div class="kicker">Reviewed release</div><h1>${esc(knownRelease.title)}</h1><p>${esc(knownRelease.claim)}</p><p class="evidence-scope">${esc(knownRelease.population)} · ${esc(knownRelease.period)}</p><button class="topic-button" data-release="${esc(knownRelease.id)}">Explore this release</button>`;
    const onlyLink=/^https?:\/\/[^\s]+$/i.test(query);
    if(onlyLink)matches=[];
    const possible=query&&!onlyLink?candidatePlaces(query):[];
    const resolved=page.resolvedQuery===query&&placeIndex.get(page.resolvedPlace);
    const candidates=resolved?[resolved]:possible;
    const namedPlace=candidates.length===1?candidates[0]:null;
    const filters=questionFilters(query), filterLabels=[];
    if(filters.payGroup!==undefined)filterLabels.push('Earnings group · '+investigations.local.groups[Number(filters.payGroup)]);
    if(filters.band)filterLabels.push('Renter income · under $50,000');
    if(page.rootQuestion&&namedPlace&&!matches.length)matches=[page.story,...(page.story==='housing'?[]:['housing'])];


    const placeWords=new Set([namedPlace,place()].filter(x=>x&&x.id!=='US').flatMap(x=>normalized(fullName(x)).trim().split(' ')));
    const words=t=>new Set(normalized(String(t).replace(/\{where\??\}/g,'').replace(/-/g,' ')).trim().split(' ').filter(w=>w&&!['in','the','united','states'].includes(w)&&!placeWords.has(w)));
    const close=(a,b)=>{const x=words(a),y=words(b);const both=[...x].filter(w=>y.has(w)).length;return both/Math.max(x.size,y.size,1);};

    const exact=query?Object.keys(stories).filter(k=>!FOLD.deskOnly[k]).map(k=>[k,Math.max(close(stories[k][1],query),close(titleOf(k),query))]).filter(([,score])=>score>=.85).sort((a,b)=>b[1]-a[1])[0]?.[0]:null;
    if(exact)matches=[exact,...matches.filter(k=>k!==exact)];
    const picked=query&&page.showResults;
    if(picked && candidates.length>1){

      const county=candidates.every(p=>p.kind==='county'&&p.name.split(',')[0]===candidates[0].name.split(',')[0]);
      if(county&&candidates.length>4){
        const byState=[...candidates].sort((a,b)=>(placeIndex.get(a.id.slice(0,2))?.name||'').localeCompare(placeIndex.get(b.id.slice(0,2))?.name||''));
        return `${trail()}<div class="kicker">Question guide</div><h1>Which state is it in?</h1><p>${esc(query)}</p><p>${byState.length} states have a county with this name.</p><form id="state-form" class="input-row"><label class="panel-control"><span>State</span><select id="state-choice">${byState.map(p=>`<option value="${esc(p.id)}" data-resolve-place="${esc(p.id)}">${esc(placeIndex.get(p.id.slice(0,2))?.name||p.name)}</option>`).join('')}</select></label><button class="primary">Use this place</button></form>`;
      }
      return `${trail()}<div class="kicker">Question guide</div><h1>Which place did you mean?</h1><p>${esc(query)}</p>${candidates.map(p=>'<button class="topic-button" data-resolve-place="'+esc(p.id)+'">'+esc(fullName(p))+'</button>').join('')}`;
    }
    if(picked&&!onlyLink)visiblePlan=window.ATLAS_QUESTION_PLAN.plan(query,{place:namedPlace||place(),state:{...page,...filters,...(page.fold&&page.rootQuestion?{...(page.foldSel?.[page.fold]||{}),story:page.fold}:{})},hasNamedPlace:!!namedPlace,matches});
    if(visiblePlan)matches=visiblePlan.choices.map(choice=>choice.id);


    const exactT=exact?FOLD.target(exact):null, same=c=>c.id===exactT.story&&(c.fold||'')===(exactT.fold||'');
    if(visiblePlan&&exactT?.story&&!same(visiblePlan.choices[0]||{})){
      const own=visiblePlan.choices.find(same)||{id:exactT.story,filters:{},...(exactT.fold?{fold:exactT.fold}:{})};
      visiblePlan={...visiblePlan,choices:[own,...visiblePlan.choices.filter(c=>!same(c))]};
      matches=visiblePlan.choices.map(choice=>choice.id);
    }


    let matchLinks=matches.map(id=>({id,fold:''}));
    if(!visiblePlan){matchLinks=FOLD.links(matches);matches=matchLinks.map(x=>x.id);}
    const result=visiblePlan?'<div class="feedback">'+planContent(visiblePlan)+'</div>':null;
    return `${trail()}<div class="kicker">Question guide</div><h1>What are you trying to understand?</h1>
      <form id="question-form" class="input-row"><input type="search" id="question-input" aria-label="Your economic question" placeholder="Ask in your own words" value="${esc(query)}" maxlength="300"><button class="primary">Find</button></form>
      ${picked?result||`<div class="feedback">${matches.length?'Choose the question closest to what you mean.':(onlyLink?'Paste the sentence or headline you want to explore. This guide uses the words you supply.':'There’s no matching investigation here yet. You can browse the topics below or search the source tables.')}${namedPlace?'<p>Place for local figures · '+esc(namedPlace.name)+'</p>':''}${filterLabels.map(l=>'<p>'+esc(l)+'</p>').join('')}</div>${matchLinks.map(l=>buttonStory(l.id,'topic-button','',l.fold)).join('')}${matches.length?'':'<button class="link-btn" data-desk="cpi-groceries">Explore source tables</button>'}`:''}
      
      ${(!picked||!matches.length)?groups.map((group,i)=>`<details class="topic-group" ${i===0?'open':''}><summary>${esc(group)}</summary>${FOLD.topics().filter(k=>stories[k][0]===group&&k!=='oct-prices').map(k=>buttonStory(k)).join('')}</details>`).join(''):''}`;
  }

  const household=window.ATLAS_HOUSEHOLD_READER;
  const deck=investigations.deck();
  const opt=(val,label,now)=>`<option value="${esc(val)}"${String(now)===String(val)?' selected':''}>${esc(label)}</option>`;
  const tab=(v,current,label)=>`<button data-type="${esc(v)}" aria-pressed="${v===current}">${esc(label||v)}</button>`;
  function dataPage(){
    const item=deck.find(o=>o.id===page.desk)||deck[0];if(!item)return fallback();
    const type=item.type;
    const pick=deck.filter(o=>o.type===type);
    let section='',description='',methodDetail='',source='',url='',rows=[],columns=[],exportRows=[];

    const framed=!!page.deskFrom;let fullCount=0,span=null;
    if(Object.hasOwn(household.deskLabel,item.id)){
      const t=household.table(item.id,place(),page);
      columns=t.columns; rows=t.rows; exportRows=rows; description=t.method; source=t.source; url=t.sourceUrl;
      section='<p class="evidence-scope">'+esc(t.scope)+'</p>'+household.controls(item.id,page)+sourceLinks(t.sources);
    }else if(item.id==='food-affordability'||item.id==='pump-prices'){
      const t=item.id==='food-affordability'?window.ATLAS_MEAL_AFFORDABILITY.table(place()):window.ATLAS_PUMP_PRICES.table(place());
      columns=t.columns;rows=t.rows;exportRows=rows;description=t.method;source=t.source;url=t.sourceUrl;
      section='<p class="evidence-scope">'+esc(t.scope)+'</p>'+(t.sources?sourceLinks(t.sources):'');
      if(item.id==='food-affordability'){
        const f=window.ATLAS_MEAL_AFFORDABILITY.forId(page.place);
        if(f.upper>0&&f.lower>0&&f.week)section+='<p>Using the Census income bounds, this food budget takes '+(5200*f.week/f.upper).toFixed(1)+'% to '+(5200*f.week/f.lower).toFixed(1)+'% of income. The survey bounds cover income. The modeled meal price has no published error range.</p>';
      }
    }else if(item.id==='workplace-pay'){
      const data=window.ATLAS_AREA_WAGES,values=data.rows[page.place];
      columns=['Place ID','Place of work','Year','Average weekly wage per covered job (current $)'];
      rows=values?data.years.map((year,i)=>[page.place,place().name,year,values[i]]):[];
      exportRows=rows;source=data.source;url=data.sourceUrl;description=data.method+' '+data.coverage;
      const periods=new Intl.ListFormat('en-US').format(data.years.map(String));
      section='<p class="evidence-scope">'+esc(place().name)+' · '+periods+'</p>'+(rows.length?'':'<p>No workplace wage is published separately for this map area in these years.</p>');
    }else if(item.id==='monthly-buying-power'){
      const prices=bundle.series.find(s=>s.id===(page.priceId||'cpi-groceries')), pay=bundle.checkoutSeries.find(s=>s.id==='hourly-pay');
      const start=page.start||prices.observations[0][0],end=page.end||prices.observations.at(-1)[0],wages=new Map(pay.observations);
      const basePrice=new Map(prices.observations).get(start),basePay=wages.get(start);
      columns=['Month',prices.title+' index','Average hourly pay ($, private payrolls)','Buying power change since start (%)'];
      exportRows=prices.observations.filter(([k])=>k>=start&&k<=end).map(([k,v])=>[k,v,wages.get(k),v>0&&basePay>0&&basePrice>0&&wages.get(k)>0?+(100*(wages.get(k)/basePay*basePrice/v-1)).toFixed(2):null]);
      rows=[...exportRows].reverse();section='<p class="evidence-scope">United States · '+esc(date(start))+' – '+esc(date(end))+'</p>'+link(pay.sourceUrl,'BLS private-sector hourly earnings');
      description='Divide the change factor in average hourly earnings by the change factor in consumer prices. A value of 5 means one hour at the average wage could buy 5% more than at the start. The wage is before tax and averages workers on private payrolls.';source=prices.source;url=prices.sourceUrl;
    }else if(item.id==='area-grocery-prices'){
      const area=window.ATLAS_LOCAL_GROCERIES.forPlace(place());
      columns=['BLS price area','Series','Month','Food-at-home price index'];
      if(area){
        exportRows=area.observations.map(([month,n])=>[area.name,area.seriesId,month,n]);
        rows=[...exportRows].reverse();
        section='<p class="evidence-scope">'+esc(area.name)+' · urban shoppers</p>';
        description='Each row measures the published price area. A $100 basket uses the ratio of the ending and starting indexes. Missing months are blank in the download.';
        source='BLS area price series';url=area.sourceUrl;
      }else description=page.place==='US'?'Choose a state or county to see its price area.':'No area grocery series is available for '+place().name+'.';
    }else if(item.id==='county-meal'){
      const t=window.ATLAS_COUNTY_MEALS;
      columns=['County FIPS','County','Year','Estimated dollars per meal per person'];
      rows=Object.entries(t.rows).filter(([id])=>page.place==='US'||(page.place.length===2?id.startsWith(page.place):id===page.place))
        .map(([id,n])=>[id,placeIndex.get(id)?.name||id,t.period,n]);
      exportRows=rows;source=t.source;url=t.sourceUrl;description=t.method;
      section='<p class="evidence-scope">'+esc(place().name)+' · '+esc(t.period)+'</p>'+(rows.length?'':'<p>No published county estimate for this selection.</p>');
    }else if(item.integrated) {
      const t=investigations.tableFor(item.id,place(),page);
      columns=t.columns;rows=t.rows;
      if(item.id==='local-pay'&&page.payGroup!=='0'&&!page.deskFull)rows=rows.filter(r=>r[1]===investigations.local.groups[Number(page.payGroup)||0]);
      if(item.id==='local-rent-bands'&&page.band!==''&&!page.deskFull)rows=rows.filter(r=>r[1]===(page.band==='under50'?'Under $50,000 combined':investigations.local.bands[Number(page.band)]));
      if(rows.length<t.rows.length)fullCount=t.rows.length;
      exportRows=rows;description=t.method;source=t.source;url=t.sourceUrl;
      const filter={'ownership-age':'ownershipAge','local-pay':'pay','local-rent-bands':'band','income-vs-prices':'period','group-prices':'period'}[item.id];
      section='<p class="evidence-scope">'+esc(t.scope)+'</p>'+(filter?controls({control:filter,desk:item.id}):'');
      if(item.id==='local-pay'&&page.payGroup==='0')section+='<p>The all-earner estimate appears alongside the estimates for men and women.</p>';
      if(t.sources)section+=t.sources.map(v=>link(v.url,v.label)).join(' ');
    }else if(item.observations){
      const obs=item.observations;
      const start=obs.some(r=>r[0]===page.start)?page.start:obs[0][0];
      const end=obs.some(r=>r[0]===page.end)?page.end:obs.at(-1)[0];
      const selected=obs.filter(([k])=>k>=start && k<=end);
      columns=['Month',item.dollarUnit?item.unit:'Price index'];rows=[...selected].reverse();
      exportRows=selected;span={start,end};

      const oneMonth=framed&&frames.seriesLevel(frames.deskMeasure(item.id,page.deskMeasure));
      if(framed&&!page.deskFull&&rows.length>(oneMonth?1:2)&&(oneMonth||start!==end)){fullCount=rows.length;rows=oneMonth?[selected.at(-1)]:[selected.at(-1),selected[0]];}
      const opts=(current)=>obs.map(([k])=>opt(k,date(k),current)).join('');
      section=`<div class="tools-line"><label>From<select id="period-from">${opts(start)}</select></label><label>Through<select id="period-to">${opts(end)}</select></label></div>`;
      const a=selected[0]?.[1],b=selected.at(-1)?.[1];
      if(!Number.isFinite(a)||!Number.isFinite(b)){
        section+='<p class="context">An endpoint has no observation. Choose a different month to calculate a change.</p>';
      }else if(start===end){
        const level=item.dollarUnit?'$'+a.toFixed(2)+' '+item.dollarUnit:a.toLocaleString('en-US',{maximumFractionDigits:3})+' index points';
        section+='<p class="answer">The '+esc(date(start))+' reading was '+esc(level)+'. Select two months to see a change.</p>';
      }else if(a===b){
        section+='<p class="answer">The reading was the same in '+esc(date(start))+' and '+esc(date(end))+'.</p>';
      }else{
        const rate=(b/a-1)*100, amount=Math.abs(rate)<.1?'Less than 0.1%':Math.abs(rate).toFixed(1)+'%';
        section+='<p class="answer">'+amount+(rate<0?' lower':' higher')+' in '+esc(date(end))+' than '+esc(date(start))+'.</p>';
      }
      section+=chart({kind:'line',title:(item.dollarUnit?item.unit:'Index level')+' · '+item.title,values:selected,cents:!!item.dollarUnit});
      if(item.id==='hourly-pay') section+='<p class="context">This is average pay for an hour on a private nonfarm payroll, before tax or inflation. It can shift when the mix of jobs changes. Take-home pay also depends on hours worked.</p>';
      if(item.notes?.[end]) section+='<p class="context">'+esc(date(end))+' · '+esc(item.notes[end])+'</p>';
      description=item.unit+' · '+item.frequency+' · '+item.geography+'. A missing observation is left blank in the download.';source=item.source;url=item.sourceUrl;
    }else if(item.id==='asec-cross'){
      const c=window.ATLAS_SURVEYS.incomeCube,base=surveys.find(t=>t.id==='asec-income-2025');
      const dims=page.cube || ['*','*','*'];
      const key=dims.join('/');const values=c.cells[key];
      const readable=dims.map((v,i)=>c.dimensions[i].options[v]);
      section='<div class="tools-line">'+c.dimensions.map((d,i)=>`<label>${esc(d.label)}<select data-dimension="${i}">${i===0 && dims[0]===null?'<option value="" selected disabled>Choose a region</option>':''}${['*',...Object.keys(d.options).filter(k=>k!=='*')].map(k=>opt(k,d.options[k],dims[i])).join('')}</select></label>`).join('')+'</div>';
      columns=['Region','Housing','Children',...base.columns.slice(1),'Interviewed households'];
      if(values){
        const area=dims[0]==='*'?'the United States':'the '+readable[0]+' region';
        section+='<p class="answer">The middle household in this group in '+esc(area)+' had '+esc(dollars(values[0]))+' before taxes in '+esc(c.year)+'.</p>';
        rows=[[...readable,...values,c.samples[key]]];
        description='ASEC survey of households. '+count(c.samples[key])+' interviewed households represent about '+count(values[3])+' households in this group. The mean is the average. The median is the middle household.';
      } else {
        section+='<p class="answer">This survey has no income estimate for '+esc(place().name)+'. Choose a region to see households surveyed there.</p>';
        description='The four Census regions in this survey cover the 50 states and Washington, DC.';
      }
      exportRows=rows;source=base.source;url=base.sourceUrl;
    }else if(type==='Places'){
      const metric=bundle.placeMetric,key=page.place,cur=place();
      const region=key==='US'?'':key.slice(0,2);
      let ids=Object.keys(bundle.places);
      ids=ids.filter(id=>key==='US'?(id==='US'||id.length===2):(id===key||id===region||id=== 'US'||(cur.kind==='state'&&id.length===5&&id.startsWith(region))));
      ids.sort((a,b)=>a===b?0:a===key?-1:b===key?1:a==='US'?-1:b==='US'?1:a.localeCompare(b));
      columns=['FIPS','Place','Renters spending at least 30% of income on rent and utilities (%)','90% margin for the 30% threshold (points)','Renter households spending at least 30% of income on rent and utilities','Renter households spending at least 50% of income on rent and utilities','Households with calculable share'];
      rows=ids.map(id=>{const r=bundle.places[id];return [id,r.name,r.value,r.moe,r.numerator,r.severe,r.denominator]});exportRows=rows;

      if(framed&&!page.deskFull&&rows.length>1&&rows.some(r=>r[0]===key)){fullCount=rows.length;rows=rows.filter(r=>r[0]===key);}
      description=metric.description+' '+metric.year+'. Select a state on the globe to list its counties.';source=metric.source;url=metric.sourceUrl;
      section=`<p class="answer">${esc(cur.name)} · ${esc(metric.year)}</p>`;
    }else{

      columns=['child-poverty-work','insurance-employer-size'].includes(item.id)?item.columns.map(c=>c.replace('(± points)','(± in 100)')):item.columns;rows=item.rows;
      const paired=page.pairedRows && page.row==='selectedPair';
      const group=paired?'selectedPair':rows.some(r=>String(r[0])===page.row)?page.row:'';
      if(paired)rows=rows.filter(r=>page.pairedRows.includes(String(r[0])));
      else if(group)rows=rows.filter(r=>String(r[0])===group);
      const filterColumns=window.ATLAS_DISTRIBUTIONS.chooserColumns[item.id]||[];
      const identity=new Set([0,...filterColumns]);
      if(filterColumns.length && columns.includes('Unit'))identity.add(columns.indexOf('Unit'));
      const fields=columns.map((label,index)=>[index,label]).filter(([index])=>!identity.has(index));
      const col=Number(page.measure);
      const metric=fields.some(([index])=>index===col)?col:0;
      section=`<div class="tools-line"><label>${filterColumns.length?esc(columns[0]):'Rows'}<select id="survey-row">${opt('','All rows',group)}${page.pairedRows?opt('selectedPair',page.pairedRows.join(' and '),group):''}${[...new Set(item.rows.map(r=>r[0]))].map(v=>opt(v,v,group)).join('')}</select></label><label>${filterColumns.length?'Columns to show':'Measure'}<select id="survey-measure">${opt(0,'All measures',metric)}${fields.map(([i,c])=>opt(i,c,metric)).join('')}</select></label></div>`;
      for(const index of filterColumns){
        const choices=[...new Set(rows.map(r=>String(r[index])))];
        const selected=choices.includes(page.additional?.[index]) ? page.additional[index] : '';
        section+=`<label class="evidence-control">${esc(columns[index])} <select data-table-column="${index}">${opt('','All',selected)}${choices.map(v=>opt(v,v,selected)).join('')}</select></label>`;
        if(selected)rows=rows.filter(r=>String(r[index])===selected);
      }
      if(metric){
        const keep=[...identity,metric];
        columns=keep.map(i=>columns[i]);
        rows=rows.map(r=>keep.map(i=>r[i]));
      }
      if(rows.length<item.rows.length)fullCount=item.rows.length;
      exportRows=rows;

      const own=framed&&!page.deskFull&&!group&&!paired?window.ATLAS_MAP_DEFAULTS?.rowFor?.(item.id,page.place):null;
      if(own&&rows.length>1&&rows.some(r=>String(r[0])===own)){fullCount=rows.length;rows=rows.filter(r=>String(r[0])===own);}
      const splitMethod=!!window.ATLAS_DISTRIBUTIONS.layers[item.id];
      description=[item.year,item.universe,splitMethod?'':item.method].filter(Boolean).join(' · ');
      if(splitMethod)methodDetail='<details class="method"><summary>How these figures were calculated</summary><p>'+esc(item.method)+'</p></details>';
      source=item.source;url=item.sourceUrl;
    }
    csvData={columns,rows:exportRows,id:item.id};

    const yearColumn=columns.map(c=>/^(?:Year|Study year|Survey year|Earlier year|Later year)$/.test(c));
    const cell=(v,i)=>v===null||v===undefined?'Unavailable':typeof v==='number' && i>0 && !yearColumn[i]?v.toLocaleString('en-US',{maximumFractionDigits:3}):v;
    const table=`<div class="table-wrap"><table><thead><tr>${columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((v,i)=>`<td>${esc(cell(v,i))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    let scope='';
    if(page.place!=='US' && item.id==='asec-cross'){
      const selectedRegion=page.cube?.[0], pinnedRegion=investigations.regionFor(page.place);
      const regions=window.ATLAS_SURVEYS.incomeCube.dimensions[0].options;
      const explanation=selectedRegion===null?'The pinned place lies outside this survey.':
        selectedRegion==='*'?'The table covers households across the United States.':
        'The table covers the '+regions[selectedRegion]+' region.'+(!pinnedRegion?' The pinned place lies outside this survey.':pinnedRegion!==selectedRegion?' The pin is in the '+regions[pinnedRegion]+' region.':'');
      scope='<div class="scope-note">Pinned place · '+esc(place().name)+'. '+esc(explanation)+'</div>';
    }else if(page.place!=='US' && type!=='Places' && !item.integrated && !item.placeTable){
      scope='<div class="scope-note">This dataset has its own coverage. Selecting '+esc(place().name)+' on the globe does not filter its rows.</div>';
    }
    if(framed)return framedDesk({item,type,pick,section,description,methodDetail,url,source,scope,table,rows,fullCount,span});

    const foldedRelease=release()&&FOLD.target(release().story||'').desk===item.id?sourceFrame():'';

    const noHostId=Object.keys(FOLD.deskOnly).find(k=>FOLD.deskOnly[k]===item.id);
    const noHost=noHostId?'<section class="national-context" data-no-host><h2 class="label-head">The question this table answered</h2><p class="context">These figures are for the whole United States. No question in the Atlas uses them.</p>'+foldedBlock(FOLD.block(noHostId,place(),page),place())+'</section>':'';
    return `${trail()}${tags()}<div class="kicker">Data desk</div><h1>${esc(item.title)}</h1>${foldedRelease}${noHost}${scope}<div class="data-tabs">${[...new Set(deck.map(d=>d.type))].map(t=>tab(t,type)).join('')}</div><label class="desk-select">Dataset<select id="dataset">${pick.map(o=>opt(o.id,o.title,item.id)).join('')}</select></label>${section}<p class="context">${esc(description)}</p><div class="desk-actions"><button data-csv class="link-btn">Download CSV</button>${link(url,item.sourceLinkLabel||source)} ${sourceLinks(item.sources)}</div>${investigations.priceStories[item.id]&&page.place!=='US'?'<div class="desk-investigation"><h2>Explore this question</h2>'+buttonStory(investigations.priceStories[item.id])+'</div>':''}${table}${methodDetail}<p class="table-note">${rows.length} ${rows.length===1?'row':'rows'} in this selection</p>`;
  }


  function framedDesk({item,type,pick,section,description,methodDetail,url,source,scope,table,rows,fullCount,span}){
    const measure=frames.deskMeasure(item.id,page.deskMeasure);
    const layer=mapMeasures.find(m=>m.measure===measure&&m.desk===item.id);
    const facts=measure?frames.deskFacts(measure,page,{series:item.observations?item:null,start:span?.start,end:span?.end,place:place(),layer}):[];
    const shown=rows.length+' '+(rows.length===1?'row':'rows');
    const note=fullCount?shown+' behind this number. The full table has '+fullCount+' rows.':shown+' in this selection';
    return `${trail()}${tags()}<div class="kicker">Data desk · the rows behind the number</div><h1>${esc(item.title)}</h1>${scope}`+
      (facts.length?'<dl class="desk-facts">'+facts.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>':'')+
      `${table}<p class="table-note">${esc(note)}</p>${fullCount?'<button class="link-btn desk-full" data-desk-full>Show the full table</button>':''}`+
      `<div class="desk-actions"><button data-csv class="link-btn">Download CSV</button>${link(url,item.sourceLinkLabel||source)} ${sourceLinks(item.sources)}</div>`+
      `${section}<p class="context">${esc(description)}</p>${investigations.priceStories[item.id]&&page.place!=='US'?'<div class="desk-investigation"><h2>Explore this question</h2>'+buttonStory(investigations.priceStories[item.id])+'</div>':''}${methodDetail}`+
      `<section class="desk-browse"><h2>Other tables</h2><div class="data-tabs">${[...new Set(deck.map(d=>d.type))].map(t=>tab(t,type)).join('')}</div><label class="desk-select">Dataset<select id="dataset">${pick.map(o=>opt(o.id,o.title,item.id)).join('')}</select></label></section>`;
  }
  function catalogPage(){
    const search=(page.catalogSearch||'').trim().toLowerCase();
    const items=catalogItems(search);
    return `${trail()}<div class="kicker">Data desk</div><h1>Browse the data</h1><form id="catalog-form" class="input-row"><input type="search" id="catalog-query" aria-label="Search datasets or sources" value="${esc(page.catalogSearch||'')}" placeholder="Find renters, earnings, Census, BEA…"><button class="primary">Find</button></form>${items.length?'':emptySearch(page.catalogSearch)}${[...new Set(items.map(t=>t.type))].map(group=>'<section class="catalog-group"><h2>'+esc(group)+'</h2>'+items.filter(t=>t.type===group).map(t=>'<button class="topic-button" data-desk="'+esc(t.id)+'">'+esc(t.title)+'</button>').join('')+'</section>').join('')}`;
  }
  const catalogItems=search=>deck.filter(t=>[t.title,t.id,t.type,t.source,sourceDirectory[t.id]].join(' ').toLowerCase().includes(search));

  function emptySearch(search){
    const word=frames.example(search,w=>catalogItems(w).length);
    return '<div class="feedback catalog-empty" role="status"><p>No tables match “'+esc(String(search||'').trim())+'”.</p><p><button class="link-btn" data-catalog-search="">Show all tables</button>'+
      (word?' <button class="link-btn" data-catalog-search="'+esc(word)+'">Try “'+esc(word)+'”: '+catalogItems(word).length+' tables</button>':'')+'</p></div>';
  }
  const sourceDirectory={'local-pay':'Census ACS worker pay wages','local-rent-bands':'Census ACS housing',
    'rent-history':'Census ACS rental housing','place':'Census ACS housing','home-values':'FHFA homes',
    'childhood-opportunity':'Census Opportunity Atlas mobility','state-income':'BEA inequality',
    'income-vs-prices':'Census BLS CPI','income-history':'Census BLS CPI','spending-patterns':'BLS CE budgets',
    'group-prices':'BEA PCE inflation purchasing power','bea-distribution':'BEA PCE inequality','asec-cross':'Bryce Chamberlain Census CPS ASEC'};

  function releaseLead(n,scope){
    const f=frames.news(n);if(!f)return '<p class="answer">'+esc(n.claim)+'</p>'+scope;
    return '<h2 class="label-head">Published in this release</h2><p class="answer">'+esc(f.published[0])+'</p>'+f.published.slice(1).map(t=>'<p>'+esc(t)+'</p>').join('')+scope+
      (f.history.length?'<h2 class="label-head">The longer history</h2>'+f.history.map(t=>'<p>'+esc(t)+'</p>').join(''):'');
  }
  function releasePage(){
    const n=release();if(!n)return topicPage();
    return `${trail()}<div class="kicker">${esc(n.source)} · ${esc(n.date)}</div><h1>${esc(n.title)}</h1>
    ${releaseLead(n,'<p class="evidence-scope">'+esc(n.period)+' · '+esc(n.population)+'</p>')}<p>${esc(n.claim)}</p>
    <div class="follow"><h2>What would you like to know?</h2>${FOLD.links(n.choices).map(l=>buttonStory(l.id,'topic-button','',l.fold)).join('')}</div>
    <p><button class="link-btn" data-desk="${esc(n.table)}">Explore the survey table</button></p>${link(n.url,'Read the original release')}`;
  }
  function newsPage(){
    return trail()+'<h1>In the news</h1>'+news.map(n=>'<article class="release-choice"><p class="evidence-scope">'+esc(n.date)+' · '+esc(n.source)+'</p><button class="topic-button" data-release="'+esc(n.id)+'">'+esc(n.title)+'</button>'+(frames.news(n)?'<p class="release-finding">'+esc(frames.news(n).finding)+'</p>':'')+'</article>').join('');
  }
  function storyLayer(story){

    const decided=window.ATLAS_MAP_DEFAULTS?.layerFor(story);
    if(decided!==undefined)return decided;
    if(Object.hasOwn(window.ATLAS_HOUSEHOLD_READER.titles,story))return window.ATLAS_HOUSEHOLD_READER.layerFor?.[story]||story;
    const fixed={...window.ATLAS_DISTRIBUTIONS.primary,groceries:'food-income-share',gas:'pump-prices',income:'place-income',housing:'rent',buying:'home-values','local-earnings':'local-pay','local-mobility':'childhood-opportunity',
      'rent-groups':'local-rent-bands',distribution:'place-income-fifths','shared-growth':'income-vs-prices','buying-power':'income-vs-prices','spending-mix':'spending-patterns','group-inflation':'group-prices',
      'oct-prices':'cpi-groceries','food-year':'cpi-groceries',fed:'',

      burden:window.ATLAS_FOOD_BUDGETS.table.id};
    return fixed[story]??mapMeasures.find(m=>m.story===story)?.id??'';
  }
  function deskSelection(id,period,selection){
    if(!id)return {view:'catalog',catalogSearch:''};
    let cube=selection.cube;
    if(id==='asec-cross'){
      const nationalSource=selection.story==='renters-kids'&&selection.view==='story'&&period.desk===id;
      cube=cube||['*','*','*'];
      const requested=period.cube?.split('/');
      if(requested?.length===3&&requested.every((v,i)=>Object.hasOwn(window.ATLAS_SURVEYS.incomeCube.dimensions[i].options,v)))cube=requested;
      else if(nationalSource)cube=['*','2','1'];
      else if(selection.place!=='US')cube=[investigations.regionFor(selection.place),...cube.slice(1)];
    }
    const layer=mapMeasures.find(m=>m.desk===id);

    const item=deck.find(d=>d.id===id), yearRow=selection.tableYear&&item?.rows?.some(r=>String(r[0])===String(selection.tableYear))?{row:String(selection.tableYear)}:{};
    return {view:'desk',desk:id,deskFrom:'',deskMeasure:'',deskFull:false,row:'',pairedRows:null,additional:{},measure:0,...window.ATLAS_DISTRIBUTIONS.tableSelection(id,selection),...yearRow,...(period.tableMetric?{row:'Owner minus nonowner gap',additional:{1:period.tableMetric}}:{}),start:period.start||null,end:period.end||null,priceId:['cpi-all','cpi-groceries'].includes(period.priceId)?period.priceId:null,cube,layer:layer?.id||'',

      budgetTable:id==='basic-costs'&&period.budgetTable==='rent-food'?'rent-food':''};
  }

  function startDesk(id,reveal=true,period={},selection=page,frame={}){
    const changes=deskSelection(id,period,selection);
    if(id&&frame.from)Object.assign(changes,{deskFrom:frame.from,deskMeasure:frame.measure||''});
    if(Object.hasOwn(period,'rentBand'))changes.band=period.rentBand;
    if(id==='local-fifth-means'&&period.incomeYear)changes.incomeYear=period.incomeYear;
    go(selection===page?changes:{...selection,...changes},true,reveal);
  }
  function exportCsv(){
    if(!csvData)return;
    const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
    const text=[csvData.columns,...csvData.rows].map(row=>row.map(quote).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='economic-atlas-'+csvData.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function readingPlot(kind,marks,box='0 0 132 48'){
    const aspect=kind==='donut'?'xMidYMid meet':'none';
    return {kind,svg:'<svg class="reading-plot reading-chart-'+kind+'" aria-hidden="true" viewBox="'+box+'" preserveAspectRatio="'+aspect+'">'+marks+'</svg>'};
  }

  const plotDot=(x,y,size)=>'<path d="M'+x+' '+y+'h.001" stroke="currentColor" stroke-width="'+size+'" stroke-linecap="round"/>';
  function earningsPlot(reading){
    const [start,end]=reading.payEstimates;

    const maxDelta=Math.max(start.moe,Math.abs(end.value-start.value)+end.moe)/start.value;
    const extent=.1*Math.pow(2,Math.max(0,Math.ceil(Math.log2(maxDelta/.1))));
    const y=value=>(24-19*(value/start.value-1)/extent).toFixed(2);
    const whisker=(x,row)=>{
      const high=y(row.value+row.moe),low=y(row.value-row.moe);
      return 'M'+x+' '+high+'V'+low+'M'+(x-3)+' '+high+'h6M'+(x-3)+' '+low+'h6';
    };
    const right=y(end.value);
    const marks='<path d="M4 24H128" stroke="currentColor" opacity=".26" stroke-dasharray="2 3"/>'+
      '<path d="'+whisker(7,start)+whisker(125,end)+'" fill="none" stroke="currentColor" opacity=".64"/>'+
      '<path d="M7 24L125 '+right+'" fill="none" stroke="currentColor" stroke-width="2.2"'+(reading.uncertain?' stroke-dasharray="4 3"':'')+'/>'+
      plotDot(7,24,5)+plotDot(125,right,6);
    return readingPlot('slope',marks);
  }
  function trendPlot(points,index){
    const dates=points.map(([key])=>{
      const [year,month=1]=String(key).split('-').map(Number);
      return year*12+month;
    });
    const span=dates.at(-1)-dates[0]||1;
    const values=points.map(([,v])=>v).filter(Number.isFinite);
    const lo=Math.min(...values),hi=Math.max(...values);
    const runs=[];
    let run=[];
    for(let i=0;i<points.length;i++){
      const value=points[i][1];
      if(Number.isFinite(value)){
        const x=(3+126*(dates[i]-dates[0])/span).toFixed(2);
        const y=(hi===lo?24:42-37*(value-lo)/(hi-lo)).toFixed(2);
        run.push({x,y,p:x+' '+y});
      }else if(run.length){runs.push(run);run=[];}
    }
    if(run.length)runs.push(run);
    if(!runs.length)return {kind:'none',svg:''};
    const fillId='atlas-reading-fill-'+index;
    let line='',area='',dots='';
    for(const segment of runs){
      const first=segment[0],last=segment.at(-1);
      const trace='M'+segment.map(pt=>pt.p).join('L');
      if(segment.length>1){line+=trace;area+=trace+'V47H'+first.x+'Z';}
      if(segment.length===1||segment===runs.at(-1))dots+=plotDot(last.x,last.y,4.5);
    }
    const marks='<defs><linearGradient id="'+fillId+'" x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse"><stop stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>'+
      '<path class="reading-area" d="'+area+'" fill="url(#'+fillId+')"/><path class="reading-line" d="'+line+'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'+dots;
    return readingPlot('trend',marks);
  }
  function readingChart(reading,index){
    const {share,points,bars}=reading;
    if(reading.kind==='donut'){
      const track='<circle cx="28" cy="28" r="22" fill="none" stroke="#526863" stroke-width="7.5" style="vector-effect:none"/>';
      const arc='<circle cx="28" cy="28" r="22" fill="none" stroke="currentColor" stroke-width="7.5" style="vector-effect:none" pathLength="100" stroke-dasharray="'+share+' '+(100-share)+'" transform="rotate(-90 28 28)"/>';
      return readingPlot('donut',track+arc,'0 0 56 56');
    }
    if(reading.payEstimates)return earningsPlot(reading);
    if(reading.reference){
      const {low,high,value,peers}=reading.reference,from=Math.min(low,value),to=Math.max(high,value);
      const x=n=>(5+122*(n-from)/(to-from||1)).toFixed(2);
      const marks='<path d="M5 15H127" stroke="currentColor" opacity=".28"/><path d="M'+x(low)+' 15H'+x(high)+'" stroke="currentColor" stroke-width="5" opacity=".55"/>'+plotDot(x(value),15,8);
      return {kind:'range',svg:'<span class="place-range" aria-hidden="true"><svg viewBox="0 0 132 28" preserveAspectRatio="none">'+marks+'</svg><small>Across '+(peers==='counties'?'counties':'states')+'</small></span>'};
    }
    if(Number.isFinite(share)&&share>=0&&share<=100)
      return readingPlot('share','<path d="M3 24H129" stroke="#526863" stroke-width="6"/><path d="M3 24h'+(1.26*share).toFixed(1)+'" stroke="currentColor" stroke-width="6"/>');
    if(points?.length && points.every(([k])=>/^\d{4}(-\d{2})?$/.test(k)))return trendPlot(points,index);
    const pairs=(bars||points||[]).filter(([,v])=>Number.isFinite(v));
    if(!pairs.length)return {kind:'none',svg:''};
    const values=pairs.map(([,value])=>value),lo=Math.min(0,...values),hi=Math.max(0,...values);
    const x=value=>(3+126*(value-lo)/(hi-lo||1)).toFixed(1);
    const marks=pairs.map(([,v],i)=>{
      const y=(4+40*(i+.5)/pairs.length).toFixed(1);
      return '<path d="M'+x(0)+' '+y+'H'+x(v)+'" stroke="currentColor" stroke-width="'+Math.min(6,32/pairs.length)+'" opacity="'+(i===0?.6:1)+'"/>';
    }).join('');
    return readingPlot('bars',marks);
  }
  function readingPeriod(text){
    return esc(text).replace(/\b(?:\d{4}–\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4})\b/g,
      date=>'<span class="reading-date">'+date+'</span>');
  }

  let cardTagItems=[];




  function kindSpans(root){
    const p=place(), k=p?.kind==='county'?wording.kindWord(p):'county';
    if(!root||k==='county')return;
    const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    for(let n=walk.nextNode();n;n=walk.nextNode()){
      if(!/count(y|ies)/.test(n.nodeValue))continue;
      n.nodeValue=n.nodeValue.replace(/\bthis county\b/g,'this '+k).replace(/\bthe county or the area it shares\b/g,'the '+k+' or the area it shares')
        .replace(/\bfor the county\./g,'for the '+k+'.').replace(/\bone county and a different study\b/g,'one '+k+' and a different study');
    }
  }
  function plainSpans(root){
    const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest('code,script,style')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    for(let n=walk.nextNode();n;n=walk.nextNode()){
      if(!/[–—]/.test(n.nodeValue))continue;


      n.nodeValue=wording.plainText(n.nodeValue);
    }
  }
  function fillCardTags(){
    const tagList=$('#reading-sources .card-tags');
    if(!tagList)return;
    tagList.hidden=!cardTagItems.length;
    tagList.innerHTML=cardTagItems.length?'<h3>How the tagged cards under the map differ</h3><ul>'+cardTagItems.join('')+'</ul>':'';
    if(page.view==='story'&&(window.ATLAS_TOPIC_ACCOUNTS?.[page.story]||page.story==='housing'))plainSpans(tagList);
  }
  function renderReadings(){
    const selection=heldMap||page, pinned=placeIndex.get(selection.place)||us;
    const measure=mapMeasures.find(m=>m.id===selection.layer)||investigations.mapMeasures(deck,selection).find(m=>m.id===selection.layer);
    const shown=window.atlasReadings({page:selection,place:pinned,measure});



    const story=selection.view==='story'?P.view(selection.story,pinned,selection):null;



    const accountCards=story?.account&&story.account.cards.length?story.account.cards.filter(c=>!(c.kind==='then-now'&&!c.keepWithLead&&story.changeLead?.text&&!story.account.noFigure)):null;
    const rows=accountCards||P.cards(shown,{place:pinned,page:selection,readings:window.atlasReadings,...(story?{panel:P.panelNumbers(story),spare:P.spares(selection.story,selection,pinned)}:{})});


    const ms=mapSel(), groceryColors=ms.view==='story'&&ms.story==='groceries'&&ms.priceMap!==''?(ms.priceMap||(ms.foodMode==='snap'?'food-snap-gap':'food-meal-week')):'';
    const layer=mapMeasures.find(m=>m.id===(groceryColors||ms.layer));



    const sel0=mapSel(), national=sel0.view==='story'&&window.ATLAS_MAP_DEFAULTS?.decided(sel0.story)&&stories[sel0.story];
    const answerSide=national?P.answerMeasure(sel0.story,sel0,stories[sel0.story][2]({place:mapPlace(),geo:bundle.places[mapPlace().id],selection:sel0})):null;



    const ownSpan=accountCards&&story.account.selection?{measure:story.account.tagMeasure||story.account.measure,place:mapPlace(),selection:{...mapSel(),...story.account.selection}}:null;
    const main=ownSpan||(answerSide?.measure?{measure:answerSide.measure,place:mapPlace(),selection:answerSide.selection}:layer?.measure?{measure:layer.measure,place:mapPlace(),selection:layer.selection||mapSel()}:null);
    const against=ownSpan||answerSide?.measure?'the answer':'the map';
    const strip=$('#map-readings');
    const question=rows[0]?.rentQuestion;
    const grouped=rows.length>1&&question&&rows.every(r=>r.rentQuestion===question);
    const sides=rows.map(r=>{const at=r.comparisonPlace||pinned;return {at,sel:{...selection,...(r.selection||{}),...(r.start&&r.end?{start:r.start,end:r.end,cardSpan:true}:{}),place:at.id}};});
    const faces=rows.map((r,i)=>P.cardFace(r,sides[i].at,sides[i].sel));



    const parts=faces.map(f=>String(f.line||'').split(' · ').filter(Boolean));
    const common=rows.length>1?parts[0].filter(t=>parts.every(p=>p.slice(0,-1).includes(t))):[];

    const sameDollars=rows.length>1&&faces.every(f=>f.dollars&&f.dollars===faces[0].dollars)?faces[0].dollars:'';
    const shared=common.length+(sameDollars?1:0);


    const mapSaid=main&&against==='the map'?[wording.placePhrase(main.measure,main.place,main.selection,'card'),wording.peoplePhrase(main.measure,main.selection,'card')].filter(Boolean).map(t=>String(t).toLowerCase()):[];
    const sharedLine=accountCards?story.account.cardsCaption||'':[...common.filter(t=>!mapSaid.includes(String(t).toLowerCase())),sameDollars].filter(Boolean).join(' · ');
    strip.classList.toggle('rent-comparison',!!grouped||!!sharedLine);

    strip.dataset.count=String(rows.length);

    strip.classList.toggle('rent-page-strip',!!accountCards&&selection.story==='housing');
    const caption=(grouped?'<div class="rent-card-question">'+esc(question)+'</div>':'')+(sharedLine?'<div class="rent-card-question card-shared">'+esc(sharedLine)+'</div>':'');

    cardTagItems=rows.map((r,index)=>{const {at,sel}=sides[index], card={measure:r.measure,place:at,selection:sel,own:r.selection||{}}, t=main&&!r.reason?P.tagFor(main,card):null;return t?'<li><b>'+esc(r.label)+'</b>: '+esc(t)+'. '+esc(P.tagSentence(main,card,against))+'</li>':'';}).filter(Boolean);
    fillCardTags();
    strip.innerHTML=caption+rows.map((r,index)=>{
      const external=/^https:\/\//.test(r.sourceUrl||'') && !r.desk;
      const plot=r.reason?{kind:'none',svg:''}:readingChart(r,index);
      const {at,sel}=sides[index];
      const face={...faces[index],line:[...(shared?parts[index].filter(t=>!common.includes(t)):[faces[index].line]),sameDollars?'':faces[index].dollars].filter(Boolean).join(' · ')};

      const tag=main&&!r.reason?P.tagFor(main,{measure:r.measure,place:at,selection:sel,own:r.selection||{}}):null;


      const rel=tag?wording.differences(main,{measure:r.measure,place:at,selection:sel,own:r.selection||{}}):null;
      const restated=!!rel&&rel.differs.length===1&&rel.differs[0]==='period'&&!!rel.since&&!wording.otherDollars(main,{measure:r.measure,place:at,selection:sel})&&String(faces[index].line||'').includes(rel.since);



      const accountBox=!!r.lines&&!!accountCards;
      const words=restated||accountBox?'':tag||'';
      const last=(words?words+' · ':'')+(r.reason||face.kind);
      const change=r.change?'<b class="reading-change">'+esc(r.change)+'</b> ':'';


      const ownLine=t=>{const m=/^(.* of \S+(?: million)?) (renter households)$/.exec(t);return m?esc(m[1])+' <span class="own-unit">'+esc(m[2])+'</span>':esc(t);};
      const own=r.lines&&!r.reason?'<span class="reading-own">'+r.lines.map(t=>'<span class="reading-own-line">'+ownLine(t)+'</span>').join('')+'</span>':'';
      const ownFoot=own&&!accountBox?'<span class="reading-foot" title="'+esc(last)+'">'+(words?'<span class="card-differs">'+esc(words)+'</span> · ':'')+'<span class="reading-period" title="'+esc(face.kind)+'">'+esc(face.kind)+'</span></span>':'';

      const content=own&&r.levels?'<span class="reading-name">'+esc(r.label)+'</span>'+changeHtml(r.levels)+own+ownFoot:own?'<span class="reading-name">'+esc(r.label)+'</span><span class="reading-middle"><strong class="reading-value'+(r.wordsValue?' words':r.value.length>12||r.longValue?' long':'')+'">'+(r.valueLines?r.valueLines.map(v=>'<span class="reading-value-line">'+esc(v)+'</span>').join('<span class="sr-only">, </span>'):esc(r.value))+'</strong></span>'+own+ownFoot:
        '<span class="reading-name">'+esc(r.label)+'</span><span class="reading-middle"><strong class="reading-value'+(r.value.length>12?' long':'')+'">'+esc(r.reason?(r.reasonShort||(r.noFigure?'No figure':'Not published')):r.value)+'</strong>'+plot.svg+'</span>'+
        '<span class="reading-scope" title="'+esc((r.change?r.change+' ':'')+face.line)+'">'+change+esc(face.line)+'</span><span class="reading-foot" title="'+esc(last)+'">'+(words?'<span class="card-differs">'+esc(words)+'</span> · ':'')+'<span class="reading-period" title="'+esc(r.reason||face.kind)+'">'+esc(r.reason||face.kind)+'</span></span>';
      const attrs='class="reading" data-chart="'+plot.kind+'"'+(tag?' data-tag="'+esc(tag)+'"':'');
      const detail=(r.lines?[r.comparisonPlace?.name,r.label,r.levels?changeWords(r.levels):r.value,...r.lines,external?'Read the source':'Open the data table']:[words,r.label,r.reason?(r.reasonShort||(r.noFigure?'No figure':'Not published')):r.value,r.change,faces[index].line,faces[index].dollars,r.reason||face.kind,r.chartLabel,external?'Read the source':'Open the data table']).filter(Boolean).join(' · ');
      if(external)return '<a '+attrs+' href="'+esc(r.sourceUrl)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(detail)+'">'+content+'</a>';
      const period=r.start&&r.end?' data-start="'+esc(r.start)+'" data-end="'+esc(r.end)+'"':'';
      if(!r.desk)return '<div '+attrs+' aria-label="'+esc(detail)+'">'+content+'</div>';

      const filters=(r.rentBand!==undefined?' data-rent-band="'+esc(r.rentBand)+'"':'')+(r.cube?' data-cube="'+esc(r.cube.join('/'))+'"':'')+(r.priceId?' data-price-id="'+esc(r.priceId)+'"':'')+
        (r.comparisonPlace?' data-place="'+esc(r.comparisonPlace.id)+'"':'')+(r.measure?' data-measure="'+esc(r.measure)+'"':'')+(r.selection?' data-selection="'+esc(JSON.stringify(r.selection))+'"':'')+
        (accountCards&&GV?.spec(selection.story)?.keyFor(r)?' data-group="'+esc(GV.spec(selection.story).keyFor(r))+'"':'');
      return '<button '+attrs+filters+' data-reading-desk="'+esc(r.desk)+'"'+period+' aria-label="'+esc(detail)+'">'+content+'</button>';
    }).join('');

    GV?.decorate(strip,selection,accountCards?selection.story:null);
  }

  const mapKey=selection=>[selection.layer,
      selection.payGroup,selection.band,selection.groupView,selection.ownershipAge,...(selection.cube||[]),
      selection.view==='desk'?selection.desk:'',selection.start,selection.end,
      selection.housingMeasure,selection.housingWindow,selection.housingFrom,selection.housingTo,
      selection.budgetProfile,selection.budgetYear,selection.budgetFood,selection.budgetCare,selection.costFifth,selection.careAge,selection.careYear,

      selection.incomeYear,selection.comparison,investigations.layerKey(selection),

      selection.view==='story'&&selection.story==='groceries'?(selection.foodMode||'')+':'+(selection.priceMap||''):''
    ].join('/');

  function syncLock(){

    $('#hold-map').checked=!!heldMap;$('#map-locked').hidden=!heldMap;

    const own=out.querySelector('[data-map-shows]');if(own)own.hidden=!!heldMap;
    const note=$('#held-place-note');
    note.hidden=!heldMap;
    if(heldMap){
      const layer=mapMeasures.find(m=>m.id===heldMap.layer), M=wording;
      const mapText='<span class="lock-side"><b>Map:</b> '+esc(mapPlace().name)+(layer?' · '+esc(layer.title)+(layer.measure?', '+esc(M.periodPhrase(layer.measure,layer.selection||heldMap,'card')||''):''):'')+'</span>';
      const panelText='<span class="lock-side"><b>Panel:</b> '+esc(place().name)+' · '+esc(out.querySelector('h1')?.textContent||'')+'</span>';
      const html=mapText+' '+panelText+' <button type="button" class="link-btn" data-follow-panel>Follow the panel</button>';
      if(note.innerHTML!==html)note.innerHTML=html;
    }else note.innerHTML='';
    const show=out.querySelector('[data-show-on-map]');
    if(show)show.hidden=!showable();

    const lead=out.querySelector('.change-lead');
    if(lead)lead.hidden=mapSel().layer!==page.layer;
  }


  const sampleIds=['US','06','37','48','15','37119','06037','06001','48301','15003','17031','36061','12086','29189'];
  function drawnKey(selection){
    const m=investigations.mapMeasures(deck,selection).find(x=>x.id===selection.layer);
    if(!m)return String(selection.layer||'');
    const value=id=>{try{const v=m.value?.(id);return Number.isFinite(v)?Math.round(v*1000)/1000:null;}catch{return null;}};
    return JSON.stringify([m.id,selection.priceMap||'',m.title,m.period,m.note,m.scope,m.cuts,[...new Set([...sampleIds,selection.place])].map(value)]);
  }

  const panelFilters=()=>Object.fromEntries(topicFilters.filter(k=>Object.hasOwn(page,k)).map(k=>[k,page[k]]));



  const sameQuestion=()=>!!heldMap&&heldMap.view==='story'&&heldMap.story===page.story;
  const applied=()=>({...heldMap,...panelFilters(),...(sameQuestion()?{layer:page.layer,priceMap:page.priceMap}:{})});
  function showable(){
    if(!heldMap||page.view!=='story'||!storyLayer(page.story)||!sameQuestion()&&storyLayer(page.story)!==heldMap.layer)return false;
    return drawnKey(applied())!==drawnKey(heldMap);
  }
  function showOnMap(){
    if(!showable())return;
    heldMap=structuredClone(applied());
    renderMap();syncLock();

    $('#unlock-map').focus();
    speak('The locked map now shows the panel’s filters.');
  }
  function followPanel(){
    const previous=mapPlace().id;
    heldMap=null;mapView=null;
    if(previous!==page.place)focusMap();
    renderMap();syncLock();
    speak('The map follows the panel.');
  }
  function renderMap(){
    const pinned=mapPlace();

    const kept=heldMap||mapView;
    if(kept && kept===drawnHold){renderReadings();heldNote();return;}
    drawnHold=kept;
    const selection=mapSel();
    const filterKey=mapKey(selection).split('/').slice(1).join('/');
    if(mapFilterKey!==filterKey){
      mapMeasures=investigations.mapMeasures(deck,selection);

      const usual=investigations.mapMeasures(deck,{...selection,...freshFilters()});
      for(const m of mapMeasures)m.rangeNote=frames.adapted(m,usual);

      for(const m of mapMeasures)m.readingLabel=selection.view==='story'&&(window.ATLAS_MAP_DEFAULTS?.decided(selection.story)||window.ATLAS_MAP_DEFAULTS?.related(selection.story).includes(m.id))&&m.measure?m.caption||m.title||'':'';
      layers?.setMeasures(mapMeasures);mapFilterKey=filterKey;
    }
    const active=mapMeasures.find(m=>m.id===selection.layer);
    const priceSeries=active?.id.startsWith('cpi-');
    const groceryStory=selection.view==='story' && selection.story==='groceries';
    const priceStory=groceryStory||priceSeries && selection.view==='story';
    const priceMap=priceStory?(selection.priceMap??(groceryStory?(selection.foodMode==='snap'?'food-snap-gap':'food-meal-week'):'')):'';


    const nationalMap=selection.view==='story'&&!!window.ATLAS_MAP_DEFAULTS?.decided(selection.story);

    for(const m of mapMeasures)m.readingLabel=(nationalMap||selection.view==='story'&&!!window.ATLAS_MAP_DEFAULTS?.related(selection.story).includes(m.id))&&m.measure?m.caption||m.title||'':'';




    for(const m of mapMeasures)m.footer=(m.groupKey&&m.groupFooter)||(selection.groupView&&m.groupFooter)||P.mapFooter(selection,m,pinned)||m.groupFooter||null;



    const mapAcc=P.accountFor(selection.story,pinned,{...selection,view:'story'});
    for(const m of mapMeasures)if(m.footer&&mapAcc&&(mapAcc.measure===m.measure||mapAcc.mapMeasure===m.measure))m.readingLabel='';
    for(const m of mapMeasures){const own=P.mapLabel(selection,m,pinned);if(own)m.readingLabel=own;m.secondary=!!own;}
    layers?.update(selection.layer||'',pinned,groceryStory?priceMap:(selection.layer||''));
    $('#selected-layer-name').textContent=groceryStory?'Groceries':active?.title||'Base map';

    $('#map-layer').setAttribute('aria-label','Map measure');
    $('#price-map-picker').hidden=!groceryStory;
    if(groceryStory){
      const picker=$('#price-map');
      picker.value=priceMap;
      $('#price-map-name').textContent=picker.selectedOptions[0]?.textContent||'No shading';
    }
    const coverage=$('#map-coverage');


    coverage.hidden=!(priceSeries || active?.scope==='national');
    const nationUnit=active?.measure?wording.resolve(active.measure,pinned,selection):null, oneValue=nationUnit?.level==='nation';
    if(priceSeries){
      const subject={'cpi-groceries':'Grocery prices','cpi-gas':'Gas prices','cpi-rent':'Rent prices','cpi-all':'Consumer prices'}[active.id] || 'Prices';

      coverage.textContent=subject+' · U.S. '+window.ATLAS_MEASURES.peoplePhrase(active.measure,selection,'short').toLowerCase()+'.';
    }
    else coverage.textContent=active?.scopeLabel ? active.scopeLabel+(oneValue?'. One value for the United States.':'.') : oneValue?'One value for the United States. The U.S. map is not shaded by place.':'This figure covers the U.S. as a whole.';
    $('#clear-place').hidden=pinned.id==='US';
    $('#location-name').textContent=pinned.name;


    const headAnswer=!active&&selection.view==='story'&&stories[selection.story]?P.answerMeasure(selection.story,selection,stories[selection.story][2]({place:pinned,geo:bundle.places[pinned.id],selection})):null;
    const headMeasure=active?.measure||headAnswer?.measure||null;
    const unit=headMeasure&&pinned.id!=='US'?wording.resolve(headMeasure,pinned,headAnswer?headAnswer.selection:selection):null;
    const wider=!!unit&&!unit.parts&&!unit.sameAsPin&&unit.level!=='county';
    const unitName=!wider?'':unit.level==='nation'?'United States':unit.level==='hud-fmr-area'?unit.short:unit.name;
    $('#map-unit').textContent=unitName;$('#map-unit').hidden=!unitName;
    $('.map-title').classList.toggle('has-unit',!!unitName);
    $('#map-readings').setAttribute('aria-label',heldMap?'Economic measures for the locked map':'Economic measures for this investigation');
    renderReadings();heldNote();
  }

  function heldNote(){
    const note=$('#layer-note'), m=mapMeasures.find(x=>x.id===mapSel().layer);

    if(!m?.measure||m.footer||!/^Selected household\b/.test(m.note||''))return;
    const differs=!!heldMap&&(page.budgetProfile||'adult')!==(heldMap.budgetProfile||'adult');
    const text=differs?m.note.replace(/^Selected household/,wording.peoplePhrase(m.measure,heldMap,'label')||'Selected household'):m.note;
    if(note.textContent!==text)note.textContent=text;
  }
  function render(){
    const guide=document.getElementById('atlas-guide');
    if(guide)guide.hidden=!!location.hash||page.view!=='story'||page.story!=='housing'||page.place!=='US'||history.length>0;


    if(page.view==='story'&&page.groupView){const p=place(), key=GV?.current(page,p);
      if(!key)page={...page,groupView:undefined,...(page.layer===GV?.layer(page.story,page.groupView)?{layer:storyLayer(page.story)}:{})};
      else if(page.layer===storyLayer(page.story))page={...page,layer:GV.layer(page.story,key)||page.layer};}
    const parentReader=window.ATLAS_ASEC_PARENT_READER;
    if(page.view==='story'&&parentReader.primary[page.story]&&Object.hasOwn(parentReader.mapModes,page.layer))
      page.layer=parentReader.layerFor(page);
    if(page.view==='story' && (location.hash||page.groupView) && (linkedStory()!==page.story||linkedGroup()!==(page.groupView||''))){
      window.history.replaceState(window.history.state,'','#'+page.story+(page.groupView?'/'+GV.slug(page.story,page.groupView):''));
    }
    csvData=null;


    $('#map-back').hidden=!(history.length&&page.view!=='topics');
    renderMap();
    $('#nav-data').setAttribute('aria-pressed',['desk','catalog'].includes(page.view));
    $('#nav-answer').setAttribute('aria-pressed',page.view==='story');$('#nav-topics').setAttribute('aria-pressed',page.view==='topics');$('#nav-news').setAttribute('aria-pressed',['news','release'].includes(page.view));
    out.innerHTML=page.view==='desk'?dataPage():page.view==='catalog'?catalogPage():page.view==='release'?releasePage():page.view==='news'?newsPage():page.view==='topics'?topicPage():storyPage();
    if(page.view==='story'){fillCardTags();if(window.ATLAS_TOPIC_ACCOUNTS?.[page.story]||page.story==='housing')plainSpans(out);}


    out.querySelectorAll('details.folded-block').forEach(plainSpans);


    if(page.view==='story'){kindSpans(out);kindSpans($('#map-readings'));}
    if(page.view==='story'){if(defaultView())fitAnswer();if(page.fold&&page.fold!==revealedFold)revealFold();}
    revealedFold=page.view==='story'?page.fold||null:null;
    syncLock();
    phoneAnswer();


    $('#map-back').hidden=!out.querySelector('[data-back]');
  }



  function phoneAnswer(){
    const strip=$('#phone-answer');
    if(!strip)return;
    const answer=out.querySelector('#reading-answer .answer');
    strip.hidden=page.view!=='story'||!answer;
    if(strip.hidden)return;
    const text=[...answer.childNodes].filter(n=>!(n.nodeType===1&&n.matches('small'))).map(n=>n.textContent).join('').trim();
    strip.querySelector('.phone-question').textContent=out.querySelector('h1')?.textContent||'';

    const first=P.sentences(text)[0]||text, more=answer.dataset.phone||'';
    strip.querySelector('.phone-first').textContent=more?first+' '+more:first;
  }
  $('#phone-answer')?.addEventListener('click',()=>{$('#investigation').scrollIntoView({block:'start'});focusReading();});



  function fitAnswer(){
    const tab=out.querySelector('#reading-answer'), drawer=$('#investigation');
    if(!tab||tab.hidden||matchMedia('(max-width:730px)').matches)return;

    if(tab.querySelector('.rent-page'))return;
    const room=()=>innerHeight-Math.max(0,drawer.getBoundingClientRect().top);
    const height=()=>[...tab.children].filter(e=>e.offsetParent).reduce((m,e)=>Math.max(m,e.getBoundingClientRect().bottom),0)-drawer.getBoundingClientRect().top;
    const more=out.querySelector('#reading-compare'), list=tab.querySelector('.points');
    const fold=tab.querySelector('.follow-input'), summary=fold?.querySelector('summary'), follow=tab.querySelector('.follow');


    if(list)for(const p of out.querySelectorAll('.more-points p[data-fit]')){const li=document.createElement('li');li.textContent=p.textContent;list.append(li);const box=p.parentElement;p.remove();if(!box.childElementCount)box.remove();}

    if(follow)for(const b of tab.querySelectorAll('.follow-input button[data-fit]')){const note=b.previousElementSibling?.matches('.follow-note[data-fit]')?b.previousElementSibling:null;b.className='';delete b.dataset.fit;if(note){delete note.dataset.fit;follow.append(note);}follow.append(b);}
    if(summary?.dataset.fitText){summary.textContent=summary.dataset.fitText;delete summary.dataset.fitText;}


    if(more)for(const b of more.querySelectorAll('[data-fit-moved]')){const home=tab.querySelector('[data-fit-home="'+b.dataset.fitMoved+'"]');if(home){home.replaceWith(b);delete b.dataset.fitMoved;}}
    for(const l of tab.querySelectorAll('[data-fit-link]'))l.remove();

    for(const f of out.querySelectorAll('.change-figure.cf-compact'))f.classList.remove('cf-compact');

    const causeTitle=f=>{const t=f.querySelector('.cf-title'),who=f.closest('[role="tabpanel"]')?.querySelector('.account-who');if(t)t.textContent=who?f.dataset.causeTitle:f.dataset.plainTitle;};
    out.querySelectorAll('.change-figure[data-plain-title]').forEach(causeTitle);
    if(height()>room())tab.querySelector('.change-figure')?.classList.add('cf-compact');


    const causal=tab.querySelector('.change-figure[data-plain-title]');
    if(causal&&height()>room()){const t=causal.querySelector('.cf-title');if(t)t.textContent=causal.dataset.plainTitle;}






    const order=['excluded','long','w7','source','who','why30','figure'], blocks=[...tab.querySelectorAll('[data-fit-block]')].sort((x,y)=>(order.indexOf(x.dataset.fitBlock)+99)%99-(order.indexOf(y.dataset.fitBlock)+99)%99);
    for(const b of blocks){
      if(height()<=room()||!more)break;
      const home=document.createElement('span');home.hidden=true;home.dataset.fitHome=b.dataset.fitBlock;b.before(home);b.dataset.fitMoved=b.dataset.fitBlock;more.prepend(b);
      if(b.dataset.fitBlock==='why30'){const note=tab.querySelector('.change-figure .cf-note, .own-change .cf-note, .rent-story .cf-note');if(note){const l=document.createElement('button');l.type='button';l.className='link-btn';l.dataset.openTab='breakdown';l.dataset.fitLink='';l.textContent=b.querySelector('h2')?.textContent||'Why 30%?';const first=note.querySelector('.link-btn');if(first)first.before(l,' ');else note.append(' ',l);}}
    }


    for(const n of tab.querySelectorAll('[data-fit-long]'))n.textContent=n.dataset.fitLong;
    if(height()>room())for(const n of tab.querySelectorAll('[data-fit-short]'))n.textContent=n.dataset.fitShort;


    for(const f of out.querySelectorAll('.change-figure[data-plain-title]')){const box=f.closest('[role="tabpanel"]'),who=box?.querySelector('.account-who'),t=f.querySelector('.cf-title');
      if(t&&!who)t.textContent=f.dataset.plainTitle;else if(t&&box!==tab)t.textContent=f.dataset.causeTitle;}
    while(height()>room()&&list&&more){
      const items=list.querySelectorAll('li');
      if(items.length<2)break;
      let box=more.querySelector('.more-points');
      if(!box){box=document.createElement('div');box.className='more-points';more.prepend(box);}
      const p=document.createElement('p');p.dataset.fit='';p.textContent=items[items.length-1].textContent;box.prepend(p);items[items.length-1].remove();
    }
    while(height()>room()&&follow&&fold){
      const buttons=follow.querySelectorAll('button[data-story]');
      if(buttons.length<2)break;
      const last=buttons[buttons.length-1], note=last.previousElementSibling?.matches('.follow-note')?last.previousElementSibling:null;last.className='topic-button';last.dataset.fit='';summary.after(last);
      if(note){note.dataset.fit='';last.before(note);}
      if(!summary.dataset.fitText)summary.dataset.fitText=summary.textContent;
      summary.textContent='More questions and your own follow-up';
    }
  }

  function renderNews(){
    const n=news[wireIndex];
    $('#news-item').innerHTML=`<button class="feed-action" id="news-open"><span><span class="news-meta">${esc(n.date)} · ${esc(n.source)}</span><strong>${esc(n.title)}</strong>${frames.news(n)?'<span class="news-finding">'+esc(frames.news(n).finding)+'</span>':''}</span><span class="read">Explore</span></button>`;
  }
  out.addEventListener('click',event=>{

    const note=event.target.closest('a[href="#basic-needs-method"]');
    if(note){event.preventDefault();showTab('sources');out.querySelector('#basic-needs-method')?.scrollIntoView({block:'start'});return;}
    const b=event.target.closest('button');if(!b)return;
    if(b.dataset.tab){showTab(b.dataset.tab);return;}


    if(b.dataset.foldLayer){go({layer:b.dataset.foldLayer},false,false,'filter');out.querySelector('[data-fold-layer="'+b.dataset.foldLayer+'"]')?.focus({preventScroll:true});return;}
    if(b.dataset.openTab){showTab(b.dataset.openTab);return;}
    if(b.dataset.foldJump){const el=out.querySelector('[data-folded="'+b.dataset.foldJump+'"]');if(el){el.open=true;el.scrollIntoView({block:'start'});el.querySelector('summary')?.focus({preventScroll:true});}return;}
    if(b.hasAttribute('data-show-on-map')){showOnMap();return;}
    if(b.hasAttribute('data-cost-hint')){
      const input=b.closest('form').elements[b.dataset.costHint];input.value=b.dataset.dollars;input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();return;
    }
    if(b.hasAttribute('data-use-care')){
      const input=b.closest('form').elements.care;
      input.value=b.dataset.useCare;input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();return;
    }
    if(b.hasAttribute('data-all-tables')){go({view:'catalog',catalogSearch:''});return;}
    if(b.hasAttribute('data-desk-full')){go({deskFull:true,row:'',pairedRows:null,additional:{}});return;}
    if(b.dataset.catalogSearch!==undefined){go({catalogSearch:b.dataset.catalogSearch},false);$('#catalog-query')?.focus();return;}
    if(b.hasAttribute('data-pick-county')){$('#place-input').focus();return;}
    if(b.dataset.exampleCounty&&placeIndex.has(b.dataset.exampleCounty)){go({place:b.dataset.exampleCounty});return;}
    if(b.hasAttribute('data-ce-spending')){
      const choice=deskSelection('ce-budget-fifths',{},page);
      go({...choice,row:String(+page.incomeYear===2022?2022:2024),additional:{1:String(page.costFifth||1)}});return;
    }
    if(b.hasAttribute('data-back'))back();
    else if(b.dataset.release)openRelease(news.find(n=>n.id===b.dataset.release));

    else if(b.dataset.nextSel&&b.dataset.story===page.story)go({...JSON.parse(b.dataset.nextSel),periodFor:page.story},true,true,'filter');
    else if(b.dataset.resolvePlace){const p=placeIndex.get(b.dataset.resolvePlace);go({place:p.id,resolvedQuery:page.search,resolvedPlace:p.id});}
    else if(b.dataset.quick==='metric'){go({view:'story',wealthMetric:page.wealthMetric==='mean'?'median':'mean'});}
    else if(b.dataset.quick==='rent'){go({view:'story',story:'rent-groups',layer:storyLayer('rent-groups'),band:page.story==='rent-groups'&&page.band==='under50'?'':'under50'});}
    else if(b.dataset.story||b.dataset.studyDetail||b.dataset.investigate){const id=b.dataset.story||b.dataset.studyDetail||b.dataset.investigate;const fromSearch=page.view==='topics'&&page.showResults;const asked=fromSearch?page.search:page.original;const found=fromSearch?(page.resolvedQuery===asked?placeIndex.get(page.resolvedPlace):placeFromQuestion(asked)):null;const planChoice=fromSearch?visiblePlan?.choices.find(c=>c.id===id&&(c.fold||'')===(b.dataset.fold||'')):null, planFilters=planChoice?.filters||null;go({...window.ATLAS_HOUSING.followSelection(fromSearch?'':page.story,id,page),...(fromSearch?questionFilters(asked):{}),...planFilters,view:'story',story:id,original:asked||'',layer:storyLayer(id),place:found?.id||page.place,...(b.dataset.fold?{fold:b.dataset.fold,tab:FOLD.target(b.dataset.fold).tab,...(planChoice?.foldFilters&&Object.keys(planChoice.foldFilters).length?{foldSel:{[b.dataset.fold]:planChoice.foldFilters}}:{})}:{})});}
    else if(b.hasAttribute('data-wider')){
      const state=placeIndex.get(page.place.slice(0,2));
      if(state){if(heldMap)go({place:state.id});else selectPlace(state);}
    }


    else if(b.dataset.cardDesk){let own={};try{own=JSON.parse(b.dataset.selection||'{}');}catch{own={};}const fb=b.closest('[data-folded]')?.dataset.folded;startDesk(b.dataset.cardDesk,true,{...b.dataset,desk:b.dataset.cardDesk},{...page,story:fb||page.story,...(page.foldSel?.[fb]||{}),...own,...(b.dataset.place?{place:b.dataset.place}:{})},{from:'topic',measure:b.dataset.measure||''});}

    else if(b.dataset.desk){const fb=b.closest('[data-folded]')?.dataset.folded;let own=null;if(b.dataset.selection){try{own=JSON.parse(b.dataset.selection);}catch{own=null;}}const at=b.dataset.place?{...page,place:b.dataset.place}:page;startDesk(b.dataset.desk,true,b.dataset,fb?{...page,story:fb,...(page.foldSel?.[fb]||{})}:own?{...at,...own}:at,['story','release'].includes(page.view)?{from:'topic',measure:b.dataset.measure||(fb?FOLD.block(fb,place(),page).measure:topicMeasure())}:{});}
    else if(b.dataset.type)startDesk(deck.find(d=>d.type===b.dataset.type).id);
    else if(b.hasAttribute('data-csv'))exportCsv();
  });

  out.addEventListener('keydown',event=>{
    const tab=event.target.closest?.('[role="tab"]');
    if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const tabs=[...out.querySelectorAll('[role="tab"]')], i=tabs.indexOf(tab);
    const next=event.key==='Home'?tabs[0]:event.key==='End'?tabs.at(-1):tabs[(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
    event.preventDefault();showTab(next.dataset.tab);next.focus();
  });
  out.addEventListener('submit',event=>{
    if(event.target.id==='family-outlays'){
      event.preventDefault();
      const fields=new FormData(event.target), key=page.place+'/'+(page.budgetProfile||'adult')+'/'+(page.budgetYear||2026);
      const values=Object.fromEntries(household.extras.map(([name])=>[name,Number(fields.get(name))]));
      const takehome=fields.get('takehome');
      if(takehome!==null&&String(takehome).trim()!=='')values.takehome=Number(takehome);
      go({familyExtras:{...page.familyExtras,[key]:values},editingBudget:key},false,false);
      out.querySelector('.hh-extra [role="status"]')?.scrollIntoView({block:'nearest'});
      return;
    }
    if(event.target.id==='catalog-form'){event.preventDefault();go({catalogSearch:$('#catalog-query').value},false);}
    if(event.target.id==='follow-form'){event.preventDefault();go({view:'topics',rootQuestion:page.rootQuestion||page.original||titleOf(page.fold||page.story),search:$('#follow-input').value.trim().slice(0,300),showResults:true,fold:page.fold,foldSel:page.foldSel});}
    if(event.target.id==='question-form'){event.preventDefault();go({search:$('#question-input').value.trim().slice(0,300),showResults:true});}
    if(event.target.id==='state-form'){event.preventDefault();const p=placeIndex.get($('#state-choice').value);if(p)go({place:p.id,resolvedQuery:page.search,resolvedPlace:p.id});}
  });

  out.addEventListener('toggle',event=>{
    if(event.target.matches?.('.hh-budget-history')&&!!page.showBudgetHistory!==event.target.open)page={...page,showBudgetHistory:event.target.open};
    if(event.target.dataset?.foldMore)page={...page,foldOpen:{...(page.foldOpen||{}),[event.target.dataset.foldMore]:event.target.open}};
    if(event.target.matches?.('details.folded-block'))page={...page,foldOpen:{...(page.foldOpen||{}),['block-'+event.target.dataset.folded]:event.target.open}};
  },true);
  out.addEventListener('change',event=>{
    const t=event.target;
    if(t.closest('#family-outlays'))t.closest('.hh-extra').querySelector('[role="status"]')?.setAttribute('hidden','');

    if(t.dataset.period){
      const change={periodFor:page.story}, g=t.closest('[data-period-range]');
      if(g){
        const [a,b]=[...g.querySelectorAll('select')], keys=[a.dataset.period,b.dataset.period], list=[...a.options].map(o=>o.value);
        let i=list.indexOf(a.value), j=list.indexOf(b.value);
        if(i>=j){if(t===a){j=Math.min(i+1,list.length-1);i=Math.min(i,j-1);}else{i=Math.max(j-1,0);j=Math.max(j,i+1);}}
        change[keys[0]]=list[i];change[keys[1]]=list[j];
      }else change[t.dataset.period]=t.value;
      go(change,false,true,'filter');
      out.querySelector('[data-period="'+t.dataset.period+'"]')?.focus({preventScroll:true});
      return;
    }
    if(t.dataset.household){

      const field=t.dataset.household, change={[field]:t.type==='checkbox'?(t.dataset.invert?!t.checked:t.checked):t.value};
      if(t.closest('.hh-budget-history'))change.showBudgetHistory=true;
      if(field==='careFrom'&&+t.value>+(page.careYear||2022))change.careYear=t.value;
      if(field==='careYear'&&+t.value<+(page.careFrom||2019))change.careFrom=t.value;
      if(field==='housingWindow'){change.housingFrom=null;change.housingTo=null;}
      if(field==='housingFrom'&&+page.housingTo>0&&+t.value>+page.housingTo)change.housingTo=t.value;
      if(field==='housingTo'&&+page.housingFrom>+t.value)change.housingFrom=t.value;
      if(field==='costFifth'&&t.closest('.hh-income-context'))change.showIncomeContext=true;
      const id=t.getAttribute('data-household');
      go(change,false,false,'filter');
      out.querySelector('[data-household="'+id+'"]')?.focus({preventScroll:true});
      return;
    }
    if(t.dataset.foldFilter){
      const id=t.dataset.foldId, key=t.dataset.foldFilter;
      go({foldSel:{...(page.foldSel||{}),[id]:{...(page.foldSel?.[id]||{}),[key]:t.value}},fold:id},false,false,'filter');
      out.querySelector('[data-fold-id="'+id+'"][data-fold-filter="'+key+'"]')?.focus({preventScroll:true});
      return;
    }
    if(t.dataset.distributionFilter){
      const change={[t.dataset.distributionFilter]:t.value};
      const answer=stories[page.story][2]({place:place(),selection:{...page,...change}});

      go({...change,ageBridge:'',...(window.ATLAS_MAP_DEFAULTS?.decided(page.story)?{}:{layer:answer.desk})},false,true,'filter');
      out.querySelector('[data-distribution-filter="'+t.dataset.distributionFilter+'"]')?.focus({preventScroll:true});
    }
    if(t.id==='comparison-period')go({comparison:t.value},false,true,'filter');
    if(t.id==='ownership-age-filter')go({ownershipAge:t.value},false,true,'filter');
    if(t.id==='pay-group')go({payGroup:t.value},false,true,'filter');
    if(t.id==='rent-band')go({band:t.value},false,true,'filter');
    if(t.id==='dataset')startDesk(t.value);
    if(t.hasAttribute('data-dimension')){const cube=[...(page.cube||['*','*','*'])];cube[Number(t.dataset.dimension)]=t.value;go({cube},false);}
    if(t.id==='survey-row')go({row:t.value},false);
    if(t.dataset.tableColumn){
      const index=Number(t.dataset.tableColumn);
      const additional=Object.fromEntries(Object.entries(page.additional||{}).filter(([i])=>Number(i)<index));
      go({additional:{...additional,[index]:t.value}},false);
    }
    if(t.id==='income-definition'){go({layer:t.value},false,false,'filter');$('#income-definition')?.focus({preventScroll:true});}
    if(t.id==='food-mode'){go({foodMode:t.value,priceMap:t.value==='snap'?'food-snap-gap':'food-meal-week'},false,false,'filter');$('#food-mode')?.focus({preventScroll:true});}
    if(t.id==='survey-measure')go({measure:Number(t.value)},false);
    if(t.id==='period-from'||t.id==='period-to'){
      let start=$('#period-from').value,end=$('#period-to').value;
      if(start>end){if(t.id==='period-from')end=start;else start=end;}
      go({start,end},false);
    }
  });
  function topicHome(){go({view:'topics',search:'',original:'',rootQuestion:'',origin:'',showResults:false});}
  $('#nav-topics').onclick=topicHome;$('#nav-answer').onclick=()=>go({view:'story',layer:storyLayer(page.story)});$('#nav-data').onclick=()=>startDesk(page.desk);
  $('#nav-news').onclick=()=>go({view:'news'});


  function openGroup(key){
    const spec=GV.spec(page.story), now=page.groupView||spec.opening, target=key===now?spec.opening:key;
    if(target===now){focusReading();return;}
    go({groupView:target===spec.opening?undefined:target,layer:GV.layer(page.story,target)||storyLayer(page.story),tab:'answer'},true,false);
    focusReading();
  }
  $('#map-readings').onclick=e=>{
    const g=e.target.closest('[data-group]');
    if(g&&page.view==='story'&&GV?.spec(page.story)&&(!heldMap||heldMap.view==='story'&&heldMap.story===page.story)){openGroup(g.dataset.group);return;}
    const b=e.target.closest('[data-reading-desk]');
    if(!b?.dataset.readingDesk)return;
    let own={};try{own=JSON.parse(b.dataset.selection||'{}');}catch{own={};}
    const base={...(heldMap||page),...own,...(b.dataset.place?{place:b.dataset.place}:{})};
    if(heldMap||b.dataset.place||b.dataset.selection||page.view!=='desk'||page.desk!==b.dataset.readingDesk||b.dataset.cube||(b.hasAttribute('data-rent-band')&&page.band!==b.dataset.rentBand))startDesk(b.dataset.readingDesk,true,b.dataset,base,{from:'map',measure:b.dataset.measure});
    const heading=out.querySelector('h1');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
    if(out.getBoundingClientRect().top<readingViewportTop()||matchMedia('(max-width:730px)').matches)$('#investigation').scrollIntoView({block:'start'});
  };
  $('#map-back').onclick=()=>back();
  $('#home-link').onclick=e=>{e.preventDefault();go({view:'story',story:'housing',layer:storyLayer('housing'),priceMap:undefined,original:'',rootQuestion:'',origin:''});};
  $('#news-prev').onclick=()=>{wireIndex=(wireIndex-1+news.length)%news.length;renderNews();};
  $('#news-next').onclick=()=>{wireIndex=(wireIndex+1)%news.length;renderNews();};
  function openRelease(n){
    if(!n)return;
    go({view:n.choices?'release':'story',story:n.story||page.story,desk:n.table||page.desk,layer:n.choices?n.table:storyLayer(n.story),
      row:'',measure:0,origin:n.id,original:'',rootQuestion:''});
  }
  $('#news-item').onclick=()=>openRelease(news[wireIndex]);
  $('#zoom-in').onclick=()=>globe?.zoomBy(1.45);$('#zoom-out').onclick=()=>globe?.zoomBy(1/1.45);
  $('#reset-map').onclick=()=>{if(mapPlace().id==='US' && page.place==='US')globe?.reset();else selectPlace(us,false,true);};
  function clearPlace(){
    if(mapPlace().id==='US')return;
    const moveFocus=document.activeElement===$('#clear-place');
    globe?.clearSelection();
    selectPlace(us,true);
    if(moveFocus)$('#globe canvas')?.focus({preventScroll:true});
    speak('Selection cleared. The map view stays in place.');
  }
  $('#clear-place').onclick=clearPlace;
  function changeMap(changes){

    if(!heldMap){mapView=null;go(changes,true,false);return;}
    const changedLayer=Object.hasOwn(changes,'layer') && changes.layer!==heldMap.layer;
    heldMap={...heldMap,priceMap:changedLayer?undefined:heldMap.priceMap,...changes};
    renderMap();syncLock();
  }

  $('#hold-map').onchange=e=>{
    if(!e.target.checked){followPanel();return;}
    heldMap=structuredClone(mapSel());
    renderMap();syncLock();
    speak('Map locked. You can explore another question.');
  };
  $('#held-place-note').addEventListener('click',e=>{if(e.target.closest('[data-follow-panel]'))followPanel();});

  $('#unlock-map').onclick=()=>{followPanel();$('#map-layer').focus({preventScroll:true});};
  $('#price-map').onchange=e=>changeMap({priceMap:e.target.value,...(e.target.value==='food-snap-gap'?{foodMode:'snap'}:e.target.value==='food-income-share'?{foodMode:'income'}:{})});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape' || e.defaultPrevented || mapPlace().id==='US')return;
    if(e.target!==document.body && !e.target.closest('.geography'))return;
    if(e.target.closest('input,select,textarea,details[open]'))return;
    e.preventDefault();clearPlace();
  });
  const input=$('#place-input'),results=$('#place-results');
  function fullName(p){const parent=p.kind==='county'&&placeIndex.get(p.id.slice(0,2));return parent&&!p.name.toLowerCase().includes(parent.name.toLowerCase())?p.name+', '+parent.name:p.name;}


  const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\bsaint\b/g,'st').replace(/[^a-z0-9]+/g,' ').trim();
  const kindWords=/\b(?:county|parish|borough|census area|municipality|municipio)\b/g;
  const postalOf=p=>(postalCodes[p.id.slice(0,2)]||'').toLowerCase();
  const names=places.map(p=>{const label=fullName(p), state=p.kind==='county'?placeIndex.get(p.id.slice(0,2)):p.kind==='state'?p:null;
    const words=[...new Set([...fold(label).replace(kindWords,' ').split(' '),...(state?[postalOf(state)]:[])].filter(Boolean))];
    return {p,label,term:label.toLowerCase(),words,core:fold(label.split(',')[0]).replace(kindWords,' ').replace(/\s+/g,' ').trim()};});
  const shownPlaces=12;
  function searchPlace(){
    const raw=input.value.trim().toLowerCase();if(!raw){results.hidden=true;lookupOrder=[];return;}

    const folded=fold(raw), kind=folded.match(/\b(?:county|parish|borough|census area|municipality|municipio)\b/), q=folded.replace(kindWords,' ').replace(/\s+/g,' ').trim(), typed=q.split(' ').filter(Boolean);
    const own=kind?folded.slice(0,kind.index).trim().split(' ').filter(Boolean):[], after=kind?folded.slice(kind.index+kind[0].length).replace(kindWords,' ').trim().split(' ').filter(Boolean):[];
    const id=/^\d+$/.test(raw)?raw:null;
    const starts=(list,t)=>list.some(w=>w.startsWith(t));
    const matches=names.filter(r=>id?r.p.id.startsWith(id):kind?r.p.kind==='county'&&own.length&&own.every(t=>starts(r.core.split(' '),t))&&after.every(t=>starts(r.words,t)):typed.length&&typed.every(t=>starts(r.words,t)));
    const rank=r=>r.p.id===id||r.term===raw||r.p.kind==='state'&&(q===postalOf(r.p)||fold(r.p.name)===q)?0:r.core===q?1:r.core.startsWith(q)?2:3;
    const ordered=matches.sort((a,b)=>rank(a)-rank(b)||a.p.id.length-b.p.id.length||a.term.localeCompare(b.term));
    lookupOrder=ordered.slice(0,shownPlaces);
    const more=ordered.length>shownPlaces?'<p class="place-more">Showing '+shownPlaces+' of '+ordered.length+' places. Add the state to find the others.</p>':'';
    results.innerHTML=lookupOrder.length?lookupOrder.map(r=>`<button data-choice="${esc(r.p.id)}">${esc(r.label)} · ${esc(r.p.id)}</button>`).join('')+more:'<p>No matching state or county.</p>';results.hidden=false;
  }
  input.oninput=searchPlace;input.onfocus=searchPlace;
  input.onkeydown=e=>{if(e.key==='Escape'){if(results.hidden && !input.value)clearPlace();results.hidden=true;}if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('button')?.focus();}if(e.key==='Enter'&&lookupOrder.length===1){selectPlace(lookupOrder[0].p);results.hidden=true;input.blur();}};
  results.onclick=e=>{const el=e.target.closest('[data-choice]');if(el){selectPlace(placeIndex.get(el.dataset.choice));results.hidden=true;}};

  document.addEventListener('click',e=>{const el=e.target.closest?.('[data-pick]');if(el&&placeIndex.has(el.dataset.pick))selectPlace(placeIndex.get(el.dataset.pick));});
  results.onkeydown=e=>{if(e.key==='Escape'){input.focus();results.hidden=true;}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const next=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;next?.focus();}};
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.place-search'))results.hidden=true;});
  if(window.createAtlasGlobe)globe=window.createAtlasGlobe($('#globe'),{onSelect:p=>{if(!placeIndex.has(p.id))placeIndex.set(p.id,p);selectPlace(p,true);}});
  mapMeasures=investigations.mapMeasures(deck,page);
  layers=window.createAtlasMapLayers({measures:mapMeasures,globe,onDesk:(id,layer)=>{

    const shown=id && (heldMap||mapView) ? (heldMap||mapView) : page;

    const selection=layer?.selection?.ownershipAge!==undefined&&shown.ownershipAge===undefined?{...shown,ownershipAge:layer.selection.ownershipAge}:shown;
    const sameTable=selection.view==='desk' && id===selection.desk;
    startDesk(id,true,sameTable?{start:selection.start,end:selection.end}:{},selection,layer?{from:'map',measure:layer.measure}:{});
  },onChange:id=>{
    const m=mapMeasures.find(x=>x.id===id);
    if(!m){changeMap({layer:'',priceMap:''});return;}

    const shown=heldMap||page;
    if(shown.view==='story'&&window.ATLAS_MAP_DEFAULTS?.keeps(shown.story,id)){changeMap({layer:id});return;}
    const parentMode=window.ATLAS_ASEC_PARENT_READER.mapModes[id];
    if(parentMode){changeMap({ageBridge:'',layer:id,desk:m.desk,view:'story',story:'asec-parent-home',parentMode,original:'',rootQuestion:'',origin:''});return;}
    if(m.story==='groceries'){
      changeMap({view:'story',story:'groceries',layer:'food-income-share',priceMap:id.startsWith('food-')?id:'food-meal-week',foodMode:id==='food-snap-gap'?'snap':'income',origin:'',original:'',rootQuestion:''});return;
    }
    if(!m.story){changeMap(deskSelection(m.desk,{},heldMap||page));return;}
    changeMap({ageBridge:'',layer:id,priceMap:id.startsWith('cpi-')?'':undefined,view:'story',story:m.story,desk:m.desk,original:'',rootQuestion:'',origin:''});
  }});
  function linkedStory(){
    const id=location.hash.slice(1);
    if(!id||id==='explore')return 'housing';

    const [story,group]=id.split('/');
    if(group!==undefined)return Object.hasOwn(stories,story)&&GV?.fromSlug(story,group)?story:null;
    return Object.hasOwn(stories,id)?id:null;
  }
  function linkedGroup(){const [story,group]=location.hash.slice(1).split('/');return group!==undefined&&Object.hasOwn(stories,story)?GV?.fromSlug(story,group)||'':'';}
  function revealLinkedQuestion(){

    if(page.view==='story'&&page.fold){revealFold();return;}
    if(matchMedia('(max-width:730px)').matches && location.hash && location.hash!=='#explore'){
      $('#investigation').scrollIntoView({block:'start'});
    }
  }
  const entryExample=new URLSearchParams(location.search).get("example");
  const initialStory=linkedStory();
  if(initialStory)page=unfold({...page,story:initialStory,layer:storyLayer(initialStory),groupView:linkedGroup()||undefined});
  if(initialStory==='rent-groups' && ['mecklenburg','mecklenburg-source'].includes(entryExample) && placeIndex.has('37119')){
    page={...page,place:'37119',band:'under50',tab:entryExample==='mecklenburg-source'?'sources':'answer'};
    focusMap();
  }
  renderNews();render();
  if(initialStory==='rent-groups' && entryExample==='mecklenburg-source'){
    const evidence=$('#reading-sources > details.rent-receipt');
    if(evidence){evidence.parentElement.prepend(evidence);evidence.open=true;}
  }
  stepNow=browserStep()??0;
  try{window.history.replaceState({atlasStep:stepNow},'');}catch(e){}
  window.addEventListener('popstate',browserMoved);
  window.addEventListener('hashchange',()=>{

    if(browserStep()!==null)return;
    const story=linkedStory();
    if(!story)return;
    stampNextStep=true;
    go({...freshFilters(),view:'story',story,layer:storyLayer(story),groupView:linkedGroup()||undefined,original:'',rootQuestion:'',origin:'',ageBridge:''},true,false);
    revealLinkedQuestion();
  });
  window.addEventListener('load',revealLinkedQuestion);

  document.fonts?.ready?.then(()=>{if(page.view==='story'&&defaultView())fitAnswer();});
  let fitTimer;window.addEventListener('resize',()=>{clearTimeout(fitTimer);fitTimer=setTimeout(()=>{if(page.view==='story'&&defaultView())fitAnswer();},150);});
  const startup=$('#atlas-startup');
  if(globe) startup.remove();
  else startup.dataset.mapUnavailable='true';
})();
