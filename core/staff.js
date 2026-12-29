// Imperio Criminal — core/staff.js
// El trabajo de tu gente desde la Era II: cuánto rinde cada uno según el trato, la presión y la disciplina, lo que hace
// cada oficio (jardinero, chaval del barrio, repartidor, contable, matón y hacker; los químicos, en core/lab.js), los
// sueldos, los fichajes y los tonos con los que puedes hablarles. Su vida fuera del trabajo está en core/crew.js y los textos en data/staff.js.
//
// h.work = lo que se guarda de cada uno (ver settle). El trato es h.loyalty, el mismo número de siempre.
// state.staff = lo de todos: { keeper: quién lleva cada sitio, plan: qué se planta en él, hold: lo que se reservó en su día,
//   spare: true si lo que no se encarga a nadie se guarda en el almacén, sat: barrios ya servidos, bribe: policías que se pagan solos, now: lo que ha pasado hoy }
//
// Aquí nadie toca los números a escondidas: el jardinero riega y corta con las mismas acciones que tú.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.StaffData;
  const A = Object.assign({}, IC.Actions); // Las acciones tal cual, sin el filtro del cooperativo

  const DAY = 1440;
  const STEP = 10; // Se calcula de diez en diez minutos
  const LONG_AGO = -99999;
  const TOP = 5;
  const XP = [0, 0, 110, 320, 700, 1400]; // Lo que hace falta para cada nivel
  const TONE_EVERY = 7 * 60;
  const INSPECT_EVERY = 6 * 60;
  const BURN = 75; // Desde esta presión se quema
  const REFRESH = 100;

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  const toward = (n, goal, by) => (n > goal ? Math.max(goal, n - by) : Math.min(goal, n + by));
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const minOf = (v) => ((Math.floor(v) % DAY) + DAY) % DAY;
  const hourOf = (v) => minOf(v) / 60;
  const dayOf = (v) => Math.floor((v - 360) / DAY); // El día empieza a las 6:00
  const payOf = (v) => Math.floor((v - 480) / DAY); // Se cobra a las 8:00
  const first = (h) => IC.State.firstName(h.name);
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const weight = (g) => IC.State.formatWeight(g);
  const contract = (t) => t.replace(/ de el /g, ' del ').replace(/ a el /g, ' al ');
  // El dinero se mueve siempre diciendo por qué: así las cuentas cuadran
  const pay = (state, cat, n) => IC.Books.move(state, cat, n);
  const byId = (state, id) => IC.Crew.byId(state, id);
  const roleOf = (h) => IC.Catalog.HENCHMAN_ROLES[h.role];
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const qualityOf = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;

  // Mientras trabaja tu gente, sus idas y venidas no llenan el registro ni guardan la partida a cada paso
  let working = false;
  function as(state, h, run) {
    const mine = state.garden;
    working = true;
    try {
      if (h && h.role === 'jardinero') state.garden = IC.Garden.fresh(HAND[h.work.lvl]);
      return run();
    } finally {
      if (h && h.role === 'jardinero') state.garden = mine;
      working = false;
    }
  }
  const HAND = [0, 3, 4, 6, 8, 10]; // La mano que tiene con las plantas en cada nivel

  // =========================================================================
  // CÓMO ES Y CÓMO RINDE CADA UNO
  // =========================================================================
  const temperOf = (h) => D.TEMPERS[h.work.temper] || D.TEMPERS.currante;

  function settle(state, h) {
    if (h.work) return h.work;
    const ids = Object.keys(D.TEMPERS);
    const temper = D.TEMPERS[h.temper] ? h.temper : ids[IC.State.hashString(`caracter|${h.name}`) % ids.length];
    // Quien ya estaba contigo de antes llega con lo aprendido
    const lvl = clamp(h.lvl || (h.isLieutenant ? 4 : h.completedJobs >= 6 ? 3 : h.completedJobs >= 2 ? 2 : 1), 1, TOP);
    const T = D.TEMPERS[temper];
    h.work = {
      temper,
      known: h.completedJobs > 1, // ¿Sabes ya cómo es? A quien lleva tiempo contigo, sí
      lvl,
      xp: XP[lvl],
      press: T.press,
      firm: clamp(T.firm + rnd(-6, 6), 5, 95),
      since: vNow(state),
      last: null, // Lo último que ha hecho bien o mal: { v, kind, what, used }
      said: null, // Vuestra última charla: { v, tone, you, back, change }
      tones: 0,
      toneV: LONG_AGO,
      owed: 0, // Días que le debes
      raise: 0, // % que ha conseguido de más
      slips: 0,
      busyV: 0,
      act: '',
      sell: 0, // Gramos que le da tiempo a mover
      split: { contactos: 0, barrio: 0, lab: 0 },
      today: 0, // Gramos que lleva hoy
      trip: null,
      again: null,
      jobs: [], // Lo que le has encargado vender: ver giveJob
      shops: false, // Los jardineros con oficio pueden ir ellos a por semillas
    };
    delete h.temper;
    delete h.lvl;
    if (h.life) h.life.cut = roleOf(h).cut || 0;
    giveBack(state, h);
    return h.work;
  }

  // Antes repartías tú la hierba a cada uno: lo que no había vendido vuelve al almacén en cuanto quepa
  function giveBack(state, h) {
    if (!h.stash || !(h.stash.grams > 0) || !IC.Crew.isFree(h) || !IC.State.canFitInventoryLot(state, h.stash.strainId, h.stash.qualityId, h.stash.grams)) return;
    IC.State.addInventoryLot(state, h.stash.strainId, h.stash.qualityId, h.stash.grams);
    h.stash = null;
    h.sellProgress = 0;
  }

  const fresh = () => ({ grams: 0, contactos: 0, barrio: 0, lab: 0, batches: [], harvest: [], trips: [], slips: [], ups: [], wages: 0, unpaid: [], bribes: 0, cash: 0, short: 0, friends: [], burnt: [] });

  function ensure(state) {
    if (!(state.era > 0)) return null;
    const v = vNow(state);
    if (!state.staff || typeof state.staff !== 'object') {
      state.staff = { atV: Math.floor(v / STEP) * STEP, day: dayOf(v), paid: payOf(v), keeper: {}, plan: {}, hold: {}, sat: {}, bribe: {}, inspectV: LONG_AGO, dryV: 0, now: fresh(), was: null, pooled: false };
      handOver(state);
    }
    if (!Array.isArray(state.henchmen)) state.henchmen = [];
    state.henchmen.forEach((h) => settle(state, h));
    const st = state.staff;
    if (!st.pooled || (state.recruitPool || []).some((c) => !c.temper)) {
      st.pooled = true;
      renewPool(state);
    }
    return st;
  }

  // Al montar la banda, tus clientes dejan de escribirte: lo que estaba a medias se cierra. Las citas ya hechas, no
  function handOver(state) {
    const v = vNow(state);
    IC.Stash.readyAll(state);
    const phones = [IC.Coop ? IC.Coop.hostPhoneOf(state) : state.phone].concat(Object.values((state.coop && state.coop.profiles) || {}).map((p) => p.phone));
    phones.forEach((phone) =>
      ((phone && phone.messages) || []).forEach((m) => {
        if (m.kind !== 'client_order' || m.status !== 'unread') return;
        m.status = 'expired';
        m.ask = null;
        m.chatLog = (m.chatLog || [{ from: 'client', text: m.text, vMin: m.vMin || v }]).concat({ from: 'me', text: 'A partir de ahora te atiende mi gente. No te va a faltar de nada.', vMin: v });
      })
    );
  }

  const capacity = (state) => (state.era > 0 ? 1 + 3 * Math.max(1, state.buildings.garito || 1) : 0);
  const count = (state, role) => state.henchmen.filter((h) => h.role === role).length;
  const present = (h) => IC.Crew.isFree(h) && !h.guard && !h.activeRoute;
  const free = (h) => present(h) && !(h.work && h.work.trip);
  const crewOf = (state, role) => state.henchmen.filter((h) => h.role === role && h.work);
  // Quien está fuera, en un negocio de los grandes, no está en su puesto
  const onDuty = (state, role) => crewOf(state, role).filter((h) => present(h) && !(h.work.trip && h.work.trip.deal));

  // Ritmo: con más presión se hace más... hasta que se quema
  const pace = (h) => clamp(0.65 + 0.0075 * h.work.press, 0.6, 1.3);
  // Cuidado: lo pendiente que está de lo suyo
  const care = (h) => clamp(0.3 + 0.007 * h.work.firm, 0.3, 1);
  const mood = (h) => clamp(0.85 + (h.loyalty - 30) * 0.0036, 0.78, 1.1);
  const skill = (h) => 0.85 + 0.075 * h.work.lvl;
  const output = (h) => pace(h) * (0.5 + 0.5 * care(h)) * mood(h);
  // Lo probable que es que algo le salga mal
  function slipChance(h, base) {
    const w = h.work;
    const T = temperOf(h);
    return clamp(base * (1.15 - care(h)) * (w.press >= BURN ? 1.7 : 1) * (w.temper === 'nervioso' && w.press >= 60 ? 1.4 : 1) * (T.fine ? 0.35 : 1), 0, 0.9);
  }

  // Cómo os lleváis, juntando el trato y la presión. Cambia lo que rinde un químico y lo que te cuenta (core/lab.js)
  function bondOf(h) {
    const hard = h.work.press >= 60;
    if (h.loyalty < 42) return hard ? 'miedo' : 'distancia';
    if (!h.work.known) return 'nuevo'; // La confianza no llega el primer día
    return h.loyalty < 65 ? 'trabajo' : hard ? 'equipo' : 'amigos';
  }

  const levelName = (h) => (IC.Crew.isFemale(h.name) ? D.LEVELS_F : D.LEVELS)[h.work.lvl];
  function wageOf(h) {
    const base = roleOf(h).wage || 0;
    return base ? round5(base * (0.85 + 0.15 * (h.work ? h.work.lvl : h.lvl || 1)) * (1 + ((h.work && h.work.raise) || 0) / 100)) : 0;
  }

  // Lo que da para un halago o una bronca
  function good(h, v, what) {
    h.work.last = { v, kind: 'bien', what: contract(what) };
  }
  function bad(state, h, v, what) {
    h.work.last = { v, kind: 'mal', what: contract(what) };
    h.work.slips += 1;
    noted(state, 'slips', { who: first(h), what: contract(what) });
  }
  // Lo que ha pasado hoy, para que El Pirri te lo cuente por la mañana
  function noted(state, what, data) {
    const list = state.staff.now[what] || (state.staff.now[what] = []);
    if (list.length < 20) list.push(data);
  }

  function gain(state, h, n, v) {
    const w = h.work;
    w.xp += n * (0.6 + 0.4 * care(h));
    while (w.lvl < TOP && w.xp >= XP[w.lvl + 1]) {
      w.lvl += 1;
      if (w.lvl >= 4) h.isLieutenant = true;
      good(h, v, 'lo de estos días');
      noted(state, 'ups', { who: first(h), id: h.id, lvl: w.lvl });
    }
  }

  // =========================================================================
  // HABLAR CON ELLOS: cuatro tonos
  // =========================================================================
  const lastOf = (h, v) => (h.work.last && !h.work.last.used && v - h.work.last.v < 1.5 * DAY ? h.work.last.kind : '');

  function effect(state, h, toneId) {
    const w = h.work;
    let [loy, press, firm] = temperOf(h).tones[toneId];
    const ctx = lastOf(h, vNow(state));
    const burnt = w.press >= BURN;
    const push = toneId === 'prisa' || toneId === 'firme';
    let unfair = false;
    if (ctx === 'bien') {
      if (toneId === 'reconocer') loy = Math.max(loy, 2) * 1.5;
      if (toneId === 'firme') {
        loy = Math.min(loy, -3) * 1.8;
        unfair = true;
      }
    } else if (ctx === 'mal') {
      if (toneId === 'reconocer') firm -= 5;
      if (toneId === 'firme') {
        loy *= 0.4;
        if (firm > 0) firm *= 1.4;
      }
    }
    if (burnt) loy = push ? Math.min(loy, -3) * 2 : toneId === 'aflojar' ? Math.max(loy, 2) * 1.6 : loy;
    // Con labia caen mejor los halagos y con fuerza te hacen más caso
    const eff = IC.State.getEffectiveStats(state);
    if (!push) loy += Math.max(0, eff.labia - 3) * 0.3 + (loy > 0 ? IC.Trade.warmth(state) : 0);
    else if (firm > 0) firm += Math.max(0, eff.fuerza - 3) * 0.35;
    return { loy: Math.round(loy), press: Math.round(press), firm: Math.round(firm), ctx, burnt, unfair };
  }

  // Lo que esperas que pase, según lo bien que conozcas a la persona
  function guess(state, h, toneId) {
    if (h.work.known) return effect(state, h, toneId);
    const [loy, press, firm] = D.TONES[toneId].base;
    return { loy, press, firm };
  }

  function whyNoTone(state, h) {
    const w = h.work;
    const v = vNow(state);
    if (h.life.off) return 'Ahora no está';
    if (w.trip) return 'Está en la carretera';
    if (v - w.toneV < TONE_EVERY) return `Ya habéis hablado. A partir de las ${IC.State.formatVirtualHM(w.toneV + TONE_EVERY)}`;
    return '';
  }

  function tone(state, id, toneId) {
    ensure(state);
    const h = byId(state, id);
    if (!h || !h.work || !D.TONES[toneId]) return fail('Ya no está en la banda.');
    const why = whyNoTone(state, h);
    if (why) return fail(`${first(h)}: ${why.charAt(0).toLowerCase()}${why.slice(1)}.`);
    const w = h.work;
    const v = vNow(state);
    const e = effect(state, h, toneId);
    const was = { loy: h.loyalty, press: w.press, firm: w.firm };
    IC.Crew.shift(h, e.loy);
    w.press = clamp(Math.round(w.press + e.press), 0, 100);
    w.firm = clamp(Math.round(w.firm + e.firm), 0, 100);
    const fill = (t) => IC.Crew.fill(state, h, { que: w.last ? w.last.what : '' }, t);
    const you = fill(pick(D.YOU[toneId][e.ctx || 'any']));
    const back = fill(pick(e.burnt ? D.BURNT[toneId] : e.unfair ? D.UNFAIR : D.BACK[w.temper][toneId]));
    if (e.ctx) w.last.used = true;
    w.toneV = v;
    w.tones += 1;
    IC.Trade.did(state, 'jefe', 1);
    const learnt = !w.known && w.tones >= 2;
    if (learnt) w.known = true;
    w.said = { v, tone: toneId, you, back, change: [h.loyalty - was.loy, w.press - was.press, w.firm - was.firm], learnt };
    IC.Skills.practice(state, toneId === 'reconocer' || toneId === 'aflojar' ? 'labia' : 'fuerza', 0.12);
    return ok(`${first(h)}: ${back}`, { change: w.said.change, learnt });
  }

  // =========================================================================
  // PASAR REVISTA: el resultado de mirar las cámaras. seen = "puesto.aciertos.fallos,..."
  // =========================================================================
  const inspectLeft = (state) => Math.max(0, ((state.staff && state.staff.inspectV) || LONG_AGO) + INSPECT_EVERY * IC.Trade.watchEvery(state) - vNow(state));
  const watchable = (state) => state.henchmen.filter((h) => h.work && !h.life.off);

  function inspect(state, seen) {
    const st = ensure(state);
    if (!st) return fail('Aún no tienes banda.');
    if (inspectLeft(state) > 0) return fail('Ya has pasado revista hace un rato.');
    const list = watchable(state);
    if (!list.length) return fail('No hay nadie trabajando.');
    st.inspectV = vNow(state);
    IC.Trade.did(state, 'jefe', 3);
    const lines = [];
    String(seen || '').split(',').forEach((part) => {
      const [i, hits, miss] = part.split('.').map((n) => Math.floor(Number(n)));
      const h = list[i];
      if (!h || !(hits >= 0) || !(miss >= 0)) return;
      const w = h.work;
      const n = Math.min(4, hits);
      const wrong = Math.min(3, miss);
      const was = { firm: w.firm, loy: h.loyalty };
      if (n) {
        w.firm = clamp(w.firm + 3 + n * 4, 0, 100);
        w.press = clamp(w.press + 2 * n, 0, 100);
      }
      if (wrong) IC.Crew.shift(h, -3 * wrong);
      lines.push({ id: h.id, hits: n, wrong, firm: w.firm - was.firm, loy: h.loyalty - was.loy, say: IC.Crew.fill(state, h, {}, pick(wrong > n ? D.INNOCENT : D.CAUGHT[h.role] || D.INNOCENT)) });
    });
    // Saber que miras ya sirve de algo
    list.forEach((h) => (h.work.firm = clamp(h.work.firm + 2, 0, 100)));
    const caught = lines.reduce((s, l) => s + l.hits, 0);
    IC.State.addLog(state, caught ? `Pasas revista: pillas ${caught} ${caught === 1 ? 'escaqueo' : 'escaqueos'}.` : 'Pasas revista y todo el mundo está a lo suyo.', 'info');
    return ok('', { lines });
  }

  // =========================================================================
  // JARDINEROS
  // =========================================================================
  const CHORES = {
    guardar: { mins: 25, xp: 10 },
    cortar: { mins: 40, xp: 8 },
    curar: { mins: 20, xp: 6 },
    regar: { mins: 12, xp: 3 },
    hojas: { mins: 10, xp: 1 },
    guiar: { mins: 25, xp: 5 },
    plantar: { mins: 30, xp: 4 },
  };
  const maxRooms = (h) => (h.work.lvl >= 4 ? 4 : h.work.lvl >= 2 ? 3 : 2);
  const roomsOf = (state, h) => IC.Rooms.all().filter((id) => state.staff && state.staff.keeper[id] === h.id);
  const keeperOf = (state, plotId) => (state.staff && state.staff.keeper[plotId] ? byId(state, state.staff.keeper[plotId]) : null);
  // ¿Hay ahora mismo alguien pendiente de esta planta? Entonces no hace falta avisarte
  const isKept = (state, plotId) => {
    const h = keeperOf(state, plotId);
    return !!h && IC.Crew.isFree(h);
  };
  const planOf = (state, plotId) => Object.assign({ strainId: '', fertId: 'any' }, state.staff && state.staff.plan[plotId]);
  const place = (state, id) => IC.Rooms.place(state, id);

  // Qué semilla va en un sitio: la que has dicho tú o, si le dejas elegir, la que mejor le va de las que hay
  function seedFor(state, plotId) {
    const seeds = (state.grow && state.grow.seeds) || {};
    const plan = planOf(state, plotId);
    if (plan.strainId) return seeds[plan.strainId] > 0 ? plan.strainId : '';
    const env = IC.Rooms.envOf(plotId);
    const rank = (id) => ({ optimal: 3, good: 2, ok: 1, bad: 0 }[IC.Catalog.evaluateGrowMatch(id, env).rating] || 0);
    const own = (id) => (IC.Breed.isMade(id) ? 1 : 0); // Las que has creado tú, solo si no queda otra cosa o se lo dices
    return Object.keys(seeds).filter((id) => seeds[id] > 0 && IC.Catalog.WEED_STRAINS[id]).sort((a, b) => own(a) - own(b) || rank(b) - rank(a) || seeds[b] - seeds[a])[0] || '';
  }

  // Lo que le impide seguir en un sitio, dicho en pocas palabras. '' = nada
  function lackIn(state, plotId) {
    const b = state.grow && state.grow[plotId];
    if (!b) {
      if (A.getMissingGrowGear(state, plotId).length) return { kind: 'equipo', text: `Falta equipo en ${place(state, plotId)}` };
      if (!seedFor(state, plotId)) {
        const want = planOf(state, plotId).strainId;
        return { kind: 'semillas', text: want ? `Sin semillas de ${strainName(want)}` : 'Sin semillas' };
      }
      return null;
    }
    if (b.status === 'growing' && b.diseaseId) {
      const dis = IC.Catalog.GROW_DISEASES[b.diseaseId];
      const rem = dis && IC.Catalog.GROW_REMEDIES[dis.remedyId];
      if (rem && !((state.grow.supplies || {})[rem.id] > 0) && (IC.Shop.suppliesLeft(state, rem.id) < 1 || state.cash < rem.cost * 2)) return { kind: 'remedio', text: `Falta ${rem.name.split(' · ')[0].toLowerCase()} para ${place(state, plotId)}` };
    }
    if (b.status === 'ready_bag' && !IC.State.canFitInventoryLot(state, b.strainId, IC.Garden.qualityAt(IC.Garden.finalPts(state, b, false)), A.cropGrams(state, b, false))) return { kind: 'lleno', text: 'No cabe la cosecha en el almacén' };
    return null;
  }

  function chores(state, h, v) {
    const late = hourOf(v) >= 20;
    const win = IC.Catalog.GROW_TRAINING_WINDOW;
    const list = [];
    const add = (id, kind, k) => list.push({ id, kind, k });
    roomsOf(state, h).forEach((id) => {
      const b = state.grow[id];
      const lack = lackIn(state, id);
      if (!b) {
        if (!lack) add(id, 'plantar', 1);
        else if (lack.kind === 'semillas' && h.work.shops && canShop(state, id)) add(id, 'comprar', 0.8);
        return;
      }
      if (b.status === 'ready_bag') {
        if (!lack) add(id, 'guardar', 1.4);
      } else if (b.status === 'ready_harvest') add(id, 'cortar', 1.4);
      else if (b.status === 'growing') {
        const hyd = b.hydration || 0;
        const pct = A.getGrowPct(b);
        if (b.diseaseId && !lack) add(id, 'curar', 1.7);
        if (hyd < 82 && (hyd <= 50 || (late && hyd < 78))) add(id, 'regar', hyd < 20 ? 2.2 : 1.3);
        if ((b.deadLeaves || []).length) add(id, 'hojas', 0.8);
        if (!b.training && pct >= win.minPct + 3 && pct <= win.maxPct) add(id, 'guiar', 0.9);
      }
    });
    return list.sort((a, b) => b.k - a.k);
  }

  // La semilla que iría a comprar si le dejas
  function wantedSeed(state, plotId) {
    const plan = planOf(state, plotId);
    if (plan.strainId) return IC.Shop.seedsLeft(state, plan.strainId) > 0 ? plan.strainId : '';
    const env = IC.Rooms.envOf(plotId);
    return Object.keys(IC.Catalog.WEED_STRAINS)
      .filter((id) => IC.Shop.seedsLeft(state, id) > 0 && IC.Catalog.evaluateGrowMatch(id, env).rating !== 'bad')
      .sort((a, b) => IC.Catalog.getSeedPrice(a) - IC.Catalog.getSeedPrice(b))[0] || '';
  }
  function canShop(state, plotId) {
    const id = wantedSeed(state, plotId);
    return !!id && state.cash >= IC.Catalog.getSeedPrice(id) + 50;
  }

  const DO = {
    regar(state, h, id, v) {
      const b = state.grow[id];
      if (!A.waterPlant(state, id).ok) return false;
      h.work.act = `Regando ${place(state, id)}`;
      if (Math.random() < slipChance(h, 0.32)) {
        b.hydration = 62;
        b.careScore = clamp((b.careScore || 0) - 5, 0, 100);
        bad(state, h, v, `lo de dejar a medio regar ${place(state, id)}`);
      } else if (temperOf(h).fine) b.careScore = clamp((b.careScore || 0) + 1, 0, 100);
      return true;
    },
    hojas(state, h, id) {
      const b = state.grow[id];
      A.pluckDeadLeaf(state, id, b.deadLeaves[0]);
      h.work.act = `Limpiando hojas en ${place(state, id)}`;
      return true;
    },
    curar(state, h, id, v) {
      const dis = IC.Catalog.GROW_DISEASES[state.grow[id].diseaseId];
      const rem = dis && IC.Catalog.GROW_REMEDIES[dis.remedyId];
      if (rem && !((state.grow.supplies || {})[rem.id] > 0)) {
        if (!IC.Books.as(state, 'cultivo', () => A.buyGrowSupply(state, rem.id)).ok) return false;
      }
      if (!A.treatPlantDisease(state, id).ok) return false;
      h.work.act = contract(`Curando la planta de ${place(state, id)}`);
      good(h, v, `lo de curar a tiempo la planta de ${place(state, id)}`);
      return true;
    },
    guiar(state, h, id) {
      const how = h.work.lvl >= 3 ? 'lst' : h.work.lvl >= 2 ? 'topped' : 'natural';
      h.work.act = contract(`Dándole forma a la planta de ${place(state, id)}`);
      return A.trainPlant(state, id, how).ok;
    },
    cortar(state, h, id, v) {
      const b = state.grow[id];
      const total = b.totalBuds || 7;
      const slip = Math.random() < slipChance(h, 0.45);
      const left = slip ? 2 : 0;
      for (let i = 0; i < total - left; i++) A.snipPlantBud(state, id, i);
      if (slip) {
        b.grams = Math.max(3, Math.round(b.grams * 0.9));
        bad(state, h, v, `lo de cortar con prisas en ${place(state, id)}`);
      }
      h.work.act = `Cortando en ${place(state, id)}`;
      return A.cutAndDryPlant(state, id, false).ok;
    },
    guardar(state, h, id, v) {
      const b = state.grow[id];
      const strainId = b.strainId;
      const qualityId = IC.Garden.qualityAt(IC.Garden.finalPts(state, b, false));
      const before = IC.State.getGramsOf(state, strainId, qualityId);
      if (!A.collectDriedPlant(state, id).ok) return false;
      let grams = IC.State.getGramsOf(state, strainId, qualityId) - before;
      h.work.act = contract(`Embolsando la cosecha de ${place(state, id)}`);
      const lost = Math.random() < slipChance(h, 0.3) ? Math.max(1, Math.round(grams * (0.04 + Math.random() * 0.06))) : 0;
      if (lost) {
        IC.State.removeInventoryLot(state, strainId, qualityId, lost);
        grams -= lost;
        bad(state, h, v, `lo de los ${lost} g caídos al embolsar`);
      } else if (qualityOf(qualityId).tier >= 2) good(h, v, `lo de la cosecha de ${grams} g de ${strainName(strainId)}`);
      else if (qualityOf(qualityId).tier === 0) bad(state, h, v, `lo de la cosecha tan mala de ${place(state, id)}`);
      noted(state, 'harvest', { who: first(h), g: grams, strainId, qualityId });
      IC.Climb.count(state, 'crops', 1);
      return true;
    },
    plantar(state, h, id) {
      const strainId = seedFor(state, id);
      const plan = planOf(state, id);
      const has = (f) => ((state.grow.supplies || {})[f] || 0) > 0;
      const fertId = plan.fertId === 'any' ? Object.keys(IC.Catalog.GROW_FERTILIZERS).find(has) || '' : plan.fertId && has(plan.fertId) ? plan.fertId : '';
      if (!A.startWeedGrow(state, id, strainId, fertId).ok) return false;
      h.work.act = `Plantando ${strainName(strainId)} en ${place(state, id)}`;
      return true;
    },
    comprar(state, h, id) {
      if (!IC.Books.as(state, 'cultivo', () => A.buyGrowSeed(state, wantedSeed(state, id), 1)).ok) return false;
      h.work.act = 'Comprando semillas donde Nico';
      return true;
    },
  };

  function tend(state, h, v) {
    const hour = hourOf(v);
    const w = h.work;
    if (hour < 9 || hour >= 21 || v < w.busyV) return;
    const c = care(h);
    // Quien no está pendiente tarda más en darse cuenta de las cosas
    const job = chores(state, h, v).find((t) => Math.random() < c * c * 0.6 * pace(h) * Math.max(1, t.k));
    if (!job) return;
    const done = as(state, h, () => DO[job.kind](state, h, job.id, v));
    const chore = CHORES[job.kind] || { mins: 45, xp: 2 };
    w.busyV = v + Math.round(chore.mins / pace(h));
    if (done) gain(state, h, chore.xp, v);
  }

  function setKeeper(state, plotId, henchId) {
    const st = ensure(state);
    if (!st || !IC.Rooms.all().includes(plotId)) return fail('Ese sitio no existe.');
    if (!henchId) {
      delete st.keeper[plotId];
      return ok(contract(` De ${place(state, plotId)} te encargas tú.`.replace(' De el ', ' Del ')).trim());
    }
    const h = byId(state, henchId);
    if (!h || h.role !== 'jardinero') return fail('Eso es cosa de un jardinero.');
    if (st.keeper[plotId] === h.id) return ok('');
    if (roomsOf(state, h).length >= maxRooms(h)) return fail(`${first(h)} no puede llevar más de ${maxRooms(h)} sitios.`);
    st.keeper[plotId] = h.id;
    return ok(`${first(h)} se encarga de ${place(state, plotId)}.`);
  }

  function setPlan(state, plotId, strainId, fertId) {
    const st = ensure(state);
    if (!st || !IC.Rooms.all().includes(plotId)) return fail('Ese sitio no existe.');
    if (strainId && !IC.Catalog.WEED_STRAINS[strainId]) return fail('Variedad inválida.');
    if (fertId && fertId !== 'any' && !IC.Catalog.GROW_FERTILIZERS[fertId]) return fail('Producto inválido.');
    st.plan[plotId] = { strainId: strainId || '', fertId: fertId || '' };
    return ok(strainId ? `En ${place(state, plotId)} irá ${strainName(strainId)}.` : `En ${place(state, plotId)} irá lo que haya.`);
  }

  function setShops(state, id, on) {
    ensure(state);
    const h = byId(state, id);
    if (!h || h.role !== 'jardinero') return fail('Eso es cosa de un jardinero.');
    if (on && h.work.lvl < 3) return fail(`${first(h)} aún no sabe comprar bien. Cuando tenga oficio.`);
    h.work.shops = !!on;
    return ok(on ? `${first(h)} irá a por semillas cuando falten.` : `Las semillas las compras tú.`);
  }

  // De entrada se queda con lo que ya está montado, o con lo que menos cuesta montar
  function handRooms(state, h) {
    const st = state.staff;
    const cost = (id) => A.getMissingGrowGear(state, id).reduce((n, m) => n + m.cost, 0);
    IC.Rooms.all()
      .filter((id) => !keeperOf(state, id))
      .sort((a, b) => cost(a) - cost(b))
      .slice(0, maxRooms(h) - roomsOf(state, h).length)
      .forEach((id) => (st.keeper[id] = h.id));
  }

  // =========================================================================
  // CHAVALES DEL BARRIO
  // =========================================================================
  // Los encargos: h.work.jobs = [{ key, left: lo que le queda, sold, cash: lo que ha sacado, always: siempre que haya, dry }].
  // Quien tiene encargos vende solo eso, y lo encargado no lo toca nadie más
  const MAX_JOBS = 4;
  const jobsOf = (h) => (h && h.work && h.work.jobs) || [];
  // De un lote, lo que puede coger quien pregunta. who: nadie en concreto (lo que está libre), un chaval, 'crew' (lo que mueve
  // tu gente entre todos) o 'trip' (un viaje que se repite)
  function share(state, key, total, who) {
    const st = state.staff || {};
    const free = () => {
      if ((st.hold && st.hold[key]) || (st.spare && who !== 'trip')) return 0;
      const taken = state.henchmen.flatMap(jobsOf).filter((j) => j.key === key);
      return taken.some((j) => j.always) ? 0 : Math.max(0, total - taken.reduce((n, j) => n + j.left, 0));
    };
    if (who === 'crew') {
      const taken = state.henchmen.flatMap(jobsOf).filter((j) => j.key === key);
      const given = taken.some((j) => j.always) ? total : Math.min(total, taken.reduce((n, j) => n + j.left, 0));
      return given + Math.min(total - given, free());
    }
    if (!who || who === 'trip' || !jobsOf(who).length) return free();
    const j = jobsOf(who).find((x) => x.key === key);
    return !j ? 0 : j.always ? total : Math.min(total, j.left);
  }
  const jobAt = (h, l) => jobsOf(h).findIndex((j) => j.key === l.key);

  // Lo que se puede vender del almacén, junto por variedad y calidad
  const lotKey = (l) => (l.itemId ? `x|${l.itemId}|${IC.State.gradeOf(l)}` : `${l.strainId}|${l.qualityId}`);
  function lots(state, all, who) {
    const hold = (state.staff && state.staff.hold) || {};
    const by = {};
    IC.State.getSlots(state).forEach((l) => {
      if (!l || !(l.grams > 0) || IC.State.isContrabandSlot(l)) return;
      const key = lotKey(l);
      if (!by[key]) by[key] = { key, strainId: l.strainId, qualityId: l.qualityId, grams: 0, held: !!hold[key] };
      by[key].grams += l.grams;
    });
    // Lo que has prometido tú para una cita tampoco
    if (!all) promised(state).forEach((a) => {
      const l = by[`${a.strainId}|${a.qualityId}`];
      if (l) l.grams = Math.max(0, l.grams - Math.ceil(a.grams));
    });
    const list = Object.values(by);
    if (!all) list.forEach((l) => (l.grams = share(state, l.key, l.grams, who)));
    // Quien tiene encargos va por orden
    const mine = who && who.work && jobsOf(who).length;
    return list.filter((l) => l.grams > 0).sort((a, b) => (mine ? jobAt(who, a) - jobAt(who, b) : b.grams - a.grams));
  }
  // Las citas cerradas de todos los jugadores que aún no tienen la bolsa hecha
  function promised(state) {
    const phones = [IC.Coop ? IC.Coop.hostPhoneOf(state) : state.phone].concat(Object.values((state.coop && state.coop.profiles) || {}).map((p) => p.phone));
    const seen = new Set();
    return phones
      .flatMap((p) => (p && p.messages) || [])
      .filter((m) => m.kind === 'client_order' && m.status === 'accepted' && m.agreed && !m.bag && !m.bagHome && !seen.has(m.id) && seen.add(m.id))
      .map((m) => m.agreed);
  }
  const street = (l) => IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);

  // Lo que ha salido del laboratorio (o te trajeron de un encargo), junto por producto y calidad
  function labLots(state, all, who) {
    const hold = (state.staff && state.staff.hold) || {};
    const by = {};
    IC.State.getContrabandSlots(state).forEach(({ sl }) => {
      const key = lotKey(sl);
      if (!IC.LabData.GOODS[sl.itemId]) return;
      if (!by[key]) by[key] = { key, itemId: sl.itemId, qualityId: IC.State.gradeOf(sl), grams: 0, held: !!hold[key] };
      by[key].grams += sl.grams;
    });
    const list = Object.values(by);
    if (!all) list.forEach((l) => (l.grams = share(state, l.key, l.grams, who)));
    return list.filter((l) => l.grams > 0).sort((a, b) => b.grams * IC.Lab.priceOf(state, b) - a.grams * IC.Lab.priceOf(state, a));
  }
  const goods = (state, all, who) => lots(state, all, who).concat(labLots(state, all, who));
  // Lo que un chaval puede vender en la calle
  const streetable = (l) => !l.itemId || !!(IC.LabData.GOODS[l.itemId] || {}).night;
  const worth = (state, l) => (l.itemId ? IC.Lab.priceOf(state, l) : street(l));
  const lotName = (l) => (l.itemId ? IC.Lab.inText(l.itemId) : strainName(l.strainId));
  const lotAmount = (l, n) => (l.itemId ? IC.Lab.amount(l.itemId, n) : weight(n));
  const removeLot = (state, l, n) => (l.itemId ? IC.State.removeContrabandLot(state, l.itemId, l.qualityId, n) : IC.State.removeInventoryLot(state, l.strainId, l.qualityId, n));

  const wit = (h) => 0.85 + ((clamp(h.iq || 95, 65, 140) - 65) / 75) * 0.35;
  const rateOf = (h) => 4.6 * output(h) * skill(h) * wit(h); // gramos por hora de calle
  const perDay = (h) => rateOf(h) * 18; // Vende de 10:00 a 4:00
  const maxContacts = (h) => 4 + 2 * h.work.lvl;
  const cutOf = (h) => (h.life && h.life.cut) || 0;

  // Todos los clientes de la partida: los tuyos y los de quien juega contigo
  function contacts(state) {
    const mine = (IC.Coop ? IC.Coop.hostPhoneOf(state) : state.phone).contacts || [];
    const theirs = Object.values((state.coop && state.coop.profiles) || {}).map((p) => (p.phone && p.phone.contacts) || []);
    const seen = new Set();
    return mine.concat(...theirs).filter((c) => !seen.has(c.id) && seen.add(c.id));
  }
  const alive = (c) => !c.ghosted && !c.blockedByPlayer;
  // A los que llevas tú en persona (c.mine, core/petty.js) no les vende nadie más
  const shared = (state) => contacts(state).filter((c) => alive(c) && !c.mine);
  function sellerOf(state, contact) {
    const h = contact && contact.by && !contact.mine ? byId(state, contact.by) : null;
    return h && h.role === 'chaval' ? h : null;
  }
  const clientsOf = (state, h) => contacts(state).filter((c) => c.by === h.id && alive(c));

  // Quien no tenga a nadie pasa a quien le quede sitio
  function shareContacts(state) {
    const kids = crewOf(state, 'chaval');
    const load = {};
    kids.forEach((h) => (load[h.id] = 0));
    const list = shared(state);
    list.forEach((c) => {
      if (sellerOf(state, c)) load[c.by] += 1;
      else if (c.by) c.by = '';
    });
    list.filter((c) => !c.by).forEach((c) => {
      const h = kids.filter((k) => load[k.id] < maxContacts(k)).sort((a, b) => load[a.id] / maxContacts(a) - load[b.id] / maxContacts(b))[0];
      if (!h) return;
      c.by = h.id;
      load[h.id] += 1;
    });
  }

  function setSeller(state, contactId, henchId) {
    ensure(state);
    if (henchId === 'yo') return IC.Petty.keep(state, contactId);
    const c = contacts(state).find((x) => x.id === contactId);
    const h = byId(state, henchId);
    if (!c) return fail('Ese contacto ya no está.');
    if (!h || h.role !== 'chaval') return fail('Los clientes los llevan los chavales del barrio.');
    if (c.by === h.id) return ok('');
    if (clientsOf(state, h).length >= maxContacts(h)) return fail(`${first(h)} no puede llevar a más gente.`);
    c.by = h.id;
    delete c.mine;
    return ok(`${c.name} es cosa de ${first(h)}.`);
  }

  function toggleHold(state, key) {
    const st = ensure(state);
    if (!st) return fail('Aún no tienes banda.');
    const lot = rawLot(state, key);
    if (!lot && !st.hold[key]) return fail('Eso ya no está en el almacén.');
    if (st.hold[key]) delete st.hold[key];
    else st.hold[key] = true;
    const name = lot ? (lot.itemId ? IC.Lab.nameOf(lot.itemId) : strainName(lot.strainId)) : 'Eso';
    return ok(st.hold[key] ? `${name}: en reserva. No lo toca nadie.` : `${name}: se puede vender.`);
  }

  // =========================================================================
  // LO QUE LE ENCARGAS VENDER A CADA UNO
  // =========================================================================
  const rawLot = (state, key) => goods(state, true).find((l) => l.key === key);
  // Lo más que le puedes dar de algo: lo que hay menos lo que ya llevan otros
  function jobMax(state, h, key) {
    const lot = rawLot(state, key);
    const others = state.henchmen.filter((x) => x !== h).flatMap(jobsOf).filter((j) => j.key === key && !j.always);
    return lot ? Math.max(0, Math.floor(lot.grams - others.reduce((n, j) => n + j.left, 0))) : 0;
  }
  const jobText = (l, n) => (n ? `${lotAmount(l, n)} de ${lotName(l)}` : lotName(l));

  function giveJob(state, id, key, grams, always) {
    if (!ensure(state)) return fail('Aún no tienes banda.');
    const h = byId(state, id);
    if (!h || h.role !== 'chaval' || !h.work) return fail('En la calle venden los chavales del barrio.');
    const lot = rawLot(state, key);
    if (!lot) return fail('Eso ya no está en el almacén.');
    if (!streetable(lot)) return fail('Eso no se vende en la calle.');
    const jobs = h.work.jobs || (h.work.jobs = []);
    const was = jobs.find((j) => j.key === key);
    if (!was && jobs.length >= MAX_JOBS) return fail(`${first(h)} ya tiene ${MAX_JOBS} encargos. Que acabe alguno antes.`);
    const max = jobMax(state, h, key);
    const n = always ? 0 : Math.min(max, Math.floor(Number(grams) || 0));
    if (!always && n < 1) return fail(max < 1 ? 'Ya está todo encargado a otra gente.' : 'Dile cuánto.');
    const job = Object.assign(was || { key, sold: 0, cash: 0 }, { left: n, always: !!always, dry: false });
    if (!was) jobs.push(job);
    if (state.staff.hold[key]) delete state.staff.hold[key];
    const what = jobText(lot, n);
    IC.Tell.say(state, always ? 'encargo-fijo' : 'encargo', { who: h.name, item: what });
    return ok(always ? `${first(h)} se encarga siempre de ${what}.` : `${first(h)} se encarga de ${what}. Te avisará al acabar.`);
  }

  function dropJob(state, id, key) {
    if (!ensure(state)) return fail('Aún no tienes banda.');
    const h = byId(state, id);
    const j = jobsOf(h).find((x) => x.key === key);
    if (!j) return fail('Ese encargo ya no lo tiene.');
    h.work.jobs = h.work.jobs.filter((x) => x !== j);
    return ok(`${first(h)} deja ese encargo.${h.work.jobs.length ? '' : state.staff.spare ? ' Espera a que le digas qué vender.' : ' Vende lo que haya.'}`);
  }

  // Lo que no has encargado a nadie: se guarda o lo vende quien no tenga encargos
  function setSpare(state, on) {
    const st = ensure(state);
    if (!st) return fail('Aún no tienes banda.');
    st.spare = !!on;
    return ok(on ? 'Solo se vende lo que encargues.' : 'Quien no tenga encargos vende lo que haya.');
  }

  // Cuando acaba algo te escribe
  function closeJobs(state, h, ctx) {
    jobsOf(h).slice().forEach((j) => {
      const lot = rawLot(state, j.key);
      const none = !lot || lot.grams < 1;
      if (j.always && !none) j.dry = false;
      if (j.always ? !none || j.dry : !none && j.left >= 1) return;
      const [a, b, c] = j.key.split('|');
      const l = a === 'x' ? { itemId: b, qualityId: c } : { strainId: a, qualityId: b };
      if (j.always) j.dry = true;
      else h.work.jobs = h.work.jobs.filter((x) => x !== j);
      const sold = Math.round(j.sold);
      const cash = Math.round(j.cash);
      const next = jobsOf(h).map((x) => rawLot(state, x.key)).find((x) => x && x.grams >= 1);
      const more = next ? 'sigue' : !jobsOf(h).length && goods(state, false, h).length ? 'libre' : 'espera';
      const kind = j.always ? 'seco' : j.left < 1 ? 'hecho' : 'corto';
      const w = { que: jobText(l, 0), g: jobText(l, sold), n: money(cash), otra: next ? lotName(next) : '' };
      const say = (list) => pick(list).replace(/\{(\w+)\}/g, (_, k) => w[k]);
      IC.Crew.tell(state, h, contract(`${say(!sold && kind !== 'seco' ? D.JOB.nada : D.JOB[kind])} ${say(D.JOB[kind === 'seco' && more === 'espera' ? 'parado' : more])}`), ctx.summary);
      IC.State.addLog(state, contract(kind === 'seco' ? `${first(h)} se ha quedado sin ${w.que}.` : `${first(h)} termina el encargo: ${w.g}, ${w.n} €.`), kind === 'hecho' ? 'success' : 'info');
      IC.Tell.say(state, kind === 'seco' ? 'encargo-seco' : 'encargo-fin', { who: h.name, item: kind === 'seco' ? w.que : w.g, cash: kind === 'seco' ? 0 : cash });
    });
  }

  // Lo que saca de un pase: su parte se la queda y el resto te lo guarda
  function take(state, h, lot, grams, paid, where, v) {
    if (lot) {
      if (lot.strainId) IC.Breed.onSale(state, lot.strainId, { grams, tier: 1 });
      if (lot.strainId) IC.Market.sold(state, lot.strainId, grams);
      removeLot(state, lot, grams);
      lot.grams -= grams;
    }
    const net = paid * (1 - cutOf(h) / 100);
    const job = lot && jobsOf(h).find((j) => j.key === lotKey(lot));
    if (job) {
      if (!job.always) job.left -= grams;
      job.sold += grams;
      job.cash += net;
    }
    const now = state.staff.now;
    h.pendingCash = (h.pendingCash || 0) + net;
    h.work.split[where] = (h.work.split[where] || 0) + net;
    now[where] = (now[where] || 0) + net;
    if (lot && lot.itemId) {
      // Lo del laboratorio no va en gramos de hierba: se cuenta por lo que vale
      const night = now.units || (now.units = {});
      night[lot.itemId] = (night[lot.itemId] || 0) + grams;
      h.totalEarned = (h.totalEarned || 0) + net;
      gain(state, h, paid * 0.08, v);
      return;
    }
    h.work.today += grams;
    const before = Math.floor((h.totalSoldGrams || 0) / 100);
    h.totalSoldGrams = (h.totalSoldGrams || 0) + grams;
    h.totalEarned = (h.totalEarned || 0) + net;
    state.respect += Math.floor(h.totalSoldGrams / 100) - before;
    now.grams += grams;
    IC.Climb.count(state, 'sold', grams);
    IC.Quests.on(state, 'sale', { g: grams });
    gain(state, h, grams * 0.7, v);
  }

  // Un pase a uno de tus clientes: compra como siempre ha comprado, pero sin escribirte a ti
  function serve(state, h, c, stock, v) {
    const cap = Math.max(IC.People.usualUnit(c), (c.liked && c.liked.unitPrice) || 0);
    const liked = c.liked && stock.find((l) => l.strainId === c.liked.strainId && street(l) <= cap * 1.2);
    const lot = liked || stock.filter((l) => street(l) <= cap).sort((a, b) => street(b) - street(a))[0] || stock.slice().sort((a, b) => street(a) - street(b))[0];
    if (!lot || street(lot) > cap * 1.35) return false;
    const unit = Math.min(street(lot) * (1.1 + ((h.iq || 95) - 95) * 0.002), cap * 1.15);
    const order = IC.People.planOrder(c, v, unit, c.liked && c.liked.unitPrice, null);
    const wallet = IC.People.peek(c, v).wallet;
    const grams = Math.min(order.grams, Math.floor(lot.grams), Math.floor(wallet / unit));
    if (grams < 1) return false;
    const tier = qualityOf(lot.qualityId).tier;
    const paid = Math.round(grams * unit);
    IC.People.onSale(c, grams, paid, v);
    c.deals = (c.deals || 0) + 1;
    c.trust = clamp((c.trust || 40) + (tier >= 2 ? 1.5 : tier === 1 ? 0.4 : -2.5), 0, 100);
    c.cooldownUntilV = v + 180;
    IC.Breed.onSale(state, lot.strainId, { tier, happy: tier >= 2, fresh: !IC.People.paidFor(c, lot.strainId), half: true });
    if (tier >= 1) IC.People.remember(c, lot.strainId, lot.qualityId, unit);
    if (tier >= 2) c.liked = { strainId: lot.strainId, qualityId: lot.qualityId, unitPrice: Math.round(unit * 100) / 100 };
    take(state, h, lot, grams, paid, 'contactos', v);
    h.work.act = `Con ${IC.State.firstName(c.name)}`;
    h.work.actV = v;
    return grams;
  }

  function sell(state, h, v, ctx) {
    const hour = hourOf(v);
    if (hour >= 4 && hour < 10) return;
    shift(state, h, v, ctx);
    closeJobs(state, h, ctx);
  }
  function shift(state, h, v, ctx) {
    const w = h.work;
    // Según dónde se ponga vende más o menos. Con una patrulla delante o en mitad de otra cosa, nada (core/live.js)
    const k = IC.Live.pace(state, h, v);
    if (!k) return;
    const hours = (STEP / 60) * cover(state) * IC.Live.danger(state, h, v);
    w.sell = Math.min(9, w.sell + (k * rateOf(h) * STEP) / 60);
    // De noche, primero lo del laboratorio
    const spent = w.sell >= 1 ? IC.Lab.nightSale(state, h, v, ctx.summary) : 0;
    if (spent) {
      w.sell -= spent;
      IC.Crew.onSales(state, h, hours, ctx.summary);
      return;
    }
    const stock = lots(state, false, h);
    if (!stock.length) {
      // Si hay algo para esta noche, para otro o guardado a propósito, el almacén no está vacío
      if (goods(state, false, 'crew').length || (state.staff.spare && goods(state, true).length)) state.staff.dryV = 0;
      else if (!state.staff.dryV) state.staff.dryV = v;
      return;
    }
    state.staff.dryV = 0;
    const list = clientsOf(state, h).filter((c) => (c.cooldownUntilV || 0) <= v);
    const next = w.sell > 0 && list.map((c) => ({ c, k: IC.People.desire(state, c, v) })).filter((x) => x.k > 0).sort((a, b) => b.k - a.k)[0];
    const served = next ? serve(state, h, next.c, stock, v) : 0;
    if (served) w.sell -= served;
    else if (w.sell >= 3) {
      const lot = stock[0];
      const grams = Math.min(Math.floor(lot.grams), rnd(2, 4));
      if (grams < 1) return;
      w.sell -= grams;
      if (Math.random() < slipChance(h, 0.09)) {
        // Se le cae, lo fía sin permiso o da mal el cambio
        IC.State.removeInventoryLot(state, lot.strainId, lot.qualityId, grams);
        const job = jobsOf(h).find((j) => j.key === lot.key);
        if (job && !job.always) job.left -= grams;
        const paid = pick([0, 0, 0.5]) * grams * street(lot);
        if (paid) take(state, h, null, 0, paid, 'barrio', v);
        bad(state, h, v, paid ? 'lo de dar mal el cambio' : pick([`lo de los ${grams} g perdidos por la calle`, `lo de los ${grams} g fiados sin permiso`]));
      } else {
        take(state, h, lot, grams, grams * street(lot) * 0.95 * (0.94 + wit(h) * 0.06), 'barrio', v);
        state.heat = clamp(state.heat + grams * 0.012, 0, 100);
        w.act = '';
      }
    }
    IC.Crew.onSales(state, h, hours, ctx.summary);
  }

  // Con un matón cerca, los sustos son menos. Cada uno cubre a tres
  function cover(state) {
    const kids = Math.max(1, onDuty(state, 'chaval').length);
    return 1 - 0.45 * Math.min(1, ((onDuty(state, 'maton').length + IC.Own.guards(state)) * 3) / kids);
  }

  // =========================================================================
  // REPARTIDORES: cargas grandes a otros barrios
  // =========================================================================
  // price: lo que pagan de lo que vale en la calle; room: gramos que tragan de una vez sin bajar el precio
  const DESTS = {
    barrio_asfalto: { hours: 3, price: 0.6, risk: 0.04, room: 220 },
    mercado_viejo: { hours: 4, price: 0.64, risk: 0.06, room: 320 },
    zona_industrial: { hours: 5, price: 0.66, risk: 0.07, room: 520 },
    muelles_sur: { hours: 5, price: 0.7, risk: 0.1, room: 460 },
    suburbio_digital: { hours: 6, price: 0.74, risk: 0.09, room: 260 },
    distrito_financiero: { hours: 8, price: 0.82, risk: 0.13, room: 230 },
  };
  const SAT_DAYS = 3;
  // Nivel del garaje que pide cada forma de llevarlo
  const GARAGE = { coche_alquilado: 1, furgoneta_frio: 2, ambulancia: 4 };
  const methodOf = (id) => IC.Catalog.CAMOUFLAGE_METHODS.find((m) => m.id === id);
  const methodLock = (state, id) => (GARAGE[id] && (state.buildings.garaje || 0) < GARAGE[id] ? `Garaje de nivel ${GARAGE[id]}` : '');
  // Las pastillas abultan poco: caben más
  const maxLoad = (state, m, lot) => Math.round(m.maxGrams * (1 + 0.08 * (state.buildings.garaje || 0)) * (lot && lot.itemId && IC.Lab.unitOf(lot.itemId) === 'u' ? 3 : 1));
  // La hierba y lo del laboratorio van a clientes distintos: lo primero se cuenta en gramos y lo segundo en euros
  const LAB_ROOM = 5.2;
  const satKey = (destId, lab) => (lab ? `${destId}|lab` : destId);
  function satOf(state, destId, lab) {
    const s = state.staff && state.staff.sat[satKey(destId, lab)];
    return s ? Math.max(0, s.g * (1 - (vNow(state) - s.v) / (SAT_DAYS * DAY))) : 0;
  }

  // Lo que traga un barrio de una vez sin bajar el precio
  const roomOf = (state, destId, lab) => DESTS[destId].room * (0.7 + 0.3 * (state.buildings.garito || 1)) * (lab ? LAB_ROOM : 1);

  function previewTrip(state, id, key, grams, destId, methodId) {
    const you = id === IC.Own.YO; // El viaje lo haces tú (core/own.js)
    const h = you ? IC.Own.me(state) : byId(state, id);
    const dest = DESTS[destId];
    const m = methodOf(methodId);
    const lot = goods(state, true).find((l) => l.key === key);
    if (!h || !h.work || !dest || !m || !lot) return null;
    const lab = !!lot.itemId;
    const max = Math.min(Math.floor(lot.grams), maxLoad(state, m, lot));
    const g = Math.max(1, Math.min(max, Math.floor(Number(grams) || 0) || Infinity));
    const price = worth(state, lot);
    const room = roomOf(state, destId, lab);
    const taste = lab ? (IC.LabData.TASTE[destId] || {})[lot.itemId] || 1 : 1;
    const ideal = m.bestDistricts.includes(destId);
    const own = (state.districtControl && state.districtControl[destId]) || 0;
    const drop = clamp(1 - (0.42 * (satOf(state, destId, lab) + g * (lab ? price : 1) * 0.5)) / room, 0.35, 1);
    const unit = price * dest.price * taste * drop * (1 + own * 0.0015) * (h.trait === 'codicioso' ? 1.04 : 1) * (0.95 + wit(h) * 0.05);
    const gross = Math.round(g * unit);
    const cut = Math.round((gross * cutOf(h)) / 100);
    const now = IC.State.nowSec();
    let risk = (dest.risk + m.baseRisk * 0.5 - (ideal ? 0.04 : 0)) * (1.12 - 0.09 * (h.work.lvl - 1)) * (1.2 - 0.35 * care(h)) * (1 + state.heat * 0.006) * ({ impulsivo: 1.3, ex_policia: 0.6 }[h.trait] || 1);
    if (state.police.patrulleroUntil > now) risk -= 0.03;
    if (state.police.sargentoUntil > now) risk -= 0.03;
    if (lab) risk += 0.02;
    risk = clamp(risk, 0.02, 0.6);
    const hours = ((dest.hours * (1 - 0.05 * (state.buildings.garaje || 0))) / (pace(h) * (0.75 + 0.25 * care(h)))) * (you ? IC.Own.faster(state) : 1);
    return { h, lot, dest, m, grams: g, unit, gross, cut, cost: m.cost, net: gross - cut - m.cost, risk, hours: Math.max(1.5, hours), ideal, drop, taste, max, full: Math.round(g * price) };
  }

  // Sale la carga del almacén y ese barrio ya va servido por unos días
  function takeLoad(state, p) {
    const lab = !!p.lot.itemId;
    const dest = Object.keys(DESTS).find((id) => DESTS[id] === p.dest);
    removeLot(state, p.lot, p.grams);
    ensure(state).sat[satKey(dest, lab)] = { g: satOf(state, dest, lab) + (lab ? p.full : p.grams), v: vNow(state) };
  }
  function sendTrip(state, id, key, grams, destId, methodId, again) {
    const st = ensure(state);
    const h = byId(state, id);
    if (!st || !h || h.role !== 'conductor') return fail('Eso es cosa de un repartidor.');
    if (h.work.trip) return fail(`${first(h)} ya está en la carretera.`);
    if (!free(h)) return fail(`${first(h)} no está ahora.`);
    if (methodLock(state, methodId)) return fail(`Para eso necesitas ${methodLock(state, methodId).toLowerCase()}.`);
    const p = previewTrip(state, id, key, grams, destId, methodId);
    if (!p) return fail('Elige qué carga lleva y a dónde.');
    if (state.cash < p.cost) return fail(`Prepararlo cuesta ${money(p.cost)} € y no te llega.`);
    const v = vNow(state);
    const booked = IC.Deals.bookedV(state, id);
    if (v + p.hours * 60 > booked) return fail(`${first(h)} no volvería a tiempo: tiene que salir ${IC.Deals.when(state, booked)} para lo de El Pirri.`);
    pay(state, 'repartos', -p.cost);
    removeLot(state, p.lot, p.grams);
    h.work.trip = { key, strainId: p.lot.strainId, itemId: p.lot.itemId, qualityId: p.lot.qualityId, grams: p.grams, dest: destId, method: methodId, startV: v, endV: Math.round(v + p.hours * 60), gross: p.gross, cut: p.cut, cost: p.cost, risk: Math.round(p.risk * 1000) / 1000 };
    h.work.again = again && h.work.lvl >= 3 ? { key, grams: p.grams, dest: destId, method: methodId } : null;
    const lab = !!p.lot.itemId;
    st.sat[satKey(destId, lab)] = { g: satOf(state, destId, lab) + (lab ? p.full : p.grams), v };
    IC.State.addLog(state, `${first(h)} sale hacia ${IC.Crew.ZONES[destId]} con ${lotAmount(p.lot, p.grams)} de ${lotName(p.lot)}.`, 'info');
    return ok(`${first(h)} sale hacia ${IC.Crew.ZONES[destId]}. Vuelve a las ${IC.State.formatVirtualHM(h.work.trip.endV)}.`);
  }

  function stopAgain(state, id) {
    ensure(state);
    const h = byId(state, id);
    if (!h || !h.work) return fail('Ya no está en la banda.');
    h.work.again = null;
    return ok(`${first(h)} no volverá a salir hasta que se lo digas.`);
  }

  function drive(state, h, v, ctx) {
    const w = h.work;
    const t = w.trip;
    if (!t) {
      // Quien ya sabe repite viaje mientras haya carga. De noche descansa
      const a = w.again;
      if (!a || hourOf(v) < 9 || hourOf(v) > 21 || v < w.busyV) return;
      const lot = goods(state, false, 'trip').find((l) => l.key === a.key);
      if (!lot || lot.grams < a.grams * 0.5) return;
      as(state, null, () => sendTrip(state, h.id, a.key, a.grams, a.dest, a.method, true));
      return;
    }
    if (t.deal || v < t.endV) return; // De los negocios grandes se encarga core/deals.js
    w.trip = null;
    w.busyV = v + 90;
    w.trips = (w.trips || 0) + 1;
    const where = IC.Crew.ZONES[t.dest];
    const res = { who: first(h), id: h.id, dest: t.dest, g: t.grams, strainId: t.strainId, kind: 'bien', n: 0, lost: 0 };
    // Lo del laboratorio, en gramos de hierba que valdrían lo mismo
    const like = t.itemId ? Math.round(t.gross / 5) : t.grams;
    let due = t.gross - t.cut;
    if (Math.random() < t.risk) {
      const roll = Math.random();
      if (roll < 0.22 && !state.crew.issues.some((i) => i.who === h.id)) {
        res.kind = 'preso';
        res.lost = t.grams;
        noted(state, 'trips', res);
        w.again = null;
        w.trip = t; // Que lo encuentren con la carga encima
        IC.Crew.arrest(state, h, 'ruta', ctx.summary);
        state.heat = clamp(state.heat + 5, 0, 100);
        return;
      }
      if (roll < 0.72) {
        res.kind = 'control';
        res.lost = Math.round(t.grams * (0.3 + Math.random() * 0.35));
        due *= 1 - res.lost / t.grams;
        state.heat = clamp(state.heat + 4, 0, 100);
        res.lostText = lotAmount(t, res.lost);
        bad(state, h, v, t.itemId ? `lo de tirar ${res.lostText} en ${where}` : `lo de los ${res.lost} g tirados en ${where}`);
      } else {
        res.kind = 'timo';
        res.lost = 0;
        due *= 0.55;
        bad(state, h, v, `lo del timo en ${where}`);
      }
    } else {
      state.heat = clamp(state.heat + 0.8, 0, 100);
      state.respect += 1 + Math.floor(like / 250);
      good(h, v, `lo del viaje a ${where}`);
    }
    res.n = Math.round(due);
    pay(state, 'repartos', res.n);
    IC.Climb.count(state, 'sold', t.itemId ? like : t.grams - res.lost);
    if (!t.itemId) IC.Quests.on(state, 'sale', { g: t.grams - res.lost });
    h.totalSoldGrams = (h.totalSoldGrams || 0) + like;
    h.totalEarned = (h.totalEarned || 0) + res.n;
    if (state.era >= 2) state.exports.tonsStock = Number((state.exports.tonsStock + 0.1).toFixed(2));
    noted(state, 'trips', res);
    gain(state, h, 16 + (t.endV - t.startV) / 30, v);
    IC.State.addLog(state, contract(`${first(h)} vuelve de ${where} con ${money(res.n)} €.${res.lost ? ` Ha perdido ${res.lostText} por el camino.` : ''}`), res.kind === 'bien' ? 'success' : 'warning');
    if (!ctx.isOffline) IC.Pirri.onTrip(state, h, res, ctx.summary);
  }

  // =========================================================================
  // CONTABLES: recogen el dinero, lo apuntan todo y le pagan a la policía
  // =========================================================================
  const canBribe = (state) => onDuty(state, 'contable').some((h) => h.work.lvl >= 2 || h.loyalty >= 70) && (state.buildings.garito || 1) >= 2;

  // Pasa a la caja lo que guarda cada uno
  function gather(state, only) {
    let total = 0;
    state.henchmen.forEach((h) => {
      if ((only && h !== only) || (h.life.off && h.life.off.why === 'jail')) return;
      const n = Math.floor(h.pendingCash || 0);
      if (n < 1) return;
      const s = (h.work && h.work.split) || {};
      const known = Math.min(n, Math.floor(s.contactos || 0));
      const lab = Math.min(n - known, Math.floor(s.lab || 0));
      if (known > 0) pay(state, 'contactos', known);
      if (lab > 0) pay(state, 'lab', lab);
      if (n > known + lab) pay(state, 'barrio', n - known - lab);
      h.pendingCash -= n;
      if (h.work) h.work.split = { contactos: 0, barrio: 0, lab: 0 };
      total += n;
    });
    return total;
  }

  function account(state, h, v) {
    const st = state.staff;
    const w = h.work;
    const turn = Math.floor((v - 510) / 720); // A las 8:30 y a las 20:30
    if (st.turn !== turn) {
      st.turn = turn;
      const total = gather(state);
      if (total > 0) {
        const short = Math.random() < slipChance(h, 0.16) ? Math.max(5, Math.round(total * (0.02 + Math.random() * 0.04))) : 0;
        if (short) {
          pay(state, 'perdido', -Math.min(state.cash, short));
          st.now.short += short;
          bad(state, h, v, `lo de los ${money(short)} € que no cuadran`);
        }
        st.now.cash += total - short;
      }
      if ((state.buildings.tapaderaVault || 0) >= 1) {
        IC.Books.as(state, 'tapadera', () => as(state, null, () => A.collectTapaderaVault(state)));
      }
      gain(state, h, 14, v);
      w.act = 'Contando la caja';
      w.busyV = v + 40;
    }
    if (canBribe(state)) {
      const now = IC.State.nowSec();
      IC.Catalog.POLICE_CONTACTS.forEach((c) => {
        const until = state.police[`${c.id}Until`] || 0;
        if (!st.bribe[c.id] || until - now > 120 || state.cash < c.cost * 1.4 || (state.buildings.garito || 1) < c.requiredHq) return;
        const done = IC.Books.as(state, 'policia', () => as(state, null, () => A.payPoliceBribe(state, c.id, now)));
        if (!done.ok) return;
        st.now.bribes += c.cost;
        w.act = `Pagando a ${c.name.split(' (')[0]}`;
        w.busyV = v + 40;
      });
    }
  }

  function setBribe(state, contactId, on) {
    const st = ensure(state);
    if (!st || !IC.Catalog.POLICE_CONTACTS.some((c) => c.id === contactId)) return fail('Contacto inválido.');
    if (on && !canBribe(state)) return fail('Hace falta un contable con experiencia y un local de nivel 2.');
    if (on) st.bribe[contactId] = true;
    else delete st.bribe[contactId];
    return ok(on ? 'Tu contable se encarga de que no caduque.' : 'Ese soborno lo pagas tú.');
  }

  const passive = (n) => (state, h, v) => {
    if (minOf(v) === 720) gain(state, h, n, v); // Una vez al día, a mediodía
  };
  const JOBS = { jardinero: tend, chaval: sell, conductor: drive, contable: account, maton: passive(24), hacker: passive(24) };

  // =========================================================================
  // EL DÍA A DÍA
  // =========================================================================
  // A las 6:00 cada uno vuelve poco a poco a ser como es
  function morning(state, v, ctx) {
    const cams = onDuty(state, 'hacker').length ? 6 : 0;
    state.henchmen.slice().forEach((h) => {
      const w = h.work;
      const T = temperOf(h);
      const k = T.fade || 1;
      const firm = clamp(T.firm + 3 * (w.lvl - 1) + cams, 0, 96);
      w.firm = Math.round(toward(w.firm, firm, (w.firm > firm ? 7 : 5) * k));
      if (w.press >= BURN) {
        IC.Crew.shift(h, -3);
        if (IC.Crew.isFree(h) && !w.trip && Math.random() < ((w.press - 70) / 100) * (w.temper === 'nervioso' ? 1.8 : 1)) burnOut(state, h, ctx);
      }
      w.press = Math.round(toward(w.press, T.press, 8 * k));
      if (!w.known && v - w.since >= 2 * DAY) w.known = true;
      giveBack(state, h);
      if (h.role === 'chaval') {
        if (w.today >= Math.max(20, perDay(h) * 0.85)) good(h, v, `lo de los ${Math.round(w.today)} g de ayer`);
        w.today = 0;
      }
    });
    shareContacts(state);
    bringFriends(state, v);
    if (state.staff.sat) Object.keys(state.staff.sat).forEach((id) => satOf(state, id) <= 0 && delete state.staff.sat[id]);
  }

  function burnOut(state, h, ctx) {
    IC.Crew.injure(state, h, 1.2, 'quemado');
    h.work.press = Math.max(20, temperOf(h).press - 15);
    noted(state, 'burnt', { who: first(h), id: h.id });
    IC.State.addLog(state, `${first(h)} no puede más y se queda en casa. Demasiada presión.`, 'warning');
    if (!ctx.isOffline) IC.Pirri.onBurnt(state, h, ctx.summary);
  }

  // Los chavales conocen a gente: cuando están a gusto te traen clientes
  function bringFriends(state, v) {
    const kids = onDuty(state, 'chaval').filter((h) => h.loyalty >= 55 && v - h.work.since > DAY);
    const room = crewOf(state, 'chaval').reduce((n, h) => n + maxContacts(h), 0) - shared(state).length;
    if (!kids.length || room < 1 || Math.random() > Math.min(0.75, 0.25 * kids.length)) return;
    const h = pick(kids);
    const c = IC.Road.addFriend(state, `Lo conoce ${first(h)}`);
    if (!c) return;
    c.by = clientsOf(state, h).length < maxContacts(h) ? h.id : '';
    c.trust = 42;
    noted(state, 'friends', { who: first(h), name: c.name });
  }

  // Los sueldos salen solos de la caja a las 8:00. Primero, a quien ya se le debe
  function payday(state, v) {
    const list = state.henchmen
      .filter((h) => wageOf(h) > 0 && !(h.life.off && h.life.off.why === 'jail') && v - h.work.since > 480)
      .sort((a, b) => b.work.owed - a.work.owed);
    let paid = 0;
    let n = 0;
    list.forEach((h) => {
      const w = h.work;
      const due = wageOf(h) * (1 + w.owed);
      if (state.cash >= due) {
        pay(state, 'sueldos', -due);
        paid += due;
        n += 1;
        if (w.owed) IC.Crew.shift(h, 4);
        w.owed = 0;
        return;
      }
      w.owed = Math.min(5, w.owed + 1);
      IC.Crew.shift(h, -9);
      noted(state, 'unpaid', { who: first(h), id: h.id, n: due });
    });
    if (paid) IC.State.addLog(state, `Sueldos del día: ${money(paid)} € para ${n} ${n === 1 ? 'persona' : 'personas'}.`, 'info');
    const late = state.staff.now.unpaid.length;
    if (late) IC.State.addLog(state, `No te llega para pagar a ${late === 1 ? 'una persona' : `${late} personas`} de tu banda.`, 'danger');
    state.staff.now.wages += paid;
  }

  function step(state, v, ctx) {
    const st = state.staff;
    if (dayOf(v) > st.day) {
      st.day = dayOf(v);
      morning(state, v, ctx);
    }
    if (payOf(v) > st.paid) {
      st.paid = payOf(v);
      payday(state, v);
      renewPool(state);
    }
    state.henchmen.slice().forEach((h) => {
      if (!h.work || !JOBS[h.role]) return;
      if (h.work.trip ? IC.Crew.isFree(h) : present(h)) JOBS[h.role](state, h, v, ctx);
    });
    IC.Lab.step(state, v, ctx);
    IC.Deals.step(state, v, ctx);
  }

  // grow: hace crecer las plantas hasta esa hora. En los saltos largos (dormir, volver a entrar) todo va por tramos:
  // si no, las plantas pasarían sed de golpe con el jardinero delante
  function tick(state, isOffline, summary, grow) {
    if (IC.Coop && IC.Coop.isActingAsGuest()) return;
    const st = ensure(state);
    if (!st) return;
    const v = vNow(state);
    const from = v < st.atV ? v : Math.max(st.atV, v - 20 * DAY);
    st.atV = Math.floor(from / STEP) * STEP; // En punto: 8:00, 8:10, 8:20...
    if (!state.pirri || !state.pirri.metV) IC.Pirri.tick(state, { summary, isOffline }); // Se presenta nada más empezar
    if (v - st.atV < STEP) return;
    const jump = v - st.atV > 2 * STEP;
    const real = state.worldMinutes;
    const ctx = { summary, isOffline, jump };
    const sold = () => [st.now.grams, st.now.contactos + st.now.barrio + (st.now.lab || 0)];
    const was = sold();
    try {
      while (st.atV + STEP <= v) {
        st.atV += STEP;
        state.worldMinutes = st.atV;
        if (jump && grow) grow(st.atV);
        step(state, st.atV, ctx);
      }
    } finally {
      state.worldMinutes = real;
    }
    summary.workerSalesGrams += Math.round(sold()[0] - was[0]);
    summary.workerSalesCash += sold()[1] - was[1];
    IC.Pirri.tick(state, ctx);
  }

  // =========================================================================
  // FICHAR
  // =========================================================================
  const openRoles = () => Object.keys(IC.Catalog.HENCHMAN_ROLES);
  const TRAITS_OF = { jardinero: ['leal', 'leal', 'codicioso', 'impulsivo'], chaval: ['leal', 'codicioso', 'impulsivo'], quimico: ['leal', 'codicioso', 'impulsivo'] };

  function candidate(state, role, person, opt) {
    const local = Math.max(1, state.buildings.garito || 1);
    const roll = Math.random();
    const lvl = opt && opt.lvl ? opt.lvl : roll < 0.04 * local ? 3 : roll < 0.14 + 0.07 * local ? 2 : 1;
    const traits = TRAITS_OF[role] || Object.keys(IC.Catalog.HENCHMAN_TRAITS);
    const trait = pick(traits.filter((t) => t !== 'ex_policia' || (person.age || 40) >= 30));
    const iq = IC.State.rollHenchmanIQ(role, trait);
    const base = IC.Catalog.HENCHMAN_ROLES[role].hireBaseCost;
    return {
      id: `cand_${Math.floor(Math.random() * 1e9).toString(36)}`,
      name: person.name,
      role,
      trait,
      temper: (opt && opt.temper) || pick(Object.keys(D.TEMPERS)),
      iq,
      lvl,
      cost: round5(base * (0.9 + Math.random() * 0.2) * (1 + 0.5 * (lvl - 1)) * (0.88 + ((iq - 65) / 75) * 0.24)),
    };
  }

  // Tres de cada oficio. Sin oficio, se renuevan todos
  function renewPool(state, role) {
    const taken = IC.Crew.takenNames(state);
    const keep = role ? (state.recruitPool || []).filter((c) => c.temper && c.role !== role) : [];
    const old = role ? (state.recruitPool || []).filter((c) => c.role === role).map((c) => c.name) : [];
    const used = new Set(taken.concat(keep.map((c) => c.name)));
    (role ? [role] : openRoles(state)).forEach((r) => {
      let pool = IC.CrewData.PEOPLE.filter((p) => (p.trades || []).includes(r) && !used.has(p.name));
      if (r === 'quimico') pool = pool.filter((p) => IC.Lab.useful(state, p.id));
      const other = pool.filter((p) => !old.includes(p.name));
      if (other.length) pool = other;
      const does = new Set(); // Químicos que saquen cosas distintas, mientras los haya
      for (let i = 0; i < 3 && pool.length; i++) {
        const fresh = r === 'quimico' ? pool.filter((p) => !does.has(IC.LabData.SPECS[p.id][0])) : pool;
        const p = pick(fresh.length ? fresh : pool);
        pool.splice(pool.indexOf(p), 1);
        if (r === 'quimico') does.add(IC.LabData.SPECS[p.id][0]);
        used.add(p.name);
        keep.push(candidate(state, r, p));
      }
    });
    state.recruitPool = keep;
  }

  function join(state, cand) {
    const h = {
      id: `h${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
      name: cand.name,
      role: cand.role,
      trait: cand.trait,
      iq: cand.iq,
      temper: cand.temper,
      lvl: cand.lvl,
      loyalty: 68,
      completedJobs: 0,
      isLieutenant: cand.lvl >= 4,
      assignedBuilding: null,
      activeRoute: null,
      stash: null,
      pendingCash: 0,
      totalSoldGrams: 0,
      totalEarned: 0,
      sellProgress: 0,
    };
    state.henchmen.push(h);
    settle(state, h);
    state.recruitPool = (state.recruitPool || []).filter((c) => c.name !== cand.name);
    IC.Crew.onRecruit(state, h);
    if (h.role === 'jardinero') handRooms(state, h);
    if (h.role === 'chaval') shareContacts(state);
    if (h.role === 'quimico') IC.Lab.seatFree(state, h);
    return h;
  }

  function recruit(state, candidateId) {
    if (!ensure(state)) return fail('Primero necesitas tu propio local.');
    if (state.henchmen.length >= capacity(state)) return fail('No te cabe nadie más. Amplía el local.');
    const cand = state.recruitPool.find((c) => c.id === candidateId);
    if (!cand) return fail('Esa persona ya ha encontrado otra cosa.');
    if (state.cash < cand.cost) return fail(`Necesitas ${money(cand.cost)} €.`);
    pay(state, 'gente', -cand.cost);
    IC.Trade.did(state, 'jefe', 3);
    const h = join(state, cand);
    IC.State.addLog(state, `${cand.name} entra en la banda.`, 'success');
    IC.Tell.say(state, 'ficho', { who: cand.name, cash: cand.cost });
    return ok(`${cand.name} ya trabaja para ti.`, { id: h.id });
  }

  function refresh(state, role) {
    if (!ensure(state)) return fail('Primero necesitas tu propio local.');
    if (role && !openRoles(state).includes(role)) return fail('Oficio inválido.');
    if (state.cash < REFRESH) return fail(`Necesitas ${IC.State.dots(REFRESH)} €.`);
    pay(state, 'gente', -REFRESH);
    renewPool(state, role);
    return ok('Ya hay otra gente interesada.');
  }

  // Alguien que llega sin que lo busques (lo trae El Pirri)
  function bring(state, role, opt) {
    ensure(state);
    const taken = IC.Crew.takenNames(state);
    const people = IC.CrewData.PEOPLE.filter((p) => (p.trades || []).includes(role) && !taken.includes(p.name));
    return people.length ? join(state, candidate(state, role, pick(people), opt)) : null;
  }

  // --- COBRAR A MANO ---
  function collect(state, id) {
    ensure(state);
    const h = byId(state, id);
    if (!h) return fail('Ya no está en la banda.');
    if (h.life.off && h.life.off.why === 'jail') return fail(`${first(h)} está en el calabozo.`);
    const n = gather(state, h);
    if (n < 1) return fail(`${first(h)} aún no tiene nada para ti.`);
    IC.State.addLog(state, `Cobras ${money(n)} € de ${first(h)}.`, 'success');
    IC.Tell.say(state, 'cobros', { who: h.name, cash: n });
    return ok(`${first(h)} te da ${money(n)} €.`, { netCash: n });
  }
  function collectAll(state) {
    ensure(state);
    const n = gather(state);
    if (n < 1) return fail('Nadie tiene dinero tuyo todavía.');
    IC.State.addLog(state, `Cobras lo de todos: ${money(n)} €.`, 'success');
    IC.Tell.say(state, 'recojo', { cash: n });
    return ok(`Recoges ${money(n)} €.`, { netCash: n });
  }

  // =========================================================================
  // LO QUE SE VE
  // =========================================================================
  // Qué está haciendo ahora. null = su vida, que la cuenta core/crew.js
  function doing(state, h) {
    const w = h.work;
    if (!w || !(state.era > 0)) return null;
    const v = vNow(state);
    const hour = hourOf(v);
    const night = hour >= 4 && hour < 9;
    if (w.trip && w.trip.deal) {
      const d = IC.Deals.byId(state, w.trip.deal);
      return { text: d ? `${IC.Deals.progress(state, d).text}. Vuelve ${IC.Deals.when(state, d.trip.backV)}` : 'En la carretera', tone: 'ok' };
    }
    if (w.trip) return { text: `En ${IC.Crew.ZONES[w.trip.dest]}. Vuelve a las ${IC.State.formatVirtualHM(w.trip.endV)}`, tone: 'ok' };
    if (h.role === 'chaval' && !(hour >= 4 && hour < 10) && !goods(state, false, h).length) return { text: jobsOf(h).length ? 'No queda nada de lo suyo' : state.staff.spare && goods(state, true).length ? 'Espera un encargo' : 'No tiene nada que vender', tone: 'bad' };
    const live = IC.Live.doing(state, h, v); // En qué sitio está o si te espera
    if (live) return live;
    if (h.role === 'chaval') return null;
    if (h.role === 'jardinero') {
      if (hour < 9 || hour >= 21) return null;
      const list = roomsOf(state, h);
      if (!list.length) return { text: 'No tiene plantas a su cargo', tone: 'bad' };
      if (v < w.busyV && w.act) return { text: w.act, tone: 'ok' };
      const lack = list.map((id) => lackIn(state, id)).find(Boolean);
      if (lack) return { text: lack.text, tone: 'bad' };
      const n = list.filter((id) => state.grow[id]).length;
      return { text: n ? `Pendiente de ${n === 1 ? 'una planta' : `${n} plantas`}` : 'Preparando la tierra', tone: 'ok' };
    }
    if (h.role === 'quimico') return IC.Lab.doing(state, h);
    if (night) return null;
    if (h.role === 'conductor') return hour >= 22 ? null : { text: 'Esperando una carga', tone: 'idle' };
    if (h.role === 'contable') return hour >= 21 ? null : { text: v < w.busyV && w.act ? w.act : 'Con las cuentas', tone: 'ok' };
    if (h.role === 'maton') return hour < 11 ? null : { text: count(state, 'chaval') ? 'Cuidando de los chavales' : 'En la puerta del local', tone: 'ok' };
    if (h.role === 'hacker') return hour < 11 ? null : { text: 'Mirando las cámaras', tone: 'ok' };
    return null;
  }

  // Lo que lleva encima cuando le paran: { g: en gramos de hierba, text: cómo se cuenta }
  function seize(state, h) {
    const w = h.work;
    if (w && w.trip && w.trip.itemId) {
      const t = w.trip;
      w.trip = null;
      return { g: Math.round(t.gross / 5), text: `${lotAmount(t, t.grams)}${IC.Lab.unitOf(t.itemId) === 'u' ? '' : ` de ${lotName(t)}`}` };
    }
    const g = seizeGrams(state, h);
    return { g, text: g ? weight(g) : '' };
  }
  function seizeGrams(state, h) {
    const w = h.work;
    if (h.stash && h.stash.grams > 0) {
      const g = Math.min(h.stash.grams, Math.max(5, Math.round(h.stash.grams * (0.25 + Math.random() * 0.35))));
      h.stash.grams -= g;
      if (h.stash.grams <= 0) h.stash = null;
      return g;
    }
    if (!w) return 0;
    if (w.trip) {
      const g = w.trip.grams;
      w.trip = null;
      return g;
    }
    const lot = h.role === 'chaval' ? pick(lots(state)) : null;
    if (!lot) return 0;
    const g = Math.min(Math.floor(lot.grams), rnd(4, 15));
    if (g > 0) IC.State.removeInventoryLot(state, lot.strainId, lot.qualityId, g);
    return g;
  }

  function onLeave(state, h) {
    const st = state.staff;
    if (!st) return;
    Object.keys(st.keeper).forEach((id) => st.keeper[id] === h.id && delete st.keeper[id]);
    contacts(state).forEach((c) => c.by === h.id && (c.by = ''));
    shareContacts(state);
    IC.Lab.onLeave(state, h);
  }

  function signature(state) {
    const st = state.staff;
    if (!st) return '';
    return [
      state.henchmen.map((h) => (h.work ? [h.work.lvl, h.work.press, h.work.firm, h.work.known ? 1 : 0, h.work.trip ? h.work.trip.endV : 0, h.work.toneV, h.work.owed].join('.') : '')).join(),
      Object.values(st.keeper).join(),
      Object.keys(st.hold).join(),
      st.spare ? 1 : 0,
      state.henchmen.map((h) => jobsOf(h).map((j) => `${j.key}${j.always ? '*' : ''}`).join('+')).join(),
      (state.recruitPool || []).map((c) => c.id).join(),
      st.inspectV,
    ].join('|');
  }

  // Las acciones que puede pedir cada jugador
  const action = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, {
    recruitHenchman: action(recruit),
    refreshRecruitPool: action(refresh),
    collectHenchmanCash: action(collect),
    collectAllHenchmenCash: action(collectAll),
    staffTone: action(tone),
    inspectStaff: action(inspect),
    setRoomKeeper: action(setKeeper),
    setRoomPlan: action(setPlan),
    setKeeperShops: action(setShops),
    setContactSeller: action(setSeller),
    toggleStoreHold: action(toggleHold),
    giveSellJob: action(giveJob),
    dropSellJob: action(dropJob),
    setStoreSpare: action(setSpare),
    sendStaffTrip: action(sendTrip),
    stopStaffTrips: action(stopAgain),
    setAutoBribe: action(setBribe),
  });

  IC.Staff = {
    DESTS, REFRESH, BURN, TOP, XP,
    ensure, tick, settle, signature, fresh, isWorking: () => working,
    capacity, count, openRoles, bring, renewPool, onLeave, seize, doing,
    temperOf, levelName, wageOf, pace, care, output, skill, slipChance, bondOf, perDay, cutOf, present, good, bad, gain, noted, take,
    guess, effect, whyNoTone, lastOf,
    inspectLeft, watchable,
    maxRooms, roomsOf, keeperOf, isKept, planOf, seedFor, lackIn, setKeeper,
    MAX_JOBS, jobsOf, jobMax, jobText, rawLot, streetable,
    lots, labLots, goods, worth, lotKey, lotName, lotAmount, contacts, clientsOf, sellerOf, maxContacts, shareContacts,
    previewTrip, takeLoad, gather, lotName, satOf, roomOf, methodOf, methodLock, maxLoad,
    canBribe, onDuty, crewOf,
    _test: { step, morning, payday, tend, sell, drive, account, serve, chores, gain, bad, good, burnOut, join, candidate, as },
  };
})(window);
