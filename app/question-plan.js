(() => {
  'use strict';
  const census='https://www.census.gov/programs-surveys/acs/guidance/comparing-acs-data.html';
  const acs='https://data.census.gov/table/ACSDT5Y2024.B25106';
  const cps='https://www.census.gov/programs-surveys/cps/technical-documentation/complete.html';
  const fed='https://www.federalreserve.gov/econres/scfindex.htm';
  const bls='https://www.bls.gov/cpi/questions-and-answers.htm';
  const bea='https://www.bea.gov/data/gdp/gdp-county-metro-and-other-areas';
  const source=(name,url)=>({name,url});
  const group=(unit,geography,period,calculation)=>({unit,geography,period,calculation});

  const rentPeriod=()=>window.ATLAS_MEASURES.periodPhrase('local-rent-bands.share30',{});
  const rentGroup={unit:'Renter households with a calculable housing-cost share',geography:'Selected place',get period(){return rentPeriod()+' five-year survey';},calculation:'Divide eligible renters spending at least 30% on rent and utilities by all eligible renters in the selected income group.'};
  const wealthGroup=group('Families whose reference person was aged 30–39','United States','1992 and 2025, with 1989 and 2022 as a second comparison','Compare the same age band in separate surveys. Each family is weighted and each survey uses five imputations.');
  const story=(id,filters={})=>({id,filters});
  function householdQuestion(q,{place,state,previous,scopeMismatch,subcounty}) {
    if(!window.ATLAS_HOUSEHOLD_READER)return null;
    const {history,budget,income,care}=window.ATLAS_HOUSEHOLD_READER.ids;
    const isBudget=/family budget|living wage|basic needs|minimum (?:income|budget).*(?:live|family|survive)|(?:rent|housing) and (?:food|groceries)|(?:food|groceries) and (?:rent|housing)|budget for (?:a |my |our )?family/.test(q);
    const isCare=/child[ -]?care|day[ -]?care|preschool.{0,15}(?:cost|price)|(?:cost|price).{0,20}preschool/.test(q);
    const rentShare=/burden|\d\s*(?:%|percent)|income (?:on|toward) rent|share of (?:their )?income|share of renters/.test(q);
    const historyMeasure=/(?:median|typical|monthly|gross|annual) (?:monthly )?rent\b|renter(?:s'?)? (?:household )?income|how much (?:is|was|are|were) (?:the )?rents?\b/.test(q);
    const historyTrend=/chang|over time|kept? up|keep up|outpac|faster|since|grew|grow|rose|risen|increas|by year|from 20\d\d/.test(q);
    const existingWealthOrAge=/wealth|net worth|(?:age|young|millennial|boomer).*home ?ownership|home ?ownership.*(?:age|young|millennial|boomer)/.test(q);
    const isHistory=!rentShare&&!existingWealthOrAge&&(historyMeasure||historyTrend&&/\brents?\b|home ?ownership/.test(q));
    const fifthWords=/\bfifth\b|quintile|(?:top|bottom|middle|richest|poorest|highest|lowest) 20 ?%/.test(q);
    const isIncome=fifthWords&&/\bincome\b|households?.*(?:earn|make)/.test(q)&&/\baverage|\bmean\b|how much/.test(q)&&!/wealth|asset|net worth|food|grocer|rent burden|spending|threshold|cutoff|qualify/.test(q);
    let id=isBudget?budget:isCare?care:isIncome?income:isHistory?history:null;
    if(!id&&[history,budget,income,care].includes(previous)&&/^(?:what about|how about|and (?:in|for)|show me|just)\b/.test(q)&&/\b(?:19|20)\d{2}\b|infant|preschool|fifth|quintile|one adult|two adults/.test(q))id=previous;
    if(!id)return null;


    const careYears=window.ATLAS_CHILDCARE.years, careSpan=careYears[0]+' through '+careYears.at(-1);
    const budgetDates=Object.values(window.ATLAS_BASIC_COSTS.periods);
    const five=y=>(y-4)+'–'+String(y).slice(2);
    const incomeSurveys=Object.keys(window.ATLAS_MEAN_FIFTHS).map(Number).sort((a,b)=>a-b).map(five);
    const housingYears=window.ATLAS_HOUSING_COST_HISTORY.years, pooledNames=housingYears.pooled.map(five).join(' and ');
    const singleYears=window.ATLAS_HOUSING_COST_HISTORY.table(place,'rent','annual').year.replace(' yearly surveys','');
    const definitions={
      [care]:group('Full-time, center-based care for one child','Counties with a published estimate',careYears[0]+'–'+careYears.at(-1),'Use the middle weekly price for the selected age group. Some counties share a price area.'),
      [budget]:group('Example households: one adult, one adult with a child, or two adults with two children','A county, with some parts priced for its rent area, state, region or the nation',(window.ATLAS_BASIC_NEEDS?window.ATLAS_BASIC_NEEDS.period+' for the full budget; ':'')+budgetDates.join(' or ')+' for the rent and food example','Add rent, food, health care, transportation, phone, internet, other necessities, optional child care and taxes.'),
      [income]:group('All households ranked within the selected place','U.S., state or county',incomeSurveys.join(' or ')+' survey','Average the before-tax incomes in the chosen fifth. Each fifth holds one in five local households.'),
      [history]:group('Renters paying cash rent, renter households, or occupied homes','U.S., state or county when published',pooledNames+', or single years '+singleYears,'Compare matching survey periods and check each survey margin. Dollar changes include inflation.')
    };
    const refs={
      [care]:source('Labor Department childcare prices',window.ATLAS_CHILDCARE.methodUrl),
      [budget]:source('HUD fair market rents','https://www.huduser.gov/portal/datasets/fmr.html'),
      [income]:source('Census household income by fifth','https://data.census.gov/table/ACSDT5Y2024.B19081'),
      [history]:source('Census housing surveys',census)
    };
    const result=(status,answer,filters={},extra=[])=>({status,answer,choices:[story(id,filters),...extra.map(i=>story(i))],definition:definitions[id],source:refs[id]});
    if(/\b(?:last|past|next) (?:\d+|two|three|five|ten) years?\b/.test(q))return result('clarify','Which years would you like to compare? This source covers '+definitions[id].period+'.');
    if(id!==budget&&/\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/.test(q))return result('limit','This survey has figures for whole study periods. It cannot isolate the month you asked about.');
    if(subcounty)return result('limit','The Atlas has no matching city, ZIP code or neighborhood estimate here. You can look up the county that contains it.');
    if(scopeMismatch||!place)return result('clarify','Which place should supply the figures? Pick it on the map or search by county and state.');
    const yearsText=q.replace(/\b((?:19|20)\d{2})\s*-\s*(\d{2})\b/g,(_,first,last)=>first+'-'+first.slice(0,2)+last);
    const years=[...new Set(yearsText.match(/\b(?:19|20)\d{2}\b/g)||[])].map(Number).sort((a,b)=>a-b);
    const previousFilters=previous===id?state:{};
    const dollars=n=>'$'+Math.round(n).toLocaleString('en-US');
    const yearNow=new Date().getFullYear();
    if(/\b(?:this year|today|right now)\b/.test(q)&&!years.includes(yearNow))years.push(yearNow);
    if(/\blast year\b/.test(q)&&!years.includes(yearNow-1))years.push(yearNow-1);

    const latest={[history]:window.ATLAS_HOUSING_COST_HISTORY.years.annual.at(-1),[care]:window.ATLAS_CHILDCARE.years.at(-1),[budget]:window.ATLAS_BASIC_COSTS.years.at(-1)};
    if(years.length===1&&/\bsince\b/.test(q)&&years[0]<latest[id])years.push(latest[id]);
    if(id===care){
      if(/home[- ]based|family (?:child|day) ?care|in[- ]home|babysitt|nann(?:y|ies)|part[- ]time|after[- ]school|subsid|out.of.pocket|per (?:hour|day|month)|hourly|daily|monthly|low[- ]income|income (?:fifth|quintile)|special needs|disabilit/.test(q))return result('limit','The available price is for a full week at a child care center before subsidies. It cannot tell us what a particular family paid or the price for that kind of care.');
      if(/toddler|school[- ]age|aged?\s*\d|\d+[- ](?:years?|months?)[- ]old|\b[\w-]+[- ]year[- ]old|\b\d+\s*(?:months?|years?)\s+old/.test(q))return result('limit','The guide has two broad center price groups. Infants are birth through 23 months. Preschoolers are 36 through 54 months. It has no separate price for the exact age you asked about.');
      if(years.some(y=>!window.ATLAS_CHILDCARE.years.includes(y))||years.length>2)return result('limit','The county price series runs from '+careSpan+'. Choose one year, or two years to compare.');
      const ages=/preschool/.test(q)?(/infant|bab(?:y|ies)/.test(q)?['infant','preschool']:['preschool']):/infant|bab(?:y|ies)/.test(q)?['infant']:previousFilters.careAge?[previousFilters.careAge]:['infant','preschool'];
      const dates=years.length?years:[Number(previousFilters.careYear)||2022];
      const filters={careAge:ages[0],careYear:dates.at(-1)};
      if(place.kind!=='county')return result('clarify','Choose a county to see its weekly center prices. The county series has no statewide or U.S. price.',filters);
      const lines=[];let present=0;
      for(const y of dates)for(const age of ages){
        const r=window.ATLAS_CHILDCARE.read(place,y,age);
        if(r.value===null)lines.push('No '+age+' price was published for '+y+'.');
        else {present++;lines.push('In '+y+' the middle '+age+' price was '+dollars(r.value)+' a week. '+r.plain);}
      }
      return result(present===lines.length?'measured':present?'context':'limit',place.name+' · '+lines.join(' '),filters);
    }
    if(id===budget){
      const basic=window.ATLAS_BASIC_COSTS;
      if(years.some(y=>!basic.years.includes(y))||/\bjanuary|\bfebruary|\bmarch|\bapril|\bmay\b|\bjune|\bjuly|\baugust|\boctober|\bnovember|\bdecember/.test(q))return result('limit','The rent and food examples use '+budgetDates.join(' and ')+'. There is no matching budget for the month or year you asked about.');
      const profiles=basic.profiles;
      const fourPersonExample=/\b(?:two|2) adults and (?:two|2) (?:kids|children)|family of (?:four|4)\b/.test(q);
      const specifiedAges=/\bage[ds]?\b|year[- ]old|years old|month[- ]old/.test(q);
      const listedPair=/6\s*(?:-|to)\s*8.*9\s*(?:-|to)\s*11/.test(q);
      const differentSize=/\b(?:one|1|three|3|four|4|five|5) (?:adults?|kids?|children)\b/.test(q);
      const named=fourPersonExample&&!differentSize&&(!specifiedAges||listedPair)?'family':/(?:one|1) adult (?:and|with) (?:a |one )?child (?:who just turned four|age(?:d)? (?:4|four)\b(?!\s*(?:-|to)\s*5))/.test(q)?'preschool':/(?:one|1) adult (?:with|and) (?:one |a )?child (?:age[ds]? )?(?:6[- ](?:8|to 8)|six to eight)/.test(q)?'parent':/(?:one|single|1) adult(?: alone)?\b|just (?:me|myself)/.test(q)&&!/children|child|kids?|bab(?:y|ies)|family of|\bage[ds]?\b|years old/.test(q)?'adult':null;
      const familyDetails=/\b(?:family of|adults?|parent|couple|children|child|kids?|bab(?:y|ies)|teens?|retirees?|seniors?|bedrooms?)\b/.test(q);
      if(!named&&familyDetails)return result('clarify','Which household example is closest? There are amounts for one adult, one adult with a child who just turned four or is 6–8, and two adults with children aged 6–8 and 9–11. Bedroom count and food needs change the price.');
      const genericFamily=!named&&!previousFilters.budgetProfile&&/\bfamily\b/.test(q);
      const profile=named||previousFilters.budgetProfile||(genericFamily?'parent':'adult'), dates=years.length?years:[Number(previousFilters.budgetYear)||2026];
      const filters={budgetProfile:profile,budgetYear:dates.at(-1)};
      if(place.kind!=='county')return result('clarify','Choose a county to price the rent and grocery bills. The rent comes from its HUD area. These two bills cover only part of a household budget.',filters);
      const label=profiles.find(p=>p.id===profile).description;


      if(!years.length&&window.ATLAS_BASIC_NEEDS){
        const full=window.ATLAS_STORIES.stories[budget][2]({place,selection:{budgetProfile:profile}});

        const b=window.ATLAS_BASIC_NEEDS.forPlace(place.id,profile,{foodPlan:'low-cost'});
        const four=genericFamily?window.ATLAS_BASIC_NEEDS.forPlace(place.id,'family',{foodPlan:'low-cost'}):null;
        const otherFamily=four?.available?' For two adults and two school-age children, with child care, it comes to about '+dollars(four.monthly)+' a month.':'';
        return result(b?.available?'measured':'limit',full.answer+(b?.available?' Each part of the budget names the area its price covers.'+otherFamily:''),{budgetProfile:profile});
      }
      const values=dates.map(y=>basic.forPlace(place,profile,y));
      const scope=' '+label+' Health care, travel, taxes and other bills are extra.';
      if(values.some(v=>!v.available))return result('limit',values.find(v=>!v.available).reason+scope,filters);

      const wheres=dates.map(y=>window.ATLAS_HOUSEHOLD_READER.budgetWhere(place,{budgetProfile:profile,budgetYear:y}));
      const shared=wheres.every(w=>w===wheres[0]);
      const lines=values.map((v,i)=>'In '+v.period+', rent and groceries came to '+dollars(v.monthly)+' per month for this example.'+(shared&&i<values.length-1?'':' '+wheres[i]));
      if(dates.length===2){const change=basic.compare(place,profile);if(!change.available)return result('context',lines.join(' ')+' '+change.reason+scope,filters);}
      let other='';
      if(genericFamily&&dates.length===1){
        const family=basic.forPlace(place,'family',dates[0]);
        if(family.available)other=' For two adults and two school-age children the two bills come to '+dollars(family.monthly)+' per month.';
      }
      return result(/living wage|minimum|survive/.test(q)?'context':'measured',lines.join(' ')+scope+other,filters);
    }
    if(id===income){
      const early=/\b2018\s*(?:-|to|through)\s*2022\b/.test(yearsText);
      const late=/\b2020\s*(?:-|to|through)\s*2024\b/.test(yearsText);
      if(early&&late)return result('limit','The '+incomeSurveys.join(' and ')+' surveys share years of households. Their dollar figures also use different price years. You can inspect each period separately.',{incomeYear:2024});
      if(years.length&&(!early&&!late||years.length!==2))return result('limit','This local income average pools five years, '+incomeSurveys.join(' or ')+'. It cannot give a single-year figure or a trend.');
      const incomeYear=early?2022:late?2024:Number(previousFilters.incomeYear)||2024;
      const period=five(incomeYear);
      definitions[id]={...definitions[id],period:period+' survey, in '+incomeYear+' dollars'};
      refs[id]=source('Census household income by fifth','https://data.census.gov/table/ACSDT5Y'+incomeYear+'.B19081');
      if(/\b(?:renters?|workers?|parents?|women|men|children|age[ds]?|race|after[- ]tax|median|income share)\b|(?:top|bottom) (?:1|5|10) ?%/.test(q))return result('limit','The local table ranks all households by before-tax income. It gives the mean for each fifth. A different group, slice or statistic needs a different table.');
      const ranks=[/\b(?:lowest|bottom|first|poorest)\b/,/\b(?:second|2nd)\b/,/\b(?:middle|third|3rd)\b/,/\b(?:fourth|4th)\b/,/\b(?:highest|top|richest)\b/].flatMap((pattern,i)=>pattern.test(q)?[i+1]:[]);
      if(!ranks.length&&previousFilters.costFifth)ranks.push(Number(previousFilters.costFifth));
      if(!ranks.length)ranks.push(1,5);
      const lines=ranks.map(costFifth=>window.ATLAS_STORIES.stories[id][2]({place,selection:{costFifth,incomeYear}}).answer);
      return result(lines.some(line=>line.includes('cannot'))?'context':'measured',lines.join(' ')+' These are local income groups in the '+period+' survey, in '+incomeYear+' dollars.',{costFifth:ranks[0],incomeYear});
    }
    if(fifthWords||/under \$|earning under|low[- ]income|\bage[ds]?\b|young|senior|median.*(?:fee|asking rent)|asking rent|real (?:rent|income)|after inflation|inflation.adjusted|average rent|wages?|salar(?:y|ies)|after.tax|\b(?:black|hispanic|asian|white|immigrants?)\b/.test(q))return result('limit','The housing history shows the middle rent, middle renter household income or homeownership for the whole place. Dollar changes include inflation. It cannot give the price or group you specified.');
    const rentIncome=/\brents?\b/.test(q)&&/renter.*income|income.*rent|rent.*income/.test(q);
    const measure=/home\s?ownership/.test(q)?'ownership':!rentIncome&&/renter.*income/.test(q)?'income':previous===history&&!/\brents?\b/.test(q)?(previousFilters.housingMeasure==='ownership'?'ownership':'rent'):'rent';


    if(measure==='income')return result('limit','This question shows the typical rent, not renter income. The middle income of all renter households is in the data table. It does not show what happened to renters at any one income.',{housingMeasure:'rent'});
    const pooledYears=[];
    if(/2015\s*-\s*2019/.test(yearsText))pooledYears.push(2019);
    if(/2020\s*-\s*2024/.test(yearsText))pooledYears.push(2024);
    const annual=/single[- ]year|annual|yearly|each year/.test(q)||(!pooledYears.length&&years.length>0);
    const periods=annual?years:pooledYears;
    const outsidePools=yearsText.replace(/2015\s*-\s*2019|2020\s*-\s*2024/g,'');
    if(!annual&&/\b(?:19|20)\d{2}\b/.test(outsidePools)||annual&&years.some(y=>y<2019||y>2025||y===2020)||periods.length>2)
      return result('limit','Single-year estimates are available for '+singleYears+' where Census published them. There is no standard 2020 one-year figure. The longer surveys cover '+pooledNames+'.');
    const windowType=annual?'annual':pooledYears.length?'pooled':previousFilters.housingWindow||'pooled';
    const from=periods[0]??(previousFilters.housingFrom||2019), to=periods.at(-1)??(previousFilters.housingTo||(windowType==='annual'?2025:2024));
    const filters={housingMeasure:measure,housingWindow:windowType,housingFrom:from,housingTo:to};


    if(rentIncome&&from!==to){
      const rows=window.ATLAS_HOUSING_COST_HISTORY.observations(place.id,'rent',windowType), pair=[rows.find(r=>r.year===from),rows.find(r=>r.year===to)];
      if(pair.some(r=>!r?.usable||r.value<=0))return result('limit','A comparison needs reliable typical rent figures for both dates in '+place.name+'. One or both are missing or too uncertain.',filters);
      const change=(100*(pair[1].value/pair[0].value-1)).toFixed(1)+'%';
      return result('measured','In '+place.name+', the typical monthly rent changed by '+change+' from '+pair[0].period+' to '+pair[1].period+'. This figure includes inflation. '+
        'This page does not set renter income beside rent. An income for all renters together does not show what happened to renters at any one income. It is in the data table.',filters,[ 'housing' ]);
    }
    const finding=window.ATLAS_STORIES.stories[id][2]({place,selection:filters}).answer;
    return result(/no reliable|no .*figure|too uncertain/.test(finding)?'limit':'measured',finding,filters);
  }
  function plan(query,{place,state={},matches=[],hasNamedPlace=false}){
    const q=query.toLowerCase().replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/\bthirty (?:percent|per cent)\b/g,'30 percent');
    const subcounty=/\b(city|cities|town|township|metro|tract|block|district|school zone|zip|neighbou?rhood)\b/.test(q);
    const stateRequested=/\b(my|this|the) state\b|statewide/.test(q);
    const usRequested=/\b(nationwide|nationally|national|united states)\b/.test(q);
    const namedLocation=query.match(/\bin\s+(?:the\s+)?([A-Z][a-z]+(?: [A-Z][a-z]+){0,3})\b/);
    const monthName=/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/;
    const unresolvedLocation=!!namedLocation&&!monthName.test(namedLocation[1])&&!hasNamedPlace&&!usRequested&&!place?.name?.toLowerCase().includes(namedLocation[1].toLowerCase());
    const local=/\b(county|counties|parish|borough|community|around here|here|locally|my area)\b/.test(q)||hasNamedPlace||subcounty||stateRequested;
    const foodBudget=/food|grocer/.test(q)&&/share|spend|budget/.test(q)&&/income|rich|poor/.test(q);
    const parent=/\b(parent|parents|parental)\b/.test(q), cohome=/liv(e|es|ing)|resid|co-?residen|mov.*home/.test(q);
    const follows=!!state.rootQuestion, previous=follows?state.story:null;
    const route=(status,answer,choices,definition,ref)=>{


      const F=window.ATLAS_FOLD, allowed=[];
      for(const s of choices.filter(s=>Object.hasOwn(window.ATLAS_STORIES.stories,s.id))){
        const t=F?F.target(s.id):{story:s.id};
        if(!t.story||allowed.some(x=>x.id===t.story&&(x.fold||'')===(t.fold||'')))continue;
        allowed.push(t.fold?{id:t.story,filters:{},fold:t.fold,foldFilters:s.filters||{}}:s);
      }
      return {status,answer,choices:allowed,definition,source:ref};
    };
    const limitation=(answer,ids,definition,ref)=>route('limit',answer,ids.map(id=>story(id)),definition,ref);
    const amounts=n=>Math.round(n).toLocaleString('en-US');

    if(/\b(merge|join|link|match|same (family|household|person))/.test(q)&&/cps|asec/.test(q)&&/scf|finances/.test(q))
      return limitation('The income survey and wealth survey interview different families. Their public files have no shared family ID. We can compare groups, or inspect a separately published model that matched similar households.', ['compare-fifths','joint-saving'],group('Independent household and family samples','United States','Source-specific years','Compare published groups only. A modeled match cannot identify an actual family.'),source('Federal Reserve wealth survey',fed));
    if((/overlap/.test(q)||/2019[- /]+(?:20)?23/.test(q)&&/2020[- /]+(?:20)?24/.test(q))&&/acs|survey|rent/.test(q))
      return limitation('2019–23 and 2020–24 share four years of interviews. Their difference cannot tell you that the share of renters stretched by housing costs jumped in the last year. Compare 2015–19 with 2020–24 to see whether the longer-term change was larger than the survey uncertainty.', ['rent-groups','housing'],{...rentGroup,period:'2015–19 and 2020–24'},source('Census guidance on comparing survey periods',census));
    if(/tiny|small sample|sample size|too few|very few/.test(q)&&/county|subgroup|estimate|precis/.test(q))
      return limitation('A small group can produce an estimate with a very wide range. The county map leaves those groups uncolored. Open the counts and margin, or try the whole county or state.', ['rent-groups','ownership-age'],rentGroup,source('Census survey margins',census));
    if((local||unresolvedLocation)&&parent&&cohome&&/asec|\bcps\b|25\s*[-–]\s*34/.test(q))
      return limitation('The ASEC records here support a U.S. estimate for ages 25–34. For a county, the Census has a different count: people aged 18–34 living in a household headed by a parent. Some people who live with a parent are outside that count.', ['living-with-parents','asec-parent-home'],group('Individuals. The two surveys use different ages and relationship rules.','U.S. for ASEC, county for ACS','See the period on each investigation.','Keep the two populations separate.'),source('Census household relationships table','https://data.census.gov/table/ACSDT5Y2024.B09021'));
    if(/national|neighbou?rhood|zip code/.test(q)&&/neighbou?rhood|zip code/.test(q))
      return limitation('A U.S. average cannot tell you the figure on your block. Choose a county to see local rent or earnings. Where the source is national, the Atlas keeps that label even when a county is pinned.', ['housing','local-earnings'],group('Depends on the local survey','County or wider','Two five-year surveys','Read a local observation with its own margin.'),source('American Community Survey',census));
    if(/\bgdp\b|economic output/.test(q))
      return limitation('County GDP adds up what was produced there. It can rise while a typical resident’s pay stays flat. Choose a county to check what happened to the middle earner’s pay after inflation. Establishing who gained from the rise in output would take different evidence.', ['local-earnings','distribution'],group('Production at workplaces versus earnings of residents','County','Local earnings compare 2015–19 and 2020–24','Compare separate measures. The Atlas does not yet reproduce the reported county GDP growth.'),source('BEA county GDP',bea));
    if(/interest rate|rate cut|fed.*rate/.test(q)&&/how many|exact|benefit|beneficiar/.test(q))
      return limitation('A rate announcement gives no count of households that saved money. A homeowner with a fixed mortgage might see no change at all. To count beneficiaries we would need their loan terms and what would have happened without the cut.', ['home-entry','fed'],group('Households with different debts and savings','United States','Decision date versus the later period of borrowing','A rate change alone cannot identify a causal household count.'),source('Federal Reserve monetary policy','https://www.federalreserve.gov/monetarypolicy.htm'));
    if((parent||/inheritance/.test(q))&&/separate|effect|caus|attribut|how much.*(help|transfer|inherit)/.test(q))
      return limitation('The records show how family wealth and adult outcomes were related. They cannot tell us how much was caused by a gift, an inheritance or other help. A separate survey asked buyers directly how they funded their down payment.', ['parent-wealth-odds','down-payment-help'],group('Linked parents and adult children, or a separate survey of buyers','United States','Historic PSID cohorts and 2015 buyers','Describe associations and reported help. Neither measures what the same person would have done without help.'),source('Published parent–child wealth study',window.ATLAS_PARENT_WEALTH.sourceUrl));
    if(/definition|comparab|harmoni[sz]/.test(q)&&/income/.test(q)&&/1970/.test(q)&&/2000/.test(q))
      return route('context','One documented change is whose income counted. Before 1980 the survey included household members aged 14 and older. Starting in 1980 the cutoff was 15. Both surveys ask about the previous year’s income of people living together at interview. Comparing purchasing power also requires putting the dollars in the same price year.',[story('income'),story('compare-fifths')],group('Members present at the household interview','United States','Survey years 1970 and 2000 cover income earned in 1969 and 1999','This describes one verified change to total household money income. Other variable definitions and redesigns require separate checks.'),source('IPUMS CPS documentation for household income','https://cps.ipums.org/cps-action/variables/HHINCOME#comparability_section'));
    if(/wage|salary/.test(q)&&/household income/.test(q))
      return route('context','A worker’s wages cover one person’s pay from work. Household income adds income from everyone living together, including sources such as pensions. Their averages can answer separate questions if you label whose money you counted.',[story('income'),story('local-earnings')],group('Person for wages, household for total income','Source-specific','Annual income usually refers to the preceding calendar year in ASEC','Select the correct record and weight for each unit.'),source('Census CPS definitions',cps));
    const countyAsk=/\b(?:county|parish|borough)\b/.test(q);
    const differentCounty=countyAsk&&!hasNamedPlace&&!/\b(?:my|this|your|our|the|selected|a|another) (?:county|parish|borough)\b/.test(q)&&!q.includes(place?.name?.split(',')[0]?.toLowerCase());
    const trailingPlace=q.match(/\b(?:in|near) ([a-z][a-z .'-]*?)(?=\s+in\s+\d{4}\b|[?.!]*$)/)?.[1]?.trim();
    const nonPlace=/^(?:my|our|this|that|the|a|an|each|either|both|every|those|their|one|income|rent|dollars|real|inflation|september|household|housing|recent)\b/;
    const unmatchedPlace=trailingPlace&&!nonPlace.test(trailingPlace)&&!hasNamedPlace&&!usRequested&&!/\b(?:county|state)\b/.test(trailingPlace)&&!place?.name?.toLowerCase().includes(trailingPlace);
    const scopeMismatch=unresolvedLocation||unmatchedPlace||differentCounty||(countyAsk&&place?.kind!=='county')||(stateRequested&&place?.kind!=='state')||(usRequested&&place?.id!=='US');
    const household=householdQuestion(q,{place,state,previous,subcounty,scopeMismatch});
    if(household)return household;
    if(/(brand|my own|personal|my family|my basket)/.test(q)&&/price|food|cpi|grocer/.test(q))
      return limitation('The national index tracks prices for an average mix of purchases. If your household buys different brands, changes stores or buys different quantities, your bill can move by a different amount. Your own receipts would be needed to calculate that change.', ['groceries','burden'],group('Purchases by U.S. urban consumers','United States','Monthly CPI','The index compares a market basket. It does not track a particular shopper.'),source('BLS consumer price index',bls));
    if(local&&!foodBudget&&/food|grocer/.test(q)&&/income|pay|wage/.test(q)){
      return route('context','The latest local food budget in the Atlas is for '+window.ATLAS_MEAL_AFFORDABILITY.year+'. See what a week of meals would take out of a typical household’s income in your area. To see if pay kept up over time, the national price report compares prices and hourly pay for the same months.',[story('groceries'),story('oct-prices'),story('local-earnings')],group('Estimated meals for one person and median household income','Selected county, state or U.S.','2023','Compare the cost of one week of meals for one person with median household income divided by 52. The estimate cannot reconstruct an individual bill.'),source('Urban Institute meal costs','https://datacatalog.urban.org/dataset/snap-meal-gap-2023'));
    }
    if(/what.*(fail|unknown|missing|still.*know)|what can.t|what can we not/.test(q)&&/learn|know|conclu|tell|missing|unknown/.test(q)){
      if(!previous)return route('clarify','Which finding are you looking at? What is missing depends on whether we measured prices, pay or family wealth.',[story('groceries'),story('cohort-distribution')]);
      const read=window.ATLAS_STORIES.stories[previous]?.[2]({selection:state,place,geo:window.ATLAS_SERIES.places[place.id]});
      const gaps={
        'cohort-distribution':'These surveys cannot tell us whether any particular family gained wealth, how much came from inheritance, or whether every age group did better. Each survey sampled different families.',
        'tenure-cash':'A gap between owners and renters cannot tell us how much buying caused a family to gain. The surveys cannot say how these same people would have fared if they had rented.',
        'rent-groups':'The rent share tells us how many eligible households faced high housing costs. It cannot tell us who missed rent, moved away, or had to cut back on food.',
        housing:'The survey tells us about current renters. It cannot count people who already moved away because they could not afford to stay.',
        groceries:'The national grocery basket cannot tell us what an individual household paid, which brands it switched to or what it stopped buying.',
        'asec-parent-home':'The survey records who lived together at interview. It cannot tell us who moved back because of rent or a lost job.'
      };
      return route('context',gaps[previous]||read?.method||read?.primary?.method||'An area average cannot tell you what happened to every resident. Open the selected investigation to check who the survey includes and which changes it can measure.',[story(previous)]);
    }
    if(/(source|underlying|exact|precis).*(rows|filters|calculations)|method receipt|audit trail|where.*number.*come/.test(q)){
      return route('context',previous?(['cohort-distribution','tenure-cash','housing','rent-groups','asec-parent-home'].includes(previous)?'Reopen your finding and choose “Where does this number come from?” to inspect its population, dates and calculation. You can download the selected evidence.':'Reopen the investigation and expand its sources or underlying figures. The available table gives the published or derived values for this finding. Some older investigations provide a source link and method only.'):'Choose the estimate you want to check. The rent and family-wealth investigations expose the population, selected cells or fields, calculation, source and survey uncertainty.',previous?[story(previous)]:[story('rent-groups',{band:'under50'}),story('cohort-distribution')]);
    }
    if(/another county|next county|different county|switch.*count/.test(q)){
      if(!previous)return route('clarify','Which number should we carry to the next county? Choose a measure, then select another county on the map.',[story('rent-groups'),story('local-earnings')]);
      return route('context','Choose the next county on the map. The Atlas will keep your question and income group and look up that county’s own observations. A national figure keeps its U.S. scope.',[story(previous)],undefined);
    }
    if((parent&&cohome&&/25\s*[-–]\s*34|asec|\bcps\b/.test(q))||(/employment|working|jobless/.test(q)&&previous==='asec-parent-home')){
      const available=window.ATLAS_ASEC_PARENT_READER;
      if(!available)return limitation('An ASEC answer for this age group requires person records and verified relationship fields. The county survey offers a related count for ages 18–34.', ['living-with-parents'],undefined,source('Census CPS',cps));
      const proposal=available.planQuery(q,state);
      return route(proposal.status==='limitation'?'limit':proposal.status,proposal.text,[story('asec-parent-home',proposal.filters),story('living-with-parents')],undefined,source('Census CPS',cps));
    }
    const countyRequested=/\b(county|parish|borough)\b/.test(q);
    const agePattern=/\b(age[ds]?|years? old|year-olds?|under[- ](?:age )?\d{1,2}\b(?![,.%]|\s*(?:percent|thousand))|older|younger|seniors?|elderly|teenagers?|millennials?|boomers?|twenties|thirties|forties|fifties|sixties|gen(?:eration)? [xyz]|\d{2}s)\b|\b\d{2}\s*(?:-|to|through)\s*\d{2}\b/;
    const householdSubset=/children|\bkids\b|disab|veteran|immigra|\bblack\b|hispanic|asian|latino|nonwhite|\bwhite\b|single.parent|\b(women|men|students?|unemployed|employed|workers?|retirees?|individuals?|people|adults?)\b/.test(q);
    const tenureSplit=/\b(home[ -]?owners?|owners?|nonowners?)\b/.test(q)&&/rent|nonowner|wealth|net worth/.test(q);
    const spendShare=/(\d+(?:\.\d+)?)\s*(?:%|percent\b)/g;
    const shares=[...q.matchAll(spendShare)].map(m=>Number(m[1]));
    const burden=/\bburden(?:s|ed)?\b/.test(q);
    const moneyOrCutoff=/\$\s*\d|\b\d+(?:k|,\d{3})\b|(?:under|below|less than|above|over)\s+\d{3,}\b|\b(thousand|(?:low|lower|middle|upper|high|higher)[- ]income|poor|rich|quintile|cutoff|poverty)\b/.test(q);
    const rentAmount=/\b(?:monthly|median|average|typical|asking|market) (?:gross |monthly )?(?:rent|fee)\b|\brent (?:per|a) month\b|\b(?:fees?|deposits?)\b|how much (?:is|was|does|did) .{0,25}rent/.test(q);
    const rentTopic=/\brent(?:er|ers|al|s)?\b|housing cost|cost burden/.test(q);
    const wealthSplit=tenureSplit&&/wealth|net worth|cash|equity/.test(q)&&!burden&&!rentAmount;
    if(rentTopic&&(!foodBudget||shares.length||burden)&&!wealthSplit&&(burden||shares.length||rentAmount||moneyOrCutoff||/affordab/.test(q))){
      const stop=(answer)=>limitation(answer,['rent-groups','housing'],rentGroup,source('Census rent and income table',acs));
      if(subcounty)return stop('This investigation has county, state and U.S. estimates. A city, tract or ZIP code can have a different share. Choose a county or state to see its figure.');
      const pinnedCounty=place?.kind==='county'?place.name.split(',')[0].toLowerCase():null;
      const namedCountyUnresolved=countyRequested&&!hasNamedPlace&&!/\b(?:my|the|this|our|selected|pinned|another|a) (?:county|parish|borough)\b/.test(q)&&!(pinnedCounty&&q.includes(pinnedCounty));
      const placeMismatch=(countyRequested&&place?.kind!=='county')||(stateRequested&&place?.kind!=='state')||(usRequested&&place?.id!=='US');
      if(unresolvedLocation||placeMismatch||namedCountyUnresolved||(/my area|locally|around here/.test(q)&&place?.id==='US'))
        return route('clarify','Which place should supply the figures? Choose the county, state or United States on the map, then ask about its renters.',[story('rent-groups')],rentGroup,source('Census rent and income table',acs));
      if(tenureSplit||agePattern.test(q)||householdSubset)
        return stop('The rent-by-income table counts renter households. It cannot separate the specific ages, kinds of residents or owners you asked about. A share for all eligible renters would answer a different question.');
      if(rentAmount)
        return stop('The rent-burden table counts how many renters spend a share of their income on rent and utilities. It cannot give the median monthly rent, a fee or a dollar limit on what renters paid.');
      const percentages=q.match(/(\d+(?:\.\d+)?)\s*%\s*(?:overall|of all renters).*?(\d+(?:\.\d+)?)\s*%\s*(?:for|among)\s+(?:low|lower)[ -]income renters/);
      const api=window.ATLAS_RENT_RECEIPTS;
      const overall=api?.get(place,'all');
      const lower=api?.get(place,'under50');

      const reproduced=!!(percentages&&overall?.displayable&&lower?.displayable&&
        Math.round(overall.estimate.pct)===Number(percentages[1])&&Math.round(lower.estimate.pct)===Number(percentages[2]));
      if(percentages&&!reproduced)return stop('Those two quoted percentages do not both match the displayed shares for all renters and renters earning under $50,000 here. Check the place, dates and definition of low income.');
      if(!reproduced&&shares.length){
        const excludesBoundary=/(?:under|below|less than|more than|over|exactly|at most|no more than|up to)\s*(?:about\s*)?30\s*(?:%|percent)|30\s*(?:%|percent)\s*(?:or less|or below|or fewer)/.test(q);
        if(shares.some(v=>v!==30)||excludesBoundary)return stop('This table counts renters spending 30% or more of their income on rent and utilities. It groups everyone from 30% upward together. A different cutoff or direction needs a different calculation.');
        const spendingOnHousing=/\b(?:on|toward[s]?|for)\s+(?:their |gross |monthly )?(?:rent|housing|utilities)|\b(?:rent|housing costs?|utilities)\b.{0,40}\b(?:income|earnings|paycheck)\b/.test(q);
        if(!burden&&(!spendingOnHousing||/grocer|food|transport|child care|tuition/.test(q)))
          return route('clarify','Do you mean the share of household income spent on rent and utilities? Renters can also spend that much on other things, and rent itself can rise by 30%. Those are different measures.',[story('rent-groups')],rentGroup,source('Census rent and income table',acs));
        if(!burden&&!/at least\s*30|(?:>=|≥)\s*30|30\s*(?:%|percent)\s*(?:\+|or (?:more|higher|above)|and (?:up|above|over))/.test(q))
          return route('clarify','Do you mean households spending at least 30% of their income on rent and utilities? The survey groups everyone at or above 30% together.',[story('rent-groups')],rentGroup,source('Census rent and income table',acs));
      }
      if(!reproduced&&!burden&&!shares.length)
        return route('clarify','What would you like to know about those renters? The rent-burden investigation can count how many spent at least 30% of household income on rent and utilities.',[story('rent-groups')],rentGroup,source('Census rent and income table',acs));

      const incomeCutoff=q.match(/\b(?:earn(?:ing|s)?|mak(?:ing|es?)|incomes?(?: (?:is|of))?|(?:renter )?households?|renters?)\s+(?:of\s+)?(?:under|below|less than)\s*\$?\s*(50\s*k|50,?000|fifty[- ]thousand|20\s*k|20,?000|twenty[- ]thousand)\b/);
      const band=reproduced?'under50':incomeCutoff?(/^(?:20|twenty)/.test(incomeCutoff[1])?'0':'under50'):'';
      if(incomeCutoff&&(q.match(/(?:under|below|less than)\s*\$?\s*(?:\d+[\d,]*k?|[a-z]+[- ]thousand)\b/g)||[]).length>1)
        return stop('Choose one household income band at a time. Each income group has its own count of eligible renters.');
      const incomeQualified=/\b(?:earn(?:ing|s)?|mak(?:es?|ing)|incomes?)\s+(?:of\s+)?(?:under|over|below|above|less than|more than|at least|between)\b/.test(q);
      if(!band&&(moneyOrCutoff||incomeQualified)){
        if(/low(?:er)?[- ]income|\bthousand\b/.test(q))
          return route('clarify','What household income range do you mean? Choose a published income band or the combined group earning under $50,000 a year.',[story('rent-groups')],rentGroup,source('Census rent and income table',acs));
        return stop('That income cutoff needs its own denominator. Choose a published income band or the combined group earning under $50,000 a year. The Atlas cannot assign an arbitrary rent amount or income cutoff to that group.');
      }
      if(/\b(?:19|20)\d{2}\b/.test(q)&&!/(2020[- /]+(?:20)?24|2020 through 2024|2020 to 2024|2024 acs)/.test(q))
        return stop('This rent investigation has '+window.ATLAS_MEASURES.periodPhrase('rent-history.change',{})+' five-year estimates. A different year or period needs a matching source.');
      const receipt=band==='under50'?lower:band?api?.get(place,band):overall;
      const e=receipt?.estimate;
      let answer='Choose a county and an income group to see how many renter households spent at least 30% of their income on rent and utilities.';
      if(receipt?.displayable){
        const qualifier=band==='under50'?' earning under $50,000':band==='0'?' earning under $20,000':'';
        answer='In '+place.name+', about '+amounts(e.num)+' of '+amounts(e.den)+' eligible renter households'+qualifier+' spent at least 30% of income on rent and utilities in '+rentPeriod()+' ('+api.share(e).toFixed(1)+'%).';
        if(band&&overall?.displayable)answer+=' Across all eligible renters it was '+api.share(overall.estimate).toFixed(1)+'%. The first share counts a smaller, lower-income group.';
      }else if(receipt)answer='The survey gives too little precision for that group in '+place.name+'. The source receipt shows what was counted and the margin of error.';
      const table=band?'B25106':'B25070';
      return route(receipt?.displayable?'measured':'context',answer,[story('rent-groups',{band}),story('housing')],rentGroup,source('Census '+table,'https://data.census.gov/table/ACSDT5Y2024.'+table));
    }
    if(tenureSplit&&/separate|wealth|net worth|gap|versus|vs\.?|compare/.test(q)){
      const ids=['tenure-cash','ownership-age'];
      const ref=source('Federal Reserve family survey',fed);
      const years=[...q.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>Number(m[0]));
      const permitted=[[1992,2025],[1989,2022]];
      const pairIndex=permitted.findIndex(pair=>years.every(y=>pair.includes(y)));
      const remainingAges=q.replace(/(?:age[ds]?\s+)?30\s*(?:-|to|through)\s*39|(?:in their |in its )?(?:thirties|30s)/g,'');
      const namedSubset=/quintile|income fifth|low[- ]income|poorest|richest|\bmean\b|\baverage\b/.test(q);
      if(local||stateRequested||subcounty||unresolvedLocation||/my area|locally|around here/.test(q)||pairIndex<0||
         householdSubset||agePattern.test(remainingAges)||moneyOrCutoff||namedSubset||(state.incomeFifth&&state.incomeFifth!=='all'))
        return limitation('The owner and nonowner estimates cover U.S. families whose reference person was 30–39. They give group medians and selected shares for 1992 and 2025 or 1989 and 2022. They cannot answer the narrower geography, population, period or statistic in this question.',ids,wealthGroup,ref);
      const offMeasure=/\b(?:income|earnings|wages|salaries|mortgages?|eviction|prices?|home values?|debt)\b/.test(q)&&!/owe more|negative net worth/.test(q);
      if(offMeasure||(!/wealth|net worth|cash|equity|sav(?:ings|ed)|owe more/.test(q)&&!['cohort-distribution','tenure-cash','wealth','middle'].includes(previous)))
        return route('clarify','What do you want to compare about renters and homeowners? You can see how much wealth U.S. families in their thirties held, or check what share of households owned a home in the selected county.',ids.map(id=>story(id)),wealthGroup,ref);
      const tenureMetric=/negative net worth|owe more than/.test(q)?'negativePct':/without (?:home )?equity|excluding (?:home )?equity/.test(q)?'nonhome':/checking|savings|cash/.test(q)?'cash':
        /wealth|net worth/.test(q)?'median':previous==='tenure-cash'?(state.tenureMetric||'median'):'median';
      const filters={tenureMetric,wavePair:years.length?(pairIndex===1?'earlier':'recent'):(state.wavePair||'recent')};
      const finding=window.ATLAS_STORIES.stories['tenure-cash'][2]({selection:filters});
      return route('measured','The survey covers U.S. families headed by someone aged 30–39. '+finding.answer+' '+finding.context,
        [story('tenure-cash',filters),story('ownership-age')],{...wealthGroup,period:permitted[filters.wavePair==='earlier'?1:0].join(' and ')},ref);
    }
    if(/millennial|boomer|net worth|average wealth|median wealth|mean.*median/.test(q)&&/boomer|millennial|age|median|mean|average/.test(q)){
      const years=[...q.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>+m[0]);
      const permitted=[[1992,2025],[1989,2022]];
      const pairIndex=permitted.findIndex(b=>years.every(y=>b.includes(y)));
      const exact35=/\bage(?:d)? 35\b|\bat 35\b|\b35[- ]year[- ]olds?\b/.test(q);
      const numericalAges=q.replace(/\b(?:age[ds]? )?30\s*(?:-|to|through)\s*39\b/g,'');
      const narrowerAge=/\bage[ds]? (?:of )?\d|\bat \d{1,2}\b|\d{1,2}[- ]year[- ]olds?\b|\b(?:under|over) \d{1,2}\b|\b(?:twenties|forties|fifties|sixties)\b/.test(numericalAges);
      const narrowerGroup=/\b(women|men|students?|retirees?|unemployed|black|white|hispanic|asian|immigrants?)\b/.test(q);
      if(exact35 && !/35\s*(?:-|to|through|or (?:older|younger))/.test(q) && !local && !unresolvedLocation && !years.length && !narrowerGroup && !/average|\bmean\b/.test(q) && (!state.incomeFifth || state.incomeFifth==='all')){
        const study=window.ATLAS_STORIES.stories.middle[2]();
        return route('measured','A U.S. study compared people born in 1957–64 and 1980–84 at exactly age 35. '+study.answer,[story('middle'),story('cohort-distribution')],group('Late boomers and early millennials observed at age 35','United States','Born 1957–64 and 1980–84','Compare the middle household in each birth group.'),source(study.source,study.url));
      }
      if((years.length&&pairIndex<0)||local||unresolvedLocation||narrowerAge||narrowerGroup)
        return limitation('The verified wealth comparison covers U.S. families with a reference person aged 30–39, in 1992 and 2025 or in 1989 and 2022. Those surveys cannot establish the result for the place, ages or years you requested.', ['cohort-distribution','middle'],wealthGroup,source('Federal Reserve family survey',fed));
      const whichPair=years.length?(pairIndex===1?'earlier':'recent'):(state.wavePair||'recent');
      const chosen=/average|\bmean\b/.test(q)?'mean':'median';
      const pair=whichPair==='earlier'?window.ATLAS_COHORT_WEALTH.sensitivity:window.ATLAS_COHORT_WEALTH;
      const g=pair.groups.find(g=>g.id===state.incomeFifth)||pair.groups[0];
      const value=(when,key)=>'$'+amounts(g[when][key].estimate);
      const [a,b]=pair.years;
      const answer='Among U.S. families headed by someone in their thirties'+(g.id==='all'?'':', in the '+g.label.toLowerCase())+', median wealth went from '+value('earlier','median')+' in '+a+' to '+value('later','median')+' in '+b+'. The average went from '+value('earlier','mean')+' to '+value('later','mean')+'. Very wealthy families count heavily in the average. All four amounts use 2025 dollars.';
      return route('measured',answer,[story('cohort-distribution',{wealthMetric:chosen,wavePair:whichPair}),story(/median|same age/.test(q)?'middle':'wealth')],{...wealthGroup,period:pair.years.join(' and ')},source('Federal Reserve family survey',fed));
    }
    if(/cool|slow|fall|cheaper/.test(q)&&/inflation|grocer|food pric/.test(q)){
      const grocery=/grocer|food pric/.test(q);
      if(!grocery)
        return route('context','Slower inflation means the same mix of purchases is getting more expensive more slowly. To see whether it actually got cheaper, compare its price index at the beginning and end of the period.',[story('prices'),story('food-year')],group('U.S. urban consumers','United States','Monthly all-items CPI','Price levels and the rate at which prices change answer different questions.'),source('BLS consumer price index',bls));
      if(local || unresolvedLocation || /\b(?:19|20)\d{2}\b|\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/.test(q))
        return route('context','The year-over-year grocery headline uses the latest available national comparison. A different place or period needs its own price observations. The grocery investigation shows the coverage and dates of the available series.',[story('groceries'),story('food-year')],group('Urban consumers','U.S. grocery CPI','Monthly observations','Compare price levels for matching coverage and dates.'),source('BLS grocery price index',bls));
      return route('measured','Slower inflation means prices are rising more slowly. Groceries get cheaper only if their prices actually fall. '+window.ATLAS_STORIES.stories['food-year'][2]().answer,[story('food-year'),story('groceries')],group('Average mix of groceries bought by urban households','United States','Latest observed month with a matching month one year earlier','Compare the national food-at-home index across those two months.'),source('BLS consumer price index',bls));
    }
    if(foodBudget){
      const food=window.ATLAS_FOOD_BUDGETS;
      const filters={foodPurchases:/grocer/.test(q)?'Groceries':'All food'};
      const definition=group('People who share expenses, grouped by before-tax income','United States',food.years[0]+'–'+food.years.at(-1),'Divide the group’s mean food cost by its mean spending or its mean before-tax income.');
      const ref=source('BLS Consumer Expenditure Surveys',food.table.sourceUrl);
      if(local || unresolvedLocation)
        return limitation('The food budget survey here gives U.S. figures for each income fifth. It does not give spending shares for the place you asked about.', ['food-budget-shares','local-earnings'],definition,ref);
      const expandedYears=q.replace(/\b((?:19|20)\d{2})\s*-\s*(\d{2})\b/g,(_,from,end)=>from+' to '+from.slice(0,2)+end);
      const requested=[...new Set([...expandedYears.matchAll(/\b((?:19|20)\d{2})\b/g)].map(m=>Number(m[1])))].sort((a,b)=>a-b);
      if(requested.length===1 && /\bsince\b/.test(q) && requested[0]<food.years.at(-1))requested.push(food.years.at(-1));
      if(requested.some(y=>!food.years.includes(y)) || requested.length>2)
        return limitation('The Atlas can compare two years from '+definition.period+' for this survey. Pick a year in the food budget investigation to see spending and income shares.', ['food-budget-shares'],definition,ref);
      if(/\b(age[ds]?|women|men|renters?|owners?|seniors?|retirees?|children|kids|students?)\b/.test(q))
        return limitation('This table splits U.S. households by income fifth. A spending share for the ages or household group you asked about needs a separate estimate.', ['food-budget-shares'],definition,ref);
      if(requested.length)filters.foodBudgetYear=String(requested.at(-1));
      const finding=food.read({selection:filters});
      let answer=finding.answer+' '+finding.context;
      const rankWords=[/\b(lowest|bottom|first|poorest) (?:income )?(?:fifth|quintile)\b/,/\bsecond (?:income )?(?:fifth|quintile)\b/,/\b(middle|third) (?:income )?(?:fifth|quintile)\b/,/\bfourth (?:income )?(?:fifth|quintile)\b/,/\b(highest|top|fifth|richest) (?:income )?(?:fifth|quintile)\b/];
      const labels=['Lowest fifth','Second fifth','Middle fifth','Fourth fifth','Highest fifth'];
      const ranks=labels.filter((_,i)=>rankWords[i].test(q));
      if(requested.length===2 || ranks.length){
        const years=requested.length?requested:[food.years.at(-1)];
        const groups=ranks.length?ranks:[labels[0],labels[4]];
        const income=/(?:of|their) (?:their |household |before.tax )?income/.test(q);
        const column=income?7:6, denominator=income?'before-tax income':'total spending';
        const item=filters.foodPurchases==='Groceries'?'groceries':'food, including meals out';
        answer=groups.map(label=>{
          const figures=years.map(year=>food.table.rows.find(row=>row[0]===year&&row[1]===filters.foodPurchases&&row[2]===label)[column].toFixed(1)+'%');
          const change=years.length===2?'from '+figures[0]+' of '+denominator+' in '+years[0]+' to '+figures[1]+' in '+years[1]:figures[0]+' of '+denominator+' in '+years[0];
          return 'For U.S. households in the '+label.toLowerCase()+' by income, '+item+(years.length===2?' went ':' took ')+change+'.';
        }).join(' ')+(years.length===2?' The survey ranks households separately in each year.':'');
      }
      return route('measured',answer,[story('food-budget-shares',filters),story('burden')],{...definition,period:requested.length?requested.join(' and '):String(food.years.at(-1))},ref);
    }
    return null;
  }
  window.ATLAS_QUESTION_PLAN={plan};
})();
