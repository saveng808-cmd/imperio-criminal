// Imperio Criminal — core/barrio.js
// El barrio se mueve solo: en La Esquina, El Callejón y El Puente se te acerca gente aunque no tengas ninguna cita.
// Los textos y las respuestas están en data/barrio.js y lo que se ve en ui/barrio.js.
//
//   state.barrio (de cada jugador):
//     ev     = a quién tienes delante: { id, zone, who, name, d: sus números, text, tell, used, got, untilV, end }
//              end = cómo ha acabado: { text, tell, tone, untilV }. Se queda un momento en pantalla y se va
//     nextV  = cuándo pasa lo siguiente si estás en la calle      day, n = cuántas cosas te han pasado hoy
//     last   = las últimas, para no repetir                       later = lo que traerá cola: [{ id, v, who, d }]
//     rivals = { zona: { who, untilV, share } }  quién vende en tu sitio      gone = { quién: hasta cuándo no vuelve }
//     watch  = { zone, untilV }  El Pipas vigilando por ti
//
// Dónde hay ambiente (occasion) sale de la seed y del día: es igual para todos y no se guarda.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.BarrioData;

  const DAY = 1440;
  const ZONES = ['esquina', 'callejon', 'parque'];
  const PATIENCE = 40; // Minutos que te espera quien se acerca
  const AFTER = 12; // Lo que se queda en pantalla cómo ha acabado
  const ROOM = 8; // Si tu cliente llega antes de esto, nadie se mete en medio
  const HANG = 45; // Lo más que te quedas de una vez a ver qué cae
  const WATCHED = 0.35; // Lo que queda del riesgo de que te paren con El Pipas mirando
  const SOME = 0.72; // Franjas del día en las que hay ambiente en algún sitio
  const RIVAL_EVERY = 1.5 * DAY;
  const RETRY = 90; // Lo que tardas en poder volver a plantarle cara

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  const fail = (message) => ({ ok: false, message });
  const inTutorial = (state) => (state.tutorialStep || 0) < 3;
  const placeName = (id) => (IC.Catalog.STREET_LOCATIONS[id] || { name: '' }).name.split(' /')[0];
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const qualityOf = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const plain = (name) => String(name || '').replace(/\s*(\(.*\)|["“].*["”])/g, '');
  const hash01 = (str) => (IC.State.hashString(str) % 10007) / 10007;
  const priceScale = (state) => (state.era > 0 ? 5 : 1);
  const defOf = (id) => D.EVENTS[id];

  function ensure(state) {
    let b = state.barrio;
    if (!b || typeof b !== 'object' || !Array.isArray(b.later)) {
      b = state.barrio = { ev: null, nextV: 0, at: '', day: -1, n: 0, last: [], later: [], rivals: {}, gone: {}, watch: null, rivalV: vNow(state) + DAY / 2, friendV: 0 };
    }
    if (b.ev && !(b.ev.id === 'numero' || defOf(b.ev.id))) b.ev = null;
    return b;
  }

  // =========================================================================
  // DÓNDE HAY AMBIENTE
  // =========================================================================
  // El día empieza a las 4:00: la madrugada es de la noche anterior
  const dayOf = (v) => Math.floor((v - 240) / DAY);

  function slotOf(state, day, slot) {
    const key = `${(state.world && state.world.seed) || ''}:ambiente:${day}:${slot.id}`;
    if (hash01(key) > SOME) return null;
    const zone = ZONES[Math.floor(hash01(`${key}:donde`) * ZONES.length)];
    const texts = D.OCCASIONS[zone][slot.id];
    return { zone, text: texts[Math.floor(hash01(`${key}:que`) * texts.length)], fromV: day * DAY + slot.from * 60, toV: day * DAY + slot.to * 60 };
  }

  // Lo de hoy, desde ahora
  function today(state) {
    if (inTutorial(state)) return [];
    const v = vNow(state);
    return D.SLOTS.map((s) => slotOf(state, dayOf(v), s)).filter((o) => o && o.toV > v);
  }
  const occasion = (state, zone) => {
    const v = vNow(state);
    return today(state).find((o) => o.zone === zone && o.fromV <= v) || null;
  };

  // =========================================================================
  // CUÁNDO PASA ALGO
  // =========================================================================
  function gap(state, zone, v) {
    const h = ((v % DAY) + DAY) % DAY / 60;
    const tired = 1 + ensure(state).n * 0.1; // Según avanza el día, la calle se calma
    return Math.round((18 + Math.random() * 26) * tired * (occasion(state, zone) ? 0.6 : 1) * (h >= 3 && h < 8 ? 2.5 : 1));
  }

  const meetsHere = (state) => state.phone.messages.filter((m) => m.kind === 'client_order' && m.status === 'accepted' && m.locationId === state.street.location);

  // ¿Estás en la calle y sin nada entre manos?
  function idle(state) {
    const st = state.street;
    return !inTutorial(state) && !st.travelingTo && ZONES.includes(st.location) && !st.jailUntilV && !state.op && !state.policeStop && !state.pendingEvent && !(state.skills && state.skills.act);
  }

  function clearFor(state, v) {
    const meets = meetsHere(state);
    return idle(state) && !state.street.watch && !state.street.handoff && meets.length < 2 && !meets.some((m) => (m.meetAtV || 0) - v <= ROOM);
  }

  // Al llegar a un sitio, lo primero tarda unos minutos
  function arrive(state, b, v) {
    const zone = state.street.location;
    if (b.at === zone) return;
    b.at = zone;
    if (ZONES.includes(zone) && b.nextV < v + 4) b.nextV = v + between(4, 12);
  }

  // =========================================================================
  // QUIÉN SE ACERCA
  // =========================================================================
  // Alguien de tu agenda que ande por la calle a estas horas y no esté ya hablando contigo
  function friends(state, v) {
    const busy = new Set(state.phone.messages.filter((m) => m.kind === 'client_order' && (m.status === 'unread' || m.status === 'accepted')).map((m) => m.contactId));
    if (IC.Coop) IC.Coop.getBusyElsewhereIds(state).forEach((id) => busy.add(id));
    const phase = IC.State.getDayPhase(v).id;
    return (state.phone.contacts || []).filter((c) => !c.ghosted && !c.blockedByPlayer && !busy.has(c.id) && (c.trust || 0) >= 15 && IC.People.peek(c, v).p.phases.includes(phase));
  }

  function strangers(state, v) {
    const phase = IC.State.getDayPhase(v).id;
    return IC.Road.strangers(state).filter((c) => (c.preferredPhases || ['tarde', 'noche']).includes(phase));
  }

  // De lo que llevas encima, qué se lleva y por cuánto
  function pickSale(state, from, to) {
    const lots = IC.Police.carried(state).filter((l) => l.grams >= from && IC.Catalog.WEED_STRAINS[l.strainId]);
    if (!lots.length) return null;
    let r = Math.random() * lots.reduce((n, l) => n + l.grams, 0);
    const lot = lots.find((l) => (r -= l.grams) <= 0) || lots[0];
    const grams = Math.min(lot.grams, between(from, to));
    const unit = IC.Catalog.getStreetPricePerGram(lot.strainId, lot.qualityId) * (0.92 + Math.random() * 0.22) * (occasion(state, state.street.location) ? 1.1 : 1);
    return { strain: lot.strainId, q: lot.qualityId, g: grams, p: Math.max(grams, Math.round(grams * unit)) };
  }

  const otherZone = (state, zone) => {
    const b = ensure(state);
    return pick(ZONES.filter((z) => z !== zone && !b.rivals[z])) || ZONES.find((z) => z !== zone);
  };

  // Los números de cada cosa. null = ahora no puede pasar
  const MAKE = {
    comprador: (state) => {
      const s = pickSale(state, 1, 4);
      return s && Object.assign(s, { p2: Math.max(s.p + 1, Math.round(s.p * 1.4)) });
    },
    turista: (state) => {
      const s = pickSale(state, 1, 3);
      return s && Object.assign(s, { p2: Math.max(s.p + 2, Math.round(s.p * 1.9)) });
    },
    grupo: (state) => pickSale(state, 5, 9),
    nervioso: (state) => pickSale(state, 1, 3),
    secreta: (state) => pickSale(state, 1, 3),
    conocido_compra: (state, zone, v) => {
      const s = pickSale(state, 1, 3);
      if (!s) return null;
      const c = pick(friends(state, v).filter((x) => {
        const n = IC.People.peek(x, v);
        return n.daysLeft < 1.2 && n.wallet >= s.p;
      }));
      return c && Object.assign(s, { contact: c.id, p2: Math.max(1, Math.round(s.p * 0.72)) });
    },
    trueque: (state) => {
      const s = pickSale(state, 2, 5);
      if (!s) return null;
      const mine = new Set((state.street.inventory || []).map((l) => l.strainId));
      const h2 = pick(Object.keys(IC.Catalog.WEED_STRAINS).filter((id) => !mine.has(id)));
      const r = Math.random();
      return h2 ? Object.assign(s, { strain2: h2, q2: r < 0.3 ? 'mala' : r < 0.72 ? 'neutra' : 'buena' }) : null;
    },
    soplo_patrulla: (state) => (IC.Police.notebook(state).some((n) => n.hidden > 0) ? { p: between(3, 5) * priceScale(state) } : null),
    soplo_cliente: (state, zone, v) => {
      if ((state.phone.messages || []).filter((m) => m.kind === 'client_order' && (m.status === 'accepted' || m.status === 'unread')).length >= 2) return null;
      const c = pick(friends(state, v).filter((x) => IC.People.peek(x, v).wallet >= Math.max(8, IC.People.peek(x, v).p.minG * 4)));
      return c ? { contact: c.id } : null;
    },
    soplo_mesa: (state, zone, v) => {
      const all = IC.Supplier.list(state)
        .filter((e) => state.respect >= e.minRespect && !IC.Road.closed(state, e.id))
        .flatMap((e) => ((state.street.employers[e.id] || {}).stock || []).filter((l) => l.stockGrams >= 8 && !(l.forYou && v - (l.inV || 0) < DAY)).map((l) => ({ emp: e.id, strain2: l.strainId })));
      const one = pick(all);
      return one ? Object.assign(one, { p: between(3, 6) * priceScale(state) }) : null;
    },
    pipas: (state) => (ensure(state).watch ? null : { p: 4 * priceScale(state) }),
    conocido: (state, zone, v) => {
      const c = pick(friends(state, v));
      return c ? { contact: c.id } : null;
    },
    rival: (state, zone, v) => {
      const b = ensure(state);
      if (state.respect < 4 || v < b.rivalV || Object.keys(b.rivals).length) return null;
      const who = pick(D.RIVALS.filter((id) => !(b.gone[id] > v)));
      return who ? rivalNumbers(state, zone, v, who) : null;
    },
    corredor: (state) => {
      const strain = pick(Object.keys(IC.Catalog.WEED_STRAINS));
      const q = Math.random() < 0.6 ? 'mala' : 'neutra';
      return IC.State.canFitInventoryLot(state, strain, q) ? { strain, q, g: between(3, 7), p: between(8, 14) * priceScale(state) } : null;
    },
    vecina: () => ({}),
    vinos: () => ({}),
    pelea: () => ({}),
  };

  function rivalNumbers(state, zone, v, who) {
    const untilV = Math.ceil((v + between(200, 340)) / 30) * 30;
    return { rival: who, p: round5(8 + Math.min(110, state.respect) * 0.2), untilV, other: otherZone(state, zone) };
  }

  const friendName = (state, id) => plain((state.phone.contacts.find((c) => c.id === id) || {}).name) || 'Alguien';
  const nameOf = (state, ev) => {
    if (ev.d.contact && ev.who === ev.d.contact) return friendName(state, ev.who);
    return D.PEOPLE[ev.who] || 'Alguien del barrio';
  };

  function fill(state, ev, text) {
    const d = ev.d;
    const map = {
      g: d.g, h: strainName(d.strain), h2: strainName(d.strain2), p: d.p, p2: d.p2, q: qualityOf(d.q2).name.toLowerCase(),
      c: d.contact ? friendName(state, d.contact) : '', prov: d.emp ? IC.Catalog.STREET_EMPLOYERS[d.emp].dealerName : '',
      r: d.rival ? D.PEOPLE[d.rival] : '', otra: d.other ? placeName(d.other) : '', hasta: d.untilV ? IC.State.formatVirtualHM(d.untilV) : '', n: d.name || '',
    };
    return String(text).replace(/\{(\w+)\}/g, (all, k) => (map[k] === undefined ? all : map[k]));
  }

  function speak(state, ev, from) {
    const list = Array.isArray(from.say) ? from.say : from.say[ev.who];
    const i = Math.floor(Math.random() * list.length);
    ev.text = fill(state, ev, list[i]);
    ev.tell = Array.isArray(from.tell) ? !!from.tell[i] : !!from.tell;
  }

  function start(state, id, d, who, v) {
    const b = ensure(state);
    const def = defOf(id);
    const ev = { id, zone: state.street.location, who, d, used: [], got: [], fromV: v, untilV: v + PATIENCE, end: null };
    if (id === 'rival' || id === 'revancha') ev.who = d.rival;
    speak(state, ev, def);
    // Con buen ojo se nota antes
    ev.hint = def.hint && IC.State.getEffectiveStats(state).astucia >= 5 && Math.random() < 0.7 ? def.hint : '';
    b.ev = ev;
    b.n += 1;
    b.last = b.last.concat(id).slice(-5);
    return ev;
  }

  function spawn(state, v) {
    const b = ensure(state);
    const zone = state.street.location;
    const h = ((v % DAY) + DAY) % DAY / 60;
    const era = state.era > 0 ? 1 : 0;
    const fits = (def) => (def.era === undefined || def.era === era) && (!def.zones || def.zones.includes(zone)) && ((h >= def.hours[0] && h < def.hours[1]) || h < def.hours[1] - 24);
    // Lo que venía con cola va antes
    const due = b.later.find((x) => x.v <= v && fits(defOf(x.id)));
    if (due) {
      b.later = b.later.filter((x) => x !== due);
      return start(state, due.id, due.d, due.who, v);
    }
    const rival = b.rivals[zone];
    const busy = occasion(state, zone);
    const pool = [];
    Object.keys(MAKE).forEach((id) => {
      const def = defOf(id);
      if (!fits(def) || b.last.slice(def.sale ? -1 : -5).includes(id)) return;
      let w = def.w;
      if (def.sale) w *= rival ? (rival.share ? 0.5 : 0) : busy ? 1.8 : 1;
      if (w > 0) pool.push({ id, w });
    });
    while (pool.length) {
      let r = Math.random() * pool.reduce((n, x) => n + x.w, 0);
      const one = pool.find((x) => (r -= x.w) <= 0) || pool[pool.length - 1];
      pool.splice(pool.indexOf(one), 1);
      const d = MAKE[one.id](state, zone, v);
      if (!d) continue;
      let who = defOf(one.id).who;
      if (Array.isArray(who)) who = pick(who);
      if (who === 'nuevo') {
        const p = pick(strangers(state, v));
        if (p) {
          d.pool = p.id;
          d.name = p.name;
        }
        who = p ? p.id : pick(['ba_repartidor', 'ba_obrero', 'ba_enfermera']);
      } else if (who === 'contacto') who = d.contact;
      return start(state, one.id, d, who, v);
    }
    return null;
  }

  // =========================================================================
  // EL RELOJ
  // =========================================================================
  function finish(ev, v, text, tell, tone) {
    ev.end = { text, tell: !!tell, tone: tone || '', untilV: v + AFTER };
  }

  // Se va sin que le hayas contestado
  function giveUp(state, ev, v, text) {
    const b = ensure(state);
    if (ev.id === 'revancha' || ev.id === 'dueno') b.later.push({ id: ev.id, v: v + between(500, 1300), who: ev.who, d: ev.d });
    if (ev.id === 'rival') settle(state, ev, v, { stays: true });
    finish(ev, v, text, true);
  }

  function tick(state, isOffline, summary, now) {
    const b = ensure(state);
    const st = state.street;
    const v = vNow(state);
    const day = dayOf(v);
    if (b.day !== day) {
      b.day = day;
      b.n = 0;
    }
    Object.keys(b.rivals).forEach((z) => v >= b.rivals[z].untilV && delete b.rivals[z]);
    if (b.watch && v >= b.watch.untilV) b.watch = null;
    if (state.era > 0) {
      b.rivals = {};
      b.later = b.later.filter((x) => defOf(x.id).era !== 0);
    }
    if (st.travelingTo) b.at = '';
    else arrive(state, b, v);
    if (b.ev) {
      const ev = b.ev;
      if (isOffline || !idle(state) || st.location !== ev.zone) b.ev = null;
      else if (ev.end) {
        if (v >= ev.end.untilV) dismiss(state);
      } else if (st.watch && v >= st.watch.startV) giveUp(state, ev, v, 'Ve el coche patrulla y desaparece por la primera calle.');
      else if (v >= ev.untilV) giveUp(state, ev, v, 'Se cansa de esperar y se va.');
      return;
    }
    if (isOffline || v < b.nextV || !clearFor(state, v)) return;
    const ev = spawn(state, v);
    b.nextV = v + (ev ? 10 : 0) + gap(state, st.location, v);
    if (ev && summary) summary.street = ev;
  }

  function dismiss(state) {
    const b = ensure(state);
    if (b.ev && !b.ev.end) return fail('');
    b.ev = null;
    b.nextV = Math.max(b.nextV, vNow(state) + 6);
    return { ok: true, message: '' };
  }

  // Esperar en la calle: si va a pasar algo antes, hasta ahí
  function waitLimit(state, targetV) {
    const b = ensure(state);
    const v = vNow(state);
    if (!idle(state)) return targetV;
    b.ev = null; // Si pasas de quien tienes delante, se va
    arrive(state, b, v);
    const at = Math.max(b.nextV, v + 1);
    return at < targetV - ROOM ? at : targetV;
  }

  // Quedarte por aquí a ver qué cae
  function hang(state, now) {
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    if (!idle(state)) return fail('Aquí no hay nada que esperar.');
    const v = vNow(state);
    const b = ensure(state);
    const meets = meetsHere(state).map((m) => m.meetAtV || 0).filter((x) => x > v);
    const phone = state.phone.nextMsgAtV > v ? state.phone.nextMsgAtV : 1e12;
    const goal = Math.min(v + HANG, phone, ...meets);
    const safe = IC.Police.waitLimit(state, goal);
    const to = Math.min(safe, waitLimit(state, goal + ROOM + 1));
    const mins = Math.max(1, Math.ceil(to - v));
    state.worldMinutes = v + mins;
    state.energy = clamp(state.energy + Math.floor(mins / 15), 0, 100);
    const sum = {};
    if (safe >= to) tick(state, false, sum, now);
    IC.State.saveState(state);
    if (sum.street) return { ok: true, street: b.ev, message: '' };
    if (safe < goal) return { ok: true, message: `Pasan ${mins} min. Asoma una patrulla.` };
    if (meets.includes(to)) return { ok: true, message: `Pasan ${mins} min y llega tu cita.` };
    return { ok: true, message: to >= phone ? `Pasan ${mins} min.` : `Pasan ${mins} min y no se acerca nadie.` };
  }

  // =========================================================================
  // LO QUE CONTESTAS
  // =========================================================================
  const optsOf = (ev) => (ev.id === 'numero' ? D.NUMBER.opts : defOf(ev.id).opts).filter((o) => !ev.used.includes(o.id));
  const num = (ev, x) => (typeof x === 'string' ? ev.d[x] || 0 : x || 0);
  const salePrice = (o) => o.win.sell || (o.win.sting ? 'p' : '');
  const asks = (o) => !!(o.lose && o.lose.stay);
  const sharedClock = (state) => !!IC.Coop && (IC.Coop.isClockShared() || IC.Coop.isGuest());

  function chanceOf(state, o) {
    const lvl = IC.State.getEffectiveStats(state)[o.stat];
    return clamp(o.base + (lvl - 3) * 0.07, 0.08, 0.95);
  }

  function whyNot(state, ev, o) {
    const d = ev.d;
    const cost = num(ev, o.cost);
    if (cost > state.cash) return `Te faltan ${cost - Math.floor(state.cash)} €`;
    if (o.energy && state.energy < o.energy) return `Necesitas ${o.energy} de energía`;
    if (o.give && IC.Police.carriedGrams(state) < o.give) return 'No llevas nada encima';
    if (o.giveAll && IC.Police.carriedGrams(state) < d.g) return `No llevas ${d.g} g encima`;
    if ((salePrice(o) || o.win.swap) && IC.Police.carriedOf(state, d.strain, d.q) < d.g) return 'Ya no la llevas';
    if (o.win.swap && !IC.State.canFitInventoryLot(state, d.strain2, d.q2)) return `No te cabe ${IC.State.inStore(state)}`;
    if (o.win.get && !IC.State.canFitInventoryLot(state, d.strain, d.q)) return `No te cabe ${IC.State.inStore(state)}`;
    return '';
  }

  // Lo que se pinta: null si no hay nadie delante
  function view(state) {
    const ev = ensure(state).ev;
    if (!ev || state.street.location !== ev.zone || state.street.travelingTo) return null;
    const v = vNow(state);
    return {
      id: ev.id, face: ev.who, name: ev.id === 'numero' ? ev.d.name : nameOf(state, ev), got: ev.got, hint: ev.end ? '' : ev.hint,
      text: ev.end ? ev.end.text : ev.text, tell: ev.end ? ev.end.tell : ev.tell, end: ev.end, left: clamp((ev.untilV - v) / PATIENCE, 0, 1),
      opts: ev.end
        ? []
        : optsOf(ev).map((o) => ({
            id: o.id, label: fill(state, ev, o.label), why: whyNot(state, ev, o), stat: o.stat || '', lvl: o.stat ? IC.State.getEffectiveStats(state)[o.stat] : 0,
            // Preguntar no es vender: si se viera el precio, se sabría quién va de paisano
            chance: o.stat ? chanceOf(state, o) : 0, pays: asks(o) ? 0 : num(ev, salePrice(o)), cost: num(ev, o.cost), energy: o.energy || 0, mins: sharedClock(state) ? 0 : o.mins || 0,
            lot: salePrice(o) && !asks(o) ? `${ev.d.g} g de ${strainName(ev.d.strain)}` : '',
          })),
    };
  }

  // Gasta gramos de lo que llevas encima, empezando por lo peor
  function takeWorst(state, grams) {
    const lots = IC.Police.carried(state).slice().sort((a, b) => IC.Catalog.getStreetPricePerGram(a.strainId, a.qualityId) - IC.Catalog.getStreetPricePerGram(b.strainId, b.qualityId));
    let left = grams;
    lots.forEach((l) => {
      const n = Math.min(left, l.grams);
      if (n > 0) IC.State.removeInventoryLot(state, l.strainId, l.qualityId, n);
      left -= n;
    });
  }

  // El rival se queda, comparte o se va
  function settle(state, ev, v, r) {
    const b = ensure(state);
    const who = ev.d.rival;
    b.rivalV = v + RIVAL_EVERY;
    if (r.stays || r.share) {
      if (b.rivals[ev.zone] && b.rivals[ev.zone].who === who) ev.d.untilV = b.rivals[ev.zone].untilV;
      b.rivals[ev.zone] = { who, untilV: Math.max(ev.d.untilV || 0, v + 60), share: !!r.share, tryV: v + RETRY };
      return;
    }
    delete b.rivals[ev.zone];
    if (r.gone) b.gone[who] = v + r.gone * DAY;
    if (r.peace) b.gone[who] = v + 12 * DAY;
  }

  function apply(state, ev, r, v, now) {
    const b = ensure(state);
    const d = ev.d;
    const got = [];
    const plus = (n, what) => got.push({ text: `${n > 0 ? '+' : '-'}${Math.abs(n)}${what}`, good: n > 0 });
    const contact = d.contact ? state.phone.contacts.find((c) => c.id === d.contact) : null;
    if (r.sell) {
      const price = d[r.sell];
      IC.State.removeInventoryLot(state, d.strain, d.q, d.g);
      state.cash += price;
      state.heat = clamp(state.heat + (r.heat ? 0 : 1), 0, 100);
      got.push({ text: `+${price} €`, good: true, cash: price });
      got.push({ text: `-${d.g} g de ${strainName(d.strain)}`, good: false });
      IC.Skills.practice(state, 'labia', 0.05);
      IC.State.addLog(state, `Vendes ${d.g} g de ${strainName(d.strain)} en ${placeName(ev.zone)} por ${price} €.`, 'success', now);
      if (contact) {
        IC.People.onSale(contact, d.g, price, v);
        IC.People.remember(contact, d.strain, d.q, price / d.g);
        contact.deals = (contact.deals || 0) + 1;
      }
    }
    if (r.swap) {
      IC.State.removeInventoryLot(state, d.strain, d.q, d.g);
      IC.State.addInventoryLot(state, d.strain2, d.q2, d.g);
      got.push({ text: `+${d.g} g de ${strainName(d.strain2)}, ${qualityOf(d.q2).name.toLowerCase()}`, good: true });
      got.push({ text: `-${d.g} g de ${strainName(d.strain)}`, good: false });
    }
    if (r.get) {
      IC.State.addInventoryLot(state, d.strain, d.q, d.g);
      got.push({ text: `+${d.g} g de ${strainName(d.strain)}`, good: true });
    }
    if (r.cash) {
      state.cash += num(ev, r.cash);
      got.push({ text: `+${num(ev, r.cash)} €`, good: true, cash: num(ev, r.cash) });
    }
    if (r.lost) {
      const n = Math.round(Math.min(state.cash * r.lost, 80 * priceScale(state)));
      state.cash -= n;
      if (n > 0) got.push({ text: `-${n} €`, good: false });
    }
    if (r.respect) {
      state.respect = Math.max(0, state.respect + r.respect);
      plus(r.respect, ' de respeto');
    }
    if (r.heat) {
      const was = state.heat;
      state.heat = clamp(state.heat + r.heat, 0, 100);
      if (Math.round(state.heat - was)) got.push({ text: `${r.heat > 0 ? '+' : '-'}${Math.abs(Math.round(state.heat - was))} % de calor`, good: r.heat < 0 });
    }
    if (r.energy) {
      state.energy = clamp(state.energy + r.energy, 0, 100);
      plus(r.energy, ' de energía');
    }
    if (r.train) IC.Skills.practice(state, r.train, 0.12);
    if (r.patrol || (r.tip && Math.random() < 0.5)) {
      const t = IC.Police.learnRandom(state);
      if (t) got.push({ text: t.replace(/^Apuntas una patrulla: /, 'Patrulla en ').replace(/\.$/, ''), good: true });
    }
    if (contact && r.bond) {
      contact.trust = clamp((contact.trust || 0) + r.bond, 0, 100);
      plus(r.bond, ` de confianza con ${plain(contact.name)}`);
    }
    if (contact && r.facts && !contact.toldPay && (contact.deals || 0) < 3 && IC.People.peek(contact, v).p.payEvery > 1) {
      contact.toldPay = true;
      got.push({ text: 'Ya sabes cuándo cobra', good: true });
    }
    if (contact && r.call) {
      contact.life = { wallet: IC.People.peek(contact, v).wallet, stash: 0, at: v };
      contact.cooldownUntilV = 0;
      state.phone.callFirst = { id: contact.id, untilV: v + 240 };
      state.phone.nextMsgAtV = Math.min(state.phone.nextMsgAtV || 1e12, v + 5);
      got.push({ text: `${plain(contact.name)} te va a escribir`, good: true });
    }
    if (r.hold) {
      const lot = ((state.street.employers[d.emp] || {}).stock || []).find((l) => l.strainId === d.strain2);
      if (lot) {
        lot.forYou = true;
        lot.inV = v;
        got.push({ text: `${strainName(d.strain2)} apartada hasta mañana`, good: true });
      }
    }
    if (r.watch) {
      b.watch = { zone: ev.zone, untilV: v + r.watch };
      got.push({ text: `Vigila hasta las ${IC.State.formatVirtualHM(b.watch.untilV)}`, good: true });
    }
    if (r.friend) {
      const def = IC.Road.strangers(state).find((c) => c.id === d.pool);
      const c = def && IC.Road.addFriend(state, 'Os conocisteis en la calle', def);
      if (c) got.push({ text: `${plain(c.name)} está en tu agenda`, good: true });
    }
    if (r.stays || r.share || r.gone || r.peace) settle(state, ev, v, r);
    if (r.later && Math.random() < 0.55) {
      const p = r.later === 'revancha' ? round5(14 + Math.min(110, state.respect) * 0.4) : Math.max(5, Math.round(d.g * IC.Catalog.getStreetPricePerGram(d.strain, d.q) * 1.2));
      b.later.push({ id: r.later, v: v + between(700, 2400), who: r.later === 'revancha' ? d.rival : 'ba_bolsa', d: Object.assign({}, d, { p }) });
    }
    ev.got = got;
    return got;
  }

  // A quien acaba de comprarte y no conoces le puede apetecer repetir
  function offersNumber(state, ev, r, v) {
    const b = ensure(state);
    const def = IC.Road.strangers(state).find((c) => c.id === ev.d.pool);
    if (!r.sell || !def || v < b.friendV) return false;
    // Solo quien entiende mucho ve si es buena; a los demás les da igual una que otra
    const p = def.weedKnowledge === 'entendido' ? [0.02, 0.16, 0.5, 0.7][Math.min(3, qualityOf(ev.d.q).tier)] : 0.27;
    if (Math.random() > p) return false;
    b.friendV = v + DAY;
    return true;
  }

  function answer(state, optId, now) {
    const b = ensure(state);
    const ev = b.ev;
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    if (!ev || ev.end || state.street.location !== ev.zone) return fail('Ya no está aquí.');
    const o = optsOf(ev).find((x) => x.id === optId);
    if (!o) return fail('Ya no está aquí.');
    const why = whyNot(state, ev, o);
    if (why) return fail(why);
    const ts = now || IC.State.nowSec();
    const cost = num(ev, o.cost);
    state.cash -= cost;
    if (o.energy) state.energy = clamp(state.energy - o.energy, 0, 100);
    if (o.give) takeWorst(state, o.give);
    if (o.giveAll) takeWorst(state, ev.d.g);
    const win = !o.stat || Math.random() < chanceOf(state, o);
    if (o.stat) IC.Skills.practice(state, o.stat, win ? 0.12 : 0.07);
    if (o.mins && !sharedClock(state)) state.worldMinutes += o.mins;
    const v = vNow(state);
    const r = win ? o.win : o.lose;
    if (r.sting) {
      b.ev = null;
      b.nextV = v + 120;
      IC.Police.sting(state, ts);
      IC.State.saveState(state);
      return { ok: true, win: false, sting: true, message: '' };
    }
    const got = apply(state, ev, r, v, ts);
    if (cost > 0) got.unshift({ text: `-${cost} €`, good: false });
    if (r.stay) {
      ev.used.push(o.id);
      ev.untilV = v + PATIENCE;
      ev.hint = '';
      speak(state, ev, r);
    } else {
      speak(state, ev, r);
      if (offersNumber(state, ev, r, v)) {
        ev.id = 'numero';
        ev.used = [];
        ev.untilV = v + PATIENCE;
        speak(state, ev, D.NUMBER);
      } else finish(ev, v, ev.text, ev.tell, o.id === 'no' || o.id === 'prisa' ? '' : win ? 'good' : 'bad');
    }
    IC.State.saveState(state);
    return { ok: true, win, cash: got.reduce((n, g) => n + (g.cash || 0), 0) - cost, message: '' };
  }

  // Plantarle cara a quien se quedó con tu sitio
  function face(state, now) {
    const b = ensure(state);
    const zone = state.street.location;
    const r = b.rivals[zone];
    const v = vNow(state);
    if (!r || !idle(state)) return fail('Ya no está aquí.');
    if (b.ev && !b.ev.end) return fail('Ya tienes a alguien delante.');
    if (v < (r.tryV || 0)) return fail(`Ahora no te hace ni caso. Prueba a partir de las ${IC.State.formatVirtualHM(r.tryV)}.`);
    start(state, 'rival', Object.assign(rivalNumbers(state, zone, v, r.who), { untilV: r.untilV }), r.who, v);
    b.nextV = Math.max(b.nextV, v + 15);
    IC.State.saveState(state);
    return { ok: true, message: '' };
  }

  // Lo que baja el riesgo de que te paren si alguien vigila por ti
  const watchMult = (state) => {
    const w = state.barrio && state.barrio.watch;
    return w && w.zone === state.street.location && vNow(state) < w.untilV ? WATCHED : 1;
  };

  function signature(state) {
    const b = state.barrio;
    if (!b) return '';
    const ev = b.ev;
    return [ev ? `${ev.id}${ev.fromV}${ev.used.length}${ev.end ? 1 : 0}${ev.text.length}` : '', JSON.stringify(b.rivals), b.watch ? b.watch.untilV : 0, today(state).filter((o) => o.fromV <= vNow(state)).length].join('|');
  }

  IC.Barrio = { ZONES, ensure, tick, waitLimit, hang, answer, dismiss, face, view, occasion, today, idle, clearFor, watchMult, signature, start, placeName };
})(window);
