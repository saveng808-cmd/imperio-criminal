// Imperio Criminal — core/police.js
// La policía de la calle: patrullas con horario, controles y lo que pasa si te pillan.
//
//   Horario: cada zona tiene sus pasadas, las mismas todos los días. Salen de la seed y cambian cada semana.
//            Con más Calor hay más pasadas. Las que ves (o te cuentan) quedan apuntadas en state.patrol.known.
//   Control: si la patrulla está delante y llevas género, puede pararte. state.policeStop = el control abierto.
//   Lo que llevas encima (carried) son los chivatos con los que has salido de casa (core/stash.js).
//   street.watch   = la patrulla que tienes delante          street.hidden = zona donde has escondido la bolsa
//   street.handoff = el pase que estás haciendo ahora mismo  street.jailUntilV = hasta cuándo estás en el calabozo

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const COMING = 8; // Minutos que se la ve venir antes de que llegue
  const GRACE = 6; // Si ya estaba allí cuando llegas, lo que tarda en fijarse en ti
  const WEEK = 7 * 1440;
  const QUIET = 240; // Después de un control te dejan un rato tranquilo
  const HIDE_ENERGY = 3;
  const JAIL_GRAMS = 50; // Con esto encima ya no es una multa
  const CAR_LEVEL = 5; // Conducción para tener el coche siempre a mano
  const SPARE = 2; // Gramos de más por cita al salir con lo justo
  const RECORD_DAYS = 5; // Lo que tarda en olvidarse cada antecedente

  // Pasadas de cada zona: [desde, hasta, Calor mínimo]. La hora exacta dentro de cada hueco la pone la seed
  const BEATS = {
    callejon: [[10, 13, 0], [16.5, 19, 0], [20.5, 22.5, 0], [23.5, 25.5, 0], [13.5, 16, 40], [26, 28.5, 40], [19, 20.5, 70], [22.5, 23.5, 70]],
    esquina: [[8.5, 11, 0], [12, 14.5, 0], [17, 19, 0], [19.5, 21.5, 0], [14.5, 17, 40], [22, 24.5, 40], [11, 12, 70], [25, 27, 70]],
    parque: [[11, 14, 0], [18, 20.5, 0], [21.5, 23.5, 0], [24, 26.5, 0], [14.5, 17.5, 40], [27, 29.5, 40], [8, 10.5, 70], [20.5, 21.5, 70]],
    trastero: [[9.5, 12.5, 0], [17, 20, 0], [13, 16.5, 40], [20.5, 22.5, 70], [23, 26, 70]],
  };
  const SPOTS = {
    callejon: 'detrás de un contenedor',
    esquina: 'en el hueco de un cierre',
    parque: 'al pie de un pilar',
    trastero: 'entre dos cajas',
  };
  const OFFICERS = [
    { id: 'agente_robles', name: 'Agente Robles' },
    { id: 'agente_vidal', name: 'Agente Vidal' },
    { id: 'agente_cano', name: 'Agente Cano' },
  ];

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const fail = (message) => ({ ok: false, message });
  const zoneName = (id) => (IC.Catalog.STREET_LOCATIONS[id] || { name: '' }).name.split(' /')[0];
  const weekOf = (v) => Math.floor(v / WEEK);
  const keyOf = (l) => `${l.strainId}|${l.qualityId}`;
  const inTutorial = (state) => (state.tutorialStep || 0) < 3;
  const bribed = (state) => state.police.patrulleroUntil > IC.State.nowSec();

  function ensure(state) {
    if (state.policeStop === undefined) state.policeStop = null;
    if (!state.patrol || typeof state.patrol !== 'object' || !state.patrol.known) {
      state.patrol = { week: weekOf(vNow(state)), known: {}, record: 0, recordV: 0, stops: 0, taught: false, freeKey: '' };
    }
    return state.patrol;
  }

  // --- HORARIO ---
  const cache = {};
  function makeRng(text) {
    let a = 2166136261;
    for (const ch of text) a = Math.imul(a ^ ch.codePointAt(0), 16777619);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Todas las pasadas de una zona esta semana, en minutos desde las 0:00
  function rounds(state, zone) {
    const seed = (state.world && state.world.seed) || 'sin-seed';
    const key = `${seed}:${ensure(state).week}:${zone}`;
    if (!cache[key]) {
      const rng = makeRng(`patrulla:${key}`);
      cache[key] = BEATS[zone].map(([from, to, heat], idx) => {
        const mins = 15 + Math.floor(rng() * 3) * 5;
        const room = Math.max(0, Math.floor(((to - from) * 60 - mins) / 5));
        return { idx, heat, start: from * 60 + Math.floor(rng() * (room + 1)) * 5, mins };
      });
    }
    return cache[key];
  }

  const isKnown = (state, zone, r) => (ensure(state).known[zone] || []).includes(r.idx);
  // Las que hay ahora mismo según el Calor. Una que ya estás viendo no se va porque baje el Calor
  function active(state, zone) {
    const watch = state.street.watch;
    return rounds(state, zone).filter((r) => state.heat >= r.heat || (watch && watch.zone === zone && watch.idx === r.idx));
  }

  // Esa pasada en un día concreto
  function onDay(zone, r, day) {
    const startV = day * 1440 + r.start;
    return { zone, idx: r.idx, key: `${zone}:${r.idx}:${day}`, startV, endV: startV + r.mins };
  }

  // Pasadas que tocan entre dos momentos, contando que se las ve venir
  function between(state, zone, fromV, toV) {
    const out = [];
    active(state, zone).forEach((r) => {
      for (let day = Math.floor(fromV / 1440) - 1; day <= Math.floor(toV / 1440); day++) {
        const x = onDay(zone, r, day);
        if (IC.Fest.mod(state, 'parada', zone, x.startV) === 0) continue; // Los uniformes de hoy son actores (core/fest.js)
        if (x.startV - COMING <= toV && x.endV > fromV) out.push(Object.assign(x, { known: isKnown(state, zone, r) }));
      }
    });
    return out.sort((a, b) => a.startV - b.startV);
  }

  const current = (state, zone, v) => (BEATS[zone] ? between(state, zone, v, v)[0] || null : null);

  function learn(state, zone, idx) {
    const p = ensure(state);
    const list = (p.known[zone] = p.known[zone] || []);
    if (list.includes(idx)) return false;
    list.push(idx);
    return true;
  }

  // Alguien te cuenta (o deduces) una pasada que no tenías apuntada
  function learnRandom(state) {
    const free = [];
    Object.keys(BEATS).forEach((zone) => active(state, zone).forEach((r) => !isKnown(state, zone, r) && free.push({ zone, r })));
    if (!free.length) return '';
    const { zone, r } = pick(free);
    learn(state, zone, r.idx);
    return `Apuntas una patrulla: ${zoneName(zone)}, a las ${hm(r.start)}.`;
  }

  function onTraining(state, actId) {
    if (inTutorial(state) || (actId !== 'libreta' && actId !== 'vecinos')) return '';
    return learnRandom(state);
  }

  // ¿Cae una pasada que ya conoces encima de esta cita? Un pase dura unos minutos: cuenta también la que llega al poco
  function clash(state, zone, v) {
    if (!BEATS[zone] || inTutorial(state)) return null;
    return between(state, zone, v, v + 10).find((x) => x.known && x.startV <= v + 10) || null;
  }

  // Para el mapa: lo apuntado de cada zona
  function notebook(state) {
    const v = vNow(state);
    return Object.keys(BEATS).map((zone) => {
      const all = active(state, zone);
      const known = all.filter((r) => isKnown(state, zone, r)).sort((a, b) => a.start - b.start);
      const now = between(state, zone, v, v).find((x) => x.known) || null;
      return { zone, now, hidden: all.length - known.length, times: known.map((r) => ({ from: hm(r.start), to: hm(r.start + r.mins), now: !!now && now.idx === r.idx })) };
    });
  }

  function nextKnown(state, zone) {
    if (!BEATS[zone]) return null;
    const v = vNow(state);
    return between(state, zone, v, v + 720).find((x) => x.known && x.startV > v) || null;
  }

  // --- LO QUE LLEVAS ENCIMA ---
  const carried = (state) => IC.Stash.lots(state, 'out');
  // Con las bolsas de tus citas, que también cuentan si te registran
  const carriedGrams = (state) => carried(state).reduce((n, l) => n + l.grams, 0) + IC.Stash.bagGrams(state);
  function carriedOf(state, strainId, qualityId) {
    const lot = carried(state).find((l) => l.strainId === strainId && l.qualityId === qualityId);
    return lot ? lot.grams : 0;
  }

  // Al salir de casa: con todos los chivatos, o solo con los de tus citas. Del almacén del local no sale nada más
  function onLeave(state) {
    const st = state.street;
    st.hidden = null;
    st.handoff = null;
    if (st.location !== 'piso' || st.travelingTo) return;
    IC.Stash.leave(state);
  }

  function setLight(state, on) {
    ensure(state);
    state.street.light = !!on;
    IC.State.saveState(state);
    const out = state.street.location !== 'piso';
    return { ok: true, message: on ? `Saldrás solo con lo de tus citas.${out ? ' Cuenta la próxima vez que salgas de casa.' : ''}` : 'Saldrás con todos los chivatos que tengas hechos.' };
  }

  function hideBag(state) {
    const st = state.street;
    if (state.policeStop) return fail('Demasiado tarde: ya los tienes encima.');
    if (st.travelingTo || !BEATS[st.location]) return fail('Aquí no hace falta esconder nada.');
    if (st.hidden) return fail('La bolsa ya está escondida.');
    if (carriedGrams(state) <= 0) return fail('No llevas nada que esconder.');
    if (state.energy < HIDE_ENERGY) return fail(`Necesitas ${HIDE_ENERGY} de energía.`);
    state.energy -= HIDE_ENERGY;
    st.hidden = st.location;
    st.handoff = null;
    IC.State.saveState(state);
    return { ok: true, message: `Dejas la bolsa ${SPOTS[st.location]}.` };
  }

  // Empezar y dejar un pase: con la bolsa abierta en la mano es cuando de verdad te ven
  function openBag(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (state.policeStop || !msg || msg.status !== 'accepted' || msg.locationId !== state.street.location || state.street.travelingTo) return fail('');
    state.street.handoff = msgId;
    state.street.hidden = null;
    return { ok: true, message: '' };
  }
  function closeBag(state) {
    state.street.handoff = null;
    return { ok: true, message: '' };
  }

  // --- LA PATRULLA DELANTE ---
  // Probabilidad de que te paren si te quedas ahí con lo que llevas
  function stopChance(state) {
    const st = state.street;
    const grams = carriedGrams(state);
    if (grams <= 0 || bribed(state) || (state.skills && state.skills.act) || vNow(state) < (st.quietUntilV || 0)) return 0;
    if (st.watch && ensure(state).freeKey === st.watch.key) return 0;
    if (st.handoff) return 0.75;
    let c = 0.1 + state.heat * 0.004 + Math.min(0.15, grams / 400);
    c -= (IC.State.getEffectiveStats(state).astucia - 3) * 0.02;
    if (st.hidden) c *= 0.5;
    c *= IC.Barrio.watchMult(state); // El Pipas silba antes de que lleguen
    if (IC.Coop.hasCompany(state)) c *= 0.7; // En cooperativo, con otro jugador al lado
    if (IC.Quests.perk(state, 'sargento')) c *= 0.65; // Sargento se para en seco
    c *= IC.Fest.mod(state, 'parada', st.location);
    return clamp(c, 0.02, 0.65);
  }

  // Lo que se ve en la escena: null si no hay nadie
  function sight(state) {
    const st = state.street;
    if (!st || st.travelingTo || !st.watch || st.watch.zone !== st.location || state.policeStop) return null;
    const v = vNow(state);
    const w = st.watch;
    if (v >= w.endV) return null;
    return {
      here: v >= w.startV,
      from: w.startV,
      until: w.endV,
      left: Math.max(0, v >= w.startV ? w.endV - v : w.startV - v),
      lookAt: Math.max(w.startV, w.sinceV + GRACE), // Cuándo se fijan en ti
      done: !!w.rolled,
      grams: carriedGrams(state),
      hidden: !!st.hidden,
      chance: w.rolled && !st.handoff ? 0 : stopChance(state),
      bribed: bribed(state),
      training: !!(state.skills && state.skills.act),
      first: ensure(state).freeKey === w.key, // La primera de todas: hoy no te paran
    };
  }

  function warnFirstTime(state, summary, now, v) {
    const byTuerto = state.era === 0;
    const msg = {
      id: `msg_patrulla_${now}`,
      sender: byTuerto ? 'El Tuerto' : 'Un vecino',
      roleTag: 'Consejo',
      kind: 'boss_note',
      text: 'Ojo, que asoma una patrulla por donde estás. Pasan todos los días a la misma hora: en el mapa se te van apuntando. Si te paran con la bolsa encima la pierdes, así que escóndela, lárgate o sal de casa con lo justo. Hoy no te conocen; la próxima ya veremos.',
      status: 'unread',
      ts: now,
      vMin: v,
      expiresAtV: 0,
    };
    if (byTuerto) msg.contactId = 'tuerto';
    IC.Actions.pushPhoneMessage(state, msg);
    summary.newPhoneMsg = summary.newPhoneMsg || msg;
  }

  // Una vez por segundo de juego y por jugador
  function tick(state, isOffline, summary, now) {
    const p = ensure(state);
    const st = state.street;
    const v = vNow(state);
    if (weekOf(v) !== p.week) {
      const had = Object.values(p.known).some((l) => l.length);
      p.week = weekOf(v);
      p.known = {};
      if (had) {
        IC.State.addLog(state, '🚓 La policía ha cambiado los turnos: lo que tenías apuntado ya no vale.', 'warning', now);
        summary.patrol = { kind: 'shift' };
      }
      // La vecina del segundo no duerme y te lo cuenta
      if (state.era === 0 && IC.Road.hasNeighbor(state)) for (let i = 0; i < 3; i++) learnRandom(state);
    }
    if (p.record > 0 && v - p.recordV >= RECORD_DAYS * 1440) {
      p.record -= 1;
      p.recordV = v;
    }
    if (st.jailUntilV) {
      if (v < st.jailUntilV) return;
      st.jailUntilV = 0;
      st.location = 'piso';
      summary.arrivedLocation = 'piso';
      IC.State.addLog(state, 'Te sueltan del calabozo y vuelves a casa.', 'info', now);
      return;
    }
    if (st.travelingTo || (st.hidden && st.hidden !== st.location)) st.hidden = null;
    if (st.handoff && (st.travelingTo || !state.phone.messages.some((m) => m.id === st.handoff && m.status === 'accepted'))) st.handoff = null;
    if (isOffline || inTutorial(state) || st.travelingTo || !BEATS[st.location]) {
      st.watch = null;
      return;
    }
    if (state.policeStop) return;
    // En mitad de un encargo las patrullas las lleva core/jobs.js
    if (state.op) {
      st.watch = null;
      return;
    }
    const r = current(state, st.location, v);
    if (!r) {
      st.watch = null;
      return;
    }
    if (!st.watch || st.watch.key !== r.key) {
      st.watch = { key: r.key, zone: r.zone, idx: r.idx, startV: r.startV, endV: r.endV, sinceV: v, rolled: 0, nextV: 0 };
      summary.patrol = { kind: v >= r.startV ? 'here' : 'coming' };
      if (!p.taught && carriedGrams(state) > 0) {
        p.taught = true;
        p.freeKey = r.key;
        warnFirstTime(state, summary, now, v);
      }
    }
    const w = st.watch;
    if (v >= r.startV && learn(state, r.zone, r.idx)) {
      IC.State.addLog(state, `🚓 Apuntas la patrulla de ${zoneName(r.zone)}: pasa a las ${hm(r.startV)}.`, 'info', now);
    }
    if (v < Math.max(w.startV, w.sinceV + GRACE) || state.pendingEvent) return;
    // Quieto te miran una vez. Con un pase a medias, cada pocos minutos
    if (st.handoff ? v < w.nextV : w.rolled) return;
    const c = stopChance(state) * (st.handoff && w.nextV ? 0.55 : 1);
    w.rolled = 1;
    if (st.handoff) w.nextV = v + 3;
    if (Math.random() < c) beginStop(state, v, now, summary);
  }

  function beginStop(state, v, now, summary) {
    const st = state.street;
    state.policeStop = {
      v,
      zone: st.location,
      msgId: st.handoff || '',
      grams: carriedGrams(state),
      hidden: !!st.hidden,
      officer: Math.floor(Math.random() * OFFICERS.length),
    };
    st.quietUntilV = v + QUIET;
    st.handoff = null;
    summary.patrol = { kind: 'stop' };
    IC.State.addLog(state, `🚓 Te paran en ${zoneName(st.location)} con ${IC.State.formatWeight(state.policeStop.grams)} encima.`, 'danger', now);
  }

  // Le has vendido a uno de paisano: el control empieza ya
  function sting(state, now) {
    if (state.policeStop || carriedGrams(state) <= 0) return;
    beginStop(state, vNow(state), now, {});
    state.policeStop.sting = true;
  }

  // Esperar en la calle: si asoma una patrulla mientras llevas género, dejas de esperar
  function waitLimit(state, targetV) {
    const st = state.street;
    const v = vNow(state);
    if (!BEATS[st.location] || inTutorial(state)) return targetV;
    const exposed = carriedGrams(state) > 0 && !st.hidden && !bribed(state);
    for (const r of between(state, st.location, v, targetV)) {
      const seen = st.watch && st.watch.key === r.key;
      if (seen && st.watch.rolled) continue;
      if (seen) return Math.max(v + 1, Math.min(targetV, Math.max(r.startV, st.watch.sinceV + GRACE)));
      if (exposed) return Math.max(v + 1, Math.min(targetV, r.startV - COMING));
      if (targetV >= r.startV) learn(state, r.zone, r.idx);
    }
    return targetV;
  }

  // --- EL CONTROL ---
  const fine = (state, mult, grams) => {
    const base = Math.min(900, 60 + grams * 1.2) * (state.era >= 2 ? 3 : 1);
    const full = base * mult * (1 + Math.min(4, state.patrol.record) * 0.25) * (IC.Gun.on(state) ? 2 : 1);
    // Nunca más de la mitad de lo que llevas en efectivo: que duela, pero que se pueda seguir jugando
    return Math.round(Math.min(full, Math.max(40, state.cash * 0.5)) / 5) * 5;
  };

  // Lo que te cae si sale mal: la multa y si acabas en el calabozo
  function fallout(state, id) {
    const bad = (state.policeStop.grams >= JAIL_GRAMS ? 1 : 0) + (state.patrol.record >= 2 ? 1 : 0) + (id === 'run' || id === 'car' ? 1 : 0) - (id === 'search' ? 1 : 0);
    return { fine: fine(state, id === 'search' ? 0.5 : id === 'run' || id === 'car' ? 1.5 : 1, state.policeStop.grams), jail: id !== 'toss' && (bad >= 1 || IC.Gun.on(state)) };
  }

  // Lo que da la habilidad por sí sola: [de salida, por nivel]
  const BASE = { talk: [0.38, 0.07], run: [0.42, 0.065], car: [0.44, 0.065], toss: [0.28, 0.07] };
  const baseChance = (way, lvl) => clamp(BASE[way][0] + (lvl - 3) * BASE[way][1], 0.06, 0.93);

  function view(state) {
    const s = state.policeStop;
    if (!s) return null;
    const eff = IC.State.getEffectiveStats(state);
    const heat = state.heat;
    const hurt = state.injuredUntil > IC.State.nowSec();
    const night = ['noche', 'madrugada'].includes(IC.State.getDayPhase(s.v).id);
    const cost = (f) => `${f.jail ? 'calabozo, ' : ''}multa de ${IC.State.dots(f.fine)}€ y adiós a la bolsa`;
    const mk = (id, stat, label, chance, good, why) => {
      const f = fallout(state, id);
      return { id, stat, lvl: stat ? eff[stat] : 0, label, chance: clamp(chance, 0.06, 0.93), good, bad: `Si no: ${cost(f)}`, jail: f.jail, why: why || '' };
    };
    const options = [
      mk('talk', 'labia', 'Hablar', baseChance('talk', eff.labia) - heat * 0.0025 - (s.msgId ? 0.12 : 0) - (s.grams >= JAIL_GRAMS ? 0.06 : 0) - state.patrol.record * 0.04, 'Si cuela, te vas con todo'),
      mk('run', 'fuerza', 'Salir corriendo', baseChance('run', eff.fuerza) + (night ? 0.05 : 0) - (state.energy < 25 ? 0.15 : 0), 'Si corres más, te vas con todo, +9 de Calor', hurt ? 'Estás herido' : ''),
      mk('car', 'conduccion', 'Meterte en el coche', baseChance('car', eff.conduccion), 'Si los despistas, llegas a casa con todo, +10 de Calor', hurt ? 'Estás herido' : s.zone !== 'parque' && eff.conduccion < CAR_LEVEL ? `Lo tienes en El Puente. Con ${CAR_LEVEL} de Conducción, siempre a mano` : ''),
    ];
    if (s.hidden) {
      // La bolsa está escondida, pero la pistola la llevas tú
      const find = IC.Gun.on(state) ? 0.75 : clamp(0.3 - (eff.astucia - 3) * 0.04, 0.04, 0.3);
      const o = mk('search', 'astucia', 'Que te registren', 1 - find, 'La bolsa está escondida: no llevas nada');
      options.unshift(o);
    } else {
      const toss = mk('toss', 'astucia', 'Tirar la bolsa sin que lo vean', baseChance('toss', eff.astucia) - (s.msgId ? 0.08 : 0), 'Si no lo ven, luego vuelves a por ella');
      const f = fallout(state, 'search');
      options.push(toss, { id: 'search', stat: '', lvl: 0, label: 'Dejar que te registren', chance: 0, sure: true, good: `Pierdes la bolsa y pagas ${IC.State.dots(f.fine)}€${f.jail ? ', y duermes en el calabozo' : '. Nada más'}`, bad: '', jail: f.jail, why: '' });
    }
    return { zone: s.zone, grams: s.grams, hidden: s.hidden, busted: !!s.msgId, sting: !!s.sting, officer: OFFICERS[s.officer] || OFFICERS[0], record: state.patrol.record, heavy: s.grams >= JAIL_GRAMS, options };
  }

  // De noche sales a las 9:00; de día, diez horas después
  function releaseAt(v) {
    const m = ((v % 1440) + 1440) % 1440;
    if (m >= 19 * 60) return v - m + 1440 + 9 * 60;
    if (m < 3 * 60) return v - m + 9 * 60;
    return v + 600;
  }

  function lockUp(state, v) {
    const st = state.street;
    IC.Skills.leave(state);
    state.energy = Math.min(state.energy, 60);
    // En cooperativo el reloj es de todos: una hora esperando a que te suelten
    if (IC.Coop && IC.Coop.isClockShared()) {
      st.location = 'comisaria';
      st.jailUntilV = v + (IC.Quests.perk(state, 'placa') ? 20 : 60);
      return st.jailUntilV;
    }
    const until = IC.Quests.perk(state, 'placa') ? Math.min(v + 180, releaseAt(v)) : releaseAt(v); // Iván te abre la puerta
    state.worldMinutes = until;
    state.energy = Math.max(state.energy, 50);
    st.location = 'piso';
    state.phone.nextMsgAtV = Math.max(state.phone.nextMsgAtV || 0, until + 18);
    return until;
  }

  const TEXTS = {
    talk: {
      win: ['Les cuentas que esperas a tu prima, que siempre llega tarde. Se ríen y te devuelven el carné.', 'Hablas de fútbol, del frío y de lo mal que pagan. A los dos minutos ya se han ido.'],
      lose: ['Empiezas bien, pero te preguntan lo mismo dos veces y contestas cosas distintas.', 'Hablas demasiado. Te piden que vacíes los bolsillos.'],
    },
    run: {
      win: ['Sales disparado, saltas una valla y no paras hasta que dejas de oír las botas.', 'Tres portales, un patio y una azotea. Los pierdes.'],
      lose: ['Resbalas en el suelo mojado. Cuando levantas la cabeza ya los tienes encima.', 'Corres bien, pero el otro venía por la calle de atrás.'],
    },
    car: {
      win: ['Arrancas a la primera, dos cruces en ámbar y apagas las luces. Pasan de largo.', 'Marcha atrás por la bajada del puente. No se lo esperaban.'],
      lose: ['Se te va de atrás en la primera curva y acabas contra un bolardo.', 'Se cala. Se cala otra vez. Golpean el cristal con la linterna.'],
    },
    toss: {
      win: ['La dejas caer sin mirar. Te cachean, no hay nada, y cuando se van vuelves a por ella.'],
      lose: ['La sueltas, pero suena. «¿Y esto de quién es?»'],
    },
    search: {
      win: ['Te vacían los bolsillos: llaves, un mechero y dos euros. «Circula.»'],
      lose: ['Te registran sin prisa. La bolsa aparece a la primera.'],
      found: ['No llevas nada, pero el otro agente vuelve con tu bolsa en la mano.'],
    },
  };

  // Te quitan lo que llevas. Lo que va cosido en el forro no lo encuentran (core/quests.js)
  const strip = (state) => IC.Stash.lose(state, IC.Quests.perk(state, 'forro') ? Math.max(0, Math.floor(carriedGrams(state)) - IC.Quests.FORRO) : Infinity);

  // Te han pillado: la bolsa, la multa y, si toca, el calabozo
  function bust(state, f, takeBag) {
    const p = ensure(state);
    const st = state.street;
    const v = vNow(state);
    const out = { lost: takeBag ? strip(state) : 0, fine: Math.min(f.fine, Math.floor(state.cash)), jail: f.jail, until: '' };
    out.unpaid = f.fine - out.fine;
    state.cash -= out.fine;
    out.gun = IC.Gun.seized(state);
    p.record += 1;
    p.recordV = v;
    st.hidden = null;
    if (f.jail) {
      out.until = hm(lockUp(state, v));
      state.heat = clamp(state.heat - 15, 0, 100); // Ya te han tenido: se les pasa el interés
    } else {
      state.heat = clamp(state.heat + 5 + (out.unpaid > 0 ? 6 : 0), 0, 100);
    }
    return out;
  }

  // Te pillan en mitad de un encargo (core/jobs.js). gave = te has entregado sin correr
  function arrest(state, { zone, gave }) {
    const inStreet = !!BEATS[zone];
    const grams = inStreet ? carriedGrams(state) : 0;
    const jail = !gave || grams >= JAIL_GRAMS || ensure(state).record >= 2;
    return bust(state, { fine: fine(state, gave ? 0.7 : 1.3, grams), jail }, inStreet);
  }
  // Te pillan con otro jugador, que ya paga la multa (core/duo.js). Devuelve los gramos que te quitan
  function alsoCaught(state, { zone, jail }) {
    const lost = BEATS[zone] ? strip(state) : 0;
    if (jail) lockUp(state, vNow(state));
    return lost;
  }

  function answer(state, choice, now) {
    const s = state.policeStop;
    if (!s) return fail('La patrulla ya se ha ido.');
    const ts = now || IC.State.nowSec();
    const opt = view(state).options.find((o) => o.id === choice);
    if (!opt) return fail('Eso ahora no puedes hacerlo.');
    if (opt.why) return fail(opt.why);
    const st = state.street;
    const p = ensure(state);
    const win = !opt.sure && Math.random() < opt.chance;
    const v = vNow(state);
    const f = fallout(state, choice);
    const msg = s.msgId ? state.phone.messages.find((m) => m.id === s.msgId && m.status === 'accepted') : null;
    const out = { choice, win, jail: false, fine: 0, lost: 0, heat: 0, where: '', until: '', text: pick(TEXTS[choice][win ? 'win' : choice === 'search' && s.hidden ? 'found' : 'lose']) };
    const heatBefore = state.heat;
    state.policeStop = null;
    p.stops += 1;
    if (opt.stat) IC.Skills.practice(state, opt.stat, win ? 0.3 : 0.15);

    if (win) {
      if (choice === 'run') {
        const zones = ['callejon', 'esquina', 'parque'].filter((z) => z !== s.zone);
        const calm = zones.filter((z) => !current(state, z, v));
        state.energy = clamp(state.energy - 12, 0, 100);
        moveTo(state, pick(calm.length ? calm : zones));
        out.where = zoneName(st.location);
      } else if (choice === 'car') {
        moveTo(state, 'piso');
        out.where = zoneName('piso');
      }
      state.heat = clamp(state.heat + { talk: 1, run: 9, car: 10, toss: 3, search: -3 }[choice], 0, 100);
      if (msg) msg.expiresAtV = Math.max(msg.expiresAtV || 0, v + 45); // El cliente se ha apartado y espera un poco
    } else {
      if (choice === 'car') {
        out.hurt = true;
        state.injuredUntil = Math.max(state.injuredUntil, ts + IC.Actions.calcInjuryDuration(state, 240, ts));
      }
      if (msg) {
        msg.status = 'expired';
        msg.chatLog = msg.chatLog || [{ from: 'client', text: msg.text, vMin: msg.vMin || v }];
        msg.chatLog.push({ from: 'client', text: pick(['He visto a la poli contigo y me he ido. Ya hablamos otro día.', 'Casi me da algo. Hoy paso, ¿eh?', 'He llegado, he visto las luces y he seguido andando. Muy digno todo. Otro día.']), vMin: v });
      }
      Object.assign(out, bust(state, f, true));
    }
    out.heat = Math.round(state.heat - heatBefore);
    const name = zoneName(s.zone);
    IC.State.addLog(
      state,
      win
        ? `🚓 Sales limpio del control de ${name}.`
        : `🚓 Control en ${name}: pierdes ${IC.State.formatWeight(out.lost)} y pagas ${IC.State.dots(out.fine)}€ de multa${out.jail ? '. Acabas en el calabozo' : ''}.`,
      win ? 'success' : 'danger',
      ts
    );
    IC.Tell.say(state, win ? 'libre' : 'pillan', { place: s.zone, grams: out.lost, cash: out.fine, v: out.jail ? st.jailUntilV : 0 });
    const raid = IC.Actions.checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return { ok: true, message: '', raid, stop: out };
  }

  function moveTo(state, zone) {
    const st = state.street;
    IC.Skills.leave(state);
    st.travelingTo = null;
    st.location = zone;
    st.watch = null;
    st.hidden = null;
  }

  // Motivo por el que ahora no puedes ir a ningún lado ni hacer un pase
  function blocked(state) {
    if (state.op) return 'Estás en mitad de un encargo.';
    if (state.policeStop) return 'Tienes a la policía delante.';
    if (state.street.jailUntilV) return `Estás en el calabozo. Te sueltan a las ${hm(state.street.jailUntilV)}.`;
    return '';
  }

  IC.Police = {
    BEATS, OFFICERS, HIDE_ENERGY, JAIL_GRAMS, COMING, GRACE, ensure, tick, rounds, current, between, learn, notebook, nextKnown, clash, onTraining, learnRandom,
    carried, carriedGrams, carriedOf, onLeave, setLight, hideBag, openBag, closeBag, stopChance, baseChance, sight, waitLimit, view, answer, arrest, alsoCaught, blocked, releaseAt, sting,
  };
})(window);
