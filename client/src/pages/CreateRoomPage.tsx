import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Copy, Lock } from 'lucide-react';
import type { CreateRoomResponse } from '@aikya/shared';
import { CLIENT_CONFIG } from '../lib/config';
import { useRoomStore } from '../stores/useRoomStore';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ThemeToggle } from '../components/layout/ThemeToggle';

/**
 * Create Room Page — Warm Ivory + Blush Pink + Dark Cocoa (single accent family).
 */
export function CreateRoomPage() {
  const navigate = useNavigate();
  const displayName = useRoomStore((s) => s.displayName);
  const setDisplayName = useRoomStore((s) => s.setDisplayName);

  const [roomName, setRoomName] = useState('');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreateRoomResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch(`${CLIENT_CONFIG.apiBaseUrl}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName: roomName.trim() || undefined }),
      });
      const data = (await res.json()) as CreateRoomResponse & { error?: { message?: string } };
      if (!res.ok || !data.roomId) {
        setError(data.error?.message ?? 'Oops, we could not make a room just now. Give it another try!');
        return;
      }
      setCreated(data);
    } catch {
      setError('We could not reach Aikya right now. Check your connection and give it another try.');
    } finally {
      setCreating(false);
    }
  };

  const inviteUrl = created ? `${window.location.origin}/room/${created.roomId}` : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('We could not copy automatically — highlight the link below to copy it.');
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between px-5 py-4 md:px-8">
        <Link to="/"><BrandLogo compact /></Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 pb-16">
        <Link
          to="/"
          className="mb-6 inline-flex w-fit items-center gap-1.5 text-sm hover:opacity-75"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowLeft size={15} aria-hidden="true" /> Back home
        </Link>

        <div className="aikya-enter aikya-card space-y-6 p-7 md:p-8">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-rose-text)' }}>
              Private Room
            </p>
            <h1 className="text-3xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
              {created ? 'Your space is ready!' : 'Let’s make a little space.'}
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {created
                ? 'Send this link to your favourite person, then step inside whenever you’re ready.'
                : 'A cozy room for the two of you — no account needed, and it clears out automatically.'}
            </p>
          </div>

          {!created ? (
            <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">What should we call you?</span>
                <input
                  type="text"
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name or nickname"
                  className="aikya-input w-full px-3.5 py-2.5 text-sm"
                />
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Give your room a name (optional)</span>
                <input
                  type="text"
                  maxLength={60}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Late night catch-up"
                  className="aikya-input w-full px-3.5 py-2.5 text-sm"
                />
              </label>

              <div
                className="flex items-start gap-2.5 rounded-[14px] border p-3.5 text-xs"
                style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted-on-cream)' }}
              >
                <Lock size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>Private for two people only, encrypted end-to-end during your call, and cleared automatically after 4 hours.</span>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium" style={{ color: 'var(--text-danger)' }}>
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={creating}
                className="aikya-btn-secondary flex h-12 w-full items-center justify-center gap-2 text-sm disabled:opacity-55"
              >
                {creating ? 'Setting up your space…' : 'Let’s Hang Out'}
                {!creating && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Share this invite link</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    aria-label="Room invitation link"
                    className="aikya-input flex-1 px-3 py-2.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="aikya-btn-ghost flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs"
                  >
                    {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/room/${created.roomId}`)}
                className="aikya-btn-secondary flex h-12 w-full items-center justify-center gap-2 text-sm"
              >
                Head inside
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          Already got an invite?{' '}
          <Link to="/join" className="font-semibold underline underline-offset-2" style={{ color: 'var(--text-primary)' }}>
            Join the Fun
          </Link>
        </p>
      </main>
    </div>
  );
}
