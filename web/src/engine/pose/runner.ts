import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Frame, Landmark } from './core';

let landmarkerPromise: Promise<PoseLandmarker> | null = null;

async function create(delegate: 'GPU' | 'CPU'): Promise<PoseLandmarker> {
  const vision = await import('@mediapipe/tasks-vision');
  const fileset = await vision.FilesetResolver.forVisionTasks('/wasm');
  return vision.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: '/models/pose_landmarker_full.task', delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

export function getLandmarker(): Promise<PoseLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = create('GPU').catch(() => create('CPU')).catch(error=>{landmarkerPromise=null;throw error;});
  }
  return landmarkerPromise;
}

// The shared VIDEO detector needs one increasing clock across all clips.
let lastModelMs = -1;

function aborted(signal?:AbortSignal) {
  if(signal?.aborted) throw new DOMException('分析已取消','AbortError');
}
function waitForVideo(video:HTMLVideoElement,event:'loadedmetadata'|'seeked',signal?:AbortSignal) {
  return new Promise<void>((resolve,reject)=>{
    const cleanup=()=>{window.clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',fail);signal?.removeEventListener('abort',cancel);};
    const done=()=>{cleanup();resolve();};
    const fail=()=>{cleanup();reject(new Error('视频无法读取，请尝试较短的录像或其他格式。'));};
    const cancel=()=>{cleanup();reject(new DOMException('分析已取消','AbortError'));};
    const timer=window.setTimeout(fail,15000);
    video.addEventListener(event,done);video.addEventListener('error',fail);signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted)cancel();
  });
}
function seek(video:HTMLVideoElement,t:number,signal?:AbortSignal) {
  aborted(signal);
  if(video.readyState>=2&&Math.abs(video.currentTime-t)<0.00001)return Promise.resolve();
  const ready=waitForVideo(video,'seeked',signal);video.currentTime=t;return ready;
}
async function modelWithAbort(signal?:AbortSignal) {
  aborted(signal);
  if(!signal)return getLandmarker();
  return new Promise<PoseLandmarker>((resolve,reject)=>{
    const cancel=()=>reject(new DOMException('分析已取消','AbortError'));
    signal.addEventListener('abort',cancel,{once:true});
    getLandmarker().then(resolve,reject).finally(()=>signal.removeEventListener('abort',cancel));
  });
}

export async function extractFrames(
  videoUrl: string,
  onProgress?: (p: number) => void,
  sampleFps = 10,
  signal?: AbortSignal,
): Promise<Frame[]> {
  aborted(signal);
  if(!Number.isFinite(sampleFps)||sampleFps<1||sampleFps>30)throw new Error('采样率无效');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    const ready = waitForVideo(video, 'loadedmetadata',signal);
    video.src = videoUrl;
    await ready;
    // Some WebM recordings lack duration metadata until the decoder reaches the end.
    if (video.duration === Infinity) await seek(video, 1e9,signal);
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0.2) throw new Error('视频时长太短或无法读取');

    if(duration>120)throw new Error('请选取 2 分钟以内的视频片段再分析');
    const landmarker = await modelWithAbort(signal);
    aborted(signal);
    const baseMs = lastModelMs + 1;
    const total = Math.max(1, Math.floor(duration * sampleFps));
    const frames: Frame[] = [];
    for (let i = 0; i < total; i++) {
      const t = i / sampleFps;
      await seek(video, t,signal);
      aborted(signal);
      lastModelMs = Math.max(lastModelMs + 1, baseMs + Math.round(t * 1000));
      const first = landmarker.detectForVideo(video, lastModelMs).landmarks?.[0];
      const lm: Landmark[] | null = first && first.length >= 29
        ? first.map(p => ({ x: p.x, y: p.y, visibility: p.visibility ?? 1 }))
        : null;
      frames.push({ t, lm, aspect:video.videoWidth/video.videoHeight });
      onProgress?.((i + 1) / total);
    }
    return frames;
  } finally {
    video.removeAttribute('src');
    video.load();
  }
}
