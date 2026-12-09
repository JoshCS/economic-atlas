(() => {
  'use strict';
  const groups = {
    mixed: 'States and counties', county: 'Counties', state: 'States',
    regional: 'Census regions', national: 'U.S. context'
  };
  const palette = ['#4c8085', '#82a7a0', '#d3cfac', '#d9ac73', '#b86e49'];
  const missing = '#58646a';
  const uncertain = '#a49cae';
  const uncertainLabel = 'Change within survey uncertainty';
  const byId = id => document.getElementById(id);

  function classify(measure) {
    const cuts = measure.cuts || [];
    const colors = cuts.length ? Array.from({length: cuts.length + 1}, (_, i) =>
      palette[Math.round(i * (palette.length - 1) / cuts.length)]
    ) : [palette[1]];
    if (measure.indeterminate) colors.push(uncertain);
    colors.push(missing);
    return {
      scope: measure.scope, colors,
      band(id) {
        const n = measure.value?.(id);
        if (!Number.isFinite(n)) return colors.length - 1;
        if (measure.indeterminate?.(id)) return colors.length - 2;
        const index = cuts.findIndex(limit => n < limit);
        return index < 0 ? cuts.length : index;
      }
    };
  }

  function createAtlasMapLayers({measures, globe, onChange, onDesk}) {
    const options = new Map();
    const select = byId('map-layer');
    const panel = byId('layer-details');
    const legend = byId('map-legend');
    const table = byId('layer-table');
    const stat = byId('location-stat');
    const announcement = byId('layer-reading');
    const scopeText = byId('layer-scope');
    const note = byId('layer-note');
    const mappedValue = byId('mapped-place-value');
    let current, selectedPlace, selectedTopic, shownLabel = '', shownFooter = '', showingCounties=false;

    const footerWords = m => m?.footer ? m.footer('state') + '|' + m.footer('county') : '';
    function setMeasures(nextMeasures) {
      const previousId = select.value, previousDisplay = current?.id || previousId;
      options.clear();
      select.replaceChildren(new Option('Base map', ''));


      const titleOf = item => item.group || groups[item.scope];
      for (const measure of nextMeasures) options.set(measure.id, measure);
      const own = [...new Set(nextMeasures.filter(item => item.group).map(item => item.group))], first = window.ATLAS_MAP_DEFAULTS?.RELATED;
      const titles = [...own.filter(title => title === first), ...Object.values(groups), ...own.filter(title => title !== first)];
      for (const title of titles.filter(title => title !== groups.national)) {
        const group = document.createElement('optgroup');
        group.label = title;
        for (const measure of nextMeasures.filter(item => titleOf(item) === title)) group.append(new Option(measure.title, measure.id));
        if (group.childElementCount) select.append(group);
      }
      current = null;
      if (selectedPlace) update(previousId, selectedPlace, previousDisplay);
    }
    select.addEventListener('change', () => onChange(select.value));
    byId('browse-tables').addEventListener('click', () => onDesk(''));
    table.addEventListener('click', () => { if (current?.desk) onDesk(current.mapTable || current.desk, current); });
    legend.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !legend.open) return;
      legend.open = false;
      legend.querySelector('summary').focus();
      event.stopPropagation();
    });
    document.addEventListener('pointerdown', event => {
      if (legend.open && !legend.contains(event.target)) legend.open = false;
    });
    legend.addEventListener('focusout', event => {
      if (!legend.contains(event.relatedTarget)) legend.open = false;
    });



    function geography(measure, place) {
      const facts = window.ATLAS_MEASURES, unit = facts.resolve(measure.measure, place, measure.selection);
      const stateLevel = ['state', 'regional'].includes(measure.scope) || (measure.scope === 'mixed' && place.kind === 'state');
      const id = measure.scope === 'national' || place.kind === 'nation' ? 'US' : stateLevel ? place.id.slice(0, 2) : place.id;

      const parts = unit?.parts ? facts.placePhrase(measure.measure, place, measure.selection, 'card') : '';
      const name = !unit || parts ? facts.pinPhrase(place, 'name') : facts.placePhrase(measure.measure, place, measure.selection, 'map');
      return {id, name, own:!!unit?.sameAsPin, parts};
    }
    function observation(measure, place) {
      if (measure.reading) return {text:measure.reading, coveredByScope:measure.id.startsWith('cpi-')};
      const geo = geography(measure, place);
      if (measure.scope === 'county' && place.kind !== 'county') return {text:'Select a county to see its value.'};

      const shaded = measure.value?.(geo.id), value = Number.isFinite(shaded) || geo.own ? shaded : measure.areaValue?.(place) ?? shaded;
      if (Number.isFinite(value)) {
        const formatted = measure.format(value);
        const uncertain = measure.indeterminate?.(geo.id);

        const qualifier = measure.qualifier?.(geo.id) || '';



        return {
          text:geo.name + ' · ' + (measure.readingLabel ? measure.readingLabel + ' ' : '') + formatted + (geo.parts ? ' · ' + geo.parts : '') + (qualifier ? ' · ' + qualifier : '') + (uncertain ? ' · ' + uncertainLabel : ''),
          headline:!geo.parts && !uncertain ? formatted : '', qualified:!!qualifier
        };
      }
      if (measure.scope === 'national') return {text:'Explore the U.S. figures in the data table.', coveredByScope:true};
      if (place.kind === 'nation' && measure.scope !== 'mixed') return {
        text:'Select a state to see ' + (measure.scope === 'regional' ? 'its regional value.' : 'its value.')
      };

      return {text:geo.name + ' · ' + (measure.unavailable?.(geo.id) || window.ATLAS_FRAMES.noDataWords(measure, geo.id))};
    }
    function updateLegend(measure, renderer) {
      legend.open = false;
      legend.hidden = !measure || measure.scope === 'national';
      if (legend.hidden) return;
      const cuts = measure.cuts || [];
      const limits = cuts.map(n => (measure.legendFormat || measure.format)(n));
      const labels = limits.length ? [
        'Under ' + limits[0],
        ...limits.slice(1).map((limit, i) => limits[i] + ' to under ' + limit),
        limits.at(-1) + ' or more'
      ] : ['Available'];
      const bandCount = labels.length;
      const stops = labels.map((_, i) => renderer.colors[i] + ' ' +
        (100*i/bandCount) + '% ' + (100*(i+1)/bandCount) + '%');
      const ramp = legend.querySelector('.legend-ramp');
      ramp.style.background = bandCount > 1 ? 'linear-gradient(to right, ' + stops.join(', ') + ')' : renderer.colors[0];



      ramp.querySelectorAll('.legend-mid').forEach(e => e.remove());
      limits.slice(1, -1).forEach((limit, k) => {
        const mid = document.createElement('span');
        mid.className = 'legend-mid';
        mid.textContent = String(limit).split(' ')[0];

        mid.style.left = (100 * (k + 2) / bandCount) + '%';
        ramp.append(mid);
      });

      legend.querySelector('.legend-low').textContent = limits.length ? labels[0] : 'Available';
      legend.querySelector('.legend-high').textContent = limits.length ? labels[bandCount - 1] : '';
      if (measure.indeterminate) labels.push(uncertainLabel);

      const blank = window.ATLAS_FRAMES?.noData(measure);
      if (measure.missingLabel || !blank || blank.count) labels.push(measure.missingLabel || blank?.label || 'No reliable estimate');
      const key = legend.querySelector('.legend-key');
      key.replaceChildren();
      labels.forEach((label, i) => {
        const item = document.createElement('li');
        const chip = document.createElement('i');
        chip.setAttribute('aria-hidden', 'true');
        chip.style.backgroundColor = renderer.colors[i];
        item.append(chip, label);
        key.append(item);
      });

      for (const text of [...(measure.unitNote ? [measure.unitNote] : []), ...(blank?.notes || []), ...(measure.rangeNote ? [measure.rangeNote] : [])]) {
        const item = document.createElement('li');
        item.className = 'legend-note';
        item.textContent = text;
        key.append(item);
      }
      legend.querySelector('summary').title = measure.rangeNote ? 'Map color ranges. ' + measure.rangeNote : 'Map color ranges';
    }
    function showMapGeography(measure, displayId, priceOverlay, place, observed) {
      const mixed=measure?.scope==='mixed';
      const mapped=mixed?(showingCounties?'county':'state'):measure?.scope;

      mappedValue.hidden=true;
      if(!mappedValue.hidden){
        const scope=mixed && ((place.kind!=='nation' && place.kind!==mapped) || (place.kind==='nation' && showingCounties))
          ? ({nation:'U.S.',state:'State',county:'County'}[place.kind]+' ') : '';
        const caption=measure.caption||measure.title;
        mappedValue.textContent=(scope?scope+caption[0].toLowerCase()+caption.slice(1):caption)+' '+observed.headline;
      }else mappedValue.textContent='';
      scopeText.hidden=!measure;
      if(!measure){scopeText.textContent='';return;}
      const scope=mixed&&!measure.scopeLabel?(showingCounties?'Counties shaded':'States shaded'):measure.scopeLabel||groups[measure.scope];


      const text=measure.footer?measure.footer(mapped):[scope,measure.scope==='national'&&measure.period?'Map data: '+measure.period:measure.period].filter(Boolean).join(' · ');
      if(scopeText.textContent!==text)scopeText.textContent=text;
    }
    function update(id, place, displayId=id) {
      const measure = options.get(displayId);
      select.value = [...select.options].some(option => option.value === id) ? id : '';

      if (measure === current && selectedPlace?.id === place.id && selectedTopic===id && shownLabel === (measure?.readingLabel || '') && shownFooter === footerWords(measure)) return;
      shownLabel = measure?.readingLabel || ''; shownFooter = footerWords(measure);
      if (current !== measure) {
        panel.hidden = false;
        const renderer = measure ? classify(measure) : null;
        updateLegend(measure, renderer);
        table.hidden = !measure?.desk;
        if (measure) {
          if(measure.scope==='mixed'){
            renderer.setCountyDisplay=shown=>{
              if(showingCounties===shown)return;
              showingCounties=shown;
              if(current===measure && selectedPlace)showMapGeography(measure,displayId,selectedTopic!==displayId,selectedPlace,observation(measure,selectedPlace));
            };
          }
          renderer.tooltip = hovered => {
            if (measure.scope === 'national') return hovered.name + ' · ' + (measure.scopeLabel || 'U.S. context');
            if (measure.scope === 'county' && hovered.kind !== 'county') return hovered.name + ' · Select to explore counties';
            return observation(measure, hovered).text;
          };
          globe?.setLayer(renderer);
        } else globe?.setLayer(null);
      }
      current = measure;
      selectedPlace = place;
      selectedTopic = id;
      const priceOverlay = id!==displayId;
      const observed = measure ? observation(measure, place) : {};


      const statValue = observed.headline || '';
      if (statValue && measure?.readingLabel) {
        const label = document.createElement('span');
        label.className = 'stat-label';
        label.textContent = measure.readingLabel;


        stat.replaceChildren(label, ' ' + (measure.secondary ? statValue.replace(/^\+/, 'up ').replace(/^[-−]/, 'down ') : statValue));
      } else stat.textContent = statValue;
      stat.classList.toggle('secondary', !!(statValue && measure?.secondary));
      stat.parentElement?.classList.toggle('has-secondary', !!(statValue && measure?.secondary));
      stat.parentElement?.classList.toggle('has-stat', !!statValue);
      stat.hidden = !stat.textContent;
      showMapGeography(measure,displayId,priceOverlay,place,observed);

      const overlayPay = priceOverlay && displayId==='local-pay';

      note.textContent = measure?.footer ? '' : overlayPay ? (measure.note || '').split(' · ')[0] : measure?.note || '';
      note.hidden = !note.textContent || (overlayPay && note.textContent==='All earners');
      announcement.textContent = observed.text || '';
      announcement.hidden = !observed.text;



      announcement.classList.toggle('sr-only', (!!observed.headline && !observed.qualified) || !!observed.coveredByScope);

      scopeText.parentElement.title = [scopeText.textContent, observed.text, note.hidden ? '' : note.textContent].filter(Boolean).join(' · ');
    }
    setMeasures(measures);
    return {update, setMeasures};
  }
  window.createAtlasMapLayers = createAtlasMapLayers;
})();
