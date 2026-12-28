import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Copy, Lock, Mic, MicOff, Monitor, Send, ShieldCheck, Unlock, Users, Video, VideoOff, X } from 'lucide-react';
import type { PublicParticipant } from '@aikya/shared';
import { useCall } from '../../providers/CallProvider';
import { useRoomStore } from '../../stores/useRoomStore';

interface RoomDrawerProps {
  onCopyInvite: () => void;
  copied: boolean;
}

function ParticipantRow({ p, label, isSharing }: { p: PublicParticipant; label: string; isSharing: boolean }) {
  return (
    <li
      className="flex items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="min-w-0">
        <p className="truncate text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
          {p.displayName} <span style={{ color: 'var(--text-muted)' }}>({label})</span>
        </p>
        <p className="text-[11px] capitalize" style={{ color: 'var(--text-muted)' }}>
          {p.role} · {p.connected ? 'Connected' : 'Reconnecting'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
        {isSharing && <Monitor size={13} style={{ color: 'var(--accent-terracotta-text)' }} aria-label="Sharing screen" />}
        {p.media.audioEnabled ? (
          <Mic size={13} aria-label="Microphone on" />
        ) : (
          <MicOff size={13} style={{ color: 'var(--accent-rose-text)' }} aria-label="Microphone muted" />
        )}
        {p.media.videoEnabled ? (
          <Video size={13} aria-label="Camera on" />
        ) : (
          <VideoOff size={13} style={{ color: 'var(--accent-rose-text)' }} aria-label="Camera off" />
        )}
      </div>
    </li>
  );
}

/**
 * Collapsible in-room drawer for Ephemeral Chat & Participants/Room Info.
 * Works identically across Just Talk, Cinema, and active Aikya Play games.
 */
export function RoomDrawer({ onCopyInvite, copied }: RoomDrawerProps) {
  const open = useRoomStore((s) => s.roomDrawerOpen);
  const tab = useRoomStore((s) => s.roomDrawerTab);
  const openRoomDrawer = useRoomStore((s) => s.openRoomDrawer);
  const closeRoomDrawer = useRoomStore((s) => s.closeRoomDrawer);
  const chatMessages = useRoomStore((s) => s.chatMessages);
  const unreadChatCount = useRoomStore((s) => s.unreadChatCount);
  const self = useRoomStore((s) => s.self);
  const peer = useRoomStore((s) => s.peer);
  const roomName = useRoomStore((s) => s.roomName);
  const expiresAt = useRoomStore((s) => s.expiresAt);
  const screenShare = useRoomStore((s) => s.screenShare);
  const roomControls = useRoomStore((s) => s.roomControls);
  const waitingList = useRoomStore((s) => s.waitingList);
  const { sendChatMessage, setRoomControls, respondWaiting } = useCall();
  const isHost = self?.role === 'host';

  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && tab === 'chat') {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages.length, open, tab]);

  if (!open) return null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    sendChatMessage(text);
    setDraft('');
  };

  const count = (self ? 1 : 0) + (peer ? 1 : 0);

  return (
    <aside
      aria-label="Room chat and participants"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[340px] flex-col border-l shadow-lg md:static md:z-auto md:w-[320px] md:shrink-0 md:shadow-none"
      style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center justify-between border-b px-3 py-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex gap-1 rounded-full border p-0.5 text-xs font-medium" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'chat'}
            onClick={() => openRoomDrawer('chat')}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors"
            style={{
              backgroundColor: tab === 'chat' ? 'var(--aikya-sage)' : 'transparent',
              color: tab === 'chat' ? 'var(--text-on-sage)' : 'var(--text-muted)',
            }}
          >
            Chat
            {unreadChatCount > 0 && tab !== 'chat' && (
              <span className="rounded-full px-1.5 text-[10px] font-semibold" style={{ backgroundColor: 'var(--aikya-terracotta-deep)', color: '#FAF7F2' }}>
                {unreadChatCount}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'participants'}
            onClick={() => openRoomDrawer('participants')}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors"
            style={{
              backgroundColor: tab === 'participants' ? 'var(--aikya-sage)' : 'transparent',
              color: tab === 'participants' ? 'var(--text-on-sage)' : 'var(--text-muted)',
            }}
          >
            <Users size={12} aria-hidden="true" />
            People ({count})
          </button>
        </div>

        <button
          type="button"
          onClick={closeRoomDrawer}
          aria-label="Close room panel"
          className="flex h-8 w-8 items-center justify-center rounded-full border hover:opacity-75"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      {tab === 'chat' ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          <p className="border-b px-3.5 py-2 text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted-on-cream)' }}>
            Just for this hangout — messages disappear when you leave.
          </p>
          <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
            {chatMessages.length === 0 ? (
              <p className="pt-6 text-center text-xs" style={{ color: 'var(--text-muted-on-cream)' }}>
                Nothing here yet. Say hello or drop a fun link!
              </p>
            ) : (
              chatMessages.map((msg) => {
                const mine = msg.senderId === self?.id;
                return (
                  <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <span className="mb-0.5 text-[10px]" style={{ color: 'var(--text-muted-on-cream)' }}>
                      {mine ? 'You' : msg.senderName} · {new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <div
                      className="max-w-[88%] whitespace-pre-wrap break-words rounded-[14px] px-3 py-2 text-xs leading-relaxed"
                      style={{
                        backgroundColor: mine ? 'var(--bg-surface-sage)' : 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={onSubmit} className="flex gap-2 border-t p-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={500}
              placeholder="Write a message…"
              aria-label="Chat message"
              className="aikya-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="aikya-btn-primary inline-flex h-9 w-9 shrink-0 items-center justify-center disabled:opacity-40"
            >
              <Send size={14} aria-hidden="true" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3.5">
          <div className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-muted-on-cream)' }}>
              In this room ({count}/2)
            </h3>
            <ul className="space-y-2 pt-1">
              {self && <ParticipantRow p={self} label="You" isSharing={screenShare.active && screenShare.presenterId === self.id} />}
              {peer ? (
                <ParticipantRow p={peer} label="Guest" isSharing={screenShare.active && screenShare.presenterId === peer.id} />
              ) : (
                <li
                  className="rounded-[14px] border border-dashed px-3.5 py-3 text-xs"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted-on-cream)' }}
                >
                  Waiting for your person to pop in!
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-2 rounded-[14px] border p-3.5 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <p className="font-medium">{roomName ?? 'Private Room'}</p>
            {expiresAt && (
              <p style={{ color: 'var(--text-muted)' }}>
                Room closes automatically around {new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
            <button
              type="button"
              onClick={onCopyInvite}
              className="aikya-btn-primary mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 text-xs"
            >
              {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              {copied ? 'Link copied!' : 'Copy invite link'}
            </button>
          </div>

          {isHost && (
            <div className="space-y-2.5 rounded-[14px] border p-3.5 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <p className="font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-muted)' }}>
                Room settings
              </p>
              <button
                type="button"
                aria-pressed={roomControls.locked}
                onClick={() => setRoomControls({ locked: !roomControls.locked })}
                className="flex h-9 w-full items-center justify-between rounded-full border px-3.5 font-medium transition-colors"
                style={{
                  backgroundColor: roomControls.locked ? 'var(--bg-surface-sage)' : 'transparent',
                  borderColor: roomControls.locked ? 'var(--accent-sage-text)' : 'var(--border-subtle)',
                  color: roomControls.locked ? 'var(--text-primary)' : 'var(--text-primary)',
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  {roomControls.locked ? <Lock size={13} aria-hidden="true" /> : <Unlock size={13} aria-hidden="true" />}
                  {roomControls.locked ? 'Room locked' : 'Lock room'}
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {roomControls.locked ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={roomControls.waitingRoomEnabled}
                onClick={() => setRoomControls({ waitingRoomEnabled: !roomControls.waitingRoomEnabled })}
                className="flex h-9 w-full items-center justify-between rounded-full border px-3.5 font-medium transition-colors"
                style={{
                  backgroundColor: roomControls.waitingRoomEnabled ? 'var(--bg-surface-sage)' : 'transparent',
                  borderColor: roomControls.waitingRoomEnabled ? 'var(--accent-sage-text)' : 'var(--border-subtle)',
                  color: roomControls.waitingRoomEnabled ? 'var(--text-primary)' : 'var(--text-primary)',
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={13} aria-hidden="true" />
                  Waiting room
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {roomControls.waitingRoomEnabled ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          )}

          {isHost && waitingList.length > 0 && (
            <div className="space-y-2 rounded-[14px] border p-3.5 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--accent-sage-text)' }}>
              <p className="font-semibold">Knocking ({waitingList.length})</p>
              <ul className="space-y-2">
                {waitingList.map((w) => (
                  <li key={w.knockId} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{w.displayName}</span>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => respondWaiting(w.knockId, true)}
                        className="aikya-btn-primary h-7 px-2.5 text-[11px]"
                      >
                        Admit
                      </button>
                      <button
                        type="button"
                        onClick={() => respondWaiting(w.knockId, false)}
                        className="aikya-btn-ghost h-7 px-2 text-[11px]"
                      >
                        Decline
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
