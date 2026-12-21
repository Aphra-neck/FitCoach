import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const tmpOut = path.join(root, '.tmp', 'core.mjs');
fs.mkdirSync(path.join(root, '.tmp'), { recursive: true });
await esbuild.build({
  entryPoints: [path.join(root, 'src/engine/pose/core.ts')],
  bundle: true,
  format: 'esm',
  outfile: tmpOut,
  platform: 'node',
});
const { analyzeFrames } = await import('file:///' + tmpOut.replace(/\\/g, '/'));
const rules = JSON.parse(fs.readFileSync(path.join(root, 'src/data/rules.json'), 'utf8'));
const ruleOf = (id) => rules.find((r) => r.exercise === id);

const D = Math.PI / 180;
const mk = () => {
  const a = [];
  for (let i = 0; i < 33; i++) a.push({ x: 0.5, y: 0.5, visibility: 1 });
  return a;
};
// place points so that angle(hip-knee-ankle) = K (deg), hip directly above knee
function setKnee(lm, K, side) {
  const kx = side === 'l' ? 0.45 : 0.55;
  const ky = 0.6;
  const hi = side === 'l' ? 23 : 24;
  const kn = side === 'l' ? 25 : 26;
  const an = side === 'l' ? 27 : 28;
  lm[kn] = { x: kx, y: ky, visibility: 1 };
  lm[hi] = { x: kx, y: ky - 0.2, visibility: 1 };
  lm[an] = { x: kx + Math.sin(K * D) * 0.2, y: ky - Math.cos(K * D) * 0.2, visibility: 1 };
}

function squatFrame(t, knee, trunkDeg, sideKnee = knee) {
  const lm = mk();
  setKnee(lm, sideKnee, 'l');
  setKnee(lm, knee, 'r');
  const shL = 11, shR = 12, hiL = 23, hiR = 24;
  lm[hiL] = { x: 0.45, y: 0.4, visibility: 1 };
  lm[hiR] = { x: 0.55, y: 0.4, visibility: 1 };
  const tx = Math.sin(trunkDeg * D) * 0.25;
  const ty = Math.cos(trunkDeg * D) * 0.25;
  lm[shL] = { x: 0.45 - tx, y: 0.4 - ty, visibility: 1 };
  lm[shR] = { x: 0.55 - tx, y: 0.4 - ty, visibility: 1 };
  lm[13] = { x: lm[11].x - 0.02, y: lm[11].y + 0.12, visibility: 1 };
  lm[15] = { x: lm[11].x - 0.02, y: lm[11].y + 0.22, visibility: 1 };
  lm[14] = { x: lm[12].x + 0.02, y: lm[12].y + 0.12, visibility: 1 };
  lm[16] = { x: lm[12].x + 0.02, y: lm[12].y + 0.22, visibility: 1 };
  return { t, lm };
}

function squatSeries(reps, opts = {}) {
  const frames = [];
  const fps = 10;
  let t = 0;
  const push = (f) => frames.push(f);
  const minKnee = opts.minKnee ?? 92;
  const down = opts.down ?? 1.2;
  const up = opts.up ?? 0.9;
  const trunk = opts.trunk ?? 30;
  for (let r = 0; r < reps; r++) {
    for (let i = 0; i <= Math.round(down * fps); i++) {
      const p = i / Math.round(down * fps);
      const k = 172 + (minKnee - 172) * p;
      push(squatFrame(t, k, trunk * p));
      t += 1 / fps;
    }
    for (let i = 1; i <= Math.round(up * fps); i++) {
      const p = i / Math.round(up * fps);
      const k = minKnee + (172 - minKnee) * p;
      push(squatFrame(t, k, trunk * (1 - p)));
      t += 1 / fps;
    }
  }
  return frames;
}

