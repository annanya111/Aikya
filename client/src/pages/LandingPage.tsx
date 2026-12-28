import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Gamepad2,
  Lock,
  Monitor,
  Plus,
  Sparkles,
  Video,
} from 'lucide-react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ThemeToggle } from '../components/layout/ThemeToggle';
import { TOGETHER_ACTIVITIES } from '../data/gameCatalog';
import { useAuth } from '../providers/AuthProvider';

/**
 * Editorial Landing Page — Warm Ivory + Sage Green + Deep Forest ONLY.
 * Zero pink/green mixing, zero fake testimonials, zero fabricated metrics.
 */
export function LandingPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-full flex-col">
      {/* Minimal Navigation */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3.5 md:px-8">
          <Link to="/" aria-label="Aikya home">
            <BrandLogo compact />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm md:flex" style={{ color: 'var(--text-muted)' }}>
            <a href="#experiences" className="hover:opacity-75">What you can do</a>
            <a href="#how-it-works" className="hover:opacity-75">How it works</a>
            <a href="#privacy" className="hover:opacity-75">Privacy</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to={user ? '/dashboard' : '/login'}
              className="hidden px-2.5 text-xs font-medium hover:underline sm:inline-flex"
              style={{ color: 'var(--text-muted)' }}
            >
              {user ? 'Home' : 'Sign in'}
            </Link>
            <Link to="/join" className="aikya-btn-ghost hidden h-9 items-center px-4 text-xs sm:inline-flex">
              Join the Fun
            </Link>
            <Link to="/create" className="aikya-btn-primary hidden h-9 items-center px-4 text-xs sm:inline-flex">
              Let&apos;s Hang Out
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Editorial Hero Section */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-16 pt-12 md:px-8 md:pb-24 md:pt-20 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="aikya-enter space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--accent-sage-text)' }}>
              Aikya · Two worlds. One moment.
            </p>
            <h1
              className="font-normal"
              style={{
                fontSize: 'var(--text-hero)',
                lineHeight: '1.08',
                color: 'var(--text-primary)',
              }}
            >
              Different places.{' '}
              <em className="italic" style={{ color: 'var(--accent-sage-text)' }}>
                Same little moments.
              </em>
            </h1>
            <p className="max-w-xl text-base leading-relaxed md:text-lg" style={{ color: 'var(--text-muted)' }}>
              A cozy, private spot for two. Hop on video, share your screen, play a quick game, or just catch up — all from one simple link.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/create" className="aikya-btn-primary inline-flex h-12 items-center gap-2 px-6 text-sm">
                <Plus size={16} aria-hidden="true" />
                Let&apos;s Hang Out
              </Link>
              <Link to="/join" className="aikya-btn-ghost inline-flex h-12 items-center gap-2 px-6 text-sm">
                <span>Join the Fun</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              No sign-up needed · Private for two · Never recorded
            </p>
          </div>

          {/* Authentic Product Interface Preview (Styled Wireframe — clearly illustrative) */}
          <div
            className="aikya-enter rounded-[28px] border p-4 md:p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-medium)',
            }}
            aria-label="Illustrative preview of an Aikya private room"
          >
            <div className="mb-3 flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--text-primary)' }}>
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--aikya-sage)' }} />
                Evening Catch-up
              </span>
              <div className="flex items-center gap-1 rounded-full border p-0.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-warm)' }}>
                <span className="rounded-full px-2.5 py-0.5 font-medium" style={{ backgroundColor: 'var(--aikya-sage)', color: '#202D26' }}>Just Talk</span>
                <span className="px-2 py-0.5">Play</span>
                <span className="px-2 py-0.5">Cinema</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div
                className="flex aspect-[4/3] flex-col justify-between rounded-[18px] p-4"
                style={{ backgroundColor: '#202D26', color: '#F5EBDD' }}
              >
                <span className="self-start rounded-full px-2.5 py-0.5 text-[10px]" style={{ backgroundColor: 'rgba(163, 184, 153, 0.22)' }}>
                  Live camera
                </span>
                <div className="space-y-0.5">
                  <div className="text-sm font-medium" style={{ fontFamily: 'var(--font-display)' }}>Far away</div>
                  <div className="text-[11px] opacity-75">Connected directly</div>
                </div>
              </div>
              <div
                className="flex aspect-[4/3] flex-col justify-between rounded-[18px] p-4"
                style={{ backgroundColor: '#2B3A31', color: '#F5EBDD' }}
              >
                <span className="self-start rounded-full px-2.5 py-0.5 text-[10px]" style={{ backgroundColor: 'rgba(245, 235, 221, 0.14)' }}>
                  You
                </span>
                <div className="space-y-0.5">
                  <div className="text-sm font-medium" style={{ fontFamily: 'var(--font-display)' }}>Same moment</div>
                  <div className="text-[11px] opacity-75">Voice &amp; screen ready</div>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t pt-3 text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              <span>Your call stays on while you switch</span>
              <span>Room preview</span>
            </div>
          </div>
        </section>

        {/* Three Primary Experiences (Clean Editorial Rows — no cluttered alternating colored cards) */}
        <section id="experiences" className="border-t" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-warm)' }}>
          <div className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-20">
            <div className="mb-12 max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-sage-text)' }}>
                One cozy room
              </p>
              <h2 className="text-3xl font-normal md:text-4xl" style={{ fontFamily: 'var(--font-display)' }}>
                Switch the vibe, keep talking.
              </h2>
            </div>

            <div className="grid gap-10 md:grid-cols-3">
              <div className="space-y-3 border-t pt-5" style={{ borderColor: 'var(--border-sage)' }}>
                <div className="flex items-center justify-between">
                  <Video size={20} aria-hidden="true" style={{ color: 'var(--accent-sage-text)' }} />
                  <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-sage-text)' }}>Available</span>
                </div>
                <h3 className="text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Just Talk</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted-on-cream)' }}>
                  No plans needed. Just talk. Clear video and voice with distraction-free view and simple controls whenever catching up is the whole plan.
                </p>
              </div>

              <div className="space-y-3 border-t pt-5" style={{ borderColor: 'var(--border-sage)' }}>
                <div className="flex items-center justify-between">
                  <Monitor size={20} aria-hidden="true" style={{ color: 'var(--accent-sage-text)' }} />
                  <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-sage-text)' }}>Available</span>
                </div>
                <h3 className="text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Aikya Cinema</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted-on-cream)' }}>
                  Get comfy and watch together. Share your own screen or browser tab with separate voice and media volume. Some protected apps may block sharing.
                </p>
              </div>

              <div className="space-y-3 border-t pt-5" style={{ borderColor: 'var(--border-sage)' }}>
                <div className="flex items-center justify-between">
                  <Gamepad2 size={20} aria-hidden="true" style={{ color: 'var(--accent-sage-text)' }} />
                  <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-sage-text)' }}>Available</span>
                </div>
                <h3 className="text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Aikya Play</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted-on-cream)' }}>
                  A little friendly competition, anyone? Play Ludo, Chess, conversation cards, and mini-games side by side without ever hanging up.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Aikya Together Upcoming Preview */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
            <div className="space-y-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-sage-text)' }}>
                <Sparkles size={13} aria-hidden="true" />
                Aikya Together
              </p>
              <h2 className="text-3xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
                Little ways to share an hour.
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Slow down with a shared study timer, doodle on a whiteboard, swap bucket-list dreams, or linger over a virtual coffee — all right inside your room.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {TOGETHER_ACTIVITIES.map((act) => (
                <span
                  key={act.name}
                  title={act.desc}
                  className="rounded-full border px-4 py-2 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {act.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8">
            <h2 className="mb-10 text-3xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>How it works</h2>
            <div className="grid gap-8 md:grid-cols-3">
              {[
                ['01', 'Make a room in seconds', 'Tap once to get a private link that fades away when you’re done — no account required.'],
                ['02', 'Get camera-ready', 'Quickly check how you look and sound before stepping inside with your favourite person.'],
                ['03', 'Stay close across activities', 'Jump between Just Talk, Cinema, and Aikya Play without ever having to redial.'],
              ].map(([num, title, desc]) => (
                <div key={num} className="space-y-2">
                  <span className="font-mono text-xs" style={{ color: 'var(--accent-sage-text)' }}>{num}</span>
                  <h3 className="text-lg font-medium" style={{ fontFamily: 'var(--font-display)' }}>{title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy Note */}
        <section id="privacy" className="border-t" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-warm)' }}>
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 py-14 md:flex-row md:items-center md:justify-between md:px-8">
            <div className="max-w-2xl space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-sage-text)' }}>
                <Lock size={13} aria-hidden="true" />
                Private by design
              </p>
              <h2 className="text-2xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>
                Just the two of you, never recorded.
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted-on-cream)' }}>
                Your calls stay private and encrypted, and rooms clear out automatically when you leave. Because direct calling connects your devices straight to each other, your network address may be visible to the other person.
              </p>
            </div>
            <Link to="/create" className="aikya-btn-primary inline-flex h-12 shrink-0 items-center justify-center gap-2 px-6 text-sm">
              Start Hanging Out
            </Link>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t px-5 py-8 md:px-8" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 text-xs sm:flex-row" style={{ color: 'var(--text-muted)' }}>
          <BrandLogo compact />
          <span>Aikya — Far apart. Closer, always.</span>
        </div>
      </footer>
    </div>
  );
}
