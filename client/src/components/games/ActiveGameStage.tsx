import { useEffect } from 'react';
import { RotateCcw, Trophy, X } from 'lucide-react';
import type { GameSnapshotView } from '@aikya/shared';
import { useCall } from '../../providers/CallProvider';
import { useRoomStore } from '../../stores/useRoomStore';
import { gameSfx } from '../../services/games/gameSfx';
import { GAME_CATALOG } from '../../data/gameCatalog';
import { SocialGameViews } from './SocialGameViews';
import { BoardGameViews } from './BoardGameViews';
import { ArcadeAndTogetherViews } from './ArcadeAndTogetherViews';

const SOCIAL_IDS = new Set([
  'truth-or-dare',
  'would-you-rather',
  'never-have-i-ever',
  'two-truths-lie',
  'deep-talk',
  'how-well-know-me',
  'emoji-challenge',
]);

const BOARD_IDS = new Set([
  'tic-tac-toe',
  'rps',
  'connect-four',
  'memory-match',
  'ludo',
  'chess',
  'draw-guess',
]);

export function ActiveGameStage() {
  const game = useRoomStore((s) => s.activeGame) as GameSnapshotView<Record<string, unknown>> | null;
  const self = useRoomStore((s) => s.self);
  const sfxVol = useRoomStore((s) => s.gameSfxVolume);
  const { sendGameAction, requestRematch, exitGame } = useCall();

  const playSfx = (kind: 'tap' | 'dice' | 'win' | 'alert') => gameSfx.play(kind, sfxVol);

  useEffect(() => {
    if (game?.status === 'completed' && game.winnerParticipantId) {
      gameSfx.play('win', sfxVol);
    }
  }, [game?.status, game?.winnerParticipantId, sfxVol]);

  if (!game || !self) return null;

  const myPlayer = game.players.find((p) => p.participantId === self.id);
  const mySeat: 0 | 1 = myPlayer?.seat ?? 0;
  const title = GAME_CATALOG.find((g) => g.playableId === game.gameId)?.name ?? 'Activity';
  const winner = game.winnerParticipantId
    ? game.players.find((p) => p.participantId === game.winnerParticipantId)?.displayName
    : null;

  return (
    <div className="aikya-enter mx-auto flex h-full w-full max-w-4xl flex-col gap-4 overflow-y-auto pb-16 pr-1">
      {/* Clean Header — never leaks internal version or session IDs */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border px-4 py-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="space-y-0.5">
          <h2 className="text-lg font-medium leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
            {title}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>{game.players[0].displayName}</strong>: {game.players[0].score}
            </span>
            <span>·</span>
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>{game.players[1].displayName}</strong>: {game.players[1].score}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={requestRematch}
            className="aikya-btn-ghost flex h-9 items-center gap-1.5 px-3.5 text-xs"
          >
            <RotateCcw size={13} aria-hidden="true" />
            Rematch
          </button>
          <button
            type="button"
            onClick={exitGame}
            className="flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium"
            style={{ borderColor: 'var(--aikya-dusty-rose)', color: 'var(--accent-rose-text)' }}
          >
            <X size={13} aria-hidden="true" />
            Leave Game
          </button>
        </div>
      </div>

      {game.status === 'paused' && (
        <div
          role="status"
          className="rounded-[14px] border px-4 py-2.5 text-center text-xs font-medium"
          style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}
        >
          Paused while waiting for your person to hop back in… your video call is still right here.
        </div>
      )}

      {game.status === 'completed' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border px-4 py-3"
          style={{ backgroundColor: 'rgba(184, 121, 133, 0.14)', borderColor: 'var(--aikya-dusty-rose)' }}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Trophy size={16} aria-hidden="true" style={{ color: 'var(--accent-rose-text)' }} />
            {game.isDraw ? 'It’s a tie!' : `${winner ?? 'Someone'} wins!`}
          </div>
          <button
            type="button"
            onClick={requestRematch}
            className="h-9 rounded-full px-5 text-xs font-semibold"
            style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
          >
            Play Again
          </button>
        </div>
      )}

      {/* Main Game Board / Card / Canvas */}
      <div
        className="flex-1 rounded-[22px] border p-4 md:p-6"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        {SOCIAL_IDS.has(game.gameId) ? (
          <SocialGameViews game={game} mySeat={mySeat} act={sendGameAction} />
        ) : BOARD_IDS.has(game.gameId) ? (
          <BoardGameViews game={game} mySeat={mySeat} act={sendGameAction} sfx={playSfx} />
        ) : (
          <ArcadeAndTogetherViews game={game} mySeat={mySeat} act={sendGameAction} />
        )}
      </div>
    </div>
  );
}
