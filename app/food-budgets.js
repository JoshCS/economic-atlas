(() => {
  'use strict';
  const ce=window.ATLAS_CE_DISTRIBUTION.tables.find(t=>t.id==='ce-budget-fifths');
  const labels=['Lowest fifth','Second fifth','Middle fifth','Fourth fifth','Highest fifth'];
  const byYear=new Map();
  for(const [year,fifth,measure,mean] of ce.rows){
    if(!byYear.has(year))byYear.set(year,Array.from({length:5},()=>({})));
    byYear.get(year)[fifth-1][measure]=mean;
  }
  const years=[...byYear.keys()].sort((a,b)=>a-b);
  const rows=[];
  for(const year of years)byYear.get(year).forEach((group,i)=>{
    const atHome=group['Food at home'],away=group['Food away from home'],income=group['Income before taxes'],spending=group['All spending'];
    if(![atHome,away,income,spending].every(Number.isFinite)||income<=0||spending<=0)return;
    for(const [category,food] of [['All food',atHome+away],['Groceries',atHome]])
      rows.push([year,category,labels[i],food,spending,income,100*food/spending,100*food/income]);
  });
  const method='BLS Consumer Expenditure Surveys. Groups are consumer units ranked by before-tax income within each year. Divide group mean food spending by group mean total spending or by group mean before-tax income. These are ratios of group means. BLS stopped publishing after-tax income estimates starting with its 2024 data. All food combines purchases for home and away. The published item standard errors alone do not supply the covariances for these ratios, so the Atlas reports point estimates here.';
  const sources=[{label:'BLS on after-tax income and spending',url:'https://www.bls.gov/cex/csxfaqs.htm'}];
  const desk='ce-food-budget-shares';

  const shownYear=s=>s?.view==='story'&&['burden','food-budget-shares'].includes(s.story)?(s.story==='food-budget-shares'&&years.includes(+s.foodBudgetYear)?+s.foodBudgetYear:years.at(-1)):null;
  const table={id:desk,title:'How much of a budget went to food?',year:years[0]+'–'+years.at(-1),shownYear,universe:'U.S. consumer units by income fifth',source:ce.source,sourceUrl:ce.sourceUrl,method,sources,
    columns:['Year','Purchases','Income group','Mean food cost ($)','Mean spending ($)','Mean before-tax income ($)','Share of spending (%)','Share of before-tax income (%)'],rows};
  function read({selection:s={}}={}){
    const year=years.includes(+s.foodBudgetYear)?+s.foodBudgetYear:years.at(-1);
    const category=s.foodPurchases==='Groceries'?'Groceries':'All food';
    const selected=rows.filter(r=>r[0]===year&&r[1]===category),first=selected[0],last=selected.at(-1);
    const food=category==='Groceries'?'groceries':'food, including meals out';
    const pct=n=>n.toFixed(1)+'%';
    return {scope:'United States · '+year+' · people who share expenses',desk,
      filters:[{key:'foodBudgetYear',label:'Year',options:years.slice().reverse().map(y=>[String(y),String(y)]),value:String(year)},{key:'foodPurchases',label:'Purchases',options:['All food','Groceries'].map(s=>[s,s]),value:category}],
      answer:'In '+year+', the lowest-income fifth put '+pct(first[6])+' of its total spending toward '+food+', compared with '+pct(last[6])+' for the highest-income fifth.',

      context:(selected[1][6]>first[6]?'The second fifth’s share, '+pct(selected[1][6])+', was higher than the lowest fifth’s. ':'')+
        'Out of income before taxes, the measure in the question on food and income, the same food spending came to '+pct(first[7])+' and '+pct(last[7])+'. To see who borrowed or used savings, we’d need information on how households paid their bills.',
      chart:{kind:'bars',title:'Share of total spending on '+food,when:String(year),values:selected.map(r=>[r[2],r[6]]),format:'pct',note:'Each bar divides a fifth’s food spending by its total spending.'},
      method,source:ce.source,url:ce.sourceUrl,sources,follow:['burden','food-year','compare-fifths']};
  }
  window.ATLAS_STORIES.stories['food-budget-shares']=['Prices and food','How much of a budget goes to food?',read];
  window.ATLAS_FOOD_BUDGETS={table,read,years};
})();