// curl: front view, elbow angle varies, upper arm vertical (abduct ~ 0) or swung
function curlFrame(t, elbowDeg, swingDeg = 0, offL = 0) {
  const lm = mk();
  const setArm = (sh, el, wr, sgn, deg, swing) => {
    // shoulder at (x,y); upper arm points down, rotated by swing around z
    const sx = sgn < 0 ? 0.42 : 0.58;
    const sy = 0.3;
    lm[sh] = { x: sx, y: sy, visibility: 1 };
    const ax = sx + Math.sin(swing * D) * 0.16;
    const ay = sy + Math.cos(swing * D) * 0.16;
    lm[el] = { x: ax, y: ay, visibility: 1 };
    // forearm: angle between E->S and E->W must equal deg
    const ux = sx - ax;
    const uy = sy - ay;
    const ul = Math.hypot(ux, uy);
    const nx = ux / ul;
    const ny = uy / ul;
    const rot = deg * D;
    const fx = nx * Math.cos(rot) - ny * Math.sin(rot);
    const fy = nx * Math.sin(rot) + ny * Math.cos(rot);
    lm[wr] = { x: ax + fx * 0.15, y: ay + fy * 0.15, visibility: 1 };
  };
  setArm(11, 13, 15, -1, elbowDeg + offL, swingDeg);
  setArm(12, 14, 16, 1, elbowDeg, swingDeg);
  lm[23] = { x: 0.45, y: 0.5, visibility: 1 };
  lm[24] = { x: 0.55, y: 0.5, visibility: 1 };
  lm[25] = { x: 0.45, y: 0.7, visibility: 1 };
  lm[26] = { x: 0.55, y: 0.7, visibility: 1 };
  lm[27] = { x: 0.45, y: 0.9, visibility: 1 };
  lm[28] = { x: 0.55, y: 0.9, visibility: 1 };
  return { t, lm };
}

function curlSeries(reps, opts = {}) {
  const frames = [];
  const fps = 10;
  let t = 0;
  const down = opts.down ?? 0.8;
  const up = opts.up ?? 1.3;
  const top = opts.top ?? 168;
  const bottom = opts.bottom ?? 62;
  const swing = opts.swing ?? 0;
  for (let r = 0; r < reps; r++) {
    for (let i = 0; i <= Math.round(down * fps); i++) {
      const p = i / Math.round(down * fps);
      frames.push(curlFrame(t, top + (bottom - top) * p, swing * p));
      t += 1 / fps;
    }
    for (let i = 1; i <= Math.round(up * fps); i++) {
      const p = i / Math.round(up * fps);
      frames.push(curlFrame(t, bottom + (top - bottom) * p, swing * (1 - p)));
      t += 1 / fps;
    }
  }
  return frames;
}

// lateral raise: shoulder fixed, upper arm abducts from 10 to 88 deg
function lateralFrame(t, abduct) {
  const lm = mk();
  const setSide = (sh, el, wr, sx) => {
    lm[sh] = { x: sx, y: 0.3, visibility: 1 };
    lm[el] = {
      x: sx + Math.sin(abduct * D) * 0.16,
      y: 0.3 + Math.cos(abduct * D) * 0.16,
      visibility: 1,
    };
    lm[wr] = {
      x: sx + Math.sin(abduct * D) * 0.28,
      y: 0.3 + Math.cos(abduct * D) * 0.28,
      visibility: 1,
    };
  };
  setSide(11, 13, 15, 0.42);
  setSide(12, 14, 16, 0.58);
  // hips/knees far enough for validity
  lm[23] = { x: 0.45, y: 0.5, visibility: 1 };
  lm[24] = { x: 0.55, y: 0.5, visibility: 1 };
  lm[25] = { x: 0.45, y: 0.7, visibility: 1 };
  lm[26] = { x: 0.55, y: 0.7, visibility: 1 };
  lm[27] = { x: 0.45, y: 0.9, visibility: 1 };
  lm[28] = { x: 0.55, y: 0.9, visibility: 1 };
  return { t, lm };
}

