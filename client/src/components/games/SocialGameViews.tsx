import { useState } from 'react';
import { Shield } from 'lucide-react';
import type { GameSnapshotView } from '@aikya/shared';

interface Props {
  game: GameSnapshotView<Record<string, unknown>>;
  mySeat: 0 | 1;
  act: (action: Record<string, unknown>) => void;
}

const DECK_LIST = [
  ['friends', 'Friends'],
  ['couples', 'Couples'],
  ['funny', 'Funny'],
  ['get-to-know', 'Get to Know You'],
  ['deep-talk', 'Deep Talk'],
  ['crazy-dares', 'Crazy Dares'],
  ['romantic', 'Romantic'],
  ['spicy-18', 'Spicy 18+'],
] as const;

export function SocialGameViews({ game, mySeat, act }: Props) {
  const v = game.view;
  const [statements, setStatements] = useState(['', '', '']);
  const [lieIndex, setLieIndex] = useState<0 | 1 | 2>(0);
  const [answerInput, setAnswerInput] = useState('');
  const [emojiGuess, setEmojiGuess] = useState('');

  if (game.gameId === 'truth-or-dare') {
    const deck = String(v['deck'] ?? 'friends');
    const card = v['currentCard'] as { type: string; text: string } | null;
    const myTurn = v['turnSeat'] === mySeat;
    const adultDeckAvailable = Boolean(v['adultDeckAvailable']);
    const myConsent = Boolean(v['myAdultConsent']);
    const peerConsent = Boolean(v['peerAdultConsent']);
    const adultUnlocked = Boolean(v['adultUnlocked']);
    const visibleDecks = adultDeckAvailable ? DECK_LIST : DECK_LIST.filter(([id]) => id !== 'spicy-18');

    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-1.5">
          {visibleDecks.map(([id, label]) => {
            const locked = id === 'spicy-18' && !adultUnlocked;
            const active = deck === id;
            return (
              <button
                key={id}
                type="button"
                disabled={locked}
                onClick={() => act({ type: 'select-deck', deck: id })}
                className="rounded-full border px-3 py-1 text-xs font-medium disabled:opacity-40"
                style={{
                  backgroundColor: active ? 'var(--aikya-dusty-rose-deep)' : 'var(--bg-surface)',
                  color: active ? '#FAF7F2' : 'var(--text-primary)',
                  borderColor: active ? 'var(--aikya-dusty-rose-deep)' : 'var(--border-subtle)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Independent Mutual Adult Opt-In Guard (hidden when disabled server-side) */}
        {adultDeckAvailable ? (
          <label className="flex cursor-pointer items-start gap-2 rounded-[12px] border p-3 text-[11px]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-warm)', color: 'var(--text-muted-on-cream)' }}>
            <input
              type="checkbox"
              checked={myConsent}
              onChange={(e) => act({ type: 'set-adult-consent', optIn: e.target.checked })}
              className="mt-0.5 accent-[#8E5460]"
            />
            <span>
              <Shield size={11} className="mr-1 inline" aria-hidden="true" />
              I confirm I am 18+ and want to turn on the optional Spicy 18+ deck. <strong>Self-declared age is not legally verified age.</strong> Both people must opt in; unchecking exits right away.
              {myConsent && !peerConsent && ' Waiting for the other person.'}
            </span>
          </label>
        ) : (
          <p className="flex items-center gap-1.5 rounded-[12px] border px-3 py-2 text-[11px]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-warm)', color: 'var(--text-muted-on-cream)' }}>
            <Shield size={12} aria-hidden="true" />
            18+ decks are turned off right now to keep Aikya safe for everyone.
          </p>
        )}

        {!card ? (
          <div className="aikya-card-warm flex flex-col items-center gap-4 p-8 text-center">
            <p className="text-lg" style={{ fontFamily: 'var(--font-display)' }}>
              {myTurn ? 'Your turn — Truth or Dare?' : 'Waiting for them to pick…'}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={!myTurn}
                onClick={() => act({ type: 'pick', promptType: 'truth' })}
                className="h-11 rounded-full px-6 text-sm font-semibold disabled:opacity-45"
                style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
              >
                Truth
              </button>
              <button
                type="button"
                disabled={!myTurn}
                onClick={() => act({ type: 'pick', promptType: 'dare' })}
                className="aikya-btn-secondary h-11 px-6 text-sm disabled:opacity-45"
              >
                Dare
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-lg rounded-[24px] border p-7 text-center" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--aikya-dusty-rose)' }}>
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent-rose-text)' }}>
              {card.type}
            </p>
            <p className="mt-3 text-xl leading-snug" style={{ fontFamily: 'var(--font-display)' }}>{card.text}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => act({ type: 'skip', promptType: card.type })} className="aikya-btn-ghost h-10 px-4 text-xs">
                Skip (No penalty)
              </button>
              <button
                type="button"
                onClick={() => act({ type: 'next-turn' })}
                className="h-10 rounded-full px-5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
              >
                Next Turn
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (game.gameId === 'would-you-rather') {
    const cur = v['current'] as { a: string; b: string };
    const myPick = v['myPick'] as 'a' | 'b' | null;
    const peerPick = v['peerPick'] as 'a' | 'b' | null;
    const revealed = Boolean(v['revealed']);
    const peerPicked = Boolean(v['peerPicked']);
    return (
      <div className="space-y-5 text-center">
        <p className="text-xs uppercase tracking-[0.14em]" style={{ color: 'var(--accent-rose-text)' }}>
          {revealed ? 'Both revealed!' : peerPicked ? 'Partner locked in — pick yours' : 'Pick privately'}
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {(['a', 'b'] as const).map((opt) => {
            const mine = myPick === opt;
            const theirs = revealed && peerPick === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => act({ type: 'pick', choice: opt })}
                className="rounded-[20px] border p-6 text-base font-medium transition-colors"
                style={{
                  backgroundColor: mine ? 'rgba(184, 121, 133, 0.16)' : 'var(--bg-surface)',
                  borderColor: mine || theirs ? 'var(--accent-rose-text)' : 'var(--border-subtle)',
                  fontFamily: 'var(--font-display)',
                }}
              >
                <div>{opt === 'a' ? cur.a : cur.b}</div>
                {(mine || theirs) && (
                  <div className="mt-2 font-sans text-[11px]" style={{ color: 'var(--accent-rose-text)' }}>
                    {mine && theirs ? 'You both picked this!' : mine ? 'Your choice' : 'Partner’s choice'}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => act({ type: 'next' })} className="aikya-btn-ghost h-10 px-5 text-xs">
          Next Question
        </button>
      </div>
    );
  }

  if (game.gameId === 'never-have-i-ever') {
    const myResp = v['myResponse'] as string | null;
    const revealed = Boolean(v['revealed']);
    const peerResp = v['peerResponse'] as string | null;
    return (
      <div className="mx-auto max-w-lg space-y-5 text-center">
        <div className="rounded-[22px] border p-7" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <p className="text-xl" style={{ fontFamily: 'var(--font-display)' }}>{String(v['prompt'])}</p>
        </div>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            disabled={myResp !== null}
            onClick={() => act({ type: 'respond', response: 'have' })}
            className="h-11 rounded-full px-6 text-sm font-semibold disabled:opacity-50"
            style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}
          >
            I have
          </button>
          <button
            type="button"
            disabled={myResp !== null}
            onClick={() => act({ type: 'respond', response: 'never' })}
            className="aikya-btn-ghost h-11 px-6 text-sm disabled:opacity-50"
          >
            I have never
          </button>
        </div>
        {revealed && (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            You: <strong>{myResp === 'have' ? 'Have' : 'Never'}</strong> · Partner: <strong>{peerResp === 'have' ? 'Have' : 'Never'}</strong>
          </p>
        )}
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" onClick={() => act({ type: 'toggle-points' })} className="underline" style={{ color: 'var(--text-muted)' }}>
            Points: {v['pointsEnabled'] ? 'On (no alcohol)' : 'Off'}
          </button>
          <button type="button" onClick={() => act({ type: 'next' })} className="aikya-btn-ghost h-9 px-4 text-xs">
            Next Prompt
          </button>
        </div>
      </div>
    );
  }

  if (game.gameId === 'two-truths-lie') {
    const isAuthor = Boolean(v['isAuthor']);
    const list = v['statements'] as [string, string, string] | null;
    const revealed = Boolean(v['revealed']);
    const lieIdx = v['lieIndex'] as number | null;
    const guessIdx = v['guessIndex'] as number | null;

    if (!list) {
      if (!isAuthor) {
        return <p className="p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>Waiting for them to cook up two truths and a lie…</p>;
      }
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act({ type: 'submit-statements', statements, lieIndex });
          }}
          className="mx-auto max-w-md space-y-3"
        >
          <p className="text-sm font-medium">Write 3 statements and mark which one is the lie:</p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name="lie"
                checked={lieIndex === i}
                onChange={() => setLieIndex(i as 0 | 1 | 2)}
                aria-label={`Statement ${i + 1} is the lie`}
              />
              <input
                required
                value={statements[i] ?? ''}
                onChange={(e) => {
                  const next = [...statements];
                  next[i] = e.target.value;
                  setStatements(next);
                }}
                placeholder={`Statement ${i + 1}`}
                className="aikya-input flex-1 px-3 py-2 text-sm"
              />
            </div>
          ))}
          <button type="submit" className="h-10 w-full rounded-full text-sm font-semibold" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>
            Send Statements
          </button>
        </form>
      );
    }

    return (
      <div className="mx-auto max-w-md space-y-3">
        <p className="text-center text-sm font-medium">
          {revealed ? (guessIdx === lieIdx ? 'Lie spotted!' : 'Nice bluff!') : isAuthor ? 'Let’s see if they spot the lie…' : 'Which one is the lie?'}
        </p>
        {list.map((s, i) => (
          <button
            key={i}
            type="button"
            disabled={isAuthor || revealed}
            onClick={() => act({ type: 'guess', index: i })}
            className="w-full rounded-[14px] border p-4 text-left text-sm disabled:cursor-default"
            style={{
              backgroundColor: revealed && i === lieIdx ? 'rgba(184, 121, 133, 0.18)' : 'var(--bg-surface)',
              borderColor: revealed && i === lieIdx ? 'var(--accent-rose-text)' : 'var(--border-subtle)',
            }}
          >
            {s} {revealed && i === lieIdx ? ' — (The Lie)' : ''}
          </button>
        ))}
        {revealed && (
          <button type="button" onClick={() => act({ type: 'next-round' })} className="aikya-btn-ghost h-10 w-full text-xs">
            Swap Roles &amp; Next Round
          </button>
        )}
      </div>
    );
  }

  if (game.gameId === 'deep-talk') {
    const card = v['card'] as { text: string };
    return (
      <div className="mx-auto max-w-lg space-y-5 text-center">
        <div className="rounded-[24px] border p-9" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <p className="text-2xl leading-snug" style={{ fontFamily: 'var(--font-display)' }}>{card.text}</p>
        </div>
        <button type="button" onClick={() => act({ type: 'next' })} className="aikya-btn-ghost h-10 px-6 text-xs">
          Skip / Next Card
        </button>
      </div>
    );
  }

  if (game.gameId === 'how-well-know-me') {
    const q = v['question'] as { prompt: string };
    const myAnswer = v['myAnswer'] as string | null;
    const revealed = Boolean(v['revealed']);
    const peerAnswer = v['peerAnswer'] as string | null;
    const awarded = Boolean(v['awarded']);
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <div className="rounded-[20px] border p-6" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <p className="text-lg" style={{ fontFamily: 'var(--font-display)' }}>{q.prompt}</p>
        </div>
        {!myAnswer ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!answerInput.trim()) return;
              act({ type: 'submit', answer: answerInput });
              setAnswerInput('');
            }}
            className="flex gap-2"
          >
            <input value={answerInput} onChange={(e) => setAnswerInput(e.target.value)} placeholder="Type your private answer…" className="aikya-input flex-1 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-full px-5 text-xs font-semibold" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>Lock in</button>
          </form>
        ) : !revealed ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Locked in! Waiting for their answer…</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[14px] border p-4 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-semibold">You</div>
              <div className="mt-1">{myAnswer}</div>
            </div>
            <div className="rounded-[14px] border p-4 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-semibold">Partner</div>
              <div className="mt-1">{peerAnswer}</div>
            </div>
          </div>
        )}
        <div className="flex justify-center gap-2">
          {revealed && !awarded && (
            <button type="button" onClick={() => act({ type: 'award-match' })} className="h-9 rounded-full px-4 text-xs font-semibold" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>
              Count as Match (+1)
            </button>
          )}
          <button type="button" onClick={() => act({ type: 'next' })} className="aikya-btn-ghost h-9 px-4 text-xs">Next Question</button>
        </div>
      </div>
    );
  }

  // Emoji Challenge
  return (
    <div className="mx-auto max-w-md space-y-4 text-center">
      <div className="rounded-[24px] border p-8" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <p className="text-xs uppercase tracking-widest" style={{ color: 'var(--accent-rose-text)' }}>{String(v['category'])}</p>
        <p className="mt-3 text-5xl">{String(v['emojis'])}</p>
        {Boolean(v['hint']) && <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>Hint: {String(v['hint'])}</p>}
        {Boolean(v['revealed']) && <p className="mt-3 text-base font-semibold">{String(v['answer'])}</p>}
      </div>
      {!v['revealed'] && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act({ type: 'guess', guess: emojiGuess });
            setEmojiGuess('');
          }}
          className="flex gap-2"
        >
          <input value={emojiGuess} onChange={(e) => setEmojiGuess(e.target.value)} placeholder="Type your guess…" className="aikya-input flex-1 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-full px-5 text-xs font-semibold" style={{ backgroundColor: 'var(--aikya-dusty-rose-deep)', color: '#FAF7F2' }}>Guess</button>
        </form>
      )}
      <div className="flex justify-center gap-2">
        {!v['hint'] && !v['revealed'] && <button type="button" onClick={() => act({ type: 'hint' })} className="aikya-btn-ghost h-9 px-4 text-xs">Hint</button>}
        {!v['revealed'] && <button type="button" onClick={() => act({ type: 'reveal' })} className="aikya-btn-ghost h-9 px-4 text-xs">Reveal</button>}
        <button type="button" onClick={() => act({ type: 'next' })} className="aikya-btn-ghost h-9 px-4 text-xs">Next Puzzle</button>
      </div>
    </div>
  );
}
