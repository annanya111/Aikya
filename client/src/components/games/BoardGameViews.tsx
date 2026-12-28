import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Dices, Eraser, Trash2 } from 'lucide-react';
import type { DrawStroke, DrawStrokePoint, GameSnapshotView } from '@aikya/shared';

interface Props {
  game: GameSnapshotView<Record<string, unknown>>;
  mySeat: 0 | 1;
  act: (action: Record<string, unknown>) => void;
  sfx: (kind: 'tap' | 'dice' | 'win' | 'alert') => void;
}

const PIECE_UNICODE: Record<string, string> = {
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

function parseFenBoard(fen: string): string[][] {
  const rows = (fen.split(' ')[0] ?? '').split('/');
  return rows.map((row) => {
    const out: string[] = [];
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        for (let i = 0; i < Number(ch); i++) out.push('');
      } else {
        out.push(ch);
      }
    }
    return out;
  });
}

function squareName(r: number, c: number): string {
  return `${'abcdefgh'[c]}${8 - r}`;
}

export function StrokeCanvas({
  strokes,
  canDraw,
  onStroke,
}: {
  strokes: DrawStroke[];
  canDraw: boolean;
  onStroke: (stroke: DrawStroke) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draftRef = useRef<DrawStrokePoint[] | null>(null);
  const [color, setColor] = useState('#34483C');
  const [size, setSize] = useState(4);
  const [eraser, setEraser] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawList = [...strokes];
    for (const s of drawList) {
      if (s.points.length === 0) continue;
      ctx.beginPath();
      ctx.strokeStyle = s.eraser ? '#FFFFFF' : s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const first = s.points[0]!;
      ctx.moveTo(first.x * canvas.width, first.y * canvas.height);
      for (let i = 1; i < s.points.length; i++) {
        const pt = s.points[i]!;
        ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
      }
      ctx.stroke();
    }
  }, [strokes]);

  const toNorm = (e: ReactPointerEvent<HTMLCanvasElement>): DrawStrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  return (
    <div className="space-y-2.5">
      {canDraw && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {['#34483C', '#8E5460', '#9B5A42', '#493A35', '#A3B899'].map((sw) => (
            <button
              key={sw}
              type="button"
              aria-label={`Color ${sw}`}
              onClick={() => { setColor(sw); setEraser(false); }}
              className="h-6 w-6 rounded-full border-2"
              style={{ backgroundColor: sw, borderColor: !eraser && color === sw ? '#202D26' : 'transparent' }}
            />
          ))}
          <button
            type="button"
            onClick={() => setEraser(!eraser)}
            aria-pressed={eraser}
            className="aikya-btn-ghost flex h-7 items-center gap-1 px-2.5 text-[11px]"
          >
            <Eraser size={12} aria-hidden="true" /> Eraser
          </button>
          <input
            type="range"
            min={2}
            max={16}
            value={size}
            aria-label="Brush size"
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-20 accent-[#8E5460]"
          />
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={640}
        height={380}
        onPointerDown={(e) => {
          if (!canDraw) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          draftRef.current = [toNorm(e)];
        }}
        onPointerMove={(e) => {
          if (!canDraw || !draftRef.current) return;
          const pt = toNorm(e);
          if (draftRef.current.length < 155) {
            draftRef.current.push(pt);
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (canvas && ctx && draftRef.current.length >= 2) {
              const prev = draftRef.current[draftRef.current.length - 2]!;
              ctx.beginPath();
              ctx.strokeStyle = eraser ? '#FFFFFF' : color;
              ctx.lineWidth = size;
              ctx.lineCap = 'round';
              ctx.moveTo(prev.x * canvas.width, prev.y * canvas.height);
              ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
              ctx.stroke();
            }
          }
        }}
        onPointerUp={() => {
          if (!canDraw || !draftRef.current) return;
          const pts = draftRef.current;
          draftRef.current = null;
          if (pts.length > 0) {
            onStroke({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, color, size, eraser, points: pts });
          }
        }}
        className="w-full rounded-[16px] border bg-white"
        style={{ borderColor: 'var(--border-subtle)', touchAction: 'none', cursor: canDraw ? 'crosshair' : 'default' }}
      />
    </div>
  );
}

export function BoardGameViews({ game, mySeat, act, sfx }: Props) {
  const v = game.view;
  const [chessFrom, setChessFrom] = useState<string | null>(null);
  const [drawGuessText, setDrawGuessText] = useState('');

  if (game.gameId === 'tic-tac-toe') {
    const board = v['board'] as Array<0 | 1 | null>;
    const myTurn = v['turnSeat'] === mySeat && game.status === 'active';
    return (
      <div className="mx-auto grid w-full max-w-[300px] grid-cols-3 gap-2.5">
        {board.map((cell, i) => (
          <button
            key={i}
            type="button"
            disabled={!myTurn || cell !== null}
            onClick={() => { sfx('tap'); act({ cell: i }); }}
            aria-label={`Cell ${i + 1}${cell === null ? ' empty' : cell === 0 ? ' player 1' : ' player 2'}`}
            className="flex aspect-square items-center justify-center rounded-[16px] border text-3xl font-semibold transition-colors disabled:cursor-default"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: cell === 0 ? 'var(--text-primary)' : 'var(--accent-rose-text)',
              fontFamily: 'var(--font-display)',
            }}
          >
            {cell === 0 ? '●' : cell === 1 ? '◆' : ''}
          </button>
        ))}
      </div>
    );
  }

  if (game.gameId === 'rps') {
    const myPick = v['myPick'] as string | null;
    const last = v['lastReveal'] as { p0: string; p1: string; winnerSeat: 0 | 1 | null } | null;
    const peerLocked = Boolean(v['peerLockedIn']);
    return (
      <div className="mx-auto max-w-md space-y-5 text-center">
        <p className="text-xs uppercase tracking-widest" style={{ color: 'var(--accent-rose-text)' }}>
          First to {String(v['targetWins'])} wins · {peerLocked ? 'Partner locked in!' : 'Make your hidden choice'}
        </p>
        <div className="flex justify-center gap-3">
          {([['rock', '🪨 Rock'], ['paper', '📄 Paper'], ['scissors', '✂️ Scissors']] as const).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              disabled={myPick !== null || game.status !== 'active'}
              onClick={() => { sfx('tap'); act({ type: 'pick', choice: val }); }}
              className="rounded-[16px] border px-5 py-4 text-sm font-medium disabled:opacity-50"
              style={{
                backgroundColor: myPick === val ? 'rgba(184, 121, 133, 0.18)' : 'var(--bg-surface)',
                borderColor: myPick === val ? 'var(--accent-rose-text)' : 'var(--border-subtle)',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
        {last && (
          <p className="rounded-[14px] border p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}>
            Last round: <strong>{last.p0}</strong> vs <strong>{last.p1}</strong> —{' '}
            {last.winnerSeat === null ? 'Draw!' : `${game.players[last.winnerSeat].displayName} won the round`}
          </p>
        )}
      </div>
    );
  }

  if (game.gameId === 'connect-four') {
    const board = v['board'] as Array<0 | 1 | null>;
    const myTurn = v['turnSeat'] === mySeat && game.status === 'active';
    return (
      <div className="mx-auto w-full max-w-[420px] space-y-2">
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, c) => (
            <button
              key={c}
              type="button"
              disabled={!myTurn}
              onClick={() => { sfx('tap'); act({ col: c }); }}
              className="rounded-full border py-1 text-[11px] font-semibold disabled:opacity-40"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              ↓{c + 1}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5 rounded-[18px] border p-2.5" style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}>
          {board.map((cell, idx) => (
            <div
              key={idx}
              className="flex aspect-square items-center justify-center rounded-full border text-sm font-bold"
              style={{
                backgroundColor: cell === null ? 'var(--bg-surface)' : cell === 0 ? '#A3B899' : '#B87985',
                borderColor: cell === 0 ? '#34483C' : cell === 1 ? '#8E5460' : 'var(--border-subtle)',
                color: cell === 0 ? '#202D26' : '#FAF7F2',
              }}
            >
              {cell === 0 ? '●' : cell === 1 ? '◆' : ''}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (game.gameId === 'memory-match') {
    const cards = v['cards'] as Array<string | null>;
    const matched = v['matched'] as boolean[];
    const myTurn = v['turnSeat'] === mySeat && game.status === 'active';
    const pendingMismatch = Boolean(v['pendingMismatch']);
    return (
      <div className="mx-auto w-full max-w-[360px] space-y-3 text-center">
        <div className="grid grid-cols-4 gap-2">
          {cards.map((sym, i) => (
            <button
              key={i}
              type="button"
              disabled={!myTurn || Boolean(matched[i]) || sym !== null || pendingMismatch}
              onClick={() => { sfx('tap'); act({ index: i }); }}
              className="flex aspect-square items-center justify-center rounded-[14px] border text-2xl disabled:cursor-default"
              style={{
                backgroundColor: matched[i] ? 'var(--bg-surface-sage)' : sym ? 'var(--bg-surface)' : 'var(--bg-surface-warm)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {sym ?? '·'}
            </button>
          ))}
        </div>
        {pendingMismatch && myTurn && (
          <button type="button" onClick={() => act({ type: 'resolve-mismatch' })} className="aikya-btn-secondary h-9 px-5 text-xs">
            Flip cards back &amp; pass turn
          </button>
        )}
      </div>
    );
  }

  if (game.gameId === 'ludo') {
    const tokens = v['tokens'] as [[number, number, number, number], [number, number, number, number]];
    const myTurn = v['turnSeat'] === mySeat && game.status === 'active';
    const dice = v['dice'] as number | null;
    const mustMove = Boolean(v['mustMove']);
    const legal = (v['legalTokens'] as number[]) ?? [];
    const lastEvent = String(v['lastEvent'] ?? '');

    const posLabel = (p: number) => (p === -1 ? 'Yard' : p === 56 ? 'HOME ✓' : p > 50 ? `Home ${p - 50}/5` : `Sq ${p + 1}/51`);

    return (
      <div className="mx-auto w-full max-w-xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border p-4" style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}>
          <div className="space-y-0.5">
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-rose-text)' }}>
              Ludo · {myTurn ? 'Your turn!' : 'Their turn'}
            </div>
            <div className="text-sm">{lastEvent}</div>
          </div>
          <button
            type="button"
            disabled={!myTurn || mustMove}
            onClick={() => { sfx('dice'); act({ type: 'roll' }); }}
            className="flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold disabled:opacity-45"
            style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
          >
            <Dices size={17} aria-hidden="true" />
            {dice !== null ? `Roll (last: ${dice})` : 'Roll Dice'}
          </button>
        </div>

        {/* Accessible 2-player token tracks (colour + shape + numeric progress) */}
        {([0, 1] as const).map((seat) => {
          const isMe = seat === mySeat;
          const color = seat === 0 ? '#A3B899' : '#B87985';
          const border = seat === 0 ? '#34483C' : '#8E5460';
          const textAccent = seat === 0 ? 'var(--accent-sage-text)' : 'var(--accent-rose-text)';
          const shape = seat === 0 ? '●' : '◆';
          return (
            <div key={seat} className="space-y-2 rounded-[18px] border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>
                  <span style={{ color: textAccent }}>{shape}</span> {game.players[seat].displayName} {isMe ? '(You)' : ''}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>
                  {tokens[seat].filter((t) => t === 56).length} / 4 home
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {tokens[seat].map((pos, idx) => {
                  const canMove = isMe && myTurn && mustMove && legal.includes(idx);
                  const pct = pos < 0 ? 0 : Math.round((pos / 56) * 100);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!canMove}
                      onClick={() => { sfx('tap'); act({ type: 'move', tokenIndex: idx }); }}
                      className="flex flex-col gap-1.5 rounded-[14px] border p-3 text-left text-xs transition-transform disabled:cursor-default disabled:opacity-75"
                      style={{
                        borderColor: canMove ? border : 'var(--border-subtle)',
                        backgroundColor: canMove ? `${color}30` : 'var(--bg-surface-warm)',
                        boxShadow: canMove ? '0 0 0 2px rgba(142,84,96,0.28)' : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{shape} T{idx + 1}</span>
                        <span>{posLabel(pos)}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: border }} />
                      </div>
                      {canMove && <span className="text-[10px] font-semibold" style={{ color: textAccent }}>Tap to move →</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        <p className="text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Fair dice · roll a 6 to start · three 6s in a row skips your turn · safe spots stay protected · captures &amp; finishes earn a bonus roll · land exact to reach home.
        </p>
      </div>
    );
  }

  if (game.gameId === 'chess') {
    const fen = String(v['fen']);
    const grid = parseFenBoard(fen);
    const turnColor = String(v['turnColor']);
    const myColor = mySeat === 0 ? 'w' : 'b';
    const myTurn = turnColor === myColor && game.status === 'active';
    const rows = mySeat === 1 ? [...grid].reverse().map((r) => [...r].reverse()) : grid;

    return (
      <div className="mx-auto flex w-full max-w-[440px] flex-col gap-3">
        <div className="flex items-center justify-between text-xs">
          <span>
            You play <strong>{myColor === 'w' ? 'White (♔)' : 'Black (♚)'}</strong> · {String(v['statusNote'])}
          </span>
          {game.status === 'active' && (
            <button type="button" onClick={() => act({ type: 'resign' })} className="underline" style={{ color: 'var(--accent-rose-text)' }}>
              Resign
            </button>
          )}
        </div>
        <div className="grid aspect-square grid-cols-8 overflow-hidden rounded-[14px] border" style={{ borderColor: 'var(--border-subtle)' }}>
          {rows.map((row, ri) =>
            row.map((piece, ci) => {
              const r = mySeat === 1 ? 7 - ri : ri;
              const c = mySeat === 1 ? 7 - ci : ci;
              const sq = squareName(r, c);
              const light = (r + c) % 2 === 0;
              const selected = chessFrom === sq;
              return (
                <button
                  key={sq}
                  type="button"
                  aria-label={sq}
                  onClick={() => {
                    if (!myTurn) return;
                    if (!chessFrom) {
                      if (piece) setChessFrom(sq);
                    } else if (chessFrom === sq) {
                      setChessFrom(null);
                    } else {
                      sfx('tap');
                      act({ type: 'move', from: chessFrom, to: sq, promotion: 'q' });
                      setChessFrom(null);
                    }
                  }}
                  className="flex items-center justify-center text-2xl sm:text-3xl"
                  style={{
                    backgroundColor: selected ? '#EBC5CA' : light ? '#F5EBDD' : '#A3B899',
                    color: '#202D26',
                  }}
                >
                  {piece ? PIECE_UNICODE[piece] ?? '' : ''}
                </button>
              );
            }),
          )}
        </div>
      </div>
    );
  }

  // Draw and Guess
  const isDrawer = Boolean(v['isDrawer']);
  const strokes = (v['strokes'] as DrawStroke[]) ?? [];
  const word = v['word'] as string | null;
  const wordLength = Number(v['wordLength'] ?? 0);
  const guesses = (v['guesses'] as Array<{ seat: 0 | 1; text: string; correct: boolean }>) ?? [];
  const solved = Boolean(v['roundSolved']);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold">
          {isDrawer ? `Draw: "${word}"` : solved ? `Solved! Word was "${word}"` : `Guess the ${wordLength}-letter word`}
        </span>
        <div className="flex gap-2">
          {isDrawer && (
            <button type="button" onClick={() => act({ type: 'clear' })} className="aikya-btn-ghost flex h-8 items-center gap-1 px-3 text-xs">
              <Trash2 size={12} aria-hidden="true" /> Clear
            </button>
          )}
          <button type="button" onClick={() => act({ type: 'next-round' })} className="aikya-btn-ghost h-8 px-3 text-xs">
            Next Round
          </button>
        </div>
      </div>

      <StrokeCanvas strokes={strokes} canDraw={isDrawer && !solved} onStroke={(stroke) => act({ type: 'stroke', stroke })} />

      {!isDrawer && !solved && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!drawGuessText.trim()) return;
            act({ type: 'guess', text: drawGuessText });
            setDrawGuessText('');
          }}
          className="flex gap-2"
        >
          <input value={drawGuessText} onChange={(e) => setDrawGuessText(e.target.value)} placeholder="Type your guess…" className="aikya-input flex-1 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-full px-5 text-xs font-semibold" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>Guess</button>
        </form>
      )}
      {guesses.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {guesses.map((g, i) => (
            <span
              key={i}
              className="rounded-full border px-2.5 py-0.5"
              style={{
                borderColor: g.correct ? 'var(--accent-sage-text)' : 'var(--border-subtle)',
                backgroundColor: g.correct ? 'var(--bg-surface-sage)' : 'var(--bg-surface-warm)',
              }}
            >
              {game.players[g.seat].displayName}: {g.text} {g.correct ? '✓' : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
