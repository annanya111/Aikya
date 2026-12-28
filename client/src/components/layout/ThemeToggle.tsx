import { Sun, Moon } from 'lucide-react';
import { useRoomStore } from '../../stores/useRoomStore';

export function ThemeToggle() {
  const theme = useRoomStore((s) => s.theme);
  const toggleTheme = useRoomStore((s) => s.toggleTheme);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="aikya-btn-ghost flex h-11 min-w-[44px] items-center justify-center gap-1.5 px-3 text-xs sm:h-9"
      aria-label={`Switch to ${theme === 'daylight' ? 'Moonlight' : 'Daylight'} theme`}
      title={theme === 'daylight' ? 'Switch to Moonlight' : 'Switch to Daylight'}
    >
      {theme === 'daylight' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
      <span className="hidden sm:inline">{theme === 'daylight' ? 'Moonlight' : 'Daylight'}</span>
    </button>
  );
}
