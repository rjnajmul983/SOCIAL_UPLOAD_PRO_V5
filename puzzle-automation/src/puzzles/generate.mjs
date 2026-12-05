import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const outFile = arg("--out", "output/episodes.json");
const timezone = process.env.TIMEZONE || "Asia/Dhaka";
const date = process.env.PUZZLE_DATE || new Intl.DateTimeFormat("en-CA", {
  timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
}).format(new Date());

const bnDigits = value => String(value).replace(/[0-9]/g, digit => "০১২৩৪৫৬৭৮৯"[Number(digit)]);
function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 24);
}
function seeded(seedText) {
  let state = parseInt(hash(seedText).slice(0, 8), 16) >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function pick(rng, items) { return items[Math.floor(rng() * items.length)]; }
function shuffled(rng, items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function numericChoices(answer, rng, deltas = [-2, -1, 1, 2]) {
  const target = Number(answer);
  const values = new Set([target]);
  for (const delta of shuffled(rng, deltas)) {
    const candidate = target + delta;
    if (candidate >= 0) values.add(candidate);
    if (values.size === 4) break;
  }
  for (let offset = 3; values.size < 4; offset++) values.add(Math.max(0, target + offset));
  return shuffled(rng, [...values]).map(bnDigits);
}

function makeNumber(rng, index) {
  const start = 2 + Math.floor(rng() * 15);
  const step = 2 + Math.floor(rng() * 8);
  const sequence = [0, 1, 2, 3].map(n => start + step * n);
  const answer = start + step * 4;
  return {
    category: "সংখ্যার ধারা", kind: "number",
    prompt: "ধারাটির পরের সংখ্যাটি কত?",
    visual: [...sequence.map(bnDigits), "?"].join("   •   "),
    choices: numericChoices(answer, rng, [-step - 2, -2, 2, step + 2]),
    answer: bnDigits(answer),
    explanation: `প্রতিবার ${bnDigits(step)} করে বাড়ছে। তাই ${bnDigits(sequence[3])} + ${bnDigits(step)} = ${bnDigits(answer)}।`,
    difficulty: "মাঝারি", index
  };
}

const oddOneSets = [
  { items: ["🍎", "🍌", "🥕", "🍇"], answer: "🥕", why: "গাজর একটি সবজি; বাকি তিনটি ফল।" },
  { items: ["🐶", "🐱", "🐰", "🚗"], answer: "🚗", why: "গাড়ি প্রাণী নয়; বাকি তিনটি প্রাণী।" },
  { items: ["⚽", "🏀", "🎾", "🍕"], answer: "🍕", why: "পিজা খাবার; বাকি তিনটি খেলার বল।" },
  { items: ["🚲", "🚌", "🚗", "🍓"], answer: "🍓", why: "স্ট্রবেরি যানবাহন নয়; বাকি তিনটি যানবাহন।" },
  { items: ["🌞", "🌙", "⭐", "🥄"], answer: "🥄", why: "চামচ মহাকাশের বস্তু নয়; বাকি তিনটি আকাশের বস্তু।" },
  { items: ["🌹", "🌷", "🌻", "🚁"], answer: "🚁", why: "হেলিকপ্টার ফুল নয়; বাকি তিনটি ফুল।" },
  { items: ["✈️", "🚀", "🚢", "🐠"], answer: "🐠", why: "মাছ কোনো পরিবহনযান নয়; বাকি তিনটি যান।" },
  { items: ["🥁", "🎸", "🎹", "🧁"], answer: "🧁", why: "কাপকেক বাদ্যযন্ত্র নয়; বাকি তিনটি বাদ্যযন্ত্র।" },
  { items: ["🧤", "🧣", "🧦", "🍉"], answer: "🍉", why: "তরমুজ খাবার; বাকি তিনটি পরিধেয় জিনিস।" },
  { items: ["🔨", "🪚", "🪛", "🦋"], answer: "🦋", why: "প্রজাপতি যন্ত্রপাতি নয়; বাকি তিনটি কাজের সরঞ্জাম।" },
  { items: ["🐳", "🐬", "🦈", "🦅"], answer: "🦅", why: "ঈগল পাখি; বাকি তিনটি জলজ প্রাণী।" },
  { items: ["🪑", "🛏️", "🛋️", "🚲"], answer: "🚲", why: "সাইকেল আসবাব নয়; বাকি তিনটি আসবাব।" },
  { items: ["🦁", "🐯", "🐆", "🐧"], answer: "🐧", why: "পেঙ্গুইন বড় বিড়ালজাতীয় প্রাণী নয়; বাকি তিনটি বড় বিড়াল।" },
  { items: ["🖊️", "✏️", "🖍️", "🍦"], answer: "🍦", why: "আইসক্রিম লেখার সরঞ্জাম নয়; বাকি তিনটি লেখার সরঞ্জাম।" },
  { items: ["🌲", "🌳", "🌴", "🏠"], answer: "🏠", why: "বাড়ি গাছ নয়; বাকি তিনটি গাছ।" },
  { items: ["🥛", "🧀", "🧈", "🍉"], answer: "🍉", why: "তরমুজ দুগ্ধজাত খাবার নয়; বাকি তিনটি দুগ্ধজাত খাবার।" }
];
function makeVisual(rng, index) {
  const set = pick(rng, oddOneSets);
  return {
    category: "ভিন্নটি খুঁজুন", kind: "visual",
    prompt: "কোনটি বাকি তিনটির থেকে আলাদা?",
    visual: set.items.join("     "),
    choices: shuffled(rng, set.items), answer: set.answer,
    explanation: set.why, difficulty: "সহজ", index
  };
}

function makePattern(rng, index) {
  const palettes = [
    ["🔵", "🟡", "🟢", "🔴"], ["⭐", "🌙", "☀️", "☁️"],
    ["🔺", "🟦", "⚪", "⬟"], ["🐸", "🦊", "🐼", "🐵"],
    ["🍎", "🍋", "🍇", "🍒"], ["💎", "🔶", "🔷", "🟣"]
  ];
  const pool = pick(rng, palettes);
  const style = Math.floor(rng() * 3);
  let sequence, answer, explanation;
  if (style === 0) {
    sequence = [pool[0], pool[1], pool[0], pool[1], pool[0]];
    answer = pool[1]; explanation = "প্রথম ও দ্বিতীয় চিহ্নটি পালা করে এসেছে; তাই পরেরটি দ্বিতীয় চিহ্ন।";
  } else if (style === 1) {
    sequence = [pool[0], pool[1], pool[2], pool[0], pool[1]];
    answer = pool[2]; explanation = "তিনটি চিহ্নের একটি দল বারবার পুনরাবৃত্তি হচ্ছে।";
  } else {
    sequence = [pool[0], pool[0], pool[1], pool[0], pool[0], pool[1], pool[0], pool[0]];
    answer = pool[1]; explanation = "দুটি প্রথম চিহ্নের পর একটি দ্বিতীয় চিহ্ন আসছে।";
  }
  return {
    category: "চিহ্নের ধারা", kind: "pattern",
    prompt: "ধারাটির পরের চিহ্ন কোনটি?",
    visual: [...sequence, "?"].join("     "),
    choices: shuffled(rng, pool), answer, explanation,
    difficulty: style === 2 ? "মাঝারি" : "সহজ", index
  };
}

function makeGrid(rng, index) {
  const symbols = ["◆", "●", "▲", "■", "★", "⬟"];
  const target = pick(rng, symbols);
  const distractor = pick(rng, symbols.filter(symbol => symbol !== target));
  const cells = Array.from({ length: 16 }, () => distractor);
  const targetIndex = Math.floor(rng() * cells.length);
  cells[targetIndex] = target;
  const row = Math.floor(targetIndex / 4) + 1;
  const column = targetIndex % 4 + 1;
  const answer = `${bnDigits(row)} নম্বর সারি, ${bnDigits(column)} নম্বর ঘর`;
  const alternatives = [
    `${bnDigits(row === 4 ? 1 : row + 1)} নম্বর সারি, ${bnDigits(column)} নম্বর ঘর`,
    `${bnDigits(row)} নম্বর সারি, ${bnDigits(column === 4 ? 1 : column + 1)} নম্বর ঘর`,
    `${bnDigits(row === 1 ? 4 : row - 1)} নম্বর সারি, ${bnDigits(column === 1 ? 4 : column - 1)} নম্বর ঘর`
  ];
  return {
    category: "গোপন চিহ্ন খুঁজুন", kind: "grid",
    prompt: `একই চিহ্নের ভিড়ে একটিমাত্র ${target} খুঁজে বের করুন।`,
    visualGrid: cells, choices: shuffled(rng, [answer, ...alternatives]), answer,
    explanation: `আলাদা ${target} চিহ্নটি ${answer}-এ রয়েছে।`,
    difficulty: "মাঝারি", index
  };
}

const riddles = [
  ["যত বেশি শুকায়, তত বেশি ভিজে—এটি কী?", ["তোয়ালে", "স্পঞ্জ", "মেঘ", "নদী"], "তোয়ালে", "তোয়ালে অন্য কিছু শুকাতে গিয়ে নিজে পানি শোষণ করে ভিজে যায়।"],
  ["আমার চাবি আছে, কিন্তু তালা খুলি না; স্পেস আছে, কিন্তু ঘর নেই। আমি কী?", ["কীবোর্ড", "মানচিত্র", "দরজা", "ঘড়ি"], "কীবোর্ড", "কীবোর্ডে অক্ষরের কী ও স্পেসবার আছে, কিন্তু তালা বা ঘর নেই।"],
  ["মাথা নেই, তবু গলা আছে—আমি কী?", ["বোতল", "জামা", "গাছ", "জুতা"], "বোতল", "বোতলের সরু অংশকে গলা বলা হয়।"],
  ["এক কোণে থেকেও সারা পৃথিবী ঘুরে বেড়ায়—এটি কী?", ["ডাকটিকিট", "ঘড়ি", "ছায়া", "মুদ্রা"], "ডাকটিকিট", "খামের কোণে থাকা ডাকটিকিট খামের সঙ্গে পৃথিবী ঘুরে বেড়ায়।"],
  ["দাঁত আছে, কিন্তু কামড়াতে পারে না—এটি কী?", ["চিরুনি", "হাঙর", "জিপার", "করাত"], "চিরুনি", "চিরুনির দাঁত চুল আঁচড়ানোর কাজে লাগে।"],
  ["কোন মাসে ২৮ দিন থাকে?", ["শুধু ফেব্রুয়ারি", "সব ১২ মাসে", "শুধু জুনে", "কোনো মাসে নয়"], "সব ১২ মাসে", "প্রতিটি মাসেই অন্তত ২৮ দিন থাকে।"],
  ["দুই বাবা ও দুই ছেলে তিনটি মাছ ধরল। প্রত্যেকে একটি করে পেল। কীভাবে?", ["তিনজন মানুষ ছিল", "একটি মাছ ভাগ করেছে", "একজন দুটি পেয়েছে", "চারজন মানুষ ছিল"], "তিনজন মানুষ ছিল", "তারা হলেন দাদা, তাঁর ছেলে এবং নাতি—মোট তিনজন।"],
  ["একটি চোখ আছে, কিন্তু দেখতে পায় না—এটি কী?", ["সুঁই", "ক্যামেরা", "ঝড়", "আলু"], "সুঁই", "সুঁইয়ের ছিদ্রকে চোখ বলা হয়, যেখানে সুতা পরানো হয়।"],
  ["যা সবসময় বাড়ে, কখনো কমে না—সেটি কী?", ["বয়স", "বেলুন", "ধোঁয়া", "ছায়া"], "বয়স", "সময় যাওয়ার সঙ্গে মানুষের বয়স বাড়ে।"],
  ["হাত আছে, কিন্তু তালি দিতে পারে না—এটি কী?", ["ঘড়ি", "মানুষ", "রোবট", "দস্তানা"], "ঘড়ি", "ঘড়ির কাঁটাকে অনেক সময় হাত বলা হয়।"],
  ["শহর আছে, নদী আছে, কিন্তু বাড়ি বা পানি নেই—এটি কী?", ["মানচিত্র", "বই", "আয়না", "ছবি"], "মানচিত্র", "মানচিত্রে জায়গার চিহ্ন থাকে, বাস্তব বাড়ি বা পানি থাকে না।"],
  ["না ছুঁয়েও কী ভাঙা যায়?", ["প্রতিশ্রুতি", "কাঁচ", "প্লেট", "পেন্সিল"], "প্রতিশ্রুতি", "কথা না রাখলে প্রতিশ্রুতি ভঙ্গ হয়; ছোঁয়ার প্রয়োজন নেই।"],
  ["তোমার জিনিস, কিন্তু অন্যরা তোমার চেয়ে বেশি ব্যবহার করে—সেটি কী?", ["তোমার নাম", "তোমার জুতা", "তোমার ব্যাগ", "তোমার ফোন"], "তোমার নাম", "অন্যরা তোমাকে ডাকতে তোমার নাম বেশি উচ্চারণ করে।"],
  ["শাখা আছে, কিন্তু পাতা বা ফল নেই—এমন প্রতিষ্ঠান কোনটি?", ["ব্যাংক", "গাছ", "নদী", "রাস্তা"], "ব্যাংক", "ব্যাংকের একাধিক শাখা থাকতে পারে।"],
  ["কোনটি দৌড়ায়, কিন্তু হাঁটে না?", ["নদী", "মানুষ", "কুকুর", "শিশু"], "নদী", "নদী প্রবাহিত হয়, কিন্তু মানুষের মতো হাঁটে না।"]
];
function makeRiddle(rng, index) {
  const item = pick(rng, riddles);
  return {
    category: "বাংলা ধাঁধা", kind: "riddle", prompt: item[0],
    choices: shuffled(rng, item[1]), answer: item[2], explanation: item[3],
    difficulty: "সহজ", index
  };
}

function makeLogic(rng, index) {
  const multiplier = 2 + Math.floor(rng() * 4);
  const original = 4 + Math.floor(rng() * 15);
  const add = 2 + Math.floor(rng() * 12);
  const result = original * multiplier + add;
  return {
    category: "যুক্তির অঙ্ক", kind: "logic",
    prompt: `একটি সংখ্যাকে ${bnDigits(multiplier)} দিয়ে গুণ করে ${bnDigits(add)} যোগ করলে ফল হয় ${bnDigits(result)}। সংখ্যাটি কত?`,
    choices: numericChoices(original, rng, [-3, -1, 1, 3]), answer: bnDigits(original),
    explanation: `প্রথমে ${bnDigits(result)} থেকে ${bnDigits(add)} বিয়োগ করলে ${bnDigits(result - add)} পাওয়া যায়। এরপর ${bnDigits(multiplier)} দিয়ে ভাগ করলে উত্তর ${bnDigits(original)}।`,
    difficulty: "মাঝারি", index
  };
}

const bengaliLetters = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ", "ঝ", "ঞ", "ট", "ঠ", "ড", "ঢ", "ণ", "ত", "থ", "দ", "ধ", "ন", "প", "ফ", "ব", "ভ", "ম", "য", "র", "ল", "শ", "ষ", "স", "হ"];
function makeLetters(rng, index) {
  const step = 1 + Math.floor(rng() * 3);
  const start = Math.floor(rng() * (bengaliLetters.length - step * 4));
  const sequence = [0, 1, 2, 3].map(n => bengaliLetters[start + n * step]);
  const answerIndex = start + step * 4;
  const answer = bengaliLetters[answerIndex];
  const distractorIndices = shuffled(rng, bengaliLetters.map((_, i) => i).filter(i => i !== answerIndex)).slice(0, 3);
  return {
    category: "বাংলা বর্ণধারা", kind: "letters",
    prompt: "বাংলা বর্ণধারার পরের বর্ণ কোনটি?",
    visual: [...sequence, "?"].join("   •   "),
    choices: shuffled(rng, [answer, ...distractorIndices.map(i => bengaliLetters[i])]), answer,
    explanation: `প্রতিবার ${bnDigits(step)} ধাপ এগিয়ে বর্ণ নেওয়া হয়েছে। তাই পরের বর্ণ ${answer}।`,
    difficulty: "মাঝারি", index
  };
}

function makeCount(rng, index) {
  const icons = ["🍓", "⭐", "🔵", "🍀", "🐟", "🔶"];
  const target = pick(rng, icons);
  const distractor = pick(rng, icons.filter(icon => icon !== target));
  const count = 3 + Math.floor(rng() * 6);
  const cells = Array.from({ length: 16 }, () => distractor);
  for (const position of shuffled(rng, Array.from({ length: 16 }, (_, i) => i)).slice(0, count)) cells[position] = target;
  return {
    category: "চিহ্ন গুনে বলুন", kind: "count",
    prompt: `ছকে মোট কয়টি ${target} চিহ্ন আছে?`,
    visualGrid: cells, choices: numericChoices(count, rng), answer: bnDigits(count),
    explanation: `ছকে মোট ${bnDigits(count)}টি ${target} চিহ্ন রয়েছে।`,
    difficulty: "সহজ", index
  };
}

function makeSpatial(rng, index) {
  const arrows = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
  const start = Math.floor(rng() * arrows.length);
  const step = pick(rng, [1, 2, 3]);
  const sequence = [0, 1, 2, 3, 4].map(n => arrows[(start + n * step) % 8]);
  const answer = arrows[(start + 5 * step) % 8];
  const alternatives = shuffled(rng, arrows.filter(arrow => arrow !== answer)).slice(0, 3);
  return {
    category: "দিক নির্ণয়", kind: "spatial",
    prompt: "তীরের ঘূর্ণনের নিয়ম বুঝে পরের তীরটি বেছে নিন।",
    visual: [...sequence, "?"].join("     "),
    choices: shuffled(rng, [answer, ...alternatives]), answer,
    explanation: `প্রতিবার ${bnDigits(step * 45)} ডিগ্রি করে ঘড়ির কাঁটার দিকে ঘুরছে।`,
    difficulty: "মাঝারি", index
  };
}

const analogies = [
  ["পাখি : বাসা :: মৌমাছি : ?", ["মৌচাক", "জাল", "গুহা", "পুকুর"], "মৌচাক", "পাখি বাসায় থাকে; মৌমাছি মৌচাকে থাকে।"],
  ["হাত : দস্তানা :: পা : ?", ["মোজা", "টুপি", "শার্ট", "বেল্ট"], "মোজা", "দস্তানা হাতে পরা হয়; মোজা পায়ে পরা হয়।"],
  ["বই : পড়া :: গান : ?", ["শোনা", "আঁকা", "তৈরি", "গন্ধ নেওয়া"], "শোনা", "বই পড়া হয়, আর গান শোনা হয়।"],
  ["ডাক্তার : হাসপাতাল :: শিক্ষক : ?", ["বিদ্যালয়", "বিমানবন্দর", "কারখানা", "খামার"], "বিদ্যালয়", "ডাক্তার হাসপাতালে কাজ করেন; শিক্ষক বিদ্যালয়ে পড়ান।"],
  ["দিন : সূর্য :: রাত : ?", ["চাঁদ", "মেঘ", "বৃষ্টি", "বাতাস"], "চাঁদ", "দিনের সঙ্গে সূর্য এবং রাতের সঙ্গে চাঁদের সম্পর্ক।"],
  ["চিত্রকর : তুলি :: লেখক : ?", ["কলম", "হাতুড়ি", "চামচ", "স্কেল"], "কলম", "চিত্রকর তুলি ব্যবহার করেন; লেখক কলম ব্যবহার করেন।"],
  ["মাছ : পানি :: পাখি : ?", ["আকাশ", "মাটি", "বালি", "বরফ"], "আকাশ", "মাছ পানিতে চলে; পাখি আকাশে ওড়ে।"],
  ["থার্মোমিটার : তাপমাত্রা :: ঘড়ি : ?", ["সময়", "গতি", "ওজন", "দূরত্ব"], "সময়", "থার্মোমিটার তাপমাত্রা মাপে; ঘড়ি সময় দেখায়।"],
  ["চাবি : তালা :: পাসওয়ার্ড : ?", ["অ্যাকাউন্ট", "জানালা", "সাইকেল", "বোতল"], "অ্যাকাউন্ট", "চাবি তালা খোলে; পাসওয়ার্ড অ্যাকাউন্টে প্রবেশ করতে সাহায্য করে।"],
  ["চাকা : গাড়ি :: ডানা : ?", ["বিমান", "নৌকা", "ট্রেন", "সাইকেল"], "বিমান", "চাকা গাড়ির অংশ; ডানা বিমানের অংশ।"],
  ["মৌমাছি : মধু :: রেশমকীট : ?", ["রেশম", "দুধ", "মোম", "তুলা"], "রেশম", "মৌমাছি মধু তৈরি করে; রেশমকীট রেশম উৎপাদন করে।"],
  ["বীজ : গাছ :: ডিম : ?", ["ছানা", "বাসা", "পালক", "খোলস"], "ছানা", "বীজ থেকে গাছ জন্মায়; ডিম থেকে ছানা বের হয়।"]
];
function makeWord(rng, index) {
  const item = pick(rng, analogies);
  return {
    category: "শব্দের সম্পর্ক", kind: "word", prompt: item[0],
    choices: shuffled(rng, item[1]), answer: item[2], explanation: item[3],
    difficulty: "মাঝারি", index
  };
}

const makers = [makeNumber, makeVisual, makePattern, makeGrid, makeRiddle, makeLogic, makeLetters, makeCount, makeSpatial, makeWord];
const candidates = [];
for (let variant = 0; variant < 16; variant++) {
  for (let kindIndex = 0; kindIndex < makers.length; kindIndex++) {
    const rng = seeded(`${date}|${variant}|${kindIndex}|bangla-iq-v1`);
    const puzzle = makers[kindIndex](rng, variant);
    const canonical = JSON.stringify({
      category: puzzle.category,
      prompt: puzzle.prompt,
      visual: puzzle.visual || "",
      visualGrid: puzzle.visualGrid || [],
      choices: [...puzzle.choices].sort(),
      answer: puzzle.answer
    });
    puzzle.fingerprint = hash(canonical);
    puzzle.id = `bn-iq-${puzzle.fingerprint}`;
    candidates.push(puzzle);
  }
}

const rng = seeded(`${date}|daily-bangla-iq-selection-v1`);
const shuffledCandidates = shuffled(rng, candidates);
let selected = [];
const apiBase = (process.env.CF_API_BASE || "").replace(/\/+$/, "");
const apiKey = process.env.CF_AUTOMATION_KEY || "";
if (apiBase && apiKey) {
  const response = await fetch(`${apiBase}/v1/puzzles/reserve`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ runDate: date, reservationVersion: "bangla-iq-v1", count: 4, candidates: shuffledCandidates })
  });
  if (!response.ok) throw new Error(`Cloudflare puzzle reservation failed: ${response.status} ${await response.text()}`);
  selected = (await response.json()).episodes;
} else {
  const categories = new Set();
  const fingerprints = new Set();
  for (const puzzle of shuffledCandidates) {
    if (categories.has(puzzle.category) || fingerprints.has(puzzle.fingerprint)) continue;
    selected.push(puzzle);
    categories.add(puzzle.category);
    fingerprints.add(puzzle.fingerprint);
    if (selected.length === 4) break;
  }
}
if (selected.length !== 4) throw new Error(`Expected 4 unique Bengali IQ episodes; received ${selected.length}.`);

