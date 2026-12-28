/**
 * Original, quality-reviewed prompt library for Aikya Play Phase 4A & 4E.
 * Contains 216+ distinct prompts across all Truth or Dare decks + companion social games.
 * Safety: zero dangerous dares, zero coercion, zero harassment, zero requests for intimate media.
 * Spicy 18+ deck stays disabled unless BOTH participants independently confirm age & opt in.
 */

export type TodDeckId =
  | 'friends'
  | 'couples'
  | 'funny'
  | 'get-to-know'
  | 'deep-talk'
  | 'crazy-dares'
  | 'romantic'
  | 'spicy-18';

export interface PromptCard {
  id: string;
  deck: TodDeckId;
  type: 'truth' | 'dare';
  intensity: 1 | 2 | 3;
  ageRating: 'all' | '18+';
  text: string;
}

const make = (
  deck: TodDeckId,
  type: 'truth' | 'dare',
  intensity: 1 | 2 | 3,
  ageRating: 'all' | '18+',
  items: string[],
): PromptCard[] =>
  items.map((text, idx) => ({
    id: `${deck}-${type}-${idx + 1}`,
    deck,
    type,
    intensity,
    ageRating,
    text,
  }));

export const TOD_DECK_LABELS: Record<TodDeckId, string> = {
  friends: 'Friends',
  couples: 'Couples',
  funny: 'Funny',
  'get-to-know': 'Get to Know You',
  'deep-talk': 'Deep Talk',
  'crazy-dares': 'Crazy Dares',
  romantic: 'Romantic',
  'spicy-18': 'Spicy 18+ (Mutual Opt-In)',
};

