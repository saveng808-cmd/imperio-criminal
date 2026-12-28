// Imperio Criminal — ui/street.js
// La calle del barrio, encima del cuadro de los edificios (ui/hoodart.js): ventanas y tiendas que se encienden con tu respeto, el
// cartel con tu nombre, tus coches aparcados, tu gente en las esquinas, las patrullas, El Franquicias y lo que dejan las historias.
// Todo sale de cómo está la partida: aquí no se guarda nada. Los coches se recortan de los propios cuadros. Estilos, en street.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const esc = (t) => IC.View.util.esc(t);

  const W = 1344;
  const H = 756;
  const SEEN_KEY = 'ic_calle';

  // =========================================================================
  // CÓMO ESTÁ LA CALLE
  // =========================================================================
  // Lo que se nota en cada paso. La parte que hace falta es del respeto que pide el salto a la era siguiente
  const STEPS = [
    { at: 0, title: 'Una calle cualquiera' },
    { at: 0.4, title: 'Ya saben quién eres', gives: 'tu nombre en una azotea y la primera tienda abierta' },
    { at: 0.6, title: 'La calle se anima', gives: 'otra tienda y más vecinos' },
    { at: 0.85, title: 'Aquí mandas tú', gives: 'más luces y tu cartel con bombillas' },
    { at: 0.6, title: 'El barrio, de fiesta', gives: 'bombillas de lado a lado de la calle' },
    { at: 0, title: 'Tu imperio empieza aquí', gives: 'tu nombre en neón' },
  ];

  const goalOf = (state) => (IC.Road.nextEra(state) || {}).respect || 0;
  function stepOf(state) {
    const goal = goalOf(state);
    const part = goal ? (state.respect || 0) / goal : 1;
    if (state.era >= 3) return 5;
    if (state.era === 2) return part >= STEPS[4].at ? 4 : 3;
    return [3, 2, 1].find((n) => part >= STEPS[n].at) || 0;
  }
  // El respeto que falta para el paso siguiente. 0: no depende solo del respeto
  function nextAt(state, step) {
    const goal = goalOf(state);
    if (state.era === 1 && step < 3) return Math.ceil(goal * STEPS[step + 1].at);
    return state.era === 2 && step === 3 ? Math.ceil(goal * STEPS[4].at) : 0;
  }

  // Lo que hay ahora mismo en la calle
  function look(state) {
    const v = Math.floor(state.worldMinutes || 570);
    const foe = IC.Foe.view(state);
    const fest = IC.Fest.on(state, v);
    const phase = IC.State.getDayPhase(v).id;
    const step = stepOf(state);
    const cars = state.deals ? IC.Deals.ownCars(state) : [];
    return {
      step, phase,
      dark: !!fest && fest.id === 'apagon',
      party: !!fest && ['verbena', 'festival'].includes(fest.id),
      foe: foe ? (foe.beaten ? 'fuera' : foe.mood === 'final' ? 'final' : 'abierto') : '',
      cars: cars.filter((c) => !IC.Deals.inUse(state, c.id)).slice(0, SPOTS.length),
      away: cars.filter((c) => IC.Deals.inUse(state, c.id)).length,
      crew: state.henchmen.filter((h) => IC.Crew.isFree(h) && !h.guard && !h.activeRoute && !(h.work && h.work.trip)).slice(0, CREW.length),
      folk: phase === 'madrugada' ? 0 : Math.min(FOLK.length, step + (phase === 'noche' ? 0 : 1)),
      cops: state.heat >= 70 ? 2 : state.heat >= 40 ? 1 : 0,
      helados: IC.Quests.perk(state, 'helados'), sargento: IC.Quests.perk(state, 'sargento'), buzon: IC.Quests.perk(state, 'buzon'),
    };
  }

  // =========================================================================
  // LOS DIBUJOS, en las medidas del cuadro
  // =========================================================================
  const INK = '#120d0a';
  const poly = (pts, more) => `<path d="M${pts.replace(/ (?=\S)/g, 'L').replace(/^L/, '')}Z" ${more || ''}/>`;

  // Ventanas de los vecinos que se van encendiendo. low: solo con el garaje bajo, que luego las tapa
  const PANES = [
    '682,10 693,14 693,38 682,32', '68,30 79,26 79,53 68,57', '767,9 777,4 777,29 767,35', '656,1 669,6 669,30 656,24',
    '95,18 106,13 106,40 95,45', '33,440 44,446 44,477 33,471', '791,2 801,-2 801,22 791,28', '632,0 644,3 644,24 632,17',
    '42,0 52,0 52,17 42,21', '166,0 177,0 177,15 166,19', '14,0 24,0 24,27 14,30', '813,0 823,0 823,14 813,19',
  ];
  const LIT = [0, 3, 6, 9, 12, 12];
  const pane = (p) => poly(p, 'class="sr-pane"');

  // Los cuatro escaparates de la esquina de enfrente. El tercero es el que alquila El Franquicias
  const SHOPS = [
    { glass: '681,64 718,78 718,107 681,92', from: 1, floor: '690,112 722,124 706,140 668,124' },
    { glass: '606,41 640,53 640,76 606,63', from: 2, floor: '604,80 640,94 622,108 584,92' },
    { glass: '741,78 776,63 776,93 741,107', from: 4, floor: '744,122 782,104 806,120 768,138' },
    { glass: '818,46 848,33 848,62 818,74', from: 3, floor: '822,86 854,70 878,84 846,100' },
  ];
  // Con su marco y lo que se ve dentro: una balda y tres cosas
  function shop(s, foe) {
    const [a, b, c, e] = s.glass.split(' ').map((p) => p.split(',').map(Number));
    const at = (u, v) => [0, 1].map((i) => ((a[i] * (1 - u) + b[i] * u) * (1 - v) + (e[i] * (1 - u) + c[i] * u) * v).toFixed(1)).join(' ');
    const goods = [0.2, 0.48, 0.76].map((u, i) => `M${at(u - 0.07, 0.62)}L${at(u - 0.05, 0.3 + i * 0.07)}L${at(u + 0.06, 0.3 + i * 0.07)}L${at(u + 0.08, 0.62)}Z`).join('');
    return `${poly(s.floor, 'class="sr-floor"')}${poly(s.glass, `class="sr-glass ${foe ? 'foe' : ''}"`)}<path d="${goods}M${at(0, 0.62)}L${at(1, 0.62)}L${at(1, 0.68)}L${at(0, 0.68)}Z" fill="#5a3216" opacity="0.75"/><path d="M${at(0.5, 0)}L${at(0.5, 1)}" stroke="${INK}" stroke-width="1.6"/>${poly(s.glass, `fill="none" stroke="${INK}" stroke-width="1.8"`)}`;
  }

  function foeShop(kind) {
    const s = SHOPS[2];
    if (kind === 'fuera') {
      return `<g stroke="${INK}" stroke-width="1.6" stroke-linejoin="round">
        ${poly('738,84 779,66 779,73 738,91', 'fill="#8a6237"')}${poly('738,101 779,76 779,84 738,109', 'fill="#a0733f"')}
        ${poly('746,86 771,75 771,92 746,103', 'fill="#efe2bf"')}<path d="M750 92l17-8M750 98l12-5.6" stroke="#9a2416" stroke-width="2.2"/></g>`;
    }
    const stripes = [0, 1, 2, 3, 4, 5].map((i) => {
      const x = 737 + i * 8.4;
      const y = 62 - i * 3.3;
      return `<path d="M${x} ${y}l8.4 -3.3 8 16.5q-3.4 5.6 -8.4 3.3z" fill="${i % 2 ? '#ecdcb6' : '#dfa21c'}"/>`;
    });
    const balloons = kind !== 'final' ? '' : [['#e4452e', 742, 34], ['#f4b921', 752, 27], ['#fff6de', 762, 33], ['#e4452e', 792, 14], ['#f4b921', 801, 8]]
      .map(([c, x, y], i) => `<g class="sr-sway" style="--d:${i * -0.7}s"><path d="M${x} ${y + 9}L${i > 2 ? 790 : 748} ${i > 2 ? 48 : 68}" stroke="#e9dcc0" stroke-width="1" fill="none"/><ellipse cx="${x}" cy="${y}" rx="6.4" ry="8" fill="${c}" stroke="${INK}" stroke-width="1.6"/><path d="M${x - 3} ${y - 3}q1-3 3-3" stroke="#fff" stroke-width="1.4" fill="none"/></g>`).join('');
    return `${shop(s, true)}<g stroke="${INK}" stroke-width="1.5" stroke-linejoin="round">${stripes.join('')}</g>${balloons}`;
  }

  // Tu nombre en la azotea de la izquierda: de letras pintadas a neón
  function sign(state, d) {
    if (!d.step) return '';
    const kind = d.step >= 5 ? 'neon' : d.step >= 3 ? 'bulbs' : 'paint';
    const name = String(state.cartelName || 'Tu barrio').toUpperCase();
    const long = name.length > 9;
    const words = name.split(' ');
    let cut = 1; // Los nombres largos, en dos líneas parecidas
    if (long && words.length > 1) for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - name.length / 2) < Math.abs(words.slice(0, cut).join(' ').length - name.length / 2)) cut = i;
    const rows = long && words.length > 1 ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [name];
    const size = rows.length > 1 ? 23 : 33;
    const line = (t, y) => `<text x="70" y="${y}" font-size="${size}" ${t.length * size * 0.66 > 118 ? 'textLength="118" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(t)}</text>`;
    const bulbs = kind !== 'bulbs' ? '' : Array.from({ length: 13 }, (_, i) => `<circle cx="${8 + i * 10.3}" cy="5.5" r="2.4"/><circle cx="${8 + i * 10.3}" cy="54.5" r="2.4"/>`).join('');
    return `
      <g class="sr-sign ${kind} ${d.dark ? 'off' : ''}">
        <path d="M58 398V352M112 372V328M160 350V306" stroke="${INK}" stroke-width="6"/><path d="M58 398V352M112 372V328M160 350V306" stroke="#4d4138" stroke-width="2.6"/>
        <ellipse class="sr-glow" cx="112" cy="332" rx="112" ry="62"/>
        <g transform="matrix(0.94 -0.44 0 1 40 340)">
          <rect x="-5" y="4" width="140" height="60" rx="3" fill="${INK}"/><rect class="sr-board" width="140" height="60" rx="3" stroke="${INK}" stroke-width="3"/>
          ${rows.length > 1 ? line(rows[0], 27) + line(rows[1], 49) : line(rows[0], 42)}${bulbs}
        </g>
      </g>`;
  }

  // --- LOS COCHES ---
  // De qué cuadro sale cada uno, su silueta y el centro de su sitio
  const SHAPES = {
    clasico: { n: 2, at: [554, 305], d: '484,324 488,308 497,303 506,303 511,297 530,284 525,279 529,274 533,277 535,268 550,262 562,258 575,259 590,262 600,268 605,281 613,289 620,294 620,302 612,305 608,314 601,318 594,316 590,312 565,325 551,330 544,330 543,340 537,347 530,346 525,343 510,340 486,329' },
    bajo: { n: 4, at: [980, 324], d: '925,333 928,322 940,312 955,308 955,303 960,304 961,308 972,297 985,292 1000,292 999,289 1005,288 1030,295 1033,302 1036,312 1034,320 1030,322 1028,329 1022,331 1015,328 990,343 985,344 984,350 977,353 970,351 955,354 940,350 928,343' },
    furgon: { n: 2, at: [1234, 632], d: '1177,655 1180,612 1229,586 1240,587 1268,598 1273,605 1286,610 1289,622 1291,622 1290,630 1285,632 1283,640 1278,642 1270,639 1243,657 1240,666 1234,671 1229,668 1215,675 1178,658' },
  };
  // tint: el color de la chapa, encima del coche en blanco y negro
  const LOOKS = {
    utilitario: { shape: 'bajo', tint: [0.78, 0.84, 0.9] },
    familiar: { shape: 'bajo', tint: [0.66, 0.8, 0.62], size: 1.06 },
    berlina: { shape: 'clasico', tint: [1, 1.05, 1.25] },
    funebre: { shape: 'clasico', tint: [0.98, 0.84, 1.08], size: 1.12 },
    furgoneta: { shape: 'furgon', tint: [1.5, 1.42, 1.25], logo: true },
    mudanzas: { shape: 'furgon', tint: [1.75, 1.15, 0.55], logo: true, size: 1.22 },
    patrulla: { shape: 'clasico', tint: [0.7, 0.98, 1.45] },
  };
  // Dónde aparcan los tuyos. turn: mirando al otro lado
  const SPOTS = [{ at: [690, 548] }, { at: [772, 362], turn: true }, { at: [606, 420] }];
  const COPS = [{ at: [700, 222] }, { at: [468, 722] }];
  const shapes = () => Object.keys(SHAPES).map((id) => `<clipPath id="sr-${id}">${poly(SHAPES[id].d)}</clipPath>`).join('');

  function car(kind, spot, extra) {
    const k = LOOKS[kind] || LOOKS.utilitario;
    const s = SHAPES[k.shape];
    const z = k.size || 1;
    const [r, g, b] = k.tint;
    const gray = (c) => `${0.33 * c} ${0.5 * c} ${0.17 * c} 0 0`;
    const logo = k.logo ? `<g>${poly('1218,632 1256,612 1256,637 1218,658', `fill="#c9b78f" stroke="${INK}" stroke-width="1.6"`)}<path d="M1224 645l26-14M1224 651l17-9" stroke="#7a3a16" stroke-width="2.4"/></g>` : '';
    return `
      <g transform="translate(${spot.at[0]} ${spot.at[1]}) scale(${spot.turn ? -z : z} ${z}) translate(${-s.at[0]} ${-s.at[1]})">
        <ellipse cx="${s.at[0] + 4}" cy="${s.at[1] + 20}" rx="66" ry="21" transform="rotate(-24 ${s.at[0]} ${s.at[1] + 20})" fill="#000" opacity="0.42"/>
        <filter id="sr-t-${kind}" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feColorMatrix values="${gray(r)} ${gray(g)} ${gray(b)} 0 0 0 1 0"/></filter>
        <g clip-path="url(#sr-${k.shape})"><image href="${IC.HoodArt.sceneFor(s.n)}" width="${W}" height="${H}" preserveAspectRatio="none" filter="url(#sr-t-${kind})"/></g>
        <g fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round">${poly(s.d)}</g>${logo}${extra || ''}
      </g>`;
  }
  const patrol = (spot) =>
    car('patrulla', spot, `${poly('563,302 581,293 581,315 563,323', `fill="#a9b6c2" stroke="${INK}" stroke-width="1.4"`)}
      <g class="sr-siren"><circle class="red" cx="566" cy="262" r="60" fill="url(#sr-red)"/><circle class="blue" cx="576" cy="260" r="60" fill="url(#sr-blue)"/><rect x="560" y="249" width="11" height="10" rx="3" fill="#d8362a" stroke="${INK}" stroke-width="1.6"/><rect x="571" y="247" width="11" height="10" rx="3" fill="#3d8dff" stroke="${INK}" stroke-width="1.6"/></g>`);

  // --- LA GENTE ---
  const COATS = { chaval: '#33506e', jardinero: '#3a6134', conductor: '#835524', maton: '#5a2a28', quimico: '#b9b4a4', contable: '#54456a', hacker: '#2b6060' };
  const NEIGHBORS = ['#7a4a3a', '#5f6b4a', '#6d5a7a', '#a07a3a', '#4a6a7a', '#8a3f3f'];
  // De pie, unos 36 puntos de alto: lo que mide una puerta del cuadro, menos el marco
  function person(x, y, coat, o) {
    return `
      <g transform="translate(${x} ${y}) scale(0.94)"><ellipse cx="3" cy="0" rx="11" ry="3.6" fill="#000" opacity="0.5"/>
        <g class="${o.walk ? 'sr-walk' : 'sr-idle'}" style="--d:${-(x % 7)}s" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
          <path d="M-3.6-10V-1M3.6-10V-1" stroke="${INK}" stroke-width="5"/>
          <path d="M-6.6-8Q-8.8-26 0-28.5Q8.8-26 6.6-8Q0-5.4-6.6-8Z" fill="${coat}"/><path d="M1-26Q7.6-25 6.4-8.4Q4-7 1-6.9Z" fill="#000" stroke="none" opacity="0.28"/><path d="M0-26V-7M-3.6-17.5L-5-12" stroke-width="1.1"/>
          <circle cx="0" cy="-32" r="4.2" fill="${o.skin}"/>
          ${o.hat ? `<path d="M-7.4-33.2Q0-36.6 7.4-33.2L4.4-35Q3.8-40.4 0-40.2T-4.4-35Z" fill="${o.hat}"/>` : `<path d="M-4.4-32Q-5-38 0-37.6Q5-38 4.4-32Q2.6-35.2-4.4-32Z" fill="#2c1b12"/>`}
          ${o.rain ? `<path d="M7-20V-46" stroke-width="1.6"/><path d="M-8-43Q-5-55 7-55T22-43Q18-46 14.5-43.4 11-46 7-43.4 3-46-.5-43.4-4-46-8-43Z" fill="${o.rain}"/>` : ''}
        </g></g>`;
  }
  const CREW = [[648, 234], [527, 612], [812, 634], [500, 640], [842, 610]];
  const FOLK = [[652, 124], [776, 128], [628, 112], [846, 104], [500, 588], [866, 640]];
  const SKINS = ['#c4936a', '#a8714b', '#75482d', '#cfa27c'];
  const hash = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

  const DOG = `<g transform="translate(622 246)"><ellipse cx="0" cy="0" rx="11" ry="3" fill="#000" opacity="0.45"/><g stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M-6-6V-1M5-6V-1" stroke-width="3.4"/><path d="M-9-12Q0-15 6-12L9-18 12-19 13-15 17-13 15-10 9-8 7-5H-8Q-10-8-9-12Z" fill="#a8703a"/><path class="sr-tail" d="M-9-11Q-14-14-13-19" fill="none" stroke-width="2.6"/></g></g>`;
  const POST = `<g transform="translate(800 118)" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"><ellipse cx="1" cy="0" rx="10" ry="3.4" fill="#000" opacity="0.45" stroke="none"/><path d="M-7-1V-22Q-7-28 0-28T7-22V-1Z" fill="#f0b51e"/><path d="M-4-19H4" stroke-width="2.6"/></g>`;
  const CART = `<g transform="translate(722 148)" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"><ellipse cx="2" cy="0" rx="22" ry="5" fill="#000" opacity="0.45" stroke="none"/><circle cx="-10" cy="-4" r="5" fill="#3a2a20"/><circle cx="11" cy="-4" r="5" fill="#3a2a20"/><path d="M-17-20H17L14-6H-14Z" fill="#fff3df"/><path d="M-17-14H16" stroke="#e58aa5" stroke-width="3"/><path d="M0-20V-42" stroke-width="2"/><path d="M-20-37Q-14-50 0-50T20-37Q14-40 10-37 5-40 0-37-5-40-10-37-14-40-20-37Z" fill="#f29bb4"/></g>`;

  // Bombillas de farola a farola
  function garland(x1, y1, x2, y2, sag) {
    const n = 11;
    const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag * 4 * t * (1 - t)];
    const dots = Array.from({ length: n }, (_, i) => at((i + 0.5) / n)).map(([x, y], i) => `<circle class="sr-bulb" style="--d:${(i % 4) * -0.5}s;--c:${['#ffd76a', '#ff8d6a', '#9fe0a0', '#9ad0ff'][i % 4]}" cx="${x.toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="4"/>`);
    return `<path d="M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}" fill="none" stroke="${INK}" stroke-width="2.4"/>${dots.join('')}`;
  }

  const glow = (id, c) => `<radialGradient id="sr-${id}"><stop offset="0" stop-color="${c}" stop-opacity="0.55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;

  // La capa entera, para dentro del cuadro
  function layer(state) {
    const d = look(state);
    const wet = d.phase === 'noche' || d.phase === 'madrugada';
    const people = d.crew.map((h, i) => ({ x: CREW[i][0], y: CREW[i][1], svg: person(CREW[i][0], CREW[i][1], COATS[h.role] || '#4a4038', { skin: SKINS[hash(h.id) % 4], hat: '#1d1714' }) }));
    FOLK.slice(0, d.folk).forEach(([x, y], i) => people.push({ x, y, svg: person(x, y, NEIGHBORS[i], { skin: SKINS[(i + 1) % 4], walk: true, rain: wet && i % 2 === 0 ? NEIGHBORS[(i + 3) % 6] : '' }) }));
    const things = people.concat(
      d.cars.map((c, i) => ({ y: SPOTS[i].at[1] + 25, svg: car(c.kind, SPOTS[i]) })),
      COPS.slice(0, d.cops).map((s) => ({ y: s.at[1] + 25, svg: patrol(s) })),
      d.helados ? [{ y: 149, svg: CART }] : [], d.sargento ? [{ y: 246, svg: DOG }] : [], d.buzon ? [{ y: 118, svg: POST }] : []
    ).sort((a, b) => a.y - b.y); // Lo de más abajo, delante
    return `
      <defs>${shapes()}${glow('red', '#ff4a3a')}${glow('blue', '#4d8dff')}${glow('gold', '#ffab3d')}${glow('pink', '#ff4fa8')}</defs>
      <g class="sr-street">
        ${d.dark ? '' : PANES.slice(0, LIT[d.step]).map(pane).join('') + SHOPS.filter((s, i) => d.step >= s.from && !(i === 2 && d.foe)).map((s) => shop(s)).join('')}
        ${d.foe ? foeShop(d.foe) : ''}${sign(state, d)}${things.map((t) => t.svg).join('')}
        ${(d.step >= 4 || d.party) && !d.dark ? garland(634, 150, 822, 150, 14) + garland(553, 512, 774, 512, 18) : ''}
      </g>`;
  }

  // =========================================================================
  // EL BOTÓN Y LA HOJA: qué ha cambiado y por qué
  // =========================================================================
  const mark = (state) => {
    const d = look(state);
    return `${state.meta ? state.meta.id : ''}:${state.era}:${d.step}:${d.foe}`;
  };
  function seen() {
    try {
      return localStorage.getItem(SEEN_KEY) || '';
    } catch (_) {
      return '';
    }
  }
  const LAMP = (on) => `<svg class="sr-lamp ${on ? 'on' : ''}" viewBox="0 0 24 40" aria-hidden="true"><path class="halo" d="M12 0a11 11 0 1 1-.1 0z"/><path d="M12 19V37M6 38H18M8 9H16L14.5 18H9.5ZM7 9L12 4 17 9Z"/></svg>`;

  function pin(state) {
    const before = seen();
    const fresh = before !== mark(state);
    return `
      <button class="bldg-hotspot sr-pin ${fresh ? 'fresh' : ''}" style="left:51%;top:92%" data-street="open">
        <div class="bldg-pin-card"><span class="bldg-lvl-shield">${LAMP(true)}</span><span class="bldg-pin-name">La calle <small>${fresh ? (before ? 'algo ha cambiado' : 'échale un ojo') : STEPS[look(state).step].title}</small></span></div>
      </button>`;
  }

  function facts(state) {
    const d = look(state);
    const n = (k, one, many) => (k === 1 ? one : many.replace('#', k));
    return [
      d.dark ? ['luz', 'Hoy hay apagón: ni farolas ni escaparates.'] : null,
      d.step && !d.dark ? ['nombre', d.step >= 5 ? 'Tu nombre se lee en neón desde la otra punta.' : d.step >= 3 ? 'Tu nombre tiene bombillas y se ve desde lejos.' : 'Tu nombre está pintado en la azotea de la izquierda.'] : null,
      d.foe === 'abierto' ? ['toldo', 'El toldo amarillo es de El Franquicias. Se quitará si le ganas.'] : d.foe === 'final' ? ['toldo', 'Globos en el toldo amarillo: El Franquicias ya inaugura.'] : d.foe === 'fuera' ? ['toldo', 'El Franquicias ha echado el cierre y ha dejado el local con tablas.'] : null,
      d.cars.length ? ['coche', n(d.cars.length, 'Tu coche está aparcado en la calle.', 'Tus # coches están aparcados en la calle.')] : null,
      d.away ? ['coche', n(d.away, 'Tienes un coche de viaje.', 'Tienes # coches de viaje.')] : null,
      d.crew.length ? ['gente', 'Los del sombrero son de tu banda y están libres.'] : null,
      d.cops ? ['poli', d.cops > 1 ? 'Dos patrullas aparcadas: hay demasiado calor. Baja el ritmo.' : 'Una patrulla da vueltas por el calor que llevas encima.'] : null,
      d.party || d.step >= 4 ? ['fiesta', d.party ? 'Hoy hay fiesta y han colgado bombillas.' : 'Los vecinos han colgado bombillas y ya no las quitan.'] : null,
      d.helados ? ['helado', 'El carrito rosa es de Renata. Una parte es tuya.'] : null,
      d.sargento ? ['perro', 'Sargento vigila en la esquina de tu local.'] : null,
      d.buzon ? ['buzon', 'En el buzón amarillo reparte Dolores.'] : null,
    ].filter(Boolean);
  }

  const ICONS = {
    luz: '<path d="M14 3 6 14h6l-2 8 9-12h-6z"/>', nombre: '<path d="M3 5h18v10H3zM7 15v6M17 15v6M7 10h10"/>', toldo: '<path d="M4 4h16l2 7H2zM8 4l-1 7M16 4l1 7M5 11v10h14V11"/>',
    coche: '<path d="M3 16v-4l3-1 2-4h8l2 4 3 1v4zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>', gente: '<path d="M4 8h16M7 8l1-5h8l1 5M8 9a4 4 0 0 0 8 0M4 21c1-5 4-7 8-7s7 2 8 7"/>',
    poli: '<path d="M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z"/>', fiesta: '<path d="M2 5q10 8 20 0M7 8v5M12 9v6M17 8v5"/>', helado: '<path d="M7 10a5 5 0 1 1 10 0zM7 10l5 12 5-12"/>',
    perro: '<path d="M4 11h9l4-6 1 4 4 2-3 4-3 1v5M4 11v10M10 21v-5"/>', buzon: '<path d="M6 21V8a6 6 0 0 1 12 0v13zM9 10h6"/>',
  };

  let app = null; // { state }
  const box = () => document.getElementById('modal-street');

  function sheet(state) {
    const step = stepOf(state);
    const need = nextAt(state, step);
    const list = facts(state);
    const next = need
      ? `Con ${need} de respeto: ${STEPS[step + 1].gives}. <b>Tienes ${Math.floor(state.respect)}.</b>`
      : step < 5 ? `En la era siguiente: ${STEPS[step + 1].gives}.` : 'Ya no le cabe una luz más.';
    return `
      <header class="sr-head"><h2 id="sr-title">${STEPS[step].title}</h2><button class="sr-x" data-street="close" aria-label="Cerrar">✕</button></header>
      <div class="sr-lamps" role="img" aria-label="${step} de 5 farolas encendidas">${[1, 2, 3, 4, 5].map((i) => LAMP(i <= step)).join('')}</div>
      <p class="sr-next">${next}</p>
      ${list.length ? `<ul class="sr-list">${list.map(([k, t]) => `<li><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${t}</span></li>`).join('')}</ul>` : ''}`;
  }
  function open() {
    try {
      localStorage.setItem(SEEN_KEY, mark(app.state()));
    } catch (_) {}
    box().classList.remove('hidden');
    refresh();
    document.querySelectorAll('.sr-pin').forEach((b) => b.classList.remove('fresh'));
  }
  const isOpen = () => !!box() && !box().classList.contains('hidden');
  const close = () => box() && box().classList.add('hidden');
  function refresh() {
    if (isOpen()) IC.Paint.into(box().firstElementChild, sheet(app.state()), true);
  }

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', (e) => {
      if (e.target === box()) return close();
      const btn = e.target.closest('[data-street]');
      if (!btn) return;
      if (IC.FX) IC.FX.playSfx('click');
      if (btn.dataset.street === 'open') open();
      else close();
    });
  }

  IC.StreetUI = { init, layer, pin, look, facts, stepOf, nextAt, refresh, close };
})(window);
