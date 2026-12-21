export type CameraPhase = 'idle' | 'opening' | 'previewing' | 'recording' | 'stopping';

export function canStartRecording(phase: CameraPhase): boolean {
  return phase === 'previewing';
}

export function canStopPreview(phase: CameraPhase): boolean {
  return phase === 'opening' || phase === 'previewing';
}

export function phaseAfterRecording(): CameraPhase {
  return 'idle';
}
