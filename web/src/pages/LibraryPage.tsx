import { Guide, motions } from '../components/Demo';
import { useState } from 'react';
import { EQUIPMENT_LABELS, EXERCISES, muscleName, exerciseName } from '../data';
import type { Profile } from '../types';

const EP_LABEL: Record<string, string> = {
  b1: '新手·训练框架',
  b2: '新手·饮食底表',
  b3: '新手·饮食全解',
  i1: '中手·关节活动',
  i2: '中手·练胸',
  i3: '中手·练肩',
  i4: '中手·练背',
  i5: '中手·练臂&腹',
};

const fmtTime = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

export default function LibraryPage({ profile, analyze }: { profile: Profile; analyze:(id:string)=>void }) {
  const [q, setQ] = useState('');
  const [onlyTier, setOnlyTier] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  const [animated,setAnimated]=useState(false);
  const kw = q.trim();
  const list = EXERCISES.filter((e) => {
    if (animated && !motions.has(e.id)) return false;
    if (onlyTier && !e.tiers.includes(profile.tier)) return false;
    if (!kw) return true;
    return e.name_zh.includes(kw) || e.primary.some((m) => muscleName(m).includes(kw));
  });

  return (
    <div className="page">
      <div className="card">
        <div className="row-between">
          <h2>动作库</h2>
          <button
            className={`chip clickable ${onlyTier ? 'active' : ''}`}
            onClick={() => setOnlyTier((v) => !v)}
          >
            {onlyTier ? `只看${profile.tier === 'beginner' ? '新手' : '中手'}档` : '全部动作'}
          </button>
        </div>
        <input
          className="search"
          placeholder="搜动作名或肌群，例如：卧推 / 胸 / 二头"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="row-between"><span className="muted small">共 {list.length} 个动作</span><button className={`chip clickable ${animated?'active':''}`} aria-pressed={animated} onClick={()=>setAnimated(!animated)}>3D 演示</button></div>
      </div>

      <div className="lib-list">
        {list.map((e) => {
          const open = openId === e.id;
          return (
            <div className={`card lib-card ${open ? 'open' : ''}`} key={e.id}>
              <button className="lib-head" onClick={() => setOpenId(open ? null : e.id)}>
                <div>
                  <div className="lib-name">{e.name_zh} {motions.has(e.id) && <small className="tag">3D</small>}</div>
                  <div className="lib-sub">
                    {e.primary.map(muscleName).join(' / ')}
                    {e.secondary.length > 0 && (
                      <span className="muted"> · 次：{e.secondary.map(muscleName).join(' / ')}</span>
                    )}
                  </div>
                </div>
                <div className="lib-meta">
                  <span className="chip tiny">{EQUIPMENT_LABELS[e.equipment[0]] ?? e.equipment[0]}</span>
                  <span className="muted small">难度 {e.difficulty}/3</span>
                </div>
              </button>
              {open && (
                <div className="lib-body">
                  <Guide id={e.id} tier={profile.tier} analyze={analyze}/>
                  {e.alternatives.length > 0 && (
                    <div className="lib-block">
                      <b>替换动作</b>
                      <div className="muted small">{e.alternatives.map(exerciseName).join(' / ')}</div>
                    </div>
                  )}
                  <div className="lib-block">
                    <b>器械</b>
                    <div className="muted small">
                      {e.equipment.map((x) => EQUIPMENT_LABELS[x] ?? x).join(' / ')}
                    </div>
                  </div>
                  {e.source && (
                    <div className="lib-block">
                      <b>视频出处</b>
                      <div className="muted small">
                        {EP_LABEL[e.source.ep] ?? e.source.ep} · {fmtTime(e.source.t)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
