// Imperio Criminal — ui/portraits.js
// Generador determinista de retratos cómic-noir estilizados (GTA Chinatown Wars x Disco Elysium).
// Cada personaje (clientes, proveedores, contactos del submundo, referidos y trampas) obtiene un rostro,
// ropa, iluminación rim-light y perfil de voz Animalese únicos.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  let uidCounter = 0;

  function hashSeed(str) {
    const s = String(str || 'npc');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeRng(seedStr) {
    let a = hashSeed(seedStr) || 1337;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  const SKIN_TONES = [
    { base: '#f0c9ab', mid: '#d8a682', shadow: '#a97452', line: '#5f3720', hi: '#ffe3cb' },
    { base: '#e2b28b', mid: '#c48d65', shadow: '#945f3c', line: '#522e17', hi: '#f7d1b2' },
    { base: '#d1976d', mid: '#b0744c', shadow: '#7f4b2a', line: '#452410', hi: '#e8b690' },
    { base: '#b5784f', mid: '#925835', shadow: '#65381d', line: '#361909', hi: '#ce956e' },
    { base: '#8c5536', mid: '#6d3e23', shadow: '#492512', line: '#261106', hi: '#a97152' },
    { base: '#f5d4bc', mid: '#ddb295', shadow: '#b38568', line: '#68432d', hi: '#ffebdc' },
  ];

  const HAIR_PALETTES = [
    { main: '#18161a', hi: '#3a3542', dark: '#0c0b0d' },
    { main: '#2c1e16', hi: '#593d2d', dark: '#170f0a' },
    { main: '#4a2f1d', hi: '#7c5337', dark: '#29190e' },
    { main: '#7a5229', hi: '#b48248', dark: '#472e14' },
    { main: '#c59945', hi: '#ecd07a', dark: '#7c5d22' },
    { main: '#646973', hi: '#9ba2b0', dark: '#383b42' },
    { main: '#5e1d20', hi: '#9b363c', dark: '#330d0f' },
    { main: '#1c2b3a', hi: '#3c5b78', dark: '#0d151d' },
  ];

  const EYE_COLORS = ['#3b2416', '#5c3c1e', '#2e5938', '#2a4f6e', '#6e5a28', '#444b54'];

  const OUTFITS = [
    { style: 'leather', coat: '#1e1c20', coatHi: '#39343d', shirt: '#a8342e', accent: '#c9a252' },
    { style: 'hoodie', coat: '#242c38', coatHi: '#3d4c61', shirt: '#171c24', accent: '#94a3b8' },
    { style: 'track', coat: '#1a2d28', coatHi: '#2f5248', shirt: '#e2d9c8', accent: '#4ade80' },
    { style: 'jacket', coat: '#33241c', coatHi: '#543c2f', shirt: '#cbbba4', accent: '#d97706' },
    { style: 'suit', coat: '#1b1d24', coatHi: '#313542', shirt: '#e6e0d4', accent: '#991b1b' },
    { style: 'hoodie', coat: '#321c24', coatHi: '#542d3b', shirt: '#1a0f13', accent: '#f472b6' },
    { style: 'leather', coat: '#222620', coatHi: '#3c4538', shirt: '#b8862d', accent: '#fde047' },
  ];

  const BACKDROPS = [
    { top: '#2b2015', bot: '#120e0b', rim: '#f59e0b' },
    { top: '#142634', bot: '#0a1118', rim: '#38bdf8' },
    { top: '#311519', bot: '#14090b', rim: '#ef4444' },
    { top: '#172b23', bot: '#0a1410', rim: '#34d399' },
    { top: '#281833', bot: '#110a17', rim: '#c084fc' },
    { top: '#2b2318', bot: '#12100d', rim: '#fbbf24' },
  ];

  // Presets icónicos hechos a mano para los personajes clave
  const PRESETS = {
    tuerto: {
      backdrop: { top: '#382412', bot: '#120c07', rim: '#f59e0b' },
      skin: SKIN_TONES[2],
      hairPal: { main: '#383431', hi: '#6e6761', dark: '#1a1816' },
      eyeColor: '#5c3c1e',
      outfit: { style: 'suit', coat: '#201c19', coatHi: '#3b332d', shirt: '#a87732', accent: '#d97706' },
      faceShape: 'square',
      hat: 'fedora',
      hair: 'short',
      eyepatch: true,
      beard: 'stubble',
      scar: true,
      glasses: 'none',
      chain: false,
      earring: false,
      cig: true,
      female: false,
      voicePitch: 94,
      voiceWave: 'sawtooth',
    },
    puerto: {
      backdrop: { top: '#122938', bot: '#09121a', rim: '#38bdf8' },
      skin: SKIN_TONES[0],
      hairPal: { main: '#1e1614', hi: '#47342f', dark: '#0d0908' },
      eyeColor: '#2a4f6e',
      outfit: { style: 'jacket', coat: '#192d42', coatHi: '#2f4e6e', shirt: '#d8e0e8', accent: '#38bdf8' },
      faceShape: 'angular',
      hat: 'beanie',
      hair: 'bob',
      eyepatch: false,
      beard: 'none',
      scar: true,
      glasses: 'none',
      chain: false,
      earring: true,
      cig: false,
      female: true,
      voicePitch: 198,
      voiceWave: 'triangle',
    },
    perros: {
      backdrop: { top: '#3a1416', bot: '#140809', rim: '#ef4444' },
      skin: SKIN_TONES[2],
      hairPal: HAIR_PALETTES[0],
      eyeColor: '#3b2416',
      outfit: { style: 'leather', coat: '#1c181a', coatHi: '#3b3035', shirt: '#8f1d22', accent: '#facc15' },
      faceShape: 'square',
      hat: 'none',
      hair: 'buzz',
      eyepatch: false,
      beard: 'goatee',
      scar: true,
      glasses: 'aviator',
      chain: true,
      earring: true,
      cig: false,
      female: false,
      voicePitch: 108,
      voiceWave: 'square',
    },
    javi_bmx: {
      backdrop: { top: '#182b33', bot: '#0c1317', rim: '#38bdf8' },
      skin: SKIN_TONES[5],
      hairPal: HAIR_PALETTES[2],
      eyeColor: '#2e5938',
      outfit: { style: 'hoodie', coat: '#24303f', coatHi: '#3d516b', shirt: '#151b24', accent: '#38bdf8' },
      faceShape: 'lean',
      hat: 'beanie',
      hair: 'messy',
      eyepatch: false,
      beard: 'none',
      scar: false,
      glasses: 'none',
      chain: false,
      earring: false,
      cig: false,
      female: false,
      voicePitch: 152,
      voiceWave: 'triangle',
    },
    carla_bar: {
      backdrop: { top: '#331a28', bot: '#140b10', rim: '#f472b6' },
      skin: SKIN_TONES[1],
      hairPal: HAIR_PALETTES[1],
      eyeColor: '#5c3c1e',
      outfit: { style: 'leather', coat: '#241b20', coatHi: '#42303a', shirt: '#9f2d4d', accent: '#facc15' },
      faceShape: 'oval',
      hat: 'none',
      hair: 'long_wavy',
      eyepatch: false,
      beard: 'none',
      scar: false,
      glasses: 'none',
      chain: true,
      earring: true,
      cig: false,
      female: true,
      voicePitch: 212,
      voiceWave: 'triangle',
    },
    dani_flaco: {
      backdrop: { top: '#2b2416', bot: '#12100a', rim: '#facc15' },
      skin: SKIN_TONES[3],
      hairPal: HAIR_PALETTES[4],
      eyeColor: '#3b2416',
      outfit: { style: 'track', coat: '#1e2736', coatHi: '#34445e', shirt: '#d4c8b4', accent: '#facc15' },
      faceShape: 'lean',
      hat: 'none',
      hair: 'undercut',
      eyepatch: false,
      beard: 'stubble',
      scar: false,
      glasses: 'shades',
      chain: true,
      earring: true,
      cig: false,
      female: false,
      voicePitch: 144,
      voiceWave: 'triangle',
    },
    ruben_taller: {
      backdrop: { top: '#2b1e16', bot: '#120d0a', rim: '#f97316' },
      skin: SKIN_TONES[1],
      hairPal: HAIR_PALETTES[1],
      eyeColor: '#3b2416',
      outfit: { style: 'jacket', coat: '#2d241f', coatHi: '#4d3e36', shirt: '#853226', accent: '#f97316' },
      faceShape: 'angular',
      hat: 'none',
      hair: 'spiky',
      eyepatch: false,
      beard: 'stubble',
      scar: true,
      glasses: 'none',
      chain: false,
      earring: false,
      cig: false,
      female: false,
      voicePitch: 122,
      voiceWave: 'sawtooth',
    },
    beto_desguace: {
      backdrop: { top: '#331d14', bot: '#120a07', rim: '#f97316' },
      skin: SKIN_TONES[2],
      hairPal: HAIR_PALETTES[5],
      eyeColor: '#444b54',
      outfit: { style: 'jacket', coat: '#26231e', coatHi: '#423c33', shirt: '#3a342e', accent: '#f97316' },
      faceShape: 'square',
      hat: 'cap',
      hair: 'buzz',
      eyepatch: false,
      beard: 'full',
      scar: true,
      glasses: 'none',
      chain: false,
      earring: false,
      cig: true,
      female: false,
      voicePitch: 92,
      voiceWave: 'sawtooth',
    },
    miki_cerrajero: {
      backdrop: { top: '#1d1b2e', bot: '#0b0a12', rim: '#a78bfa' },
      skin: SKIN_TONES[0],
      hairPal: HAIR_PALETTES[0],
      eyeColor: '#444b54',
      outfit: { style: 'suit', coat: '#141418', coatHi: '#2a2a33', shirt: '#1e1e24', accent: '#a78bfa' },
      faceShape: 'lean',
      hat: 'none',
      hair: 'slick',
      eyepatch: false,
      beard: 'goatee',
      scar: false,
      glasses: 'round',
      chain: false,
      earring: true,
      cig: false,
      female: false,
      voicePitch: 132,
      voiceWave: 'triangle',
    },
    vero_quimica: {
      backdrop: { top: '#241638', bot: '#0e0817', rim: '#c084fc' },
      skin: SKIN_TONES[5],
      hairPal: HAIR_PALETTES[6],
      eyeColor: '#2e5938',
      outfit: { style: 'hoodie', coat: '#211c2b', coatHi: '#3d3352', shirt: '#14111a', accent: '#c084fc' },
      faceShape: 'angular',
      hat: 'none',
      hair: 'bob',
      eyepatch: false,
      beard: 'none',
      scar: false,
      glasses: 'round',
      chain: false,
      earring: true,
      cig: false,
      female: true,
      voicePitch: 208,
      voiceWave: 'triangle',
    },
    nico_growshop: {
      backdrop: { top: '#132e22', bot: '#09140f', rim: '#4ade80' },
      skin: SKIN_TONES[1],
      hairPal: HAIR_PALETTES[2],
      eyeColor: '#2e5938',
      outfit: { style: 'hoodie', coat: '#1b3528', coatHi: '#2d5742', shirt: '#13241c', accent: '#4ade80' },
      faceShape: 'oval',
      hat: 'beanie',
      hair: 'messy',
      eyepatch: false,
      beard: 'goatee',
      scar: false,
      glasses: 'round',
      chain: false,
      earring: true,
      cig: false,
      female: false,
      voicePitch: 146,
      voiceWave: 'triangle',
    },
    sandro_guante: {
      backdrop: { top: '#36131a', bot: '#120709', rim: '#f43f5e' },
      skin: SKIN_TONES[1],
      hairPal: HAIR_PALETTES[0],
      eyeColor: '#3b2416',
      outfit: { style: 'suit', coat: '#18161a', coatHi: '#332e38', shirt: '#efe9dc', accent: '#dc2626' },
      faceShape: 'angular',
      hat: 'none',
      hair: 'slick',
      eyepatch: false,
      beard: 'mustache',
      scar: false,
      glasses: 'aviator',
      chain: true,
      earring: false,
      cig: true,
      female: false,
      voicePitch: 104,
      voiceWave: 'sawtooth',
    },
  };

  function isLikelyFemale(seedStr, nameHint) {
    const def = IC.Catalog && IC.Catalog.getClientDef ? IC.Catalog.getClientDef(String(seedStr || '')) : null;
    if (def && typeof def.female === 'boolean') return def.female;
    const txt = `${seedStr || ''} ${nameHint || ''}`.toLowerCase();
    return /(carla|marga|sof[ií]a|sonia|vero|valeria|nadia|elena|luc[ií]a|laura|ana|mar[ií]a|clara|paula)/.test(txt);
  }

  function getCharacterTraits(seedStr, nameHint) {
    const key = String(seedStr || 'npc').toLowerCase();
    if (PRESETS[key]) return PRESETS[key];

    const rng = makeRng(key);
    const female = isLikelyFemale(key, nameHint);
    const skin = pick(rng, SKIN_TONES);
    const hairPal = pick(rng, HAIR_PALETTES);
    const eyeColor = pick(rng, EYE_COLORS);
    const outfit = pick(rng, OUTFITS);
    const backdrop = pick(rng, BACKDROPS);
    const faceShape = female ? pick(rng, ['oval', 'angular']) : pick(rng, ['angular', 'square', 'lean', 'oval']);

    const hatRoll = rng();
    const hat =
      hatRoll < 0.14 ? 'beanie' : hatRoll < 0.25 ? 'cap' : hatRoll < 0.34 ? 'hoodie' : hatRoll < 0.4 ? 'fedora' : 'none';
    const hair = female
      ? pick(rng, ['bob', 'long_wavy', 'ponytail'])
      : pick(rng, ['buzz', 'short', 'spiky', 'slick', 'undercut', 'messy']);
    const beard = female ? 'none' : pick(rng, ['none', 'none', 'stubble', 'goatee', 'mustache', 'full']);
    const glassesRoll = rng();
    const glasses = glassesRoll < 0.14 ? 'aviator' : glassesRoll < 0.24 ? 'shades' : glassesRoll < 0.35 ? 'round' : 'none';
    const scar = rng() < 0.2;
    const chain = rng() < 0.28;
    const earring = female ? rng() < 0.65 : rng() < 0.22;
    const cig = !female && rng() < 0.16;

    const voicePitch = female ? Math.round(182 + rng() * 64) : Math.round(94 + rng() * 62);
    const voiceWave = pick(rng, ['triangle', 'sawtooth', 'square']);

    return {
      backdrop,
      skin,
      hairPal,
      eyeColor,
      outfit,
      faceShape,
      hat,
      hair,
      eyepatch: false,
      beard,
      scar,
      glasses,
      chain,
      earring,
      cig,
      female,
      voicePitch,
      voiceWave,
    };
  }

  function getVoiceProfile(seedStr, nameHint) {
    const t = getCharacterTraits(seedStr, nameHint);
    return {
      pitch: t.voicePitch || 130,
      wave: t.voiceWave || 'triangle',
    };
  }

  function renderPortraitSvg(seedStr, opts) {
    const o = opts || {};
    const size = o.size || 64;
    const mood = o.mood || 'neutral'; // neutral | happy | angry | suspicious
    const talking = !!o.talking;
    const cls = o.className || '';
    const t = getCharacterTraits(seedStr, o.name);
    const uid = `p${hashSeed(seedStr).toString(36)}_${++uidCounter}`;

    // Forma de mandíbula y rostro (4 arquetipos reales, nada de óvalos genéricos)
    const facePaths = {
      square: 'M 28 36 Q 28 19 50 19 Q 72 19 72 36 L 71 58 L 65 72 Q 58 78 50 78 Q 42 78 35 72 L 29 58 Z',
      angular: 'M 28 36 Q 29 19 50 19 Q 71 19 72 36 L 70 55 L 62 71 Q 55 78 50 78 Q 45 78 38 71 L 30 55 Z',
      lean: 'M 30 37 Q 31 20 50 20 Q 69 20 70 37 L 68 57 L 60 72 Q 55 78 50 78 Q 45 78 40 72 L 32 57 Z',
      oval: 'M 29 37 Q 30 20 50 20 Q 70 20 71 37 Q 71 58 63 70 Q 57 77 50 77 Q 43 77 37 70 Q 29 58 29 37 Z',
    };
    const facePath = facePaths[t.faceShape] || facePaths.angular;

    // Pelo trasero con capas
    let backHairSvg = '';
    if (t.hair === 'long_wavy') {
      backHairSvg = `
        <path d="M 22 36 Q 18 62 24 94 L 76 94 Q 82 62 78 36 Q 74 14 50 14 Q 26 14 22 36 Z" fill="${t.hairPal.dark}" stroke="#09090b" stroke-width="2.2"/>
        <path d="M 24 44 Q 21 68 27 88" fill="none" stroke="${t.hairPal.hi}" stroke-width="2" opacity="0.45" stroke-linecap="round"/>
        <path d="M 76 44 Q 79 68 73 88" fill="none" stroke="${t.hairPal.hi}" stroke-width="2" opacity="0.35" stroke-linecap="round"/>
      `;
    } else if (t.hair === 'bob') {
      backHairSvg = `
        <path d="M 22 36 Q 20 62 28 74 L 72 74 Q 80 62 78 36 Q 75 15 50 15 Q 25 15 22 36 Z" fill="${t.hairPal.dark}" stroke="#09090b" stroke-width="2.2"/>
      `;
    } else if (t.hair === 'ponytail') {
      backHairSvg = `
        <path d="M 67 28 Q 88 34 84 74 Q 76 70 74 52 Q 72 42 66 36 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="2.1"/>
        <path d="M 73 35 Q 82 44 80 64" fill="none" stroke="${t.hairPal.hi}" stroke-width="1.8" opacity="0.55" stroke-linecap="round"/>
      `;
    }

    // Capucha trasera si lleva hoodie
    const hoodieBack =
      t.hat === 'hoodie'
        ? `<path d="M 16 44 Q 18 11 50 10 Q 82 11 84 44 L 88 98 L 12 98 Z" fill="${t.outfit.coat}" stroke="#09090b" stroke-width="2.4"/>
           <path d="M 22 44 Q 24 18 50 16 Q 76 18 78 44" fill="none" stroke="${t.outfit.coatHi}" stroke-width="2.2" opacity="0.7"/>`
        : '';

    // Ropa detallada (solapas de cuero, cuello de traje, cordones de sudadera, rayas deportivas)
    const out = t.outfit;
    let outfitSvg = `
      <path d="M 6 102 L 13 82 Q 28 74 50 75 Q 72 74 87 82 L 94 102 Z" fill="${out.coat}" stroke="#09090b" stroke-width="2.4"/>
      <path d="M 14 83 Q 24 77 35 77 L 31 102 L 8 102 Z" fill="${out.coatHi}" opacity="0.45"/>
      <path d="M 37 76 L 50 96 L 63 76 Z" fill="${out.shirt}" stroke="#09090b" stroke-width="1.6"/>
    `;
    if (out.style === 'leather') {
      outfitSvg += `
        <path d="M 35 75 L 44 96 L 28 91 L 26 80 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="1.7"/>
        <path d="M 65 75 L 56 96 L 72 91 L 74 80 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="1.7"/>
        <circle cx="32" cy="83" r="1.2" fill="#d4d4d8"/><circle cx="68" cy="83" r="1.2" fill="#d4d4d8"/>
      `;
    } else if (out.style === 'suit') {
      outfitSvg += `
        <path d="M 36 75 L 47 98 L 32 95 L 29 79 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="1.6"/>
        <path d="M 64 75 L 53 98 L 68 95 L 71 79 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="1.6"/>
        <path d="M 48 83 L 52 83 L 53 98 L 47 98 Z" fill="${out.accent}" stroke="#09090b" stroke-width="1.2"/>
      `;
    } else if (out.style === 'hoodie') {
      outfitSvg += `
        <path d="M 35 77 Q 50 85 65 77" fill="none" stroke="${out.coatHi}" stroke-width="3" stroke-linecap="round"/>
        <line x1="43" y1="81" x2="42" y2="96" stroke="${out.accent}" stroke-width="1.7" stroke-linecap="round"/>
        <line x1="57" y1="81" x2="58" y2="96" stroke="${out.accent}" stroke-width="1.7" stroke-linecap="round"/>
      `;
    } else if (out.style === 'track') {
      outfitSvg += `
        <line x1="16" y1="82" x2="11" y2="100" stroke="${out.accent}" stroke-width="2.2" opacity="0.85"/>
        <line x1="21" y1="80" x2="16" y2="100" stroke="${out.accent}" stroke-width="1.6" opacity="0.65"/>
        <line x1="84" y1="82" x2="89" y2="100" stroke="${out.accent}" stroke-width="2.2" opacity="0.85"/>
        <line x1="79" y1="80" x2="84" y2="100" stroke="${out.accent}" stroke-width="1.6" opacity="0.65"/>
      `;
    } else {
      outfitSvg += `
        <path d="M 35 76 L 45 92 L 32 87 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="1.5"/>
        <path d="M 65 76 L 55 92 L 68 87 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="1.5"/>
      `;
    }

    // Cadena cubana de oro
    const chainSvg = t.chain
      ? `<path d="M 37 80 Q 50 93 63 80" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
         <path d="M 37 80 Q 50 93 63 80" fill="none" stroke="#facc15" stroke-width="2.4" stroke-dasharray="3.2 1.6" stroke-linecap="round"/>`
      : '';

    // Pendientes
    const earringSvg = t.earring
      ? t.female
        ? `<circle cx="27" cy="56" r="3" fill="none" stroke="#facc15" stroke-width="1.5"/>
           <circle cx="73" cy="56" r="3" fill="none" stroke="#facc15" stroke-width="1.5"/>`
        : `<circle cx="28" cy="55" r="1.7" fill="#facc15" stroke="#09090b" stroke-width="0.7"/>`
      : '';

    // Expresión de cejas y párpados según estado de ánimo
    let browL = 'M 33 40 Q 39 38 45 40.5';
    let browR = 'M 55 40.5 Q 61 38 67 40';
    let lidOffset = 0;
    if (mood === 'angry') {
      browL = 'M 32 37.5 L 45.5 42.5';
      browR = 'M 68 37.5 L 54.5 42.5';
      lidOffset = 1.6;
    } else if (mood === 'suspicious') {
      browL = 'M 33 41.5 Q 39 40 45 41';
      browR = 'M 55 39 Q 61 36.5 67 39.5';
      lidOffset = 1.4;
    } else if (mood === 'happy') {
      browL = 'M 33 38.5 Q 39 35.5 45 38.5';
      browR = 'M 55 38.5 Q 61 35.5 67 38.5';
    }

    // Ojos expresivos con iris, pupila, brillo especular y párpado estilizado
    const lashW = t.female ? 2.1 : 1.7;
    const eyesSvg = `
      <!-- Ojo izquierdo -->
      <path d="M 34.5 46.5 Q 40 42.5 45.5 46.5 Q 40 49.8 34.5 46.5 Z" fill="#f6f2ea" stroke="#0c0b0d" stroke-width="1.2"/>
      <circle cx="40.3" cy="46.4" r="2.5" fill="${t.eyeColor}"/>
      <circle cx="40.3" cy="46.4" r="1.2" fill="#09090b"/>
      <circle cx="39.3" cy="45.3" r="0.85" fill="#ffffff"/>
      <path d="M 33.8 ${46 + lidOffset * 0.4} Q 40 ${41.8 + lidOffset} 46 ${46 + lidOffset * 0.3}" fill="none" stroke="#0c0b0d" stroke-width="${lashW}" stroke-linecap="round"/>
      ${t.female ? `<path d="M 34 45.8 L 31.8 44.3" stroke="#0c0b0d" stroke-width="1.5" stroke-linecap="round"/>` : ''}

      <!-- Ojo derecho -->
      <path d="M 54.5 46.5 Q 60 42.5 65.5 46.5 Q 60 49.8 54.5 46.5 Z" fill="#f6f2ea" stroke="#0c0b0d" stroke-width="1.2"/>
      <circle cx="59.7" cy="46.4" r="2.5" fill="${t.eyeColor}"/>
      <circle cx="59.7" cy="46.4" r="1.2" fill="#09090b"/>
      <circle cx="58.7" cy="45.3" r="0.85" fill="#ffffff"/>
      <path d="M 54 ${46 + lidOffset * 0.3} Q 60 ${41.8 + lidOffset} 66.2 ${46 + lidOffset * 0.4}" fill="none" stroke="#0c0b0d" stroke-width="${lashW}" stroke-linecap="round"/>
      ${t.female ? `<path d="M 66 45.8 L 68.2 44.3" stroke="#0c0b0d" stroke-width="1.5" stroke-linecap="round"/>` : ''}
    `;

    // Barba estilizada
    let beardSvg = '';
    if (t.beard === 'stubble') {
      beardSvg = `<path d="M 31 58 Q 33 76 50 78 Q 67 76 69 58 Q 62 70 50 71 Q 38 70 31 58 Z" fill="#181412" opacity="0.24"/>`;
    } else if (t.beard === 'goatee') {
      beardSvg = `
        <path d="M 41 62 Q 50 59.5 59 62 Q 55 64 50 63 Q 45 64 41 62 Z" fill="${t.hairPal.main}"/>
        <path d="M 42 69 Q 50 79 58 69 L 56 76 Q 50 80 44 76 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="1.1"/>
      `;
    } else if (t.beard === 'mustache') {
      beardSvg = `<path d="M 40 62.5 Q 45 59 50 61 Q 55 59 60 62.5 Q 55 64.5 50 62.8 Q 45 64.5 40 62.5 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="1"/>`;
    } else if (t.beard === 'full') {
      beardSvg = `
        <path d="M 30 55 Q 31 76 50 80 Q 69 76 70 55 L 66 57 Q 63 67 50 68 Q 37 67 34 57 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="1.5"/>
        <path d="M 40 61.5 Q 50 59 60 61.5 L 58 64.5 Q 50 63 42 64.5 Z" fill="${t.hairPal.dark}"/>
      `;
    }

    // Boca cerrada expresiva + boca animada hablando
    const lipTone = t.female ? '#a44a50' : t.skin.line;
    let mouthClosed = `<path d="M 43 65.5 Q 50 67.2 57 65.2" fill="none" stroke="${lipTone}" stroke-width="2.1" stroke-linecap="round"/>
                       <path d="M 46 68 Q 50 69.2 54 68" fill="none" stroke="${t.skin.shadow}" stroke-width="1.3" stroke-linecap="round"/>`;
    if (mood === 'happy') {
      mouthClosed = `<path d="M 41.5 64 Q 50 71 58.5 64 Q 50 66.5 41.5 64 Z" fill="#f5efe6" stroke="#24110b" stroke-width="1.5"/>`;
    } else if (mood === 'angry') {
      mouthClosed = `<path d="M 42.5 67.5 Q 50 63.5 57.5 67.5" fill="none" stroke="#24110b" stroke-width="2.3" stroke-linecap="round"/>`;
    } else if (mood === 'suspicious') {
      mouthClosed = `<path d="M 43 66.5 L 56.5 64.2" fill="none" stroke="${lipTone}" stroke-width="2.1" stroke-linecap="round"/>`;
    }

    // Cigarrillo con voluta de humo
    const cigSvg = t.cig
      ? `<g class="sprite-cig">
           <path d="M 55 66 L 69 69 L 68.4 71.5 L 54.5 68.2 Z" fill="#efe9dc" stroke="#09090b" stroke-width="1"/>
           <rect x="67.5" y="69" width="2.5" height="2.4" rx="0.5" fill="#f97316" transform="rotate(12 68 70)"/>
           <path d="M 70 67 Q 74 61 71 55 Q 69 50 74 45" fill="none" stroke="rgba(226,232,240,0.45)" stroke-width="1.6" stroke-linecap="round"/>
         </g>`
      : '';

    // Cicatriz
    const scarSvg = t.scar
      ? `<path d="M 60 51 L 66 60 M 61.5 54.5 L 64.5 53.5 M 63 57.5 L 66 56.5" stroke="#8c2f2f" stroke-width="1.3" stroke-linecap="round"/>`
      : '';

    // Gafas / parche con reflejos diagonales
    let eyewearSvg = '';
    if (t.eyepatch) {
      eyewearSvg = `
        <line x1="27" y1="35" x2="73" y2="48" stroke="#09090b" stroke-width="2.5"/>
        <path d="M 32.5 41.5 Q 40 39.5 46.5 43 L 45.2 52 Q 39 55 33.5 50.5 Z" fill="#161414" stroke="#050506" stroke-width="1.8"/>
        <path d="M 35 43.5 L 43 45" stroke="rgba(255,255,255,0.22)" stroke-width="1.3" stroke-linecap="round"/>
      `;
    } else if (t.glasses === 'aviator') {
      eyewearSvg = `
        <path d="M 31 42.5 Q 39 41 47.5 43.5 L 46.2 51.2 Q 39 54 32.5 50.5 Z" fill="url(#${uid}_lens)" stroke="#eab308" stroke-width="1.4"/>
        <path d="M 69 42.5 Q 61 41 52.5 43.5 L 53.8 51.2 Q 61 54 67.5 50.5 Z" fill="url(#${uid}_lens)" stroke="#eab308" stroke-width="1.4"/>
        <line x1="47.2" y1="43.8" x2="52.8" y2="43.8" stroke="#eab308" stroke-width="1.6"/>
        <line x1="34" y1="44" x2="38" y2="50" stroke="rgba(255,255,255,0.32)" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="56" y1="44" x2="60" y2="50" stroke="rgba(255,255,255,0.32)" stroke-width="1.5" stroke-linecap="round"/>
      `;
    } else if (t.glasses === 'shades') {
      eyewearSvg = `
        <rect x="31" y="41.8" width="16.5" height="9.2" rx="2.5" fill="url(#${uid}_lens)" stroke="#d4af37" stroke-width="1.4"/>
        <rect x="52.5" y="41.8" width="16.5" height="9.2" rx="2.5" fill="url(#${uid}_lens)" stroke="#d4af37" stroke-width="1.4"/>
        <line x1="47.5" y1="45" x2="52.5" y2="45" stroke="#d4af37" stroke-width="1.8"/>
        <line x1="33.5" y1="43.5" x2="38" y2="49.5" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="55" y1="43.5" x2="59.5" y2="49.5" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-linecap="round"/>
      `;
    } else if (t.glasses === 'round') {
      eyewearSvg = `
        <circle cx="40" cy="46.2" r="6.8" fill="rgba(167,139,250,0.14)" stroke="#e2d5be" stroke-width="1.5"/>
        <circle cx="60" cy="46.2" r="6.8" fill="rgba(167,139,250,0.14)" stroke="#e2d5be" stroke-width="1.5"/>
        <line x1="46.8" y1="46.2" x2="53.2" y2="46.2" stroke="#e2d5be" stroke-width="1.5"/>
        <path d="M 35.5 43.2 Q 37.5 41.8 40 42.2" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M 55.5 43.2 Q 57.5 41.8 60 42.2" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="1.2" stroke-linecap="round"/>
      `;
    }

    // Pelo frontal detallado o sombrero con volumen, brillos y sombra proyectada
    let topHeadSvg = '';
    if (t.hat === 'fedora') {
      topHeadSvg = `
        <path d="M 28 33 Q 50 38 72 33 L 71 39 Q 50 43 29 39 Z" fill="#09090b" opacity="0.35"/>
        <path d="M 12 33 Q 50 25 88 33 Q 50 39 12 33 Z" fill="#181513" stroke="#08080a" stroke-width="2.1"/>
        <path d="M 27 31 L 33 13 Q 42 10 50 13 Q 58 10 67 13 L 73 31 Z" fill="#26211d" stroke="#08080a" stroke-width="2.1"/>
        <path d="M 33 15 L 44 15 L 40 28 L 29 28 Z" fill="rgba(255,255,255,0.08)"/>
        <path d="M 28 27.5 Q 50 30 72 27.5" fill="none" stroke="#d97706" stroke-width="3.4"/>
      `;
    } else if (t.hat === 'beanie') {
      topHeadSvg = `
        <path d="M 25 36 Q 27 12 50 11 Q 73 12 75 36 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="2.2"/>
        <path d="M 37 13 Q 36 24 37 31 M 50 11 L 50 31 M 63 13 Q 64 24 63 31" stroke="rgba(0,0,0,0.28)" stroke-width="1.6" fill="none"/>
        <rect x="24" y="28" width="52" height="9" rx="3.5" fill="${out.coat}" stroke="#09090b" stroke-width="2"/>
        <path d="M 28 31.5 L 72 31.5" stroke="rgba(255,255,255,0.14)" stroke-width="1.3"/>
      `;
    } else if (t.hat === 'cap') {
      topHeadSvg = `
        <path d="M 26 33 Q 29 13 50 13 Q 71 13 74 33 Z" fill="${out.coatHi}" stroke="#09090b" stroke-width="2.2"/>
        <path d="M 22 32 Q 54 25 87 34 L 74 37 Q 50 32 25 35 Z" fill="#121215" stroke="#09090b" stroke-width="2"/>
        <circle cx="50" cy="13.5" r="2.2" fill="${out.accent}"/>
      `;
    } else if (t.hat !== 'hoodie') {
      if (t.hair === 'buzz') {
        topHeadSvg = `<path d="M 28 37 Q 29 17 50 17 Q 71 17 72 37 Q 62 27 50 27.5 Q 38 27 28 37 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="1.8"/>`;
      } else if (t.hair === 'spiky') {
        topHeadSvg = `
          <path d="M 26 39 L 28 19 L 37 24 L 44 11 L 53 20 L 63 12 L 69 23 L 74 39 Q 62 27 50 29 Q 38 27 26 39 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="2.1"/>
          <path d="M 35 23 L 44 14 L 48 22 M 55 21 L 62 15 L 65 23" fill="none" stroke="${t.hairPal.hi}" stroke-width="1.6" stroke-linecap="round"/>
        `;
      } else if (t.hair === 'slick') {
        topHeadSvg = `
          <path d="M 25 39 Q 24 14 52 13 Q 76 14 75 39 Q 64 25 46 27 Q 33 28 25 39 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="2.1"/>
          <path d="M 34 21 Q 48 16 65 20" fill="none" stroke="${t.hairPal.hi}" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
        `;
      } else if (t.hair === 'undercut') {
        topHeadSvg = `
          <path d="M 28 38 L 28 24 Q 32 13 52 13 Q 71 14 72 26 L 72 38 Q 66 28 60 27 Q 45 25 35 30 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="2"/>
          <path d="M 33 20 Q 48 15 62 19" fill="none" stroke="${t.hairPal.hi}" stroke-width="2.4" stroke-linecap="round"/>
        `;
      } else if (t.hair === 'messy') {
        topHeadSvg = `
          <path d="M 25 40 Q 24 16 49 14 Q 74 15 75 40 Q 67 28 59 32 L 54 25 L 45 33 L 38 26 Q 31 32 25 40 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="2.1"/>
          <path d="M 35 22 Q 46 17 58 21" fill="none" stroke="${t.hairPal.hi}" stroke-width="1.9" stroke-linecap="round"/>
        `;
      } else if (t.female) {
        topHeadSvg = `
          <path d="M 24 41 Q 24 14 50 14 Q 76 14 76 41 Q 68 27 56 26 Q 44 29 33 34 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="2.1"/>
          <path d="M 32 24 Q 44 17 62 21" fill="none" stroke="${t.hairPal.hi}" stroke-width="2.2" stroke-linecap="round" opacity="0.75"/>
        `;
      } else {
        topHeadSvg = `
          <path d="M 26 39 Q 25 15 50 15 Q 75 15 74 39 Q 63 26 50 28 Q 37 26 26 39 Z" fill="${t.hairPal.main}" stroke="#09090b" stroke-width="2.1"/>
          <path d="M 36 22 Q 49 18 62 22" fill="none" stroke="${t.hairPal.hi}" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>
        `;
      }
    }

    return `
      <div class="npc-sprite-frame ${talking ? 'talking' : ''} ${cls}" style="width:${size}px;height:${size}px" data-sprite-seed="${String(seedStr || 'npc').replace(/"/g, '')}">
        <svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="${uid}_bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${t.backdrop.top}"/>
              <stop offset="100%" stop-color="${t.backdrop.bot}"/>
            </linearGradient>
            <radialGradient id="${uid}_rim" cx="18%" cy="22%" r="72%">
              <stop offset="0%" stop-color="${t.backdrop.rim}" stop-opacity="0.34"/>
              <stop offset="100%" stop-color="${t.backdrop.rim}" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="${uid}_skin" x1="0.15" y1="0.1" x2="0.9" y2="0.95">
              <stop offset="0%" stop-color="${t.skin.hi}"/>
              <stop offset="48%" stop-color="${t.skin.base}"/>
              <stop offset="100%" stop-color="${t.skin.mid}"/>
            </linearGradient>
            <linearGradient id="${uid}_lens" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#2a2d36"/>
              <stop offset="100%" stop-color="#09090c"/>
            </linearGradient>
            <clipPath id="${uid}_faceclip">
              <path d="${facePath}"/>
            </clipPath>
          </defs>

          <!-- Fondo cómic noir con iluminación ambiental rim-light -->
          <rect width="100" height="100" fill="url(#${uid}_bg)"/>
          <rect width="100" height="100" fill="url(#${uid}_rim)"/>
          <path d="M 0 18 L 100 6 M 0 42 L 100 30 M 0 66 L 100 54" stroke="rgba(255,255,255,0.035)" stroke-width="1"/>

          ${hoodieBack}
          ${backHairSvg}
          ${outfitSvg}
          ${chainSvg}

          <!-- Cuello con sombra proyectada de la mandíbula -->
          <path d="M 41 67 L 59 67 L 60 82 Q 50 86 40 82 Z" fill="${t.skin.mid}" stroke="#09090b" stroke-width="2"/>
          <path d="M 41 69 Q 50 79 59 69 L 59 75 Q 50 82 41 75 Z" fill="${t.skin.shadow}" opacity="0.72"/>

          <!-- Orejas esculpidas -->
          <path d="M 29 45 Q 24 46 25 53 Q 26 57 30 56 Z" fill="${t.skin.mid}" stroke="#09090b" stroke-width="1.8"/>
          <path d="M 71 45 Q 76 46 75 53 Q 74 57 70 56 Z" fill="${t.skin.shadow}" stroke="#09090b" stroke-width="1.8"/>
          ${earringSvg}

          <!-- Cabeza con sombreado cel-shaded y rim-light -->
          <path d="${facePath}" fill="url(#${uid}_skin)" stroke="#09090b" stroke-width="2.4"/>
          <g clip-path="url(#${uid}_faceclip)">
            <!-- Sombra dramática lateral derecha -->
            <path d="M 55 18 L 76 18 L 76 82 L 49 82 Q 61 68 62 52 Q 63 32 55 18 Z" fill="${t.skin.shadow}" opacity="0.48"/>
            <!-- Rim-light en el pómulo izquierdo -->
            <path d="M 28 32 Q 30 55 38 72" fill="none" stroke="${t.backdrop.rim}" stroke-width="2.4" opacity="0.45"/>
            <!-- Sombra sutil bajo los ojos -->
            <path d="M 35 50.5 Q 40 52 45 50.5 M 55 50.5 Q 60 52 65 50.5" fill="none" stroke="${t.skin.shadow}" stroke-width="1.4" opacity="0.45"/>
            ${beardSvg}
          </g>

          <!-- Ojos, cejas y nariz estilizada -->
          ${eyesSvg}
          <path d="${browL}" stroke="${t.hairPal.dark}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
          <path d="${browR}" stroke="${t.hairPal.dark}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
          <path d="M 49.5 45 L 48.2 55.5 Q 50 57.5 53 56" fill="none" stroke="${t.skin.line}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 47.5 55.8 Q 50 58 53.5 56" fill="none" stroke="${t.skin.shadow}" stroke-width="1.3" opacity="0.6" stroke-linecap="round"/>
          ${scarSvg}

          <!-- Boca cerrada y boca abierta animada (Animalese!) -->
          <g class="sprite-mouth-closed">${mouthClosed}</g>
          <g class="sprite-mouth-open">
            <path d="M 43.5 64 Q 50 62.5 56.5 64 Q 55.5 71 50 71 Q 44.5 71 43.5 64 Z" fill="#2b0b0e" stroke="#09090b" stroke-width="1.5"/>
            <path d="M 45.5 64.5 L 54.5 64.5" stroke="#f5efe6" stroke-width="1.6" stroke-linecap="round"/>
            <ellipse cx="50" cy="69" rx="3" ry="1.3" fill="#b93848"/>
          </g>
          ${cigSvg}

          ${eyewearSvg}
          ${topHeadSvg}

          <!-- Marco cómic interior -->
          <rect x="1.5" y="1.5" width="97" height="97" rx="6" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1.2"/>
          <rect width="100" height="100" fill="none" stroke="rgba(0,0,0,0.5)" stroke-width="3.5"/>
        </svg>
      </div>
    `;
  }

  IC.Portraits = {
    getCharacterTraits,
    getVoiceProfile,
    renderPortraitSvg,
  };
})(window);
