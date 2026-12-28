import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DrawStroke, GameSnapshotView } from '@aikya/shared';
import { StrokeCanvas } from './BoardGameViews';

interface Props {
  game: GameSnapshotView<Record<string, unknown>>;
  mySeat: 0 | 1;
  act: (action: Record<string, unknown>) => void;
}

function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function ArcadeAndTogetherViews({ game, mySeat, act }: Props) {
  const v = game.view;
  const [now, setNow] = useState(Date.now());
  const [bucketInput, setBucketInput] = useState('');
  const [golfAngle, setGolfAngle] = useState(0);
  const [golfPower, setGolfPower] = useState(0.65);

  // Local display tick strictly for server-timestamped Pomodoro / Study timer
  useEffect(() => {
    if (game.gameId !== 'pomodoro' && game.gameId !== 'study-together') return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [game.gameId]);

  // Keyboard shortcuts for Pong / Snake / Traffic / Racing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (game.gameId === 'snake-battle') {
        const map: Record<string, string> = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
        if (map[e.key]) { e.preventDefault(); act({ dir: map[e.key] }); }
      } else if (game.gameId === 'pong') {
        const cur = ((v['paddles'] as [number, number]) ?? [0.5, 0.5])[mySeat];
        if (e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); act({ y: cur - 0.1 }); }
        if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); act({ y: cur + 0.1 }); }
      } else if (game.gameId === 'traffic-dodge') {
        const cur = ((v['lanes'] as [number, number]) ?? [1, 1])[mySeat];
        if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); act({ lane: Math.max(0, cur - 1) }); }
        if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); act({ lane: Math.min(2, cur + 1) }); }
      } else if (game.gameId === 'mini-racing') {
        if (e.key === 'ArrowUp' || e.key === ' ') { e.preventDefault(); act({ accel: true, brake: false }); }
        if (e.key === 'ArrowDown') { e.preventDefault(); act({ accel: false, brake: true }); }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (game.gameId === 'mini-racing' && (e.key === 'ArrowUp' || e.key === ' ' || e.key === 'ArrowDown')) {
        act({ accel: false, brake: false });
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [act, game.gameId, mySeat, v]);

  // ---------- PHASE 4D ARCADE ----------
  if (game.gameId === 'pong') {
    const bx = Number(v['ballX'] ?? 0.5) * 100;
    const by = Number(v['ballY'] ?? 0.5) * 100;
    const paddles = (v['paddles'] as [number, number]) ?? [0.5, 0.5];
    return (
      <div className="mx-auto max-w-lg space-y-3">
        <div
          className="relative aspect-[16/10] w-full overflow-hidden rounded-[18px] border"
          style={{ backgroundColor: '#202D26', borderColor: '#3D5245', touchAction: 'none' }}
          onPointerMove={(e) => {
            if (e.buttons === 0 && e.pointerType === 'mouse') return;
            const r = e.currentTarget.getBoundingClientRect();
            act({ y: (e.clientY - r.top) / r.height });
          }}
        >
          <div className="absolute left-[4%] h-[22%] w-2.5 -translate-y-1/2 rounded-full" style={{ top: `${paddles[0] * 100}%`, backgroundColor: '#A3B899' }} />
          <div className="absolute right-[4%] h-[22%] w-2.5 -translate-y-1/2 rounded-full" style={{ top: `${paddles[1] * 100}%`, backgroundColor: '#EBC5CA' }} />
          <div className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${bx}%`, top: `${by}%`, backgroundColor: '#F5EBDD' }} />
        </div>
        <div className="flex justify-center gap-2 text-xs">
          <button type="button" onClick={() => act({ y: paddles[mySeat] - 0.14 })} className="aikya-btn-ghost h-9 px-4">▲ Up</button>
          <button type="button" onClick={() => act({ y: paddles[mySeat] + 0.14 })} className="aikya-btn-ghost h-9 px-4">▼ Down</button>
        </div>
      </div>
    );
  }

  if (game.gameId === 'snake-battle') {
    const w = Number(v['w'] ?? 18);
    const h = Number(v['h'] ?? 14);
    const snakes = (v['snakes'] as [Array<{ x: number; y: number }>, Array<{ x: number; y: number }>]) ?? [[], []];
    const food = (v['food'] as { x: number; y: number }) ?? { x: 8, y: 7 };
    return (
      <div className="mx-auto max-w-md space-y-3">
        <div className="grid aspect-[18/14] w-full overflow-hidden rounded-[16px] border" style={{ gridTemplateColumns: `repeat(${w}, 1fr)`, backgroundColor: '#202D26', borderColor: '#3D5245' }}>
          {Array.from({ length: w * h }, (_, idx) => {
            const x = idx % w;
            const y = Math.floor(idx / w);
            const isS0 = snakes[0].some((p) => p.x === x && p.y === y);
            const isS1 = snakes[1].some((p) => p.x === x && p.y === y);
            const isFood = food.x === x && food.y === y;
            return (
              <div
                key={idx}
                style={{
                  backgroundColor: isS0 ? '#A3B899' : isS1 ? '#EBC5CA' : isFood ? '#C47C60' : 'transparent',
                  borderRadius: isFood ? '999px' : '2px',
                }}
              />
            );
          })}
        </div>
        <div className="flex justify-center gap-2 text-xs">
          {(['up', 'left', 'down', 'right'] as const).map((d) => (
            <button key={d} type="button" onClick={() => act({ dir: d })} className="aikya-btn-ghost h-9 px-3 capitalize">{d}</button>
          ))}
        </div>
      </div>
    );
  }

  if (game.gameId === 'traffic-dodge') {
    const lanes = (v['lanes'] as [number, number]) ?? [1, 1];
    const obstacles = (v['obstacles'] as Array<{ id: number; lane: number; y: number }>) ?? [];
    return (
      <div className="mx-auto max-w-sm space-y-3">
        <div className="relative grid aspect-[3/4] w-full grid-cols-3 overflow-hidden rounded-[18px] border" style={{ backgroundColor: '#202D26', borderColor: '#3D5245' }}>
          {[0, 1, 2].map((l) => <div key={l} className="border-r last:border-r-0" style={{ borderColor: 'rgba(245,235,221,0.12)' }} />)}
          {obstacles.map((o) => (
            <div key={o.id} className="absolute h-6 w-[22%] rounded-md" style={{ left: `${o.lane * 33.3 + 5.6}%`, top: `${o.y * 100}%`, backgroundColor: '#C47C60' }} />
          ))}
          <div className="absolute bottom-[10%] h-7 w-[20%] rounded-md" style={{ left: `${lanes[0] * 33.3 + 6}%`, backgroundColor: '#A3B899' }} />
          <div className="absolute bottom-[10%] h-7 w-[20%] rounded-md opacity-80" style={{ left: `${lanes[1] * 33.3 + 8}%`, backgroundColor: '#EBC5CA' }} />
        </div>
        <div className="flex justify-center gap-2 text-xs">
          {[0, 1, 2].map((l) => (
            <button key={l} type="button" onClick={() => act({ lane: l })} className="aikya-btn-ghost h-9 px-4">Lane {l + 1}</button>
          ))}
        </div>
      </div>
    );
  }

  if (game.gameId === 'mini-racing') {
    const racers = (v['racers'] as Array<{ angle: number; laps: number }>) ?? [{ angle: 0, laps: 0 }, { angle: 0, laps: 0 }];
    const pos = (a: number, rX: number, rY: number) => ({ x: 50 + Math.cos(a) * rX, y: 50 + Math.sin(a) * rY });
    const p0 = pos(racers[0]!.angle, 38, 30);
    const p1 = pos(racers[1]!.angle, 31, 23);
    return (
      <div className="mx-auto max-w-md space-y-3 text-center">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] border" style={{ backgroundColor: '#202D26', borderColor: '#3D5245' }}>
          <div className="absolute inset-[14%] rounded-full border-[18px]" style={{ borderColor: 'rgba(245,235,221,0.14)' }} />
          <div className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${p0.x}%`, top: `${p0.y}%`, backgroundColor: '#A3B899' }} />
          <div className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${p1.x}%`, top: `${p1.y}%`, backgroundColor: '#EBC5CA' }} />
        </div>
        <div className="flex justify-center gap-3 text-xs">
          <button
            type="button"
            onPointerDown={() => act({ accel: true, brake: false })}
            onPointerUp={() => act({ accel: false, brake: false })}
            className="h-11 rounded-full px-6 font-semibold"
            style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2', touchAction: 'none' }}
          >
            Hold to Accelerate
          </button>
          <button type="button" onClick={() => act({ accel: false, brake: true })} className="aikya-btn-ghost h-11 px-4">Brake</button>
        </div>
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          First to {String(v['totalLaps'] ?? 3)} laps wins! Desktop: hold ↑ or Space.
        </p>
      </div>
    );
  }

  if (game.gameId === 'air-hockey') {
    const px = Number(v['puckX'] ?? 0.5) * 100;
    const py = Number(v['puckY'] ?? 0.5) * 100;
    const pads = (v['paddles'] as Array<{ x: number; y: number }>) ?? [{ x: 0.14, y: 0.5 }, { x: 0.86, y: 0.5 }];
    return (
      <div className="mx-auto max-w-lg space-y-2 text-center">
        <div
          className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] border"
          style={{ backgroundColor: '#F5EBDD', borderColor: 'var(--border-subtle)', touchAction: 'none' }}
          onPointerMove={(e) => {
            if (e.buttons === 0 && e.pointerType === 'mouse') return;
            const r = e.currentTarget.getBoundingClientRect();
            act({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
          }}
        >
          <div className="absolute inset-y-0 left-1/2 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />
          <div className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2" style={{ left: `${pads[0]!.x * 100}%`, top: `${pads[0]!.y * 100}%`, backgroundColor: '#A3B899', borderColor: '#34483C' }} />
          <div className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2" style={{ left: `${pads[1]!.x * 100}%`, top: `${pads[1]!.y * 100}%`, backgroundColor: '#B87985', borderColor: '#493A35' }} />
          <div className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${px}%`, top: `${py}%`, backgroundColor: '#202D26' }} />
        </div>
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Drag inside your half to move your mallet. First to 5 wins!</p>
      </div>
    );
  }

  if (game.gameId === 'mini-golf') {
    const balls = (v['balls'] as Array<{ x: number; y: number; done: boolean }>) ?? [];
    const hole = (v['hole'] as { x: number; y: number }) ?? { x: 0.85, y: 0.45 };
    const myTurn = v['turnSeat'] === mySeat && game.status === 'active';
    return (
      <div className="mx-auto max-w-lg space-y-3">
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[20px] border" style={{ backgroundColor: '#DFE5D9', borderColor: '#748D6D' }}>
          <div className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${hole.x * 100}%`, top: `${hole.y * 100}%`, backgroundColor: '#202D26' }} />
          {balls[0] && <div className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#34483C]" style={{ left: `${balls[0].x * 100}%`, top: `${balls[0].y * 100}%`, backgroundColor: '#FAF7F2' }} />}
          {balls[1] && <div className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#493A35]" style={{ left: `${balls[1].x * 100}%`, top: `${balls[1].y * 100}%`, backgroundColor: '#EBC5CA' }} />}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
          <label className="flex items-center gap-2">Angle <input type="range" min={-1.5} max={1.5} step={0.1} value={golfAngle} onChange={(e) => setGolfAngle(Number(e.target.value))} /></label>
          <label className="flex items-center gap-2">Power <input type="range" min={0.1} max={1} step={0.05} value={golfPower} onChange={(e) => setGolfPower(Number(e.target.value))} /></label>
          <button type="button" disabled={!myTurn} onClick={() => act({ angle: golfAngle, power: golfPower })} className="h-9 rounded-full px-5 font-semibold disabled:opacity-45" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>
            Putt
          </button>
        </div>
      </div>
    );
  }

  // ---------- PHASE 4E AIKYA TOGETHER ----------
  if (game.gameId === 'pomodoro' || game.gameId === 'study-together') {
    const running = Boolean(v['running']);
    const endsAt = v['endsAt'] as number | null;
    const remMs = running && endsAt ? Math.max(0, endsAt - now) : Number(v['remainingMs'] ?? 0);
    return (
      <div className="mx-auto max-w-md space-y-5 text-center">
        <p className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--accent-rose-text)' }}>
          {v['mode'] === 'break' ? 'Break Time' : 'Focus Session'}
        </p>
        <div className="text-6xl font-light tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>
          {fmtClock(remMs)}
        </div>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => act({ type: running ? 'pause' : 'start' })}
            className="h-10 rounded-full px-6 text-xs font-semibold"
            style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
          >
            {running ? 'Pause' : 'Start'}
          </button>
          <button type="button" onClick={() => act({ type: 'reset' })} className="aikya-btn-ghost h-10 px-4 text-xs">Reset</button>
          <button type="button" onClick={() => act({ type: 'switch-mode' })} className="aikya-btn-ghost h-10 px-4 text-xs">Switch Mode</button>
        </div>
      </div>
    );
  }

  if (game.gameId === 'virtual-coffee' || game.gameId === 'virtual-date') {
    return (
      <div className="mx-auto max-w-lg space-y-5 text-center">
        <div className="rounded-[24px] border p-9" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <p className="text-xl leading-snug" style={{ fontFamily: 'var(--font-display)' }}>{String(v['card'])}</p>
        </div>
        <button type="button" onClick={() => act({ type: 'next' })} className="aikya-btn-ghost h-10 px-6 text-xs">Next Idea</button>
      </div>
    );
  }

  if (game.gameId === 'whiteboard') {
    const strokes = (v['strokes'] as DrawStroke[]) ?? [];
    return (
      <div className="mx-auto max-w-2xl space-y-2.5">
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>Just for this hangout — clears when the room closes.</span>
          <button type="button" onClick={() => act({ type: 'clear' })} className="aikya-btn-ghost flex h-8 items-center gap-1 px-3 text-xs">
            <Trash2 size={12} aria-hidden="true" /> Clear
          </button>
        </div>
        <StrokeCanvas strokes={strokes} canDraw onStroke={(stroke) => act({ type: 'stroke', stroke })} />
      </div>
    );
  }

  if (game.gameId === 'shared-notes') {
    return (
      <div className="mx-auto max-w-xl space-y-2">
        <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>Just for this hangout — notes clear out when the room closes.</span>
          {Boolean(v['updatedBy']) && <span>Last edited by {String(v['updatedBy'])}</span>}
        </div>
        <textarea
          rows={9}
          value={String(v['text'] ?? '')}
          onChange={(e) => act({ text: e.target.value })}
          placeholder="Jot down ideas, links, or plans together…"
          className="aikya-input w-full p-4 text-sm leading-relaxed"
        />
      </div>
    );
  }

  if (game.gameId === 'bucket-list') {
    const items = (v['items'] as Array<{ id: string; text: string; done: boolean }>) ?? [];
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!bucketInput.trim()) return;
            act({ type: 'add', text: bucketInput });
            setBucketInput('');
          }}
          className="flex gap-2"
        >
          <input value={bucketInput} onChange={(e) => setBucketInput(e.target.value)} placeholder="Add a dream or activity…" className="aikya-input flex-1 px-3.5 py-2 text-sm" />
          <button type="submit" className="rounded-full px-5 text-xs font-semibold" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>Add</button>
        </form>
        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5 text-sm" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={it.done} onChange={() => act({ type: 'toggle', id: it.id })} className="accent-[#8E5460]" />
                <span className={it.done ? 'line-through opacity-60' : ''}>{it.text}</span>
              </label>
              <button type="button" onClick={() => act({ type: 'remove', id: it.id })} aria-label="Remove item" className="opacity-60 hover:opacity-100">
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
          {items.length === 0 && <p className="py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>Nothing here yet — add your first fun idea above!</p>}
        </ul>
      </div>
    );
  }

  // Quizzes
  const opts = (v['options'] as string[]) ?? [];
  const myPick = v['myPick'] as number | null;
  const revealed = Boolean(v['revealed']);
  const correctIdx = v['correctIndex'] as number | null;
  return (
    <div className="mx-auto max-w-lg space-y-4 text-center">
      <div className="rounded-[20px] border p-6" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <p className="text-lg" style={{ fontFamily: 'var(--font-display)' }}>{String(v['question'])}</p>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {opts.map((opt, idx) => (
          <button
            key={idx}
            type="button"
            disabled={myPick !== null}
            onClick={() => act({ type: 'pick', index: idx })}
            className="rounded-[14px] border p-3.5 text-sm font-medium disabled:cursor-default"
            style={{
              backgroundColor: revealed && idx === correctIdx ? 'var(--bg-surface-sage)' : myPick === idx ? 'rgba(184,121,133,0.16)' : 'var(--bg-surface)',
              borderColor: revealed && idx === correctIdx ? 'var(--accent-sage-text)' : myPick === idx ? 'var(--accent-rose-text)' : 'var(--border-subtle)',
            }}
          >
            {opt}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => act({ type: 'next' })} className="aikya-btn-ghost h-9 px-5 text-xs">Next Question</button>
    </div>
  );
}
