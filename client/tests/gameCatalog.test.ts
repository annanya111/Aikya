import { describe, expect, it } from 'vitest';
import { GAME_CATALOG, GAME_CATEGORIES, TOGETHER_ACTIVITIES, TRUTH_OR_DARE_DECKS } from '../src/data/gameCatalog';

describe('Aikya Play gameCatalog (Phase 4 implemented)', () => {
  it('lists all implemented multiplayer games and Together activities as available', () => {
    expect(GAME_CATALOG.length).toBeGreaterThanOrEqual(28);
    for (const game of GAME_CATALOG) {
      expect(game.status).toBe('available');
      expect(game.playableId.trim().length).toBeGreaterThan(0);
    }
  });

  it('includes flagship Ludo, Chess, Draw & Guess, all required categories, and safe default decks', () => {
    expect(GAME_CATALOG.find((g) => g.id === 'ludo')?.flagship).toBe(true);
    expect(GAME_CATALOG.find((g) => g.id === 'chess')?.flagship).toBe(true);
    expect(GAME_CATALOG.find((g) => g.id === 'draw-guess')?.flagship).toBe(true);
    expect(GAME_CATALOG.find((g) => g.id === 'deck-friends')?.adultOptIn).toBeFalsy();

    expect(GAME_CATEGORIES.map((c) => c.id)).toEqual([
      'all',
      'classic',
      'party',
      'friends-couples',
      'arcade',
      'creative',
      'together',
    ]);
    // Public-release safe default lists only the 7 all-ages Truth or Dare decks
    expect(TRUTH_OR_DARE_DECKS.length).toBe(7);
    expect(TOGETHER_ACTIVITIES.length).toBe(8);
  });
});
