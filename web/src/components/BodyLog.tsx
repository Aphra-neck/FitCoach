import { useState, type FormEvent } from 'react';
import { Scale } from 'lucide-react';

const KEY = 'fc.v1.measurements';
import {loadMeasurements, localDay, parseMeasurements, type Measurement as Entry, type Measurements as Log} from '../engine/measurements';
import {bodyTrend} from '../engine/progress';
import {useBack} from '../engine/mobile';

function Trend({ entries }: { entries: Entry[] }) {
  const recent = entries.slice(0, 14).reverse();
  const weights = recent.map(e => e.weight);
  const min = Math.min(...weights), max = Math.max(...weights);
  const from = Date.parse(recent[0].date), to = Date.parse(entries[0].date);
  const points = recent.map(e => ({
    x: 5 + 290 * (Date.parse(e.date) - from) / Math.max(1, to - from),
    y: 34 - 26 * (e.weight - (max + min) / 2) / Math.max(1, (max - min) / 2),
  }));
  const diff = Math.round((entries[0].weight - entries[entries.length - 1].weight) * 10) / 10;
  return <>
    <div className="row-between small muted"><span>最近 {recent.length} 次体重</span><span>较首次 {diff > 0 ? '+' : ''}{diff} kg</span></div>
    <svg viewBox="0 0 300 68" className="weight-chart" role="img" aria-label={`体重趋势，最低 ${min} kg，最高 ${max} kg`}>
      <path d="M5 34H295" stroke="var(--line)" strokeDasharray="4 4" />
      <polyline fill="none" stroke="currentColor" strokeWidth="2" points={points.map(p => `${p.x},${p.y}`).join(' ')} />
      {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" fill="currentColor" />)}
    </svg>
    <div className="row-between small muted"><span>{recent[0].date} · {recent[0].weight} kg</span><span>{entries[0].date} · {entries[0].weight} kg</span></div>
  </>;
}

export default function BodyLog() {
  const [log, setLog] = useState(loadMeasurements);
  const [date, setDate] = useState('');
  const [deleting, setDeleting] = useState('');
  const [error, setError] = useState('');
  useBack(()=>{if(deleting){setDeleting('');return true;}if(date){setDate('');return true;}return false;});
  if (!log) return <div className="card warn">身体记录无法读取，为保护原始数据，已暂停写入。</div>;
  const { entries, target } = log;
  const today = localDay();
  const trend = bodyTrend(log);
  const latest = trend.latest;
  const editing = entries.find(e => e.date === date);

  function save(next: Log) {
    try {
      localStorage.setItem(KEY, JSON.stringify(parseMeasurements(next)));
      setLog(next);
      setDate('');
      setDeleting('');
      setError('');
    } catch { setError('未能保存身体记录，请检查本机存储空间并重试。'); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!date || date > localDay()) return;
    const form = new FormData(event.currentTarget);
    const optional = (name: string) => form.get(name) ? Number(form.get(name)) : undefined;
    const entry = { date, weight: Number(form.get('weight')), waist: optional('waist'), fat: optional('fat') };
    const next = [entry, ...entries.filter(e => e.date !== date)].sort((a,b) => b.date.localeCompare(a.date));
    save({ entries: next, target: optional('target') });
  }
  return <section className="card measures">
    <h2 className="inline"><Scale size={19} /> 体态与增重</h2>
    {latest ? <>
      <div className="row-between"><strong className="weight-now">{latest.weight} kg</strong>
        <span className="muted small">{target ? `目标 ${target} kg` : latest.date}</span></div>
      <p className="muted small">{latest.date} · 腰围 {latest.waist ? `${latest.waist} cm` : '未填'} · 体脂率 {latest.fat ? `${latest.fat}%` : '未填'}</p>
      {entries.filter(e=>e.date<=today).length > 1 && <Trend entries={entries.filter(e=>e.date<=today)} />}
    </> : <p className="muted small">记录体重、腰围和体脂率。保存两天的数据后，就可以查看体重趋势。</p>}
    {entries.length > 0 && <div className="body-insight">
      <strong>身体变化周报</strong>
      <p className="small">本周 {trend.count} 次测量{trend.current !== null ? ` · 均重 ${trend.current.toFixed(2)} kg` : ''}</p>
      <p className="small">{trend.delta === null ? '本周和上周各至少记录两天后，才显示周均体重变化。' : `较上周均重 ${trend.delta >= 0 ? '+' : ''}${trend.delta.toFixed(2)} kg。`}</p>
      {trend.waistDelta!==null&&<p className="small">腰围较首次 {trend.waistDelta>0?'+':''}{trend.waistDelta.toFixed(1)} cm</p>}
      {trend.fatDelta!==null&&<p className="small">体脂率较首次 {trend.fatDelta>0?'+':''}{trend.fatDelta.toFixed(1)} 个百分点</p>}
      <p className="muted small">单次变化无法区分肌肉、脂肪与水分。结合腰围、训练表现和持续记录观察，应用不会自动调整热量。体脂率来自手动填写。</p>
    </div>}
    {date ? <form onSubmit={submit}>
      <label>测量日期<input required type="date" max={today} value={date} onChange={e => setDate(e.target.value)} /></label>
      <div className="form-grid" key={date}>
        <label>体重（kg）<input name="weight" type="number" inputMode="decimal" step="0.1" min="0.1" required defaultValue={editing?.weight} /></label>
        <label>腰围（cm）<input name="waist" type="number" inputMode="decimal" step="0.1" min="0.1" placeholder="选填" defaultValue={editing?.waist} /></label>
        <label>体脂率（%）<input name="fat" type="number" inputMode="decimal" step="0.1" min="0.1" max="100" placeholder="选填" defaultValue={editing?.fat} /></label>
        <label>目标体重（kg）<input name="target" type="number" inputMode="decimal" step="0.1" min="0.1" placeholder="选填" defaultValue={target} /></label>
      </div>
      <p className="muted small">{editing && '保存将更新当天记录。'}仅用于追踪变化，饮食计算仍使用个人资料中的体重。</p>
      <div className="rec-row"><button className="btn primary">保存记录</button><button type="button" className="btn ghost" onClick={() => setDate('')}>取消</button></div>
    </form> : <button className="btn wide" onClick={() => {setDeleting(''); setDate(localDay());}}>
      {latest?.date === today ? '更新今日记录' : '记录身体数据'}
    </button>}
    {error && <p role="alert" className="hint">{error}</p>}
    {!!entries.length && !date && <details>
      <summary>查看记录（{entries.length}）</summary>
      {entries.map(e => <div key={e.date} className="measure-row">
        <strong>{e.date} · {e.weight} kg</strong>
        <div className="muted small">腰围 {e.waist ? `${e.waist} cm` : '—'} · 体脂率 {e.fat ? `${e.fat}%` : '—'}</div>
        {deleting === e.date ? <div className="rec-row">
          <button className="btn small danger" onClick={() => save({target, entries: entries.filter(item => item.date !== e.date)})}>确认删除</button>
          <button className="btn small" onClick={() => setDeleting('')}>取消</button>
        </div> : <div className="rec-row">
          <button className="btn small" onClick={() => {setDeleting(''); setDate(e.date);}}>修改</button>
          <button className="btn small ghost" onClick={() => setDeleting(e.date)}>删除</button>
        </div>}
      </div>)}
    </details>}
  </section>;
}
