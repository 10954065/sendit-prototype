import "server-only";

/**
 * Hand-written prompts shown when AI is unavailable. Always labelled "Lowkie picks"
 * in the UI and never presented as AI output.
 */
export const CURATED_QUESTIONS: Record<string, string[]> = {
  friendship: ["What's one thing I do that makes you laugh every time?", "Describe our friendship in 3 emojis", "What's a memory with me you'd relive?", "What should I never change about myself?"],
  relationships: ["What's your honest first impression of me?", "Green flag or red flag: me. Explain 👀", "What's the best advice you'd give me about love?", "Who do you think I'd make a cute couple with?"],
  crushes: ["Have you ever had a crush on me? Be honest 😳", "What would our first date look like?", "Rate my rizz from 1 to 10", "Shoot your shot, anonymously 🎯"],
  school: ["What's the funniest thing I've done in class?", "Which subject do you think I'm secretly good at?", "Rate my study habits 1 to 10", "Who's the class clown: me or someone else?"],
  work: ["What's one thing I'm great at that I don't realise?", "Describe me as a coworker in one word", "What should I learn next?", "What's my work superpower?"],
  personal: ["What's something you've always wanted to ask me?", "What do you think I'm insecure about? Be kind", "What's my best quality?", "What do you think I'll be doing in 5 years?"],
  funny: ["Roast me, gently 🔥", "What's my most chaotic energy moment?", "If I were a meme, which one would I be?", "Guess my most-played song"],
  random: ["Ask me anything 👀", "Tell me a secret, I'll keep it lowkie", "What's on your mind right now?", "Pick a movie I should watch tonight"],
  deep: ["What's something you wish more people knew about you?", "What's a moment that changed how you see me?", "What do you think I'm afraid of?", "What would you tell younger me?"],
  secrets: ["Confess something (nothing illegal 😅)", "What's a harmless secret you've never told me?", "What's your guilty pleasure?", "Tell me something you've been holding in"],
  challenges: ["Dare me to do something (keep it safe!)", "Give me a 7-day challenge", "What should I try for the first time?", "Pick my profile picture for a week"],
};

export const CURATED_STARTERS = [
  "Send me anonymous messages 👀",
  "Rate my vibe 1 to 10 and tell me why",
  "Ask me anything. I'll answer the best ones",
  "Confess something, I won't know it's you 🤫",
  "Tell me your honest opinion of me",
];