function lateralSeries(reps) {
  const frames = [];
  const fps = 10;
  let t = 0;
  for (let r = 0; r < reps; r++) {
    for (let i = 0; i <= 14; i++) {
      const p = i / 14;
      frames.push(lateralFrame(t, 10 + (88 - 10) * p));
      t += 1 / fps;
    }
    for (let i = 1; i <= 15; i++) {
      const p = i / 15;
      frames.push(lateralFrame(t, 88 + (10 - 88) * p));
      t += 1 / fps;
    }
  }
  return frames;
}

let failed = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  | ' + extra : ''}`);
  if (!cond) failed++;
}

// 1. clean squat x3
{
  const rep = analyzeFrames(squatSeries(3), ruleOf('barbell_squat'));
  check('squat clean: 3 reps', rep.reps.length === 3, `reps=${rep.reps.length} score=${rep.score}`);
  check('squat clean: no issues', rep.score === 100 && rep.summary.length === 0, `score=${rep.score} issues=${JSON.stringify(rep.summary)}`);
}
// 2. shallow squat
{
  const rep = analyzeFrames(squatSeries(2, { minKnee: 135 }), ruleOf('barbell_squat'));
  check('squat shallow: 2 reps detected', rep.reps.length === 2, `reps=${rep.reps.length}`);
  check('squat shallow: flags rom', rep.summary.some((s) => s.code === 'rom'), JSON.stringify(rep.summary.map((s) => s.msg)));
}
// 3. fast down + bent-over trunk
{
  const rep = analyzeFrames(squatSeries(1, { down: 0.3, trunk: 70 }), ruleOf('barbell_squat'));
  const codes = rep.summary.map((s) => s.code);
  check('squat bad form: tempo flagged', codes.includes('tempo'), JSON.stringify(codes));
  check('squat bad form: trunk flagged', codes.includes('trunk'), JSON.stringify(codes));
}
// 4. curl clean x4
{
  const rep = analyzeFrames(curlSeries(4), ruleOf('db_bicep_curl'));
  check('curl clean: 4 reps', rep.reps.length === 4, `reps=${rep.reps.length} score=${rep.score} ${JSON.stringify(rep.summary.map((s) => s.msg))}`);
  check('curl clean: no issues', rep.summary.length === 0, `issues=${JSON.stringify(rep.summary.map((s) => s.msg))}`);
}
// 5. curl with swing + asymmetry
{
  const rep = analyzeFrames(curlSeries(2, { swing: 35 }), ruleOf('db_bicep_curl'));
  const codes = rep.summary.map((s) => s.code);
  check('curl swing: flagged swing', codes.includes('swing'), JSON.stringify(codes));
}
// 6. lateral raise clean x4
{
  const rep = analyzeFrames(lateralSeries(4), ruleOf('lateral_raise'));
  check('lateral raise clean: 4 reps', rep.reps.length === 4, `reps=${rep.reps.length} score=${rep.score} ${JSON.stringify(rep.summary.map((s) => s.msg))}`);
}
// 7. no-person frames
{
  const frames = Array.from({ length: 20 }, (_, i) => ({ t: i * 0.1, lm: null }));
  const rep = analyzeFrames(frames, ruleOf('barbell_squat'));
  check('no person: 0 reps + warning', rep.reps.length === 0 && rep.warnings.length > 0, JSON.stringify(rep.warnings));
}

const reference=squatSeries(2,{minKnee:92,down:1.4,up:1.2});
const wide=reference.map(f=>({...f,aspect:16/9,lm:f.lm.map(p=>({...p,x:p.x/(16/9)}))}));
const referenceReport=analyzeFrames(reference,ruleOf('barbell_squat'));
const wideReport=analyzeFrames(wide,ruleOf('barbell_squat'));
check('video aspect ratio preserves angles',Math.abs(wideReport.reps[0]?.mainAngle-referenceReport.reps[0]?.mainAngle)<0.2,`${wideReport.reps[0]?.mainAngle} vs ${referenceReport.reps[0]?.mainAngle}`);

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
