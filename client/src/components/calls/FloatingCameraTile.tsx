import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { GripHorizontal, Maximize2, Minus, PictureInPicture2 } from 'lucide-react';

interface FloatingCameraTileProps {
  children: ReactNode;
  initialRight?: number;
  initialBottom?: number;
  ariaLabel: string;
  compactLabel: string;
}

/**
 * Draggable, resizable, minimisable floating camera tile.
 * Includes full keyboard alternatives (Arrow move, Shift+Arrow resize) and viewport clamping.
 */
export function FloatingCameraTile({
  children,
  initialRight = 16,
  initialBottom = 16,
  ariaLabel,
  compactLabel,
}: FloatingCameraTileProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 224, height: 140 });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [minimised, setMinimised] = useState(false);
  const dragState = useRef<{ mode: 'move' | 'resize'; startX: number; startY: number; origX: number; origY: number; origW: number } | null>(null);

  useEffect(() => {
    const parent = containerRef.current?.parentElement;
    if (!parent || pos) return;
    const rect = parent.getBoundingClientRect();
    setPos({
      x: Math.max(8, rect.width - size.width - initialRight),
      y: Math.max(8, rect.height - size.height - initialBottom),
    });
  }, [initialBottom, initialRight, pos, size.height, size.width]);

  const onPointerDown = (mode: 'move' | 'resize') => (e: ReactPointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const el = containerRef.current;
    if (!el || !pos) return;
    el.setPointerCapture(e.pointerId);
    dragState.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      origW: size.width,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragState.current;
    const parent = containerRef.current?.parentElement;
    if (!d || !parent) return;
    const rect = parent.getBoundingClientRect();
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;

    if (d.mode === 'move') {
      setPos({
        x: Math.max(8, Math.min(rect.width - size.width - 8, d.origX + dx)),
        y: Math.max(8, Math.min(rect.height - size.height - 8, d.origY + dy)),
      });
    } else {
      const maxW = Math.min(400, rect.width - d.origX - 8);
      const nextW = Math.max(150, Math.min(maxW, d.origW + dx));
      const nextH = Math.round(nextW * 0.625);
      setSize({ width: nextW, height: Math.max(94, Math.min(rect.height - d.origY - 8, nextH)) });
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragState.current) {
      containerRef.current?.releasePointerCapture(e.pointerId);
      dragState.current = null;
    }
  };

  const onHandleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const parent = containerRef.current?.parentElement;
    if (!parent || !pos) return;
    const rect = parent.getBoundingClientRect();
    const step = 20;

    if (e.shiftKey) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        const nextW = Math.min(Math.min(400, rect.width - pos.x - 8), size.width + step);
        setSize({ width: nextW, height: Math.round(nextW * 0.625) });
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        const nextW = Math.max(150, size.width - step);
        setSize({ width: nextW, height: Math.round(nextW * 0.625) });
      }
      return;
    }

    if (e.key === 'ArrowLeft') { e.preventDefault(); setPos({ x: Math.max(8, pos.x - step), y: pos.y }); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setPos({ x: Math.min(rect.width - size.width - 8, pos.x + step), y: pos.y }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPos({ x: pos.x, y: Math.max(8, pos.y - step) }); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setPos({ x: pos.x, y: Math.min(rect.height - size.height - 8, pos.y + step) }); }
  };

  if (minimised) {
    return (
      <button
        type="button"
        onClick={() => setMinimised(false)}
        aria-label={`Restore ${ariaLabel}`}
        className="absolute z-20 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium"
        style={{
          left: pos?.x ?? 16,
          top: pos?.y ?? 16,
          backgroundColor: 'rgba(32, 45, 38, 0.88)',
          borderColor: 'rgba(245, 235, 221, 0.25)',
          color: '#F5EBDD',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <PictureInPicture2 size={13} aria-hidden="true" />
        {compactLabel}
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      className="absolute z-20 flex flex-col overflow-hidden rounded-[18px]"
      style={{
        left: pos?.x ?? 16,
        top: pos?.y ?? 16,
        width: size.width,
        height: size.height,
        boxShadow: 'var(--shadow-floating)',
        border: '1px solid rgba(245, 235, 221, 0.28)',
        touchAction: 'none',
      }}
    >
      <div className="absolute inset-x-1.5 top-1.5 z-30 flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label="Move or resize camera tile (Arrow keys move, Shift+Arrow resizes)"
          onPointerDown={onPointerDown('move')}
          onKeyDown={onHandleKeyDown}
          className="flex h-6 min-w-[32px] cursor-grab items-center justify-center rounded-full px-1.5 active:cursor-grabbing"
          style={{ backgroundColor: 'rgba(32, 45, 38, 0.78)', color: '#F5EBDD' }}
        >
          <GripHorizontal size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Minimise ${ariaLabel}`}
          onClick={() => setMinimised(true)}
          className="flex h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: 'rgba(32, 45, 38, 0.78)', color: '#F5EBDD' }}
        >
          <Minus size={11} aria-hidden="true" />
        </button>
      </div>
      <div className="h-full w-full">{children}</div>
      <button
        type="button"
        aria-label="Resize camera tile (Shift+Arrow keys also resize)"
        onPointerDown={onPointerDown('resize')}
        onKeyDown={onHandleKeyDown}
        className="absolute bottom-1.5 right-1.5 z-30 flex h-7 w-7 cursor-nwse-resize items-center justify-center rounded-full p-1"
        style={{ backgroundColor: 'rgba(32, 45, 38, 0.78)', color: '#F5EBDD' }}
      >
        <Maximize2 size={11} aria-hidden="true" />
      </button>
    </div>
  );
}
