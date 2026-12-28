import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import type { GameHistoryEntry, PersonalGameStats } from '@aikya/shared';
import { AccountShell } from '../components/layout/AccountShell';
import { useAuth } from '../providers/AuthProvider';
import { accountApi } from '../lib/accountApi';
import { GAME_CATALOG } from '../data/gameCatalog';

export function HistoryPage() {
  const { user, favourites, toggleFavourite } = useAuth();
  const [history, setHistory] = useState<GameHistoryEntry[]>([]);
  const [stats, setStats] = useState<PersonalGameStats | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void Promise.allSettled([accountApi.listHistory(50), accountApi.getStats()]).then(([hRes, sRes]) => {
      if (!active) return;
      if (hRes.status === 'fulfilled') setHistory(hRes.value);
      if (sRes.status === 'fulfilled') setStats(sRes.value);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const favItems = GAME_CATALOG.filter((g) => favourites.includes(g.playableId));

  return (
    <AccountShell
      eyebrow="Aikya Play"
      title="Games & favourites"
      subtitle="See how your past matches went. Your conversation cards and personal answers are never saved."
      accent="rose"
    >
      {!user ? (
        <div className="rounded-[20px] border p-6 text-sm" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          Sign in to see your game results, scores, and starred favourites.
        </div>
      ) : (
        <div className="space-y-6">
          <section className="grid gap-3 sm:grid-cols-4">
            {[
              ['Matches', stats?.totalMatches ?? 0],
              ['Wins', stats?.wins ?? 0],
              ['Losses', stats?.losses ?? 0],
              ['Draws', stats?.draws ?? 0],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-[16px] border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</p>
                <p className="mt-1 text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>{val}</p>
              </div>
            ))}
          </section>

          {favItems.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold">Favourite games</h2>
              <div className="flex flex-wrap gap-2">
                {favItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void toggleFavourite(item.playableId)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--aikya-dusty-rose)' }}
                  >
                    <Star size={12} fill="currentColor" style={{ color: 'var(--accent-rose-text)' }} aria-hidden="true" />
                    {item.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold">Recent matches</h2>
            {history.length === 0 ? (
              <p className="rounded-[16px] border p-5 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                Nothing here yet! Play Ludo, Chess, Connect Four, or Tic-Tac-Toe inside a room while signed in to remember the scores.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-[16px] border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <table className="w-full text-left text-xs">
                  <thead style={{ backgroundColor: 'var(--bg-surface-warm)', color: 'var(--text-muted-on-cream)' }}>
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Game</th>
                      <th className="px-4 py-2.5 font-semibold">Result</th>
                      <th className="px-4 py-2.5 font-semibold">Score</th>
                      <th className="px-4 py-2.5 font-semibold">Duration</th>
                      <th className="px-4 py-2.5 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.sessionId} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-4 py-2.5 font-medium">{h.gameName}</td>
                        <td className="px-4 py-2.5 capitalize">{h.result}</td>
                        <td className="px-4 py-2.5">{h.myScore} – {h.opponentScore}</td>
                        <td className="px-4 py-2.5">{h.durationSeconds}s</td>
                        <td className="px-4 py-2.5" style={{ color: 'var(--text-muted)' }}>
                          {new Date(h.completedAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AccountShell>
  );
}
