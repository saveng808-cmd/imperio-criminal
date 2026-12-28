// Imperio Criminal — ui/portraits.js
// Retrato robot: monta cada cara apilando piezas pintadas (cabeza, ojos, nariz, boca, pelo, barba...)
// del catálogo de data/faces.js. Mismo id, misma cara. Solo CSS, sin canvas, para que funcione también
// abriendo el juego como archivo.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Personajes clave: color de la luz lateral y voz
  const KEY_CHARACTERS = {
    tuerto: { rim: '#f59e0b', pitch: 94, wave: 'sawtooth' },
    puerto: { rim: '#38bdf8', pitch: 198, wave: 'triangle', female: true },
    perros: { rim: '#ef4444', pitch: 108, wave: 'square' },
    barbero: { rim: '#fdba74', pitch: 128, wave: 'triangle' },
    practico: { rim: '#7dd3fc', pitch: 84, wave: 'sawtooth' },
    loba: { rim: '#fca5a5', pitch: 176, wave: 'square', female: true },
    javi_bmx: { rim: '#38bdf8', pitch: 152, wave: 'triangle' },
    carla_bar: { rim: '#f472b6', pitch: 212, wave: 'triangle', female: true },
    dani_flaco: { rim: '#facc15', pitch: 144, wave: 'triangle' },
    ruben_taller: { rim: '#f97316', pitch: 122, wave: 'sawtooth' },
    beto_desguace: { rim: '#f97316', pitch: 92, wave: 'sawtooth' },
    miki_cerrajero: { rim: '#a78bfa', pitch: 132, wave: 'triangle' },
    vero_quimica: { rim: '#c084fc', pitch: 208, wave: 'triangle', female: true },
    nico_growshop: { rim: '#4ade80', pitch: 146, wave: 'triangle' },
    op_vecina: { rim: '#c084fc', pitch: 192, wave: 'sawtooth', female: true },
    ms_abel: { rim: '#38bdf8', pitch: 104, wave: 'triangle' },
    ms_remedios: { rim: '#f9a8d4', pitch: 196, wave: 'sawtooth', female: true },
    ms_candela: { rim: '#facc15', pitch: 210, wave: 'triangle', female: true },
    ms_ramiro: { rim: '#84cc16', pitch: 92, wave: 'sawtooth' },
    ms_tomas: { rim: '#34d399', pitch: 140, wave: 'triangle' },
    ms_gines: { rim: '#94a3b8', pitch: 84, wave: 'sawtooth' },
    ms_sobrino: { rim: '#ef4444', pitch: 112, wave: 'square' },
    ms_noa: { rim: '#f472b6', pitch: 222, wave: 'square', female: true },
    ms_fermin: { rim: '#f59e0b', pitch: 96, wave: 'sawtooth' },
    ms_encarna: { rim: '#f43f5e', pitch: 200, wave: 'sawtooth', female: true },
    ms_ivan: { rim: '#60a5fa', pitch: 148, wave: 'triangle' },
    ms_paloma: { rim: '#22d3ee', pitch: 212, wave: 'square', female: true },
    ms_macarena: { rim: '#f97316', pitch: 190, wave: 'triangle', female: true },
    ms_visita: { rim: '#84cc16', pitch: 176, wave: 'sawtooth', female: true },
    ms_lino: { rim: '#a78bfa', pitch: 134, wave: 'triangle' },
    ms_elvira: { rim: '#f59e0b', pitch: 186, wave: 'triangle', female: true },
    ms_amparo: { rim: '#a3b5c0', pitch: 174, wave: 'triangle', female: true },
    ms_quesada: { rim: '#4b8fe2', pitch: 118, wave: 'square' },
    ms_basilio: { rim: '#c084fc', pitch: 126, wave: 'triangle' },
    ms_estrella: { rim: '#f43f5e', pitch: 208, wave: 'triangle', female: true },
    ms_aurora: { rim: '#7dd3fc', pitch: 180, wave: 'triangle', female: true },
    ms_eladio: { rim: '#fde047', pitch: 150, wave: 'triangle' },
    ms_baltasar: { rim: '#22d3ee', pitch: 80, wave: 'sawtooth' },
    ms_dolores: { rim: '#facc15', pitch: 188, wave: 'triangle', female: true },
    ms_casto: { rim: '#94a3b8', pitch: 128, wave: 'triangle' },
    ms_lola: { rim: '#ef4444', pitch: 168, wave: 'sawtooth', female: true },
    ms_herminia: { rim: '#4ade80', pitch: 182, wave: 'sawtooth', female: true },
    ms_bruno: { rim: '#f97316', pitch: 116, wave: 'triangle' },
    ms_olvido: { rim: '#c084fc', pitch: 204, wave: 'triangle', female: true },
    ms_leocadio: { rim: '#38bdf8', pitch: 88, wave: 'sawtooth' },
    ms_casilda: { rim: '#f472b6', pitch: 194, wave: 'square', female: true },
    ms_fidel: { rim: '#fde68a', pitch: 98, wave: 'triangle' },
    ms_nieves: { rim: '#7dd3fc', pitch: 206, wave: 'triangle', female: true },
    ms_fina: { rim: '#a3e635', pitch: 184, wave: 'sawtooth', female: true },
    ms_teofilo: { rim: '#f0b440', pitch: 120, wave: 'triangle' },
    ms_renata: { rim: '#f9a8d4', pitch: 214, wave: 'triangle', female: true },
    op_rubia: { rim: '#f472b6', pitch: 206, wave: 'triangle', female: true },
    op_estibadora: { rim: '#38bdf8', pitch: 178, wave: 'sawtooth', female: true },
    op_portero: { rim: '#ef4444', pitch: 86, wave: 'sawtooth' },
    op_chispa: { rim: '#facc15', pitch: 166, wave: 'triangle' },
    agente_robles: { rim: '#4b8fe2', pitch: 98, wave: 'sawtooth' },
    agente_vidal: { rim: '#4b8fe2', pitch: 126, wave: 'square' },
    agente_cano: { rim: '#4b8fe2', pitch: 88, wave: 'sawtooth' },
    sandro_guante: { rim: '#f43f5e', pitch: 104, wave: 'sawtooth' },
    el_pirri: { rim: '#f0b440', pitch: 102, wave: 'sawtooth' },
    socio_mana: { rim: '#38bdf8', pitch: 186, wave: 'triangle', female: true },
    socio_mendi: { rim: '#34d399', pitch: 90, wave: 'sawtooth' },
    socio_falla: { rim: '#f97316', pitch: 108, wave: 'square' },
    socio_mares: { rim: '#38bdf8', pitch: 192, wave: 'triangle', female: true },
    socio_percebe: { rim: '#a3b5c0', pitch: 84, wave: 'sawtooth' },
    socio_huerta: { rim: '#84cc16', pitch: 104, wave: 'sawtooth' },
    socio_becas: { rim: '#f59e0b', pitch: 214, wave: 'triangle', female: true },
    socio_fado: { rim: '#a78bfa', pitch: 98, wave: 'triangle' },
    socio_nieve: { rim: '#c084fc', pitch: 202, wave: 'square', female: true },
    socio_cala: { rim: '#22d3ee', pitch: 140, wave: 'triangle' },
    socio_calima: { rim: '#f97316', pitch: 116, wave: 'sawtooth' },
    jefe_puerto: { rim: '#38bdf8', pitch: 172, wave: 'sawtooth', female: true },
    jefe_firma: { rim: '#a78bfa', pitch: 100, wave: 'triangle' },
    jefe_perros: { rim: '#ef4444', pitch: 118, wave: 'square' },
    jefe_fantasmas: { rim: '#34d399', pitch: 214, wave: 'triangle', female: true },
  };

  const RIMS = ['#f59e0b', '#38bdf8', '#ef4444', '#34d399', '#c084fc', '#f97316'];

  function makeRng(seedStr) {
    let a = 2166136261;
    for (const ch of String(seedStr)) a = Math.imul(a ^ ch.codePointAt(0), 16777619);
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

  function isLikelyFemale(key, nameHint) {
    const def = IC.Catalog.getClientDef ? IC.Catalog.getClientDef(key) : null;
    if (def && typeof def.female === 'boolean') return def.female;
    const mate = IC.CrewData.PEOPLE.find((p) => p.id === key);
    if (mate) return !!mate.female;
    return /(carla|marga|sof[ií]a|sonia|vero|valeria|nadia|elena|luc[ií]a|laura|ana|mar[ií]a|clara|paula)/i.test(
      `${key} ${nameHint || ''}`
    );
  }

  function getCharacterTraits(seedStr, nameHint) {
    const key = String(seedStr || 'npc').toLowerCase();
    const known = KEY_CHARACTERS[key];
    const female = known ? !!known.female : isLikelyFemale(key, nameHint);
    const rng = makeRng(key);
    return {
      key,
      female,
      rim: known ? known.rim : pick(rng, RIMS),
      voicePitch: known ? known.pitch : Math.round(female ? 182 + rng() * 64 : 94 + rng() * 62),
      voiceWave: known ? known.wave : pick(rng, ['triangle', 'sawtooth', 'square']),
    };
  }

  function getVoiceProfile(seedStr, nameHint) {
    const t = getCharacterTraits(seedStr, nameHint);
    return { pitch: t.voicePitch, wave: t.voiceWave };
  }

  // Elige una pieza de cada tipo: la que diga la receta o, si no dice nada, una al azar fija para esa persona
  const built = {};
  function buildFace(key, female) {
    const cacheKey = key + (female ? '|f' : '|m');
    if (built[cacheKey]) return built[cacheKey];
    const F = IC.Faces;
    const recipe = Object.prototype.hasOwnProperty.call(F.RECIPES, key) ? F.RECIPES[key].split(' ') : null;
    const rng = makeRng(`cara:${key}`);
    const sex = female ? 'f' : 'm';

    const choose = (slot, chance) => {
      const roll = rng();
      const options = F.PIECES[slot].filter((p) => !p.rare && (!p.sex || p.sex === sex));
      const random = pick(rng, options) || null;
      const asked = recipe && F.PIECES[slot].find((p) => recipe.includes(p.name));
      if (asked) return asked;
      // Con receta no se añaden complementos por sorpresa
      return chance === undefined || (!recipe && roll < chance) ? random : null;
    };
    const chooseColor = (table, common) => {
      const random = pick(rng, common);
      return table[(recipe && recipe.find((w) => table[w])) || random];
    };

    const face = {
      cabeza: choose('cabeza'),
      ojos: choose('ojos'),
      nariz: choose('nariz'),
      boca: choose('boca'),
      pelo: choose('pelo'),
      barba: female ? null : choose('barba', 0.4),
      gorro: choose('gorro', 0.2),
      gafas: choose('gafas', 0.18),
      ropa: choose('ropa'),
      marca: choose('marca', 0.25),
      skin: chooseColor(F.SKINS, ['palido', 'claro', 'claro', 'tostado', 'moreno', 'negro']),
      hair: chooseColor(F.HAIRS, ['castaño', 'castaño', 'oscuro', 'oscuro', 'rubio', 'pelirrojo', 'canoso']),
      // Retoques finos: con las mismas piezas tampoco salen dos caras iguales
      eyeY: (rng() - 0.5) * 2.4,
      eyeW: 0.96 + rng() * 0.1,
      noseY: (rng() - 0.5) * 2,
      noseW: 0.9 + rng() * 0.18,
      mouthY: (rng() - 0.5) * 2,
      mouthW: 0.9 + rng() * 0.18,
    };
    if (recipe && recipe.includes('calvo')) face.pelo = null;
    built[cacheKey] = face;
    return face;
  }

  function layer(piece, slot, style) {
    if (!piece) return '';
    const x = ((piece.index % piece.cols) / (piece.cols - 1)) * 100;
    const y = (Math.floor(piece.index / piece.cols) / (piece.rows - 1)) * 100;
    return `<i class="fp fp-${slot}" style="background:url('assets/caras/${piece.sheet}.png') ${x.toFixed(2)}% ${y.toFixed(2)}%/${piece.cols * 100}% ${piece.rows * 100}%;${style || ''}${IC.Faces.TWEAKS[piece.name] || ''}"></i>`;
  }

  // La cara de un jugador, pieza a pieza (core/face.js). '' si no ha elegido ninguna
  function renderFace(raw, opts) {
    const own = IC.Face.parse(raw);
    if (!own) return '';
    const F = IC.Faces;
    const f = { skin: F.SKINS[own.piel], hair: F.HAIRS[own.tono], eyeY: 0, eyeW: 1, noseY: 0, noseW: 1, mouthY: 0, mouthW: 1 };
    Object.keys(F.PIECES).forEach((slot) => (f[slot] = F.PIECES[slot].find((p) => p.name === own[slot]) || null));
    const { size = 64, mood = 'neutral', rim = '#f59e0b' } = opts || {};
    return paint(f, mood, `style="width:${size}px;height:${size}px;--rim:${rim}"`);
  }

  function renderPortrait(seedStr, opts) {
    const o = opts || {};
    const size = o.size || 64;
    const t = getCharacterTraits(seedStr, o.name);
    const attrs = `data-sprite-seed="${String(seedStr || 'npc').replace(/["<>&]/g, '')}" style="width:${size}px;height:${size}px;--rim:${t.rim}"`;
    if (/sin foto/i.test(o.name || '')) {
      return `<div class="npc-sprite-frame no-photo" ${attrs}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM3 24c0-5.5 3.5-9 9-9s9 3.5 9 9z"/></svg></div>`;
    }

    return paint(buildFace(t.key, t.female), o.mood || 'neutral', attrs);
  }

  // Por dónde asoma el pelo con algo en la cabeza, en tanto por ciento del cuadro. Con gorro, gorra o sombrero nace debajo y se
  // redondea a los lados. La capucha lo recoge todo dentro, y también la ropa: por fuera solo se ve ella
  const HOOD = [[50, 9], [60, 13], [68, 21], [75, 36], [78, 52], [77, 66], [73, 78], [68, 83], [50, 98], [32, 83], [27, 78], [23, 66], [22, 52], [25, 36], [32, 21], [40, 13]];
  // El recorte, ensanchado desde el centro si hace falta
  const clip = (points, wide) => `clip-path:polygon(${points.map(([x, y]) => `${(50 + (x - 50) * (wide || 1)).toFixed(1)}% ${y}%`).join(',')});`;
  // Con gorro y gorra sale en mechones: nace bajo el borde y se va abriendo. up: cuánto más arriba acaba ese borde
  const LOCKS = [[30, 30], [27, 47], [24.5, 49.5], [23.5, 53], [20.5, 54.5], [18.8, 58], [18.6, 61], [15.5, 63], [14, 67], [14, 70], [10.8, 72.5], [9, 77], [9, 80], [5, 84], [0, 90], [0, 100]];
  const locks = (up) => {
    const side = (right) => LOCKS.map(([x, y]) => [right ? 100 - x : x, y > 86 ? y : y - up + (right && y > 48 ? 1.6 : 0)]);
    return `clip-path:polygon(${side(false).reverse().concat(side(true)).map(([x, y]) => `${x}% ${y.toFixed(1)}%`).join(',')});`;
  };
  const UNDER = {
    gorro: locks(0),
    gorra: locks(10),
    alreves: locks(10),
    boina: locks(13),
    pañuelo: locks(12),
    fedora: 'clip-path:ellipse(45% 44% at 50% 78%);',
    panama: 'clip-path:ellipse(45% 44% at 50% 78%);',
    pescador: 'clip-path:ellipse(43% 38% at 50% 80%);',
    capucha: clip(HOOD),
    // Por dentro del casco, y suelto por debajo
    moto: clip([[50, 10], [70, 16], [77, 30], [77, 45], [73, 64], [80, 70], [95, 84], [100, 100], [0, 100], [5, 84], [20, 70], [27, 64], [23, 45], [23, 30], [30, 16]]),
  };
  // Lo que no tapa la cabeza: el cráneo se esconde bajo el peinado, como sin gorro
  const OPEN = ['cascos', 'diadema'];

  // Las melenas pasan por delante a los lados: del ala de atrás de los sombreros y de las puntas de la cinta. Es el mismo
  // pelo pintado otra vez encima, solo por esos mechones
  const FULL = ['ondulado', 'bob', 'flequillo', 'afro', 'rastas', 'melena', 'rizos', 'mullet', 'trenzas', 'ladeado', 'recto', 'heavy', 'africanas', 'recogido', 'cardado', 'pompones', 'ricitos', 'rizado', 'despeinado', 'revuelto', 'pixie'];
  const sides = (half) => clip(half.concat([[0, 100], [100, 100]], half.slice().reverse().map(([x, y]) => [100 - x, y])));
  // Del borde del ala hacia abajo, abriéndose. y: a qué altura queda el borde
  const brim = (y) => sides([[50, y], [27, y], [24, y + 2], [21, y + 2.5], [19, y + 5], [15.5, y + 6], [14, y + 9], [10, y + 11], [8, y + 15], [4, y + 18], [0, y + 24]]);
  const OVER = {
    panama: brim(41.4),
    fedora: brim(41.4),
    pescador: brim(43),
    diadema: `clip-path:polygon(${[[0, 0], [40, 0], [38, 15], [35.4, 20], [33.4, 23], [31.6, 26], [30.2, 29], [29.2, 32], [28.6, 36], [29, 46], [32, 100], [68, 100], [71, 46], [71.4, 36], [70.8, 32], [69.8, 29], [68.4, 26], [66.6, 23], [64.6, 20], [62, 15], [60, 0], [100, 0], [100, 100], [0, 100]].map(([x, y]) => `${x}% ${y}%`).join(',')});`,
  };

  // La cinta, en sombra donde se mete bajo el pelo
  const TUCK = '<i class="fp fp-gorro" style="background:linear-gradient(90deg,transparent 29%,rgba(12,8,6,.92) 30.5%,rgba(12,8,6,.55) 34%,transparent 40%,transparent 60%,rgba(12,8,6,.55) 66%,rgba(12,8,6,.92) 69.5%,transparent 71%);clip-path:polygon(28% 23.4%,34.6% 19.2%,42% 16.8%,50% 15.8%,58% 16.8%,65.4% 19.2%,72% 23.4%,72.5% 37.4%,67.5% 34.8%,61.5% 32.6%,50% 31.2%,38.5% 32.6%,32.5% 34.8%,27.5% 37.4%);transform:scaleY(0.62);transform-origin:50% 31%;';
  // Con ala, las orejas van por delante de su parte de atrás
  const EARS = clip([[20, 41.6], [30.6, 41.6], [31.5, 58], [68.5, 58], [69.4, 41.6], [80, 41.6], [80, 58.1], [20, 58.1]]);
  const BRIM = ['panama', 'fedora', 'pescador'];

  // El gorro de lana tapa las orejas. La mandíbula no hay que mirarla: va aparte, por delante
  const EARS_IN = [[27, 0], [73, 0], [73, 50], [66, 56], [66, 67], [100, 70], [100, 100], [0, 100], [0, 70], [34, 67], [34, 56], [27, 50]];

  // La cara otra vez, sin el cuello, para que ninguna prenda le tape la mandíbula
  const jawOf = (head) => {
    const half = head && IC.Faces.JAWS[head.name];
    if (!half) return '';
    return clip(half.concat(half.slice(0, -1).reverse().map(([x, y]) => [100 - x, y])));
  };

  // El cráneo, solo hasta donde lo tapa el pelo. Con algo en la cabeza no hace falta: ya lo cubre
  const skullIn = (hair, wide) => {
    const rows = !hair ? null : IC.Faces.SKULLS[hair.name];
    if (!rows) return '';
    const low = rows[rows.length - 1][0];
    const wider = (x) => 50 + (x - 50) * wide;
    return clip(rows.map(([y, l]) => [wider(l), y]).reverse().concat(rows.map(([y, , r]) => [wider(r), y]), [[100, low], [100, 100], [0, 100], [0, low]]));
  };

  function paint(f, mood, attrs) {
    const move = (y, w) => `transform:translateY(${y.toFixed(2)}%) scaleX(${w.toFixed(3)});`;
    const hairColor = `filter:${f.hair};`;
    const underHat = f.gorro ? UNDER[f.gorro.name] || '' : '';
    const jaw = jawOf(f.cabeza);
    // Todo lo que lleva puesto se ensancha a la medida de su cabeza
    const { craneo, cara } = (f.cabeza && IC.Faces.SIZES[f.cabeza.name]) || { craneo: 1, cara: 1 };
    const wide = (k) => (k === 1 ? '' : `scale:${k} 1;`);
    const hat = f.gorro && f.gorro.name;
    const hooded = hat === 'capucha' ? clip(HOOD, craneo / cara) : '';
    const under = hat === 'gorro' ? clip(EARS_IN, craneo) : hat && !OPEN.includes(hat) ? '' : skullIn(f.pelo, craneo);
    return `<div class="npc-sprite-frame mood-${mood}" ${attrs}><div class="face">${[
      layer(f.cabeza, 'cabeza', `filter:${f.skin};${under}`),
      layer(f.ropa, 'ropa', hooded + wide(cara)),
      jaw && layer(f.cabeza, 'cabeza', `filter:${f.skin};${jaw}`),
      layer(f.marca, 'marca'),
      layer(f.ojos, 'ojos', move(f.eyeY, f.eyeW)),
      layer(f.nariz, 'nariz', move(f.noseY, f.noseW)),
      layer(f.boca, 'boca', move(f.mouthY, f.mouthW)),
      layer(f.barba, 'barba', hairColor + wide(cara)),
      layer(f.gafas, 'gafas', `transform:translateY(${f.eyeY.toFixed(2)}%);${wide(craneo)}`),
      layer(f.pelo, 'pelo', hairColor + underHat + wide(craneo)),
      layer(f.gorro, 'gorro', wide(craneo)),
      BRIM.includes(hat) && layer(f.cabeza, 'cabeza', `filter:${f.skin};${EARS}`),
      hat === 'diadema' && f.pelo && FULL.includes(f.pelo.name) && `${TUCK}${wide(craneo)}"></i>`,
      OVER[hat] && f.pelo && (BRIM.includes(hat) || FULL.includes(f.pelo.name)) ? layer(f.pelo, 'pelo', hairColor + OVER[hat] + wide(craneo)) : '',
    ].filter(Boolean).join('')}</div></div>`;
  }

  // Las láminas de las caras, desde el menú: si el pelo llega tarde, la gente sale calva un momento
  function preload() {
    const sheets = new Set([].concat(...Object.values(IC.Faces.PIECES)).map((p) => p.sheet));
    IC.Plants.keep([...sheets].sort((a, b) => b.startsWith('pelos') - a.startsWith('pelos')).map((s) => `assets/caras/${s}.png`));
  }

  IC.Portraits = { getCharacterTraits, getVoiceProfile, renderPortrait, renderFace, preload };
})(window);
