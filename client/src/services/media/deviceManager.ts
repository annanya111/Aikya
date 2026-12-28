export interface FriendlyMediaError {
  code: string;
  message: string;
}

export function mapMediaError(err: unknown): FriendlyMediaError {
  if (!(err instanceof DOMException) && !(err instanceof Error)) {
    return { code: 'UNKNOWN', message: 'Unable to access camera or microphone.' };
  }
  switch (err.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return {
        code: 'PERMISSION_DENIED',
        message: 'Camera or microphone access was blocked. Allow permissions in your browser address bar and try again.',
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        code: 'DEVICE_NOT_FOUND',
        message: 'No matching camera or microphone was found. Check that your device is connected.',
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        code: 'DEVICE_BUSY',
        message: 'Your camera or microphone appears to be in use by another app or tab.',
      };
    case 'OverconstrainedError':
      return {
        code: 'OVERCONSTRAINED',
        message: 'The selected device could not match the requested settings. Try switching devices.',
      };
    default:
      return {
        code: err.name || 'MEDIA_ERROR',
        message: 'Could not start media devices. Please check your browser permissions.',
      };
  }
}

export async function listMediaDevices(): Promise<{
  cameras: MediaDeviceInfo[];
  microphones: MediaDeviceInfo[];
  speakers: MediaDeviceInfo[];
}> {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return { cameras: [], microphones: [], speakers: [] };
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  return {
    cameras: devices.filter((d) => d.kind === 'videoinput'),
    microphones: devices.filter((d) => d.kind === 'audioinput'),
    speakers: devices.filter((d) => d.kind === 'audiooutput'),
  };
}

export async function acquireCameraAndMic(options?: {
  audioDeviceId?: string;
  videoDeviceId?: string;
  audioEnabled?: boolean;
  videoEnabled?: boolean;
}): Promise<MediaStream> {
  const wantAudio = options?.audioEnabled ?? true;
  const wantVideo = options?.videoEnabled ?? true;

  const constraints: MediaStreamConstraints = {
    audio: wantAudio
      ? {
          ...(options?.audioDeviceId ? { deviceId: { exact: options.audioDeviceId } } : {}),
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      : false,
    video: wantVideo
      ? {
          ...(options?.videoDeviceId ? { deviceId: { exact: options.videoDeviceId } } : {}),
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 30 },
        }
      : false,
  };

  return navigator.mediaDevices.getUserMedia(constraints);
}

export function stopStreamTracks(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}
