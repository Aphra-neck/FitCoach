import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { exerciseProgress, weekReport } from '../engine/progress';
import { KEYS, loadSettings, parseSettings } from '../engine/backup';
import type { RecordDay } from '../engine/workout';

export function WeekSummary({history,compact=false}:{history:RecordDay[];compact?:boolean}) {
  const {current,previous,from,to}=weekReport(history);
  return <section className="card weekly">
    <div className="row-between"><h2 className="inline"><BarChart3 size={18}/>{compact?'本周概览':'训练周报'}</h2><span className="muted small">周一至周日</span></div>
    <p className="muted small">{from} — {to}</p>
    <div className="week-stats">
      {[[current.days,'训练天'],[current.sets,'记录组'],[current.minutes,'分钟'],[current.volume,'负重 kg·次']].map(([n,label])=><div key={label}><strong>{n}</strong><span>{label}</span></div>)}
    </div>
    {!compact&&<>
      <p className="muted small">上周 {previous.days} 天 · {previous.sets} 组 · {previous.minutes} 分钟 · {previous.volume} kg·次</p>
      <p className="small">{!current.sets?'本周还没有已保存的训练。完成后会自动汇总。':`本周已保存 ${current.sessions} 次训练。${current.sets>=previous.sets&&previous.sets?'记录组数已达到上周水平。':'按计划安排下一次训练，同时留出恢复时间。'}`}</p>
      <p className="muted small">时长包含组间休息与暂离时间。负重总量按录入重量 × 次数相加，徒手和计时动作不计入，哑铃不额外乘二。不同器械之间不宜直接比较。</p>
    </>}
  </section>;
}
export default function TrainingStats({history}:{history:RecordDay[]}) {
  const [step,setStep]=useState(()=>loadSettings().loadStep);
  const [error,setError]=useState('');
  const records=exerciseProgress(history);
  return <>
    <WeekSummary history={history}/>
    <section className="card">
      <h2>训练建议设置</h2>
      <label className="settings-label">加重增量<select value={step} onChange={e=>{
        const loadStep=Number(e.target.value);
        try{localStorage.setItem(KEYS.settings,JSON.stringify({...parseSettings(JSON.parse(localStorage.getItem(KEYS.settings)??'{"loadStep":1}')),loadStep}));setStep(loadStep);setError('');}catch{setError('设置未保存，请检查本机存储。');}
      }}>{[0.25,0.5,1,1.25,2,2.5,5].map(n=><option key={n} value={n}>{n} kg</option>)}</select></label>
      <p className="muted small">按你使用的器械选择最小增量。哑铃按单只记重。建议只作记录参考，始终可以手动调整。</p>
      <p className="muted small">渐进规则采用次数与重量双进阶。连续两次达到当前组数和次数上限、各组剩余次数至少 2 且无疼痛时提供加重参考，单次增量不超过 10%。这属于保守的软件规则，不能判断真实动作质量。</p>
      {error&&<p className="hint" role="alert">{error}</p>}
    </section>
    <details className="card"><summary>动作进步记录</summary>
      {!records.length&&<p className="muted small">保存训练后可查看每个动作的历史最高记录。</p>}
      {records.map(m=><div className="set-line" key={m.id}><strong>{m.name}</strong><div>{m.kg>0?`${m.kg} kg × `:''}{m.count} {m.unit}</div><p className="muted small">{new Date(m.date).toLocaleDateString('zh-CN')} · 累计 {m.sets} 组</p>
        <details><summary className="muted small">查看该动作训练</summary>
          {history.filter(d=>d.ended<=Date.now()&&d.items.some(i=>i.id===m.id)).map(d=><p className="small" key={d.started}>{new Date(d.ended).toLocaleDateString('zh-CN')} · {d.sets.filter(s=>d.items[s.index].id===m.id).map(s=>`${s.kg?`${s.kg} kg × `:''}${s.count}${m.unit}`).join(' / ')}</p>)}
        </details>
      </div>)}
      <p className="muted small">最高记录优先比较录入重量，再比较次数或时长。此处不估算最大力量，不比较不同动作。</p>
    </details>
  </>;
}
