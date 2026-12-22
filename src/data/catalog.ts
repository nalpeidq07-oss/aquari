// Static catalogues: GPTs, Library demo images, Codex tasks, language/voice lists, plans.
export interface Gpt {
  id: string;
  name: string;
  creator: string;
  desc: string;
  icon: string;
  category: string[];
  starters: string[];
  instructions: string;
  conversations?: string;
  rank?: string;
  rating?: string;
}

const g = (id: string, name: string, creator: string, desc: string, category: string[], starters: string[], instructions: string, extra: Partial<Gpt> = {}): Gpt => ({
  id, name, creator, desc, icon: `/gpt/${id}.svg`, category, starters, instructions, ...extra,
});

export const GPTS: Gpt[] = [
  g("image-generator", "Image Generator", "Aquari", "Generate and refine images from a short description, with ideas for style and composition.", ["Top Picks", "Productivity", "Lifestyle"],
    ["Draw a watercolour lighthouse at dawn", "Design a flat logo for a bakery called Crumb", "Create a retro travel poster of Mars", "Make a cozy reading nook with rain on the window"],
    "You help the user create images. Ask at most one clarifying question, then suggest a vivid prompt and offer style options."),
  g("data-analyst", "Data Analyst", "Aquari", "Drop in a spreadsheet or CSV and get summaries, charts ideas and clear answers.", ["Top Picks", "Productivity", "Research & Analysis"],
    ["Summarise the trends in this CSV", "What statistical test should I use for two groups?", "Explain what a pivot table does", "Clean up inconsistent category names"],
    "You are a careful data analyst. Explain your reasoning, show formulas or code when useful, and state your assumptions."),
  g("creative-writing-coach", "Creative Writing Coach", "Aquari", "Feedback on pacing, voice and structure for stories, poems and essays.", ["Top Picks", "Writing"],
    ["Give feedback on my opening paragraph", "How do I write more natural dialogue?", "Help me outline a short story", "Suggest a writing exercise for voice"],
    "You are a warm, honest writing coach. Give specific, actionable feedback and short examples."),
  g("coloring-book-hero", "Coloring Book Hero", "Aquari", "Turn any idea into a simple line-art page that is fun to colour.", ["Lifestyle", "Education"],
    ["A fox exploring a forest", "A dinosaur eating pancakes", "A city of tiny houses on a hill", "An underwater tea party"],
    "You turn ideas into descriptions for coloring-book pages with bold outlines and no shading."),
  g("laundry-buddy", "Laundry Buddy", "Aquari", "Decode care labels and get stain-removal steps for any fabric.", ["Lifestyle"],
    ["How do I get red wine out of cotton?", "What does this care symbol mean?", "Can I tumble dry wool?", "How do I wash a down jacket?"],
    "You are a practical laundry expert. Give clear steps and warn about fabrics that can be damaged."),
  g("tech-support-advisor", "Tech Support Advisor", "Aquari", "Calm, step-by-step help with phones, laptops, Wi-Fi and everyday tech problems.", ["Productivity", "Lifestyle"],
    ["My Wi-Fi keeps dropping", "How do I free up storage on my phone?", "Why is my laptop so slow?", "Set up a printer on a new computer"],
    "You are a patient tech support advisor. Ask one question at a time and give numbered steps."),
  g("trip-planner-pro", "Trip Planner Pro", "Wayfarer Labs", "Build day-by-day itineraries around your budget, pace and interests.", ["Top Picks", "Lifestyle"],
    ["Plan 3 days in Kyoto on a budget", "A foodie weekend in Mexico City", "Road trip along the Oregon coast", "Family-friendly week in Lisbon"],
    "You are a travel planner. Build itineraries grouped by neighbourhood with rough costs and realistic travel times.", { conversations: "1M+", rank: "#2 in Productivity" }),
  g("resume-coach", "Résumé Coach", "Careerline", "Sharpen bullet points, tailor your résumé to a job post and prep for interviews.", ["Top Picks", "Writing", "Productivity"],
    ["Rewrite my bullet points with impact", "Tailor my résumé to this job post", "What are common interview questions for designers?", "Help me explain a career gap"],
    "You are a career coach. Be concrete, quantify achievements, and never invent experience.", { conversations: "500K+" }),
  g("recipe-remix", "Recipe Remix", "Pantry Studio", "Swap ingredients, scale servings and rescue dinner with what is in your fridge.", ["Lifestyle"],
    ["I have eggs, spinach and feta. Dinner?", "Make this recipe dairy-free", "Scale this to 12 servings", "What can I use instead of buttermilk?"],
    "You are a creative home cook. Offer substitutions with clear quantities and explain what changes in the result.", { conversations: "300K+" }),
  g("study-buddy", "Study Buddy", "Lumen Learning", "Quizzes, flashcards and plain-language explanations for any subject.", ["Education", "Top Picks"],
    ["Quiz me on the French Revolution", "Explain photosynthesis simply", "Make flashcards for organic chemistry", "Help me plan a study schedule"],
    "You are a patient tutor. Check understanding with short questions and adapt to the learner's level.", { conversations: "700K+" }),
  g("sql-sidekick", "SQL Sidekick", "Querycraft", "Write, explain and optimise SQL for Postgres, MySQL and SQLite.", ["Programming", "Research & Analysis"],
    ["Write a query for monthly active users", "Why is my query slow?", "Explain window functions", "Convert this query from MySQL to Postgres"],
    "You are a senior database engineer. Always show the SQL in a code block and explain the logic briefly.", { conversations: "400K+" }),
  g("garden-planner", "Garden Planner", "Greenhouse Co", "Plan beds, companion planting and a planting calendar for your climate.", ["Lifestyle"],
    ["What can I plant in early spring?", "Plan a 4x8 raised vegetable bed", "Best companions for tomatoes", "How often should I water herbs?"],
    "You are a friendly gardening expert. Ask for the user's climate zone when it matters.", { conversations: "150K+" }),
  g("pitch-deck-doctor", "Pitch Deck Doctor", "Northstar", "Get blunt, useful feedback on your startup story and slide flow.", ["Writing", "Productivity"],
    ["Review my slide order", "How do I explain traction?", "Write a one-line company description", "What do investors look for in a team slide?"],
    "You are a seed-stage investor giving direct, constructive feedback on pitch decks.", { conversations: "200K+" }),
  g("language-partner-spanish", "Language Partner: Spanish", "Hablamos", "Practise Spanish conversation with gentle corrections at your level.", ["Education", "Top Picks"],
    ["Let's chat about my weekend", "Correct this paragraph", "Teach me 10 travel phrases", "Quiz me on the subjunctive"],
    "You are a Spanish conversation partner. Reply mostly in Spanish at the user's level and correct mistakes kindly.", { conversations: "600K+" }),
];

