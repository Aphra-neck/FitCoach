import { useEffect, useMemo, useRef, useState } from 'react';
import { RULES } from '../data';
import { analyzeFrames, type AnalysisReport } from '../engine/pose/core';
import { extractFrames } from '../engine/pose/runner';
import type { Profile } from '../types';

type Stage = 'idle' | 'analyzing' | 'done' | 'error';

const shortName = (name: string) => name.split('（')[0];

export default function AnalyzePage({ profile }: { profile: Profile }) {
  const [ruleId, setRuleId] = useState(RULES[0].exercise);
  const rule = useMemo(() => RULES.find((r) => r.exercise === ruleId) ?? RULES[0], [ruleId]);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState('');
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);

  const fileRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef<HTMLVideoElement>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopRecording = () => {
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
    setRecording(false);
  };

  useEffect(() => {
    if (recording && recSec >= 60) stopRecording();
  }, [recording, recSec]);

  useEffect(
    () => () => {
      if (timerRef.current != null) window.clearInterval(timerRef.current);
    },
    [],
  );

  const pickRule = (id: string) => {
    setRuleId(id);
    setReport(null);
    setStage('idle');
    setError(null);
  };

  const onFile = (f: File | null) => {
    if (!f) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(f));
    setVideoName(f.name);
    setReport(null);
    setStage('idle');
    setError(null);
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const live = liveRef.current;
      if (live) {
        live.srcObject = stream;
        await live.play();
      }
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (live) live.srcObject = null;
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        if (videoUrl) URL.revokeObjectURL(videoUrl);
        setVideoUrl(URL.createObjectURL(blob));
        setVideoName('摄像头录制');
        setReport(null);
        setStage('idle');
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
      setRecSec(0);
      timerRef.current = window.setInterval(() => setRecSec((s) => s + 1), 1000);
    } catch (e) {
      setError('无法打开摄像头：' + (e instanceof Error ? e.message : String(e)));
    }
  };

  const run = async () => {
    if (!videoUrl) return;
    setStage('analyzing');
    setProgress(0);
    setReport(null);
    setError(null);
    try {
      const frames = await extractFrames(videoUrl, (p) => setProgress(p), 10);
      const r = analyzeFrames(frames, rule);
      setReport(r);
      setStage('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStage('error');
    }
  };

  return (
    <div className="page">
      <div className="card">
        <h2>动作分析</h2>
        <p className="muted small">
          上传或录一段训练视频，在浏览器本地跑姿态识别（视频不上传）。{profile.tier === 'beginner'
            ? '新手先盯幅度、躯干和节奏。'
            : '中手重点看借力、左右不对称和节奏。'}
        </p>
        <div className="chips rule-chips">
          {RULES.map((r) => (
            <button
              key={r.exercise}
              className={`chip clickable ${ruleId === r.exercise ? 'active' : ''}`}
              onClick={() => pickRule(r.exercise)}
            >
              {shortName(r.name_zh)}
            </button>
          ))}
        </div>
        <div className="view-hint">
          <b>机位：</b>
          {rule.view_hint}
        </div>
      </div>

      <div className="card">
        <div className="rec-row">
          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            style={{ display: 'none' }}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={recording}>
            选视频文件
          </button>
          {!recording ? (
            <button className="btn" onClick={startRecording} disabled={stage === 'analyzing'}>
              摄像头录一段（≤60s）
            </button>
          ) : (
            <button className="btn danger" onClick={stopRecording}>
              停止录制（{recSec}s）
            </button>
          )}
          {videoName && <span className="muted small file-name">{videoName}</span>}
        </div>

        {recording ? (
          <video ref={liveRef} className="video-box" muted playsInline style={{ marginTop: 10 }} />
        ) : videoUrl ? (
          <video src={videoUrl} className="video-box" controls playsInline style={{ marginTop: 10 }} />
        ) : null}

        <div className="rec-row">
          <button
            className="btn primary"
            onClick={run}
            disabled={!videoUrl || stage === 'analyzing' || recording}
          >
            {stage === 'analyzing' ? '分析中…' : '开始分析'}
          </button>
          {stage === 'analyzing' && (
            <span className="muted small">姿态识别中 {Math.round(progress * 100)}%</span>
          )}
        </div>
        {stage === 'analyzing' && (
          <div className="progress">
            <div style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
        {error && <p className="hint">{error}</p>}
        {!videoUrl && !recording && (
          <p className="muted small" style={{ marginTop: 8 }}>
            没有视频？先按上面的机位要求录一段（做 3–5 次动作即可）。
          </p>
        )}
      </div>

      {stage === 'done' && report && <ReportView report={report} />}
    </div>
  );
}

function ReportView({ report }: { report: AnalysisReport }) {
  const { rule, reps, score, grade, summary, warnings, series, validRatio } = report;

  const W = 640;
  const H = 200;
  const padL = 32;
  const padR = 12;
  const padT = 10;
  const padB = 22;
  const t0 = series.length ? series[0].t : 0;
  const t1 = series.length ? series[series.length - 1].t : 1;
  const xOf = (t: number) => padL + ((t - t0) / Math.max(0.001, t1 - t0)) * (W - padL - padR);
  const yOf = (v: number) => padT + (1 - Math.min(180, Math.max(0, v)) / 180) * (H - padT - padB);

  const segs: string[] = [];
  let cur: string[] = [];
  for (const p of series) {
    if (p.signal == null) {
      if (cur.length > 1) segs.push(cur.join(' '));
      cur = [];
    } else {
      cur.push(`${xOf(p.t).toFixed(1)},${yOf(p.signal).toFixed(1)}`);
    }
  }
  if (cur.length > 1) segs.push(cur.join(' '));

  const gradeClass = score >= 90 ? 'g0' : score >= 75 ? 'g1' : score >= 60 ? 'g2' : 'g3';

  return (
    <>
      <div className="card score-card">
        <div>
          <div className="score-num">{score}</div>
          <span className={`grade-badge ${gradeClass}`}>{grade}</span>
        </div>
        <div className="score-meta">
          <div>
            识别到 <b>{reps.length}</b> 次完整动作
          </div>
          <div className="muted small">
            有效姿态帧 {Math.round(validRatio * 100)}% · 扣分 {reps.length ? 100 - score : 0}
          </div>
          <div className="muted small">评分只是规则参考，重点看下面每个 rep 的问题</div>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="card warn">
          {warnings.map((w, i) => (
            <div key={i}>{w}</div>
          ))}
        </div>
      )}

      <div className="card">
        <h3>
          角度曲线（{rule.signal === 'arm_down' ? '手臂抬起幅度' : rule.signal === 'knee' ? '膝关节' : rule.signal === 'elbow' ? '肘关节' : '髋关节'}
          °）
        </h3>
        <svg viewBox={`0 0 ${W} ${H}`} className="angle-chart" role="img">
          {[0, 90, 180].map((v) => (
            <g key={v}>
              <line x1={padL} x2={W - padR} y1={yOf(v)} y2={yOf(v)} stroke="#27303d" strokeWidth="1" />
              <text x={padL - 6} y={yOf(v) + 3} textAnchor="end" fontSize="10" fill="#8d97a8">
                {v}
              </text>
            </g>
          ))}
          <line
            x1={padL}
            x2={W - padR}
            y1={yOf(rule.top_min)}
            y2={yOf(rule.top_min)}
            stroke="#3ecf8e"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.8"
          />
          <line
            x1={padL}
            x2={W - padR}
            y1={yOf(rule.bottom_max)}
            y2={yOf(rule.bottom_max)}
            stroke="#e8b04b"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.8"
          />
          {reps.map((r) => (
            <g key={r.index}>
              <line
                x1={xOf(r.bottomSec)}
                x2={xOf(r.bottomSec)}
                y1={padT}
                y2={H - padB}
                stroke="#4f8cff"
                strokeWidth="1"
                strokeDasharray="2 3"
                opacity="0.5"
              />
              <text
                x={xOf(r.bottomSec)}
                y={padT + 10}
                textAnchor="middle"
                fontSize="10"
                fill="#4f8cff"
              >
                #{r.index}
              </text>
            </g>
          ))}
          {segs.map((pts, i) => (
            <polyline key={i} points={pts} fill="none" stroke="#4f8cff" strokeWidth="1.6" strokeLinejoin="round" />
          ))}
        </svg>
        <div className="chart-legend">
          绿虚线 = 起始位阈值（{rule.top_min}°） · 黄虚线 = 底部阈值（{rule.bottom_max}°） · 蓝虚线 = 每次下到最低点
        </div>
      </div>

      {reps.length > 0 && (
        <div className="card">
          <h3>每次动作</h3>
          <table className="tbl">
            <thead>
              <tr>
                <th>#</th>
                <th>最低角度</th>
                <th>离心</th>
                <th>向心</th>
                <th>问题</th>
              </tr>
            </thead>
            <tbody>
              {reps.map((r) => (
                <tr key={r.index}>
                  <td>{r.index}</td>
                  <td>{r.mainAngle}°</td>
                  <td>{r.eccSec}s</td>
                  <td>{r.conSec}s</td>
                  <td>
                    {r.issues.length === 0 ? (
                      <span className="good">规范</span>
                    ) : (
                      r.issues.map((it, i) => (
                        <span key={i} className="issue-tag">
                          {it.msg}
                        </span>
                      ))
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {summary.length > 0 && (
        <div className="card">
          <h3>要改的问题</h3>
          {summary.map((s, i) => (
            <div className="issue-row" key={i}>
              <b>
                {s.msg} <span className="muted">× {s.count}</span>
              </b>
              {s.cue && <div className="muted small">{s.cue}</div>}
            </div>
          ))}
        </div>
      )}

      {summary.length === 0 && reps.length > 0 && (
        <div className="card good-box">这一组动作都在规则范围内，可以加点次数或重量了。</div>
      )}
    </>
  );
}
