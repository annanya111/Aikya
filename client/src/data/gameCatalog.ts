import type { PlayableGameId } from '@aikya/shared';

export type GameCategoryId =
  | 'all'
  | 'classic'
  | 'party'
  | 'friends-couples'
  | 'arcade'
  | 'creative'
  | 'together';

export interface GameCatalogItem {
  id: string;
  playableId: PlayableGameId;
  name: string;
  category: Exclude<GameCategoryId, 'all'>;
  categoryLabel: string;
  players: string;
  duration: string;
  description: string;
  flagship?: boolean;
  adultOptIn?: boolean;
  status: 'available';
}

export const GAME_CATEGORIES: Array<{ id: GameCategoryId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'classic', label: 'Classic' },
  { id: 'party', label: 'Party' },
  { id: 'friends-couples', label: 'Friends & Couples' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'creative', label: 'Creative' },
  { id: 'together', label: 'Together' },
];

export const GAME_CATALOG: GameCatalogItem[] = [
  // Classic
  { id: 'ludo', playableId: 'ludo', name: 'Ludo', category: 'classic', categoryLabel: 'Classic', players: '2 players', duration: '10–20 min', description: 'The timeless board game with fair dice rolls, safe spots, cheeky captures, and bonus turns.', flagship: true, status: 'available' },
  { id: 'chess', playableId: 'chess', name: 'Chess', category: 'classic', categoryLabel: 'Classic', players: '2 players', duration: '10–30 min', description: 'Classic chess with castling, promotion, checkmate, draws, and easy rematches.', flagship: true, status: 'available' },
  { id: 'tic-tac-toe', playableId: 'tic-tac-toe', name: 'Tic-Tac-Toe', category: 'classic', categoryLabel: 'Classic', players: '2 players', duration: '1–2 min', description: 'Quick 3×3 rounds with score tracking and instant rematches.', status: 'available' },
  { id: 'connect-four', playableId: 'connect-four', name: 'Connect Four', category: 'classic', categoryLabel: 'Classic', players: '2 players', duration: '3–6 min', description: 'Drop four in a row — across, down, or diagonal — before they do.', status: 'available' },
  { id: 'rps', playableId: 'rps', name: 'Rock Paper Scissors', category: 'classic', categoryLabel: 'Classic', players: '2 players', duration: '1–3 min', description: 'Pick in secret, reveal together, and settle best of three or five.', status: 'available' },
  { id: 'memory-match', playableId: 'memory-match', name: 'Memory Match', category: 'classic', categoryLabel: 'Classic', players: '2 players', duration: '3–5 min', description: 'Flip cards, remember where pairs hide, and see who spots more matches.', status: 'available' },

  // Party & Conversation
  { id: 'truth-or-dare', playableId: 'truth-or-dare', name: 'Truth or Dare', category: 'party', categoryLabel: 'Party', players: '2 players', duration: 'Flexible', description: 'Seven conversation decks with skip-anytime cards and fresh prompts every round.', status: 'available' },
  { id: 'would-you-rather', playableId: 'would-you-rather', name: 'Would You Rather', category: 'party', categoryLabel: 'Party', players: '2 players', duration: 'Flexible', description: 'Pick quietly, then reveal your answers side by side.', status: 'available' },
  { id: 'never-have-i-ever', playableId: 'never-have-i-ever', name: 'Never Have I Ever', category: 'party', categoryLabel: 'Party', players: '2 players', duration: 'Flexible', description: 'Playful prompts and surprise stories with optional friendly points.', status: 'available' },
  { id: 'two-truths-lie', playableId: 'two-truths-lie', name: 'Two Truths and a Lie', category: 'party', categoryLabel: 'Party', players: '2 players', duration: '5–10 min', description: 'Share three clues, hide the bluff, and take turns guessing.', status: 'available' },
  { id: 'deep-talk', playableId: 'deep-talk', name: 'Deep Talk', category: 'party', categoryLabel: 'Party', players: '2 players', duration: 'Flexible', description: 'Thoughtful question cards for slow, unhurried nights.', status: 'available' },
  { id: 'how-well-know-me', playableId: 'how-well-know-me', name: 'How Well Do You Know Me?', category: 'party', categoryLabel: 'Party', players: '2 players', duration: '5–10 min', description: 'Guess each other’s answers and see how closely you match.', status: 'available' },
  { id: 'emoji-challenge', playableId: 'emoji-challenge', name: 'Emoji Challenge', category: 'party', categoryLabel: 'Party', players: '2 players', duration: '3–8 min', description: 'Decode playful emoji puzzles together with helpful hints.', status: 'available' },

  // Friends & Couples Deck Shortcuts (launch Truth or Dare directly)
  { id: 'deck-friends', playableId: 'truth-or-dare', name: 'Friends & Couples Decks', category: 'friends-couples', categoryLabel: 'Friends & Couples', players: '2 players', duration: 'Flexible', description: 'Friends, Couples, Funny, Romantic, and Get to Know You cards in one place.', status: 'available' },

  // Creative
  { id: 'draw-guess', playableId: 'draw-guess', name: 'Draw and Guess', category: 'creative', categoryLabel: 'Creative', players: '2 players', duration: '5–15 min', description: 'Doodle a secret word live while your person tries to guess it.', flagship: true, status: 'available' },

  // Arcade (Lightweight Canvas — server-authoritative bounded tick!)
  { id: 'pong', playableId: 'pong', name: 'Pong', category: 'arcade', categoryLabel: 'Arcade', players: '2 players', duration: '2–5 min', description: 'Fast retro paddle duel — first to 5 points takes the round.', status: 'available' },
  { id: 'snake-battle', playableId: 'snake-battle', name: 'Snake Battle', category: 'arcade', categoryLabel: 'Arcade', players: '2 players', duration: '2–4 min', description: 'Race for snacks in a shared arena without bumping tails.', status: 'available' },
  { id: 'traffic-dodge', playableId: 'traffic-dodge', name: 'Traffic Dodge', category: 'arcade', categoryLabel: 'Arcade', players: '2 players', duration: '1–3 min', description: 'Weave through busy lanes and see who lasts the longest.', status: 'available' },
  { id: 'mini-racing', playableId: 'mini-racing', name: 'Mini Racing', category: 'arcade', categoryLabel: 'Arcade', players: '2 players', duration: '2–3 min', description: 'Three-lap sprint built for both keyboard and phone taps.', status: 'available' },
  { id: 'air-hockey', playableId: 'air-hockey', name: 'Air Hockey', category: 'arcade', categoryLabel: 'Arcade', players: '2 players', duration: '2–5 min', description: 'Quick tabletop air hockey right inside your hangout.', status: 'available' },
  { id: 'mini-golf', playableId: 'mini-golf', name: 'Mini Golf', category: 'arcade', categoryLabel: 'Arcade', players: '2 players', duration: '2–5 min', description: 'Aim your shot, pick your power, and sink it in fewer strokes.', status: 'available' },

  // Aikya Together (Temporary room-scoped shared activities)
  { id: 'pomodoro', playableId: 'pomodoro', name: 'Pomodoro Timer', category: 'together', categoryLabel: 'Together', players: '2 players', duration: '25 / 5 min', description: 'A shared focus-and-break timer so you can get things done together.', status: 'available' },
  { id: 'study-together', playableId: 'study-together', name: 'Study Together', category: 'together', categoryLabel: 'Together', players: '2 players', duration: 'Flexible', description: 'Quiet company with a gentle shared study clock.', status: 'available' },
  { id: 'virtual-coffee', playableId: 'virtual-coffee', name: 'Virtual Coffee', category: 'together', categoryLabel: 'Together', players: '2 players', duration: 'Flexible', description: 'Grab a mug and settle in with light conversation prompts.', status: 'available' },
  { id: 'whiteboard', playableId: 'whiteboard', name: 'Shared Whiteboard', category: 'together', categoryLabel: 'Together', players: '2 players', duration: 'Flexible', description: 'Doodle, plan, or brainstorm side by side — clears when the room closes.', status: 'available' },
  { id: 'shared-notes', playableId: 'shared-notes', name: 'Shared Notes', category: 'together', categoryLabel: 'Together', players: '2 players', duration: 'Flexible', description: 'A quick scratchpad just for this hangout — clears when you leave.', status: 'available' },
  { id: 'bucket-list', playableId: 'bucket-list', name: 'Bucket List', category: 'together', categoryLabel: 'Together', players: '2 players', duration: 'Flexible', description: 'Jot down fun ideas and tick them off together during your chat.', status: 'available' },
  { id: 'virtual-date', playableId: 'virtual-date', name: 'Virtual Date', category: 'together', categoryLabel: 'Together', players: '2 players', duration: 'Flexible', description: 'Cozy hangout ideas and easy conversation starters for two.', status: 'available' },
  { id: 'quizzes', playableId: 'quizzes', name: 'Quizzes', category: 'together', categoryLabel: 'Together', players: '2 players', duration: '3–8 min', description: 'Playful trivia rounds with side-by-side reveals and scores.', status: 'available' },
];

export const TRUTH_OR_DARE_DECKS = [
  'Friends',
  'Couples',
  'Funny',
  'Deep Talk',
  'Get to Know You',
  'Crazy Dares',
  'Romantic',
] as const;

export const TOGETHER_ACTIVITIES = GAME_CATALOG.filter((g) => g.category === 'together').map((g) => ({
  name: g.name,
  desc: g.description,
}));
