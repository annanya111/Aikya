import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Check, Search, UserMinus, UserPlus, Video, X } from 'lucide-react';
import type { FriendshipRecord, PublicProfileSummary } from '@aikya/shared';
import { AccountShell } from '../components/layout/AccountShell';
import { useAuth } from '../providers/AuthProvider';
import { accountApi } from '../lib/accountApi';

export function PeoplePage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PublicProfileSummary[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const loadFriends = useCallback(async () => {
    if (!user) return;
    try {
      const list = await accountApi.listFriendships();
      setFriendships(list);
    } catch {
      // non-fatal when offline
    }
  }, [user]);

  useEffect(() => {
    void loadFriends();
  }, [loadFriends]);

  const onSearch = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    try {
      const r = await accountApi.searchPeople(query.trim());
      setResults(r);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Search failed.');
    }
  };

  const sendRequest = async (recipientId: string) => {
    setNotice(null);
    try {
      await accountApi.sendFriendRequest(recipientId);
      setNotice('Friend request sent!');
      await loadFriends();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not send request.');
    }
  };

  const respond = async (id: string, action: 'accept' | 'reject' | 'block') => {
    try {
      await accountApi.respondFriendRequest(id, action);
      await loadFriends();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update request.');
    }
  };

  const remove = async (id: string) => {
    try {
      await accountApi.removeFriendship(id);
      await loadFriends();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not remove connection.');
    }
  };

  const accepted = friendships.filter((f) => f.status === 'accepted');
  const incoming = friendships.filter((f) => f.status === 'pending' && !f.isRequester);
  const outgoing = friendships.filter((f) => f.status === 'pending' && f.isRequester);

  return (
    <AccountShell
      eyebrow="My People"
      title="Your favourite people, all in one place."
      subtitle="Pick someone and make their day with a call. Find friends by username — emails stay private."
      accent="sage"
    >
      {!user ? (
        <div className="rounded-[20px] border p-6 text-sm" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          Sign in to add your favourite people, reply to requests, and invite them into a private Our Space.
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={onSearch} className="flex flex-wrap gap-2">
            <label className="relative flex-1 min-w-[220px]">
              <Search size={14} aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search username (min 2 characters)…"
                className="aikya-input w-full py-2.5 pl-9 pr-3 text-sm"
              />
            </label>
            <button type="submit" className="aikya-btn-primary h-10 px-5 text-xs">
              Search
            </button>
          </form>

          {notice && (
            <p role="status" className="rounded-[12px] border px-3.5 py-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}>
              {notice}
            </p>
          )}

          {results.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold">Search results</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {results.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 rounded-[16px] border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <p className="text-sm font-medium">{p.displayName}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>@{p.username}</p>
                    </div>
                    <button type="button" onClick={() => void sendRequest(p.id)} className="aikya-btn-primary inline-flex h-8 items-center gap-1 px-3 text-xs">
                      <UserPlus size={12} aria-hidden="true" /> Add
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {incoming.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold">Incoming requests</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {incoming.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded-[16px] border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <p className="text-sm font-medium">{f.peer.displayName}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>@{f.peer.username}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void respond(f.id, 'accept')} className="aikya-btn-primary inline-flex h-8 items-center gap-1 px-2.5 text-xs" aria-label={`Accept ${f.peer.displayName}`}>
                        <Check size={12} aria-hidden="true" /> Accept
                      </button>
                      <button type="button" onClick={() => void respond(f.id, 'reject')} className="aikya-btn-ghost inline-flex h-8 items-center px-2.5 text-xs" aria-label={`Decline ${f.peer.displayName}`}>
                        <X size={12} aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => void respond(f.id, 'block')} className="aikya-btn-ghost inline-flex h-8 items-center px-2.5 text-xs" aria-label={`Block ${f.peer.displayName}`}>
                        <Ban size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold">Friends ({accepted.length})</h2>
            {accepted.length === 0 ? (
              <p className="rounded-[16px] border p-5 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                No friends added yet. Search a username above — let&apos;s bring your people here!
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {accepted.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded-[16px] border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <p className="text-sm font-medium">{f.peer.displayName}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>@{f.peer.username}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link to="/create" className="aikya-btn-primary inline-flex h-8 items-center gap-1 px-2.5 text-xs" aria-label={`Start room with ${f.peer.displayName}`}>
                        <Video size={12} aria-hidden="true" /> Call
                      </Link>
                      <button type="button" onClick={() => void remove(f.id)} className="aikya-btn-ghost inline-flex h-8 items-center gap-1 px-2.5 text-xs" aria-label={`Remove ${f.peer.displayName}`}>
                        <UserMinus size={12} aria-hidden="true" /> Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {outgoing.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold">Pending sent ({outgoing.length})</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {outgoing.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded-[16px] border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <p className="text-sm font-medium">{f.peer.displayName}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>@{f.peer.username} · awaiting reply</p>
                    </div>
                    <button type="button" onClick={() => void remove(f.id)} className="aikya-btn-ghost h-8 px-2.5 text-xs">
                      Cancel
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </AccountShell>
  );
}
