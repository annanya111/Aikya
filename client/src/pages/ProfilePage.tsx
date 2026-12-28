import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { AccountShell } from '../components/layout/AccountShell';
import { useAuth } from '../providers/AuthProvider';
import { accountApi } from '../lib/accountApi';

export function ProfilePage() {
  const { user, profile, refreshProfile, deleteAccount } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setBio(profile.bio);
    setAvatarUrl(profile.avatarUrl ?? '');
  }, [profile]);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      await accountApi.updateProfile({
        displayName: displayName.trim(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim() ? avatarUrl.trim() : null,
      });
      await refreshProfile();
      setStatusMsg('All saved! Looking good.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    setBusy(true);
    const res = await deleteAccount();
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not delete account.');
      return;
    }
    navigate('/');
  };

  return (
    <AccountShell
      eyebrow="Your Account"
      title="Your profile"
      subtitle="Friends only see your display name, username, and optional photo — your email stays private."
      accent="sage"
    >
      {!user ? (
        <div className="rounded-[20px] border p-6 text-sm" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          Sign in to personalise your profile, keep your preferences in sync, or manage your account.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr]">
          <form
            onSubmit={onSave}
            className="space-y-4 rounded-[20px] border p-6"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <label className="block space-y-1 text-xs font-medium">
              Display name
              <input
                type="text"
                required
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="aikya-input w-full px-3.5 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium">
              Username
              <input
                type="text"
                required
                minLength={3}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                className="aikya-input w-full px-3.5 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium">
              Short bio
              <textarea
                rows={3}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="aikya-input w-full px-3.5 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium">
              Photo link (optional)
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://…"
                className="aikya-input w-full px-3.5 py-2 text-sm"
              />
            </label>

            {statusMsg && <p role="status" className="text-xs font-medium" style={{ color: 'var(--text-success)' }}>{statusMsg}</p>}
            {errorMsg && <p role="alert" className="text-xs font-medium" style={{ color: 'var(--action-danger-bg)' }}>{errorMsg}</p>}

            <button type="submit" disabled={busy} className="aikya-btn-primary h-10 px-5 text-xs disabled:opacity-50">
              {busy ? 'Saving…' : 'Save My Changes'}
            </button>
          </form>

          <aside
            className="space-y-4 rounded-[20px] border p-6"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="text-lg font-normal" style={{ fontFamily: 'var(--font-display)' }}>Privacy &amp; deletion</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Aikya never records video calls, voices, shared screens, or Truth or Dare answers. Deleting your account removes your profile, saved preferences, and friend connections.
            </p>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="aikya-btn-ghost inline-flex h-9 items-center gap-1.5 px-4 text-xs"
              >
                <Trash2 size={13} aria-hidden="true" />
                Delete account
              </button>
            ) : (
              <div className="space-y-2.5 rounded-[12px] border p-3.5" style={{ borderColor: 'var(--action-danger-bg)' }}>
                <p className="text-xs font-medium">This permanently deletes your account and cannot be undone.</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onDelete()}
                    className="rounded-full px-3.5 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--action-danger-bg)', color: 'var(--action-danger-fg)' }}
                  >
                    Confirm delete
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="aikya-btn-ghost px-3 py-1.5 text-xs">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </AccountShell>
  );
}
