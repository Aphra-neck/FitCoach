import { useMemo } from 'react';
import { MUSCLES } from '../data';
import { buildPlan } from '../engine/program';
import type { Profile } from '../types';

const GOAL_LABEL: Record<string, string> = {
  muscle_gain: '增肌增重',
  recomp: '体态重组',
  strength: '力量',
  fat_loss: '减脂',
  general: '一般体能',
};

function presetLabel(eq: string[]): string {
  if (eq.includes('barbell') || eq.includes('machine') || eq.includes('cable')) return '健身房';
  if (eq.includes('dumbbell')) return '哑铃（家用）';
  return '徒手';
}

interface Props {
  profile: Profile;
  onStart: (index:number)=>void;
  active: boolean;
  onChange: (p: Profile) => void;
}

export default function PlanPage({ profile, onChange, onStart, active }: Props) {
  const isBeginner = profile.tier === 'beginner';
  const canPlan = isBeginner || profile.muscles.length > 0;
  const plan = useMemo(() => (canPlan ? buildPlan(profile) : null), [profile, canPlan]);

  const toggleMuscle = (id: string) => {
    const has = profile.muscles.includes(id);
    onChange({
      ...profile,
      muscles: has ? profile.muscles.filter((m) => m !== id) : [...profile.muscles, id],
    });
  };

  const groups = Array.from(new Set(MUSCLES.map((m) => m.group)));

  return (
    <div className="page">
      <div className="card">
        <h2>训练计划</h2>
        <div className="summary-line">
          <span className="chip">{isBeginner ? '新手' : '中手'}</span>
          <span className="chip">{GOAL_LABEL[profile.goal]}</span>
          <span className="chip">每周 {profile.days} 天</span>
          <span className="chip">{presetLabel(profile.equipment)}</span>
        </div>
        <p className="muted small">
          {isBeginner
            ? '新手档按 7 大动作模式排全身计划：蹲 / 髋铰链 / 水平推 / 水平拉 / 垂直推 / 垂直拉 / 核心。'
            : '中手档按你选的部位做分化，下面挑部位，再生成计划。'}
        </p>
      </div>

      {!isBeginner && (
        <div className="card">
          <h3>目标部位</h3>
          {groups.map((g) => (
            <div className="muscle-row" key={g}>
              <span className="muscle-group">{g}</span>
              <div className="chips">
                {MUSCLES.filter((m) => m.group === g).map((m) => (
                  <button
                    key={m.id}
                    className={`chip clickable ${profile.muscles.includes(m.id) ? 'active' : ''}`}
                    onClick={() => toggleMuscle(m.id)}
                  >
                    {m.name_zh}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {profile.muscles.length === 0 && <p className="hint">至少选 1 个部位</p>}
        </div>
      )}

      {plan && (
        <>
          {plan.warnings.length > 0 && (
            <div className="card warn">
              {plan.warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          <div className="plan-head">
            <span>分化：{plan.templateName}</span>
            <span className="muted small">{plan.days.length} 个训练日</span>
          </div>

          <div className="day-grid">
            {plan.days.map((day, di) => (
              <div className="card day-card" key={di}>
                <div className="row-between"><div className="day-name">{day.name}</div>{!!day.items.length && <button className="btn small primary" onClick={()=>onStart(di)}>{active?'继续当前训练':'开始训练'}</button>}</div>
                <div className="items">
                  {day.items.map((it, ii) => (
                    <div className="item-row" key={ii}>
                      <div className="item-main">
                        <span className="item-name">{it.exercise.name_zh}</span>
                        <span className="item-spec">
                          {it.sets} × {it.reps} @RPE {it.rpe}
                        </span>
                      </div>
                      <span className="rest">休 {it.rest}s</span>
                    </div>
                  ))}
                  {day.items.length === 0 && <div className="muted small">今天没有匹配的动作</div>}
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <h3>{isBeginner ? '动作模式覆盖' : '每周组数覆盖'}</h3>
            {!isBeginner && (
              <p className="muted small">参考区间：每个肌群每周 10–18 组（直接组）</p>
            )}
            <div className="cov-list">
              {plan.coverage.map((c) => {
                const pct = isBeginner ? Math.min(100, c.sets * 8) : Math.min(100, (c.sets / 18) * 100);
                const low = !isBeginner && c.sets < 10;
                return (
                  <div className="cov-row" key={c.key}>
                    <span className="cov-name">{c.name}</span>
                    <div className="bar-bg">
                      <div className={`bar-fill ${low ? 'low' : ''}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="cov-val">
                      {c.sets} 组 <span className="muted">/ {c.target}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
