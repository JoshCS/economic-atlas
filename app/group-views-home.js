(() => {
  'use strict';
  const GV = window.ATLAS_GROUP_VIEWS, M = () => window.ATLAS_MEASURES, P = () => window.ATLAS_PANEL;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const placeOf = id => !id || id === 'US' ? {id:'US', kind:'nation', name:'United States'} :
    {id, kind:String(id).length === 2 ? 'state' : 'county', name:window.ATLAS_SERIES?.places?.[id]?.name || M().pinPhrase({id, kind:String(id).length === 2 ? 'state' : 'county'}, 'name')};

  const account = (story, p, page) => P().accountFor(story, p, {...(page || {}), view:'story', story});
  const boxFor = (story, p, page, key) => (account(story, p, page)?.cards || []).find(c => c.view?.key === key) || null;




  function cutsFor(value, s, level) {
    const I = window.ATLAS_INVESTIGATIONS, ids = Object.keys(window.ATLAS_SERIES?.places || {});
    const states = ids.filter(id => id.length === 2), counties = ids.filter(id => id.length === 5);
    if (level === 'state') return I.quartileCuts(states.map(value));
    if (!s.place || s.place === 'US') return I.quartileCuts(counties.map(value));
    const st = String(s.place).slice(0, 2);
    return I.quartileCuts(counties.filter(id => id.startsWith(st)).map(value)) || I.quartileCuts(counties.map(value));
  }

  function register(story, {layer, words}) {
    GV.register(story, {
      opening:'opening',
      backLabel:'Select to return to the opening view',
      keyFor:card => card?.view?.key || null,
      valid:(p, key, page) => !!boxFor(story, p, page, key),

      layer,
      boxWords:key => words(key),

      evenLines:true,
      slug:key => key,
      fromSlug:text => /^[a-z0-9-]+$/.test(text) && text !== 'opening' ? text : null,
      adjust(items, s) {
        const box = boxFor(story, placeOf(s.place), s, s.groupView), map = box?.view?.map;
        const m = map && items.find(x => x.id === map.layer);
        if (!m) return;
        const {footer, ...fields} = map.fields(s);
        const level = fields.counties || (s.place && s.place !== 'US') ? 'county' : 'state';
        delete fields.counties;

        const cuts = fields.cuts || (fields.value ? cutsFor(fields.value, s, level) : null);


        const key = fields.legendFormat || fields.format || m.legendFormat || m.format;
        const rangeNote = cuts && key ? 'These color ranges are for the figure chosen in the panel. They run from under ' + key(cuts[0]) + ' to ' + key(cuts.at(-1)) + ' or more.' : null;
        Object.assign(m, {...fields, groupKey:s.groupView, caption:fields.title, ...(cuts ? {cuts, rangeNote} : {}),

          ...(footer ? {groupFooter:level => typeof footer === 'function' ? footer(level) : footer} : {})});
      },
      panel(p, page, tools) {
        const acc = account(story, p, page), box = (acc?.cards || []).find(c => c.view?.key === page.groupView);
        if (!box) return null;
        const v = box.view, where = box.comparisonPlace || p;

        const reason = acc.noFigure && acc.instead ? '<p class="answer gv-reason">' + esc(acc.answer.join(' ')) + '</p><h2 class="account-place">' + esc(acc.instead.heading) + '</h2>' : '';
        const src = (acc.noFigure ? acc.instead?.account?.source : acc.source) || '';
        const fig = v.figure ? tools.chart(v.figure, {title:v.figure.title}) : '';
        const notes = (v.notes || []).map(t => '<p class="context gv-note">' + esc(t) + '</p>').join('');
        const mapNote = v.mapNote ? '<p class="context gv-map-note">' + esc(v.mapNote) + '</p>' : '';
        const d = v.desk;
        const rows = d ? '<p class="gv-links"><button type="button" class="link-btn" data-desk="' + esc(d.desk) + '"' + (d.measure ? ' data-measure="' + esc(d.measure) + '"' : '') +
          (d.selection ? ' data-selection="' + esc(JSON.stringify(d.selection)) + '"' : '') + (where.id !== p.id ? ' data-place="' + esc(where.id) + '"' : '') + '>See the rows behind this number</button></p>' : '';
        const answerHtml = reason + '<p class="answer gv-answer">' + esc(v.answer.join(' ')) + '</p>' +
          (src ? '<p class="account-excluded account-source"><button type="button" class="link-btn" data-open-tab="sources">' + esc(src) + '</button></p>' : '') +
          notes + mapNote + rows + fig;
        const figTexts = v.figure ? [v.figure.title, v.figure.subtitle || '', ...(v.figure.labels || [])] : [];
        return {key:v.key, heading:v.heading, people:v.people, period:v.period, placeText:where.id !== p.id ? where.name : null, answerHtml, breakdownHtml:'',
          texts:[...(reason ? [...acc.answer, acc.instead.heading] : []), ...v.answer, src, v.mapNote || '', ...figTexts, ...(v.notes || [])].filter(Boolean),
          model:{key:v.key, answer:v.answer, place:where, card:{label:box.label, value:box.value}}};
      }
    });
  }


  const byPlace = () => ({open:'Show this figure on the map', shown:'Showing on the map'});
  const national = () => ({open:'Open this figure in the panel', shown:'Shown in the panel'});
  register('ownership-age', {layer:() => 'ownership-age', words:byPlace});
  register('living-with-parents', {layer:() => 'living-with-parents', words:key => /^wider-/.test(key) ? national() : byPlace()});
  register('buying', {layer:() => 'home-values', words:byPlace});
  register('housing-cost-history', {layer:() => 'housing-cost-history', words:key => key === 'rent-with-prices' ? national() : byPlace()});
  register('childcare-prices', {layer:() => 'childcare-prices', words:byPlace});
  register('local-fifth-means', {layer:key => /-month$/.test(key) ? 'local-fifth-means' : 'place-income-fifths', words:byPlace});
  register('spending-mix', {layer:() => 'local-rent-bands', words:national});
  register('home-entry', {layer:() => 'home-value-income', words:national});
  window.ATLAS_HOME_VIEWS = {placeOf, cutsFor};
})();
