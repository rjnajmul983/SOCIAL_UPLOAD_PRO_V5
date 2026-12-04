(() => {
  "use strict";

  const SCENES = {
    "neon-lab": `
      <svg class="world-svg world-lab" viewBox="0 0 1080 1920" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="lab-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8eeaff" stop-opacity=".35"/><stop offset="1" stop-color="#7c6cff" stop-opacity=".04"/></linearGradient>
          <linearGradient id="lab-floor" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#65dfff" stop-opacity=".22"/><stop offset="1" stop-color="#65dfff" stop-opacity="0"/></linearGradient>
        </defs>
        <g class="world-far">
          <path d="M0 470 L150 350 L250 470 M830 470 L930 350 L1080 470" fill="none" stroke="#8feaff" stroke-opacity=".16" stroke-width="10"/>
          <rect x="35" y="560" width="150" height="300" rx="24" fill="url(#lab-glass)" stroke="#80e7ff" stroke-opacity=".22" stroke-width="5"/>
          <rect x="895" y="540" width="150" height="320" rx="24" fill="url(#lab-glass)" stroke="#a69bff" stroke-opacity=".22" stroke-width="5"/>
          <path d="M72 650 H148 M72 710 H148 M932 650 H1008 M932 710 H1008" stroke="#9eeeff" stroke-opacity=".4" stroke-width="8" stroke-linecap="round"/>
        </g>
        <g class="world-mid">
          <circle cx="540" cy="700" r="360" fill="none" stroke="#5de5ff" stroke-opacity=".12" stroke-width="7"/>
          <circle cx="540" cy="700" r="310" fill="none" stroke="#c19bff" stroke-opacity=".13" stroke-width="3" stroke-dasharray="14 26"/>
          <path d="M0 1260 Q270 1180 540 1260 T1080 1260 V1920 H0Z" fill="url(#lab-floor)"/>
          <g class="world-float">
            <rect x="80" y="1020" width="86" height="86" rx="18" fill="#8ceeff" fill-opacity=".12" stroke="#8ceeff" stroke-opacity=".4" stroke-width="5" transform="rotate(18 123 1063)"/>
            <path d="M950 1040 l42 -72 42 72 -42 72Z" fill="#b79cff" fill-opacity=".16" stroke="#b79cff" stroke-opacity=".45" stroke-width="5"/>
          </g>
        </g>
        <g class="world-near">
          <path d="M0 1500 Q270 1440 540 1500 T1080 1500" fill="none" stroke="#8beaff" stroke-opacity=".13" stroke-width="5"/>
          <path d="M0 1600 Q270 1540 540 1600 T1080 1600" fill="none" stroke="#8beaff" stroke-opacity=".1" stroke-width="4"/>
          <path d="M180 1920 L430 1460 M400 1920 L500 1460 M680 1920 L580 1460 M900 1920 L650 1460" stroke="#8beaff" stroke-opacity=".08" stroke-width="4"/>
        </g>
      </svg>`,
    "space": `
      <svg class="world-svg world-space" viewBox="0 0 1080 1920" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="space-planet"><stop stop-color="#ffe4a0"/><stop offset=".48" stop-color="#a47cff"/><stop offset="1" stop-color="#483d9a"/></radialGradient>
          <radialGradient id="space-nebula"><stop stop-color="#9e80ff" stop-opacity=".25"/><stop offset="1" stop-color="#9e80ff" stop-opacity="0"/></radialGradient>
        </defs>
        <g class="world-far">
          <ellipse cx="220" cy="720" rx="360" ry="440" fill="url(#space-nebula)"/>
          <ellipse cx="920" cy="1080" rx="360" ry="480" fill="url(#space-nebula)"/>
          <g fill="#fff4d8" opacity=".6">
            <circle cx="95" cy="330" r="5"/><circle cx="330" cy="250" r="4"/><circle cx="820" cy="310" r="6"/><circle cx="980" cy="520" r="4"/><circle cx="160" cy="1140" r="4"/><circle cx="940" cy="1380" r="5"/>
          </g>
        </g>
        <g class="world-mid world-float">
          <circle cx="140" cy="910" r="92" fill="url(#space-planet)"/>
          <path d="M40 910 Q140 850 240 910" fill="none" stroke="#e2c7ff" stroke-opacity=".55" stroke-width="10"/>
          <ellipse cx="930" cy="710" rx="150" ry="48" fill="none" stroke="#9ceaff" stroke-opacity=".48" stroke-width="12" transform="rotate(-18 930 710)"/>
          <circle cx="930" cy="710" r="74" fill="url(#space-planet)"/>
          <path d="M770 1220 Q900 1150 1030 1220" fill="none" stroke="#b4a3ff" stroke-opacity=".25" stroke-width="8"/>
        </g>
        <g class="world-near">
          <path d="M0 1630 Q260 1500 520 1630 T1080 1630 V1920 H0Z" fill="#181e50" fill-opacity=".38"/>
          <path d="M0 1700 Q280 1590 560 1700 T1080 1700" fill="none" stroke="#8e8aff" stroke-opacity=".18" stroke-width="5"/>
        </g>
      </svg>`,
    "jungle": `
      <svg class="world-svg world-jungle" viewBox="0 0 1080 1920" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="leaf-grad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8be7a4" stop-opacity=".42"/><stop offset="1" stop-color="#1a765e" stop-opacity=".12"/></linearGradient></defs>
        <g class="world-far">
          <path d="M0 480 Q180 320 350 520 T700 490 T1080 500" fill="none" stroke="#a1e7a8" stroke-opacity=".25" stroke-width="18"/>
          <path d="M90 0 Q140 250 60 500 M980 0 Q900 260 1030 560" fill="none" stroke="#76d79b" stroke-opacity=".28" stroke-width="16"/>
          <path d="M0 1350 Q240 1120 470 1360 T1080 1320 V1920 H0Z" fill="#103f43" fill-opacity=".32"/>
        </g>
        <g class="world-mid world-leaf-sway">
          <path d="M0 650 Q180 500 220 760 Q100 850 0 650Z" fill="url(#leaf-grad)" stroke="#9ce9a5" stroke-opacity=".35" stroke-width="5"/>
          <path d="M1080 630 Q900 490 860 760 Q980 850 1080 630Z" fill="url(#leaf-grad)" stroke="#9ce9a5" stroke-opacity=".35" stroke-width="5"/>
          <path d="M0 1040 Q160 850 250 1100 Q110 1220 0 1040Z" fill="url(#leaf-grad)" stroke="#9ce9a5" stroke-opacity=".3" stroke-width="5"/>
          <path d="M1080 1040 Q920 850 830 1100 Q970 1220 1080 1040Z" fill="url(#leaf-grad)" stroke="#9ce9a5" stroke-opacity=".3" stroke-width="5"/>
          <path d="M0 650 Q110 690 205 775 M1080 630 Q970 690 875 775 M0 1040 Q120 1080 230 1120 M1080 1040 Q960 1080 850 1120" fill="none" stroke="#b5f0b0" stroke-opacity=".35" stroke-width="6"/>
        </g>
        <g class="world-near">
          <path d="M0 1710 Q260 1590 540 1710 T1080 1710" fill="none" stroke="#7de0a0" stroke-opacity=".18" stroke-width="7"/>
          <g fill="#f5d477" opacity=".45"><circle cx="170" cy="880" r="8"/><circle cx="920" cy="960" r="7"/><circle cx="250" cy="1300" r="6"/><circle cx="830" cy="1260" r="8"/></g>
        </g>
      </svg>`,
    "mystery": `
      <svg class="world-svg world-mystery" viewBox="0 0 1080 1920" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="mystery-crystal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f3c4ff" stop-opacity=".5"/><stop offset="1" stop-color="#6c83d9" stop-opacity=".08"/></linearGradient></defs>
        <g class="world-far">
          <path d="M150 900 V470 Q150 260 360 260 Q570 260 570 470 V900" fill="none" stroke="#d5a8ff" stroke-opacity=".14" stroke-width="26"/>
          <path d="M510 900 V550 Q510 380 680 380 Q850 380 850 550 V900" fill="none" stroke="#8ddde5" stroke-opacity=".12" stroke-width="18"/>
          <path d="M0 1400 L180 1250 L300 1400 M780 1400 L910 1230 L1080 1400" fill="none" stroke="#c5a3ff" stroke-opacity=".15" stroke-width="12"/>
        </g>
        <g class="world-mid world-float">
          <path d="M80 1080 L150 900 L220 1080 L150 1200Z" fill="url(#mystery-crystal)" stroke="#dfb5ff" stroke-opacity=".4" stroke-width="5"/>
          <path d="M860 1120 L940 900 L1020 1120 L940 1250Z" fill="url(#mystery-crystal)" stroke="#a5e6ed" stroke-opacity=".38" stroke-width="5"/>
          <circle cx="540" cy="650" r="250" fill="none" stroke="#c49aff" stroke-opacity=".13" stroke-width="6" stroke-dasharray="8 28"/>
          <circle cx="540" cy="650" r="190" fill="none" stroke="#8de3e7" stroke-opacity=".1" stroke-width="4"/>
        </g>
        <g class="world-near">
          <path d="M0 1690 L220 1580 L350 1690 M730 1690 L860 1570 L1080 1690" fill="none" stroke="#d2a7ff" stroke-opacity=".12" stroke-width="8"/>
          <g fill="#f2d2ff" opacity=".4"><circle cx="150" cy="1420" r="6"/><circle cx="900" cy="1450" r="6"/><circle cx="350" cy="1120" r="5"/><circle cx="730" cy="1050" r="5"/></g>
        </g>
      </svg>`
  };

  const PROP_SVGS = {
    number: `<svg viewBox="0 0 160 130"><defs><linearGradient id="prop-num" x2="0" y2="1"><stop stop-color="#ffeaa3"/><stop offset="1" stop-color="#ed9d39"/></linearGradient></defs><path d="M26 34 L80 8 L134 34 L80 60Z" fill="#fff0b2"/><path d="M26 34 V96 L80 124 V60Z" fill="#dc8c36"/><path d="M134 34 V96 L80 124 V60Z" fill="url(#prop-num)"/><path d="M52 48 L80 34 L108 48" stroke="#fff" stroke-opacity=".7" stroke-width="5" fill="none"/></svg>`,
    visual: `<svg viewBox="0 0 160 130"><circle cx="67" cy="55" r="39" fill="#b6f3ff" fill-opacity=".22" stroke="#b8f4ff" stroke-width="12"/><circle cx="67" cy="55" r="25" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="4"/><path d="M96 85 L139 118" stroke="#f2c77d" stroke-width="18" stroke-linecap="round"/><path d="M54 37 Q72 24 86 43" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`,
    pattern: `<svg viewBox="0 0 160 130"><path d="M28 26 L62 8 L96 26 L62 45Z" fill="#ffdf85"/><path d="M28 26 V65 L62 84 V45Z" fill="#dc934b"/><path d="M96 26 V65 L62 84 V45Z" fill="#ffbd62"/><path d="M80 72 L114 54 L148 72 L114 91Z" fill="#b8a7ff"/><path d="M80 72 V108 L114 126 V91Z" fill="#7663c9"/><path d="M148 72 V108 L114 126 V91Z" fill="#a38cf4"/></svg>`,
    grid: `<svg viewBox="0 0 160 130"><rect x="22" y="12" width="116" height="106" rx="18" fill="#254c7b" stroke="#b5eaff" stroke-width="6"/><g fill="#7fdcf2"><rect x="38" y="28" width="25" height="25" rx="5"/><rect x="77" y="28" width="25" height="25" rx="5"/><rect x="38" y="67" width="25" height="25" rx="5"/></g><path d="M90 67 L112 92 L132 52" stroke="#ffe18d" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    riddle: `<svg viewBox="0 0 160 130"><path d="M22 26 Q75 10 80 32 V112 Q61 92 22 108Z" fill="#a88be9" stroke="#e7d8ff" stroke-width="5"/><path d="M138 26 Q85 10 80 32 V112 Q99 92 138 108Z" fill="#6c5cae" stroke="#e7d8ff" stroke-width="5"/><path d="M80 32 V112" stroke="#fff" stroke-opacity=".55" stroke-width="4"/><text x="80" y="82" text-anchor="middle" fill="#fff4b5" font-size="58" font-weight="900">?</text></svg>`,
    logic: `<svg viewBox="0 0 160 130"><path d="M80 12 L91 31 L113 28 L116 50 L137 62 L126 82 L137 102 L114 109 L104 128 L80 116 L56 128 L46 108 L23 101 L34 81 L22 61 L44 49 L47 28 L69 31Z" fill="#8fc4ff" stroke="#dff5ff" stroke-width="5"/><circle cx="80" cy="70" r="28" fill="#234a7d" stroke="#eaf7ff" stroke-width="7"/><circle cx="80" cy="70" r="9" fill="#ffdb7c"/></svg>`,
    letters: `<svg viewBox="0 0 160 130"><path d="M20 100 L55 20 L90 100Z" fill="#f3a8d7" stroke="#ffe8f7" stroke-width="5"/><path d="M70 100 L105 20 L140 100Z" fill="#9277df" stroke="#e5dbff" stroke-width="5"/><path d="M42 78 H69 M92 78 H119" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`,
    count: `<svg viewBox="0 0 160 130"><path d="M80 8 L96 52 L144 54 L107 83 L120 126 L80 101 L40 126 L53 83 L16 54 L64 52Z" fill="#ffe17c" stroke="#fff5bf" stroke-width="5"/><circle cx="80" cy="70" r="18" fill="#fff9d7"/></svg>`,
    spatial: `<svg viewBox="0 0 160 130"><circle cx="80" cy="67" r="52" fill="#203e68" stroke="#a9e8ff" stroke-width="7"/><path d="M80 20 L99 76 L80 67 L61 76Z" fill="#ffcf78"/><path d="M80 114 L61 58 L80 67 L99 58Z" fill="#8fe5ff"/><circle cx="80" cy="67" r="9" fill="#fff"/></svg>`,
    word: `<svg viewBox="0 0 160 130"><path d="M20 28 Q57 12 80 32 V112 Q52 93 20 108Z" fill="#f1c878" stroke="#fff0bb" stroke-width="5"/><path d="M140 28 Q103 12 80 32 V112 Q108 93 140 108Z" fill="#d99b4c" stroke="#fff0bb" stroke-width="5"/><path d="M80 32 V112" stroke="#fff7d6" stroke-width="4"/><path d="M40 51 H65 M40 68 H65 M95 51 H120 M95 68 H120" stroke="#fff8e2" stroke-width="5" stroke-linecap="round"/></svg>`
  };

  function renderScene(theme, seed) {
    const layer = document.getElementById("environment-layer");
    if (!layer) return;
    const key = Object.prototype.hasOwnProperty.call(SCENES, theme) ? theme : "neon-lab";
    layer.dataset.world = key;
    layer.dataset.seed = String(seed || "brain-arena");
    layer.innerHTML = SCENES[key];
    const frame = document.getElementById("frame");
    if (frame) frame.dataset.production = "phase6";
  }

  function renderPuzzleProp(kind) {
    const holder = document.getElementById("puzzle-prop");
    if (!holder) return;
    const key = Object.prototype.hasOwnProperty.call(PROP_SVGS, kind) ? kind : "logic";
    holder.dataset.kind = key;
    holder.innerHTML = PROP_SVGS[key];
  }

  function enhanceCharacter(character) {
    if (!character) return;
    const svg = character.querySelector("svg");
    if (!svg || svg.querySelector(".phase6-material-pass")) return;
    svg.insertAdjacentHTML("beforeend", `
      <defs>
        <linearGradient id="phase6-specular" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#fff" stop-opacity=".58"/>
          <stop offset=".42" stop-color="#fff" stop-opacity=".16"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g class="phase6-material-pass" pointer-events="none">
        <ellipse class="material-face-gloss" cx="163" cy="145" rx="42" ry="13" transform="rotate(-24 163 145)" fill="url(#phase6-specular)"/>
        <path class="material-body-gloss" d="M128 315 Q210 278 292 315 Q260 334 210 329 Q160 334 128 315Z" fill="url(#phase6-specular)"/>
        <path d="M148 410 Q210 430 278 410" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="7" stroke-linecap="round"/>
        <circle cx="281" cy="169" r="5" fill="#fff" opacity=".8"/>
      </g>`);
    character.dataset.material = "premium-2.5d";
  }

  window.BRAIN_ARENA_SCENE_ENGINE = Object.freeze({
    renderScene, renderPuzzleProp, enhanceCharacter,
    sceneKeys: Object.freeze(Object.keys(SCENES)),
    propKeys: Object.freeze(Object.keys(PROP_SVGS))
  });
})();