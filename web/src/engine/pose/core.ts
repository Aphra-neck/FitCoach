export interface Landmark {
  x: number;
  y: number;
  visibility?: number;
}

export type SignalName = 'knee' | 'elbow' | 'hip' | 'arm_down';
export type JointName = 'knee' | 'elbow' | 'hip' | 'trunk' | 'abduct';

export interface CheckConfig {
  code: 'rom' | 'tempo' | 'trunk' | 'symmetry' | 'swing';
  joint?: JointName;
  dir?: 'flex' | 'ext';
  target?: [number, number];
  tol?: number;
  msg?: string;
  msg_low?: string;
  cue?: string;
  ecc_min?: number;
  con_min?: number;
  max_diff?: number;
  max_delta?: number;
}

export interface Rule {
  exercise: string;
  name_zh: string;
  view: 'front' | 'side';
  view_hint: string;
  signal: SignalName;
  top_min: number;
  bottom_max: number;
  lift_first?: boolean;
  checks: CheckConfig[];
}

export interface Frame {
  aspect?: number;
  t: number;
  lm: Landmark[] | null;
}

export interface Sample {
  t: number;
  valid: boolean;
  signal: number | null;
  elbow_l: number | null;
  elbow_r: number | null;
  knee_l: number | null;
  knee_r: number | null;
  hip_l: number | null;
  hip_r: number | null;
  abduct_l: number | null;
  abduct_r: number | null;
  trunk: number | null;
}

const IDX = {
  sh_l: 11,
  sh_r: 12,
  el_l: 13,
  el_r: 14,
  wr_l: 15,
  wr_r: 16,
  hi_l: 23,
  hi_r: 24,
  kn_l: 25,
  kn_r: 26,
  an_l: 27,
  an_r: 28,
};

const VIS_MIN = 0.5;
const DEG = 180 / Math.PI;

function angleAt(a: Landmark, b: Landmark, c: Landmark): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const n1 = Math.hypot(v1x, v1y);
  const n2 = Math.hypot(v2x, v2y);
  if (n1 < 1e-6 || n2 < 1e-6) return NaN;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
  return Math.acos(cos) * DEG;
}

function avg2(a: number | null | undefined, b: number | null | undefined): number | null {
  const vals: number[] = [];
  if (a != null && !Number.isNaN(a)) vals.push(a);
  if (b != null && !Number.isNaN(b)) vals.push(b);
  if (!vals.length) return null;
  return vals.reduce((s, x) => s + x, 0) / vals.length;
}