export const TOD_PROMPTS: PromptCard[] = [
  // FRIENDS (28)
  ...make('friends', 'truth', 1, 'all', [
    'What is the funniest memory we share that still makes you grin randomly?',
    'Which habit of mine always makes you laugh?',
    'What song immediately reminds you of our friendship?',
    'When was the moment you knew we would be close friends?',
    'What is one trip you think we absolutely must take together someday?',
    'Which advice of mine actually worked surprisingly well?',
    'What is a tiny kindness of mine that you secretly still remember?',
    'If we started a weekend cafe together, what would we name it?',
    'Which movie character best captures our dynamic?',
    'What is the most impulsive good decision you made with friends?',
    'What is one hobby you think I would be unexpectedly good at?',
    'What old inside joke still holds up years later?',
    'Who between us would survive longer on a quiet island?',
    'What is the last thing that made you genuinely proud of me?',
  ]),
  ...make('friends', 'dare', 1, 'all', [
    'Do a 10-second dramatic movie trailer voiceover about our friendship.',
    'Hold up the nearest random object and pitch it like a luxury product.',
    'Say your favourite compliment to me in a completely serious news-anchor voice.',
    'Share the last wholesome photo you remember saving in your mind (describe it vividly).',
    'Invent a secret handshake we have to do next time we meet, live on camera.',
    'Hum the intro of a song until I guess it (no lyrics allowed).',
    'Give a 15-second acceptance speech thanking me for putting up with you.',
    'Describe your day so far using only three dramatic adjectives.',
    'Draw a quick stick-figure portrait of me on paper (or air-draw with narration).',
    'Speak like a calm podcast host for your next two sentences.',
    'Show the most unexpectedly cozy corner of the room you are in.',
    'Make up a ridiculous superhero name and power for me.',
    'Balance something lightweight on your head for 10 seconds while keeping a straight face.',
    'Say a tongue twister three times as fast as you can.',
  ]),

  // COUPLES (28)
  ...make('couples', 'truth', 1, 'all', [
    'What small daily detail about me do you miss the most when we are apart?',
    'What is one ordinary Sunday routine you dream of sharing with me?',
    'When did you first realise I felt like home to you?',
    'Which voice message or text from me have you re-read more than once?',
    'What is something new you want to learn or cook together next time we meet?',
    'What is the kindest thing I do without even noticing I am doing it?',
    'Which season suits us best as a couple and why?',
    'What comfort food reminds you of us?',
    'If we had 48 quiet hours with zero errands, how would you spend them?',
    'What song would play during the opening credits of our story?',
    'What little ritual makes long distance feel lighter for you?',
    'What is one place you want to show me in your hometown?',
    'Which inside joke between us could never make sense to anyone else?',
    'What are you most excited for in the next chapter we share?',
  ]),
  ...make('couples', 'dare', 1, 'all', [
    'Tell me three specific things you appreciate about me right now without rushing.',
    'Describe our ideal future evening together in sensory detail (smell, sound, light).',
    'Give me your softest, most genuine 5-second smile without looking away.',
    'Make up a two-line poem about us on the spot.',
    'Share the exact plan for the first ten minutes after we see each other next.',
    'Whisper one silly nickname you have never tested out loud before.',
    'Describe what my laugh sounds like to someone who has never heard it.',
    'Plan a pretend zero-budget date right now using only things in our rooms.',
    'Pick one song title that describes how you feel about tonight.',
    'Hold a warm gaze for 10 quiet seconds without cracking a joke.',
    'Name one small habit we should start doing together every week.',
    'Tell me one tiny promise you want to keep for me this month.',
    'Say "I am glad it is you" in the most dramatic cinema tone possible.',
    'Describe our dream shared bookshelf or coffee corner.',
  ]),

  // FUNNY (26)
  ...make('funny', 'truth', 1, 'all', [
    'What is the most harmless, utterly silly lie you believed as a kid?',
    'What is your most questionable late-night snack combination?',
    'What awkward wave-back moment still haunts you randomly?',
    'Which fictional villain actually makes a tiny bit of sense to you?',
    'What is the weirdest compliment a stranger ever gave you?',
    'What trivial skill are you unreasonably proud of?',
    'Have you ever enthusiastically greeted someone who was definitely not looking at you?',
    'What is the most absurd reason you cancelled plans?',
    'What fashion trend did you commit to far too seriously?',
    'What is the funniest autocorrect message you ever sent?',
    'Which household chore feels like a boss battle to you?',
    'What minor inconvenience makes you instantly dramatic?',
    'What app on your phone do you open just to stare at and immediately close?',
  ]),
  ...make('funny', 'dare', 1, 'all', [
    'Narrate yourself drinking water like it is a tense nature documentary.',
    'Talk in slow motion for the next 15 seconds.',
    'Pretend you are reviewing a terrible 1-star restaurant that serves only toast.',
    'Try to sell me an invisible mug for ₹5,000.',
    'Laugh like a polite cartoon aristocrat for 5 seconds.',
    'Do your best impression of a sleepy robot waking up.',
    'Rename five objects near you as medieval weapons.',
    'Act out opening an imaginary jar that refuses to budge.',
    'Speak only in questions for your next three turns.',
    'Give an overly emotional farewell speech to your pen or spoon.',
    'Hum a dramatic soap-opera theme while raising one eyebrow.',
    'Deliver a weather forecast predicting a 100% chance of snacks.',
    'Walk your fingers across the table like an Olympic sprinter.',
  ]),

  // GET TO KNOW YOU (28)
  ...make('get-to-know', 'truth', 1, 'all', [
    'Are you secretly a sunrise person or a midnight-calm person?',
    'What is the best meal you have eaten in the last year?',
    'Which book, film, or show changed how you notice small details?',
    'What is a skill you have always wanted to learn just for joy?',
    'What makes a room immediately feel peaceful to you?',
    'Do you prefer planned itineraries or wandering without a map?',
    'What is a childhood hobby you still quietly enjoy?',
    'Which sound instantly calms you down (rain, trains, ocean, birds)?',
    'What is your go-to comfort drink on a difficult day?',
    'What is one city you feel inexplicably drawn to visit?',
    'Who taught you something simple that stuck with you for life?',
    'What topic could you happily talk about for 20 straight minutes?',
    'What small purchase brought you far more happiness than expected?',
    'What is one tradition you hope to carry forward?',
  ]),
  ...make('get-to-know', 'dare', 1, 'all', [
    'Show the nearest book, notebook, or mug and tell the story behind it.',
    'Pick three emojis that summarize your week and explain each.',
    'Name your top three comfort songs without overthinking.',
    'Share one photo-memory from your childhood in vivid words.',
    'Guess my ideal weekend morning from start to finish.',
    'Teach me one word or phrase from another language or dialect you love.',
    'Share your absolute favourite smell in the world and why.',
    'Recommend one documentary, album, or essay I should check out.',
    'Invent a cozy café drink named after yourself.',
    'Describe your dream rainy-day setup in four words.',
    'Share one tiny goal you are quietly working toward right now.',
    'Pick a colour that describes your mood right now.',
    'Tell me a two-sentence fun fact I probably do not know.',
    'Say hello like a warm radio host welcoming a listener home.',
  ]),

  // DEEP TALK (28)
  ...make('deep-talk', 'truth', 2, 'all', [
    'What part of yourself are you slowly learning to be gentler with?',
    'What does a truly "good life" look like to you at this point in time?',
    'When do you feel most genuinely understood by someone?',
    'What fear quietly shrank once you finally faced it?',
    'What is a belief you changed your mind about over the last few years?',
    'What kind of rest do you actually need right now (body, mind, or social)?',
    'What memory feels warmer now than it did while you were living it?',
    'What does loyalty mean to you in practice, not just in words?',
    'What is a small boundary that made your peace noticeably better?',
    'What keeps you hopeful when days feel repetitive or heavy?',
    'What compliment has stayed with you for years?',
    'What lesson did you only truly learn after making a mistake?',
    'What are you quietly grateful for right now that you rarely mention?',
    'How do you know when you genuinely trust someone?',
  ]),
  ...make('deep-talk', 'dare', 2, 'all', [
    'Take one slow deep breath together and share one honest word for how you feel tonight.',
    'Share one hope you have for the other person this year.',
    'Tell the other person one quality of theirs that steadies you.',
    'Name one worry you would like to leave outside this call for the next hour.',
    'Share a quiet piece of advice you would give your younger self from five years ago.',
    'Spend 15 seconds in comfortable silence just resting in each other’s company.',
    'Say thank you for something ordinary that usually goes unspoken.',
    'Share one dream you have not talked about enough lately.',
    'Pick one meaningful question of your own to ask me softly.',
    'Share a moment recently when you felt unexpectedly proud of yourself.',
    'Name one small habit that consistently brings you back to yourself.',
    'Describe a place where your mind always feels uncluttered.',
    'Share one sentence you wish someone had told you earlier.',
    'Tell me what made you smile genuinely during the past week.',
  ]),

  // CRAZY DARES (26)
  ...make('crazy-dares', 'dare', 2, 'all', [
    'Invent an entire cooking show episode using only imaginary ingredients for 25 seconds.',
    'Rap a 4-line verse about the nearest object beside you.',
    'Give an overly passionate TED Talk about why socks mysteriously vanish.',
    'Freeze in a dramatic statue pose until I count to 8.',
    'Do an Oscar-winning dramatic gasp, pause, and pretend to read an envelope.',
    'Pretend your mug is a microphone and sing one completely made-up opera note.',
    'Speak with an imaginary royalty accent for the next two turns.',
    'Conduct an imaginary orchestra for 10 seconds with full commitment.',
    'Describe how to make tea like it is a top-secret spy mission.',
    'Invent a brand-new sport combining two everyday chores.',
    'Do your most dramatic slow-motion hair flip or shoulder turn.',
    'Whisper an epic bedtime story about a brave little spoon.',
    'Present a breaking news alert announcing that I am officially awesome.',
  ]),
  ...make('crazy-dares', 'truth', 2, 'all', [
    'What is the most chaotic but harmless prank you have witnessed or plotted?',
    'What absurd movie plot would you secretly love to live through for a day?',
    'If you had to survive a week using only three playlists, which ones win?',
    'What ridiculous talent would you enter into a talent show tonight?',
    'What is the boldest harmless risk you took that actually paid off?',
    'What conspiracy theory about everyday objects do you secretly invent?',
    'If you opened a bizarrely specific restaurant, what is the only dish on the menu?',
    'What is the funniest dream you still remember parts of?',
    'Which animal would be the absolute worst roommate and why?',
    'What silly challenge would you definitely lose on purpose?',
    'What is the strangest rabbit hole you wandered down at 2 a.m.?',
    'If your laugh had a sound-effect name, what would it be?',
    'What fictional tournament would you train way too hard for?',
  ]),

  // ROMANTIC (26)
  ...make('romantic', 'truth', 2, 'all', [
    'What is your favourite quiet way to be shown affection?',
    'When do you feel closest to me even across the screen?',
    'What moment between us would you bottle up and replay on rainy days?',
    'What tiny look or tone of voice of mine melts you instantly?',
    'What song would you pick for a slow dance in a warm living room?',
    'What is one handwritten note you would love to receive from me?',
    'What simple getaway feels the most romantic to you?',
    'What is something thoughtful about our connection that surprises you?',
    'How do you picture us celebrating a quiet anniversary?',
    'What small compliment from me makes your whole day lighter?',
    'What is one new memory you want to create with me this season?',
    'Which time of day feels best for our calls and why?',
    'What is the warmest thing about how we communicate?',
  ]),
  ...make('romantic', 'dare', 2, 'all', [
    'Read out (or improvise) a sweet one-sentence postcard from where you are to me.',
    'Describe holding my hand on an evening walk in three calming details.',
    'Give me a heartfelt nickname and explain why it fits.',
    'Name three little moments from this week that made you wish I were beside you.',
    'Hum four notes of a song you think suits tonight.',
    'Say something genuinely tender without turning it into a joke.',
    'Describe the exact lighting and playlist for our ideal evening in.',
    'Pick a star, city, or season and dedicate a wish to us.',
    'Pretend you are leaving a sweet 10-second voicemail after a long day.',
    'Share one thing you look forward to saying in person next time.',
    'Tell me the very first detail you notice whenever my camera turns on.',
    'Write a quick invisible heart in the air while smiling softly.',
    'Finish the sentence: "With you, even ordinary days feel…"',
  ]),

  // SPICY 18+ (26) — Consensual, non-coercive, no explicit media requests, dual opt-in gated!
  ...make('spicy-18', 'truth', 3, '18+', [
    'What kind of lingering compliment makes you blush faster than anything else?',
    'Which outfit or style makes you feel undeniably confident?',
    'What is the most memorable flirtatious moment we have ever shared?',
    'Do you prefer slow playful teasing or direct honest confidence?',
    'What subtle gesture instantly grabs your attention on a date?',
    'What is your idea of an unforgettable late-night date vibe (music, lighting, mood)?',
    'What kind of voice tone completely steals your focus?',
    'What romantic trope in books or films secretly works on you every time?',
    'What is one playful spark you miss most when we are apart?',
    'Where is the most charming place you would love to share a spontaneous evening?',
    'What scent instantly feels alluring and warm to you?',
    'What is a flirtatious line that actually made you smile instead of cringe?',
    'What pace feels best when building anticipation before meeting again?',
  ]),
  ...make('spicy-18', 'dare', 3, '18+', [
    'Give your smoothest, most charming 1-sentence compliment like it is a classic film.',
    'Whisper one playful date idea you would save for when we meet next.',
    'Hold confident eye contact for 7 seconds with a slow grin — no dodging.',
    'Say the most effortlessly romantic line you can improvise right now.',
    'Describe the vibe (song, lighting, mood) of a dream late-night hangout together.',
    'Tease the other person playfully about their cutest nervous habit.',
    'Read out a flirty imaginary text you would send me on a Friday night.',
    'Choose a song that matches your boldest evening mood and say why.',
    'Give a warm, slow sigh and say my name like a movie scene.',
    'Rate my charm tonight out of 10 with a playful mock justification.',
    'Invent a mysterious alias for a pretend masquerade date.',
    'Name one thing you definitely want to try on our next unhurried date night.',
    'Offer a classic wink (dramatic or smooth — your choice).',
  ]),
];

