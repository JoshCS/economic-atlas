(function () {
  const MIN_RECORDS = 100;
  const MAX_SHARE_MOE = 10;
  const ROSE = 'rose', FELL = 'fell', UNCLEAR = 'no clear change';
  const shareUsable = (records, moe) => records != null && moe != null && records >= MIN_RECORDS && moe <= MAX_SHARE_MOE;
  const changeReal = (change, moe) => change != null && moe != null && Math.abs(change) > moe;
  const sign = x => (x == null || x === 0 ? 0 : (x > 0 ? 1 : -1));
  function groupOutcome(recordsA, moeA, recordsB, moeB, change, changeMoe, robustChange) {
    if (!(shareUsable(recordsA, moeA) && shareUsable(recordsB, moeB))) return UNCLEAR;
    if (!changeReal(change, changeMoe)) return UNCLEAR;
    if (sign(robustChange) !== sign(change)) return UNCLEAR;
    return change > 0 ? ROSE : FELL;
  }
  const medianGapUsable = (gap, moe) => changeReal(gap, moe);
  const mixUsable = (mix, moe) => changeReal(mix, moe);
  function inEvery100(x) {
    if (x == null) return null;
    if (x === 0) return 0;
    const n = Math.floor(Math.abs(x) + 0.5);
    return n === 0 ? 0 : (x > 0 ? n : -n);
  }
   
  function areaOutcome(area, group) {
    const a = area.p[0].groups[group], b = area.p[1].groups[group], c = area.change[group], r = area.robust[group];
    return groupOutcome(a[0], a[4], b[0], b[4], c[2], c[3], r[3]);
  }
  const api = {MIN_RECORDS, MAX_SHARE_MOE, ROSE, FELL, UNCLEAR, shareUsable, changeReal, sign, groupOutcome,
               medianGapUsable, mixUsable, inEvery100, areaOutcome};
  if (typeof window !== 'undefined') window.ATLAS_RENTER_GROUP_RULES = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
