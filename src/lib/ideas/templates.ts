/**
 * Templates for the idea engine. Slots: {topic}, {Topic}, {thing}, {a}, {b}, {e}.
 * Topic templates may start with a marker:
 *   "!"  only for general topics ("football", "Detty December")
 *   "@"  only for things you own ("my new haircut", "my playlist")
 */

/** Formats that work for any topic someone types. */
export const TOPIC_TEMPLATES: readonly string[] = [
  "What's your honest opinion on {topic}? {e}",
  "Hot take about {topic}. Go 🔥",
  "Rate {topic} 1 to 10. Be honest {e}",
  "{Topic}: overrated or underrated? 👀",
  "Finish the sentence: {topic} is…",
  "Unpopular opinion about {topic}? I won't judge 🤫",
  "Describe {topic} in 3 emojis",
  "Confess something about {topic} 🤫",
  "Agree or disagree: {topic} is a whole vibe {e}",
  "Be real: is {topic} worth the hype? {e}",
  "What would you change about {topic}?",
  "Say something nice about {topic}. Or roast it 🔥",
  "What's the most underrated thing about {topic}? {e}",
  "Guess what I think about {topic} 👀",
  "Ask me anything about {topic} {e}",
  "!What's one thing everyone gets wrong about {topic}?",
  "!Teach me something about {topic} in one message {e}",
  "!If {topic} was a person, who would it be? 😂",
  "!Your best {topic} memory? Spill ✨",
  "!Give me your {topic} recommendations 👇",
  "!{Topic} slander or {topic} love? Choose wisely 😭",
  "!Explain {topic} to me like I'm 5 😂",
  "!Predict: where's {topic} going in 5 years? 🔮",
  "!What got you into {topic}? {e}",
  "!Who's the biggest {topic} fan you know? Tag them in your head 👀",
  "!Love it or hate it: {topic}. Go {e}",
  "@Be honest, how's {topic} looking? 👀",
  "@Should I keep {topic} or switch it up? {e}",
  "@What does {topic} say about me? 😂",
  "@Roast {topic}, gently 🔥",
  "@First thought when you saw {topic}? {e}",
  "@Rate {topic} out of 10, no cap {e}",
];

/** Generic emoji when a topic has no known domain. */
export const GENERIC_EMOJI: readonly string[] = ["👀", "✨", "🔥", "🤔", "💬", "😂"];

