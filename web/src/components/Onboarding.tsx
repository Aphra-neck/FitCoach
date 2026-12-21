import { useState } from 'react';
import { DEFAULT_PROFILE } from '../store';
import { EQUIPMENT_PRESETS } from '../data';
import type { Goal, Profile, Sex, Tier } from '../types';

const GOALS: { v: Goal; label: string }[] = [
  { v: 'muscle_gain', label: '增肌增重（增加围度）' },
  { v: 'recomp', label: '体态重组（增肌减脂同步）' },
  { v: 'strength', label: '力量' },
  { v: 'fat_loss', label: '减脂' },
  { v: 'general', label: '一般体能' },
];

const ACTIVITIES: { v: number; label: string }[] = [
  { v: 1.2, label: '久坐（几乎不运动）' },
  { v: 1.375, label: '轻活动（每周 1-3 次）' },
  { v: 1.55, label: '中等活动（每周 3-5 次）' },
  { v: 1.725, label: '高活动（每周 6-7 次）' },
];

const PRESETS: { key: 'gym' | 'home_db' | 'body'; label: string; desc: string }[] = [
  { key: 'gym', label: '健身房', desc: '杠铃 / 器械 / 绳索都有' },
  { key: 'home_db', label: '哑铃（家用）', desc: '哑铃 + 凳子 + 单杠' },
  { key: 'body', label: '徒手', desc: '不需要器械' },
];

function detectPreset(eq: string[]): 'gym' | 'home_db' | 'body' {
  if (eq.includes('barbell') || eq.includes('machine') || eq.includes('cable')) return 'gym';
  if (eq.includes('dumbbell')) return 'home_db';
  return 'body';
}

interface Props {
  initial?: Profile | null;
  onDone: (p: Profile) => void;
  onCancel?: () => void;
}

export default function Onboarding({ initial, onDone, onCancel }: Props) {
  const base = initial ?? DEFAULT_PROFILE;
  const [tier, setTier] = useState<Tier | null>(initial ? initial.tier : null);
  const [sex, setSex] = useState<Sex>(base.sex);
  const [age, setAge] = useState(base.age);
  const [height, setHeight] = useState(base.height);
  const [weight, setWeight] = useState(base.weight);
  const [activity, setActivity] = useState(base.activity);
  const [goal, setGoal] = useState<Goal>(base.goal);
  const [days, setDays] = useState(base.days);
  const [preset, setPreset] = useState<'gym' | 'home_db' | 'body'>(detectPreset(base.equipment));
  const [meals, setMeals] = useState(base.meals);
  const [muscles] = useState(base.muscles);

  const submit = () => {
    if (!tier) return;
    onDone({
      tier,
      sex,
      age: Number(age) || 20,
      height: Number(height) || 175,
      weight: Number(weight) || 70,
      activity,
      goal,
      days: Number(days) || 3,
      equipment: EQUIPMENT_PRESETS[preset],
      muscles,
      meals: Number(meals) || 3,
    });
  };

  return (
    <div className="onb">
      <div className="onb-head">
        <div className="brand big">FitCoach</div>
        <p className="muted">训练计划 · 饮食搭配 · 动作纠错。先选你的档位。</p>
      </div>

      <div className="tier-grid">
        <button
          className={`tier-card ${tier === 'beginner' ? 'selected' : ''}`}
          onClick={() => setTier('beginner')}
        >
          <div className="tier-name">新手</div>
          <div className="tier-desc">练 0–6 个月，动作模式还没打牢</div>
          <div className="tier-feat">全身 2–3 次/周 · 不选部位 · 7 大动作模式</div>
        </button>
        <button
          className={`tier-card ${tier === 'intermediate' ? 'selected' : ''}`}
          onClick={() => setTier('intermediate')}
        >
          <div className="tier-name">中手</div>
          <div className="tier-desc">有半年以上基础，要按部位系统化</div>
          <div className="tier-feat">选部位分化 · 周组数覆盖 · 细节纠错</div>
        </button>
      </div>

      <div className="card">
        <h3>身体数据</h3>
        <div className="form-grid">
          <label>
            性别
            <select value={sex} onChange={(e) => setSex(e.target.value as Sex)}>
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </label>
          <label>
            年龄
            <input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} />
          </label>
          <label>
            身高 cm
            <input type="number" value={height} onChange={(e) => setHeight(Number(e.target.value))} />
          </label>
          <label>
            体重 kg
            <input type="number" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          </label>
          <label>
            活动量
            <select value={activity} onChange={(e) => setActivity(Number(e.target.value))}>
              {ACTIVITIES.map((a) => (
                <option key={a.v} value={a.v}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            训练目标
            <select value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
              {GOALS.map((g) => (
                <option key={g.v} value={g.v}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            每周训练天数
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>
                  {d} 天
                </option>
              ))}
            </select>
          </label>
          <label>
            每天几餐
            <select value={meals} onChange={(e) => setMeals(Number(e.target.value))}>
              <option value={3}>3 餐</option>
              <option value={2}>2 餐</option>
            </select>
          </label>
        </div>
      </div>

      <div className="card">
        <h3>器械条件</h3>
        <div className="preset-grid">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              className={`preset-card ${preset === p.key ? 'selected' : ''}`}
              onClick={() => setPreset(p.key)}
            >
              <div className="preset-name">{p.label}</div>
              <div className="preset-desc">{p.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="onb-actions">
        {onCancel && (
          <button className="btn ghost" onClick={onCancel}>
            取消
          </button>
        )}
        <button className="btn primary" disabled={!tier} onClick={submit}>
          {onCancel ? '保存' : '开始'}
        </button>
      </div>
      {!tier && <p className="hint">先选「新手」或「中手」</p>}
    </div>
  );
}
