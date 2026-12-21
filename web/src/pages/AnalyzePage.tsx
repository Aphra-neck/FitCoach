import PoseReplay, {type Review} from '../components/PoseReplay';
import {useBack} from '../engine/mobile';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RULES } from '../data';
import { analyzeFrames, type AnalysisReport, type Frame } from '../engine/pose/core';
import { extractFrames } from '../engine/pose/runner';
import { canStartRecording, canStopPreview, phaseAfterRecording, type CameraPhase } from '../engine/camera';
import type { Profile } from '../types';

type Stage = 'idle' | 'analyzing' | 'done' | 'error';

const shortName = (name: string) => name.split('（')[0];

export default function AnalyzePage({ profile, initialRule }: { profile: Profile; initialRule?:string }) {
  const [ruleId, setRuleId] = useState(initialRule || RULES[0].exercise);
  const rule = useMemo(() => RULES.find((r) => r.exercise === ruleId) ?? RULES[0], [ruleId]);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState('');
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState(0);
  const [poseFrames,setPoseFrames]=useState<Frame[]>([]);
  const [review,setReview]=useState<Review|null>(null);
  const [leave,setLeave]=useState(false);
  const analysisRef=useRef<AbortController|null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [cameraPhase, setCameraPhase] = useState<CameraPhase>('idle');
  const [recSec, setRecSec] = useState(0);

  const fileRef = useRef<HTMLInputElement>(null);
  const cameraPanel = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLVideoElement>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const requestId = useRef(0);
  const timerRef = useRef<number | null>(null);

  const cancelAnalysis=()=>{
    analysisRef.current?.abort();analysisRef.current=null;setStage('idle');setProgress(0);
  };
  useBack(()=>{
    if(leave){setLeave(false);return true;}
    if(cameraPhase==='recording'||cameraPhase==='stopping'){setLeave(true);return true;}
    if(cameraPhase!=='idle'){releaseCamera();return true;}
    if(stage==='analyzing'){cancelAnalysis();return true;}
    return false;
  });

  useLayoutEffect(() => {
    if (cameraPhase === 'previewing') cameraPanel.current?.scrollIntoView({ block: 'start' });
  }, [cameraPhase]);

  const clearTimer = () => {
    if (timerRef.current != null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const dispose = () => {
    requestId.current++;
    clearTimer();
    const rec = recRef.current;
    recRef.current = null;
    if (rec && rec.state !== 'inactive') rec.stop();
    cameraStreamRef.current?.getTracks().forEach(track => track.stop());
    cameraStreamRef.current = null;
    if (liveRef.current) liveRef.current.srcObject = null;
  };

  const releaseCamera = () => {
    dispose();
    setCameraPhase(phaseAfterRecording());
  };

  const stopRecording = () => {
    clearTimer();
    const rec = recRef.current;
    if (rec && rec.state !== 'inactive') {
      setCameraPhase('stopping');
      rec.stop();
    }
  };

  useEffect(() => {
    if (cameraPhase === 'recording' && recSec >= 60) stopRecording();
  }, [cameraPhase, recSec]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) return;
      if(!cameraStreamRef.current)return;
      if (recRef.current) stopRecording();
      else releaseCamera();
    };
    const onActive=(event:Event)=>{if((event as CustomEvent).detail===false){if(recRef.current)stopRecording();else releaseCamera();}};
    window.addEventListener('fitcoach:active',onActive);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('fitcoach:active',onActive);
      analysisRef.current?.abort();
      dispose();
    };
  }, []);

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  const pickRule = (id: string) => {
    setRuleId(id);
    setReport(null);
    setPoseFrames([]);
    setStage('idle');
    setError(null);
  };

  const onFile = (f: File | null) => {
    if (!f) return;
    if (cameraPhase !== 'idle' || stage === 'analyzing') return;
    setVideoUrl(URL.createObjectURL(f));
    setVideoName(f.name);
    setReport(null);
    setPoseFrames([]);
    setStage('idle');
    setError(null);
  };

  const openCamera = async (direction: 'user' | 'environment') => {
    dispose();
    const id = requestId.current;
    setError(null);
    setCameraPhase('opening');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: direction, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (id !== requestId.current || document.hidden) {
        stream.getTracks().forEach(track => track.stop());
        if (id === requestId.current) releaseCamera();
        return;
      }
      cameraStreamRef.current = stream;
      const live = liveRef.current;
      if (!live) throw new Error('相机预览无法显示');
      live.srcObject = stream;
      await live.play();
      if (id !== requestId.current) return;
      setFacing(direction);
      setCameraPhase('previewing');
    } catch (e) {
      if (id !== requestId.current) return;
      releaseCamera();
      setError(e instanceof Error && e.name === 'NotAllowedError'
        ? '未获得相机权限，请在系统设置中允许 FitCoach 使用相机，或选择本地视频。'
        : '无法打开摄像头，请检查相机是否被占用，或选择本地视频。');
    }
  };

  const startRecording = () => {
    setError(null);
    if (!canStartRecording(cameraPhase) || !cameraStreamRef.current) {
      setError('请先打开相机并确认机位');
      return;
    }
    try {
      const stream = cameraStreamRef.current;
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onerror = () => {
        if (recRef.current !== rec) return;
        releaseCamera();
        setError('录制中断，请重试或选择本地视频。');
      };
      rec.onstop = () => {
        if (recRef.current !== rec) return;
        releaseCamera();
        if (!chunks.length) {
          setError('没有录到画面，请重新录制。');
          return;
        }
        const blob = new Blob(chunks, { type: rec.mimeType || chunks[0].type });
        setVideoUrl(URL.createObjectURL(blob));
        setVideoName('摄像头录制');
        setPoseFrames([]);setReview(null);
        setReport(null);
        setStage('idle');
      };
      rec.start();
      recRef.current = rec;
      setCameraPhase('recording');
      setRecSec(0);
      timerRef.current = window.setInterval(() => setRecSec((value) => value + 1), 1000);
    } catch (e) {
      setError('无法开始录制：' + (e instanceof Error ? e.message : String(e)));
    }
  };

  const run = async () => {
    if (!videoUrl || cameraPhase !== 'idle' || stage === 'analyzing') return;
    const controller=new AbortController();
    analysisRef.current=controller;
    setStage('analyzing');
    setProgress(0);
    setReport(null);
    setError(null);
    try {
      const frames = await extractFrames(videoUrl, (p) => setProgress(p), 10,controller.signal);
      if(controller.signal.aborted)return;
      setPoseFrames(frames);
      const r = analyzeFrames(frames, rule);
      setReport(r);
      setStage('done');
    } catch (e) {
      if(controller.signal.aborted)return;
      setError(e instanceof Error ? e.message : String(e));
      setStage('error');
    }
  };

  return (
    <div className="page">
      <div className="card">
        <h2>动作分析</h2>
        <p className="muted small">
          选择或录制训练视频，姿态识别在本机完成，视频不上传。{profile.tier === 'beginner'
            ? '新手先盯幅度、躯干和节奏。'
            : '中手重点看借力、左右不对称和节奏。'}
        </p>
        <div className="chips rule-chips">
          {RULES.map((r) => (
            <button
              key={r.exercise}
              className={`chip clickable ${ruleId === r.exercise ? 'active' : ''}`}
              disabled={stage === 'analyzing'}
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

      <div className="card" ref={cameraPanel}>
        <div className="rec-row">
          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            style={{ display: 'none' }}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
          {cameraPhase === 'idle' && <>
            <button className="btn" onClick={() => fileRef.current?.click()} disabled={stage === 'analyzing'}>
              选视频文件
            </button>
            <button className="btn" onClick={() => openCamera(facing)} disabled={stage === 'analyzing'}>
              打开相机预览
            </button>
            {videoName && <span className="muted small file-name">{videoName}</span>}
          </>}
          {cameraPhase === 'opening' && <span role="status">正在打开相机…</span>}
          {cameraPhase === 'previewing' && <>
            <strong className="good">实时预览 · 尚未录制</strong>
            <button className="btn small" onClick={() => openCamera(facing === 'user' ? 'environment' : 'user')}>切换镜头</button>
          </>}
          {cameraPhase === 'recording' && <strong role="status">正在录制 · {recSec} / 60 秒</strong>}
          {cameraPhase === 'stopping' && <span role="status">正在生成录像…</span>}
        </div>
        <video ref={liveRef} className="video-box camera-live" muted playsInline
          style={{ display: cameraPhase === 'idle' ? 'none' : 'block' }} />
        {canStopPreview(cameraPhase) && <>
          {cameraPhase === 'previewing' && <p className="muted small">确认全身入镜、角度和光线合适后再开始。仅录画面，最长 60 秒。</p>}
          <div className="rec-row">
            {canStartRecording(cameraPhase) && <button className="btn primary" onClick={startRecording}>开始录制</button>}
            <button className="btn ghost" onClick={releaseCamera}>取消预览</button>
          </div>
        </>}
        {cameraPhase === 'recording' && <button className="btn danger wide" onClick={stopRecording}>
          停止录制（{recSec}s）
        </button>}
        {cameraPhase === 'idle' && videoUrl ? (
          <PoseReplay key={videoUrl} url={videoUrl} frames={poseFrames} report={report} review={review}/>
        ) : null}

        <div className="rec-row">
          <button
            className="btn primary"
            onClick={run}
            disabled={!videoUrl || stage === 'analyzing' || cameraPhase !== 'idle'}
          >
            {stage === 'analyzing' ? '分析中…' : '开始分析'}
          </button>
          {stage === 'analyzing' && <button className="btn ghost" onClick={cancelAnalysis}>取消分析</button>}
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
        {!videoUrl && cameraPhase === 'idle' && (
          <p className="muted small" style={{ marginTop: 8 }}>
            先打开相机预览，确认机位、光线和全身都合适，再按开始录制。建议做 3–5 次动作。
          </p>
        )}
      </div>

      {leave&&<div role="dialog" aria-modal="true" aria-label="结束录制确认" className="confirm-sheet"><div className="card"><h2>结束录制并保留回看？</h2><p>录像会留在当前分析页，离开页面后会清除。</p><div className="rec-row"><button className="btn primary" onClick={()=>{setLeave(false);stopRecording();}}>停止并回看</button><button className="btn" onClick={()=>setLeave(false)}>继续录制</button></div></div></div>}
      <p className="muted small">本地视频请选取 2 分钟以内的片段。分析仅供回看，不评估受伤风险，不据此自动加重。</p>
      {cameraPhase === 'idle' && stage === 'done' && report && <ReportView report={report} onReview={(start,end)=>setReview({start,end,key:Date.now()})} />}
    </div>
  );
}

export function ReportView({ report,onReview }: { report: AnalysisReport;onReview:(start:number,end:number)=>void }) {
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
                <th>回看</th>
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
                      <span className="good">未触发规则</span>
                    ) : (
                      r.issues.map((it, i) => (
                        <span key={i} className="issue-tag">
                          {it.msg}
                        </span>
                      ))
                    )}
                  </td>
                  <td><button className="btn small" onClick={()=>onReview(r.startSec,r.endSec)}>回看第 {r.index} 次</button></td>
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
        <div className="card good-box">这一组未触发当前规则。请结合原片判断动作质量，分析结果不能作为加重依据。</div>
      )}
    </>
  );
}
