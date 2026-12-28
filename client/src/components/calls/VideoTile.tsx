import { useEffect, useRef } from 'react';
import { MicOff, VideoOff } from 'lucide-react';

interface VideoTileProps {
  stream: MediaStream | null;
  label: string;
  muted?: boolean;
  mirror?: boolean;
  cameraOff?: boolean;
  micMuted?: boolean;
  hidden?: boolean;
  className?: string;
}

export function VideoTile({
  stream,
  label,
  muted = false,
  mirror = false,
  cameraOff = false,
  micMuted = false,
  hidden = false,
  className = '',
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      void el.play().catch(() => undefined);
    }
  }, [stream, hidden]);

  if (hidden) return null;

  const hasLiveVideo = Boolean(stream?.getVideoTracks().some((t) => t.readyState === 'live')) && !cameraOff;

  return (
    <div
      className={`relative overflow-hidden rounded-[20px] border ${className}`}
      style={{
        backgroundColor: 'var(--bg-stage)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={`h-full w-full object-cover ${mirror ? 'mirror-video' : ''} ${hasLiveVideo ? 'opacity-100' : 'opacity-0'}`}
      />
      {!hasLiveVideo && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2"
          style={{ color: '#F5EBDD' }}
        >
          <div
            className="flex h-14 w-14 items-center justify-center rounded-full text-xl font-medium"
            style={{
              backgroundColor: 'rgba(163, 184, 153, 0.2)',
              color: '#F5EBDD',
              fontFamily: 'var(--font-display)',
            }}
          >
            {label.trim().charAt(0).toUpperCase() || 'A'}
          </div>
          <span className="flex items-center gap-1.5 text-xs opacity-80">
            <VideoOff size={13} />
            {cameraOff ? 'Camera off' : 'Waiting for video'}
          </span>
        </div>
      )}
      <div
        className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
        style={{
          backgroundColor: 'rgba(32, 45, 38, 0.78)',
          color: '#F5EBDD',
        }}
      >
        <span>{label}</span>
        {micMuted && <MicOff size={12} aria-label="Muted" style={{ color: '#EBC5CA' }} />}
      </div>
    </div>
  );
}
