export interface Measurement {date: string; weight: number; waist?: number; fat?: number}
export interface Measurements {entries: Measurement[]; target?: number}
export function localDay(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
}
export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + 'T12:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value;
}
const optionalPositive = (value: unknown) => value === undefined || (typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1000);
export function parseMeasurements(value: unknown): Measurements {
  const data = value as Measurements;
  if (!data || !optionalPositive(data.target) || !Array.isArray(data.entries) || data.entries.length > 20000 || !data.entries.every(e =>
    e && validDate(e.date) && typeof e.weight === 'number' && Number.isFinite(e.weight) && e.weight > 0 && e.weight <= 1000 &&
    optionalPositive(e.waist) && optionalPositive(e.fat) && (e.fat ?? 0) <= 100
  ) || new Set(data.entries.map(e => e.date)).size !== data.entries.length) throw new Error('身体记录格式无效');
  return {target:data.target,entries:data.entries.map(({date,weight,waist,fat})=>({date,weight,waist,fat})).sort((a,b)=>b.date.localeCompare(a.date))};
}
export function loadMeasurements(): Measurements | null {
  try { const raw = localStorage.getItem('fc.v1.measurements'); return raw === null ? {entries:[]} : parseMeasurements(JSON.parse(raw)); }
  catch { return null; }
}
