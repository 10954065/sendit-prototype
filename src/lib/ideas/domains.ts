/**
 * Topic knowledge for the idea engine: what a topic is "about", the things people
 * say in that space, and this-or-that pairs. Pure data, no AI.
 *
 * Template slots: {topic} as typed, {Topic} capitalised, {thing}, {a} / {b} (a pair), {e} (emoji).
 */
export interface Domain {
  id: string;
  /** Lowercase words or phrases that signal this domain. */
  keywords: readonly string[];
  emoji: readonly string[];
  /** Short noun phrases used in {thing}. */
  things: readonly string[];
  /** This-or-that pairs used in {a} / {b}. */
  pairs: ReadonlyArray<readonly [string, string]>;
  templates: readonly string[];
}

export const DOMAINS: readonly Domain[] = [
  {
    id: "music",
    keywords: ["music", "song", "songs", "afrobeats", "amapiano", "hiplife", "highlife", "drill", "rap", "hip hop", "playlist", "album", "artist", "concert", "spotify", "boomplay", "audiomack", "gospel", "dancehall", "burna", "wizkid", "davido", "sarkodie", "black sherif", "stonebwoy", "shatta", "rema", "tems", "ayra"],
    emoji: ["🎧", "🎶", "🔥", "🎤"],
    things: ["song on repeat", "throwback jam", "gym song", "love song", "album of the year", "guilty pleasure song"],
    pairs: [["Burna Boy", "Wizkid"], ["Black Sherif", "Sarkodie"], ["afrobeats", "amapiano"], ["Stonebwoy", "Shatta Wale"], ["Rema", "Ayra Starr"], ["old school hiplife", "new school drill"], ["Spotify", "Apple Music"], ["Boomplay", "Audiomack"]],
    templates: [
      "What song reminds you of me? {e}",
      "Put me on: one song I need to hear today {e}",
      "Rate my music taste 1 to 10, no cap {e}",
      "Who's the most underrated artist right now?",
      "What's your {thing}? Drop it 👇",
      "{a} or {b}? Defend your answer {e}",
      "Which song would play when I walk into a room? 😂",
      "Build my playlist: one song each, go {e}",
    ],
  },
  {
    id: "football",
    keywords: ["football", "soccer", "epl", "premier league", "champions league", "ucl", "arsenal", "chelsea", "man united", "man city", "liverpool", "madrid", "barca", "barcelona", "black stars", "afcon", "messi", "ronaldo", "match", "derby", "world cup", "fpl", "kotoko", "hearts of oak"],
    emoji: ["⚽", "🏆", "😤", "🔥"],
    things: ["goal of the season", "most overrated player", "dream signing", "worst referee moment"],
    pairs: [["Messi", "Ronaldo"], ["Arsenal", "Chelsea"], ["Real Madrid", "Barcelona"], ["Black Stars", "Super Eagles"], ["Man United", "Liverpool"], ["Kotoko", "Hearts of Oak"], ["playing", "watching"], ["FIFA", "eFootball"]],
    templates: [
      "Who's winning the league this season? {e}",
      "{a} or {b}? Choose, no fence sitting {e}",
      "Rate my football knowledge 1 to 10 {e}",
      "Worst football take you've ever heard?",
      "Which club do you think I support? 👀",
      "Pick your dream five a side team {e}",
      "What's your {thing}? Go {e}",
      "Be honest: would I survive one match on your team? 😂",
    ],
  },
  {
    id: "food",
    keywords: ["food", "jollof", "waakye", "banku", "fufu", "kenkey", "kelewele", "red red", "indomie", "pizza", "shawarma", "burger", "cook", "cooking", "chop", "eat", "eating", "restaurant", "snack", "breakfast", "lunch", "dinner", "rice", "sobolo", "chicken", "suya"],
    emoji: ["🍽️", "🍲", "😋", "🌶️"],
    things: ["comfort food", "midnight snack", "best chop spot", "street food", "breakfast combo"],
    pairs: [["Ghana jollof", "Naija jollof"], ["waakye", "jollof"], ["banku", "fufu"], ["kelewele", "fries"], ["shawarma", "pizza"], ["sobolo", "asaana"], ["home cooking", "eating out"], ["spicy", "mild"]],
    templates: [
      "{a} or {b}? This decides our friendship {e}",
      "What should I eat tonight? {e}",
      "Rate my cooking without tasting it 😂",
      "Where's the best chop spot near you? 👇",
      "What food do I give off? {e}",
      "What's your {thing}? I'm taking notes {e}",
      "Hot take about food. Go 🌶️",
      "If we went on a food date, what are we ordering? {e}",
    ],
  },
  {
    id: "fashion",
    keywords: ["fit", "fits", "outfit", "outfits", "fashion", "clothes", "drip", "shoes", "sneakers", "style", "wear", "dress", "kente", "thrift", "jewelry", "jewellery", "watch", "bag", "slides"],
    emoji: ["👀", "🔥", "👟", "✨"],
    things: ["signature fit", "dream sneakers", "best thrift find", "go to colour"],
    pairs: [["sneakers", "slides"], ["kente", "denim"], ["baggy", "fitted"], ["thrift", "brand new"], ["gold", "silver"], ["all black", "all white"], ["caps", "bucket hats"]],
    templates: [
      "Rate my fit 1 to 10 {e}",
      "What's one item I should never wear again? 😂",
      "Describe my style in 3 words {e}",
      "{a} or {b}? Choose for me {e}",
      "Who has the best drip you know? 👀",
      "Style me for a first date. Go {e}",
      "What's your {thing}? Show me 👇",
    ],
  },
  {
    id: "school",
    keywords: ["school", "exam", "exams", "class", "classes", "uni", "university", "campus", "lecturer", "lecture", "wassce", "bece", "shs", "assignment", "study", "studying", "semester", "hostel", "knust", "legon", "ucc", "upsa", "gpa", "cwa", "project", "thesis", "graduation"],
    emoji: ["📚", "😭", "🎓", "✍️"],
    things: ["exam survival tip", "study playlist", "funniest lecturer moment", "hostel story"],
    pairs: [["night reading", "morning reading"], ["library", "hostel"], ["group study", "solo study"], ["front row", "back row"], ["handwritten notes", "slides"], ["first semester", "second semester"]],
    templates: [
      "What's your exam season survival tip? {e}",
      "Rate my study habits 1 to 10 {e}",
      "Funniest thing a lecturer ever said?",
      "Who's the class clown? Be honest 😂",
      "{a} or {b}? Which one actually works {e}",
      "What grade do you think I'd get without studying? 😭",
      "Share your {thing} 👇",
      "What should I do after graduation? {e}",
    ],
  },
  {
    id: "love",
    keywords: ["love", "crush", "crushes", "relationship", "relationships", "dating", "date", "situationship", "boyfriend", "girlfriend", "bae", "valentine", "ex", "rizz", "single", "talking stage", "marriage", "wedding", "ick", "red flag", "green flag"],
    emoji: ["😳", "💞", "👀", "🫣"],
    things: ["biggest red flag", "ultimate green flag", "dream date", "worst pickup line"],
    pairs: [["texting", "calling"], ["beach date", "movie date"], ["love letters", "voice notes"], ["situationship", "relationship"], ["slow burn", "love at first sight"], ["single", "taken"]],
    templates: [
      "Rate my rizz 1 to 10 {e}",
      "What's your {thing}? Spill {e}",
      "Shoot your shot, anonymously 🎯",
      "What's the ick that ends it for you?",
      "{a} or {b}? Choose wisely {e}",
      "Would you date someone like me? Be honest 👀",
      "Describe your type without saying names 🫣",
      "Best relationship advice you've ever gotten?",
    ],
  },
  {
    id: "movies",
    keywords: ["movie", "movies", "film", "films", "series", "show", "shows", "netflix", "showmax", "anime", "kdrama", "k drama", "nollywood", "drama", "bbnaija", "big brother", "reality tv", "cinema", "marvel", "binge"],
    emoji: ["🍿", "🎬", "📺", "👀"],
    things: ["comfort show", "most rewatched movie", "series with the best ending", "villain you secretly root for"],
    pairs: [["Netflix", "Showmax"], ["anime", "kdrama"], ["Nollywood", "Hollywood"], ["movies", "series"], ["cinema", "home with snacks"], ["horror", "comedy"]],
    templates: [
      "What should I binge next? {e}",
      "Which character do I remind you of? 👀",
      "{a} or {b}? {e}",
      "What's your {thing}? Recommend it 👇",
      "A movie that made you cry, go 😭",
      "If my life was a series, what would it be called? {e}",
    ],
  },
  {
    id: "gaming",
    keywords: ["game", "games", "gaming", "gamer", "fifa", "ea fc", "cod", "call of duty", "ps5", "playstation", "xbox", "pubg", "free fire", "minecraft", "fortnite", "roblox", "console", "mobile game"],
    emoji: ["🎮", "😤", "🕹️", "🔥"],
    things: ["game of all time", "most rage inducing game", "underrated game", "childhood game"],
    pairs: [["PS5", "Xbox"], ["mobile", "console"], ["FIFA", "eFootball"], ["COD", "PUBG"], ["solo", "squad"]],
    templates: [
      "What game should I play next? {e}",
      "1v1 me. Which game? {e}",
      "What's your {thing}? 👇",
      "{a} or {b}? Settle it {e}",
      "Rate my gaming skills 1 to 10, be brutal 😂",
    ],
  },
  {
    id: "social",
    keywords: ["tiktok", "instagram", "ig", "snapchat", "snap", "twitter", "x app", "social media", "trend", "trends", "trending", "viral", "content", "creator", "influencer", "followers", "story", "stories", "reels", "status", "whatsapp", "posting", "selfie"],
    emoji: ["📱", "👀", "✨", "😂"],
    things: ["favourite trend right now", "most cringe trend", "app you can't delete", "best account to follow"],
    pairs: [["TikTok", "Instagram"], ["Snapchat", "WhatsApp status"], ["posting", "lurking"], ["reels", "stories"], ["selfies", "photo dumps"]],
    templates: [
      "What trend should I try next? {e}",
      "Rate my posts 1 to 10 👀",
      "What's your {thing}? {e}",
      "{a} or {b}? Where do you spend more time {e}",
      "Screen time confessions: how many hours a day? 😭",
      "What should I post next? Ideas welcome {e}",
    ],
  },
  {
    id: "tech",
    keywords: ["phone", "iphone", "android", "samsung", "tech", "app", "apps", "laptop", "coding", "code", "programming", "developer", "gadget", "ai", "chatgpt", "computer"],
    emoji: ["📱", "💻", "🤓", "⚡"],
    things: ["app you can't live without", "dream gadget", "best tech hack", "most useless app"],
    pairs: [["iPhone", "Android"], ["dark mode", "light mode"], ["laptop", "tablet"], ["earbuds", "headphones"], ["Windows", "Mac"]],
    templates: [
      "{a} or {b}? Fight about it in my inbox {e}",
      "What's your {thing}? {e}",
      "What's the first app you open in the morning? {e}",
      "Teach me one tech trick I don't know 🤓",
    ],
  },
  {
    id: "money",
    keywords: ["money", "hustle", "side hustle", "business", "salary", "savings", "save", "crypto", "invest", "investing", "broke", "rich", "budget", "momo", "cash", "entrepreneur", "startup"],
    emoji: ["💸", "💰", "📈", "😭"],
    things: ["best money advice", "side hustle idea", "worst purchase ever", "saving trick"],
    pairs: [["save", "spend"], ["business", "9 to 5"], ["cash", "momo"], ["investing", "saving"]],
    templates: [
      "What side hustle should I start? {e}",
      "What's your {thing}? {e}",
      "{a} or {b}? {e}",
      "If I gave you 1000 cedis right now, what are you doing with it? 💸",
      "Rate my money habits 1 to 10 😭",
    ],
  },
  {
    id: "fitness",
    keywords: ["gym", "workout", "workouts", "fitness", "run", "running", "abs", "gains", "diet", "exercise", "lifting", "jogging", "health", "healthy"],
    emoji: ["💪", "🏃", "🔥", "😮‍💨"],
    things: ["gym tip for beginners", "workout song", "rest day snack"],
    pairs: [["gym", "home workout"], ["morning workout", "night workout"], ["cardio", "weights"], ["leg day", "arm day"]],
    templates: [
      "Give me your best {thing} {e}",
      "Rate my gym consistency 1 to 10 😂",
      "{a} or {b}? {e}",
      "Be my accountability partner: what should I start with? {e}",
    ],
  },
  {
    id: "beauty",
    keywords: ["hair", "haircut", "hairstyle", "braids", "skincare", "makeup", "nails", "wig", "beard", "perfume", "cologne", "lashes", "fade", "dreads", "locs"],
    emoji: ["💇", "💅", "✨", "😌"],
    things: ["perfume recommendation", "skincare must have", "dream hairstyle"],
    pairs: [["braids", "wig"], ["natural", "relaxed"], ["makeup", "no makeup"], ["fade", "afro"], ["locs", "low cut"]],
    templates: [
      "What hairstyle should I try next? {e}",
      "Drop a {thing}. I need it {e}",
      "{a} or {b}? Choose for me {e}",
      "What's my best feature? Be nice 😌",
    ],
  },
  {
    id: "party",
    keywords: ["party", "parties", "detty december", "december", "owambe", "club", "clubbing", "concert", "festival", "birthday", "holiday", "holidays", "christmas", "easter", "weekend", "vacation", "night out", "beach party"],
    emoji: ["🎉", "🥳", "🪩", "🔥"],
    things: ["weekend plan", "best party memory", "dream birthday", "holiday tradition"],
    pairs: [["house party", "club"], ["beach", "rooftop"], ["Detty December in Accra", "Detty December in Lagos"], ["dancing", "vibing in a corner"], ["early night", "last to leave"]],
    templates: [
      "Plans for the weekend? {e}",
      "Best party you've ever been to? Spill {e}",
      "{a} or {b}? {e}",
      "Plan my perfect {thing} {e}",
      "Who's the life of every party? Name them 👀",
    ],
  },
  {
    id: "travel",
    keywords: ["travel", "trip", "trips", "vacation", "beach", "abroad", "visa", "cape coast", "kumasi", "accra", "tamale", "takoradi", "aburi", "tour", "flight", "road trip"],
    emoji: ["✈️", "🌍", "🏖️", "🧳"],
    things: ["dream destination", "best trip memory", "travel hack"],
    pairs: [["beach", "mountains"], ["Accra", "Kumasi"], ["road trip", "flight"], ["Cape Coast", "Aburi"], ["planned trip", "spontaneous trip"]],
    templates: [
      "Where should I travel next? {e}",
      "What's your {thing}? {e}",
      "{a} or {b}? {e}",
      "If we went on a trip together, who's planning and who's paying? 😂",
    ],
  },
  {
    id: "family",
    keywords: ["family", "mum", "mom", "mother", "dad", "father", "siblings", "sister", "brother", "parents", "cousin", "grandma", "home"],
    emoji: ["🏠", "😂", "❤️"],
    things: ["family tradition", "funniest family story", "thing your parents always say"],
    pairs: [["firstborn", "last born"], ["big family", "small family"], ["sunday lunch", "sunday rest"]],
    templates: [
      "Funniest thing your parents ever said? {e}",
      "What's your {thing}? {e}",
      "{a} or {b}? Which is better {e}",
    ],
  },
  {
    id: "pets",
    keywords: ["dog", "dogs", "cat", "cats", "pet", "pets", "puppy", "kitten"],
    emoji: ["🐶", "🐱", "🐾"],
    things: ["pet name idea", "funniest pet story"],
    pairs: [["dogs", "cats"], ["big dog", "small dog"]],
    templates: ["{a} or {b}? Choose {e}", "Give me a {thing} {e}", "What animal do I remind you of? 😂"],
  },
  {
    id: "work",
    keywords: ["work", "job", "jobs", "career", "office", "boss", "internship", "interview", "coworker", "colleague", "national service", "promotion", "cv"],
    emoji: ["💼", "😮‍💨", "📈"],
    things: ["best interview tip", "career advice", "dream job"],
    pairs: [["remote", "office"], ["early bird", "night owl"], ["big company", "startup"], ["meetings", "emails"]],
    templates: [
      "What's your {thing}? {e}",
      "{a} or {b}? {e}",
      "What job do you think I'd be great at? {e}",
      "Describe me as a coworker in one word 😂",
    ],
  },
  {
    id: "faith",
    keywords: ["church", "mosque", "faith", "god", "prayer", "worship", "sermon", "ramadan", "fasting"],
    emoji: ["🙏", "✨", "❤️"],
    things: ["favourite worship song", "verse that keeps you going", "best advice from a leader"],
    pairs: [["morning service", "evening service"], ["choir", "congregation"]],
    templates: ["Share your {thing} {e}", "What are you grateful for today? {e}", "What should I pray about for you? Anonymously {e}"],
  },
  {
    id: "weather",
    keywords: ["rain", "sun", "heat", "hot", "harmattan", "weather", "cold", "dumsor", "light off"],
    emoji: ["☀️", "🌧️", "😮‍💨"],
    things: ["rainy day plan", "way to survive the heat"],
    pairs: [["rainy days", "sunny days"], ["fan", "AC"], ["harmattan", "rainy season"]],
    templates: ["{a} or {b}? {e}", "What's your {thing}? {e}", "Rate this weather 1 to 10 😭"],
  },
];

export function getDomain(id: string): Domain | undefined {
  return DOMAINS.find((d) => d.id === id);
}
