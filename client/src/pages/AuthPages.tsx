import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ThemeToggle } from '../components/layout/ThemeToggle';
import { useAuth } from '../providers/AuthProvider';

/**
 * Auth layout — Warm Ivory + Blush Pink + Deep Cocoa.
 * Always keeps the guest-first room option one click away.
 */
function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { configured } = useAuth();
  return (
    <div className="flex min-h-full flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4 md:px-8">
        <Link to="/" className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          <ArrowLeft size={14} aria-hidden="true" />
          Back to Aikya
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-14">
        <div
          className="aikya-enter space-y-6 rounded-[24px] border p-7 md:p-8"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="space-y-3">
            <BrandLogo compact />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-cocoa-text)' }}>
                Optional Account
              </p>
              <h1 className="mt-1 text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
                {title}
              </h1>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            </div>
          </div>

          {!configured && (
            <div
              role="status"
              className="rounded-[14px] border px-3.5 py-2.5 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-surface-blush)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              Accounts are unavailable right now, so you can jump straight in and{' '}
              <Link to="/create" className="font-semibold underline">
                start a private room
              </Link>{' '}
              as a guest anytime.
            </div>
          )}

          {children}

          <div className="border-t pt-4 text-center text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            Just want a quick call?{' '}
            <Link to="/create" className="font-semibold underline" style={{ color: 'var(--text-primary)' }}>
              Continue as a guest
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { signIn, configured } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await signIn(email, password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Hmm, that email or password didn’t match. Give it another try.');
      return;
    }
    navigate('/dashboard');
  };

  return (
    <AuthCard title="Welcome back!" subtitle="Step back into your favourite people, shared spaces, and favourite games.">
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-1.5 text-xs font-medium">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="aikya-input w-full px-3.5 py-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1.5 text-xs font-medium">
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            className="aikya-input w-full px-3.5 py-2.5 text-sm"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-[10px] px-3 py-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-blush)', color: 'var(--text-primary)' }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !configured}
          className="h-11 w-full rounded-full text-sm font-semibold transition-colors disabled:opacity-50"
          style={{ backgroundColor: 'var(--aikya-blush)', color: 'var(--text-on-blush)' }}
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>

        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
          <Link to="/forgot-password" className="hover:underline">
            Forgot password?
          </Link>
          <Link to="/register" className="font-medium hover:underline" style={{ color: 'var(--text-primary)' }}>
            Create account
          </Link>
        </div>
      </form>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { signUp, configured } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[a-z0-9_]{3,24}$/.test(username.trim().toLowerCase())) {
      setError('Pick a username with 3–24 lowercase letters, numbers, or underscores.');
      return;
    }
    setBusy(true);
    const res = await signUp(email, password, displayName, username);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Oops, we couldn’t set up your account just now. Please try again.');
      return;
    }
    if (res.needsVerification) {
      setVerificationSent(true);
      return;
    }
    navigate('/dashboard');
  };

  if (verificationSent) {
    return (
      <AuthCard title="Check your inbox" subtitle="We just sent a quick link so we know it’s really you.">
        <div className="flex flex-col items-center gap-3 py-2 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          <MailCheck size={32} style={{ color: 'var(--accent-cocoa-text)' }} aria-hidden="true" />
          <p>Open the confirmation email for <strong>{email}</strong>, then return to sign in.</p>
          <Link to="/login" className="aikya-btn-primary mt-2 inline-flex h-10 items-center px-5 text-xs">
            Go to sign in
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Make Aikya yours" subtitle="Optional — save your spaces, people, game favourites, and cozy preferences.">
      <form onSubmit={onSubmit} className="space-y-3.5">
        <label className="block space-y-1 text-xs font-medium">
          Display name
          <input
            type="text"
            required
            maxLength={40}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ananya"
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
            placeholder="ananya_k"
            className="aikya-input w-full px-3.5 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-xs font-medium">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="aikya-input w-full px-3.5 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-xs font-medium">
          Password
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="aikya-input w-full px-3.5 py-2 text-sm"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-[10px] px-3 py-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-blush)', color: 'var(--text-primary)' }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !configured}
          className="h-11 w-full rounded-full text-sm font-semibold transition-colors disabled:opacity-50"
          style={{ backgroundColor: 'var(--aikya-blush)', color: 'var(--text-on-blush)' }}
        >
          {busy ? 'Creating account…' : 'Create account'}
        </button>

        <p className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--text-primary)' }}>
            Sign in
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}

export function ForgotPasswordPage() {
  const { requestPasswordReset, configured } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await requestPasswordReset(email);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not send reset email.');
      return;
    }
    setSent(true);
  };

  return (
    <AuthCard title="Reset your password" subtitle="No worries — we’ll send a fresh link to your inbox.">
      {sent ? (
        <div className="space-y-3 text-sm" style={{ color: 'var(--text-muted)' }}>
          <p>If an account exists for <strong>{email}</strong>, a reset link has been sent.</p>
          <Link to="/login" className="aikya-btn-ghost inline-flex h-10 items-center px-4 text-xs">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-xs font-medium">
            Account email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="aikya-input w-full px-3.5 py-2.5 text-sm"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-[10px] px-3 py-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-blush)', color: 'var(--text-primary)' }}>
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !configured}
            className="h-11 w-full rounded-full text-sm font-semibold disabled:opacity-50"
            style={{ backgroundColor: 'var(--aikya-blush)', color: 'var(--text-on-blush)' }}
          >
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
          <p className="text-center text-xs">
            <Link to="/login" className="hover:underline" style={{ color: 'var(--text-muted)' }}>
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPasswordPage() {
  const { updatePassword, configured } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await updatePassword(password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not update password.');
      return;
    }
    navigate('/dashboard');
  };

  return (
    <AuthCard title="Pick a new password" subtitle="Use at least 8 characters to keep your account safe.">
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-1.5 text-xs font-medium">
          New password
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="aikya-input w-full px-3.5 py-2.5 text-sm"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-[10px] px-3 py-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-blush)', color: 'var(--text-primary)' }}>
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || !configured}
          className="h-11 w-full rounded-full text-sm font-semibold disabled:opacity-50"
          style={{ backgroundColor: 'var(--aikya-blush)', color: 'var(--text-on-blush)' }}
        >
          {busy ? 'Saving…' : 'Update password'}
        </button>
      </form>
    </AuthCard>
  );
}
