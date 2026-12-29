// Imperio Criminal — core/state.js
// Estado único de la partida con progresión de 4 Eras (de camello a Zar Internacional).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const SAVE_KEY = 'imperio_criminal_rattle_save_v8'; // Partida única de versiones anteriores
  const SAVE_PREFIX = 'imperio_criminal_partida_';
  const BACKPACK_SLOTS = 9; // Los huecos para tu hierba en la Era I. Con local propio, los del almacén: slotCount. Lo que cabe en cada uno: core/stash.js

  function formatWeight(grams) {
    const g = Math.max(0, Math.round(Number(grams) || 0));
    if (g > 999) {
      const kg = g / 1000;
      const str = Number.isInteger(kg) ? String(kg) : parseFloat(kg.toFixed(3)).toString().replace('.', ',');
      return `${str} kg`;
    }
    return `${g}g`;
  }

  // Una cantidad de dinero, siempre con el punto de los miles: «1.250». Si ya es un texto, se queda igual
  const DOTS = new Intl.NumberFormat('es-ES', { useGrouping: 'always', maximumFractionDigits: 2 });
  const dots = (n) => (typeof n === 'number' ? DOTS.format(n) : n);

  // Cómo se llama a alguien al hablar: «Rubén "Chispa"» es Rubén, pero «El Chino» o «"Los Mellizos"» van enteros
  function firstName(name) {
    const clean = String(name || '').replace(/"/g, '').trim();
    // «Doña Paquita», «El Tuerto»... y «La de la bici», que cortado no se entiende
    return (/^(?:(?:El|La|Los|Las) (?:de|del|que) .+|(?:El|La|Los|Las|Don|Doña) \S+)/.exec(clean) || [clean.split(' ')[0]])[0];
  }

  function createEmptySlots() {
    return new Array(BACKPACK_SLOTS).fill(null);
  }

  // En la Era I es tu alijo: lo de casa y lo que llevas encima. Con local propio es un almacén, y crece con él
  const slotCount = (state) => (state.era > 0 ? 6 + 6 * Math.max(1, (state.buildings && state.buildings.garito) || 1) : BACKPACK_SLOTS);
  const storeName = (state) => (state.era > 0 ? 'almacén' : 'alijo');
  const inStore = (state) => (state.era > 0 ? 'en el almacén' : 'en tu alijo');
  const noRoom = (state) => (state.era > 0 ? 'No cabe en el almacén. Vende algo o amplía el local.' : 'No te caben: vende algo o junta lo suelto en bolsas más grandes.');

  function ensureSlots(state) {
    if (!state.street) state.street = {};
    if (!Array.isArray(state.street.slots)) {
      state.street.slots = (Array.isArray(state.street.inventory) ? state.street.inventory : [])
        .filter((lot) => lot && lot.grams > 0)
        .map((lot) => ({ strainId: lot.strainId, qualityId: lot.qualityId, grams: Math.round(lot.grams) }));
    }
    const slots = state.street.slots;
    const n = slotCount(state);
    while (slots.length < n) slots.push(null);
    // Sobran huecos: se quitan los del final, pero nunca uno con género dentro
    while (slots.length > n && !(slots[slots.length - 1] && slots[slots.length - 1].grams > 0)) slots.pop();
    syncLegacyInventory(state);
    return state.street.slots;
  }

  function isContrabandSlot(sl) {
    return !!(sl && sl.kind === 'contraband' && sl.itemId);
  }

  // Lo que sale de un laboratorio tiene calidad. Lo que no la dice (joyas, encargos de antes) es normal
  const gradeOf = (sl) => sl.qualityId || 'neutra';
  const sameItem = (sl, itemId, qualityId) => isContrabandSlot(sl) && sl.itemId === itemId && gradeOf(sl) === (qualityId || 'neutra');

  function formatSlotAmount(sl) {
    if (!sl) return '0g';
    if (isContrabandSlot(sl)) {
      const def = IC.Catalog.CONTRABAND_CATALOG && IC.Catalog.CONTRABAND_CATALOG[sl.itemId];
      if (def && def.unit === 'u') return `${Math.round(sl.grams || 0).toLocaleString('es-ES', { useGrouping: 'always' })} ${def.unitName || 'uds'}`;
    }
    return formatWeight(sl.grams || 0);
  }

  function getSlotUnitValue(sl) {
    if (!sl) return 0;
    if (isContrabandSlot(sl)) {
      const def = IC.Catalog.CONTRABAND_CATALOG && IC.Catalog.CONTRABAND_CATALOG[sl.itemId];
      return def ? def.baseValue * (IC.LabData.WORTH[gradeOf(sl)] || 1) : 20;
    }
    return IC.Catalog.getStreetPricePerGram(sl.strainId, sl.qualityId);
  }

  // Mantiene state.street.inventory como resumen agregado de HIERBA por (variedad, calidad) para chats/La Calle
  function syncLegacyInventory(state) {
    if (!state.street || !Array.isArray(state.street.slots)) return [];
    const map = {};
    state.street.slots.forEach((sl) => {
      if (!sl || sl.grams <= 0 || isContrabandSlot(sl)) return;
      const key = `${sl.strainId}|${sl.qualityId}`;
      if (!map[key]) map[key] = { strainId: sl.strainId, qualityId: sl.qualityId, grams: 0 };
      map[key].grams += sl.grams;
    });
    const list = Object.values(map).sort((a, b) => {
      const qa = IC.Catalog.WEED_QUALITIES[a.qualityId]?.tier || 0;
      const qb = IC.Catalog.WEED_QUALITIES[b.qualityId]?.tier || 0;
      return (
        qb - qa ||
        IC.Catalog.getStreetPricePerGram(b.strainId, b.qualityId) -
          IC.Catalog.getStreetPricePerGram(a.strainId, a.qualityId)
      );
    });
    state.street.inventory = list;
    return list;
  }

  function getSlots(state) {
    return ensureSlots(state);
  }

  function getContrabandSlots(state) {
    return ensureSlots(state)
      .map((sl, idx) => ({ sl, idx }))
      .filter((x) => isContrabandSlot(x.sl) && x.sl.grams > 0);
  }

  function getOccupiedSlotCount(state) {
    return ensureSlots(state).filter((s) => s && s.grams > 0).length;
  }

  function getFirstEmptySlotIndex(state) {
    return ensureSlots(state).findIndex((s) => !s || s.grams <= 0);
  }

  // Cuánto cabe en un hueco y en qué bolsas va cada cosa lo lleva core/stash.js
  const canFitInventoryLot = (state, strainId, qualityId, grams, how) => IC.Stash.canAdd(state, strainId, qualityId, grams, how);
  const canFitContraband = (state, itemId, qualityId, grams) =>
    IC.Stash.fits(state, (slots) => IC.Stash.pour(slots, { itemId, qualityId: qualityId || 'neutra' }, Math.max(1, Math.floor(Number(grams) || 1))));

  const getContrabandGrams = (state, itemId, qualityId) => ensureSlots(state).reduce((sum, s) => sum + (sameItem(s, itemId, qualityId) ? s.grams : 0), 0);

  function getGramsOf(state, strainId, qualityId) {
    return ensureSlots(state).reduce(
      (sum, s) => sum + (s && !isContrabandSlot(s) && s.strainId === strainId && s.qualityId === qualityId ? s.grams : 0),
      0
    );
  }

  function rollWeightedQuality(weights) {
    const r = Math.random();
    let acc = 0;
    for (const qId of ['mala', 'neutra', 'buena', 'excelente']) {
      acc += weights[qId] || 0;
      if (r <= acc) return qId;
    }
    return 'neutra';
  }

  const LEGACY_STRAIN_MAP = {
    sour_diesel: 'white_widow',
    green_crack: 'jack_herer',
  };

  function resolveValidStrainId(strainId) {
    if (strainId && IC.Catalog.WEED_STRAINS[strainId]) return strainId;
    if (strainId && LEGACY_STRAIN_MAP[strainId] && IC.Catalog.WEED_STRAINS[LEGACY_STRAIN_MAP[strainId]]) {
      return LEGACY_STRAIN_MAP[strainId];
    }
    return 'og_kush';
  }

  function getEmployerStrainPool(empDef) {
    const all = Object.values(IC.Catalog.WEED_STRAINS);
    if (empDef.pool) return all.filter((s) => empDef.pool.includes(s.lineage)).map((s) => s.id);
    if (empDef.id === 'tuerto') {
      // El Tuerto mueve sobre todo Índicas de interior e Híbridas locales
      return all.filter((s) => s.lineage === 'indica' || s.lineage === 'hibrida').map((s) => s.id);
    }
    if (empDef.id === 'puerto') {
      // Los del Puerto traen Sativas exóticas de exterior por barco e Híbridas
      return all.filter((s) => s.lineage === 'sativa' || s.lineage === 'hibrida').map((s) => s.id);
    }
    return all.map((s) => s.id);
  }

  function generateEmployerStock(empDef, isDay1Tuerto) {
    const pool = getEmployerStrainPool(empDef);
    let chosen = [];
    if (isDay1Tuerto) {
      // Día 1 de El Tuerto: la primera es barata (es la que te fía) y las otras dos varían con la seed
      const cheap = pool.filter((id) => IC.Catalog.WEED_STRAINS[id].prices.neutra <= 4);
      const first = pickRandom(cheap);
      const rest = pool.filter((id) => id !== first).sort(() => Math.random() - 0.5);
      chosen = [first, rest[0], rest[1]];
    } else {
      const shuffled = pool.slice().sort(() => Math.random() - 0.5);
      chosen = shuffled.slice(0, 3);
    }
    return chosen.map((strainId, idx) => {
      const qualityId = isDay1Tuerto
        ? idx === 0
          ? 'neutra' // Azul
          : idx === 1
          ? 'buena' // Morado
          : 'neutra' // Azul
        : rollWeightedQuality(empDef.qualityWeights);
      const stockGrams =
        empDef.restockGramsMin +
        Math.floor(Math.random() * (empDef.restockGramsMax - empDef.restockGramsMin + 1));
      return {
        slotId: `${empDef.id}_${strainId}_${qualityId}_${Date.now()}_${idx}`,
        strainId,
        qualityId,
        stockGrams,
      };
    });
  }

  function getTotalGrams(state) {
    const slots = ensureSlots(state);
    return slots.reduce((sum, lot) => sum + (lot && !isContrabandSlot(lot) && lot.grams ? lot.grams : 0), 0);
  }

  // Todo lo que hay, en gramos. Lo que va por unidades pesa lo suyo
  const UNIT_WEIGHT = { extasis: 0.3, joyas: 40 };
  function getTotalBackpackUnits(state) {
    return Math.round(ensureSlots(state).reduce((sum, lot) => sum + (lot && lot.grams ? lot.grams * (UNIT_WEIGHT[lot.itemId] || 1) : 0), 0));
  }

  // how y opt: en qué bolsas llega y si entra aunque no quepa (core/stash.js)
  const addInventoryLot = (state, strainId, qualityId, grams, how, opt) => IC.Stash.add(state, strainId, qualityId, grams, how, opt);

  function addContrabandLot(state, itemId, grams, qualityId, force) {
    const g = Math.floor(Number(grams) || 0);
    if (g <= 0 || (!force && !canFitContraband(state, itemId, qualityId, g))) return false;
    IC.Stash.pour(ensureSlots(state), { itemId, qualityId: qualityId || 'neutra' }, g);
    return true;
  }

  function removeContrabandLot(state, itemId, qualityId, grams) {
    let left = Math.floor(Number(grams) || 0);
    if (left <= 0) return true;
    if (getContrabandGrams(state, itemId, qualityId) < left) return false;
    ensureSlots(state).forEach((s, i, slots) => {
      if (left <= 0 || !sameItem(s, itemId, qualityId)) return;
      const n = Math.min(left, s.grams);
      s.grams -= n;
      left -= n;
      if (s.grams <= 0) slots[i] = null;
    });
    return true;
  }

  const removeInventoryLot = (state, strainId, qualityId, grams) => IC.Stash.take(state, strainId, qualityId, grams);

  function rollHenchmanIQ(role, trait) {
    let min = 70;
    let max = 122;
    if (role === 'contable') { min = 94; max = 136; }
    else if (role === 'hacker') { min = 98; max = 138; }
    else if (role === 'conductor') { min = 78; max = 122; }
    else if (role === 'maton') { min = 68; max = 114; }
    else if (role === 'quimico') { min = 100; max = 138; }
    else if (role === 'chaval') { min = 72; max = 118; }
    if (trait === 'impulsivo') { min -= 4; max -= 4; }
    return clamp(min + Math.floor(Math.random() * (max - min + 1)), 65, 140);
  }

  function getHenchmanSalesProfile(h) {
    const iq = typeof h.iq === 'number' ? h.iq : 95;
    const loyalty = typeof h.loyalty === 'number' ? h.loyalty : 75;
    const isLt = !!h.isLieutenant;

    // Margen de venta según IQ: IQ 70 (~0.77x), IQ 100 (~1.01x), IQ 135 (~1.30x) + 8% si es Lugarteniente
    const rawMult = 0.72 + ((iq - 65) / 70) * 0.58 + (isLt ? 0.08 : 0);
    const priceMult = Number(clamp(rawMult, 0.72, 1.42).toFixed(2));

    // Gramos por hora de calle (de 10:00 a 4:00). A gusto se trabaja más y quemado, menos
    const mood = loyalty >= 80 ? 1.1 : loyalty < 30 ? 0.8 : 1;
    const roleSpeed = h.role === 'conductor' ? 14 : h.role === 'contable' ? 10 : h.role === 'hacker' ? 8 : 5;
    const gramsPerVHour = Math.max(
      14,
      Math.round((16 + Math.max(0, iq - 65) * 0.45 + roleSpeed) * 1.33 * mood * (isLt ? 1.35 : 1))
    );

    let iqTierLabel = 'Normal';
    let iqColor = '#38bdf8';
    if (iq >= 120) { iqTierLabel = 'Genio'; iqColor = '#facc15'; }
    else if (iq >= 105) { iqTierLabel = 'Listo'; iqColor = '#4ade80'; }
    else if (iq < 85) { iqTierLabel = 'Torpe'; iqColor = '#f87171'; }

    let skimRate = 0;
    let reliabilityLabel = 'Fiable';
    let reliabilityColor = '#4ade80';

    if (h.trait === 'leal') {
      skimRate = 0;
      reliabilityLabel = 'Muy fiable';
      reliabilityColor = '#4ade80';
    } else if (h.trait === 'codicioso') {
      skimRate = loyalty < 40 ? 0.18 : loyalty < 70 ? 0.1 : 0.04;
      reliabilityLabel = loyalty < 70 ? `Sisa ~${Math.round(skimRate * 100)}%` : 'Rentable (vigilar)';
      reliabilityColor = loyalty < 70 ? '#f87171' : '#fbbf24';
    } else if (h.trait === 'impulsivo') {
      skimRate = loyalty < 50 ? 0.08 : 0.03;
      reliabilityLabel = 'Impredecible';
      reliabilityColor = '#fbbf24';
    } else if (h.trait === 'ex_policia') {
      skimRate = loyalty < 35 ? 0.08 : 0;
      reliabilityLabel = loyalty >= 35 ? 'Discreto y fiable' : 'Dudoso';
      reliabilityColor = loyalty >= 35 ? '#38bdf8' : '#f87171';
    }

    return {
      iq,
      iqTierLabel,
      iqColor,
      priceMult,
      gramsPerVHour,
      skimRate,
      reliabilityLabel,
      reliabilityColor,
    };
  }

  // --- RELOJ VIRTUAL DEL JUEGO (Día 1 empieza a las 09:30 -> 570 minutos desde día 1 00:00) ---
  function formatVirtualHM(totalMinutes) {
    const minsInDay = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
    const h = Math.floor(minsInDay / 60);
    const m = minsInDay % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function getVirtualDay(totalMinutes) {
    return Math.floor(Math.floor(totalMinutes) / 1440) + 1;
  }

  // --- EL RATO QUE CUESTA CADA COSA ---
  // Con más gente jugando el reloj es de todos: no se adelanta por lo que haga uno
  const sharedClock = () => !!IC.Coop && (IC.Coop.isClockShared() || IC.Coop.isGuest());

  // Pasa el rato y dice cuántos minutos han pasado de verdad. El reloj no se mueve «para luego devolverlo»:
  // lo que se escribiera mientras tanto se quedaría con una hora que aún no ha llegado, y saldría desordenado
  function spend(state, mins) {
    const spent = sharedClock() ? 0 : mins;
    state.worldMinutes += spent;
    return spent;
  }

  function getDayPhase(totalMinutes) {
    const minsInDay = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
    const h = Math.floor(minsInDay / 60);
    if (h >= 6 && h < 14) return IC.Catalog.DAY_PHASES[1]; // Mañana
    if (h >= 14 && h < 21) return IC.Catalog.DAY_PHASES[2]; // Tarde
    if (h >= 21 || h < 3) return IC.Catalog.DAY_PHASES[3]; // Noche
    return IC.Catalog.DAY_PHASES[0]; // Madrugada (03:00-05:59)
  }

  // --- RELOJ DE LA PARTIDA ---
  // Todo el juego mide el tiempo con nowSec(). Puede ir parado, a la mitad, normal o al doble,
  // así que se va separando de la hora real: la diferencia se guarda en state.clockOffset.
  const TIME_SCALES = [0, 0.5, 1, 2];
  let clockScale = 1;
  let clockReal = Date.now() / 1000;
  let clockGame = clockReal;

  const gameTime = () => clockGame + (Date.now() / 1000 - clockReal) * clockScale;
  const nowSec = () => Math.floor(gameTime());

  function setClock(gameSecs, scale) {
    clockGame = gameSecs;
    clockReal = Date.now() / 1000;
    clockScale = TIME_SCALES.includes(scale) ? scale : 1;
  }

  const setClockScale = (scale) => setClock(gameTime(), scale);
  const resetClock = () => setClock(Date.now() / 1000, 1);

  // Al abrir una partida: si se cerró en pausa sigue en el mismo instante; si no, cuenta el tiempo fuera
  function startClock(state) {
    if (state.timeScale === 0) setClock(state.lastTickTs || Date.now() / 1000, 0);
    else setClock(Date.now() / 1000 + (Number(state.clockOffset) || 0), state.timeScale);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function generateCandidates(Catalog, existingNames) {
    const roles = Object.keys(Catalog.HENCHMAN_ROLES);
    const traits = Object.keys(Catalog.HENCHMAN_TRAITS);
    const pool = Catalog.HENCHMAN_NAMES.filter((n) => !existingNames.includes(n));
    const candidates = [];
    for (let i = 0; i < 3; i++) {
      const role = roles[Math.floor(Math.random() * roles.length)];
      const trait = traits[Math.floor(Math.random() * traits.length)];
      const name =
        pool.length > 0
          ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
          : `Sicario #${Math.floor(100 + Math.random() * 900)}`;
      const baseCost = Catalog.HENCHMAN_ROLES[role].hireBaseCost;
      const iq = rollHenchmanIQ(role, trait);
      const iqPriceFactor = 0.88 + ((iq - 65) / 75) * 0.35;
      candidates.push({
        id: `cand_${Date.now()}_${i}_${Math.floor(Math.random() * 9999)}`,
        name,
        role,
        trait,
        iq,
        cost: Math.round(baseCost * iqPriceFactor * (0.92 + Math.random() * 0.18)),
      });
    }
    return candidates;
  }

  // --- SEED: el mismo código genera siempre el mismo comienzo (contactos, género, encargos, candidatos...) ---
  const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function randomSeed() {
    let s = '';
    for (let i = 0; i < 6; i++) s += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)];
    return s;
  }

  function normalizeSeed(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededRandom(seed) {
    let a = hashString(seed);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createInitialState(ts, seedInput, name, mode) {
    const seed = normalizeSeed(seedInput) || randomSeed();
    const originalRandom = Math.random;
    Math.random = seededRandom(seed);
    try {
      const s = buildInitialState(ts);
      s.world.seed = seed;
      s.meta = newMeta(name, mode);
      if (IC.Coop) IC.Coop.ensureCoop(s);
      IC.Garden.ensure(s);
      IC.Breed.ensure(s);
      IC.Shop.ensure(s); // Lo último, para que las seeds de antes sigan dando lo mismo
      IC.Market.use(s);
      return s;
    } finally {
      Math.random = originalRandom;
    }
  }

  function pickStarterContacts(Catalog) {
    const pool = Catalog.STARTER_POOL.slice().sort(() => Math.random() - 0.5);
    const chosen = [];
    const take = (n, test) => {
      for (const c of pool) {
        if (n <= 0) break;
        if (chosen.includes(c) || !test(c)) continue;
        chosen.push(c);
        n -= 1;
      }
    };
    // 8 conocidos con horarios repartidos: siempre hay alguien por la mañana y alguien por la noche
    take(3, (c) => c.preferredPhases.includes('manana'));
    take(3, (c) => c.preferredPhases.includes('noche'));
    take(2, () => true);
    return chosen;
  }

  function getTutorialContact(state, idx) {
    const ids = (state.world && state.world.tutorialContacts) || ['javi_bmx', 'carla_bar'];
    const contacts = state.phone.contacts || [];
    return contacts.find((c) => c.id === ids[idx]) || contacts[idx] || contacts[0];
  }

  function buildInitialState(ts) {
    const now = ts || nowSec();
    const Catalog = IC.Catalog;
    const districtControl = {};
    Catalog.DISTRICTS.forEach((d) => {
      districtControl[d.id] = 0;
    });

    const initialContacts = pickStarterContacts(Catalog).map((c) => ({
      id: c.id,
      name: c.name,
      relation: c.relation,
      weedKnowledge: c.weedKnowledge || 'habitual',
      locationId: c.locationId,
      preferredPhases: c.preferredPhases || ['manana', 'tarde', 'noche'],
      minGrams: c.minGrams,
      maxGrams: c.maxGrams,
      trust: clamp(c.trust - 6 + Math.floor(Math.random() * 13), 35, 66),
      heat: c.heat,
      deals: 0,
      owedToYou: 0,
      debtDueAt: 0,
      cooldownUntilV: 0, // En minutos virtuales!
      texts: c.texts,
    }));

    const startVMin = 9 * 60 + 30; // Día 1, 09:30 (Mañana)

    const employersState = {};
    Object.values(Catalog.STREET_EMPLOYERS).forEach((emp) => {
      if (emp.tier === 2) return; // A los jefes te los presentan
      employersState[emp.id] = {
        trust: emp.id === 'tuerto' ? 18 : 8,
        suspicion: 0,
        debt: 0,
        debtDueAtV: 0,
        debtOverdueNotified: false,
        deals: 0,
        stock: generateEmployerStock(emp, emp.id === 'tuerto'),
        nextRestockV: 1440 + 9 * 60, // Cuándo trae género nuevo
        rest: [],
        backroomAskedDay: {},
        lastDialogue: emp.greeting || '¿Qué buscas hoy?',
        lastMood: 'neutral',
      };
    });

    const tuertoStock = employersState.tuerto.stock;
    const strainName = (id) => Catalog.WEED_STRAINS[id].name;
    const seedOf = (lineage) => pickRandom(Object.values(Catalog.WEED_STRAINS).filter((s) => s.lineage === lineage)).id;
    const startSeeds = {};
    startSeeds[seedOf('hibrida')] = 2;
    startSeeds[seedOf('indica')] = 1;
    startSeeds[seedOf('sativa')] = 1;

    return {
      version: 8,
      world: {
        seed: '',
        tutorialContacts: [initialContacts[0].id, initialContacts[3].id],
      },
      createdAt: now,
      worldMinutes: startVMin,
      era: 0,
      tutorialStep: 0,
      cartelName: 'Menudeo Callejero',
      cash: 10,
      energy: 100,
      heat: 0,
      respect: 0,
      moral: 0,
      injuredUntil: 0,
      stats: {
        fuerza: 3,
        labia: 3,
        conduccion: 3,
        astucia: 3,
      },
      street: {
        activeEmployer: 'tuerto',
        location: 'piso',
        travelingTo: null,
        slots: createEmptySlots(), // Cada hueco tiene un tope: core/stash.js
        packed: 1,
        carry: null, // Lo que llevas encima cuando estás en la calle
        inventory: [], // Resumen agregado sincronizado automáticamente
        mattressCash: 0,
        lastRestAt: 0,
        dealsDone: 0,
        employers: employersState,
        betrayed: false,
      },
      lab: {
        activeBatch: null, // Era II+: { kind, strainId, qualityId, itemId, grams, startedAt, endsAt }
      },
      grow: {
        indoor: null, // Cultivo Interior (ideal Índicas & Híbridas)
        outdoor: null, // Cultivo Exterior (ideal Sativas & Híbridas)
        seeds: startSeeds, // Paquetes de semillas (los 3 primeros dependen de la seed)
        supplies: { fert_red: 0, fert_blue: 0, fert_green: 0, neem: 0, fungicida: 0, calmag: 0 },
        upgrades: { indoorDryer: 0, outdoorRopes: 0, wateringCan: 0, pots: 0, lights: 0, soil: 0 },
      },
      cityDeliveries: [], // Era II+: entregas camufladas dentro de la ciudad
      // Móvil Desechable: reloj virtual (cada mensaje lleva hora virtual del juego)
      phone: {
        activeApp: 'home',
        nextMsgAtV: 0, // Minuto virtual en que llegará el siguiente mensaje
        nextErrandAtV: 570 + 2 * 1440, // Los recados especiales son rarísimos (~1 cada 3-4 días virtuales)
        lastClientId: '',
        unreadCount: 1,
        flashExportBonus: null,
        contacts: initialContacts,
        underworldContacts: [],
        blockedList: [],
        messages: [
          {
            id: `msg_init_boss_${now}`,
            sender: 'El Tuerto',
            roleTag: 'Proveedor',
            kind: 'boss_note',
            text: 'Me ha dicho tu primo que andas sin un duro. Pásate por mi almacén, que está a quince minutos, y te fío 5 g de ' + strainName(tuertoStock[0].strainId) + '. Cuando los vendas, me traes 12 € y tan amigos.',
            status: 'unread',
            ts: now,
            vMin: startVMin,
            expiresAtV: 0,
          },
        ],
      },
      buildings: {
        garito: 0,
        garaje: 0,
        tapadera: 0,
        enfermeria: 0,
        tapaderaVault: 0,
        upgrading: null,
      },
      pendingEvent: null,
      police: {
        patrulleroUntil: 0,
        sargentoUntil: 0,
        inspectorUntil: 0,
        comisarioUntil: 0,
        opCooldowns: {
          precintar: 0,
          redada_ruta: 0,
          orden_captura: 0,
        },
        activeEffects: {
          precintar: null,
          orden_captura: null,
        },
      },
      factions: {
        puerto: 0,
        firma: 0,
        perros: -10,
        fantasmas: 0,
      },
      districtControl,
      pendingDistrictTax: 0,
      henchmen: [],
      recruitPool: generateCandidates(Catalog, []),
      // Producción propia y Exportación Global (Era 2-3)
      exports: {
        tonsStock: 0,
        unlockedVehicles: ['lancha'],
        activeShipments: [], // { id, vehicleId, destId, tons, startedAt, endsAt, payout, risk }
        totalTonsExported: 0,
        totalExportRevenue: 0,
      },
      lastTickTs: now,
      lastWorkerSalesV: startVMin,
      lastEnergyTs: now,
      lastHourlyTs: now,
      lastLoyaltyTs: now,
      log: [
        {
          ts: now,
          vMin: startVMin,
          type: 'info',
          text: 'Día 1 · 09:30 — Empiezas en Tu Piso con 10€ y 0g. Abre el 📱 Móvil, lee a El Tuerto y ve a recoger tus primeros 5g fiados.',
        },
      ],
    };
  }

  function addLog(state, text, type = 'info', ts) {
    if (IC.Staff && IC.Staff.isWorking()) return; // Lo que hace tu gente lo cuenta El Pirri
    const actor = IC.Coop ? IC.Coop.getActorName(state) : '';
    if (actor) text = `[${actor}] ${text}`;
    state.log.unshift({
      ts: ts || nowSec(),
      vMin: typeof state.worldMinutes === 'number' ? Math.floor(state.worldMinutes) : 570,
      type,
      text,
    });
    if (state.log.length > 65) {
      state.log.length = 65;
    }
  }

  function getEffectiveStats(state) {
    let fuerzaBonus = 0;
    let routeSpeedBonus = 0;
    let hackerHeatReduction = 0;
    let hackerCustomsBonus = 0;
    let hasTapaderaAccountant = false;

    for (const h of state.henchmen) {
      if (h.life && h.life.off) continue; // Detenido, de baja o con el día libre no cuenta
      if (h.role === 'maton' && !h.activeRoute) fuerzaBonus += 2;
      if (h.trait === 'impulsivo' && !h.activeRoute) fuerzaBonus += 1;
      if (h.role === 'conductor' && !h.activeRoute) routeSpeedBonus += 0.1;
      if (h.role === 'contable') hasTapaderaAccountant = true;
      if (h.role === 'hacker' && !h.guard) {
        hackerHeatReduction += 3;
        hackerCustomsBonus += 0.05;
      }
    }

    return {
      fuerza: state.stats.fuerza + fuerzaBonus,
      labia: state.stats.labia,
      conduccion: state.stats.conduccion,
      astucia: state.stats.astucia,
      armas: state.stats.armas || 3,
      fuerzaBonus,
      routeSpeedBonus,
      hackerHeatReduction,
      hackerCustomsBonus,
      hasTapaderaAccountant,
    };
  }

  function getVaultCap(state) {
    return state.buildings.tapadera > 0 ? state.buildings.tapadera * 1200 : 0;
  }

  function getTapaderaHourlyIncome(state, now) {
    if (state.buildings.tapadera <= 0) return 0;
    const eff = getEffectiveStats(state);
    let income = state.buildings.tapadera * 150;
    if (eff.hasTapaderaAccountant) income = Math.round(income * 1.25);
    if (state.police.inspectorUntil > (now || nowSec())) income = Math.round(income * 1.15);
    return income;
  }

  function getHourlyHeatReduction(state, now) {
    const eff = getEffectiveStats(state);
    let red = state.buildings.tapadera > 0 ? state.buildings.tapadera * 5 : 4; // En Era 0 el calor baja lento (-4%/h)
    if (state.police.sargentoUntil > (now || nowSec())) red += 5;
    red += eff.hackerHeatReduction;
    // Gente que te debe una (core/quests.js)
    if (IC.Quests.perk(state, 'aviso')) red += 1;
    if (IC.Quests.perk(state, 'ventanas')) red += 1;
    if (IC.Quests.perk(state, 'licencia')) red += 2;
    if (IC.Quests.perk(state, 'toga')) red += 2;
    return red;
  }

  function getHourlyTonsProduction(state) {
    if (state.era < 1) return 0;
    const base = state.buildings.garito * 0.4 + state.buildings.enfermeria * 0.6;
    return Number(base.toFixed(2));
  }

  function getPlayerRank(respect, era) {
    let current = IC.Catalog.RANKS[0].title;
    for (const r of IC.Catalog.RANKS) {
      if (respect >= r.minRespect || (r.era && era >= r.era)) current = r.title;
    }
    return current;
  }

  function saveState(state) {
    if (IC.Staff && IC.Staff.isWorking()) return true; // Se guarda después, no a cada cosa que hace tu gente
    // Un invitado nunca pisa su propia partida, ni se guarda a medias mientras actúa otro jugador
    if (IC.Coop && IC.Coop.isSaveBlocked()) return true;
    return writeSave(state);
  }

  // --- PARTIDAS GUARDADAS: cada una en su propia clave, identificada por state.meta.id ---
  function newMeta(name, mode) {
    return {
      id: `${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`,
      name: String(name || '').replace(/\s+/g, ' ').trim().slice(0, 28) || 'Partida sin nombre',
      mode: mode === 'coop' ? 'coop' : 'solo',
      savedAt: 0,
    };
  }

  function writeSave(state) {
    try {
      state.meta.savedAt = Math.floor(Date.now() / 1000);
      state.clockOffset = Math.round((gameTime() - Date.now() / 1000) * 100) / 100;
      localStorage.setItem(SAVE_PREFIX + state.meta.id, JSON.stringify(state));
      return true;
    } catch (err) {
      return false;
    }
  }

  function isValidSave(parsed) {
    return !!(
      parsed &&
      parsed.version === 8 &&
      typeof parsed.worldMinutes === 'number' &&
      typeof parsed.cash === 'number' &&
      parsed.street &&
      Array.isArray(parsed.street.inventory) &&
      parsed.street.employers &&
      parsed.phone &&
      Array.isArray(parsed.phone.contacts) &&
      Array.isArray(parsed.phone.messages) &&
      parsed.exports
    );
  }

  // Antes solo había una partida: pasa a ser la primera de la lista
  function migrateSingleSave() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!isValidSave(parsed)) return;
      parsed.meta = newMeta('Mi partida', 'solo');
      if (writeSave(parsed)) localStorage.removeItem(SAVE_KEY);
    } catch (_) {}
  }

  // Lo que se enseña de una partida sin abrirla. away: la has pasado a otro aparato
  const summary = (s, id) => ({
    id,
    name: s.meta.name,
    mode: s.meta.mode,
    savedAt: Number(s.meta.savedAt) || 0,
    era: Number(s.era) || 0,
    day: getVirtualDay(s.worldMinutes),
    v: s.worldMinutes,
    away: !!s.meta.away,
    cash: Math.floor(s.cash),
    respect: Math.floor(s.respect),
    guests: Object.values((s.coop && s.coop.profiles) || {}).map((p) => String(p.name)),
  });
  // El texto tal como está guardado, para mandarlo a otro aparato
  const saveText = (id) => localStorage.getItem(SAVE_PREFIX + id);
  function setAway(id, on) {
    const s = JSON.parse(saveText(id));
    if (on) s.meta.away = 1;
    else delete s.meta.away;
    localStorage.setItem(SAVE_PREFIX + id, JSON.stringify(s));
  }

  function listSaves() {
    const list = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key.startsWith(SAVE_PREFIX)) continue;
      try {
        const s = JSON.parse(localStorage.getItem(key));
        if (!isValidSave(s) || !s.meta) continue;
        list.push(summary(s, key.slice(SAVE_PREFIX.length)));
      } catch (_) {}
    }
    return list.sort((a, b) => b.savedAt - a.savedAt);
  }

  function renameSave(id, name) {
    const s = loadState(id);
    if (!s) return;
    const savedAt = s.meta.savedAt;
    s.meta.name = newMeta(name, 'solo').name;
    s.meta.savedAt = savedAt;
    localStorage.setItem(SAVE_PREFIX + id, JSON.stringify(s));
  }

  // Congela la partida desde la última vez que avanzó: adelanta todas sus marcas de tiempo real hasta ahora,
  // de modo que plazos, obras y enfriamientos siguen justo donde se quedaron.
  function freezeUntil(state, now) {
    const from = state.lastTickTs || now;
    const gap = now - from;
    if (gap <= 0) return;
    const isTimestamp = (v) => typeof v === 'number' && Math.abs(v - from) < 30 * 86400;
    (function shift(obj) {
      Object.keys(obj).forEach((k) => {
        if (isTimestamp(obj[k])) obj[k] += gap;
        else if (obj[k] && typeof obj[k] === 'object') shift(obj[k]);
      });
    })(state);
  }

  // Copia independiente. La sala cooperativa y sus códigos no se comparten entre copias
  function copySave(state, name) {
    const copy = JSON.parse(JSON.stringify(state));
    copy.meta = newMeta(name, (state.meta && state.meta.mode) || 'solo');
    if (copy.coop) copy.coop.roomCode = '';
    return writeSave(copy);
  }

  // Une los mensajes sueltos con su contacto y deduce qué le gustó a cada cliente en partidas antiguas
  function repairPhone(phone, contacts) {
    phone.messages.forEach((m) => {
      if (m.contactId) return;
      const c = contacts.find((x) => x.name === m.sender);
      if (c) m.contactId = c.id;
    });
    contacts.forEach((c) => {
      if (c.liked !== undefined || !c.deals) return;
      const last = phone.messages.find((m) => m.contactId === c.id && m.kind === 'client_order' && m.status === 'done' && m.agreed);
      if (!last || last.agreed.qualityId === 'mala') return;
      const a = last.agreed;
      c.liked = { strainId: resolveValidStrainId(a.strainId), qualityId: a.qualityId, unitPrice: a.price / Math.max(1, a.grams) };
    });
    // Lo que ya te han pagado, sacado de los tratos que aún se ven en el móvil
    contacts.forEach((c) => {
      if (c.paid || !c.deals) return;
      c.paid = {};
      phone.messages.forEach((m) => {
        const a = m.contactId === c.id && m.kind === 'client_order' && m.status === 'done' && !m.isTrap && m.agreed;
        const st = a && IC.Catalog.WEED_STRAINS[a.strainId];
        const tier = a ? (IC.Catalog.WEED_QUALITIES[a.qualityId] || { tier: 0 }).tier : 0;
        const unit = a ? a.price / Math.max(1, a.grams) : 0;
        if (st && (tier >= 2 || (tier === 1 && unit <= st.prices.neutra * 1.65))) IC.People.remember(c, a.strainId, a.qualityId, unit);
      });
      if (c.liked && IC.Catalog.WEED_STRAINS[c.liked.strainId]) IC.People.remember(c, c.liked.strainId, c.liked.qualityId, c.liked.unitPrice || 0);
    });
  }

  // Partidas de antes de los encargos por momentos: lo que estaba a medias se cobra y listo
  function settleOldJobs(state, player, street) {
    const job = player.activeJob;
    if (job) state.cash += (job.job && (job.job.effectiveReward || job.job.baseReward)) || 0;
    delete player.activeJob;
    const ev = player.pendingEvent;
    const errand = street.activeErrand || (ev && ev.errand) || null;
    if (errand) {
      addContrabandLot(state, errand.itemId, errand.amount, 'neutra', true);
      const msg = ((player.phone && player.phone.messages) || []).find((m) => m.id === errand.msgId);
      if (msg) msg.status = 'done';
    }
    delete street.activeErrand;
    if (ev && !IC.Catalog.NARRATIVE_EVENTS[ev.eventId]) {
      state.cash += ev.baseReward || 0;
      player.pendingEvent = null;
    }
  }

  // Desde la Era II ya no vives en el piso: lo que escondías allí se viene contigo
  function emptyMattress(state) {
    state.cash += Math.floor((state.street && state.street.mattressCash) || 0);
    if (state.street) state.street.mattressCash = 0;
  }

  // Lo que pide y lo que escribe tienen que decir lo mismo: si no nombra ninguna variedad, le vale cualquiera
  function matchRequest(msg) {
    if (msg.kind !== 'client_order' || msg.isOutgoing || msg.picked || !msg.requestedStrainId || msg.requestedStrainId === 'any') return;
    const st = IC.Catalog.WEED_STRAINS[msg.requestedStrainId];
    if (!st || !String(msg.text || '').includes(st.name)) msg.requestedStrainId = 'any';
  }

  function normalizeState(parsed) {
    IC.Breed.repair(parsed); // Lo primero: tus variedades tienen que existir antes de mirar bolsas y plantas
    IC.Market.use(parsed);
    ensureSlots(parsed);
    delete parsed.boardJobs;
    if (parsed.street) settleOldJobs(parsed, parsed, parsed.street);
    Object.values((parsed.coop && parsed.coop.profiles) || {}).forEach((p) => settleOldJobs(parsed, p, p));
    if (!parsed.world || typeof parsed.world !== 'object') {
      parsed.world = { seed: '', tutorialContacts: ['javi_bmx', 'carla_bar'] };
      // Antes la calle no existía tras fundar el cártel: esas partidas arrancan en La Sede
      if (parsed.era > 0 && parsed.street) parsed.street.location = 'piso';
    }
    IC.Skills.ensure(parsed);
    IC.Police.ensure(parsed);
    IC.Jobs.ensure(parsed);
    IC.Crew.ensure(parsed);
    IC.War.ensure(parsed);
    IC.Road.ensure(parsed);
    IC.Quests.ensure(parsed);
    if (parsed.era > 0) IC.Climb.ensure(parsed);
    IC.Books.ensure(parsed);
    if (parsed.era > 0) emptyMattress(parsed);
    if (IC.Coop) IC.Coop.ensureCoop(parsed);
    IC.Skills.ensureProfiles(parsed);
    IC.Garden.repair(parsed);
    if (!parsed.meta) parsed.meta = newMeta('', 'solo');
    repairPhone(parsed.phone, parsed.phone.contacts);
    Object.values((parsed.coop && parsed.coop.profiles) || {}).forEach((p) =>
      repairPhone(p.phone, parsed.phone.contacts.concat(p.phone.contacts))
    );
    IC.Stash.migrate(parsed);
    if (typeof parsed.lastWorkerSalesV !== 'number') {
      parsed.lastWorkerSalesV = Math.floor(parsed.worldMinutes || 570);
    }
    if (Array.isArray(parsed.henchmen)) {
      parsed.henchmen.forEach((h) => {
        if (typeof h.iq !== 'number') h.iq = rollHenchmanIQ(h.role, h.trait);
        if (typeof h.pendingCash !== 'number') h.pendingCash = 0;
        if (typeof h.totalSoldGrams !== 'number') h.totalSoldGrams = 0;
        if (typeof h.totalEarned !== 'number') h.totalEarned = 0;
        if (typeof h.sellProgress !== 'number') h.sellProgress = 0;
        if (typeof h.stash === 'undefined') h.stash = null;
      });
    }
    if (Array.isArray(parsed.recruitPool)) {
      parsed.recruitPool.forEach((c) => {
        if (typeof c.iq !== 'number') c.iq = rollHenchmanIQ(c.role, c.trait);
      });
    }
    if (parsed.street && parsed.street.employers) {
      Object.values(IC.Catalog.STREET_EMPLOYERS).forEach((emp) => {
        if (emp.tier === 2 && !parsed.street.employers[emp.id]) return; // Aún no os han presentado
        if (!parsed.street.employers[emp.id]) {
          parsed.street.employers[emp.id] = {
            trust: emp.id === 'tuerto' ? 18 : 8,
            suspicion: 0,
            debt: 0,
            debtDueAtV: 0,
            debtOverdueNotified: false,
            deals: 0,
            stock: generateEmployerStock(emp, false),
            nextRestockV: Math.floor(parsed.worldMinutes || 570) + 720,
            backroomAskedDay: {},
            lastDialogue: emp.greeting || '¿Qué necesitas?',
            lastMood: 'neutral',
          };
        } else {
          const rel = parsed.street.employers[emp.id];
          if (typeof rel.debtDueAtV !== 'number') rel.debtDueAtV = rel.debt > 0 ? Math.floor(parsed.worldMinutes || 570) + 1440 : 0;
          if (typeof rel.debtOverdueNotified !== 'boolean') rel.debtOverdueNotified = false;
          if (!rel.backroomAskedDay || typeof rel.backroomAskedDay !== 'object') rel.backroomAskedDay = {};
          if (!rel.lastDialogue) rel.lastDialogue = emp.greeting || '¿Qué necesitas?';
          if (!rel.lastMood) rel.lastMood = 'neutral';
        }
      });
    }
    if (!Array.isArray(parsed.cityDeliveries)) {
      parsed.cityDeliveries = [];
    }
    if (parsed.phone && !Array.isArray(parsed.phone.blockedList)) {
      parsed.phone.blockedList = [];
    }
    if (parsed.phone && typeof parsed.phone.nextErrandAtV !== 'number') {
      parsed.phone.nextErrandAtV = Math.floor(parsed.worldMinutes || 570) + 3 * 1440;
    }
    if (parsed.phone && Array.isArray(parsed.phone.contacts)) {
      const allDefs = (IC.Catalog.INITIAL_KNOWN_CONTACTS || []).concat(IC.Catalog.REFERRAL_POOL || []);
      parsed.phone.contacts.forEach((c) => {
        if (!c.weedKnowledge) {
          const def = allDefs.find((d) => d.id === c.id);
          c.weedKnowledge = (def && def.weedKnowledge) || 'habitual';
        }
      });
    }
    if (parsed.phone && !Array.isArray(parsed.phone.underworldContacts)) {
      parsed.phone.underworldContacts = [];
    }
    if (!parsed.grow) {
      parsed.grow = {
        indoor: null,
        outdoor: null,
        seeds: { og_kush: 2, northern_lights: 1, mexican_sativa: 1 },
        supplies: { fert_red: 0, fert_blue: 0, fert_green: 0, neem: 0, fungicida: 0, calmag: 0 },
        upgrades: { indoorDryer: 0, outdoorRopes: 0, wateringCan: 0, pots: 0, lights: 0, soil: 0 },
      };
    } else {
      if (!parsed.grow.seeds || typeof parsed.grow.seeds !== 'object') {
        parsed.grow.seeds = { og_kush: 2, northern_lights: 1, mexican_sativa: 1 };
      }
      if (!parsed.grow.supplies || typeof parsed.grow.supplies !== 'object') {
        parsed.grow.supplies = { fert_red: 0, fert_blue: 0, fert_green: 0, neem: 0, fungicida: 0, calmag: 0 };
      }
      parsed.grow.upgrades = Object.assign(
        { indoorDryer: 0, outdoorRopes: 0, wateringCan: 0, pots: 0, lights: 0, soil: 0 },
        parsed.grow.upgrades || {}
      );
      // Migrar cultivos antiguos a estructura con fases, hidratación, cuidado y secado
      const vNowMig = Math.floor(parsed.worldMinutes || 570);
      ['indoor', 'outdoor'].forEach((k) => {
        const b = parsed.grow[k];
        if (!b) return;
        if (typeof b.endsAtV !== 'number') {
          b.startedAtV = vNowMig;
          b.endsAtV = vNowMig + 2 * 1440;
          delete b.startedAt;
          delete b.endsAt;
        }
        if (!b.status) b.status = 'growing';
        if (typeof b.hydration !== 'number') b.hydration = 85;
        if (typeof b.careScore !== 'number') b.careScore = 75;
        if (typeof b.progressV !== 'number') {
          b.progressV = Math.max(0, vNowMig - (b.startedAtV || vNowMig));
        }
        if (typeof b.durationVMins !== 'number') {
          b.durationVMins = Math.max(1440, (b.endsAtV || vNowMig + 2880) - (b.startedAtV || vNowMig));
        }
        if (typeof b.lastUpdateV !== 'number') b.lastUpdateV = vNowMig;
      });
    }
    IC.Rooms.repair(parsed);
    // Migración transparente de variedades antiguas (sour_diesel -> white_widow, green_crack -> jack_herer)
    if (parsed.street && Array.isArray(parsed.street.slots)) {
      parsed.street.slots.forEach((sl) => {
        if (sl && sl.kind !== 'contraband' && sl.strainId) {
          sl.strainId = resolveValidStrainId(sl.strainId);
        }
      });
      syncLegacyInventory(parsed);
    }
    if (parsed.street && parsed.street.employers) {
      Object.values(parsed.street.employers).forEach((rel) => {
        if (rel && Array.isArray(rel.stock)) {
          rel.stock.forEach((s) => {
            if (s && s.strainId) s.strainId = resolveValidStrainId(s.strainId);
          });
        }
      });
    }
    if (parsed.phone && Array.isArray(parsed.phone.messages)) {
      parsed.phone.messages.forEach((m) => {
        if (m.requestedStrainId && m.requestedStrainId !== 'any') {
          m.requestedStrainId = resolveValidStrainId(m.requestedStrainId);
          if (m.status === 'unread' && !m.lastOffer) matchRequest(m);
        }
        if (m.agreed && m.agreed.strainId) m.agreed.strainId = resolveValidStrainId(m.agreed.strainId);
        if (m.counterOffer && m.counterOffer.strainId) m.counterOffer.strainId = resolveValidStrainId(m.counterOffer.strainId);
      });
    }
    if (parsed.lab && parsed.lab.activeBatch && parsed.lab.activeBatch.strainId) {
      parsed.lab.activeBatch.strainId = resolveValidStrainId(parsed.lab.activeBatch.strainId);
    }
    if (Array.isArray(parsed.henchmen)) {
      parsed.henchmen.forEach((h) => {
        if (h.stash && h.stash.kind !== 'contraband' && h.stash.strainId) {
          h.stash.strainId = resolveValidStrainId(h.stash.strainId);
        }
      });
    }
    // La gente de la banda y su trabajo (Era II+). Va lo último: necesita el almacén y los contactos ya en orden
    IC.Staff.ensure(parsed);
    IC.Lab.ensure(parsed);
    IC.Pirri.ensure(parsed);
    IC.Deals.ensure(parsed);
    return parsed;
  }

  function loadState(id) {
    try {
      const parsed = JSON.parse(localStorage.getItem(SAVE_PREFIX + id));
      return isValidSave(parsed) ? normalizeState(parsed) : null;
    } catch (_) {
      return null;
    }
  }

  function deleteSave(id) {
    localStorage.removeItem(SAVE_PREFIX + id);
  }

  IC.State = {
    summary,
    saveText,
    setAway,
    emptyMattress,
    slotCount,
    storeName,
    inStore,
    noRoom,
    nowSec,
    setClock,
    setClockScale,
    resetClock,
    startClock,
    TIME_SCALES,
    clamp,
    formatWeight,
    dots,
    firstName,
    isContrabandSlot,
    formatSlotAmount,
    getSlotUnitValue,
    createEmptySlots,
    ensureSlots,
    syncLegacyInventory,
    getSlots,
    getContrabandSlots,
    getOccupiedSlotCount,
    getFirstEmptySlotIndex,
    canFitInventoryLot,
    canFitContraband,
    getContrabandGrams,
    gradeOf,
    getGramsOf,
    rollWeightedQuality,
    generateEmployerStock,
    getEmployerStrainPool,
    getTotalGrams,
    getTotalBackpackUnits,
    addInventoryLot,
    addContrabandLot,
    removeContrabandLot,
    removeInventoryLot,
    rollHenchmanIQ,
    getHenchmanSalesProfile,
    normalizeState,
    matchRequest,
    formatVirtualHM,
    sharedClock,
    spend,
    getVirtualDay,
    getDayPhase,
    generateCandidates,
    createInitialState,
    normalizeSeed,
    hashString,
    getTutorialContact,
    addLog,
    getEffectiveStats,
    getVaultCap,
    getTapaderaHourlyIncome,
    getHourlyHeatReduction,
    getHourlyTonsProduction,
    getPlayerRank,
    saveState,
    loadState,
    newMeta,
    writeSave,
    isValidSave,
    migrateSingleSave,
    listSaves,
    renameSave,
    copySave,
    freezeUntil,
    deleteSave,
  };
})(window);
