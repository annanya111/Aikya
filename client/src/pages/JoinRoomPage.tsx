import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { RoomPublicStatus } from '@aikya/shared';
import { CLIENT_CONFIG } from '../lib/config';
import { useRoomStore } from '../stores/useRoomStore';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ThemeToggle } from '../components/layout/ThemeToggle';

function extractRoomId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/room\/([A-Za-z0-9_-]{12,32})/);
  return match?.[1] ?? trimmed;
}

/**
 * Join Room Page — Warm Ivory + Blush Pink + Dark Cocoa (single accent family).
 */
export function JoinRoomPage() {
  const navigate = useNavigate();
  const displayName = useRoomStore((s) => s.displayName);
  const setDisplayName = useRoomStore((s) => s.setDisplayName);

  const [joinInput, setJoinInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    const id = extractRoomId(joinInput);
    if (!id) {
      setError('Pop in an invite link or room code first.');
      return;
    }

    setError(null);
    setChecking(true);
    try {
      const res = await fetch(`${CLIENT_CONFIG.apiBaseUrl}/api/rooms/${encodeURIComponent(id)}`);
      const data = (await res.json()) as RoomPublicStatus & { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? 'We couldn’t find that room. Double-check the link and try again.');
        return;
      }
      if (data.isFull) {
        setError('Looks like this room already has two people inside.');
        return;
      }
      navigate(`/room/${id}`);
    } catch {
      setError('We couldn’t reach Aikya right now. Give it another try in a moment.');
    } finally {
      setChecking(false);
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

        <form onSubmit={(e) => void handleJoin(e)} className="aikya-enter aikya-card space-y-5 p-7 md:p-8">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-rose-text)' }}>
              Come on in
            </p>
            <h1 className="text-3xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
              Got an invite? Come on in!
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Your next little hangout is just a link away.
            </p>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Invite link or room code</span>
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Paste the link or code here"
              className="aikya-input w-full px-3.5 py-2.5 text-sm"
            />
          </label>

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

          {error && (
            <p
              role="alert"
              className="rounded-[12px] border px-3.5 py-2.5 text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-surface-blush)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || !joinInput.trim()}
            className="aikya-btn-secondary flex h-12 w-full items-center justify-center gap-2 text-sm disabled:opacity-50"
          >
            {checking ? 'Finding your room…' : 'Join the Fun'}
            {!checking && <ArrowRight size={16} aria-hidden="true" />}
          </button>
        </form>

        <p className="mt-5 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          Want to start your own?{' '}
          <Link to="/create" className="font-semibold underline underline-offset-2" style={{ color: 'var(--text-primary)' }}>
            Let&apos;s Hang Out
          </Link>
        </p>
      </main>
    </div>
  );
}