export const WYR_PROMPTS: Array<{ id: string; a: string; b: string }> = [
  { id: 'wyr-1', a: 'Live in a cozy mountain cabin', b: 'Live in a sunlit seaside cottage' },
  { id: 'wyr-2', a: 'Always travel by scenic train', b: 'Always travel by coastal road trip' },
  { id: 'wyr-3', a: 'Have endless rainy evenings', b: 'Have endless crisp golden mornings' },
  { id: 'wyr-4', a: 'Only watch comfort films forever', b: 'Only watch brand-new films once' },
  { id: 'wyr-5', a: 'Master cooking one cuisine perfectly', b: 'Cook decently in every cuisine' },
  { id: 'wyr-6', a: 'Pause time during quiet moments', b: 'Replay one favourite memory once a year' },
  { id: 'wyr-7', a: 'Speak every language fluently', b: 'Play every musical instrument fluently' },
  { id: 'wyr-8', a: 'Give up coffee/tea for a year', b: 'Give up dessert for a year' },
  { id: 'wyr-9', a: 'Explore outer space safely', b: 'Explore the deepest ocean safely' },
  { id: 'wyr-10', a: 'Wake up already rested every day', b: 'Never feel awkward in any room' },
  { id: 'wyr-11', a: 'Receive handwritten letters', b: 'Receive spontaneous voice notes' },
  { id: 'wyr-12', a: 'Own a tiny rooftop bookshop', b: 'Own a tiny late-night chai cafe' },
];

