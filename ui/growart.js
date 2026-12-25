// Imperio Criminal — ui/growart.js
// Decorado del cultivo: armario, parcela, macetas, regaderas y deshumidificador pintados (assets/cultivo), más la luz.
// Las piezas sueltas salen de tools/hornear-cultivo.ps1.
// Todo en el lienzo de 380 x 310 que usa la cámara de cultivo. Las plantas las dibuja ui/plants.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';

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
    <radialGradient id="ga-shadow"><stop offset="0.35" stop-color="#000" stop-opacity="0.75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="ga-dry"><stop offset="0.3" stop-color="#b98f5c" stop-opacity="0.8"/><stop offset="1" stop-color="#b98f5c" stop-opacity="0"/></radialGradient>`;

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
      <ellipse cx="318" cy="282" rx="34" ry="6" fill="url(#ga-shadow)"/>
      <image href="assets/cultivo/deshumidificador.png" x="290" y="206" width="56" height="78"/>
      <circle cx="312.500" cy="220.500" r="1.900" fill="${light}"/><circle cx="312.500" cy="220.500" r="6" fill="${light}" opacity="0.28"/>`;
  }

  // Ventilador sujeto al poste de la izquierda. Con el clima controlado, además una pantalla con los grados
  function fan(lvl) {
    if (lvl < 1) return '';
    const r = lvl >= 2 ? 20 : 16;
    const rim = lvl >= 2 ? '#d9dee2' : '#aeb6bc';
    return `
      <g transform="translate(116 158)">
        <path d="M${-r - 3} -7h9v14h-9z" fill="#3a3a3f" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <circle r="${r}" fill="#15161a" stroke="${INK}" stroke-width="4.6"/>
        <g class="ga-fan"><path d="${[0, 120, 240].map((a) => {
          const p = (deg, k) => `${(Math.cos(((a + deg) * Math.PI) / 180) * r * k).toFixed(1)} ${(Math.sin(((a + deg) * Math.PI) / 180) * r * k).toFixed(1)}`;
          return `M0 0Q${p(-8, 0.62)} ${p(8, 0.86)}Q${p(52, 0.92)} ${p(66, 0.6)}Q${p(48, 0.34)} 0 0`;
        }).join('')}" fill="${lvl >= 2 ? '#7f8a93' : '#5e676f'}" stroke="${INK}" stroke-width="1.4"/></g>
        <circle r="${r}" fill="none" stroke="${rim}" stroke-width="2"/><circle r="${r * 0.62}" fill="none" stroke="${rim}" stroke-width="0.8" opacity="0.8"/>
        <path d="M${-r} 0H${r}M0 ${-r}V${r}" stroke="${rim}" stroke-width="0.8" opacity="0.8"/><circle r="3.6" fill="${rim}" stroke="${INK}" stroke-width="1.6"/>
        ${lvl >= 2 ? `<circle cx="${r - 2}" cy="${r - 2}" r="2.2" fill="#6ee7a0"/>` : ''}
      </g>
      ${lvl >= 3 ? `<g transform="translate(296 150)"><rect width="46" height="30" rx="4" fill="#1d2226" stroke="${INK}" stroke-width="3.4"/><rect x="5" y="5" width="36" height="14" rx="2" fill="#0d2a1b"/><text x="23" y="16" text-anchor="middle" font-family="Consolas,monospace" font-size="11" font-weight="700" fill="#7ff0a8">24°C</text><circle cx="12" cy="24.500" r="1.900" fill="#6ee7a0"/><circle cx="19" cy="24.500" r="1.900" fill="#facc15"/></g>` : ''}`;
  }

  // El armario por dentro: pintura entera, con el foco del color de tus lámparas
  function indoorBack(o) {
    return `
      <image href="${o.lampsLvl >= 3 && IC.Painted.has('armario_2') ? IC.Painted.src('armario_2') : 'assets/cultivo/armario.jpg'}" x="-4" y="0" width="388" height="310" preserveAspectRatio="none"/>
      ${o.lampsLvl >= 2 ? `<rect width="380" height="310" fill="${LAMPS[Math.min(3, o.lampsLvl)]}" style="mix-blend-mode:color" opacity="0.32"/>` : ''}
      ${fan(o.fanLvl || 0)}
      ${o.dryLvl >= 1 ? `<g transform="translate(-40 -6)">${dehumidifier(o.dryLvl)}</g>` : ''}`;
  }

  // La parcela: pintura entera con el montículo en el centro. La luz cambia con la hora; de noche manda la farola
  function outdoorBack(o) {
    const DAY = { manana: 'brightness(1.5) saturate(0.85) hue-rotate(-6deg)', tarde: 'brightness(1.3) saturate(1.05) sepia(0.18)', noche: 'brightness(0.92)', madrugada: 'brightness(0.74) saturate(0.85) hue-rotate(8deg)' };
    const posts =
      o.dryLvl >= 1
        ? `<g filter="url(#ga-ink)" stroke="${INK}" stroke-width="2"><path d="M 36 84 h 8 v 168 h -8 z M 336 84 h 8 v 168 h -8 z" fill="#5c4028"/></g>
           <path d="M 40 96 Q 190 118 340 96" fill="none" stroke="${INK}" stroke-width="4"/><path d="M 40 96 Q 190 118 340 96" fill="none" stroke="#c39a66" stroke-width="2.2"/>`
        : '';
    const glass = o.coverLvl >= 2 && IC.Painted.has('invernadero'); // Con el invernadero pintado, el dibujado sobra
    const cover = glass
      ? ''
      : o.coverLvl >= 2
        ? `<path d="M 24 250 L 46 66 L 190 26 L 334 66 L 356 250" fill="rgba(200,225,235,0.09)" stroke="${INK}" stroke-width="5"/>
           <path d="M 24 250 L 46 66 L 190 26 L 334 66 L 356 250 M 46 66 L 334 66 M 190 26 V 66" fill="none" stroke="#8fa3a8" stroke-width="2"/>`
        : o.coverLvl === 1
        ? `<path d="M 0 30 Q 190 62 380 30 L 380 44 Q 190 78 0 44 Z" fill="#33402a" stroke="${INK}" stroke-width="2.4"/>${hatch(6, 40, 370, 16, 9, 5)}`
        : '';
    const SKY = { manana: ['#bcd6ea', 0.62], tarde: ['#ffb070', 0.42] }[o.phase];
    const sky = SKY
      ? `<linearGradient id="ga-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${SKY[0]}" stop-opacity="${SKY[1]}"/><stop offset="0.55" stop-color="${SKY[0]}" stop-opacity="${SKY[1] * 0.45}"/><stop offset="1" stop-color="${SKY[0]}" stop-opacity="0"/></linearGradient>
         <rect width="380" height="200" fill="url(#ga-sky)" style="mix-blend-mode:screen"/>`
      : '';
    return `
      <image href="${glass ? IC.Painted.src('invernadero') : 'assets/cultivo/parcela.jpg'}" x="-21" y="0" width="415" height="332" preserveAspectRatio="none" style="filter:${DAY[o.phase] || 'none'}"/>
      ${sky}
      ${cover}${posts}`;
  }

  // Macetas pintadas. w y h: tamaño en la escena; soil: a qué altura del dibujo queda la tierra (0 arriba, 1 abajo)
  const POTS = {
    1: { src: 'assets/cultivo/maceta_barro.png', w: 92, h: 84, dx: 0, soil: 0.19, rx: 34 },
    2: { src: 'assets/cultivo/maceta_tela.png', w: 116, h: 84, dx: 0, soil: 0.19, rx: 34 },
    3: { src: 'assets/cultivo/maceta_hidro.png', w: 84, h: 88, dx: 0, soil: 0.14, rx: 20 },
  };

  function pot(lvl, y, dry) {
    const p = POTS[Math.min(3, Math.max(1, lvl))];
    const top = y - p.h * p.soil;
    return `
      <ellipse cx="192" cy="${(top + p.h - 4).toFixed(1)}" rx="62" ry="9" fill="url(#ga-shadow)"/>
      <image href="${p.src}" x="${190 - p.w / 2 + p.dx}" y="${top.toFixed(1)}" width="${p.w}" height="${p.h}" preserveAspectRatio="none"/>
      ${dry ? `<ellipse cx="190" cy="${y}" rx="${p.rx}" ry="6.5" fill="url(#ga-dry)" style="mix-blend-mode:screen"/>` : ''}`;
  }

  // Fuera, el montículo ya viene pintado en la parcela: aquí solo la sombra del tallo y, si falta agua, la tierra clara y agrietada
  function mound(dry) {
    return `
      ${dry ? `<ellipse cx="188" cy="254" rx="86" ry="20" fill="url(#ga-dry)" style="mix-blend-mode:screen"/>
      <path d="M 128 252 l 14 4 l 8 -5 l 15 6 M 204 257 l 14 -5 l 12 4 l 10 -4 M 160 264 l 12 -4 l 9 5 l 13 -3" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" filter="url(#ga-ink)"/>` : ''}
      <ellipse cx="190" cy="251" rx="26" ry="5" fill="url(#ga-shadow)"/>`;
  }

  // Luz y viñeta por encima de la planta: une fondo, maceta y hojas en la misma escena
  function lighting(indoor, lampsLvl, phase) {
    if (indoor) {
      const c = LAMPS[Math.min(3, Math.max(1, lampsLvl))];
      return `
        <linearGradient id="ga-beam" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0.75"/><stop offset="1" stop-color="${c}" stop-opacity="0.08"/></linearGradient>
        <path d="M 140 98 L 240 98 L 312 300 L 68 300 Z" fill="url(#ga-beam)" style="mix-blend-mode:soft-light" pointer-events="none"/>
        <rect width="380" height="310" fill="url(#ga-vig)" pointer-events="none"/>`;
    }
    const night = phase === 'noche' || phase === 'madrugada';
    return `
      <rect width="380" height="310" fill="${night ? '#16305a' : '#f0a050'}" opacity="${night ? 0.55 : 0.4}" style="mix-blend-mode:soft-light" pointer-events="none"/>
      <rect width="380" height="310" fill="url(#ga-vig)" pointer-events="none"/>`;
  }

  // Regaderas pintadas, todas con el caño a la izquierda
  const CANS = { 1: 'assets/cultivo/regadera_lata.png', 2: 'assets/cultivo/regadera_verde.png', 3: 'assets/cultivo/regadera_presion.png' };

  function wateringCan(lvl) {
    return `<svg viewBox="0 0 84 60" width="84" height="60" aria-hidden="true"><image href="${CANS[Math.min(3, Math.max(1, lvl))]}" width="84" height="60"/></svg>`;
  }

  // =========================================================================
  // UNA HABITACIÓN EN PEQUEÑO, para verlas todas a la vez. o: { indoor, batch, lights, pots, fan, cover, dryer, phase, off }
  // =========================================================================
  function room(o) {
    const baseY = o.indoor ? 234 : 250;
    const b = o.batch;
    const hung = b && (b.status === 'drying' || b.status === 'ready_bag');
    const back = o.indoor
      ? indoorBack({ lampsLvl: o.lights, fanLvl: o.fan, dryLvl: o.dryer })
      : outdoorBack({ coverLvl: o.cover, dryLvl: o.dryer, phase: o.phase });
    let plant = '';
    if (hung) {
      const hangY = o.indoor ? 96 : 104;
      plant = `<path d="M 62 ${hangY} Q 190 ${hangY + 14} 318 ${hangY}" fill="none" stroke="${o.indoor ? '#94a3b8' : '#d4a373'}" stroke-width="2.5"/>${IC.Plants.renderHanging(b, b.status === 'ready_bag' ? 1 : o.dry, hangY, 'buena', 0)}`;
    } else if (b) {
      const thirsty = b.status === 'growing' && (b.hydration || 0) < 30;
      const svg = IC.Plants.renderPlant(b, IC.Actions.getGrowPct(b), 190, baseY, { detail: 0, still: true, thirsty }).svg;
      plant = o.indoor ? `<g transform="translate(${190 * 0.18} ${baseY * 0.18}) scale(0.82)">${svg}</g>` : svg;
    }
    return `
      <svg class="hq-art" viewBox="0 44 380 262" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>${DEFS}</defs>
        ${back}
        ${o.off || hung || !(o.indoor ? o.pots : true) ? '' : o.indoor ? pot(o.pots, baseY, false) : mound(false)}
        ${plant}
      </svg>`;
  }

  // =========================================================================
  // EL EQUIPO, DIBUJADO: para la tienda y para las habitaciones
  // =========================================================================
  const ink = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const GEAR = {
    lights: (l) => `<path d="M14 5v9M34 5v9" ${ink} fill="none"/><path d="M6 24l5 -11h26l5 11z" fill="${['#4a4a50', '#5a5a61', '#6b6b74', '#7c7c88'][l]}" ${ink}/><path d="M8 24h32v4H8z" fill="${LAMPS[l] || '#6b6157'}" ${ink}/>${l ? `<path d="M11 31L5 44M20 31L17 44M28 31L31 44M37 31L43 44" stroke="${LAMPS[l]}" stroke-width="2.600" stroke-linecap="round" opacity="0.85"/>` : ''}`,
    fan: (l) => `<path d="M24 40v5M15 45h18" ${ink} fill="none"/><circle cx="24" cy="22" r="17" fill="#202329" ${ink}/><g fill="${l >= 2 ? '#9fb0bb' : '#77828b'}" ${ink} stroke-width="2"><path d="M24 22C20 12 27 7 32 10C34 15 30 20 24 22Z"/><path d="M24 22C20 12 27 7 32 10C34 15 30 20 24 22Z" transform="rotate(120 24 22)"/><path d="M24 22C20 12 27 7 32 10C34 15 30 20 24 22Z" transform="rotate(240 24 22)"/></g><circle cx="24" cy="22" r="3.600" fill="#dfe5e8" ${ink} stroke-width="2"/>${l >= 3 ? `<rect x="30" y="31" width="16" height="12" rx="2" fill="#0d2a1b" ${ink} stroke-width="2.400"/><path d="M34 37h8" stroke="#7ff0a8" stroke-width="2.600" stroke-linecap="round"/>` : ''}`,
    soil: (l) => `<path d="M4 38C10 24 18 21 24 21S38 24 44 38C38 43 10 43 4 38Z" fill="${['#4b3a2b', '#5b4028', '#3f2a1a', '#2e1e13'][l]}" ${ink}/><path d="M12 35l5 -3M22 31l6 1M31 36l5 -2" stroke="#c79a66" stroke-width="2" stroke-linecap="round" opacity="0.75"/><path d="M33 3l6 6M36 6L24 20" ${ink} fill="none"/><path d="M36 6L24 20" stroke="#b98b5a" stroke-width="2"/><path d="M27 15l5 5 -4 7 -9 2 2 -9z" fill="#aab3b9" ${ink} stroke-width="2.400"/>${l >= 3 ? '<path d="M13 21c0 -5 -4 -7 -8 -7 0 5 3 8 8 7z" fill="#7fc36a" stroke="#0b0806" stroke-width="2"/>' : ''}`,
    cover: (l) => (l >= 2
      ? `<path d="M5 43V22L24 6 43 22V43Z" fill="#a9d3da" fill-opacity="0.35" ${ink}/><path d="M5 22H43M24 6V43M14.500 14V43M33.500 14V43M5 33H43" stroke="#cfe3e6" stroke-width="1.800" fill="none"/>`
      : `<path d="M4 12Q24 22 44 12V30Q24 41 4 30Z" fill="${l ? '#4b5e3a' : '#544c43'}" ${ink}/><path d="M9 15v17M15 17v18M21 18v19M27 18v19M33 17v18M39 15v17M4 18Q24 29 44 18M4 24Q24 35 44 24" stroke="#0b0806" stroke-opacity="0.6" stroke-width="1.500" fill="none"/><path d="M4 12V44M44 12V44" ${ink}/>`),
    ropes: (l) => `<path d="M7 5V45M41 5V45" stroke="#0b0806" stroke-width="6" stroke-linecap="round"/><path d="M7 5V45M41 5V45" stroke="#8a6238" stroke-width="2.800" stroke-linecap="round"/><path d="M7 12Q24 19 41 12" stroke="#0b0806" stroke-width="4" fill="none"/><path d="M7 12Q24 19 41 12" stroke="${l ? '#d8b074' : '#7a6b58'}" stroke-width="2" fill="none"/>${l ? '<path d="M17 16c-5 5 -4 13 0 17 4 -4 5 -12 0 -17zM30 16c-5 5 -4 13 0 17 4 -4 5 -12 0 -17z" fill="#7fae52" stroke="#0b0806" stroke-width="2.200" stroke-linejoin="round"/>' : ''}${l >= 2 ? '<path d="M2 9L24 1 46 9" stroke="#0b0806" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M2 9L24 1 46 9" stroke="#9aa3a8" stroke-width="2.200" fill="none" stroke-linejoin="round"/>' : ''}`,
  };
  const photo = (src, w, h) => `<image href="${src}" x="${24 - w / 2}" y="${24 - h / 2}" width="${w}" height="${h}"/>`;

  function gear(kind, lvl, env) {
    const l = Math.min(3, Math.max(0, lvl));
    const one = Math.max(1, l);
    const art =
      kind === 'wateringCan' ? photo(CANS[one], 46, 33)
      : kind === 'pots' ? photo(POTS[one].src, 42, 40)
      : kind === 'dryer' ? (env === 'outdoor' ? GEAR.ropes(l) : photo('assets/cultivo/deshumidificador.png', 30, 42))
      : GEAR[kind](l);
    return `<svg class="hq-gear-ico ${l ? '' : 'none'}" viewBox="0 0 48 48" aria-hidden="true">${art}</svg>`;
  }

  function preload() {
    IC.Plants.keep(['assets/cultivo/armario.jpg', 'assets/cultivo/parcela.jpg', POTS[1].src, POTS[2].src, POTS[3].src, CANS[1], CANS[2], CANS[3]]);
    IC.Plants.preload();
  }

  IC.GrowArt = {
    preload,
    backdrop: (indoor, o) => {
      preload();
      return `<defs>${DEFS}</defs>${indoor ? indoorBack(o) : outdoorBack(o)}`;
    },
    ground: (indoor, potsLvl, baseY, dry) => (indoor ? pot(potsLvl, baseY, dry) : mound(dry)),
    lighting,
    wateringCan,
    room,
    gear,
  };
})(window);
