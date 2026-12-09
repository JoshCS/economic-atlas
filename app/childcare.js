(() => {
  'use strict';
  const data = window.ATLAS_CHILDCARE_DATA;
  const gradeNotes = new Map();
  const reasons = [
    'prices for another age group',
    'a price converted to a weekly rate',
    'statewide prices to estimate local prices',
    'prices at higher-priced centers to estimate the middle price',
    'prices from other years'
  ];


  const fills = ['another age group', null, 'statewide prices', 'higher-priced centers', 'other years'];

  const area = 'this county or its shared pricing area';



  function provenance(mask) {
    if (gradeNotes.has(mask)) return gradeNotes.get(mask);
    let grade, note, flag = null, filled = '', plain;
    if (mask === null) {
      grade = 'unknown';
      note = 'DOL published this price. The workbook does not identify all the steps behind it.';
      filled = 'steps not published';
      plain = 'The Labor Department published this price for ' + area + '. Its workbook does not list every step behind the price.';
    } else {
      flag = mask.toString(2).padStart(5, '0');
      if (mask === 0) {
        grade = 'survey';
        note = 'The price comes from a survey for this county or its shared pricing area.';
        plain = 'The price comes from a survey for ' + area + '.';
      } else if (flag === '01000') {
        grade = 'converted';
        note = 'The survey covers this county or its shared pricing area. DOL converted the price to a weekly rate.';
        filled = 'converted to a weekly rate';
        plain = 'The price comes from a survey for ' + area + '. The Labor Department converted it to a weekly rate.';
      } else {
        grade = 'estimated';
        const used = reasons.filter((_, index) => flag[index] === '1');
        const list = new Intl.ListFormat('en-US');
        note = 'DOL filled gaps in the age-band data using ' + list.format(used) + '.';
        filled = 'filled from ' + list.format(fills.filter((name, index) => name && flag[index] === '1'));
        if (filled === 'filled from ') filled = 'converted to a weekly rate';
        const sources = ['prices for another age group', null, 'statewide prices', 'prices at higher-priced centers', 'prices from other years'].filter((name, index) => name && flag[index] === '1');
        plain = 'The Labor Department estimated this price for ' + area + '. It used ' + list.format(sources) + '.';
      }
    }
    const result = {grade, note, flag, filled, plain};
    gradeNotes.set(mask, result);
    return result;
  }

  function unavailable(note) {
    return {value:null, grade:'unavailable', flag:null, note, filled:'', plain:''};
  }

  function read(placeOrFips, year, age) {
    const id = String(placeOrFips?.id ?? placeOrFips ?? '');
    if (!/^\d{4,5}$/.test(id) || id.endsWith('000') || (placeOrFips?.kind && placeOrFips.kind !== 'county')) {
      return unavailable('Choose a county to see the price of center-based care.');
    }
    const index = data.years.indexOf(Number(year));
    if (index < 0) return unavailable('DOL publishes this series for ' + data.years[0] + ' through ' + data.years.at(-1) + '.');
    if (age !== 'infant' && age !== 'preschool') return unavailable('Choose infant or preschool care.');
    const row = data.rows[id.padStart(5, '0')]?.[index];
    const column = age === 'infant' ? 0 : 2;
    if (!row || row[column] === null) return unavailable('DOL has no published price for this county, age group and year.');
    return {value:row[column], ...provenance(row[column + 1])};
  }

  window.ATLAS_CHILDCARE = {
    years:data.years, coverage:data.coverage, sourceUrl:data.source, methodUrl:data.methodUrl, read,
    method:'DOL combines median weekly prices for six-month age bands into infant and preschool prices. Tied rates use the higher price. A flag covers any matching age band. The figures describe center prices for one child before subsidies. Some counties share a pricing area.'
  };
})();
