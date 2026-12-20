'use strict';

// Input must come from takeoff-library.validateRecords. Choose the latest
// revision before filtering so an unfinished revision never revives an old one.
function exactRebarSources(records) {
 const latest = new Map();
 for (const record of records) {
  if (!latest.has(record.id) || record.revision > latest.get(record.id).revision)
   latest.set(record.id, record);
 }
 const sources = [];
 for (const r of latest.values()) {
  const w = r.workbook;
  if (r.kind !== 'exact' || r.summaryPending || !w.dmProjectRef) continue;
  const rows = r.summary.filter(s => s.kg > 0).map(s => ({
   kind: 'net', label: 'وزن خالص میلگرد T' + s.diameter, unit: 'kg', value: s.kg
  }));
  if (!rows.length) continue;
  sources.push({
   id: 'rebar:' + r.id, revision: r.revision, project: w.project,
   dmProjectRef: {...w.dmProjectRef}, description: w.title, space: w.location, rows
  });
 }
 return sources;
}

module.exports = {exactRebarSources};
