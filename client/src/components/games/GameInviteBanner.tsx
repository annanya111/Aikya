import { Dices, X } from 'lucide-react';
import { useCall } from '../../providers/CallProvider';
import { useRoomStore } from '../../stores/useRoomStore';

export function GameInviteBanner() {
  const invite = useRoomStore((s) => s.pendingInvite);
  const self = useRoomStore((s) => s.self);
  const { respondGameInvite, cancelGameInvite } = useCall();

  if (!invite || !self) return null;
  const isSender = invite.fromParticipantId === self.id;

  return (
    <div
      role="status"
      className="aikya-enter fixed left-1/2 top-20 z-50 flex w-[min(92vw,480px)] -translate-x-1/2 items-center justify-between gap-3 rounded-[18px] border px-4 py-3"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--aikya-dusty-rose)',
        boxShadow: 'var(--shadow-floating)',
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: 'rgba(184, 121, 133, 0.16)', color: 'var(--accent-rose-text)' }}
        >
          <Dices size={17} aria-hidden="true" />
        </div>
        <div className="text-xs">
          {isSender ? (
            <>
              <div className="font-semibold">Waiting on {invite.gameName}…</div>
              <div style={{ color: 'var(--text-muted)' }}>Invite sent — keep talking while they pick!</div>
            </>
          ) : (
            <>
              <div className="font-semibold">
                {invite.fromDisplayName} wants to play {invite.gameName}!
              </div>
              <div style={{ color: 'var(--text-muted)' }}>You’ll stay on camera and voice the whole time.</div>
            </>
          )}
        </div>
      </div>

      {isSender ? (
        <button
          type="button"
          onClick={() => cancelGameInvite(invite.gameSessionId)}
          className="aikya-btn-ghost flex h-8 shrink-0 items-center gap-1 px-3 text-xs"
        >
          <X size={13} aria-hidden="true" /> Cancel
        </button>
      ) : (
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            onClick={() => respondGameInvite(invite.gameSessionId, false)}
            className="aikya-btn-ghost h-8 px-3 text-xs"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => respondGameInvite(invite.gameSessionId, true)}
            className="h-8 rounded-full px-3.5 text-xs font-semibold"
            style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
          >
            Accept
          </button>
        </div>
      )}
    </div>
  );
}
