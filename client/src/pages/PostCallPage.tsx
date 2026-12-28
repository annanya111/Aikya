import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Home, Plus, RotateCcw, Star } from 'lucide-react';
import { useRoomStore } from '../stores/useRoomStore';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ThemeToggle } from '../components/layout/ThemeToggle';

function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h ${m % 60}m`;
  }
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function PostCallPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const lastCallDurationSec = useRoomStore((s) => s.lastCallDurationSec);

  // Optional, non-blocking, privacy-safe local feedback (no external analytics, zero call data)
  const [rating, setRating] = useState<number>(0);
  const [note, setNote] = useState('');
  const [feedbackState, setFeedbackState] = useState<'idle' | 'submitted' | 'skipped'>('idle');

  const onSubmitFeedback = (e: FormEvent) => {
    e.preventDefault();
    if (rating === 0 && !note.trim()) return;
    try {
      const existing = JSON.parse(window.localStorage.getItem('aikya-local-feedback') ?? '[]') as Array<{
        rating: number;
        note: string;
        at: string;
      }>;
      existing.push({ rating, note: note.trim().slice(0, 240), at: new Date().toISOString() });
      window.localStorage.setItem('aikya-local-feedback', JSON.stringify(existing.slice(-20)));
    } catch {
      // Ignore storage quota errors — feedback must never block user flow
    }
    setFeedbackState('submitted');
  };

  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4 md:px-8">
        <Link to="/"><BrandLogo compact /></Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 pb-16 text-center">
        <div className="aikya-enter aikya-card w-full space-y-5 p-9">
          <img src="/brand/brand-symbol.svg" alt="" width={44} height={44} className="mx-auto" />
          <div className="space-y-1.5">
            <h1 className="text-3xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
              Until next time!
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Hope that felt good. Your camera and mic are completely turned off now.
            </p>
          </div>

          {lastCallDurationSec !== null && (
            <div
              className="rounded-[14px] border px-4 py-2.5 text-xs"
              style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted-on-cream)' }}
            >
              Time spent together: <strong style={{ color: 'var(--text-primary)' }}>{formatDuration(lastCallDurationSec)}</strong>
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            {roomId && (
              <Link to={`/room/${roomId}`} className="aikya-btn-primary flex h-11 items-center justify-center gap-2 text-sm">
                <RotateCcw size={15} aria-hidden="true" />
                Hop back in
              </Link>
            )}
            <Link to="/create" className="aikya-btn-secondary flex h-11 items-center justify-center gap-2 text-sm">
              <Plus size={15} aria-hidden="true" />
              Start a new room
            </Link>
            <Link to="/" className="aikya-btn-ghost flex h-11 items-center justify-center gap-2 text-sm">
              <Home size={15} aria-hidden="true" />
              Back home
            </Link>
          </div>
        </div>

        {feedbackState === 'idle' && (
          <form
            onSubmit={onSubmitFeedback}
            className="aikya-enter aikya-card w-full space-y-3 p-5 text-left"
            aria-label="Optional call quality feedback"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold">How did it feel? <span className="font-normal" style={{ color: 'var(--text-muted)' }}>(optional)</span></p>
              <button
                type="button"
                onClick={() => setFeedbackState('skipped')}
                className="text-[11px] hover:underline"
                style={{ color: 'var(--text-muted)' }}
              >
                Skip
              </button>
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Call quality rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`Rate ${n} out of 5`}
                  aria-pressed={rating === n}
                  className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors"
                  style={{
                    borderColor: rating >= n ? 'var(--accent-sage-text)' : 'var(--border-subtle)',
                    backgroundColor: rating >= n ? 'var(--bg-surface-sage)' : 'transparent',
                    color: rating >= n ? 'var(--accent-sage-text)' : 'var(--text-muted)',
                  }}
                >
                  <Star size={14} fill={rating >= n ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>
              ))}
            </div>

            <input
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any quick thought on video or sound…"
              aria-label="Optional feedback note"
              className="aikya-input w-full px-3 py-2 text-xs"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Kept only on this device — never shared or recorded.
              </span>
              <button
                type="submit"
                disabled={rating === 0 && !note.trim()}
                className="aikya-btn-primary h-8 shrink-0 px-3.5 text-xs disabled:opacity-45"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {feedbackState === 'submitted' && (
          <p role="status" className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--accent-sage-text)' }}>
            <Check size={14} aria-hidden="true" /> Thanks! Saved right here on your device.
          </p>
        )}
      </main>
    </div>
  );
}
