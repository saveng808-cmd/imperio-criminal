// Imperio Criminal — core/garden.js
// Jardinería: lo que sabes de plantas (nivel 1 a 10) y cómo se decide la calidad de una cosecha.
//
// La calidad es una suma de puntos: cuidado, mano, equipo, sitio, poda, abono, momento del corte... y la suerte de la semilla.
//   Mala < 35 · Neutra < 60 · Buena < 82 · Excelente
// Ni el equipo ni la mano bastan por separado: sin mano no le sacas partido al equipo, y ni con todo al máximo sale siempre bien.
// La suerte se echa al plantar (batch.luck) y ya no cambia: recargar la partida no la mejora. Lo que cambia con el nivel
// es cuándo la ves: al principio, cuando ya está seca; desde el nivel 4 notas si ha salido fuerte o floja; desde el 7 no fallas.
//
// state.garden = { lvl, xp, grown: { variedad: cosechas }, tips, tipDay }. En cooperativo cada uno tiene el suyo y
// la planta se queda con la mejor mano que la ha tocado (batch.know).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const MAX = 10;
  // Lo que pide cada nivel, contado en cosechas bien llevadas
  const NEED = { 1: 1.5, 2: 2.5, 3: 3.5, 4: 5, 5: 6.5, 6: 8, 7: 10, 8: 12, 9: 15 };
  const TITLES = ['', 'Sin idea', 'Novato', 'Aprendiz', 'Aficionado', 'Con mano', 'Buena mano', 'Cultivador', 'Veterano', 'Experto', 'Maestro'];
  const LEARN = { newStrain: 0.4, cure: 0.25, train: 0.1, water: 0.03, leaf: 0.03, nico: 0.25 };
  const SEES_LUCK = 4;
  const SEES_ALL = 7;

  const LIMITS = [['excelente', 82], ['buena', 60], ['neutra', 35], ['mala', -Infinity]];
  const BASE = 5;
  const HARD = 78; // A partir de aquí cada punto vale menos de la mitad: la perfección se resiste
  const HARD_RATE = 0.45;
  const CARE_PTS = 30;
  const KNOW_PTS = 14;
  const SITE = { optimal: 10, good: 5, ok: 0, bad: -20 };
  const SICK = -12;
  const WET = -15; // Embolsarla sin secar
  const DRY_RATE = { indoor: 0.082, outdoor: 0.105 }; // Humedad que pierde por minuto
  const CARE = { start: 45, onPoint: 4, soon: 2, late: 1, trim: 3 };

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - 300) / 1440);
  const know = (lvl) => (clamp(lvl, 1, MAX) - 1) / (MAX - 1);

  // --- LO QUE CAMBIA CON EL NIVEL ---
  const hand = (lvl) => 0.75 + 0.45 * know(lvl); // Lo que cunde cada cuidado
  const grip = (lvl) => 0.65 + 0.35 * know(lvl); // El partido que le sacas al equipo y al abono
  const spread = (lvl) => 9 - 2 * know(lvl); // Lo que puede variar de una planta a otra
  const sickMult = (lvl) => 1.3 - 0.6 * know(lvl);
  const blind = (lvl) => (lvl >= SEES_ALL ? 0 : lvl >= SEES_LUCK ? 0.5 : 1); // Qué parte de la suerte no ves

  // --- DATOS ---
  const fresh = (lvl) => ({ lvl: lvl || 1, xp: 0, grown: {}, tips: 0, tipDay: -1 });

  function ensure(state) {
    const g = state.garden;
    // Quien ya tiene un imperio no empieza sin saber regar
    if (!g || typeof g !== 'object' || !Number.isFinite(g.lvl)) state.garden = fresh([1, 4, 6][Math.min(2, state.era || 0)]);
    else {
      g.lvl = clamp(Math.round(g.lvl), 1, MAX);
      if (!Number.isFinite(g.xp)) g.xp = 0;
      if (!g.grown || typeof g.grown !== 'object') g.grown = {};
    }
    return state.garden;
  }

  // Al cargar: jardinería de cada jugador y suerte para las plantas de antes
  function repair(state) {
    ensure(state);
    Object.values((state.coop && state.coop.profiles) || {}).forEach((p) => {
      if (!p.garden || !Number.isFinite(p.garden.lvl)) p.garden = fresh(state.garden.lvl);
    });
    Object.values(IC.Catalog.GROW_PLOTS).flat().forEach((id) => {
      const b = state.grow && state.grow[id];
      if (!b) return;
      if (!Number.isFinite(b.luck)) b.luck = roll();
      if (!Number.isFinite(b.know)) b.know = state.garden.lvl;
    });
  }

  // Campana entre -2,4 y 2,4: lo normal es quedarse cerca del cero
  function roll() {
    const n = Math.random() + Math.random() + Math.random() - 1.5;
    return Number(clamp(n * 2, -2.4, 2.4).toFixed(3));
  }

  function touch(state, b) {
    b.know = Math.max(b.know || 1, ensure(state).lvl);
  }

  // --- CALIDAD ---
  const qualityAt = (pts) => LIMITS.find(([, min]) => pts >= min)[0];

  // Lo que se espera que gane en cuidado una planta bien atendida, de aquí a que madure
  function expectedCare(state, envId, lvl, vMins, share) {
    const can = IC.Actions.getGrowEquipTier(state, 'wateringCan').current;
    const waterings = (vMins * DRY_RATE[envId] * (can.dryRateMult || 1)) / 58;
    return hand(lvl) * (waterings * (CARE.onPoint + (can.careBonus || 0)) + (can.steadyCare || 0) * share);
  }

  // Los puntos, pieza a pieza. now: lo que suma; top: lo que podría sumar
  function pieces(state, b, wet) {
    const A = IC.Actions;
    const lvl = b.know || 1;
    const indoor = b.envId === 'indoor';
    const at = b.plotId || b.envId; // La habitación: cada una tiene su equipo
    const growing = b.status === 'growing';
    const left = growing ? 1 - A.getGrowPct(b) / 100 : 0;
    const care = clamp((b.careScore || 0) + (growing ? expectedCare(state, b.envId, lvl, (b.durationVMins || 0) * left, left) + CARE.trim : 0), 0, 100);
    const drying = b.status === 'drying' || b.status === 'ready_bag';
    const dryList = IC.Catalog.GROW_DRYING_UPGRADES[b.envId];
    const dry = dryList[drying && Number.isFinite(b.dryUpgradeLvl) ? b.dryUpgradeLvl : A.getGrowDryingUpgrade(state, at).lvl] || dryList[0];
    const fert = IC.Catalog.GROW_FERTILIZERS[b.fertilizerId];
    const best = (tiers) => tiers[tiers.length - 1].qualityPts;
    const g = grip(lvl);
    // Lo que suma una pieza del equipo y lo que sumaría la mejor
    const gear = (id, kind) => {
      const t = A.getGrowEquipTier(state, kind, at);
      return { id, now: (t.current.qualityPts || 0) * g, top: best(t.def.tiers) * g };
    };
    const list = [
      { id: 'care', now: (care / 100) * CARE_PTS, top: CARE_PTS },
      { id: 'know', now: know(lvl) * KNOW_PTS, top: KNOW_PTS },
      { id: 'site', now: SITE[b.rating] || 0, top: SITE.optimal },
      { id: 'train', now: A.getTraining(b).qualityPts, top: IC.Catalog.GROW_TRAINING.lst.qualityPts },
      { id: 'ripe', now: (growing ? IC.Catalog.GROW_RIPENESS.peak : A.getRipeness(b)).qualityPts, top: IC.Catalog.GROW_RIPENESS.peak.qualityPts },
      gear('room', indoor ? 'lights' : 'soil'),
      { id: 'dry', now: wet ? WET : dry.qualityPts * g, top: best(dryList) * g },
      { id: 'sick', now: b.diseaseId ? SICK : 0, top: 0 },
      { id: 'wits', now: IC.Skills.cropBonus(IC.State.getEffectiveStats(state).astucia), top: 0 },
      { id: 'gene', now: IC.Breed.mods(b.strainId).quality, top: 0 }, // Lo que ha heredado, si es una tuya
    ];
    if (indoor) list.push(gear('pots', 'pots'));
    if (state.era > 0) list.push(indoor ? gear('air', 'fan') : gear('cover', 'cover')); // En el piso no hay más que una ventana
    if (fert && fert.qualityPts) list.push({ id: fert.qualityPts > 0 ? 'fert' : 'red', now: fert.qualityPts * (fert.qualityPts > 0 ? g : 1), top: 0 });
    const sum = BASE + list.reduce((s, p) => s + p.now, 0);
    return { list, dry, lvl, total: sum > HARD ? HARD + (sum - HARD) * HARD_RATE : sum };
  }

  // Área de la campana por debajo de z
  function under(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const tail = 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - tail : tail;
  }

  // Probabilidad de cada calidad, en % enteros que suman 100
  function oddsOf(mean, sd) {
    const above = (min) => (sd < 0.5 ? (mean >= min ? 1 : 0) : 1 - under((min - mean) / sd));
    const top = above(82);
    const good = above(60);
    const mid = above(35);
    const raw = { mala: 1 - mid, neutra: mid - good, buena: good - top, excelente: top };
    const out = {};
    Object.keys(raw).forEach((k) => (out[k] = Math.round(raw[k] * 100)));
    const most = Object.keys(out).reduce((a, k) => (out[k] > out[a] ? k : a), 'neutra');
    out[most] += 100 - Object.values(out).reduce((s, n) => s + n, 0);
    return out;
  }

  // Lo que va a salir de verdad
  const finalPts = (state, b, wet) => {
    const p = pieces(state, b, wet);
    return p.total + (b.luck || 0) * spread(p.lvl);
  };

  // Lo que TÚ sabes que va a salir: con poca mano, solo a ojo. Ya seca, se ve sin más
  function forecast(state, b, wet) {
    const p = pieces(state, b, wet);
    const hidden = b.status === 'ready_bag' || !Number.isFinite(b.luck) ? (b.status === 'ready_bag' ? 0 : 1) : blind(ensure(state).lvl);
    const sd = spread(p.lvl);
    const mean = p.total + (b.luck || 0) * sd * (1 - hidden);
    const odds = oddsOf(mean, sd * hidden);
    const likely = Object.keys(odds).filter((k) => odds[k] >= 18);
    return { total: Math.round(mean), qualityId: qualityAt(mean), odds, likely, sure: hidden === 0, dryDef: p.dry, brakes: brake(p) };
  }

  // Lo que más la frena: como mucho dos cosas, y solo si pesan
  const brake = (p) =>
    p.list
      .map((x) => ({ id: x.id, gap: x.top - x.now }))
      .filter((x) => x.gap >= 3)
      .sort((a, b) => b.gap - a.gap)
      .slice(0, 2)
      .map((x) => x.id);

  // Antes de plantar: qué saldría aquí con esta semilla, cuidándola bien
  function preview(state, plotId, rating, fertId, vMins, strainId) {
    const lvl = ensure(state).lvl;
    return forecast(state, { envId: IC.Rooms.envOf(plotId), plotId, strainId, rating, fertilizerId: fertId, status: 'growing', careScore: CARE.start, progressV: 0, durationVMins: vMins, know: lvl, luck: NaN });
  }

  // Lo que mejora una compra: de lo que cambia (menos malas, más buenas o más excelentes), lo que más se nota
  function boost(state, kind, plotId) {
    const g = state.grow;
    const shared = kind === 'wateringCan';
    const lvl = IC.Rooms.level(state, kind, plotId);
    const at = (n) => {
      const grow = shared
        ? { upgrades: Object.assign({}, g.upgrades, { wateringCan: n }) }
        : { rooms: Object.assign({}, g.rooms, { [plotId]: Object.assign({}, g.rooms[plotId], { [kind]: n }) }) };
      const o = preview(Object.assign({}, state, { grow: Object.assign({}, g, grow) }), plotId, 'optimal', '', 3 * 1440).odds;
      return { bad: o.mala, good: o.buena + o.excelente, top: o.excelente };
    };
    const a = at(lvl);
    const b = at(lvl + 1);
    const main = ['top', 'good', 'bad'].sort((x, y) => Math.abs(b[y] - a[y]) - Math.abs(b[x] - a[x]))[0];
    return b[main] !== a[main] ? { kind: main, now: a[main], next: b[main] } : null;
  }

  // Cómo ha salido la planta, si ya tienes ojo para verlo
  function vigour(state, b) {
    if (ensure(state).lvl < SEES_LUCK || !Number.isFinite(b.luck)) return '';
    return b.luck >= 0.6 ? 'strong' : b.luck <= -0.6 ? 'weak' : 'plain';
  }

  // --- APRENDER ---
  // Devuelve la frase de haber subido de nivel, o nada
  function learn(state, amount) {
    IC.Trade.did(state, 'jardinero', amount < 0.05 ? 1 : amount < 0.2 ? 2 : amount < 0.4 ? 3 : 5);
    const g = ensure(state);
    if (g.lvl >= MAX) return '';
    g.xp += amount;
    let up = '';
    while (g.lvl < MAX && g.xp >= NEED[g.lvl]) {
      g.xp -= NEED[g.lvl];
      g.lvl += 1;
      up = `¡Jardinería nivel ${g.lvl}! ${UNLOCK[g.lvl] || `${TITLES[g.lvl]}.`}`;
      IC.State.addLog(state, up, 'success');
    }
    if (g.lvl >= MAX) g.xp = 0;
    return up;
  }

  const UNLOCK = {
    3: 'Nico ya te vende un semillero para cruzar tus propias variedades.',
    [SEES_LUCK]: 'Ya notas qué plantas han salido fuertes.',
    [SEES_ALL]: 'Miras una planta y sabes lo que va a dar.',
    [MAX]: 'Nadie en la ciudad sabe más que tú de esto.',
  };

  function onHarvest(state, b, wet) {
    const g = ensure(state);
    const isNew = !g.grown[b.strainId];
    g.grown[b.strainId] = (g.grown[b.strainId] || 0) + 1;
    return learn(state, (0.5 + 0.5 * clamp((b.careScore || 0) / 100, 0, 1)) * (wet ? 0.5 : 1) + (isNew ? LEARN.newStrain : 0));
  }

  // Cuánto sube el cuidado al regar con esta humedad
  function waterGain(state, hydration) {
    const bonus = IC.Actions.getGrowEquipTier(state, 'wateringCan').current.careBonus || 0;
    const base = hydration < 18 ? CARE.late : hydration <= 58 ? CARE.onPoint + bonus : CARE.soon;
    return Math.max(1, Math.round(base * hand(ensure(state).lvl) * 10) / 10);
  }

  // --- NICO: un consejo al día ---
  const canAsk = (state) => ensure(state).tipDay !== dayOf(vNow(state));

  function askNico(state) {
    if (state.era === 0 && state.street.location !== 'growshop') return { ok: false, message: 'Nico está en el Grow Shop. Pásate por allí.' };
    if (!canAsk(state)) return { ok: false, message: 'Nico ya te ha contado bastante por hoy. Mañana más.' };
    const g = ensure(state);
    g.tipDay = dayOf(vNow(state));
    g.tips = (g.tips || 0) + 1;
    const up = learn(state, LEARN.nico);
    IC.State.saveState(state);
    return { ok: true, message: up || 'Apuntado. Algo más sabes hoy.' };
  }

  // El consejo de hoy, para tenerlo delante mientras compras
  function todaysTip(state) {
    const list = IC.Garden.TIPS;
    return canAsk(state) ? '' : list[(Math.max(1, ensure(state).tips) - 1) % list.length];
  }

  // Cada uno es verdad en el juego
  const TIPS = [
    'No la riegues cada vez que la mires. Espera a que baje de la mitad: ahí es cuando lo agradece.',
    'Por debajo de un cuarto de humedad ya lo está pasando mal. Y se nota al final.',
    'Las hojas secas, fuera. Dos o tres juntas y te viene la plaga sola.',
    'Guíale las ramas cuando va por un cuarto de su vida. Le da luz a todo y sale mejor.',
    'La punta se poda para sacar más gramos, no para que salga más buena. No te líes.',
    'La índica, al armario. La sativa, al sol. Si las cambias, tiras la semilla.',
    'Si te llevas una sativa y no tienes patio, guárdala. Una semilla aguanta años en un cajón.',
    'La mitad de la calidad se pierde secando en una caja. Lo de colgarla bien no es capricho.',
    'El abono rojo engorda y estropea. Para la esquina vale. Para gente fina, no.',
    'El verde guárdalo para una planta que haya salido fuerte. En una floja es tirar el dinero.',
    'Dos plantas de la misma bolsa no salen iguales. Con los años lo ves en cuanto asoman.',
    'Cuando la resina se pone blanca, corta. Si se pone ámbar, llegas tarde.',
    'El mejor foco del mundo no riega por ti. Primero la mano, luego el aparato.',
    'Prueba variedades distintas. Con la misma siempre aprendes lo mismo.',
    'Si la ves con bichos, no esperes a mañana. Cada hora que pasa se la come.',
    'Yo llevo veinte años y todavía me sale alguna regular. Es una planta, no una fábrica.',
  ];

  // Todo lo que enseña la ficha
  function view(state) {
    const g = ensure(state);
    const l = g.lvl;
    const next = l < MAX ? l + 1 : l;
    const pct = (n) => `${Math.round(n * 100)}%`;
    const eye = (n) => (n >= SEES_ALL ? 'Siempre aciertas' : n >= SEES_LUCK ? 'Ves si sale fuerte' : 'Nada claro');
    const row = (label, f) => ({ label, now: f(l), next: l < MAX ? f(next) : '' });
    return {
      lvl: l,
      max: l >= MAX,
      title: TITLES[l],
      pct: l >= MAX ? 100 : Math.min(99, Math.floor((g.xp / NEED[l]) * 100)),
      left: l >= MAX ? 0 : Math.max(1, Math.ceil((NEED[l] - g.xp) / 0.9)),
      strains: Object.keys(g.grown).length,
      crops: Object.values(g.grown).reduce((s, n) => s + n, 0),
      perks: [
        row('Lo que cunde cada cuidado', (n) => pct(hand(n))),
        row('Partido que sacas al equipo', (n) => pct(grip(n))),
        row('Riesgo de plagas', (n) => pct(sickMult(n))),
        row('A simple vista', eye),
      ],
    };
  }

  IC.Garden = {
    MAX, SEES_LUCK, SEES_ALL, LEARN, CARE, DRY_RATE, TIPS,
    fresh, ensure, repair, roll, touch, hand, sickMult, qualityAt, finalPts, forecast, preview, boost, vigour, learn, onHarvest, waterGain, canAsk, askNico, todaysTip, view,
  };
})(window);
