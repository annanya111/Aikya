import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock, Home, LogOut, Sparkles, User, Users } from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../../providers/AuthProvider';

interface AccountShellProps {
  title: string;
  eyebrow: string;
  subtitle?: string;
  accent?: 'sage' | 'rose' | 'blush';
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/people', label: 'My People', icon: Users },
  { to: '/spaces', label: 'Our Space', icon: Sparkles },
  { to: '/history', label: 'History', icon: Clock },
  { to: '/profile', label: 'Profile', icon: User },
];

export function AccountShell({ title, eyebrow, subtitle, accent = 'sage', children }: AccountShellProps) {
  const { pathname } = useLocation();
  const { user, configured, signOut } = useAuth();

  const accentColor =
    accent === 'rose'
      ? 'var(--accent-rose-text)'
      : accent === 'blush'
        ? 'var(--accent-cocoa-text)'
        : 'var(--accent-sage-text)';

  return (
    <div className="flex min-h-full flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 94%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 md:px-8">
          <Link to="/" aria-label="Aikya home" className="shrink-0">
            <BrandLogo compact />
          </Link>

          <nav aria-label="Account navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = pathname === to || pathname.startsWith(`${to}/`);
              return (
                <Link
                  key={to}
                  to={to}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface-warm)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  <Icon size={13} aria-hidden="true" />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="aikya-btn-ghost hidden h-8 items-center gap-1.5 px-3 text-xs sm:inline-flex"
              >
                <LogOut size={13} aria-hidden="true" />
                Sign out
              </button>
            ) : (
              <Link to="/login" className="aikya-btn-ghost hidden h-8 items-center px-3 text-xs sm:inline-flex">
                Sign in
              </Link>
            )}
            <ThemeToggle />
          </div>
        </div>

        {/* Mobile sub-nav */}
        <nav
          aria-label="Account navigation mobile"
          className="flex items-center gap-1 overflow-x-auto border-t px-4 py-2 md:hidden"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || pathname.startsWith(`${to}/`);
            return (
              <Link
                key={to}
                to={to}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium"
                style={{
                  backgroundColor: active ? 'var(--bg-surface-warm)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                <Icon size={12} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-5 py-8 md:px-8 md:py-10">
        {!configured && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border px-4 py-3 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-surface-warm)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted-on-cream)',
            }}
          >
            <span>
              <strong>Guest mode is ready to go.</strong> Accounts aren&apos;t turned on here right now, so feel free to look around or jump straight into a private room.
            </span>
            <Link to="/create" className="aikya-btn-primary inline-flex h-8 shrink-0 items-center px-3.5 text-xs">
              Let&apos;s Hang Out
            </Link>
          </div>
        )}

        <header className="space-y-1.5 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: accentColor }}>
            {eyebrow}
          </p>
          <h1 className="text-3xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
            {title}
          </h1>
          {subtitle && (
            <p className="max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {subtitle}
            </p>
          )}
        </header>

        {children}
      </main>
    </div>
  );
}
