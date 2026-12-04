const $ = (id) => document.getElementById(id);

const CHARACTER_META = {
  professor: { name: "Professor Pixel", role: "THE PUZZLE MASTER", color: "#ffc56b" },
  brainy: { name: "Brainy", role: "THE PATTERN PRO", color: "#e69bff" },
  detective: { name: "Detective Dot", role: "THE CLUE FINDER", color: "#73e5d5" },
  glitch: { name: "Glitch Bot", role: "THE LOGIC ROBOT", color: "#8fb5ff" }
};

const THEME_META = {
  "neon-lab": { particles:["✦","＋","●","✧"], className:"neon-lab" },
  "space": { particles:["✦","✧","·","☄"], className:"space" },
  "jungle": { particles:["✿","❋","✦","●"], className:"jungle" },
  "mystery": { particles:["✧","◆","✦","·"], className:"mystery" }
};

const DEFAULT_TIMELINE = {"duration":25,"phases":[{"name":"intro","start":0,"end":2.1,"expression":"excited","gesture":"wave","speech":"Hey, brain champions! Ready?","footer":"WELCOME TO BRAIN ARENA","talking":false},{"name":"think","start":2.1,"end":7,"expression":"thinking","gesture":"think","speech":"Look closely. Find the hidden clue!","footer":"STUDY THE PUZZLE","talking":false},{"name":"wonder","start":7,"end":9,"expression":"confused","gesture":"shrug","speech":"What's your answer?","footer":"MAKE YOUR CHOICE","talking":false},{"name":"countdown","start":9,"end":15,"expression":"surprised","gesture":"point","speech":"Five! Four! Three! Two! One!","footer":"5 SECONDS LEFT","talking":false},{"name":"cta","start":15,"end":20,"expression":"happy","gesture":"cheer","speech":"Time's up! Comment your answer below!","footer":"COMMENT YOUR ANSWER BELOW","talking":false},{"name":"outro","start":20,"end":25,"expression":"excited","gesture":"wave","speech":"Challenge a friend. See you next time!","footer":"CHALLENGE A FRIEND","talking":false}],"voiceLines":[{"start":0.18,"end":1.95,"text":"Hey, brain champions! Ready?","speaker":"character"},{"start":2.25,"end":4.55,"text":"Look closely. Find the hidden clue!","speaker":"character"},{"start":7.12,"end":8.55,"text":"What's your answer?","speaker":"character"},{"start":9.05,"end":9.65,"text":"Five!","speaker":"character"},{"start":10.05,"end":10.65,"text":"Four!","speaker":"character"},{"start":11.05,"end":11.65,"text":"Three!","speaker":"character"},{"start":12.05,"end":12.65,"text":"Two!","speaker":"character"},{"start":13.05,"end":13.65,"text":"One!","speaker":"character"},{"start":15.22,"end":18.85,"text":"Time's up! Comment your answer below!","speaker":"character"},{"start":20.22,"end":23.45,"text":"Challenge a friend. See you next time!","speaker":"character"}],"audioCues":[{"time":0.04,"type":"intro_whoosh"},{"time":0.22,"type":"intro"},{"time":0.75,"type":"popup"},{"time":1.38,"type":"sparkle"},{"time":1.82,"type":"pop"},{"time":2.08,"type":"puzzle_whoosh"},{"time":2.34,"type":"popup"},{"time":2.72,"type":"option_pop"},{"time":2.98,"type":"option_pop"},{"time":3.24,"type":"option_pop"},{"time":3.5,"type":"option_pop"},{"time":4.18,"type":"sparkle"},{"time":5.35,"type":"popup"},{"time":6.45,"type":"pop"},{"time":7.1,"type":"thinking"},{"time":7.75,"type":"popup"},{"time":8.42,"type":"sparkle"},{"time":9.04,"type":"countdown_tick"},{"time":10.04,"type":"countdown_tick"},{"time":11.04,"type":"countdown_tick"},{"time":12.04,"type":"countdown_tick"},{"time":13.04,"type":"countdown_tick"},{"time":14.04,"type":"final_tick"},{"time":15.02,"type":"cta_whoosh"},{"time":15.25,"type":"cta_pop"},{"time":16.15,"type":"sparkle"},{"time":17.3,"type":"popup"},{"time":18.5,"type":"pop"},{"time":20.1,"type":"outro_whoosh"},{"time":20.25,"type":"outro"},{"time":21.25,"type":"popup"},{"time":22.15,"type":"sparkle"},{"time":23.4,"type":"pop"},{"time":24.3,"type":"end_chime"}]};

