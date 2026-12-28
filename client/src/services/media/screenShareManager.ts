export type ShareSurface = 'browser' | 'window' | 'monitor' | 'unknown';

export interface ScreenCaptureResult {
  stream: MediaStream;
  hasAudio: boolean;
  surface: ShareSurface;
  audioChannelCount: number | null;
}

function normalizeSurface(raw?: string): ShareSurface {
  if (raw === 'browser' || raw === 'window' || raw === 'monitor') return raw;
  return 'unknown';
}

export async function startScreenCapture(onEnded: () => void): Promise<ScreenCaptureResult> {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
    throw new Error('Screen sharing is not supported on this browser or device. Try desktop Chrome or Edge.');
  }

  // Request high-fidelity media audio WITHOUT speech-oriented noise suppression
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: {
      frameRate: { ideal: 30, max: 60 },
    },
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: { ideal: 2 },
    } as MediaTrackConstraints,
  });

  const videoTrack = stream.getVideoTracks()[0];
  if (!videoTrack) {
    for (const t of stream.getTracks()) t.stop();
    throw new Error('No screen video track was returned by your browser.');
  }

  videoTrack.contentHint = 'motion';
  videoTrack.addEventListener('ended', onEnded, { once: true });

  const settings = videoTrack.getSettings() as MediaTrackSettings & { displaySurface?: string };
  const surface = normalizeSurface(settings.displaySurface);

  const audioTrack = stream.getAudioTracks()[0];
  const hasAudio = Boolean(audioTrack);
  const audioChannelCount = audioTrack?.getSettings().channelCount ?? null;

  return {
    stream,
    hasAudio,
    surface,
    audioChannelCount,
  };
}
