(() => {
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=v=>v.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  const metricLabels={median:'Median net worth',mean:'Mean net worth',negativePct:'Families owing more than they own',ownerPct:'Families owning their home',topShare:'Wealth held by the wealthiest tenth'};
  function scfReceipt(state){
    const byTenure=state.story==='tenure-cash';
    const data=byTenure?window.ATLAS_TENURE_CASH:window.ATLAS_COHORT_WEALTH;
    const pair=state.wavePair==='earlier'?data.sensitivity:data;
    const measure=(byTenure?data.metricLabels[state.tenureMetric||'median']:metricLabels[state.wealthMetric||'median'])||'Median net worth';
    const table=data.tables.find(t=>t.id===(byTenure?'scf-tenure-cash':'scf-cohort-wealth')+(state.wavePair==='earlier'?'-sensitivity':''));
    const selected=byTenure?pair.groups:(pair.groups.filter(g=>g.id===(state.incomeFifth||'all')));
    const labels=selected.length?selected.map(g=>g.label):[pair.groups[0].label];
    const rows=table.rows.filter(r=>labels.includes(r[0])&&r[1]===measure);
    return {kind:'Survey estimate',source:'Federal Reserve Survey of Consumer Finances',sourceUrl:data.sourceUrl,
      geography:'United States',population:'Families with a reference person aged 30–39',surveyYears:pair.years,groups:labels,
      measure,fields:byTenure?['AGE','HOUSECL','NETWORTH','HOMEEQ','LIQ','WGT']:['AGE','INCOME','NETWORTH','HOUSECL','WGT'],
      unit:rows[0]?.[2],columns:table.columns,rows,
      method:table.method,varianceUrl:data.varianceSource||data.precisionUrl,
      limit:'Different families were sampled in each year. The difference cannot tell us what happened to one family or what caused the change.',
      inputs:data.sources};
  }
  function scfDetails(state){
    const r=scfReceipt(state);
    const row=r.rows[0], low=row?.[r.columns.indexOf('Change lower 95%')], high=row?.[r.columns.indexOf('Change upper 95%')];
    const unit=r.unit==='2025 $'?money:n=>n.toLocaleString('en-US')+' percentage points';
    const range=Number.isFinite(low)&&Number.isFinite(high)?'<dt>Uncertainty</dt><dd>'+esc(r.groups[0])+': the estimated change has a 95% range of '+esc(unit(low))+' to '+esc(unit(high))+'.</dd>':'';
    return '<details class="evidence-receipt" data-receipt="scf"><summary>Where does this number come from?</summary><dl><dt>Who and when</dt><dd>'+esc(r.population)+' in the U.S., surveyed in '+r.surveyYears.join(' and ')+'. '+esc(r.groups.join(' and '))+'.</dd><dt>What was counted</dt><dd>'+esc(r.measure)+'. Each family has a survey weight. Five estimates account for missing answers, and 999 sets of survey weights measure sampling uncertainty.</dd>'+range+'<dt>What this leaves open</dt><dd>'+esc(r.limit)+'</dd></dl><a href="'+esc(r.sourceUrl)+'" target="_blank" rel="noopener">Federal Reserve survey</a> · <a href="'+esc(r.varianceUrl)+'" target="_blank" rel="noopener">Variance method</a><p><a download="economic-atlas-scf-receipt.json" href="data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(r,null,2))+'">Download figures and method (JSON)</a></p></details>';
  }
  function medianByIncome(pair){
    const fifths=pair.groups.filter(g=>g.id!=='all');
    if(fifths.length!==5||fifths.some(g=>!Number.isFinite(g.change.median.simultaneousLower)||!Number.isFinite(g.change.median.simultaneousUpper)))return '';
    const gains=fifths.filter(g=>g.change.median.simultaneousLower>0);
    const losses=fifths.filter(g=>g.change.median.simultaneousUpper<0);
    const uncertain=fifths.length-gains.length-losses.length;
    const labels={q1:'the lowest-income group',q2:'the second-lowest group',q3:'the middle-income group',q4:'the second-highest group',q5:'the highest-income group'};
    const names=groups=>new Intl.ListFormat('en-US').format(groups.map(g=>labels[g.id]));
    const summary=[gains.length?'The middle family had more wealth in '+names(gains)+'.':'',
      losses.length?'The middle family had less wealth in '+names(losses)+'.':'',
      uncertain?'In '+(uncertain===fifths.length?'all five groups':'the remaining '+(uncertain===1?'group':uncertain+' groups'))+', the surveys leave room for either a gain or a loss.':''].join(' ').trim();
    const rows=fifths.map(g=>{
      const c=g.change.median;
      return '<dt>'+esc(g.label)+'</dt><dd>'+money(c.estimate)+' change. Estimated range: '+money(c.simultaneousLower)+' to '+money(c.simultaneousUpper)+'.</dd>';
    }).join('');
    return '<details class="evidence-receipt" data-income-comparison><summary>Which income groups saw a clear gain in wealth?</summary><p>'+esc(summary)+'</p><p>Each survey ranked families in their thirties by income and divided them into fifths. These 95% ranges account for checking all five groups together. Amounts are '+esc(window.ATLAS_MEASURES.dollarPhrase('scf-cohort-wealth.table'))+'.</p><dl>'+rows+'</dl></details>';
  }
  function opening(state,p){
    const id=state.story;
    if(id==='cohort-distribution'||id==='tenure-cash'){
      let contrast='',incomeComparison='';
      if(id==='cohort-distribution'){
        const d=window.ATLAS_COHORT_WEALTH,pair=state.wavePair==='earlier'?d.sensitivity:d;
        const g=pair.groups.find(g=>g.id===state.incomeFifth)||pair.groups[0];
        if(g.id==='all'&&(state.wealthMetric||'median')==='median')incomeComparison=medianByIncome(pair);
        if(['median','mean'].includes(state.wealthMetric||'median'))
          contrast=state.wealthMetric==='mean'?'<p class="reader-contrast">The family in the middle had '+money(g.later.median.estimate)+' in '+pair.years[1]+'. A few very wealthy families can pull the average well above that.</p>':'<p class="reader-contrast">Spread the group’s wealth evenly in '+pair.years[1]+' and it comes to '+money(g.later.mean.estimate)+' per family. That average includes the wealthiest households.</p>';
      }
      return contrast+scfDetails(state)+incomeComparison;
    }
    if(id==='asec-parent-home'&&window.ATLAS_ASEC_PARENT_READER?.receipt)return window.ATLAS_ASEC_PARENT_READER.receipt(state);
    if((id==='housing'||id==='rent-groups')&&window.ATLAS_RENT_RECEIPTS){
      const api=window.ATLAS_RENT_RECEIPTS,selected=id==='housing'?'all':state.band||'all';
      const all=api.get(p,'all')?.estimate, lower=api.get(p,'under50')?.estimate;
      const show=x=>Number.isFinite(x?.pct)&&Number.isFinite(x.moe)&&x.moe<=10;
      let contrast='';
      if(show(all)&&show(lower)&&(selected==='all'||selected==='under50'))
        contrast='<p class="reader-contrast">Count every eligible renter and '+(window.ATLAS_MEASURES.edgeShare(Math.round(api.share(all)))||Math.round(api.share(all))+' in 100')+' spent at least 30% of income on housing. Count only renters earning under $50,000 and it was '+(window.ATLAS_MEASURES.edgeShare(Math.round(api.share(lower)))||Math.round(api.share(lower))+' in 100')+'.</p>';
      const second=selected==='all'&&contrast?'under50':selected==='under50'&&contrast?'all':null;
      if(id==='rent-groups'&&selected==='all'&&contrast)contrast='<p class="reader-contrast">Both figures describe the same place and survey years. The second counts only lower-income renters.</p>';
      return contrast+api.render(p,selected)+(second?'<details class="comparison-source"><summary>Check the comparison group</summary>'+api.render(p,second)+'</details>':'');
    }
    return '';
  }
  window.ATLAS_READER_EVIDENCE={opening,scfReceipt};
})();
