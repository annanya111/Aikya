import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Plus, Sparkles, Star, Users } from 'lucide-react';
import type { PersonalGameStats, SharedSpaceSummary } from '@aikya/shared';
import { AccountShell } from '../components/layout/AccountShell';
import { useAuth } from '../providers/AuthProvider';
import { accountApi } from '../lib/accountApi';

export function DashboardPage() {
  const { user, profile, favourites, emailVerified } = useAuth();
  const [spaces, setSpaces] = useState<SharedSpaceSummary[]>([]);
  const [stats, setStats] = useState<PersonalGameStats | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void Promise.allSettled([accountApi.listSpaces(), accountApi.getStats()]).then(([spRes, stRes]) => {
      if (!active) return;
      if (spRes.status === 'fulfilled') setSpaces(spRes.value.spaces);
      if (stRes.status === 'fulfilled') setStats(stRes.value);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const greetingName = profile?.displayName ?? user?.user_metadata?.['display_name'] ?? 'friend';

  return (
    <AccountShell
      eyebrow="Your Home"
      title={user ? `Hey there, ${String(greetingName)}!` : 'Your cozy corner'}
      subtitle="Hop into a call right away, or keep your favourite people, shared spaces, and game memories right here."
      accent="sage"
    >
      {user && !emailVerified && (
        <div
          role="status"
          className="rounded-[14px] border px-4 py-2.5 text-xs"
          style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted-on-cream)' }}
        >
          Your email address is not yet verified. Check your inbox for the confirmation link.
        </div>
      )}

      {/* Primary quick actions */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/create"
          className="flex flex-col justify-between gap-4 rounded-[20px] border p-6 transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}
        >
          <div className="space-y-1.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]" style={{ backgroundColor: 'var(--bg-surface-sage)', color: 'var(--text-primary)' }}>
              <Plus size={18} aria-hidden="true" />
            </span>
            <h2 className="text-xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Start a private room</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Make a quick link for Just Talk, Cinema, or Aikya Play — just for two.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent-sage-text)' }}>
            Let&apos;s Hang Out <ArrowRight size={13} aria-hidden="true" />
          </span>
        </Link>

        <Link
          to="/spaces"
          className="flex flex-col justify-between gap-4 rounded-[20px] border p-6 transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}
        >
          <div className="space-y-1.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]" style={{ backgroundColor: 'var(--bg-surface-warm)', color: 'var(--text-primary)' }}>
              <Sparkles size={18} aria-hidden="true" />
            </span>
            <h2 className="text-xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Our Space</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {spaces.length > 0
                ? `${spaces.length} cozy ${spaces.length === 1 ? 'space' : 'spaces'} filled with notes and plans.`
                : 'A little corner for shared notes, plans, and bucket-list dreams.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent-sage-text)' }}>
            Explore spaces <ArrowRight size={13} aria-hidden="true" />
          </span>
        </Link>
      </section>

      {/* Honest real-data overview (no fabricated stats) */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[18px] border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            <Clock size={13} aria-hidden="true" /> Games played
          </p>
          <p className="mt-2 text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
            {user && stats ? stats.totalMatches : '—'}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {user
              ? stats && stats.totalMatches > 0
                ? `${stats.wins} won · ${stats.draws} tied`
                : 'Nothing here yet — start a round!'
              : 'Sign in to keep track of your games.'}
          </p>
        </div>

        <div className="rounded-[18px] border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            <Star size={13} aria-hidden="true" /> Favourite games
          </p>
          <p className="mt-2 text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
            {user ? favourites.length : '—'}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {user
              ? favourites.length > 0
                ? 'Ready to launch anytime you call.'
                : 'Tap the star in Aikya Play to save favourites.'
              : 'Save favourites with a free account.'}
          </p>
        </div>

        <Link
          to="/people"
          className="rounded-[18px] border p-5 transition-colors hover:opacity-90"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            <Users size={13} aria-hidden="true" /> My People
          </p>
          <p className="mt-2 text-lg font-normal" style={{ fontFamily: 'var(--font-display)' }}>
            Your favourite people
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Search by username — your email stays private, always.
          </p>
        </Link>
      </section>
    </AccountShell>
  );
}