export function computeSample(t: number, lm: Landmark[] | null): Sample {
  const empty: Sample = {
    t,
    valid: false,
    signal: null,
    elbow_l: null,
    elbow_r: null,
    knee_l: null,
    knee_r: null,
    hip_l: null,
    hip_r: null,
    abduct_l: null,
    abduct_r: null,
    trunk: null,
  };
  if (!lm || lm.length < 29) return empty;
  const need = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  for (const i of need) {
    if ((lm[i].visibility ?? 1) < VIS_MIN) return empty;
  }

  const elbow_l = angleAt(lm[IDX.sh_l], lm[IDX.el_l], lm[IDX.wr_l]);
  const elbow_r = angleAt(lm[IDX.sh_r], lm[IDX.el_r], lm[IDX.wr_r]);
  const knee_l = angleAt(lm[IDX.hi_l], lm[IDX.kn_l], lm[IDX.an_l]);
  const knee_r = angleAt(lm[IDX.hi_r], lm[IDX.kn_r], lm[IDX.an_r]);
  const hip_l = angleAt(lm[IDX.sh_l], lm[IDX.hi_l], lm[IDX.kn_l]);
  const hip_r = angleAt(lm[IDX.sh_r], lm[IDX.hi_r], lm[IDX.kn_r]);

  // upper arm angle away from "hanging down" (0 = arm down, 90 = arm horizontal)
  const abduct_l = Math.abs(Math.atan2(lm[IDX.el_l].x - lm[IDX.sh_l].x, lm[IDX.el_l].y - lm[IDX.sh_l].y) * DEG);
  const abduct_r = Math.abs(Math.atan2(lm[IDX.el_r].x - lm[IDX.sh_r].x, lm[IDX.el_r].y - lm[IDX.sh_r].y) * DEG);

  // trunk inclination from vertical, only when shoulders are above hips in the image
  const shMid = { x: (lm[IDX.sh_l].x + lm[IDX.sh_r].x) / 2, y: (lm[IDX.sh_l].y + lm[IDX.sh_r].y) / 2 };
  const hiMid = { x: (lm[IDX.hi_l].x + lm[IDX.hi_r].x) / 2, y: (lm[IDX.hi_l].y + lm[IDX.hi_r].y) / 2 };
  const dx = hiMid.x - shMid.x;
  const dy = hiMid.y - shMid.y;
  const trunk = dy > 0.02 ? Math.atan2(Math.abs(dx), dy) * DEG : null;

  const ok = [elbow_l, elbow_r, knee_l, knee_r, hip_l, hip_r].every((v) => Number.isFinite(v));
  if (!ok) return empty;

  return {
    t,
    valid: true,
    signal: null,
    elbow_l,
    elbow_r,
    knee_l,
    knee_r,
    hip_l,
    hip_r,
    abduct_l,
    abduct_r,
    trunk,
  };
}

function smooth(samples: Sample[], alpha = 0.85): void {
  const keys: (keyof Sample)[] = [
    'elbow_l',
    'elbow_r',
    'knee_l',
    'knee_r',
    'hip_l',
    'hip_r',
    'abduct_l',
    'abduct_r',
    'trunk',
  ];
  const prev: Record<string, number | null> = {};
  for (const s of samples) {
    if (!s.valid) {
      for (const k of keys) prev[k as string] = null;
      continue;
    }
    const rec = s as unknown as Record<string, number | null>;
    for (const k of keys) {
      const v = rec[k as string];
      const p = prev[k as string];
      if (v == null) continue;
      const nv = p == null ? v : p + alpha * (v - p);
      rec[k as string] = nv;
      prev[k as string] = nv;
    }
  }
}

function signalOf(s: Sample, name: SignalName): number | null {
  if (name === 'arm_down') {
    const ab = avg2(s.abduct_l, s.abduct_r);
    return ab == null ? null : 180 - ab;
  }
  if (name === 'knee') return avg2(s.knee_l, s.knee_r);
  if (name === 'elbow') return avg2(s.elbow_l, s.elbow_r);
  return avg2(s.hip_l, s.hip_r);
}

function jointValue(s: Sample, joint: JointName): number | null {
  if (joint === 'knee') return avg2(s.knee_l, s.knee_r);
  if (joint === 'elbow') return avg2(s.elbow_l, s.elbow_r);
  if (joint === 'hip') return avg2(s.hip_l, s.hip_r);
  if (joint === 'abduct') return avg2(s.abduct_l, s.abduct_r);
  return s.trunk;
}

function jointSide(s: Sample, joint: JointName, side: 'l' | 'r'): number | null {
  if (joint === 'knee') return side === 'l' ? s.knee_l : s.knee_r;
  if (joint === 'elbow') return side === 'l' ? s.elbow_l : s.elbow_r;
  if (joint === 'hip') return side === 'l' ? s.hip_l : s.hip_r;
  if (joint === 'abduct') return side === 'l' ? s.abduct_l : s.abduct_r;
  return s.trunk;
}

export interface RepIssue {
  code: string;
  msg: string;
  cue?: string;
  value?: number;
}

export interface RepResult {
  index: number;
  startSec: number;
  endSec: number;
  bottomSec: number;
  mainAngle: number;
  eccSec: number;
  conSec: number;
  issues: RepIssue[];
}