export const NHIE_PROMPTS: string[] = [
  'Never have I ever stayed up way too late watching a video essay about something random.',
  'Never have I ever waved back enthusiastically at someone waving behind me.',
  'Never have I ever re-watched a favourite comfort show more than four times.',
  'Never have I ever sent a long message and immediately panicked about the wording.',
  'Never have I ever ordered dessert first just because.',
  'Never have I ever walked into a room and instantly forgotten why I walked in.',
  'Never have I ever laughed at a serious moment purely because I knew I should not.',
  'Never have I ever practiced a conversation in my head before making a phone call.',
  'Never have I ever kept a tiny ticket, wrapper, or note for pure sentimental value.',
  'Never have I ever pretended to read carefully while actually daydreaming.',
];

export const HWK_QUESTIONS: Array<{ id: string; prompt: string }> = [
  { id: 'hwk-1', prompt: 'What is my absolute go-to comfort meal after a long day?' },
  { id: 'hwk-2', prompt: 'Am I happier starting a morning slowly or staying up late?' },
  { id: 'hwk-3', prompt: 'What small thing immediately boosts my mood?' },
  { id: 'hwk-4', prompt: 'What would I choose first on a free rainy Sunday?' },
  { id: 'hwk-5', prompt: 'Which song or genre do I play most on repeat?' },
  { id: 'hwk-6', prompt: 'What is one destination high on my travel wishlist?' },
];

