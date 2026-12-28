import { useRoomStore } from '../../stores/useRoomStore';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const theme = useRoomStore((s) => s.theme);
  const dark = theme === 'moonlight';

  if (compact) {
    return (
      <span className="inline-flex items-center gap-2">
        <img
          src={dark ? '/brand/brand-symbol-dark.svg' : '/brand/brand-symbol.svg'}
          alt=""
          width={38}
          height={26}
          className="h-[26px] w-auto shrink-0"
        />
        <span
          className="relative inline-flex items-baseline text-[1.35rem] font-medium leading-none tracking-tight"
          style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}
        >
          <span>A&#x0131;kya</span>
          {/* Pink heart dot matching uploaded Aikya logo */}
          <svg
            aria-hidden="true"
            viewBox="0 0 16 14"
            width="8"
            height="7"
            className="pointer-events-none absolute"
            style={{ left: '16px', top: '0px' }}
          >
            <path
              d="M 8 13 C 8 13 1.2 8.6 1.2 4.4 C 1.2 2.1 3 0.5 5 0.5 C 6.2 0.5 7.3 1.2 8 2.2 C 8.7 1.2 9.8 0.5 11 0.5 C 13 0.5 14.8 2.1 14.8 4.4 C 14.8 8.6 8 13 8 13 Z"
              fill={dark ? '#F0A5B0' : '#E8919E'}
            />
          </svg>
        </span>
      </span>
    );
  }

  return (
    <img
      src={dark ? '/brand/logo-dark.svg' : '/brand/logo-primary.svg'}
      alt="Aikya — Connect, Hangout, Play, Together"
      className="h-20 w-auto"
    />
  );
}
