// Imperio Criminal — ui/growart.js
// Decorado del cultivo: fondo pintado (recortes de las escenas), mesa, tierra, macetas, regaderas y luz.
// Todo en el lienzo de 380 x 310 que usa la cámara de cultivo. Las plantas las dibuja ui/plants.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';

  // Trozo de una escena pintada (coordenadas de la imagen original de 1344 x 756)
  function crop(src, sx, sy, sw, sh, x, y, w, h, attrs) {
    return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${sx} ${sy} ${sw} ${sh}" preserveAspectRatio="none" ${attrs || ''}><image href="assets/${src}" width="1344" height="756" preserveAspectRatio="none"/></svg>`;
  }

  // Trazo tembloroso, como a mano, y degradados comunes
  const DEFS = `
    <filter id="ga-ink" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <linearGradient id="ga-shade" x1="0" x2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="0.3" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.58" stop-color="#000" stop-opacity="0.12"/><stop offset="1" stop-color="#000" stop-opacity="0.66"/>
    </linearGradient>
    <linearGradient id="ga-fall" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0.55"/><stop offset="0.25" stop-color="#000" stop-opacity="0.05"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/>
    </linearGradient>
    <radialGradient id="ga-vig" cx="0.5" cy="0.45" r="0.72">
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.72"/>
    </radialGradient>
    <radialGradient id="ga-shadow"><stop offset="0.35" stop-color="#000" stop-opacity="0.75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;

  const LAMPS = { 1: '#ffb347', 2: '#c26bff', 3: '#e08bff' };

  // Trama de tinta: rayas paralelas recortadas por quien la use
  function hatch(x, y, w, h, gap, slant) {
    let d = '';
    for (let i = 0; i <= w; i += gap) d += `M ${x + i} ${y} l ${-slant} ${h} `;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="0.9" opacity="0.5"/>`;
  }

  function dehumidifier(lvl) {
    const light = lvl >= 2 ? '#facc15' : '#7dd3fc';
    return `
      <ellipse cx="318" cy="284" rx="38" ry="7" fill="url(#ga-shadow)"/>
      <g filter="url(#ga-ink)">
        <path d="M 290 214 Q 290 208 296 208 L 340 208 Q 346 208 346 214 L 346 282 L 290 282 Z" fill="#8a8577" stroke="${INK}" stroke-width="2.6"/>
        <path d="M 290 214 Q 290 208 296 208 L 340 208 Q 346 208 346 214 L 346 282 L 290 282 Z" fill="url(#ga-shade)"/>
        <rect x="297" y="216" width="42" height="24" fill="#17150f" stroke="${INK}" stroke-width="1.6"/>
        <path d="M 299 220 h 38 M 299 225 h 38 M 299 230 h 38 M 299 235 h 38" stroke="#6f6a5c" stroke-width="1.7"/>
        <circle cx="308" cy="258" r="8" fill="#2a2720" stroke="${INK}" stroke-width="1.8"/><path d="M 308 258 L 312 252" stroke="#e8dcc0" stroke-width="1.8"/>
        <circle cx="331" cy="253" r="2.6" fill="${light}"/><path d="M 324 264 h 14 M 324 268 h 10" stroke="${INK}" stroke-width="1.3"/>
        <path d="M 292 276 l 6 -5 M 341 280 l 4 -7" stroke="#4d3a25" stroke-width="2.2"/>
      </g>
      <circle cx="331" cy="253" r="8" fill="${light}" opacity="0.25"/>`;
  }

  // Bordes de tela del armario, con su cremallera: se mira desde la puerta abierta
  function tentFlaps() {
    const flap = (d, zip, folds) => `
      <path d="${d}" fill="#15131a" stroke="${INK}" stroke-width="3.4"/>
      <path d="${folds}" fill="none" stroke="#35313f" stroke-width="1.8" opacity="0.8"/>
      <path d="${zip}" fill="none" stroke="${INK}" stroke-width="5"/>
      <path d="${zip}" fill="none" stroke="#8d8674" stroke-width="2.6" stroke-dasharray="2.2 2"/>`;
    return `<g filter="url(#ga-ink)" pointer-events="none">
      ${flap('M -4 -4 L 62 -4 Q 30 60 34 150 Q 36 240 14 314 L -4 314 Z', 'M 62 -4 Q 30 60 34 150 Q 36 240 14 314', 'M 34 -4 Q 12 70 18 160 Q 18 230 4 300 M 48 -4 Q 22 60 26 130 M 10 -4 Q 4 60 6 130')}
      ${flap('M 384 -4 L 318 -4 Q 350 60 346 150 Q 344 240 366 314 L 384 314 Z', 'M 318 -4 Q 350 60 346 150 Q 344 240 366 314', 'M 346 -4 Q 368 70 362 160 Q 362 230 376 300 M 332 -4 Q 358 60 354 130 M 370 -4 Q 376 60 374 130')}
    </g>`;
  }

  function indoorBack(o) {
    return `
      ${crop('scene_piso_empty.jpg', 440, 118, 465, 262, 0, 0, 380, 214)}
      ${o.lampsLvl >= 2 ? `<rect width="380" height="214" fill="${LAMPS[Math.min(3, o.lampsLvl)]}" style="mix-blend-mode:color" opacity="0.32"/>` : ''}
      ${crop('scene_growshop.jpg', 722, 520, 320, 100, 0, 210, 380, 100)}
      <rect y="210" width="380" height="100" fill="url(#ga-fall)"/>
      <path d="M 0 210 Q 190 207 380 210" fill="none" stroke="${INK}" stroke-width="3"/>
      ${o.dryLvl >= 1 ? `<g transform="translate(-40 -6)">${dehumidifier(o.dryLvl)}</g>` : ''}`;
  }

  function outdoorBack(o) {
    const DAY = { manana: 'brightness(1.65) saturate(0.95) sepia(0.12)', tarde: 'brightness(1.4) saturate(1.1) sepia(0.28)', noche: 'brightness(1.05)', madrugada: 'brightness(0.85) hue-rotate(8deg)' };
    const posts =
      o.dryLvl >= 1
        ? `<g filter="url(#ga-ink)" stroke="${INK}" stroke-width="2"><path d="M 36 84 h 8 v 168 h -8 z M 336 84 h 8 v 168 h -8 z" fill="#5c4028"/></g>
           <path d="M 40 96 Q 190 118 340 96" fill="none" stroke="${INK}" stroke-width="4"/><path d="M 40 96 Q 190 118 340 96" fill="none" stroke="#c39a66" stroke-width="2.2"/>`
        : '';
    const cover =
      o.soilLvl >= 3
        ? `<path d="M 24 250 L 46 66 L 190 26 L 334 66 L 356 250" fill="rgba(200,225,235,0.09)" stroke="${INK}" stroke-width="5"/>
           <path d="M 24 250 L 46 66 L 190 26 L 334 66 L 356 250 M 46 66 L 334 66 M 190 26 V 66" fill="none" stroke="#8fa3a8" stroke-width="2"/>`
        : o.soilLvl === 2
        ? `<path d="M 0 30 Q 190 62 380 30 L 380 44 Q 190 78 0 44 Z" fill="#33402a" stroke="${INK}" stroke-width="2.4"/>${hatch(6, 40, 370, 16, 9, 5)}`
        : '';
    let weeds = '';
    [12, 34, 58, 92, 290, 318, 342, 366].forEach((x, i) => {
      const h = 16 + ((i * 7) % 13);
      weeds += `<path d="M ${x} 228 q -4 ${-h * 0.6} -9 ${-h} q 8 ${h * 0.3} 9 ${h} q 0 ${-h * 0.8} 3 ${-h * 1.25} q 3 ${h * 0.7} 0 ${h * 1.25} q 4 ${-h * 0.5} 11 ${-h * 0.85} q -4 ${h * 0.5} -9 ${h * 0.85} z" fill="#2c3a22" stroke="${INK}" stroke-width="1.2"/>`;
    });
    return `
      <g style="filter:${DAY[o.phase] || 'none'}">${crop('scene_esquina.jpg', 905, 70, 439, 258, 0, 0, 380, 224)}</g>
      ${cover}${posts}
      ${weeds}
      <path d="M 0 222 Q 60 214 120 220 Q 200 226 270 218 Q 330 213 380 221 L 380 310 L 0 310 Z" fill="#3a2a1c" stroke="${INK}" stroke-width="2.6"/>
      ${crop('scene_growshop.jpg', 385, 628, 300, 86, 0, 223, 380, 87, 'style="mix-blend-mode:overlay" opacity="0.8"')}
      <rect y="222" width="380" height="88" fill="url(#ga-fall)" opacity="0.8"/>`;
  }

  // Tierra removida: terrones con luz arriba y sombra abajo
  function soil(cx, cy, rx, ry, dry) {
    const base = dry ? '#7a5f43' : '#33241a';
    const lump = dry ? '#94785a' : '#4b3626';
    let lumps = '';
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = Math.sqrt((i + 0.5) / 26) * 0.86;
      const x = cx + Math.cos(a) * rx * r;
      const y = cy + Math.sin(a) * ry * r;
      const s = 1.6 + ((i * 5) % 4) * 0.7;
      lumps += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(s * 1.7).toFixed(1)}" ry="${s.toFixed(1)}" fill="${i % 3 ? lump : base}" stroke="${INK}" stroke-width="0.7"/>`;
    }
    const cracks = dry ? `<path d="M ${cx - rx * 0.6} ${cy - 1} l 12 3 l 6 -4 l 12 4 M ${cx + 8} ${cy + 3} l 12 -4 l 10 3" fill="none" stroke="${INK}" stroke-width="1.4"/>` : '';
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${base}" stroke="${INK}" stroke-width="2.2"/>${lumps}${cracks}`;
  }

  const POTS = {
    1: { fill: '#a4532c', rim: '#bd6a3c' },
    2: { fill: '#34323a', rim: '#4a4752' },
    3: { fill: '#2b5a80', rim: '#3f7ba8' },
  };

  function pot(lvl, y, dry) {
    const p = POTS[Math.min(3, Math.max(1, lvl))];
    const body = `M 141 ${y + 9} L 239 ${y + 9} L 229 ${y + 57} Q 190 ${y + 63} 151 ${y + 57} Z`;
    const detail =
      lvl >= 3
        ? `<path d="M 236 ${y + 14} q 24 4 22 28 q -2 18 26 20" fill="none" stroke="${INK}" stroke-width="5"/><path d="M 236 ${y + 14} q 24 4 22 28 q -2 18 26 20" fill="none" stroke="#9db4c0" stroke-width="2.4"/>
           <rect x="172" y="${y + 24}" width="36" height="20" fill="#d9cfae" stroke="${INK}" stroke-width="1.5"/><path d="M 190 ${y + 28} q 6 7 0 12 q -6 -5 0 -12" fill="#2b5a80"/>`
        : lvl === 2
        ? `<path d="M 150 ${y + 22} q 40 5 80 0 M 154 ${y + 42} q 36 5 72 0" fill="none" stroke="#6b6775" stroke-width="1.3" stroke-dasharray="4 3"/><path d="M 146 ${y + 16} q -9 6 -2 16 M 234 ${y + 16} q 9 6 2 16" fill="none" stroke="${INK}" stroke-width="3"/>`
        : `<path d="M 158 ${y + 30} l 7 5 l -3 8 l 6 6" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="M 150 ${y + 24} q 12 14 8 32 M 166 ${y + 15} q 6 8 3 20" fill="none" stroke="#d99a70" stroke-width="2.2" opacity="0.5"/>`;
    return `
      <ellipse cx="194" cy="${y + 60}" rx="68" ry="9" fill="url(#ga-shadow)"/>
      <g filter="url(#ga-ink)">
        <path d="${body}" fill="${p.fill}" stroke="${INK}" stroke-width="3"/>
        ${detail}
        <clipPath id="ga-pot"><path d="${body}"/></clipPath>
        <g clip-path="url(#ga-pot)"><path d="${body}" fill="url(#ga-shade)"/><rect x="138" y="${y + 9}" width="104" height="9" fill="#000" opacity="0.4"/>${hatch(212, y + 14, 34, 50, 4.5, 7)}</g>
        <path d="M 135 ${y} L 245 ${y} L 243 ${y + 12} Q 190 ${y + 21} 137 ${y + 12} Z" fill="${p.rim}" stroke="${INK}" stroke-width="2.8"/>
        <path d="M 135 ${y} L 245 ${y} L 243 ${y + 12} Q 190 ${y + 21} 137 ${y + 12} Z" fill="url(#ga-shade)"/>
        <ellipse cx="190" cy="${y}" rx="55" ry="10" fill="${p.rim}" stroke="${INK}" stroke-width="2.6"/>
        ${soil(190, y + 1, 48, 7.4, dry)}
      </g>`;
  }

  function mound(dry) {
    return `
      <ellipse cx="194" cy="262" rx="92" ry="14" fill="url(#ga-shadow)"/>
      <g filter="url(#ga-ink)">
        <path d="M 108 264 Q 136 240 190 240 Q 246 240 272 264 Q 232 276 190 276 Q 146 276 108 264 Z" fill="${dry ? '#6d543b' : '#2b1e15'}" stroke="${INK}" stroke-width="2.6"/>
        ${soil(190, 252, 62, 11, dry)}
        ${hatch(226, 256, 34, 12, 5, 8)}
      </g>`;
  }

  // Luz y viñeta por encima de la planta: une fondo, maceta y hojas en la misma escena
  function lighting(indoor, lampsLvl, phase) {
    if (indoor) {
      const c = LAMPS[Math.min(3, Math.max(1, lampsLvl))];
      return `
        <linearGradient id="ga-beam" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0.75"/><stop offset="1" stop-color="${c}" stop-opacity="0.08"/></linearGradient>
        <path d="M 142 76 L 238 76 L 316 300 L 64 300 Z" fill="url(#ga-beam)" style="mix-blend-mode:soft-light" pointer-events="none"/>
        ${tentFlaps()}
        <rect width="380" height="310" fill="url(#ga-vig)" pointer-events="none"/>`;
    }
    const night = phase === 'noche' || phase === 'madrugada';
    return `
      <rect width="380" height="310" fill="${night ? '#16305a' : '#f0a050'}" opacity="${night ? 0.55 : 0.4}" style="mix-blend-mode:soft-light" pointer-events="none"/>
      <rect width="380" height="310" fill="url(#ga-vig)" pointer-events="none"/>`;
  }

  const CANS = { 1: '#c79a2a', 2: '#3f8f4e', 3: '#3483b5' };

  function wateringCan(lvl) {
    const c = CANS[Math.min(3, Math.max(1, lvl))];
    return `
      <svg viewBox="0 0 92 66" width="84" height="60" aria-hidden="true">
        <defs><linearGradient id="gc-shade" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="0.4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></linearGradient></defs>
        <path d="M 40 20 Q 62 -4 76 18 Q 82 34 68 46" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
        <path d="M 40 20 Q 62 -4 76 18 Q 82 34 68 46" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M 37 48 L 13 19 L 17 15 L 40 34 Z" fill="${c}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 5 21 L 20 7 L 22 14 L 12 23 Z" fill="#a8a294" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 35 23 L 69 23 L 72 60 Q 53 65 33 60 Z" fill="${c}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M 35 23 L 69 23 L 72 60 Q 53 65 33 60 Z" fill="url(#gc-shade)"/>
        <path d="M 34 34 Q 53 38 70 34 M 34 53 Q 53 58 71 53" fill="none" stroke="${INK}" stroke-width="1.4"/>
        <path d="M 60 38 l -3 13 M 64 38 l -3 13 M 68 38 l -3 13" stroke="${INK}" stroke-width="1" opacity="0.6"/>
        <ellipse cx="52" cy="23" rx="17" ry="4.2" fill="#14110d" stroke="${INK}" stroke-width="2.2"/>
        <path d="M 40 41 l 4 2 l -2 4" fill="none" stroke="${INK}" stroke-width="1.2"/>
      </svg>`;
  }

  IC.GrowArt = {
    backdrop: (indoor, o) => `<defs>${DEFS}</defs>${indoor ? indoorBack(o) : outdoorBack(o)}`,
    ground: (indoor, potsLvl, baseY, dry) => (indoor ? pot(potsLvl, baseY, dry) : mound(dry)),
    lighting,
    wateringCan,
  };
})(window);
