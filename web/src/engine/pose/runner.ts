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
    landmarkerPromise = create('GPU').catch(() => create('CPU'));
  }
  return landmarkerPromise;
}

function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });
}

export async function extractFrames(
  videoUrl: string,
  onProgress?: (p: number) => void,
  sampleFps = 10,
): Promise<Frame[]> {
  const landmarker = await getLandmarker();
  const video = document.createElement('video');
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('视频无法读取（格式不支持？）'));
  });

  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  if (duration <= 0.2) throw new Error('视频时长太短或无法读取');

  const step = 1 / sampleFps;
  const total = Math.max(1, Math.floor(duration / step));
  const frames: Frame[] = [];
  let lastT = -1;

  for (let i = 0; i < total; i++) {
    const t = Math.min(i * step, Math.max(0, duration - 0.03));
    if (t > lastT) {
      await seek(video, t);
      lastT = t;
      let lm: Landmark[] | null = null;
      try {
        const res = landmarker.detectForVideo(video, Math.round(t * 1000));
        const first = res.landmarks && res.landmarks[0];
        if (first && first.length >= 29) {
          lm = first.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility ?? 1 }));
        }
      } catch {
        lm = null;
      }
      frames.push({ t, lm });
    }
    onProgress?.((i + 1) / total);
  }

  video.src = '';
  return frames;
}