export const EMOJI_PUZZLES: Array<{ id: string; emojis: string; hint: string; answer: string; category: string }> = [
  { id: 'em-1', emojis: '☕🌧️📖', hint: 'Classic calm afternoon mood', answer: 'Rainy day coffee and reading', category: 'Mood' },
  { id: 'em-2', emojis: '🦁👑', hint: 'Classic animated tale', answer: 'The Lion King', category: 'Film' },
  { id: 'em-3', emojis: '🧑‍🍳🐀🇫🇷', hint: 'Tiny chef in Paris', answer: 'Ratatouille', category: 'Film' },
  { id: 'em-4', emojis: '⏳❤️🌌', hint: 'Sci-fi father and daughter across stars', answer: 'Interstellar', category: 'Film' },
  { id: 'em-5', emojis: '🚢❄️💎', hint: 'Famous ocean voyage film', answer: 'Titanic', category: 'Film' },
  { id: 'em-6', emojis: '🎸🌟💛', hint: 'Musical love story in Los Angeles', answer: 'La La Land', category: 'Film' },
  { id: 'em-7', emojis: '🦋⚡', hint: 'Common idiom for nervous excitement', answer: 'Butterflies in stomach', category: 'Phrase' },
  { id: 'em-8', emojis: '🧊💔', hint: 'Start a conversation cleanly', answer: 'Break the ice', category: 'Phrase' },
  { id: 'em-9', emojis: '🍰✨', hint: 'Effortlessly easy', answer: 'Piece of cake', category: 'Phrase' },
  { id: 'em-10', emojis: '🌙🦉', hint: 'Someone wide awake past midnight', answer: 'Night owl', category: 'Phrase' },
];

