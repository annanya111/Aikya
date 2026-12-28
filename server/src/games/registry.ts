import type { GameSnapshotView } from '@aikya/shared';
import { GameSessionManager } from './engine/gameSessionManager.js';
import {
  createTruthOrDareAdapter,
  deepTalkAdapter,
  emojiChallengeAdapter,
  howWellKnowMeAdapter,
  neverHaveIEverAdapter,
  twoTruthsLieAdapter,
  wouldYouRatherAdapter,
} from './rules/socialGames.js';
import { connectFourAdapter, memoryMatchAdapter, rpsAdapter, ticTacToeAdapter } from './rules/basicGames.js';
import { ludoAdapter } from './rules/ludoGame.js';
import { chessAdapter, drawGuessAdapter } from './rules/chessAndDraw.js';
import {
  airHockeyAdapter,
  miniGolfAdapter,
  miniRacingAdapter,
  pongAdapter,
  snakeBattleAdapter,
  trafficDodgeAdapter,
} from './rules/arcadeGames.js';
import {
  bucketListAdapter,
  pomodoroAdapter,
  quizzesAdapter,
  sharedNotesAdapter,
  studyTogetherAdapter,
  virtualCoffeeAdapter,
  virtualDateAdapter,
  whiteboardAdapter,
} from './rules/togetherActivities.js';

export function createGameSessionManager(
  onBroadcastSnapshot: (roomId: string, getSnapshotFor: (pid: string) => GameSnapshotView | null) => void,
  options?: { enableAdultDeck?: boolean },
): GameSessionManager {
  const manager = new GameSessionManager(onBroadcastSnapshot);

  // Phase 4A — Social & Conversation (adult deck strictly gated off by default)
  manager.register(createTruthOrDareAdapter(Boolean(options?.enableAdultDeck)));
  manager.register(wouldYouRatherAdapter);
  manager.register(neverHaveIEverAdapter);
  manager.register(twoTruthsLieAdapter);
  manager.register(deepTalkAdapter);
  manager.register(howWellKnowMeAdapter);
  manager.register(emojiChallengeAdapter);

  // Phase 4B — Basic Competitive
  manager.register(ticTacToeAdapter);
  manager.register(rpsAdapter);
  manager.register(connectFourAdapter);
  manager.register(memoryMatchAdapter);

  // Phase 4C — Flagship
  manager.register(ludoAdapter);
  manager.register(chessAdapter);
  manager.register(drawGuessAdapter);

  // Phase 4D — Lightweight Arcade
  manager.register(pongAdapter);
  manager.register(snakeBattleAdapter);
  manager.register(trafficDodgeAdapter);
  manager.register(miniGolfAdapter);
  manager.register(airHockeyAdapter);
  manager.register(miniRacingAdapter);

  // Phase 4E — Aikya Together
  manager.register(pomodoroAdapter);
  manager.register(studyTogetherAdapter);
  manager.register(virtualCoffeeAdapter);
  manager.register(whiteboardAdapter);
  manager.register(sharedNotesAdapter);
  manager.register(bucketListAdapter);
  manager.register(virtualDateAdapter);
  manager.register(quizzesAdapter);

  return manager;
}
