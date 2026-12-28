import { useState } from 'react';
import {
  Car,
  CircleDot,
  Dices,
  Flag,
  Heart,
  HelpCircle,
  MessageCircle,
  Palette,
  Search,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Users,
  X,
} from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  type GameCatalogItem,
  type GameCategoryId,
} from '../../data/gameCatalog';
import { useCall } from '../../providers/CallProvider';
import { useAuth } from '../../providers/AuthProvider';
import { useRoomStore } from '../../stores/useRoomStore';

function gameIcon(item: GameCatalogItem) {
  const props = { size: 18, 'aria-hidden': true as const };
  switch (item.id) {
    case 'ludo': return <Dices {...props} />;
    case 'chess': return <Swords {...props} />;
    case 'tic-tac-toe':
    case 'connect-four':
    case 'memory-match': return <CircleDot {...props} />;
    case 'truth-or-dare':
    case 'would-you-rather':
    case 'never-have-i-ever':
    case 'two-truths-lie':
    case 'deep-talk':
    case 'how-well-know-me':
    case 'emoji-challenge': return <MessageCircle {...props} />;
    case 'deck-friends': return <Heart {...props} />;
    case 'mini-racing':
    case 'traffic-dodge': return <Car {...props} />;
    case 'mini-golf':
    case 'air-hockey': return <Target {...props} />;
    case 'draw-guess':
    case 'whiteboard': return <Palette {...props} />;
    case 'pomodoro':
    case 'study-together':
    case 'virtual-coffee':
    case 'virtual-date':
    case 'shared-notes':
    case 'bucket-list':
    case 'quizzes': return <Sparkles {...props} />;
    default:
      return item.category === 'party' ? <HelpCircle {...props} /> : <Flag {...props} />;
  }
}

interface PlayLobbyViewProps {
  onExitView: () => void;
}

export function PlayLobbyView({ onExitView }: PlayLobbyViewProps) {
  const [category, setCategory] = useState<GameCategoryId>('all');
  const [query, setQuery] = useState('');
  const { sendGameInvite } = useCall();
  const { user, favourites, toggleFavourite } = useAuth();
  const peer = useRoomStore((s) => s.peer);
  const pendingInvite = useRoomStore((s) => s.pendingInvite);

  const q = query.trim().toLowerCase();
  const filtered = GAME_CATALOG.filter((g) => {
    const matchCat = category === 'all' || g.category === category;
    const matchQ = !q || g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const canInvite = Boolean(peer?.connected) && !pendingInvite;

  return (
    <div className="aikya-enter mx-auto flex h-full w-full max-w-5xl flex-col gap-5 overflow-y-auto px-1 pb-24 pr-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-rose-text)' }}>
            Aikya Play &amp; Together
          </p>
          <h2 className="text-2xl font-normal md:text-3xl" style={{ fontFamily: 'var(--font-display)' }}>
            A little friendly competition, anyone?
          </h2>
          <p className="max-w-xl text-sm" style={{ color: 'var(--text-muted)' }}>
            Pick a game or cozy activity — both of you play right here, no screen sharing needed, and your cameras stay on the whole time.
          </p>
        </div>
        <button type="button" onClick={onExitView} className="aikya-btn-ghost flex h-10 items-center gap-1.5 px-4 text-xs">
          <X size={14} aria-hidden="true" />
          Back to Just Talk
        </button>
      </div>

      {/* Category Filter + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Game categories">
          {GAME_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className="rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--aikya-dusty-rose-deep)' : 'var(--bg-surface)',
                  color: active ? '#FAF7F2' : 'var(--text-primary)',
                  borderColor: active ? 'var(--aikya-dusty-rose-deep)' : 'var(--border-subtle)',
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <label className="relative w-full sm:w-56">
          <Search size={14} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search games…"
            className="aikya-input w-full py-1.5 pl-8 pr-3 text-xs"
          />
        </label>
      </div>

      {!peer?.connected && (
        <p className="rounded-[12px] border px-3.5 py-2.5 text-xs" style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted-on-cream)' }}>
          Send your invite link first — once your person pops in, tap <strong>Let&apos;s Play</strong> on anything below!
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between gap-3 rounded-[20px] border p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: item.flagship ? 'var(--aikya-dusty-rose)' : 'var(--border-subtle)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-[14px]"
                  style={{ backgroundColor: 'rgba(184, 121, 133, 0.14)', color: 'var(--accent-rose-text)' }}
                >
                  {gameIcon(item)}
                </div>
                <div className="flex items-center gap-1.5">
                  {user && (
                    <button
                      type="button"
                      onClick={() => void toggleFavourite(item.playableId)}
                      aria-label={favourites.includes(item.playableId) ? `Remove ${item.name} from favourites` : `Save ${item.name} to favourites`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors"
                      style={{
                        borderColor: favourites.includes(item.playableId) ? 'var(--aikya-dusty-rose)' : 'var(--border-subtle)',
                        color: favourites.includes(item.playableId) ? 'var(--accent-rose-text)' : 'var(--text-muted)',
                      }}
                    >
                      <Star size={12} fill={favourites.includes(item.playableId) ? 'currentColor' : 'none'} aria-hidden="true" />
                    </button>
                  )}
                  {item.flagship && (
                    <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: 'rgba(184, 121, 133, 0.18)', color: 'var(--accent-rose-text)' }}>
                      Featured
                    </span>
                  )}
                  <span className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    {item.duration}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-medium" style={{ fontFamily: 'var(--font-display)' }}>
                  {item.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {item.description}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t pt-3 text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                {item.adultOptIn ? <Shield size={12} aria-hidden="true" /> : <Users size={12} aria-hidden="true" />}
                {item.players}
              </span>
              <button
                type="button"
                disabled={!canInvite}
                onClick={() => sendGameInvite(item.playableId)}
                className="rounded-full px-3.5 py-1.5 text-[11px] font-semibold disabled:opacity-40"
                style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
              >
                Let&apos;s Play
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