export const DRAW_WORDS: string[] = [
  'bicycle', 'umbrella', 'chai cup', 'lighthouse', 'guitar', 'paper plane',
  'cactus', 'rainbow', 'bookshelf', 'moon', 'compass', 'hourglass',
  'sailboat', 'sunflower', 'camera', 'balloon', 'butterfly', 'campfire',
  'lantern', 'teapot', 'telescope', 'mountain', 'headphones', 'treehouse',
];

export const QUIZ_QUESTIONS: Array<{ id: string; question: string; options: string[]; answerIndex: number }> = [
  { id: 'qz-1', question: 'Which planet in our solar system has the most prominent ring system?', options: ['Mars', 'Saturn', 'Venus', 'Mercury'], answerIndex: 1 },
  { id: 'qz-2', question: 'What does the Sanskrit word "Aikya" (ऐक्य) mean?', options: ['Speed', 'Unity / Oneness', 'Distance', 'Silence'], answerIndex: 1 },
  { id: 'qz-3', question: 'Which ocean is the largest on Earth?', options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], answerIndex: 3 },
  { id: 'qz-4', question: 'How many squares are on a standard chessboard?', options: ['48', '56', '64', '72'], answerIndex: 2 },
  { id: 'qz-5', question: 'Which element has the chemical symbol "Au"?', options: ['Silver', 'Gold', 'Argon', 'Aluminium'], answerIndex: 1 },
  { id: 'qz-6', question: 'In which city is the famous Hawa Mahal located?', options: ['Jaipur', 'Udaipur', 'Agra', 'Pune'], answerIndex: 0 },
  { id: 'qz-7', question: 'What is the shortest complete musical note in common western rhythm notation among these?', options: ['Whole', 'Half', 'Quarter', 'Sixteenth'], answerIndex: 3 },
  { id: 'qz-8', question: 'Which mammal is known to sleep while floating and holding paws?', options: ['Dolphin', 'Sea Otter', 'Seal', 'Walrus'], answerIndex: 1 },
];

export const VIRTUAL_DATE_IDEAS: string[] = [
  'Brew matching drinks (chai, coffee, or hot cocoa) and share one highlight from this week.',
  'Pick a city on the map and plan a pretend weekend itinerary together.',
  'Share 3 favourite songs back and forth inside Aikya Cinema with stereo tab audio.',
  'Play a relaxed best-of-three game of Ludo or Connect Four with cameras side by side.',
  'Open Deep Talk and trade three thoughtful questions with zero phones in hand.',
];
