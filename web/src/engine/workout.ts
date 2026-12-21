import type { PlanDay } from './program';

interface Move {
  id: string;
  name: string;
  target: string;
  unit: '次' | '秒';
  sets: number;
  rest: number;
}

export interface Entry {
  index: number;
  kg: number;
  count: number;
  rir?: number;
  pain?: boolean;
}

export interface Workout {
  name: string;
  started: number;
  items: Move[];
  index: number;
  sets: Entry[];
  restUntil: number;
}
export type RecordDay = Workout & { ended: number };
export type Journal = { active: Workout | null; history: RecordDay[] };

export function start(day: PlanDay, now: number): Workout {
  if (!day.items.length) throw new Error('当前训练日没有动作');
  const items = day.items.map(({ exercise, reps, sets, rest }): Move => ({
    id: exercise.id, name: exercise.name_zh, target: reps, sets, rest,
    unit: exercise.id === 'plank' ? '秒' : '次',
  }));
  return { name: day.name, started: now, items, index: 0, sets: [], restUntil: 0 };
}

export function remaining(w: Workout, now: number) {
  return Math.max(0, Math.ceil((w.restUntil - now) / 1000));
}

export function validSet(kg: number, count: number) {
  return Number.isFinite(kg) && kg >= 0 && Number.isSafeInteger(count) && count > 0;
}

export function logSet(w: Workout, kg: number, count: number, now: number, feedback: {rir?:number;pain?:boolean} = {}): Workout {
  if ((feedback.rir !== undefined && (!Number.isInteger(feedback.rir) || feedback.rir < 0 || feedback.rir > 5)) ||
      (feedback.pain !== undefined && typeof feedback.pain !== 'boolean')) throw new Error('剩余次数无效');
  const item = w.items[w.index];
  if (!item || remaining(w, now) || !validSet(kg, count)) throw new Error('当前无法记录这组');
  const sets = [...w.sets, { index: w.index, kg, count, ...feedback }];
  const done = sets.filter(s => s.index === w.index).length === item.sets;
  const index = w.index + Number(done);
  return { ...w, index, sets, restUntil: index < w.items.length ? now + item.rest * 1000 : 0 };
}

export function undo(w: Workout): Workout {
  const last = w.sets[w.sets.length - 1];
  return last ? { ...w, index: last.index, restUntil: 0, sets: w.sets.slice(0,-1) } : w;
}

export function finish(w: Workout, ended: number): RecordDay | null {
  return w.sets.length ? { ...w, ended, restUntil: 0 } : null;
}

export function nextDay(days: PlanDay[], history: RecordDay[]) {
  const last = days.findIndex(d => d.name === history[0]?.name);
  for (let i = 1; i <= days.length; i++) {
    const index = (last + i) % days.length;
    if (days[index].items.length) return index;
  }
  return -1;
}

export function readJournal(raw: string | null): Journal {
  if (raw === null) return { active: null, history: [] };
  const data: Journal = JSON.parse(raw);
  function valid(w: Workout) {
    return !!w && typeof w.name === 'string' && w.name.length <= 200 && Number.isFinite(w.started) && w.started >= 0 &&
      Number.isFinite(w.restUntil) && w.restUntil >= 0 &&
      Array.isArray(w.items) && w.items.length > 0 && w.items.length <= 100 && w.items.every(m =>
        m && typeof m.id === 'string' && m.id.length <= 100 && typeof m.name === 'string' && m.name.length <= 200 &&
        typeof m.target === 'string' && m.target.length <= 100 && ['次','秒'].includes(m.unit) &&
        Number.isSafeInteger(m.sets) && m.sets > 0 && m.sets <= 100 && Number.isFinite(m.rest) && m.rest >= 0 && m.rest <= 3600) &&
      Number.isInteger(w.index) && w.index >= 0 && w.index <= w.items.length &&
      Array.isArray(w.sets) && w.sets.length <= 10000 && w.sets.every(s =>
        s && Number.isInteger(s.index) && w.items[s.index] && validSet(s.kg,s.count) &&
        (s.rir === undefined || Number.isInteger(s.rir) && s.rir >= 0 && s.rir <= 5) &&
        (s.pain === undefined || typeof s.pain === 'boolean')) &&
      w.items.every((m,i)=>{const count=w.sets.filter(s=>s.index===i).length;return i<w.index?count===m.sets:i===w.index?count<m.sets:count===0;});
  }
  if (!data || (data.active !== null && !valid(data.active)) || !Array.isArray(data.history) || data.history.length > 10000 ||
      !data.history.every(w => valid(w) && Number.isFinite(w.ended) && w.ended >= w.started)) throw new Error('无法读取训练记录');
  return data;
}