/** Hand-written ideas per category (the "Questions" chips), many with slots filled from the domain lexicon. */
export const CATEGORY_TEMPLATES: Record<string, { domains: readonly string[]; templates: readonly string[] }> = {
  friendship: {
    domains: ["food", "travel", "party"],
    templates: [
      "What's one thing I do that makes you laugh every time?",
      "Describe our friendship in 3 emojis",
      "What's a memory with me you'd relive? ✨",
      "What should I never change about myself?",
      "Which of my friends do you think knows me best? 👀",
      "What's the most me thing I've ever done? 😂",
      "If we started a podcast, what would it be about? 🎙️",
      "Be honest: am I a good friend? Rate me 1 to 10",
      "What's a trip we should take together? ✈️",
      "Plan our next hangout. I'll go anywhere you say 👇",
    ],
  },
  relationships: {
    domains: ["love"],
    templates: [
      "What's your honest first impression of me?",
      "Green flag or red flag: me. Explain 👀",
      "What's the best advice you'd give me about love?",
      "Who do you think I'd make a cute couple with? 😳",
      "What's your love language? Mine might surprise you 💞",
      "Describe your ideal partner in 5 words",
      "What's a relationship deal breaker for you?",
    ],
  },
  crushes: {
    domains: ["love"],
    templates: [
      "Have you ever had a crush on me? Be honest 😳",
      "What would our first date look like? 💞",
      "Rate my rizz from 1 to 10",
      "Shoot your shot, anonymously 🎯",
      "Give me a hint about your crush. I won't tell 🤫",
      "What's the cutest thing a crush ever did for you?",
      "Describe your crush in emojis only 👀",
    ],
  },
  school: {
    domains: ["school"],
    templates: [
      "What's the funniest thing I've done in class? 😂",
      "Which subject do you think I'm secretly good at?",
      "Rate my study habits 1 to 10",
      "Who's the class clown: me or someone else?",
      "What's the best excuse for a late assignment? 😭",
      "If I was a lecturer, what would I teach? 🎓",
    ],
  },
  work: {
    domains: ["work", "money"],
    templates: [
      "What's one thing I'm great at that I don't realise?",
      "Describe me as a coworker in one word",
      "What should I learn next? 📈",
      "What's my work superpower?",
      "What job do you think I'd be terrible at? 😂",
    ],
  },
  personal: {
    domains: ["beauty", "fashion"],
    templates: [
      "What's something you've always wanted to ask me?",
      "What's my best quality? ✨",
      "What do you think I'll be doing in 5 years? 🔮",
      "What's your first impression of me vs now?",
      "What's one habit I should drop?",
      "What do people get wrong about me? 👀",
    ],
  },
  funny: {
    domains: ["food", "music", "social"],
    templates: [
      "Roast me, gently 🔥",
      "What's my most chaotic energy moment? 😂",
      "If I were a meme, which one would I be?",
      "Guess my most played song 🎧",
      "What animal do I remind you of? 🐾",
      "Describe me using only a movie title 🎬",
      "What would my villain origin story be? 😈",
      "If I had a warning label, what would it say? ⚠️",
    ],
  },
  random: {
    domains: [],
    templates: [
      "Ask me anything 👀",
      "Tell me a secret, I'll keep it lowkie 🤫",
      "What's on your mind right now?",
      "Pick a movie I should watch tonight 🍿",
      "What's the last thing that made you smile? ✨",
      "Send me a random thought. Any thought 💭",
    ],
  },
  deep: {
    domains: ["faith", "family"],
    templates: [
      "What's something you wish more people knew about you?",
      "What's a moment that changed how you see me?",
      "What do you think I'm afraid of?",
      "What would you tell younger me? 🌊",
      "What's a lesson you learned the hard way?",
      "What does a perfect day look like for you?",
    ],
  },
  secrets: {
    domains: [],
    templates: [
      "Confess something (nothing illegal 😅)",
      "What's a harmless secret you've never told me?",
      "What's your guilty pleasure? 🤫",
      "Tell me something you've been holding in",
      "What's a lie you told me that I never found out about? 👀",
      "What's something you pretend to like? 😂",
    ],
  },
  challenges: {
    domains: ["fitness", "social"],
    templates: [
      "Dare me to do something (keep it safe!) 🔥",
      "Give me a 7 day challenge",
      "What should I try for the first time?",
      "Pick my profile picture for a week 📸",
      "Choose my outfit for tomorrow 👀",
      "Give me a song I have to dance to on my story 💃",
    ],
  },
};

/** "Story prompts": invitations for your link. {thing} is filled from RATE_ME. */
export const STARTER_TEMPLATES: readonly string[] = [
  "Send me anonymous messages 👀",
  "Rate my vibe 1 to 10 and tell me why",
  "Ask me anything. I'll answer the best ones",
  "Confess something, I won't know it's you 🤫",
  "Tell me your honest opinion of me",
  "Rate my {thing} 1 to 10 👀",
  "Be honest about my {thing}. I can take it 😅",
  "Drop a question, I'll answer on my story ✨",
  "Say what you've never said to my face 🫣",
  "Send me a compliment. Or a roast. Your choice 🔥",
  "Describe me in one word 👇",
  "Guess my favourite song 👀",
  "Tell me a secret. It stays between us 🤐",
  "What's your first impression of me? Anonymous only",
  "Pick one: friend, crush or stranger? 😳",
  "Ask me anything you'd never ask in person 👀",
  "Shoot your shot. I'll never know it was you 🎯",
  "Rate me 1 to 10. Brutal honesty only",
];

export const RATE_ME: readonly string[] = [
  "fits", "playlist", "texting style", "laugh", "cooking", "dance moves", "handwriting", "selfies",
  "taste in music", "sense of humour", "rizz", "posting game", "hairstyle", "room", "voice",
];

/** "Surprise me" topics: things people actually post about. */
export const TRENDING_TOPICS: readonly string[] = [
  "Detty December", "jollof wars", "situationships", "gym era", "exam season", "afrobeats", "amapiano",
  "the Premier League", "Black Stars", "BBNaija", "skincare", "side hustles", "my new haircut", "my playlist",
  "first dates", "TikTok trends", "my fits", "night reading", "hostel life", "waakye", "rainy days",
  "Netflix shows", "anime", "my laugh", "texting styles", "red flags", "green flags", "weekend plans",
  "birthday plans", "road trips", "street food", "crypto", "iPhone vs Android", "dumsor", "harmattan",
  "my dance moves", "group chats", "church outfits", "football Sundays", "comfort shows",
];
