import { useMemo, useState } from 'react';
import { buildMeals, computeTargets } from '../engine/nutrition';
import type { Profile } from '../types';

const STATE_LABEL: Record<string, string> = {
  raw: '生重',
  dry: '干重',
  cooked: '熟重',
  liquid: 'ml',
};

interface Props {
  profile: Profile;
  onChange: (p: Profile) => void;
}

export default function DietPage({ profile, onChange }: Props) {
  const targets = useMemo(() => computeTargets(profile), [profile]);
  const [seed, setSeed] = useState(0);
  const meals = useMemo(() => buildMeals(profile, targets, seed), [profile, targets, seed]);

  const total = meals.reduce(
    (a, m) => ({
      kcal: a.kcal + m.kcal,
      protein: a.protein + m.protein,
      carb: a.carb + m.carb,
      fat: a.fat + m.fat,
    }),
    { kcal: 0, protein: 0, carb: 0, fat: 0 },
  );
  const kcalDiff = targets.kcal > 0 ? Math.round(((total.kcal - targets.kcal) / targets.kcal) * 100) : 0;

  return (
    <div className="page">
      <div className="card">
        <div className="row-between">
          <h2>饮食搭配</h2>
          <div className="seg">
            {[3, 2].map((n) => (
              <button
                key={n}
                className={`seg-btn ${profile.meals === n ? 'active' : ''}`}
                onClick={() => onChange({ ...profile, meals: n })}
              >
                {n} 餐
              </button>
            ))}
          </div>
        </div>
        <div className="stat-grid">
          <div className="stat">
            <div className="stat-label">基础代谢</div>
            <div className="stat-val">{targets.bmr}</div>
            <div className="stat-unit">kcal</div>
          </div>
          <div className="stat">
            <div className="stat-label">每日消耗 TDEE</div>
            <div className="stat-val">{targets.tdee}</div>
            <div className="stat-unit">kcal</div>
          </div>
          <div className="stat accent">
            <div className="stat-label">目标热量</div>
            <div className="stat-val">{targets.kcal}</div>
            <div className="stat-unit">kcal</div>
          </div>
          <div className="stat">
            <div className="stat-label">蛋白 / 脂肪 / 碳水</div>
            <div className="stat-val small-val">
              {targets.protein} / {targets.fat} / {targets.carb}
            </div>
            <div className="stat-unit">g / 天</div>
          </div>
        </div>
        <p className="muted small">
          蛋白 1.8 g/kg · 脂肪 0.9 g/kg · 剩余给碳水
          {profile.goal === 'muscle_gain' && ' · 增肌 +12% 热量'}
          {profile.goal === 'fat_loss' && ' · 减脂 −18% 热量'}
        </p>
      </div>

      <div className="row-between meal-bar">
        <h3>今日餐单</h3>
        <button className="btn ghost small" onClick={() => setSeed((s) => s + 1)}>
          换一套
        </button>
      </div>

      {meals.map((m) => (
        <div className="card meal-card" key={m.name}>
          <div className="meal-head">
            <span className="meal-name">{m.name}</span>
            <span className="meal-macro">
              {m.kcal} kcal · 蛋白 {m.protein}g
            </span>
          </div>
          <table className="tbl">
            <thead>
              <tr>
                <th>食物</th>
                <th>份量</th>
                <th>热量</th>
                <th>蛋白</th>
                <th>碳水</th>
                <th>脂肪</th>
              </tr>
            </thead>
            <tbody>
              {m.items.map((it, i) => (
                <tr key={i}>
                  <td>{it.food.name_zh}</td>
                  <td>
                    {it.grams} g
                    <span className="unit-tag">{STATE_LABEL[it.food.state ?? 'raw'] ?? ''}</span>
                  </td>
                  <td>{it.kcal}</td>
                  <td>{it.protein}</td>
                  <td>{it.carb}</td>
                  <td>{it.fat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      <div className="card">
        <div className="row-between">
          <span>
            全天合计 <b>{total.kcal}</b> kcal（目标 {targets.kcal}）
          </span>
          <span className={Math.abs(kcalDiff) > 5 ? 'bad' : 'good'}>
            {kcalDiff > 0 ? '+' : ''}
            {kcalDiff}%
          </span>
        </div>
        <div className="row-between small muted" style={{ marginTop: 6 }}>
          <span>蛋白 {total.protein} / {targets.protein} g</span>
          <span>碳水 {total.carb} / {targets.carb} g</span>
          <span>脂肪 {total.fat} / {targets.fat} g</span>
        </div>
      </div>

      <p className="disclaimer">通用健身参考，不构成医疗或营养诊断建议；有基础疾病请遵医嘱。</p>
    </div>
  );
}
