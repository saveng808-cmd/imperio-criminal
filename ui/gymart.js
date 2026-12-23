// Imperio Criminal — ui/gymart.js
// El gimnasio del sótano: la pared pintada de scene_piso_empty.jpg con suelo y hierros dibujados encima.
// Lienzo de 1344 x 756, como las demás escenas.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';

  const DEFS = `
    <filter id="gy-ink" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <linearGradient id="gy-floor" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1c1a19"/><stop offset="0.45" stop-color="#34302c"/><stop offset="1" stop-color="#151312"/></linearGradient>
    <radialGradient id="gy-pool"><stop offset="0" stop-color="#ffc46b" stop-opacity="0.42"/><stop offset="1" stop-color="#ffc46b" stop-opacity="0"/></radialGradient>
    <radialGradient id="gy-shadow"><stop offset="0.3" stop-color="#000" stop-opacity="0.8"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="gy-steel" x1="0" x2="1"><stop offset="0" stop-color="#8b8f92"/><stop offset="0.35" stop-color="#d9d5c8"/><stop offset="1" stop-color="#4a4c4e"/></linearGradient>
    <linearGradient id="gy-iron" x1="0" x2="1"><stop offset="0" stop-color="#4c4a49"/><stop offset="0.4" stop-color="#2b2a2a"/><stop offset="1" stop-color="#101010"/></linearGradient>
    <linearGradient id="gy-bag" x1="0" x2="1"><stop offset="0" stop-color="#c0512f"/><stop offset="0.35" stop-color="#8d2f1d"/><stop offset="1" stop-color="#2e0f0a"/></linearGradient>
    <linearGradient id="gy-pad" x1="0" x2="1"><stop offset="0" stop-color="#3a1512"/><stop offset="0.45" stop-color="#9a2f22"/><stop offset="1" stop-color="#4a1712"/></linearGradient>`;

  // Lo que se mueve va en su propia capa: así el trazo de tinta de lo demás no se recalcula en cada fotograma
  // Rayas de tinta para las sombras
  function hatch(x, y, w, h, gap, slant, op) {
    let d = '';
    for (let i = 0; i <= w; i += gap) d += `M${x + i} ${y}l${-slant} ${h}`;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.4" opacity="${op || 0.5}"/>`;
  }

  function floor() {
    let lines = '';
    for (let i = -9; i <= 9; i++) lines += `M${700 + i * 92} 548L${700 + i * 236} 756`;
    [578, 622, 684].forEach((y) => (lines += `M0 ${y}H1344`));
    return `
      <rect y="546" width="1344" height="210" fill="url(#gy-floor)"/>
      <ellipse cx="716" cy="650" rx="520" ry="120" fill="url(#gy-pool)"/>
      <path d="${lines}" stroke="#0a0908" stroke-width="3" opacity="0.65" fill="none"/>
      <path d="M0 546H1344" stroke="${INK}" stroke-width="7"/><path d="M0 534H1344" stroke="#4b4036" stroke-width="16"/><path d="M0 525H1344" stroke="${INK}" stroke-width="4"/>`;
  }

  function dumbbells() {
    let out = '';
    [[478, 5, 24], [548, 4, 30]].forEach(([y, n, r]) => {
      const step = 210 / n;
      for (let i = 0; i < n; i++) {
        const x = 62 + step * (i + 0.5);
        out += `<path d="M${x - r * 0.6} ${y - r}h${r * 1.2}l${r * 0.45} ${r * 0.8}l${-r * 0.45} ${r * 0.8}h${-r * 1.2}l${-r * 0.45} ${-r * 0.8}z" fill="url(#gy-iron)" stroke="${INK}" stroke-width="4"/><circle cx="${x}" cy="${y - r * 0.2}" r="${r * 0.28}" fill="#8b8f92" stroke="${INK}" stroke-width="2.5"/>`;
      }
      out += `<path d="M46 ${y + r * 0.62}H288v14H46z" fill="#5b5650" stroke="${INK}" stroke-width="4"/>`;
    });
    return `<ellipse cx="166" cy="640" rx="170" ry="22" fill="url(#gy-shadow)"/>
      <path d="M52 440h16v204H52zM266 440h16v204h-16z" fill="#6b655d" stroke="${INK}" stroke-width="4.500"/>${out}`;
  }

  function plate(x, h, w) {
    return `<rect x="${x}" y="${392 - h / 2}" width="${w}" height="${h}" rx="7" fill="url(#gy-iron)" stroke="${INK}" stroke-width="5"/><path d="M${x + w * 0.3} ${392 - h / 2 + 10}v${h - 20}" stroke="#8a8680" stroke-width="3" opacity="0.7"/>`;
  }

  function barbell(training) {
    return `
      <g class="gy-bar ${training ? 'on' : ''}">
        <rect x="176" y="386" width="604" height="12" rx="5" fill="url(#gy-steel)" stroke="${INK}" stroke-width="4"/>
        ${plate(246, 176, 26)}${plate(276, 138, 22)}${plate(684, 176, 26)}${plate(658, 138, 22)}
        <path d="M226 380h16v24h-16zM714 380h16v24h-16z" fill="#b9b3a6" stroke="${INK}" stroke-width="4"/>
      </g>`;
  }

  function bench() {
    return `
      <ellipse cx="478" cy="668" rx="230" ry="34" fill="url(#gy-shadow)"/>
      <path d="M352 372h26v282h-26zM578 372h26v282h-26z" fill="url(#gy-steel)" stroke="${INK}" stroke-width="5"/>
      <path d="M344 648h42v16h-42zM570 648h42v16h-42z" fill="#2c2a28" stroke="${INK}" stroke-width="4.500"/>
      <path d="M378 560H578v18H378z" fill="#7d7a74" stroke="${INK}" stroke-width="4.500"/>
      <path d="M440 640l-10 58h20l8-52zM528 640l10 58h-20l-8-52z" fill="#4b4844" stroke="${INK}" stroke-width="4.500"/>
      <path d="M446 508h70l34 138q-69 16-138 0z" fill="url(#gy-pad)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M462 516h36l14 118" fill="none" stroke="#e08a6d" stroke-width="4" opacity="0.5"/>${hatch(520, 560, 22, 70, 8, -4)}
      <path d="M412 646q69 16 138 0l2 14q-71 16-142 0z" fill="#2b0f0c" stroke="${INK}" stroke-width="5"/>
      <path d="M346 398q0 14 12 14h14q12 0 12-14M572 398q0 14 12 14h14q12 0 12-14" fill="none" stroke="${INK}" stroke-width="9"/>`;
  }

  function bag(training) {
    return `
      <ellipse cx="1046" cy="664" rx="118" ry="20" fill="url(#gy-shadow)"/>
      <g class="gy-bag ${training ? 'on' : ''}">
        <path d="M1046 128V232" stroke="${INK}" stroke-width="13"/><path d="M1046 130V232" stroke="#a7a294" stroke-width="6" stroke-dasharray="11 6"/>
        <path d="M1046 226l-52 44M1046 226l52 44M1046 226v44" stroke="${INK}" stroke-width="8"/><path d="M1046 228l-50 42M1046 228l50 42" stroke="#8d8877" stroke-width="3.500"/>
        <path d="M984 276q0-14 14-14h96q14 0 14 14v286q0 26-62 26t-62-26z" fill="url(#gy-bag)" stroke="${INK}" stroke-width="7"/>
        <path d="M984 312q62 18 124 0M984 520q62 18 124 0" fill="none" stroke="${INK}" stroke-width="5"/>
        <path d="M985 388q62 18 122 0v52q-61 18-122 0z" fill="#c9bda2" stroke="${INK}" stroke-width="5"/>
        <path d="M985 405q62 18 122 0M985 422q62 18 122 0" fill="none" stroke="#7e735b" stroke-width="3"/>
        <path d="M1000 330v44M1002 456v52" stroke="#f0a583" stroke-width="6" opacity="0.6" stroke-linecap="round"/>
        ${hatch(1076, 326, 28, 46, 8, -3)}${hatch(1076, 456, 28, 54, 8, -3)}
      </g>`;
  }

  const extras = `
    <g transform="translate(806 610)">
      <ellipse cx="34" cy="62" rx="56" ry="12" fill="url(#gy-shadow)"/>
      <path d="M14 16Q12-14 34-14T54 16" fill="none" stroke="${INK}" stroke-width="17"/><path d="M14 16Q12-14 34-14T54 16" fill="none" stroke="#5f5b56" stroke-width="8"/>
      <circle cx="34" cy="34" r="30" fill="url(#gy-iron)" stroke="${INK}" stroke-width="5.500"/><path d="M20 22q6-8 14-8" stroke="#9a958c" stroke-width="4" fill="none" stroke-linecap="round"/>
      <text x="34" y="44" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="24" fill="#d8cdb4">24</text>
    </g>
    <g transform="translate(1212 566)">
      <ellipse cx="34" cy="112" rx="72" ry="14" fill="url(#gy-shadow)"/>
      <path d="M-14 0h96v104h-96z" fill="#6d4c2b" stroke="${INK}" stroke-width="5.500"/><path d="M-14 34h96M-14 68h96" stroke="${INK}" stroke-width="4"/>${hatch(40, 4, 36, 96, 9, -3, 0.45)}
      <path d="M-20-14Q8-26 34-14T84-16L80 8Q56 18 32 8T-16 10z" fill="#d9cfb8" stroke="${INK}" stroke-width="5"/><path d="M-6-8q18-6 34 2" stroke="#8d8268" stroke-width="3" fill="none"/>
    </g>`;

  const sign = `
    <g transform="translate(96 214) rotate(-2)" opacity="0.8">
      <text font-family="Georgia,serif" font-weight="700" font-size="92" letter-spacing="6" fill="#a63524" stroke="${INK}" stroke-width="2.500">HIERRO</text>
      <path d="M4 26H376" stroke="#a63524" stroke-width="9"/>
      <text x="6" y="70" font-family="Georgia,serif" font-weight="700" font-size="29" letter-spacing="3" fill="#d8c69c">AQUÍ NO SE HABLA</text>
    </g>`;

  // training: hay alguien dándole ahora mismo
  function scene(training) {
    // El movimiento sigue por donde iba aunque se vuelva a pintar la escena
    const phase = `--gy:-${((Date.now() / 1000) % 60).toFixed(2)}s`;
    return `
      <svg class="scene-stage-img" viewBox="0 0 1344 756" preserveAspectRatio="xMidYMid slice" role="img" aria-label="El gimnasio">
        <defs>${DEFS}</defs>
        <svg width="1344" height="560" viewBox="190 0 902 376" preserveAspectRatio="none"><image href="assets/scene_piso_empty.jpg" width="1344" height="756"/></svg>
        <rect width="1344" height="560" fill="#12302f" opacity="0.24"/>
        <g filter="url(#gy-ink)">${sign}</g>
        ${floor()}
        <g filter="url(#gy-ink)">${dumbbells()}${extras}${bench()}</g>
      </svg>
      <svg class="gy-live" viewBox="0 0 1344 756" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="${phase}">${bag(training)}${barbell(training)}</svg>`;
  }

  IC.GymArt = { scene };
})(window);
