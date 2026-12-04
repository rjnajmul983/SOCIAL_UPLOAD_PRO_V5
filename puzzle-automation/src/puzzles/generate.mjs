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

function hash(s) {
  return crypto.createHash("sha256").update(s).digest("hex").slice(0, 18);
}
function seeded(seedText) {
  let state = parseInt(hash(seedText).slice(0, 8), 16) >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
function shuffled(rng, items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function numericChoices(answer, rng, deltas = [-2, -1, 1, 2]) {
  const set = new Set([Number(answer)]);
  for (const d of shuffled(rng, deltas)) {
    const candidate = Number(answer) + d;
    if (candidate >= 0) set.add(candidate);
    if (set.size === 4) break;
  }
  let offset = 3;
  while (set.size < 4) set.add(Math.max(0, Number(answer) + offset++));
  return shuffled(rng, [...set]).map(String);
}
function letterChoices(answer, rng) {
  const target = answer.charCodeAt(0) - 65;
  const values = new Set([target]);
  for (const delta of shuffled(rng, [-3,-2,-1,1,2,3])) {
    const v = target + delta;
    if (v >= 0 && v < 26) values.add(v);
    if (values.size === 4) break;
  }
  for (let v=0; values.size<4 && v<26; v++) values.add(v);
  return shuffled(rng,[...values]).map(v=>String.fromCharCode(65+v));
}

function makeMath(rng, index) {
  const start = 3 + Math.floor(rng() * 18);
  const step = 2 + Math.floor(rng() * 9);
  const seq = [0,1,2,3].map(n=>start+step*n);
  const answer = start + step*4;
  return {
    category:"Math & Number Puzzles", kind:"number", character:"professor",
    prompt:"What number comes next?", visual:`${seq.join("   •   ")}   •   ?`,
    choices:numericChoices(answer,rng,[-step-2,-2,2,step+2]),
    answer:String(answer),
    explanation:`The sequence increases by ${step} each time. ${seq[3]} + ${step} = ${answer}.`,
    difficulty:"Medium", index
  };
}

const oddOneSets = [
  {items:["🍎","🍌","🥕","🍇"],answer:"🥕",why:"Carrot is a vegetable; the others are fruits."},
  {items:["🐶","🐱","🐰","🚗"],answer:"🚗",why:"The car is not an animal."},
  {items:["⚽","🏀","🎾","🍕"],answer:"🍕",why:"Pizza is food; the others are sports balls."},
  {items:["🚲","🚌","🚗","🍓"],answer:"🍓",why:"The strawberry is not a vehicle."},
  {items:["🌞","🌙","⭐","🥄"],answer:"🥄",why:"The spoon is not a celestial object."},
  {items:["🌹","🌷","🌻","🚁"],answer:"🚁",why:"The helicopter is not a flower."},
  {items:["✈️","🚀","🚢","🐠"],answer:"🐠",why:"The fish is not a mode of transport."},
  {items:["🥁","🎸","🎹","🧁"],answer:"🧁",why:"The cupcake is not a musical instrument."},
  {items:["🧤","🧣","🧦","🍉"],answer:"🍉",why:"Watermelon is food; the others are clothing."},
  {items:["🔨","🪚","🪛","🦋"],answer:"🦋",why:"The butterfly is not a tool."},
  {items:["🐳","🐬","🦈","🦅"],answer:"🦅",why:"The eagle is a bird; the others live in water."},
  {items:["🟦","🟥","🟩","🍋"],answer:"🍋",why:"The lemon is not a geometric colour tile."},
  {items:["🐄","🐑","🐐","🐬"],answer:"🐬",why:"The dolphin is a sea mammal; the others are farm animals."},
  {items:["🍞","🍚","🍝","🧦"],answer:"🧦",why:"The sock is clothing; the others are foods."},
  {items:["🧊","❄️","⛄","🔥"],answer:"🔥",why:"Fire is hot; the others are associated with ice and snow."},
  {items:["🪑","🛏️","🛋️","🚲"],answer:"🚲",why:"The bicycle is not furniture."},
  {items:["🦁","🐯","🐆","🐧"],answer:"🐧",why:"The penguin is not a big cat."},
  {items:["🖊️","✏️","🖍️","🍦"],answer:"🍦",why:"Ice cream is not a writing tool."},
  {items:["🌲","🌳","🌴","🏠"],answer:"🏠",why:"The house is not a type of tree."},
  {items:["🥛","🧀","🧈","🍉"],answer:"🍉",why:"Watermelon is not a dairy product."},
  {items:["🛩️","🚁","🛫","🚂"],answer:"🚂",why:"The train does not fly."}
];
function makeVisual(rng,index) {
  const s=pick(rng,oddOneSets);
  return {
    category:"Visual IQ",kind:"visual",character:"detective",
    prompt:"Which one does NOT belong?",visual:s.items.join("     "),
    choices:shuffled(rng,s.items),answer:s.answer,explanation:s.why,
    difficulty:"Easy",index
  };
}

function makePattern(rng,index) {
  const palettes=[
    ["🔵","🟡","🟢","🔴"],["⭐","🌙","☀️","☁️"],
    ["🔺","🟦","⚪","⬟"],["🐸","🦊","🐼","🐵"],
    ["🍎","🍋","🍇","🍒"],["💎","🔶","🔷","🟣"]
  ];
  const pool=pick(rng,palettes);
  const style=Math.floor(rng()*3);
  let sequence,answer;
  if(style===0){
    sequence=[pool[0],pool[1],pool[0],pool[1],pool[0]];
    answer=pool[1];
  } else if(style===1){
    sequence=[pool[0],pool[1],pool[2],pool[0],pool[1]];
    answer=pool[2];
  } else {
    sequence=[pool[0],pool[0],pool[1],pool[0],pool[0],pool[1],pool[0],pool[0]];
    answer=pool[1];
  }
  return {
    category:"Pattern Recognition",kind:"pattern",character:"brainy",
    prompt:style===2?"Complete the repeating group.":"What comes next in this pattern?",
    visual:[...sequence,"?"].join("     "),
    choices:shuffled(rng,pool),answer,
    explanation:style===0?"The first two symbols alternate.":style===1?"The three-symbol sequence repeats.":"The pattern repeats two of the first symbol, then one of the second.",
    difficulty:style===2?"Medium":"Easy",index
  };
}

function makeGrid(rng,index) {
  const symbols=["◆","●","▲","■","★","⬟"];
  const target=pick(rng,symbols);
  const distractor=pick(rng,symbols.filter(x=>x!==target));
  const cells=Array.from({length:16},()=>distractor);
  const targetIndex=Math.floor(rng()*cells.length);
  cells[targetIndex]=target;
  const row=Math.floor(targetIndex/4)+1;
  const col=(targetIndex%4)+1;
  const answer=`Row ${row}, Column ${col}`;
  const distractors=[
    `Row ${((row+1)%4)+1}, Column ${col}`,
    `Row ${row}, Column ${(col%4)+1}`,
    `Row ${((row+2)%4)+1}, Column ${((col+2)%4)+1}`
  ];
  return {
    category:"Hidden Object Challenge",kind:"grid",character:"detective",
    prompt:`Find the only ${target} hidden among the ${distractor} symbols.`,
    visualGrid:cells,choices:shuffled(rng,[answer,...distractors]),
    answer,explanation:`The different symbol ${target} is at ${answer}.`,
    difficulty:"Medium",index
  };
}

const riddles=[
  ["I have keys but no locks, space but no room. What am I?",["A keyboard","A map","A piano box","A door"],"A keyboard","A keyboard has keys and a space bar, but no locks or rooms."],
  ["What gets wetter the more it dries?",["A towel","A sponge","A cloud","A river"],"A towel","A towel absorbs water while drying something else."],
  ["What has a neck but no head?",["A bottle","A shirt","A guitar","A tree"],"A bottle","A bottle has a neck but no head."],
  ["What can travel around the world while staying in one corner?",["A stamp","A clock","A shadow","A coin"],"A stamp","A stamp stays in the corner of an envelope while the envelope travels."],
  ["What has many teeth but cannot bite?",["A comb","A shark","A zipper","A saw"],"A comb","A comb has teeth used to arrange hair."],
  ["Which month has 28 days?",["February only","All 12 months","June and July","None"],"All 12 months","Every month has at least 28 days."],
  ["Two fathers and two sons catch three fish. Each gets one fish. How?",["There are three people","One fish is shared","One person gets two","There are four people"],"There are three people","They are a grandfather, his son, and his grandson."],
  ["What has one eye but cannot see?",["A needle","A camera","A storm","A potato"],"A needle","A needle has an eye for thread."],
  ["What goes up but never comes down?",["Your age","A balloon","A rocket","Smoke"],"Your age","Your age increases as time passes."],
  ["What has hands but cannot clap?",["A clock","A statue","A robot","A glove"],"A clock","A clock has hour and minute hands."],
  ["What has cities but no houses, forests but no trees, and water but no fish?",["A map","A book","A globe","A painting"],"A map","A map represents these places and features."],
  ["What can you break without touching it?",["A promise","A glass","A plate","A pencil"],"A promise","A promise can be broken by not keeping it."],
  ["What has a face and two hands but no arms or legs?",["A clock","A doll","A mountain","A shoe"],"A clock","A clock has a face and hands."],
  ["What has words but never speaks?",["A book","A parrot","A radio","A singer"],"A book","A book contains words but does not speak."],
  ["What has a ring but no finger?",["A telephone","A hand","A bell","A bracelet"],"A telephone","A telephone rings but has no finger."],
  ["What has a head and a tail but no body?",["A coin","A snake","A kite","A fish"],"A coin","A coin has heads and tails."],
  ["What can fill a room but takes up no space?",["Light","A chair","A table","A box"],"Light","Light fills a room without occupying physical space."],
  ["What belongs to you but other people use it more?",["Your name","Your shoes","Your bag","Your phone"],"Your name","Other people say your name more often than you do."],
  ["What has branches but no fruit, trunk or leaves?",["A bank","A tree","A river","A road"],"A bank","A bank can have branches."],
  ["What runs but never walks?",["A river","A person","A dog","A child"],"A river","A river runs but does not walk."]
];
function makeRiddle(rng,index) {
  const r=pick(rng,riddles);
  return {
    category:"Tricky Riddles",kind:"riddle",character:"glitch",
    prompt:r[0],choices:shuffled(rng,r[1]),answer:r[2],explanation:r[3],
    difficulty:"Easy",index
  };
}

function makeLogic(rng,index) {
  const multiplier=2+Math.floor(rng()*4);
  const original=4+Math.floor(rng()*15);
  const add=2+Math.floor(rng()*12);
  const result=original*multiplier+add;
  return {
    category:"Logic & Reasoning",kind:"logic",character:"professor",
    prompt:`A number is multiplied by ${multiplier}, then ${add} is added. The result is ${result}. What is the number?`,
    choices:numericChoices(original,rng,[-3,-1,1,3]),answer:String(original),
    explanation:`Subtract ${add} from ${result}, then divide by ${multiplier}.`,
    difficulty:"Medium",index
  };
}

function makeLetters(rng,index) {
  const step=1+Math.floor(rng()*4);
  const start=Math.floor(rng()*8);
  const vals=[0,1,2,3].map(n=>start+step*n);
  const answerIndex=start+step*4;
  const seq=vals.map(v=>String.fromCharCode(65+v));
  const answer=String.fromCharCode(65+answerIndex);
  return {
    category:"Alphabet IQ",kind:"letters",character:"brainy",
    prompt:"Which letter comes next?",
    visual:[...seq,"?"].join("   •   "),
    choices:letterChoices(answer,rng),answer,
    explanation:`The sequence moves forward ${step} letter${step===1?"":"s"} each time.`,
    difficulty:"Medium",index
  };
}

function makeCount(rng,index) {
  const icons=["🍓","⭐","🔵","🍀","🐟","🔶"];
  const target=pick(rng,icons);
  const distractor=pick(rng,icons.filter(x=>x!==target));
  const count=3+Math.floor(rng()*4);
  const cells=Array.from({length:16},()=>distractor);
  const positions=shuffled(rng,Array.from({length:16},(_,i)=>i)).slice(0,count);
  for(const pos of positions) cells[pos]=target;
  return {
    category:"Visual Counting",kind:"count",character:"detective",
    prompt:`How many ${target} symbols can you count?`,
    visualGrid:cells,choices:numericChoices(count,rng,[-2,-1,1,2]),
    answer:String(count),explanation:`There are ${count} ${target} symbols in the grid.`,
    difficulty:"Easy",index
  };
}

function makeSpatial(rng,index) {
  const arrows=["↑","↗","→","↘","↓","↙","←","↖"];
  const start=Math.floor(rng()*8);
  const step=pick(rng,[1,2,3]);
  const seq=[0,1,2,3,4].map(n=>arrows[(start+n*step)%8]);
  const answer=arrows[(start+5*step)%8];
  const distractors=shuffled(rng,arrows.filter(x=>x!==answer)).slice(0,3);
  return {
    category:"Spatial Reasoning",kind:"spatial",character:"glitch",
    prompt:"Follow the rotation. Which arrow comes next?",
    visual:[...seq,"?"].join("     "),
    choices:shuffled(rng,[answer,...distractors]),answer,
    explanation:`The arrow rotates ${step===1?"45":step===2?"90":"135"} degrees clockwise each step.`,
    difficulty:"Medium",index
  };
}

const analogies=[
  ["Bird : Nest :: Bee : ?",["Hive","Web","Cave","Pond"],"Hive","A bee lives in a hive, as a bird may live in a nest."],
  ["Puppy : Dog :: Kitten : ?",["Cat","Cow","Horse","Goat"],"Cat","A kitten is a young cat, as a puppy is a young dog."],
  ["Hand : Glove :: Foot : ?",["Sock","Hat","Shirt","Belt"],"Sock","A glove covers a hand; a sock covers a foot."],
  ["Book : Read :: Music : ?",["Listen","Paint","Build","Smell"],"Listen","You read a book and listen to music."],
  ["Doctor : Hospital :: Teacher : ?",["School","Airport","Factory","Farm"],"School","A teacher commonly works at a school."],
  ["Day : Sun :: Night : ?",["Moon","Cloud","Rain","Wind"],"Moon","The sun is associated with day and the moon with night."],
  ["Painter : Brush :: Writer : ?",["Pen","Hammer","Spoon","Ruler"],"Pen","A painter uses a brush; a writer uses a pen."],
  ["Fish : Water :: Bird : ?",["Air","Soil","Sand","Ice"],"Air","Fish move through water; birds move through air."],
  ["Thermometer : Temperature :: Clock : ?",["Time","Speed","Weight","Distance"],"Time","A thermometer measures temperature; a clock measures time."],
  ["Key : Lock :: Password : ?",["Account","Window","Bicycle","Bottle"],"Account","A key opens a lock; a password grants access to an account."],
  ["Wheel : Car :: Wing : ?",["Airplane","Boat","Train","Bicycle"],"Airplane","A wheel is a part of a car; a wing is a part of an airplane."],
  ["Chef : Kitchen :: Pilot : ?",["Cockpit","Library","Garden","Studio"],"Cockpit","A chef works in a kitchen; a pilot operates from a cockpit."],
  ["Calf : Cow :: Foal : ?",["Horse","Sheep","Duck","Dog"],"Horse","A foal is a young horse, as a calf is a young cow."],
  ["Honey : Bee :: Silk : ?",["Silkworm","Ant","Spider","Butterfly"],"Silkworm","Bees produce honey; silkworms produce silk."],
  ["Seed : Plant :: Egg : ?",["Chick","Nest","Feather","Shell"],"Chick","A seed can grow into a plant; an egg can hatch into a chick."]
];
function makeWord(rng,index) {
  const a=pick(rng,analogies);
  return {
    category:"Word & Analogy IQ",kind:"word",character:"brainy",
    prompt:a[0],choices:shuffled(rng,a[1]),answer:a[2],explanation:a[3],
    difficulty:"Medium",index
  };
}

const makers=[makeMath,makeVisual,makePattern,makeGrid,makeRiddle,makeLogic,makeLetters,makeCount,makeSpatial,makeWord];
const candidates=[];
for(let i=0;i<16;i++){
  for(let j=0;j<makers.length;j++){
    const rng=seeded(`${date}|${i}|${j}|puzzle-kit-v02`);
    const p=makers[j](rng,i);
    const canonical=`${p.category}|${p.prompt}|${p.visual||""}|${(p.visualGrid||[]).join("")}|${p.answer}`;
    p.fingerprint=hash(canonical.toLowerCase());
    p.id=`puz-${p.fingerprint}`;
    candidates.push(p);
  }
}
const rng=seeded(`${date}|daily-selection-v02`);
const shuffledCandidates=shuffled(rng,candidates);
let selected=[];
const apiBase=(process.env.CF_API_BASE||"").replace(/\/+$/,"");
const apiKey=process.env.CF_AUTOMATION_KEY||"";
if(apiBase&&apiKey){
  const response=await fetch(`${apiBase}/v1/puzzles/reserve`,{
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":`Bearer ${apiKey}`},
    body:JSON.stringify({runDate:date,reservationVersion:"puzzle-kit-v02",count:4,candidates:shuffledCandidates})
  });
  if(!response.ok) throw new Error(`Cloudflare puzzle reservation failed: ${response.status} ${await response.text()}`);
  const data=await response.json();
  selected=data.episodes;
}else{
  const used=new Set();
  const usedFingerprints=new Set();
  for(const p of shuffledCandidates){
    if(used.has(p.category)||usedFingerprints.has(p.fingerprint)) continue;
    selected.push(p);
    used.add(p.category);
    usedFingerprints.add(p.fingerprint);
    if(selected.length===4) break;
  }
}
if(selected.length!==4) throw new Error(`Expected 4 episodes; got ${selected.length}`);

const slots=["10:00","13:00","17:00","21:00"];
const visualThemes=["neon-lab","space","jungle","mystery"];
const themeOffset=parseInt(hash(`${date}|visual-theme`).slice(0,4),16)%visualThemes.length;
const hooks={
  number:"spot the number pattern!",
  visual:"find the odd one out!",
  pattern:"crack the repeating pattern!",
  grid:"find the hidden symbol!",
  riddle:"solve this tricky riddle!",
  logic:"think through the clues!",
  letters:"follow the alphabet clue!",
  count:"count the hidden symbols!",
  spatial:"follow the rotating arrows!",
  word:"solve the word connection!"
};
const archetypes={
  professor:"THE NUMBER WIZARD",
  brainy:"THE BRAIN BOOSTER",
  detective:"THE CLUE DETECTIVE",
  glitch:"THE LOGIC ROBOT"
};
const hashtagByKind={
  number:["#NumberPuzzle","#MathChallenge"],
  visual:["#VisualIQ","#OddOneOut"],
  pattern:["#PatternPuzzle","#PatternRecognition"],
  grid:["#HiddenObject","#VisualChallenge"],
  riddle:["#TrickyRiddle","#RiddleTime"],
  logic:["#LogicPuzzle","#ThinkFast"],
  letters:["#AlphabetPuzzle","#LetterIQ"],
  count:["#CountingChallenge","#VisualIQ"],
  spatial:["#SpatialReasoning","#BrainTraining"],
  word:["#WordPuzzle","#AnalogyChallenge"]
};
const episodes=selected.map((p,i)=>{
  const id=`${date.replaceAll("-","")}-ep${String(i+1).padStart(2,"0")}`;
  const theme=visualThemes[(i+themeOffset)%visualThemes.length];
  const title=`Can You Solve This ${p.category} Challenge in 5 Seconds? #Shorts`;
  const hashtags=["#BrainTeaser","#IQChallenge","#Puzzle","#BrainGames",...(hashtagByKind[p.kind]||[]),"#Shorts"];
  const description=`A fresh ${p.difficulty.toLowerCase()} ${p.category.toLowerCase()} challenge! You have five seconds to think. No spoilers — comment your choice (A, B, C or D) and challenge a friend.\n\n${hashtags.join(" ")}`;
  return {
    ...p,puzzleId:p.id,id,runDate:date,sequence:i+1,
    theme,showStyle:"cinematic-cartoon",camera:"locked-vertical",
    characterArchetype:archetypes[p.character]||"BRAIN ARENA HOST",
    challengeHook:hooks[p.kind]||"solve the challenge!",
    commentPrompt:"Choose A, B, C or D and comment below!",
    audiencePrompt:"Which option did you choose? Tell us below!",
    publishTime:slots[i],title,description,
    tags:["brain teaser","IQ challenge","puzzle","brain games",p.category.toLowerCase(),"five second challenge"],
    hashtags
  };
});
fs.mkdirSync(path.dirname(outFile),{recursive:true});
fs.writeFileSync(outFile,JSON.stringify({runDate:date,timezone,episodes},null,2));
console.log(`Generated ${episodes.length} unique episodes from a 160-puzzle candidate pool for ${date} (${timezone}).`);
