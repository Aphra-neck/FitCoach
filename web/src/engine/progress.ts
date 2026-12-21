import type { Workout, RecordDay } from './workout';
import { localDay, type Measurements } from './measurements';

type Move = Workout['items'][number];
export function latestSets(item: Move, history: RecordDay[], now = Date.now()) {
  const days = history.filter(d => d.ended <= now).sort((a,b)=>b.ended-a.ended);
  const previous = days.find(d => d.sets.some(s => d.items[s.index]?.id === item.id));
  return previous?.sets.filter(s => previous.items[s.index]?.id === item.id) ?? [];
}
export function suggestLoad(item: Move, history: RecordDay[], step = 1, now = Date.now()) {
  const sessions = history.filter(d => d.ended <= now && d.sets.some(s=>d.items[s.index]?.id===item.id)).sort((a,b)=>b.ended-a.ended).slice(0,2);
  const sets = sessions.map(d=>d.sets.filter(s=>d.items[s.index]?.id===item.id));
  const kg = sets[0]?.[sets[0].length-1]?.kg ?? null;
  const hold = (reason:string) => ({kg,action:'hold' as const,reason});
  if (sets[0]?.some(s=>s.pain)) return {kg:null,action:'stop' as const,reason:'上次记录了疼痛。请停止这个动作，先评估原因，必要时咨询专业人员。'};
  if (kg === null) return hold('还没有这个动作的记录。先用能稳定控制的重量熟悉动作。');
  if (item.unit === '秒' || kg === 0) return hold('计时和徒手动作先保持动作控制，逐步完成目标时长或次数。');
  const range = item.target.match(/^(\d+)\s*[-–]\s*(\d+)$/);
  if (!range || sets.length < 2) return hold('先积累两次完整训练，在动作稳定的前提下逐步完成目标次数。');
  const upper = Number(range[2]);
  const ready = sets.every((entries,i) => {
    const old = sessions[i].items.find(m=>m.id===item.id);
    return old?.target === item.target && old.unit === item.unit && entries.length === item.sets && entries.every(s=>
      s.kg === kg && s.count >= upper && s.rir !== undefined && s.rir >= 2 && !s.pain);
  });
  if (!ready) return hold('保持重量，先完成目标次数。连续两次各组达上限、剩余次数至少 2 且无疼痛后再考虑加重。');
  if (!Number.isFinite(step) || step <= 0 || step / kg > 0.1) return hold('已达到次数目标，但当前增量超过原重量的 10%。可在我的中选择更小的增量。');
  return {kg:Math.round((kg+step)*100)/100,action:'increase' as const,reason:'连续两次同重量完成全部目标组，各组达到次数上限、剩余次数至少 2。可尝试一次小幅加重。'};
}

export function weekStart(now: number) {
  const date = new Date(now);date.setHours(0,0,0,0);date.setDate(date.getDate()-(date.getDay()+6)%7);return date;
}
export function weekReport(history: RecordDay[], now = Date.now()) {
  const from = weekStart(now), prior = new Date(from);prior.setDate(prior.getDate()-7);
  const summarize = (start:number,end:number) => {
    const days = history.filter(d=>d.ended>=start && d.ended<end && d.ended<=now);
    return {
      days:new Set(days.map(d=>localDay(new Date(d.ended)))).size,
      sessions:days.length,
      sets:days.reduce((n,d)=>n+d.sets.length,0),
      minutes:Math.round(days.reduce((n,d)=>n+Math.max(0,d.ended-d.started)/60000,0)),
      volume:Math.round(days.reduce((n,d)=>n+d.sets.reduce((s,e)=>s+(d.items[e.index].unit==='次'?e.kg*e.count:0),0),0)*10)/10,
    };
  };
  const next = new Date(from);next.setDate(next.getDate()+7);
  return {from:localDay(from),to:localDay(new Date(next.getTime()-1)),current:summarize(+from,+next),previous:summarize(+prior,+from)};
}
export function bodyTrend(log:Measurements, now = Date.now()) {
  const from=weekStart(now), previous=new Date(from); previous.setDate(previous.getDate()-7);
  const start=localDay(from), prior=localDay(previous), today=localDay(new Date(now));
  const entries = log.entries.filter(e=>e.date<=today).sort((a,b)=>b.date.localeCompare(a.date));
  const current=entries.filter(e=>e.date>=start), last=entries.filter(e=>e.date>=prior&&e.date<start);
  const mean=(group:typeof entries)=>group.length?group.reduce((n,e)=>n+e.weight,0)/group.length:null;
  const a=mean(current), b=mean(last);
  const difference=(key:'waist'|'fat')=>{
    const measured=entries.filter(e=>e[key]!==undefined);
    return measured.length>=2?Math.round((measured[0][key]!-measured[measured.length-1][key]!)*10)/10:null;
  };
  return {current:a,previous:b,count:current.length,previousCount:last.length,waistDelta:difference('waist'),fatDelta:difference('fat'),
    delta:current.length>=2&&last.length>=2?a!-b!:null,latest:entries[0]??null};
}

export function exerciseProgress(history:RecordDay[], now=Date.now()) {
  const records=new Map<string,{id:string;name:string;kg:number;count:number;unit:string;date:number;sets:number}>();
  for(const d of [...history].filter(d=>d.ended<=now).sort((a,b)=>a.ended-b.ended)) for(const s of d.sets) {
    const m=d.items[s.index], old=records.get(m.id);
    const best=!old||s.kg>old.kg||s.kg===old.kg&&s.count>old.count;
    records.set(m.id,{id:m.id,name:m.name,kg:best?s.kg:old.kg,count:best?s.count:old.count,unit:m.unit,date:best?d.ended:old.date,sets:(old?.sets??0)+1});
  }
  return [...records.values()].sort((a,b)=>b.date-a.date);
}