const REACTION_BY_KIND = {
  number: {think:"thinking", wonder:"thinking", countdown:"surprised"},
  visual: {think:"curious", wonder:"confused", countdown:"surprised"},
  pattern: {think:"thinking", wonder:"curious", countdown:"surprised"},
  grid: {think:"focused", wonder:"curious", countdown:"surprised"},
  riddle: {think:"confused", wonder:"thinking", countdown:"surprised"},
  logic: {think:"thinking", wonder:"confused", countdown:"surprised"},
  letters: {think:"focused", wonder:"curious", countdown:"surprised"},
  count: {think:"curious", wonder:"focused", countdown:"surprised"},
  spatial: {think:"thinking", wonder:"confused", countdown:"surprised"},
  word: {think:"curious", wonder:"thinking", countdown:"surprised"}
};

function seededUnit(seed) {
  let x = 2166136261;
  for (const ch of String(seed || "brain-arena")) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
  return () => {
    x += 0x6D2B79F5;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildParticles(theme, seed) {
  const layer = $("particle-layer");
  layer.innerHTML = "";
  const meta = THEME_META[theme] || THEME_META["neon-lab"];
  const rand = seededUnit(seed);
  for (let i = 0; i < 28; i++) {
    const particle = document.createElement("span");
    particle.className = "particle";
    particle.textContent = meta.particles[Math.floor(rand() * meta.particles.length)];
    particle.style.setProperty("--x", `${Math.round(rand() * 100)}%`);
    particle.style.setProperty("--y", `${Math.round(rand() * 100)}%`);
    particle.style.setProperty("--delay", `${(rand() * -12).toFixed(2)}s`);
    particle.style.setProperty("--duration", `${(7 + rand() * 10).toFixed(2)}s`);
    particle.style.setProperty("--scale", `${(.45 + rand() * 1.1).toFixed(2)}`);
    particle.style.setProperty("--alpha", `${(.18 + rand() * .55).toFixed(2)}`);
    layer.appendChild(particle);
  }
}

function triggerBurst(kind) {
  const burst = $("scene-burst");
  burst.dataset.kind = kind || "cta";
  burst.classList.remove("burst-active");
  void burst.offsetWidth;
  burst.classList.add("burst-active");
}

function expressionFor(kind, phase, fallback) {
  const reaction = REACTION_BY_KIND[kind] || {};
  return reaction[phase] || fallback;
}

function sharedFace({ eyes = "round", mouth = "smile", extra = "" } = {}) {
  return `
    <g class="face-features">
      <g class="brows">
        <path class="brow brow-left" d="M145 178 Q166 164 185 178"/>
        <path class="brow brow-right" d="M235 178 Q254 164 275 178"/>
      </g>
      <g class="eye eye-left">
        <ellipse class="eye-white" cx="166" cy="207" rx="21" ry="27"/>
        <ellipse class="pupil" cx="171" cy="210" rx="10" ry="14"/>
        <circle class="eye-glint" cx="175" cy="202" r="4"/>
        <path class="eyelid" d="M145 205 Q166 177 187 205 L187 180 L145 180Z"/>
      </g>
      <g class="eye eye-right">
        <ellipse class="eye-white" cx="254" cy="207" rx="21" ry="27"/>
        <ellipse class="pupil" cx="259" cy="210" rx="10" ry="14"/>
        <circle class="eye-glint" cx="263" cy="202" r="4"/>
        <path class="eyelid" d="M233 205 Q254 177 275 205 L275 180 L233 180Z"/>
      </g>
      <ellipse class="blush blush-left" cx="128" cy="245" rx="20" ry="11"/>
      <ellipse class="blush blush-right" cx="292" cy="245" rx="20" ry="11"/>
      <path class="mouth mouth-smile" d="M177 255 Q210 286 243 255"/>
      <ellipse class="mouth mouth-open" cx="210" cy="264" rx="18" ry="24"/>
      <path class="mouth mouth-flat" d="M185 265 L235 265"/>
      <path class="mouth mouth-sad" d="M180 275 Q210 247 240 275"/>
      ${extra}
    </g>`;
}

function professorSvg() {
  return `<svg viewBox="0 0 420 500" role="img" aria-label="Professor Pixel, friendly cartoon puzzle host">
    <defs>
      <linearGradient id="prof-coat" x2="0" y2="1"><stop stop-color="#fffdf4"/><stop offset="1" stop-color="#b9d7f3"/></linearGradient>
      <linearGradient id="prof-skin" x2="0" y2="1"><stop stop-color="#ffd9a5"/><stop offset="1" stop-color="#e9a76e"/></linearGradient>
    </defs>
    <ellipse class="character-shadow" cx="210" cy="468" rx="112" ry="18"/>
    <g class="character-body">
      <path class="leg leg-left" d="M166 394 L155 454 Q154 469 178 469 L203 466 L204 405Z"/>
      <path class="leg leg-right" d="M246 394 L256 454 Q257 469 233 469 L208 466 L207 405Z"/>
      <path class="shoe shoe-left" d="M151 450 Q128 453 126 472 Q126 482 190 482 Q204 478 195 462 L177 451Z"/>
      <path class="shoe shoe-right" d="M259 450 Q282 453 284 472 Q284 482 220 482 Q206 478 215 462 L233 451Z"/>
      <path class="coat" d="M119 286 Q210 251 301 286 L326 410 Q210 448 94 410Z"/>
      <path class="coat-panel" d="M178 282 L210 327 L242 282 L228 417 L192 417Z"/>
      <path class="shirt" d="M183 284 L210 322 L237 284 L228 361 L192 361Z"/>
      <path class="bowtie" d="M207 326 L184 311 L181 339 L207 337 L233 339 L230 311Z"/>
      <path class="pocket" d="M119 352 L162 352 L158 389 L119 389Z"/>
      <path class="pocket-line" d="M126 360 L155 360"/>
      <g class="arm arm-left">
        <path class="sleeve" d="M119 294 Q91 303 77 350 L49 379 Q37 394 51 407 Q65 416 78 400 L127 357Z"/>
        <path class="hand" d="M47 375 Q29 373 27 390 Q24 410 47 414 Q65 414 71 397 L61 383Z"/>
        <path class="finger" d="M36 390 L20 380 M41 400 L23 398"/>
      </g>
      <g class="arm arm-right">
        <path class="sleeve" d="M301 294 Q329 303 343 350 L370 379 Q382 394 368 407 Q354 416 341 400 L293 357Z"/>
        <path class="hand" d="M373 375 Q391 373 393 390 Q396 410 373 414 Q355 414 349 397 L359 383Z"/>
      </g>
      <path class="neck" d="M185 257 L185 294 Q210 316 235 294 L235 257Z"/>
      <ellipse class="ear" cx="119" cy="218" rx="18" ry="28"/>
      <ellipse class="ear" cx="301" cy="218" rx="18" ry="28"/>
      <path class="head" d="M121 190 Q118 105 210 93 Q302 105 299 190 L287 256 Q271 293 210 296 Q149 293 133 256Z"/>
      <path class="hair" d="M117 186 Q92 106 164 79 Q211 47 267 78 Q321 105 300 187 Q282 146 253 132 Q219 153 164 132 Q145 150 117 186Z"/>
      <path class="hair-detail" d="M139 126 Q171 82 207 100 M210 96 Q251 83 280 121"/>
      <path class="glasses" d="M136 198 Q166 182 190 198 L190 222 Q164 239 139 221Z M230 198 Q254 182 284 198 L281 221 Q254 239 230 222Z M190 207 L230 207"/>
      ${sharedFace()}
      <path class="collar" d="M177 281 L210 317 L243 281"/>
    </g>
    <g class="prop prop-professor">
      <path d="M302 86 L322 49 L342 86Z" fill="#ffcf68" stroke="#24375c" stroke-width="7"/>
      <circle cx="322" cy="43" r="10" fill="#ff7e83"/>
      <path d="M320 108 Q344 95 358 111" fill="none" stroke="#fff2c6" stroke-width="7" stroke-linecap="round"/>
    </g>
  </svg>`;
}

function brainySvg() {
  return `<svg viewBox="0 0 420 500" role="img" aria-label="Brainy, cheerful pink and purple pattern puzzle mascot">
    <defs><linearGradient id="brainy-body" x2="0" y2="1"><stop stop-color="#f8b5ed"/><stop offset="1" stop-color="#a86bdc"/></linearGradient></defs>
    <ellipse class="character-shadow" cx="210" cy="468" rx="112" ry="18"/>
    <g class="character-body">
      <path class="leg leg-left" d="M160 397 L151 453 Q147 469 178 469 L201 464 L200 405Z"/>
      <path class="leg leg-right" d="M260 397 L269 453 Q273 469 242 469 L219 464 L220 405Z"/>
      <path class="shoe shoe-left" d="M147 452 Q125 458 129 476 Q136 486 191 480 Q202 474 190 459Z"/>
      <path class="shoe shoe-right" d="M273 452 Q295 458 291 476 Q284 486 229 480 Q218 474 230 459Z"/>
      <path class="body-core" d="M104 300 Q210 252 316 300 L301 416 Q210 450 119 416Z"/>
      <path class="hood" d="M112 308 Q93 274 126 263 Q210 229 294 263 Q327 274 308 308 L282 327 Q210 294 138 327Z"/>
      <path class="hood-string" d="M173 320 L169 363 M247 320 L251 363"/>
      <circle class="hood-tip" cx="169" cy="366" r="7"/><circle class="hood-tip" cx="251" cy="366" r="7"/>
      <g class="arm arm-left"><path class="sleeve" d="M111 309 Q77 326 66 373 L54 392 Q45 411 63 418 Q82 420 91 399 L142 354Z"/><path class="hand" d="M48 389 Q27 386 29 407 Q31 426 53 423 Q72 419 71 401Z"/></g>
      <g class="arm arm-right"><path class="sleeve" d="M309 309 Q343 326 354 373 L366 392 Q375 411 357 418 Q338 420 329 399 L278 354Z"/><path class="hand" d="M372 389 Q393 386 391 407 Q389 426 367 423 Q348 419 349 401Z"/></g>
      <path class="neck" d="M183 273 L183 303 Q210 320 237 303 L237 273Z"/>
      <ellipse class="ear" cx="117" cy="224" rx="24" ry="30"/>
      <ellipse class="ear" cx="303" cy="224" rx="24" ry="30"/>
      <path class="head" d="M112 216 Q103 125 157 105 Q175 57 210 91 Q247 53 264 105 Q318 125 308 216 Q300 298 210 304 Q120 298 112 216Z"/>
      <path class="brain-lobe" d="M128 154 Q111 113 153 104 Q159 65 196 92 Q222 65 241 94 Q284 82 291 128 Q318 153 285 177 Q260 194 210 177 Q160 194 135 177Z"/>
      <path class="brain-line" d="M159 117 Q181 128 171 151 M196 96 Q216 116 198 139 M245 101 Q227 125 252 147 M282 133 Q258 141 270 164"/>
      <path class="neck-bib" d="M171 289 Q210 320 249 289"/>
      ${sharedFace()}
      <path class="badge-star" d="M210 373 L220 394 L244 397 L227 413 L231 436 L210 425 L189 436 L193 413 L176 397 L200 394Z"/>
    </g>
    <g class="prop prop-brainy">
      <path d="M160 98 Q142 44 111 53" fill="none" stroke="#513c83" stroke-width="10" stroke-linecap="round"/>
      <circle cx="108" cy="49" r="16" fill="#ffe07b" stroke="#513c83" stroke-width="7"/>
      <path d="M260 98 Q280 41 309 55" fill="none" stroke="#513c83" stroke-width="10" stroke-linecap="round"/>
      <circle cx="312" cy="51" r="16" fill="#75e5d4" stroke="#513c83" stroke-width="7"/>
    </g>
  </svg>`;
}

function detectiveSvg() {
  return `<svg viewBox="0 0 420 500" role="img" aria-label="Detective Dot, clever cartoon clue finder">
    <defs><linearGradient id="dot-coat" x2="0" y2="1"><stop stop-color="#e8bd77"/><stop offset="1" stop-color="#a66d45"/></linearGradient></defs>
    <ellipse class="character-shadow" cx="210" cy="468" rx="112" ry="18"/>
    <g class="character-body">
      <path class="leg leg-left" d="M166 397 L155 453 Q153 469 179 469 L202 465 L202 405Z"/>
      <path class="leg leg-right" d="M245 397 L255 453 Q257 469 231 469 L208 465 L208 405Z"/>
      <path class="shoe shoe-left" d="M151 451 Q127 455 128 475 Q131 485 192 481 Q205 474 192 460Z"/>
      <path class="shoe shoe-right" d="M258 451 Q282 455 281 475 Q278 485 217 481 Q204 474 217 460Z"/>
      <path class="coat" d="M119 286 Q210 253 301 286 L323 414 Q210 445 97 414Z"/>
      <path class="coat-panel" d="M176 285 L210 332 L244 285 L228 414 L192 414Z"/>
      <path class="shirt" d="M183 286 L210 319 L237 286 L229 353 L191 353Z"/>
      <path class="scarf" d="M184 285 L210 321 L236 285 L225 347 L210 362 L195 347Z"/>
      <path class="belt" d="M105 386 Q210 404 315 386 L318 402 Q210 422 102 402Z"/>
      <rect class="belt-buckle" x="196" y="392" width="28" height="24" rx="5"/>
      <g class="arm arm-left"><path class="sleeve" d="M119 299 Q87 313 76 360 L54 386 Q43 403 60 415 Q77 422 89 401 L139 352Z"/><path class="hand" d="M51 380 Q30 378 31 398 Q31 418 54 420 Q72 416 73 398Z"/></g>
      <g class="arm arm-right"><path class="sleeve" d="M301 299 Q333 313 344 360 L366 386 Q377 403 360 415 Q343 422 331 401 L281 352Z"/><path class="hand" d="M369 380 Q390 378 389 398 Q389 418 366 420 Q348 416 347 398Z"/></g>
      <path class="neck" d="M184 259 L184 293 Q210 314 236 293 L236 259Z"/>
      <ellipse class="ear" cx="119" cy="219" rx="18" ry="27"/>
      <ellipse class="ear" cx="301" cy="219" rx="18" ry="27"/>
      <path class="head" d="M121 190 Q117 107 210 96 Q303 107 299 190 L286 255 Q270 291 210 294 Q150 291 134 255Z"/>
      <path class="hair" d="M116 177 Q104 102 172 78 Q246 50 305 118 L301 166 Q250 133 211 140 Q164 133 116 177Z"/>
      <path class="cap" d="M100 142 Q108 77 210 71 Q309 77 320 142 Q210 164 100 142Z"/>
      <path class="cap-brim" d="M87 144 Q210 121 333 144 Q312 169 210 169 Q108 169 87 144Z"/>
      ${sharedFace()}
      <path class="coat-button" d="M210 350 L210 380 M210 393 L210 405"/>
    </g>
    <g class="prop prop-detective">
      <circle class="magnifier-glass" cx="342" cy="321" r="43"/>
      <circle cx="342" cy="321" r="31" fill="#9be8ed" opacity=".38"/>
      <path class="magnifier-handle" d="M371 352 L401 391" />
      <path d="M327 305 Q342 292 356 307" fill="none" stroke="#fff" stroke-width="6" opacity=".75"/>
      <path d="M75 98 L83 78 L91 98 L111 106 L91 114 L83 134 L75 114 L55 106Z" fill="#ffe17e"/>
    </g>
  </svg>`;
}

function glitchBotSvg() {
  return `<svg viewBox="0 0 420 500" role="img" aria-label="Glitch Bot, friendly logic robot">
    <defs>
      <linearGradient id="bot-shell" x2="0" y2="1"><stop stop-color="#d4e6ff"/><stop offset="1" stop-color="#7898d8"/></linearGradient>
      <linearGradient id="bot-screen" x2="0" y2="1"><stop stop-color="#18385d"/><stop offset="1" stop-color="#0a1d38"/></linearGradient>
    </defs>
    <ellipse class="character-shadow" cx="210" cy="468" rx="112" ry="18"/>
    <g class="character-body">
      <path class="leg leg-left" d="M158 397 L153 451 L179 466 L204 457 L200 400Z"/>
      <path class="leg leg-right" d="M262 397 L267 451 L241 466 L216 457 L220 400Z"/>
      <path class="shoe shoe-left" d="M151 449 L132 462 Q124 480 147 483 L197 480 L195 459Z"/>
      <path class="shoe shoe-right" d="M269 449 L288 462 Q296 480 273 483 L223 480 L225 459Z"/>
      <path class="body-core" d="M111 287 Q210 255 309 287 L302 411 Q210 444 118 411Z"/>
      <rect class="chest-panel" x="161" y="328" width="98" height="68" rx="18"/>
      <circle class="chest-light light-one" cx="185" cy="350" r="8"/><circle class="chest-light light-two" cx="210" cy="350" r="8"/><circle class="chest-light light-three" cx="235" cy="350" r="8"/>
      <path class="chest-line" d="M183 374 L237 374"/>
      <g class="arm arm-left"><path class="sleeve" d="M112 302 L72 340 L54 387 Q46 405 64 414 Q83 418 92 399 L147 352Z"/><rect class="robot-hand" x="37" y="383" width="43" height="40" rx="14"/><path class="finger" d="M48 390 L48 411 M62 390 L62 411"/></g>
      <g class="arm arm-right"><path class="sleeve" d="M308 302 L348 340 L366 387 Q374 405 356 414 Q337 418 328 399 L273 352Z"/><rect class="robot-hand" x="340" y="383" width="43" height="40" rx="14"/><path class="finger" d="M358 390 L358 411 M372 390 L372 411"/></g>
      <path class="neck" d="M181 258 L181 291 L239 291 L239 258Z"/>
      <rect class="head" x="108" y="102" width="204" height="190" rx="55"/>
      <path class="head-top" d="M143 105 L143 80 Q143 62 160 62 L260 62 Q277 62 277 80 L277 105Z"/>
      <rect class="screen" x="132" y="137" width="156" height="112" rx="30"/>
      <g class="robot-eyes">
        <ellipse class="eye-white" cx="176" cy="183" rx="15" ry="20"/>
        <ellipse class="pupil" cx="180" cy="185" rx="7" ry="10"/>
        <ellipse class="eye-white" cx="244" cy="183" rx="15" ry="20"/>
        <ellipse class="pupil" cx="248" cy="185" rx="7" ry="10"/>
        <path class="eyelid" d="M160 182 Q176 159 192 182 L192 163 L160 163Z"/>
        <path class="eyelid" d="M228 182 Q244 159 260 182 L260 163 L228 163Z"/>
      </g>
      <path class="mouth mouth-smile" d="M183 220 Q210 240 237 220"/>
      <ellipse class="mouth mouth-open" cx="210" cy="222" rx="13" ry="17"/>
      <path class="mouth mouth-flat" d="M190 222 L230 222"/>
      <path class="mouth mouth-sad" d="M185 232 Q210 211 235 232"/>
      <circle class="ear" cx="105" cy="194" r="22"/><circle class="ear" cx="315" cy="194" r="22"/>
      <circle class="ear-light" cx="105" cy="194" r="9"/><circle class="ear-light" cx="315" cy="194" r="9"/>
      <path class="antenna" d="M210 62 L210 34"/>
      <circle class="antenna-light" cx="210" cy="27" r="13"/>
    </g>
    <g class="prop prop-glitch">
      <path d="M91 92 L73 78 L91 65 L108 78Z" fill="#ffcf70" stroke="#24375c" stroke-width="6"/>
      <path d="M310 300 L333 278 L348 298 L326 319Z" fill="#82e7d5" stroke="#24375c" stroke-width="6"/>
      <path d="M78 253 L58 253 M68 243 L68 263" stroke="#ffcf70" stroke-width="8" stroke-linecap="round"/>
    </g>
  </svg>`;
}

const CHARACTER_SVGS = {
  professor: professorSvg,
  brainy: brainySvg,
  detective: detectiveSvg,
  glitch: glitchBotSvg
};

function setExpression(value) {
  const character = $("character");
  character.dataset.expression = value;
  window.BRAIN_ARENA_3D_ENGINE?.setExpression(value);
}
function setGesture(value) {
  $("character").dataset.gesture = value;
  window.BRAIN_ARENA_3D_ENGINE?.setGesture(value);
}
function setSpeech(text) {
  $("speech").textContent = text;
}
function setTalking(value) {
  $("character").classList.toggle("talking", Boolean(value));
  $("speech").classList.toggle("speaking", Boolean(value));
  window.BRAIN_ARENA_3D_ENGINE?.setTalking(value);
}
function renderPuzzle(p) {
  $("category").textContent = `${p.category.toUpperCase()}  •  ${(p.difficulty || "MEDIUM").toUpperCase()}`;
  $("prompt").textContent = p.prompt;
  const visual = $("visual");
  visual.innerHTML = "";
  visual.classList.toggle("hidden", !p.visual);
  $("grid").classList.toggle("hidden", !p.visualGrid);
  $("grid").innerHTML = "";
  if (p.visual) {
    const tokens = p.visual.split(/(\s+)/).filter(Boolean);
    tokens.forEach((token, index) => {
      if (/^\s+$/.test(token)) {
        visual.appendChild(document.createTextNode(token));
      } else {
        const span = document.createElement("span");
        span.className = "visual-token";
        span.textContent = token;
        span.style.setProperty("--token-index", index);
        visual.appendChild(span);
      }
    });
  }
  if (p.visualGrid) {
    p.visualGrid.forEach((symbol, index) => {
      const cell = document.createElement("div");
      cell.className = "grid-cell";
      cell.textContent = symbol;
      cell.style.setProperty("--cell-index", index);
      $("grid").appendChild(cell);
    });
  }
  $("options").innerHTML = "";
  p.choices.forEach((choice, i) => {
    const el = document.createElement("div");
    el.className = "option";
    el.textContent = `${String.fromCharCode(65+i)}. ${choice}`;
    el.dataset.choice = choice;
    el.style.setProperty("--option-index", i);
    $("options").appendChild(el);
  });
}

window.startEpisode = (p, timelineConfig = window.BRAIN_ARENA_TIMELINE || DEFAULT_TIMELINE) => {
  if (window.__episodeTimer) clearInterval(window.__episodeTimer);
  const timeline = timelineConfig || DEFAULT_TIMELINE;
  const phases = timeline.phases || DEFAULT_TIMELINE.phases;
  const duration = Number(timeline.duration || 25);
  renderPuzzle(p);
  const type = p.character || "professor";
  const meta = CHARACTER_META[type] || CHARACTER_META.professor;
  const theme = THEME_META[p.theme] ? p.theme : "neon-lab";
  const character = $("character");
  character.dataset.character = type;
  character.dataset.expression = "excited";
  character.dataset.gesture = "wave";
  character.innerHTML = (CHARACTER_SVGS[type] || professorSvg)();
  const character3D = window.BRAIN_ARENA_3D_ENGINE;
  if (character3D) character3D.mount(character, type, theme, p.kind || "logic");
  const sceneEngine = window.BRAIN_ARENA_SCENE_ENGINE;
  if (sceneEngine) {
    sceneEngine.enhanceCharacter(character);
    sceneEngine.renderScene(theme, p.fingerprint || p.id || `${p.runDate}-${p.sequence}`);
    sceneEngine.renderPuzzleProp(p.kind || "logic");
  }
  $("episode-label").textContent = `EPISODE ${String(p.sequence || 1).padStart(2,"0")}`;
  $("character-name").textContent = meta.name;
  $("character-role").textContent = meta.role;
  $("character-nameplate").style.setProperty("--character-accent", meta.color);
  $("frame").dataset.theme = theme;
  $("frame").dataset.kind = p.kind || "logic";
  $("cta-card").classList.add("hidden");
  $("cta-sub").textContent = p.commentPrompt || "Choose A, B, C or D and comment below!";
  character.dataset.personality = p.characterArchetype || meta.role;
  $("frame").dataset.phase = "intro";
  $("scene-burst").className = "scene-burst";
  buildParticles(theme, p.fingerprint || p.id || `${p.runDate}-${p.sequence}`);
  setTalking(false);

  const voiceLines = timeline.voiceLines || DEFAULT_TIMELINE.voiceLines || [];
  let activeVoiceIndex = -1;
  const actingCues = timeline.actingCues || [];
  let activeActingIndex = -1;
  const reaction = REACTION_BY_KIND[p.kind] || {};
  const start = performance.now();
  character3D?.startAt(start);
  let nextBlink = 2.4 + ((p.sequence || 1) % 3) * 0.35;
  let blinkStartedAt = -1;
  let current = -1;

  window.__episodeTimer = setInterval(() => {
    const sec = (performance.now() - start) / 1000;
    if (sec >= nextBlink) {
      blinkStartedAt = sec;
      nextBlink += 2.9 + ((p.sequence || 1) % 4) * 0.22;
    }
    character.classList.toggle("blink", blinkStartedAt >= 0 && sec - blinkStartedAt < 0.16);
    $("progress").style.width = `${Math.min(100, sec / duration * 100)}%`;

    const phaseIndex = phases.reduce((acc, phase, i) => sec >= phase.start ? i : acc, 0);
    if (phaseIndex !== current) {
      current = phaseIndex;
      const phase = phases[current];
      const name = phase.name;
      $("frame").dataset.phase = name;
      setExpression(expressionFor(p.kind, name, phase.expression));
      setGesture(phase.gesture);
      setSpeech(phase.speech);
      setTalking(false);
      $("footer-copy").textContent = phase.footer;
      $("speech").classList.remove("speech-pop");
      void $("speech").offsetWidth;
      $("speech").classList.add("speech-pop");
      if (name === "intro") triggerBurst("intro");
      if (name === "think") triggerBurst("puzzle");
      if (name === "cta") {
        triggerBurst("cta");
        $("cta-card").classList.remove("hidden");
      }
      if (name === "outro") triggerBurst("outro");
    }

    const voiceIndex = voiceLines.findIndex(line => sec >= line.start && sec < line.end);
    if (voiceIndex !== activeVoiceIndex) {
      activeVoiceIndex = voiceIndex;
      const activeLine = voiceIndex >= 0 ? voiceLines[voiceIndex] : null;
      setTalking(Boolean(activeLine));
      if (activeLine) {
        setSpeech(activeLine.text);
        $("speech").classList.remove("speech-pop");
        void $("speech").offsetWidth;
        $("speech").classList.add("speech-pop");
      }
    }

    const actingIndex = actingCues.findIndex(cue => sec >= cue.start && sec < cue.end);
    if (actingIndex !== activeActingIndex) {
      activeActingIndex = actingIndex;
      const cue = actingIndex >= 0 ? actingCues[actingIndex] : null;
      if (cue) {
        setGesture(cue.gesture);
        setExpression(cue.expression || "happy");
      }
    }

    if (sec >= 9 && sec < 15) {
      $("timer").textContent = String(Math.max(1, 5 - Math.floor(sec - 9)));
      $("timer-caption").textContent = "TIME IS RUNNING OUT";
      $("timer-ring").dataset.urgent = sec >= 13 ? "true" : "false";
    } else if (sec < 9) {
      $("timer").textContent = "5";
      $("timer-caption").textContent = "GET READY";
      $("timer-ring").dataset.urgent = "false";
    } else {
      $("timer").textContent = "✓";
      $("timer-caption").textContent = "YOUR GUESS TIME";
      $("timer-ring").dataset.urgent = "false";
    }

    if (sec >= duration) {
      clearInterval(window.__episodeTimer);
      window.__episodeTimer = null;
      setTalking(false);
      $("progress").style.width = "100%";
    }
  }, 50);
};
