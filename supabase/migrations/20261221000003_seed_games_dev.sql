-- ============================================================================
-- Aikya Phase 4.5 — Development Seed: Game Catalogue (28 entries)
-- Contains NO personal user data, NO emails, and NO adult prompts.
-- ============================================================================

insert into public.games (slug, name, description, category, minimum_players, maximum_players, availability_status) values
  ('ludo', 'Ludo', 'Flagship board game with server-generated dice, safe squares, captures, and extra turns.', 'classic', 2, 2, 'available'),
  ('chess', 'Chess', 'Full legal move validation with castling, en passant, promotion, checkmate, draws, and rematch.', 'classic', 2, 2, 'available'),
  ('tic-tac-toe', 'Tic-Tac-Toe', 'Quick classic 3x3 rounds with score tracking and instant rematch.', 'classic', 2, 2, 'available'),
  ('connect-four', 'Connect Four', 'Standard 7x6 gravity grid with four-direction win checks.', 'classic', 2, 2, 'available'),
  ('rps', 'Rock Paper Scissors', 'Hidden-commit selections with simultaneous server reveal.', 'classic', 2, 2, 'available'),
  ('memory-match', 'Memory Match', 'Server-shuffled pairs with hidden unrevealed identities.', 'classic', 2, 2, 'available'),
  ('truth-or-dare', 'Truth or Dare', '216 original prompts across 8 decks with mutual consent and skip anytime.', 'party', 2, 2, 'available'),
  ('would-you-rather', 'Would You Rather', 'Private answers revealed simultaneously side by side.', 'party', 2, 2, 'available'),
  ('never-have-i-ever', 'Never Have I Ever', 'Lighthearted shared prompts with optional zero-alcohol points.', 'party', 2, 2, 'available'),
  ('two-truths-lie', 'Two Truths and a Lie', 'Submit three statements, keep the lie secret, and alternate guessing.', 'party', 2, 2, 'available'),
  ('deep-talk', 'Deep Talk', 'Thoughtful conversation cards for unhurried nights.', 'party', 2, 2, 'available'),
  ('how-well-know-me', 'How Well Do You Know Me?', 'Private quiz answers revealed together with optional scoring.', 'party', 2, 2, 'available'),
  ('emoji-challenge', 'Emoji Challenge', 'Original emoji puzzles with hints, reveal, and scoring.', 'party', 2, 2, 'available'),
  ('draw-guess', 'Draw and Guess', 'Live synced stroke canvas with server-hidden secret word.', 'creative', 2, 2, 'available'),
  ('pong', 'Pong', 'Two-player paddle duel with server physics.', 'arcade', 2, 2, 'available'),
  ('snake-battle', 'Snake Battle', 'Shared arena duel with server food spawning and collisions.', 'arcade', 2, 2, 'available'),
  ('traffic-dodge', 'Traffic Dodge', 'Shared obstacle lanes with survival scoring.', 'arcade', 2, 2, 'available'),
  ('mini-racing', 'Mini Racing', 'Three-lap oval sprint with keyboard and touch controls.', 'arcade', 2, 2, 'available'),
  ('air-hockey', 'Air Hockey', 'Compact 2D tabletop hockey with server puck physics.', 'arcade', 2, 2, 'available'),
  ('mini-golf', 'Mini Golf', 'Turn-based putts with angle, strength, and stroke scoring.', 'arcade', 2, 2, 'available'),
  ('pomodoro', 'Pomodoro Timer', 'Server-timestamped shared focus and break timer.', 'together', 2, 2, 'available'),
  ('study-together', 'Study Together', 'Quiet shared focus session with synchronised timer.', 'together', 2, 2, 'available'),
  ('virtual-coffee', 'Virtual Coffee', 'Relaxed catch-up table with light optional prompts.', 'together', 2, 2, 'available'),
  ('whiteboard', 'Shared Whiteboard', 'Temporary collaborative drawing canvas.', 'together', 2, 2, 'available'),
  ('shared-notes', 'Shared Notes', 'Temporary room-scoped scratchpad.', 'together', 2, 2, 'available'),
  ('bucket-list', 'Bucket List', 'Add, check off, and remove shared ideas.', 'together', 2, 2, 'available'),
  ('virtual-date', 'Virtual Date', 'Curated ideas and gentle conversation starters.', 'together', 2, 2, 'available'),
  ('quizzes', 'Quizzes', 'Original general-knowledge rounds with simultaneous reveal.', 'together', 2, 2, 'available')
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  category = excluded.category,
  availability_status = excluded.availability_status,
  updated_at = timezone('utc', now());