export interface IssueSummary {
  code: string;
  msg: string;
  cue: string;
  count: number;
}

export interface AnalysisReport {
  exerciseId: string;
  rule: Rule;
  reps: RepResult[];
  score: number;
  grade: string;
  summary: IssueSummary[];
  warnings: string[];
  validRatio: number;
  series: { t: number; signal: number | null }[];
}

const WEIGHT: Record<string, number> = {
  rom: 8,
  trunk: 8,
  tempo: 5,
  symmetry: 5,
  swing: 5,
};

interface Slice {
  s: number;
  b: number;
  e: number;
}

export function analyzeFrames(frames: Frame[], rule: Rule): AnalysisReport {
  const samples = frames.map((f) => computeSample(f.t, f.lm && f.aspect && Number.isFinite(f.aspect) && f.aspect > 0 ? f.lm.map(p=>({...p,x:p.x*f.aspect!})) : f.lm));
  smooth(samples);
  for (const s of samples) {
    if (s.valid) s.signal = signalOf(s, rule.signal);
  }

  const validCount = samples.filter((s) => s.valid).length;
  const validRatio = frames.length ? validCount / frames.length : 0;
  const warnings: string[] = [];
  if (validRatio < 0.6) {
    warnings.push(`有效姿态帧仅 ${Math.round(validRatio * 100)}%，机位 / 光线 / 遮挡可能不对，建议按提示重拍`);
  }

  const pts = samples.filter((s) => s.valid && s.signal != null) as (Sample & { signal: number })[];
  // Turn-point based segmentation: a rep = leave the top, hit a minimum,
  // come back near the top. Depth is NOT required here, so shallow reps
  // still get counted and can be flagged by the rom check.
  const slices: Slice[] = [];
  let state: 'top' | 'down' = 'top';
  let peakIdx = -1;
  let minIdx = -1;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i > 0 && p.t - pts[i - 1].t > 2.0) {
      state = 'top';
      peakIdx = -1;
      minIdx = -1;
    }
    const s = p.signal;
    if (state === 'top') {
      if (s >= rule.top_min) peakIdx = i;
      else if (peakIdx >= 0) {
        state = 'down';
        minIdx = i;
      }
    } else {
      if (s < pts[minIdx].signal) minIdx = i;
      const minS = pts[minIdx].signal;
      const peakS = pts[peakIdx].signal;
      const backToTop = s >= rule.top_min - 2;
      const roseEnough = s > minS + 8 && s >= peakS - 10;
      if (backToTop || roseEnough) {
        const depth = peakS - minS;
        if (depth >= 10 && i - peakIdx >= 3 && p.t - pts[peakIdx].t >= 0.4) {
          slices.push({ s: peakIdx, b: minIdx, e: i });
        }
        state = 'top';
        peakIdx = i;
        minIdx = -1;
      }
    }
  }

  const reps: RepResult[] = [];
  const summaryMap = new Map<string, IssueSummary>();
  let deduction = 0;

  slices.forEach((sl, idx) => {
    const framesIn = pts.slice(sl.s, sl.e + 1);
    const bottom = pts[sl.b];
    const issues: RepIssue[] = [];

    for (const c of rule.checks) {
      if (c.code === 'rom' && c.joint && c.target) {
        const vals = framesIn
          .map((p) => jointValue(p, c.joint as JointName))
          .filter((v): v is number => v != null);
        if (vals.length === 0) continue;
        const dir = c.dir ?? 'flex';
        const ext = dir === 'flex' ? Math.min(...vals) : Math.max(...vals);
        const [lo, hi] = c.target;
        const tol = c.tol ?? 0;
        const bad = dir === 'flex' ? ext > hi || ext < lo - tol : ext < lo || ext > hi + tol;
        if (bad) {
          issues.push({ code: 'rom', msg: c.msg ?? '动作幅度不够', cue: c.cue, value: Math.round(ext) });
        }
      } else if (c.code === 'tempo') {
        // ecc_min guards the lowering phase, con_min the lifting phase;
        // for curls / lateral raises the lifting phase happens first
        const phaseA = bottom.t - pts[sl.s].t;
        const phaseB = pts[sl.e].t - bottom.t;
        const lifting = rule.lift_first ? phaseA : phaseB;
        const lowering = rule.lift_first ? phaseB : phaseA;
        const slow = lowering < (c.ecc_min ?? 0) ? lowering : lifting;
        if ((c.ecc_min != null && lowering < c.ecc_min) || (c.con_min != null && lifting < c.con_min)) {
          issues.push({
            code: 'tempo',
            msg: c.msg ?? '节奏太快，没控制住',
            cue: c.cue,
            value: Math.round(slow * 10) / 10,
          });
        }
      } else if (c.code === 'trunk' && c.target) {
        const v = bottom.trunk;
        if (v == null) continue;
        const [lo, hi] = c.target;
        if (v > hi) {
          issues.push({ code: 'trunk', msg: c.msg ?? '躯干姿态异常', cue: c.cue, value: Math.round(v) });
        } else if (v < lo && c.msg_low) {
          issues.push({ code: 'trunk', msg: c.msg_low, cue: c.cue, value: Math.round(v) });
        }
      } else if (c.code === 'symmetry' && c.joint && c.max_diff != null) {
        let mx = 0;
        for (const p of framesIn) {
          const l = jointSide(p, c.joint, 'l');
          const r = jointSide(p, c.joint, 'r');
          if (l != null && r != null) mx = Math.max(mx, Math.abs(l - r));
        }
        if (mx > c.max_diff) {
          issues.push({ code: 'symmetry', msg: c.msg ?? '左右不一致', cue: c.cue, value: Math.round(mx) });
        }
      } else if (c.code === 'swing' && c.max_delta != null) {
        const vals = framesIn
          .map((p) => avg2(p.abduct_l, p.abduct_r))
          .filter((v): v is number => v != null);
        if (vals.length > 0) {
          const delta = Math.max(...vals) - Math.min(...vals);
          if (delta > c.max_delta) {
            issues.push({ code: 'swing', msg: c.msg ?? '借力摆动', cue: c.cue, value: Math.round(delta) });
          }
        }
      }
    }

    for (const it of issues) {
      deduction += WEIGHT[it.code] ?? 5;
      const key = `${it.code}|${it.msg}`;
      const ex = summaryMap.get(key);
      if (ex) ex.count += 1;
      else summaryMap.set(key, { code: it.code, msg: it.msg, cue: it.cue ?? '', count: 1 });
    }

    const mainJoint: JointName = rule.signal === 'arm_down' ? 'abduct' : rule.signal;
    reps.push({
      index: idx + 1,
      startSec: pts[sl.s].t,
      endSec: pts[sl.e].t,
      bottomSec: bottom.t,
      mainAngle: Math.round(jointValue(bottom, mainJoint) ?? bottom.signal),
      eccSec: Math.round((bottom.t - pts[sl.s].t) * 10) / 10,
      conSec: Math.round((pts[sl.e].t - bottom.t) * 10) / 10,
      issues,
    });
  });

  if (reps.length === 0 && validRatio >= 0.6) {
    warnings.push('没有识别到完整动作：需要从起始位下放到最低点再回到起始位，且画面里动作要完整');
  }

  const score = reps.length === 0 ? 0 : Math.max(0, 100 - deduction);
  const grade = reps.length === 0 ? '无' : score >= 90 ? '优秀' : score >= 75 ? '良好' : score >= 60 ? '及格' : '需改进';

  return {
    exerciseId: rule.exercise,
    rule,
    reps,
    score,
    grade,
    summary: Array.from(summaryMap.values()),
    warnings,
    validRatio,
    series: samples.map((s) => ({ t: s.t, signal: s.signal })),
  };
}