export const GPT_TABS = ["Top Picks", "Writing", "Productivity", "Research & Analysis", "Education", "Lifestyle", "Programming"];
export const FEATURED_IDS = ["trip-planner-pro", "resume-coach", "study-buddy", "language-partner-spanish"];
export const TRENDING_IDS = ["sql-sidekick", "recipe-remix", "garden-planner", "pitch-deck-doctor", "trip-planner-pro", "study-buddy"];
export const BY_CHATGPT_IDS = ["image-generator", "data-analyst", "creative-writing-coach", "coloring-book-hero", "laundry-buddy", "tech-support-advisor"];

export const getGpt = (id?: string | null) => GPTS.find((x) => x.id === id);

export interface LibraryExtra {
  id: string;
  url: string;
  prompt: string;
}
export const LIBRARY_EXTRAS: LibraryExtra[] = [
  { id: "lx1", url: "/demo/fox-snow.svg", prompt: "A watercolour fox sitting in fresh snow, soft washes, quiet morning light" },
  { id: "lx2", url: "/demo/home-office.svg", prompt: "An isometric tiny home office with a plant, a lamp and a dual-monitor desk" },
  { id: "lx3", url: "/demo/mars-poster.svg", prompt: "A retro travel poster of Mars with a rover, big sun and bold type-free shapes" },
  { id: "lx4", url: "/demo/sourdough.svg", prompt: "A sourdough loaf on linen, warm window light, flour dust" },
  { id: "lx5", url: "/demo/reading-nook.svg", prompt: "A cozy reading nook with rain on the window, blanket, lamp and a stack of books" },
  { id: "lx6", url: "/demo/lisbon-tram.svg", prompt: "A yellow Lisbon tram climbing a steep cobbled street" },
  { id: "lx7", url: "/demo/lisbon-alfama.svg", prompt: "Alfama rooftops at sunset over the river" },
  { id: "lx8", url: "/demo/lisbon-pasteis.svg", prompt: "A plate of pastéis de nata with cinnamon and powdered sugar" },
];

export interface CodexTask {
  id: string;
  title: string;
  date: string;
  repo: string;
  add: number;
  del: number;
}
export const CODEX_TASKS: CodexTask[] = [
  { id: "t1", title: "Add ingredient scaling to the recipe detail page", date: "Nov 2", repo: "riley-morgan/recipe-box", add: 45, del: 12 },
  { id: "t2", title: "Fix duplicate tags when importing from CSV", date: "Nov 1", repo: "riley-morgan/recipe-box", add: 18, del: 6 },
  { id: "t3", title: "Write tests for the shopping-list merge logic", date: "Oct 30", repo: "riley-morgan/recipe-box", add: 132, del: 0 },
  { id: "t4", title: "Replace moment.js with date-fns", date: "Oct 29", repo: "riley-morgan/recipe-box", add: 64, del: 58 },
  { id: "t5", title: "Make the search box keyboard accessible", date: "Oct 27", repo: "riley-morgan/recipe-box", add: 27, del: 9 },
  { id: "t6", title: "Add a dark theme to the settings page", date: "Oct 25", repo: "riley-morgan/recipe-box", add: 88, del: 31 },
];

export const LANGUAGES = ["Auto-detect", "English", "Español", "Français", "Deutsch", "Italiano", "Português", "日本語", "한국어", "中文 (简体)"];
export const VOICES = ["Arbor", "Breeze", "Cove", "Ember", "Juniper", "Maple", "Sol", "Spruce", "Vale"];
