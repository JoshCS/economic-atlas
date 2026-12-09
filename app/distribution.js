(() => {
  'use strict';
  const scf = window.ATLAS_COHORT_WEALTH;
  const census = window.ATLAS_ASEC_DISTRIBUTION;
  const ce = window.ATLAS_CE_DISTRIBUTION;
  const joint = window.ATLAS_JOINT_DISTRIBUTION;
  const parents = window.ATLAS_PARENT_WEALTH;
  const {stories} = window.ATLAS_STORIES;
  const cash = n => n.toLocaleString('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0});
  const pct = n => Number(n.toFixed(1)) + '%';
  const fifths = [['q1','Lowest fifth'],['q2','Second fifth'],['q3','Middle fifth'],['q4','Fourth fifth'],['q5','Highest fifth']];
  const rank = s => fifths.find(([id]) => id === s.incomeFifth) || fifths[0];
  const filter = (key,label,options,value) => ({key,label,options,value});
  const incomeSelector = (s,all) => filter('incomeFifth','Income group',all ? [['all','All incomes'],...fifths] : fifths,all ? (s.incomeFifth || 'all') : rank(s)[0]);
  const metricNames = {median:'Wealth of the middle family',mean:'Average wealth',negativePct:'Families owing more than they own',ownerPct:'Families owning a home',topShare:'Wealth held by the richest tenth'};
  const monetary = key => ['median','mean'].includes(key);
  const groupLabel = id => id==='all' ? 'across all incomes' : 'in the '+fifths.find(f=>f[0]===id)[1].toLowerCase()+' by income';
  const tableLink = (title,body,desk) => ({title,body,desk});

  const inDollars = desk => window.ATLAS_MEASURES.dollarPhrase(desk + '.table');
  const housing=window.ATLAS_HOUSING;
  const parentHome=window.ATLAS_ASEC_PARENT_READER;
  const layers = {'ce-food-budget-shares':'food-budget-shares','asec-parent-employment-gap':'asec-parent-home','asec-parents-age25-34':'asec-parent-home','asec-parent-home-history':'asec-parent-home','shed-first-home-funding-2015':'down-payment-help','shed-home-funding-2015':'down-payment-help','scf-tenure-cash':'tenure-cash','scf-tenure-cash-sensitivity':'tenure-cash','home-entry-scenario':'home-entry'};
  const register = (id,group,title,read,tableIds) => {
    stories[id]=[group,title,({selection,place}={})=>read(selection || {},place)];
    for(const table of tableIds) layers[table]=id;
  };
  function wealth(s) {
    const alternate = s.wavePair==='earlier';
    const pair = alternate ? scf.sensitivity : scf;
    const group = pair.groups.find(g=>g.id===s.incomeFifth) || pair.groups[0];
    const key = Object.hasOwn(metricNames,s.wealthMetric) ? s.wealthMetric : 'median';
    const a = group.earlier[key], b = group.later[key], diff = group.change[key];
    const [start,end] = pair.years;
    const money = monetary(key);
    const number = money ? cash : pct;
    const units = v => money ? cash(v) : Number(v.toFixed(1))+' percentage points';
    const sign = diff.lower>0 || diff.upper<0;
    const groupText = group.id==='all' ? 'U.S. families in their thirties' : 'U.S. families in their thirties in the '+fifths.find(f=>f[0]===group.id)[1].toLowerCase()+' by income';
    const intro = {median:'For '+groupText+', the family in the middle had ',mean:'For '+groupText+', average wealth was ',ownerPct:'Among '+groupText+', the share who owned their home was ',negativePct:'Among '+groupText+', the share owing more than they owned was ',topShare:'Among '+groupText+', the wealthiest tenth held '};
    const unitEnd = key==='topShare' ? ' of the group’s net worth' : '';
    const otherPair = alternate ? scf : scf.sensitivity;
    const other = otherPair.groups.find(g=>g.id===group.id).change[key];
    const otherClear = other.lower>0 || other.upper<0;
    const desk = alternate ? 'scf-cohort-wealth-sensitivity' : 'scf-cohort-wealth';
    const contribution = (group.id==='all' ? pair.byWealthRank[0] : group).meanChangeContributionPct;
    const contributionTitle = group.id==='all' ? 'How much of the gain came from the wealthiest 10%?' : 'How much did this fifth contribute to the average gain?';
    const contributor = group.id==='all' ? 'The wealthiest 10% of families in their thirties' : 'This income fifth';
    const rankCut = group.id==='all' ? '' : ' In '+end+', this fifth’s boundaries were '+bounds([null,...scf.waveDetails[end].incomeCuts][Number(group.id.slice(1))-1], [...scf.waveDetails[end].incomeCuts,null][Number(group.id.slice(1))-1])+' in family income ('+inDollars('scf-income-fifth-cutoffs').replace(/^in /,'')+').';
    const familywise = Number.isFinite(diff.simultaneousLower) ? ' Checking all five income fifths together widens this range to '+units(diff.simultaneousLower)+' through '+units(diff.simultaneousUpper)+'.' : '';
    return {
      scope:'United States · family reference person aged 30–39',desk,money,
      filters:[incomeSelector(s,true),filter('wealthMetric','What to compare',Object.entries(metricNames),key),
        filter('wavePair','Survey years',[['recent',scf.years.join(' and ')],['earlier',scf.sensitivity.years.join(' and ')]],alternate?'earlier':'recent')],
      answer:intro[key]+number(a.estimate)+unitEnd+' in '+start+' and '+number(b.estimate)+' in '+end+'.',
      context:(money?'Wealth is what a family owns after subtracting its debts. Both figures are '+inDollars(desk)+'.':'Each survey compares families at the same stage of life. A family’s income group is assigned within its own survey year.')+rankCut,

      chart:fifthChanges(pair,key,money,desk),levels:[[String(start),a.estimate],[String(end),b.estimate]],
      cards:[tableLink(contributionTitle,contributor+' accounted for about '+pct(contribution.estimate)+' of the change in average wealth across these two surveys.'+(Number.isFinite(contribution.lower)?' The approximate 95% range is '+pct(contribution.lower)+' to '+pct(contribution.upper)+'.':'')+' Each survey ranks families separately.',group.id==='all'?'scf-wealth-tenth-gains':'scf-income-wealth-gains'),tableLink('How sure is the difference?',(sign?'The survey supports '+(diff.lower>0?'an increase':'a decrease')+'. ':'These data leave room for either an increase or a decrease. ')+'The estimated change was '+units(diff.estimate)+'. Its approximate 95% range runs from '+units(diff.lower)+' to '+units(diff.upper)+'. This range covers this one comparison.'+familywise,desk),
        tableLink('Does another pair of years tell the same story?', 'For the same income group and measure, comparing '+otherPair.years.join(' with ')+' gives a change of '+units(other.estimate)+'. '+(otherClear?'The estimated range stays '+(other.lower>0?'above':'below')+' zero.':'The estimated range includes zero.'),alternate?'scf-cohort-wealth':'scf-cohort-wealth-sensitivity'),
        tableLink('Why did the study at exactly age 35 find less wealth?', 'That study followed people born in 1957–64 and 1980–84 to age 35. The later group had about 24% less wealth at the middle. The Fed surveys on this page covered different birth years and all ages from 30 through 39. They answer different versions of the headline.', 'age35-study')],
      method:'The Fed surveyed different families each time. The earlier families in their thirties were boomers and the later ones were millennials. This covers only those ages and years. Income is the family’s actual pre-tax income for the preceding year. Each survey ranks families within the age band. Intervals include sampling and imputation uncertainty. Survey-year differences can also reflect events affecting everyone that year.',
      source:'Federal Reserve · Survey of Consumer Finances',url:scf.sourceUrl,follow:['tenure-cash','compare-fifths','family-wealth']
    };
  }

  function fifthChanges(pair,key,money,desk){
    const five=pair.groups.filter(g=>g.id!=='all'), together=key==='median'&&five.every(g=>Number.isFinite(g.change[key].simultaneousLower)&&Number.isFinite(g.change[key].simultaneousUpper));
    const range=g=>together?[g.change[key].simultaneousLower,g.change[key].simultaneousUpper]:[g.change[key].lower,g.change[key].upper];
    const name=g=>fifths.find(f=>f[0]===g.id)[1];
    const list=items=>new Intl.ListFormat('en-US').format(items.map(g=>'the '+name(g).toLowerCase()));
    const above=five.filter(g=>range(g)[0]>0), below=five.filter(g=>range(g)[1]<0), open=five.length-above.length-below.length;
    const said=[above.length?capitalFirst(list(above))+(above.length>1?' have ranges':' has a range')+' above zero.':'',
      below.length?capitalFirst(list(below))+(below.length>1?' have ranges':' has a range')+' below zero.':'',
      open?(open===five.length?'All five ranges include zero.':open===1?'The other range includes zero.':'The other '+['','','two','three','four'][open]+' ranges include zero.'):''].filter(Boolean).join(' ');
    return {kind:'intervals',title:'Change in '+(money?'':'the share of ')+metricNames[key].toLowerCase()+', by income fifth',measure:desk+'.table',
      values:five.map(g=>[name(g),g.change[key].estimate]),intervals:five.map(range),format:money?'smoney':'spts',
      note:(together?'Each line is a 95% range that allows for comparing all five fifths at once. ':'Each line is the 95% range for that fifth alone. ')+said};
  }
  const capitalFirst = text => text ? text[0].toUpperCase()+text.slice(1) : text;
  const bounds = (low,high) => low===null?'up to about '+cash(high):high===null?'from about '+cash(low)+' up': 'about '+cash(low)+' to '+cash(high);


  const whoNote = 'Same survey and year. The row in bold is the ranking the answer uses.';
  function whoCounts(i,label,ages,place) {
    const head = '<tr><th scope="col"><span class="sr-only">Ranked among</span></th><th scope="col">Income before taxes</th><th scope="col">Households</th><th scope="col">Owned their home</th></tr>';
    const rows = [['all','All U.S. households'],['age30to39','Headed by someone aged 30–39']].map(([key,name]) => {
      const g = census.universes[key].groups[i];
      return '<tr'+((key==='age30to39')===ages?' class="chosen"':'')+'><th scope="row">'+name+'</th><td>'+(i===0?'up to '+cash(g.upper):g.upper===null?cash(g.lower)+' and up':cash(g.lower)+' to '+cash(g.upper))+'</td><td>'+(g.households/1e6).toFixed(1)+' million</td><td>'+Math.round(g.ownerPct)+' in 100</td></tr>';
    });
    const html = '<table class="paired-rows who-counts"><caption class="figure-title">Who counts as the '+label.toLowerCase()+', by who is ranked together</caption><thead>'+head+'</thead><tbody>'+rows.join('')+'</tbody></table>'+
      '<p class="figure-note">'+whoNote+'</p>';

    let local = '';
    if (place && window.ATLAS_INVESTIGATIONS?.tableFor) {
      const M = window.ATLAS_MEASURES, t = window.ATLAS_INVESTIGATIONS.tableFor('place-income-fifths',place,{}), edge = i===4 ? t.rows[3] : t.rows[i];
      const cut = edge?.[5], moe = edge?.[6];
      if (Number.isFinite(cut) && Number.isFinite(moe) && moe <= .3*cut)
        local = 'Ranked '+(place.id==='US'?'across':'within')+' '+M.pinPhrase(place,'short')+' in the '+M.periodPhrase('place-income-fifths.cutoff',{},'card')+' survey, the '+label.toLowerCase()+' '+(i===4?'started':'ended')+' at about '+cash(cut)+', '+M.dollarPhrase('place-income-fifths.cutoff')+'.';
    }
    return {html,local};
  }
  function compareFifths(s,place) {
    const [id,label] = rank(s), i = fifths.findIndex(f=>f[0]===id);
    const ages = s.rankUniverse==='thirties';
    const local = census.universes[ages?'age30to39':'all'];
    const g = local.groups[i];
    const expense = ce.tables.find(t=>t.id==='ce-budget-fifths');
    const housing = expense.rows.find(r=>r[0]===census.year && r[1]===i+1 && r[2]==='Housing');
    const cuts = ce.quintileLowerBounds[census.year];
    const range = bounds(i===0 ? null : g.lower,g.upper);
    const which = ages?'households headed by someone aged 30–39':'all U.S. households';
    const counts = whoCounts(i,label,ages,place);
    return {
      scope:'United States · '+census.year+' income, '+inDollars(local.tableId)+' · '+(census.year+1)+' housing survey',desk:local.tableId,
      filters:[incomeSelector(s,false),filter('rankUniverse','Who goes in the income line?',[['all','All U.S. households'],['thirties','Households headed by someone aged 30–39']],ages?'thirties':'all')],

      answer:'Among '+which+', the '+label.toLowerCase()+' by income had '+range+' in income before taxes in '+census.year+'. Homeownership was measured when households were interviewed in '+(census.year+1)+'.',


      chart:{html:counts.html,note:whoNote},
      context:'The BLS spending survey ranks its own households, so its fifths hold different people too. The income and homeownership figures above come from the same household records.',

      cards:[...(counts.local?[tableLink(place.id==='US'?'Who counts in another survey’s fifth?':'Who counts in a local fifth?',counts.local+' Each survey and place ranks its own households, so these fifths hold other households than the national table above.','place-income-fifths')]:[]),
        tableLink('Where did this group stand?', 'It received '+pct(g.incomeSharePct)+' of the income going to '+which+'. About '+Math.round(g.renterPct)+' in 100 rented. People living somewhere without paying cash rent form a third group.',local.tableId),
        tableLink('How precise is the ownership difference?', 'In this income fifth, the ownership estimate is '+pct(g.ownerPct)+', with a 90% margin of about '+g.ownerMoePp.toFixed(1)+' percentage points. Across these '+(ages?'households in their thirties':'households of all ages')+', ownership was '+local.ownerGapPp.toFixed(1)+' points more common in the highest fifth than in the lowest, with a margin of '+local.ownerGapMoePp.toFixed(1)+' points.',local.uncertaintyTableId),
        tableLink('How much did housing take out of a budget?', 'In the separate BLS spending survey for '+census.year+', the '+label.toLowerCase()+' had incomes '+bounds(cuts[i],cuts[i+1]??null)+'. '+(housing?'Housing accounted for '+pct(housing[5])+' of that group’s total spending. ':'')+'BLS groups people who share expenses, across all ages. The people in this group can differ from those in the Census group above. BLS measures both income and spending for its own group.',expense.id)],
      method:'The Census ranks households by total money income before taxes. The age of the reference person and tenure were measured at the '+(census.year+1)+' interview. Boundary incomes can appear in adjoining fifths because ties are split by survey weight. Sampling margins for the Census estimates use 160 sets of replicate weights. Each replicate recalculates the income ranks. BLS ranks its consumer units separately by their own before-tax income.',
      source:'Census Bureau · Annual Social and Economic Supplement',url:census.sourceUrl,follow:['cohort-distribution','joint-saving','rent-groups']
    };
  }
  function saving(s) {
    const [id,label] = rank(s), pos = fifths.findIndex(f=>f[0]===id);
    const year = joint.years.includes(Number(s.savingYear)) ? Number(s.savingYear) : joint.year;
    const value = joint.savingRates[year].quintiles[pos];
    const spending = joint.spendingQuintilesByIncomeQuintile[year][pos];
    return {
      scope:'United States · income after taxes, adjusted for household size to set ranks',desk:'joint-saving-rates',
      filters:[incomeSelector(s,false),filter('savingYear','Year',joint.years.slice().reverse().map(y=>[String(y),String(y)]),String(year))],

      answer:'In '+year+', the '+label.toLowerCase()+' by income had about '+cash(100-value)+' in expenses for every $100 of after-tax income.',

      chart:{kind:'bars',title:'Saving rate by income fifth',when:String(year),values:fifths.map((f,i)=>[f[1],joint.savingRates[year].quintiles[i]]),format:'pct',
        note:'One year. A bar left of zero means the group spent more than its after-tax income.'},
      context:'These are modeled estimates for the whole group, so they cannot show how many families borrowed or missed a bill. Expenses include some costs that others covered, such as an employer paying for health care.',
      cards:[{title:'Where did this group rank by spending?',body:'Among 100 households in this income group, about '+Math.round(spending[0])+' were in the lowest fifth for spending and '+Math.round(spending[4])+' were in the highest fifth. Both rankings account for household size.',
        chart:{kind:'bars',title:'Where these households ranked by spending',values:fifths.map((f,i)=>[f[1],spending[i]]),format:'pct'},desk:'joint-spending-quintiles'}],
      method:'BEA and BLS matched similar households across the Census income survey and the BLS spending survey, then aligned the amounts with national accounts. These are modeled estimates. The spending chart uses rounded published shares. The release supplies no confidence interval for these subgroup comparisons.',
      source:'BEA and BLS · Distribution of Personal Saving',url:joint.sourceUrl,follow:['compare-fifths','spending-mix','wealth-cash']
    };
  }
  const childWealthGroup=s=>fifths.find(([id])=>id===s.childWealthFifth)||fifths[4];


  function transitionTable(selected){
    const table=parents.tables[0], heads=['Lowest','Second','Middle','Fourth','Highest'];
    const cell=(v,j)=>{const text=String(Number(v.toFixed(1)));return '<td>'+(j===selected?'<strong>'+text+'</strong>':text)+'</td>';};
    return '<table class="paired-rows transition-table"><caption class="figure-title">Adult child’s wealth fifth, per 100 children</caption>'+
      '<thead><tr><th scope="col">Parents’ fifth</th>'+heads.map((h,i)=>'<th scope="col">'+(i+1===selected?'<strong>'+h+'</strong>':h)+'</th>').join('')+'</tr></thead><tbody>'+
      table.rows.map(r=>'<tr><th scope="row">'+r[0].replace(/ fifth$/,'')+'</th>'+r.slice(1).map((v,j)=>cell(v,j+1)).join('')+'</tr>').join('')+'</tbody></table>';
  }
  function parentWealth(s){
    const target=childWealthGroup(s);
    const position=Number(target[0].slice(1));
    const table=parents.tables[0];
    const values=table.rows.map((row,i)=>[fifths[i][1],row[position]]);
    const bottom=Math.round(values[0][1]), top=Math.round(values[4][1]);
    const outcome=target[1].toLowerCase();

    const heading=position===5?undefined:'How often did kids with wealthy parents end up in the '+outcome+' for wealth?';
    return {scope:'United States · adults aged 45–64 in 2013',desk:table.id,heading,filters:[filter('childWealthFifth','Where did the adult children rank?',fifths,target[0])],
      breakdownExtra:'<figure class="figure paired">'+transitionTable(position)+'</figure>',
      answer:'Among adults whose parents were in the wealthiest fifth, about '+top+' in 100 ended up in the '+outcome+' for wealth themselves. Among adults whose parents were in the least wealthy fifth, it was about '+bottom+' in 100.',
      context:'Each bar starts with 100 people whose parents were in the same wealth group. It shows how many reached the selected group as adults. Wealth includes what the family owned after subtracting its debts.',

      chart:{kind:'bars',title:'Adults in the '+outcome+' for wealth, by their parents’ wealth group',values,format:'pct',outOf100:true},
      cards:[tableLink('Did the researchers follow the same families?', 'Yes. The Panel Study of Income Dynamics follows parents and their adult children. They measured parents’ wealth in 1984 and 1989 and their adult children’s wealth in 2011 and 2013. They ranked each generation separately. The study describes these families’ experiences. It doesn’t tell us how likely a child born today is to end up wealthy.',table.id)],
      method:table.method,source:table.source,url:table.sourceUrl,follow:['family-wealth','down-payment-help','local-mobility']};
  }
  const chooserColumns = {'asec-parent-employment-gap':[1],'ce-food-budget-shares':[1],'asec-parents-age25-34':[1],
    'scf-tenure-cash':[1],'scf-tenure-cash-sensitivity':[1],'home-entry-scenario':[1],
    'scf-cohort-wealth':[1],'scf-cohort-wealth-sensitivity':[1],
    'scf-income-fifth-cutoffs':[1],'scf-wealth-tenth-gains':[1],'scf-income-wealth-gains':[1],
    'ce-budget-fifths':[1,2],'ce-budget-tenths':[1,2],
    'joint-income-spending-deciles':[1,2],'joint-saving-rates':[1,2],'joint-spending-quintiles':[1]
  };
  function tableSelection(id,s) {
    if(s.view!=='story')return {};
    if(s.story==='burden'&&id==='ce-food-budget-shares')return {row:String(window.ATLAS_FOOD_BUDGETS.years.at(-1)),additional:{1:'All food'}};
    if(s.story==='food-budget-shares'&&id==='ce-food-budget-shares')return {row:String(s.foodBudgetYear||window.ATLAS_FOOD_BUDGETS.years.at(-1)),additional:{1:s.foodPurchases||'All food'}};
    if(parentHome.primary[s.story])return parentHome.tableSelection(id,s);
    if(housing.primary[s.story])return housing.tableSelection(id,s);
    if(s.story==='parent-wealth-odds'&&id===parents.tables[0].id)return {measure:Number(childWealthGroup(s)[0].slice(1))};
    const [fifth] = rank(s), i=Number(fifth.slice(1));
    const population = scf.groups.find(g=>g.id===s.incomeFifth) || scf.groups[0];
    if(s.story==='cohort-distribution'){
      if(['scf-cohort-wealth','scf-cohort-wealth-sensitivity'].includes(id)){
        const measures = {median:'Median net worth',mean:'Mean net worth',ownerPct:'Families owning their home',negativePct:'Families owing more than they own',topShare:'Wealth held by the wealthiest tenth'};
        return {row:population.label,additional:{1:measures[s.wealthMetric||'median']}};
      }
      if(['scf-wealth-tenth-gains','scf-income-wealth-gains'].includes(id))return {row:(s.wavePair==='earlier'?scf.sensitivity.years:scf.years).join(' to '),additional:{1:id==='scf-wealth-tenth-gains'?'Wealthiest tenth':population.label}};
    }
    if(s.story==='compare-fifths'){
      if(id===census.universes.all.tableId || id===census.universes.age30to39.tableId)return {row:'Fifth '+i};
      if(id==='ce-budget-fifths')return {row:String(census.year),additional:{1:String(i),2:'Housing'}};
    }
    if(s.story==='joint-saving'){
      const year = String(s.savingYear||joint.year);
      if(id==='joint-saving-rates')return {row:year,additional:{1:'Fifth',2:joint.quintileLabels[i-1]}};
      if(id==='joint-spending-quintiles')return {row:year,additional:{1:joint.quintileLabels[i-1]}};
    }
    return {};
  }
  function readings(story,s,p) {
    if(parentHome.primary[story])return parentHome.readings(story,s);
    if(housing.primary[story])return housing.readings(story,s,p);

    const card=(label,value,scope,period,desk,extra={})=>({label,value,scope,period,desk,measure:desk+'.table',...extra});
    if(story==='food-budget-shares'){
      const result=window.ATLAS_FOOD_BUDGETS.read({selection:s});
      const category=result.filters[1].value==='Groceries'?'groceries':'food, including meals out';
      return [0,2,4].map(i=>{
        const [group,v]=result.chart.values[i];
        return card(group+' by income',pct(v),'Share of spending on '+category,'U.S. · '+result.filters[0].value,result.desk,{share:v});
      });
    }
    if(story==='parent-wealth-odds'){
      const data=parentWealth(s), selected=childWealthGroup(s);
      return [0,2,4].map(i=>card('Parents in '+fifths[i][1].toLowerCase(),pct(data.chart.values[i][1]),
        'Adult child in '+selected[1].toLowerCase()+' for wealth','U.S. · wealth measured 2011 & 2013',data.desk,{share:data.chart.values[i][1]}));
    }
    if(story==='cohort-distribution'){
      const entry=wealth(s), pair=s.wavePair==='earlier'?scf.sensitivity:scf;
      const group=pair.groups.find(g=>g.id===s.incomeFifth)||pair.groups[0];
      const key=Object.hasOwn(metricNames,s.wealthMetric)?s.wealthMetric:'median', isMoney=monetary(key);
      const scope='U.S. ages 30–39 · '+(group.id==='all'?'all incomes':fifths.find(f=>f[0]===group.id)[1]+' by income');
      const short={median:'Median wealth',mean:'Average wealth',ownerPct:'Owned their home',negativePct:'Owed more than they owned',topShare:'Richest tenth’s share'};
      const result=entry.levels.map(([year,value])=>card(short[key],isMoney?cash(value):pct(value),scope,year+(isMoney?' · '+inDollars(entry.desk):''),entry.desk,isMoney?{}:{share:value}));
      const d=group.change[key], clear=d.lower>0||d.upper<0;
      const changeText=v=>isMoney?cash(v):Number(v.toFixed(1))+' pts';

      result.push(card('Change in '+short[key][0].toLowerCase()+short[key].slice(1),clear?changeText(d.estimate):'Uncertain',scope,pair.years.join('–')+(isMoney?' · '+inDollars(entry.desk):''),entry.desk,
        {bars:entry.levels,chartLabel:'Estimated change '+changeText(d.estimate)+'; 95% range '+changeText(d.lower)+' to '+changeText(d.upper)+'.'}));
      return result;
    }
    const [fifth,label]=rank(s), i=Number(fifth.slice(1))-1;
    if(story==='compare-fifths'){
      const ages=s.rankUniverse==='thirties',pop=census.universes[ages?'age30to39':'all'],g=pop.groups[i];
      const scope=label+' · '+(ages?'householder ages 30–39':'all households'),period='U.S. · '+census.year+' before-tax income, '+inDollars(pop.tableId);
      return [...(i>0?[card('Income starts near',cash(g.lower),scope,period,pop.tableId)]:[]),
        ...(i<4?[card('Income up to',cash(g.upper),scope,period,pop.tableId)]:[]),
        card('Share of all income',pct(g.incomeSharePct),scope,period,pop.tableId,{share:g.incomeSharePct})];
    }
    if(story==='joint-saving'){
      const year=joint.years.includes(+s.savingYear)?+s.savingYear:joint.year;
      const row=joint.spendingQuintilesByIncomeQuintile[year][i],scope=label+' by after-tax income';
      return [card('Group saving rate',pct(joint.savingRates[year].quintiles[i]),scope,'U.S. · '+year,'joint-saving-rates'),
        ...[0,4].map(j=>card('In '+fifths[j][1].toLowerCase()+' for spending',pct(row[j]),scope,'U.S. · '+year,'joint-spending-quintiles',{share:row[j]}))];
    }
    return [];
  }
  const cohortStory='How did wealth change for families in their thirties?';
  register('parent-wealth-odds','Wealth & opportunity','How often did kids with wealthy parents end up wealthy themselves?',parentWealth,parents.tables.map(t=>t.id));
  register('cohort-distribution','Wealth & opportunity',cohortStory,wealth,scf.tables.map(t=>t.id));
  register('compare-fifths','Pay & income','Who counts as the lowest or highest fifth?',compareFifths,[...census.tables,...ce.tables].map(t=>t.id));
  register('joint-saving','Pay & income','Who had money left after spending?',saving,joint.tables.map(t=>t.id));
  window.ATLAS_DISTRIBUTIONS = {transitionTable,tables:[...scf.tables,...census.tables,...ce.tables,...joint.tables,...housing.tables,...parents.tables,...parentHome.tables,window.ATLAS_FOOD_BUDGETS.table],layers,tableSelection,chooserColumns,readings,
    primary:{'food-budget-shares':'ce-food-budget-shares',...housing.primary,...parentHome.primary,'parent-wealth-odds':parents.tables[0].id,'cohort-distribution':'scf-cohort-wealth','compare-fifths':'asec-income-fifths-2025','joint-saving':'joint-saving-rates'}};
})();