const slots = ["10:00", "13:00", "17:00", "21:00"];
const themes = ["aurora", "midnight", "royal", "sunrise"];
const themeOffset = parseInt(hash(`${date}|bangla-theme`).slice(0, 4), 16) % themes.length;
const episodes = selected.map((puzzle, index) => {
  const id = `${date.replaceAll("-", "")}-bn-iq-${String(index + 1).padStart(2, "0")}`;
  const title = `আপনার IQ পরীক্ষা করা হচ্ছে! | ${puzzle.category} #Shorts`;
  const hashtags = ["#বাংলাIQ", "#IQTest", "#BrainChallenge", "#ধাঁধা", "#বাংলাকুইজ", "#Shorts"];
  const description = `একটি মজার বাংলা IQ প্রশ্ন! প্রশ্নটি ভালো করে দেখুন, ১০ সেকেন্ডের মধ্যে উত্তর বেছে নিন। সময় শেষে সঠিক উত্তর ও ব্যাখ্যা দেখুন।\n\nআপনার উত্তর ঠিক হয়েছে কি? কমেন্টে জানান এবং বন্ধুকে চ্যালেঞ্জ দিন।\n\n${hashtags.join(" ")}`;
  return {
    ...puzzle,
    puzzleId: puzzle.id,
    id,
    runDate: date,
    sequence: index + 1,
    theme: themes[(index + themeOffset) % themes.length],
    showStyle: "premium-bangla-quiz",
    camera: "locked-vertical",
    publishTime: slots[index],
    title,
    description,
    tags: ["বাংলা IQ", "বাংলা ধাঁধা", "IQ test", "brain challenge", "বাংলা কুইজ", puzzle.category],
    hashtags
  };
});

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({ runDate: date, timezone, episodes }, null, 2), "utf8");
console.log(`Generated ${episodes.length} unique Bengali IQ quiz videos for ${date} (${timezone}).`);
