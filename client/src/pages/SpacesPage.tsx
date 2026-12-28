import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, CheckSquare, Plus, Square, Trash2, UserPlus, Video } from 'lucide-react';
import type { FriendshipRecord, SavedBucketItem, SavedSharedNote, SharedSpaceInvitation, SharedSpaceSummary } from '@aikya/shared';
import { AccountShell } from '../components/layout/AccountShell';
import { useAuth } from '../providers/AuthProvider';
import { accountApi, AccountApiError } from '../lib/accountApi';

export function SpacesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [spaces, setSpaces] = useState<SharedSpaceSummary[]>([]);
  const [invitations, setInvitations] = useState<SharedSpaceInvitation[]>([]);
  const [newName, setNewName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const data = await accountApi.listSpaces();
      setSpaces(data.spaces);
      setInvitations(data.invitations);
    } catch {
      // ignore when offline
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      const space = await accountApi.createSpace(newName.trim());
      setNewName('');
      navigate(`/spaces/${space.id}`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not create space.');
    }
  };

  const onRespond = async (invId: string, accept: boolean) => {
    try {
      await accountApi.respondSpaceInvite(invId, accept);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update invitation.');
    }
  };

  const pendingIncoming = invitations.filter((i) => i.status === 'pending' && i.invitedUser.id === user?.id);

  return (
    <AccountShell
      eyebrow="Our Space"
      title="A little corner for all your shared memories."
      subtitle="Keep your plans, notes, and little dreams together between calls — just for the two of you."
      accent="rose"
    >
      {!user ? (
        <div className="rounded-[20px] border p-6 text-sm" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          Sign in to start an Our Space, invite your favourite person, and save notes or bucket-list dreams together.
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={onCreate} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={60}
              placeholder="Name your space (e.g. Weekend Plans)…"
              className="aikya-input flex-1 min-w-[220px] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
            >
              <Plus size={14} aria-hidden="true" /> Create space
            </button>
          </form>

          {notice && <p role="status" className="text-xs font-medium">{notice}</p>}

          {pendingIncoming.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold">Pending invitations</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {pendingIncoming.map((inv) => (
                  <li key={inv.id} className="flex items-center justify-between gap-2 rounded-[16px] border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <p className="text-sm font-medium">{inv.spaceName}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Invited by {inv.invitedBy.displayName}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void onRespond(inv.id, true)}
                        className="rounded-full px-3 py-1.5 text-xs font-semibold"
                        style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
                      >
                        Accept
                      </button>
                      <button type="button" onClick={() => void onRespond(inv.id, false)} className="aikya-btn-ghost px-3 py-1.5 text-xs">
                        Decline
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {spaces.length === 0 ? (
            <p className="rounded-[18px] border p-6 text-sm" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              Nothing here yet! Create your first shared space above and start collecting plans together.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {spaces.map((s) => (
                <Link
                  key={s.id}
                  to={`/spaces/${s.id}`}
                  className="flex flex-col gap-2 rounded-[20px] border p-5 transition-colors hover:opacity-95"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}
                >
                  <h3 className="text-xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>{s.name}</h3>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {s.partner ? `With ${s.partner.displayName} (@${s.partner.username})` : 'Waiting for a second member'}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </AccountShell>
  );
}

export function SpaceDetailPage() {
  const { spaceId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [space, setSpace] = useState<SharedSpaceSummary | null>(null);
  const [notes, setNotes] = useState<SavedSharedNote[]>([]);
  const [bucket, setBucket] = useState<SavedBucketItem[]>([]);
  const [friends, setFriends] = useState<FriendshipRecord[]>([]);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [bucketTitle, setBucketTitle] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !spaceId) return;
    try {
      const detail = await accountApi.getSpaceDetail(spaceId);
      setSpace(detail.space);
      setNotes(detail.notes);
      setBucket(detail.bucketItems);
      if (!detail.space.partner) {
        const list = await accountApi.listFriendships().catch(() => []);
        setFriends(list.filter((f) => f.status === 'accepted'));
      } else {
        setFriends([]);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not load shared space.');
    }
  }, [spaceId, user]);

  const onInviteFriend = async (friendUserId: string, friendName: string) => {
    setInvitingId(friendUserId);
    setNotice(null);
    try {
      await accountApi.inviteToSpace(spaceId, friendUserId);
      setNotice(`Invitation sent to ${friendName}.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not send invitation.');
    } finally {
      setInvitingId(null);
    }
  };

  useEffect(() => {
    void load();
  }, [load]);

  const onAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    try {
      const created = await accountApi.createNote(spaceId, { title: noteTitle.trim(), content: noteContent });
      setNotes((prev) => [created, ...prev]);
      setNoteTitle('');
      setNoteContent('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not save note.');
    }
  };

  const onSaveNote = async (note: SavedSharedNote) => {
    try {
      const updated = await accountApi.updateNote(spaceId, note.id, {
        title: note.title,
        content: note.content,
        expectedVersion: note.version,
      });
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      setNotice('Note saved.');
    } catch (err) {
      if (err instanceof AccountApiError && err.status === 409) {
        setNotice('Your person just updated this note — grabbed the latest version!');
        await load();
        return;
      }
      setNotice(err instanceof Error ? err.message : 'Could not update note.');
    }
  };

  const onDeleteNote = async (noteId: string) => {
    await accountApi.deleteNote(spaceId, noteId);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  const onAddBucket = async (e: FormEvent) => {
    e.preventDefault();
    if (!bucketTitle.trim()) return;
    try {
      const item = await accountApi.createBucketItem(spaceId, { title: bucketTitle.trim(), description: '' });
      setBucket((prev) => [item, ...prev]);
      setBucketTitle('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not add item.');
    }
  };

  const onToggleBucket = async (item: SavedBucketItem) => {
    const updated = await accountApi.updateBucketItem(spaceId, item.id, { isCompleted: !item.isCompleted });
    setBucket((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const onDeleteBucket = async (itemId: string) => {
    await accountApi.deleteBucketItem(spaceId, itemId);
    setBucket((prev) => prev.filter((b) => b.id !== itemId));
  };

  const onLeave = async () => {
    await accountApi.leaveSpace(spaceId);
    navigate('/spaces');
  };

  const completedCount = bucket.filter((b) => b.isCompleted).length;

  return (
    <AccountShell
      eyebrow="Our Space"
      title={space?.name ?? 'Shared Space'}
      subtitle={space?.partner ? `Shared with ${space.partner.displayName} (@${space.partner.username})` : 'Just for the two of you.'}
      accent="rose"
    >
      {notice && (
        <p role="status" className="rounded-[12px] border px-3.5 py-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}>
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Link to="/create" className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>
          <Video size={13} aria-hidden="true" /> Start a call
        </Link>
        <Link to="/spaces" className="aikya-btn-ghost inline-flex h-9 items-center px-4 text-xs">
          All spaces
        </Link>
        {user && (
          <button type="button" onClick={() => void onLeave()} className="aikya-btn-ghost ml-auto h-9 px-4 text-xs">
            Leave space
          </button>
        )}
      </div>

      {user && space && !space.partner && (
        <section
          className="space-y-3 rounded-[18px] border p-4"
          style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Invite your person</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted-on-cream)' }}>
              Each space is cozy and made for two. Pick someone from My People to bring in!
            </p>
          </div>
          {friends.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted-on-cream)' }}>
              Nobody in My People yet — <Link to="/people" className="font-semibold underline">add your person</Link> first!
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {friends.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    disabled={invitingId === f.peer.id}
                    onClick={() => void onInviteFriend(f.peer.id, f.peer.displayName)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium disabled:opacity-50"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--aikya-dusty-rose)' }}
                  >
                    <UserPlus size={12} style={{ color: 'var(--accent-rose-text)' }} aria-hidden="true" />
                    Invite {f.peer.displayName} (@{f.peer.username})
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {user && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Shared Notes */}
          <section className="space-y-4 rounded-[20px] border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Shared notes</h2>
            <form onSubmit={onAddNote} className="space-y-2">
              <input
                type="text"
                placeholder="Note title…"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                maxLength={100}
                className="aikya-input w-full px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                placeholder="Write something to save for next time…"
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                maxLength={8000}
                className="aikya-input w-full px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-full px-4 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
              >
                Add note
              </button>
            </form>

            <ul className="space-y-3">
              {notes.map((note) => (
                <li key={note.id} className="space-y-2 rounded-[14px] border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <input
                    type="text"
                    value={note.title}
                    onChange={(e) => setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, title: e.target.value } : n)))}
                    className="w-full bg-transparent text-sm font-medium outline-none"
                  />
                  <textarea
                    rows={2}
                    value={note.content}
                    onChange={(e) => setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, content: e.target.value } : n)))}
                    className="w-full bg-transparent text-xs outline-none"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" onClick={() => void onSaveNote(note)} className="aikya-btn-ghost inline-flex h-7 items-center gap-1 px-2.5 text-[11px]">
                      <Check size={12} aria-hidden="true" /> Save
                    </button>
                    <button type="button" onClick={() => void onDeleteNote(note.id)} className="aikya-btn-ghost inline-flex h-7 items-center px-2 text-[11px]" aria-label={`Delete ${note.title}`}>
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Bucket List */}
          <section className="space-y-4 rounded-[20px] border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Bucket list</h2>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {completedCount}/{bucket.length} done
              </span>
            </div>

            <form onSubmit={onAddBucket} className="flex gap-2">
              <input
                type="text"
                placeholder="Add something to do together…"
                value={bucketTitle}
                onChange={(e) => setBucketTitle(e.target.value)}
                maxLength={120}
                className="aikya-input flex-1 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-full px-4 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
              >
                Add
              </button>
            </form>

            <ul className="space-y-2">
              {bucket.map((item) => (
                <li key={item.id} className="flex items-center gap-2.5 rounded-[12px] border px-3 py-2.5 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => void onToggleBucket(item)}
                    aria-label={item.isCompleted ? `Mark ${item.title} incomplete` : `Mark ${item.title} complete`}
                  >
                    {item.isCompleted ? (
                      <CheckSquare size={16} style={{ color: 'var(--accent-rose-text)' }} aria-hidden="true" />
                    ) : (
                      <Square size={16} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                    )}
                  </button>
                  <span className={item.isCompleted ? 'flex-1 line-through opacity-60' : 'flex-1'}>{item.title}</span>
                  <button type="button" onClick={() => void onDeleteBucket(item.id)} aria-label={`Delete ${item.title}`} className="opacity-60 hover:opacity-100">
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </AccountShell>
  );
}
