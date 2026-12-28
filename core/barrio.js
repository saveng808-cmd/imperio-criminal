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
  const KNOCK = [110, 260]; // Lo que espera quien llama a tu puerta: en el piso y en el local
  const DOOR_GAP = [[1500, 2900], [800, 1600]]; // Y cada cuánto llama alguien
  const HEARD = 130; // Frases que se recuerdan para no repetirlas
  // Lo que venía con cola: con qué suerte y cuándo
  const LATER = { revancha: { id: 'revancha', p: 0.55, in: [700, 2400] }, dueno: { id: 'dueno', p: 0.55, in: [700, 2400] } };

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
    // seen: cuándo pasó cada cosa · marks: lo que se recuerda de ti · heard: lo último que te han dicho · crowd: un corro de gente · doorV: cuándo puede llamar alguien
    if (!b.seen) Object.assign(b, { seen: {}, marks: {}, heard: [], crowd: null, doorV: 0 });
    if (b.ev && !(b.ev.id === 'numero' || defOf(b.ev.id))) b.ev = null;
    return b;
  }

  // =========================================================================
  // DÓNDE HAY AMBIENTE
  // =========================================================================
  // El día empieza a las 4:00: la madrugada es de la noche anterior
  const dayOf = (v) => Math.floor((v - 240) / DAY);

  function slotOf(state, day, slot) {
    // Los días señalados traen su propio ambiente (core/fest.js)
    const fest = IC.Fest.crowd(state, day, slot.id);
    if (fest) return fest.empty ? null : fest;
    // Una noche de cada tres, Fidel pone una película bajo El Puente
    if (slot.id === 'noche' && day % 3 === 0 && IC.Quests.perk(state, 'cine')) return { zone: 'parque', text: 'cine de verano con Fidel', fromV: day * DAY + slot.from * 60, toV: day * DAY + slot.to * 60 };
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
  // Lo de un sitio a una hora cualquiera. Sin lo que solo sabe un jugador: sirve para colocar a la gente de la banda
  const crowdAt = (state, zone, v) => D.SLOTS.map((s) => slotOf(state, dayOf(v), s)).find((o) => o && o.zone === zone && o.fromV <= v && o.toV > v) || null;
  const occasion = (state, zone) => {
    const v = vNow(state);
    const c = state.barrio && state.barrio.crowd;
    return today(state).find((o) => o.zone === zone && o.fromV <= v) || (c && c.zone === zone && c.toV > v ? c : null);
  };

  // =========================================================================
  // CUÁNDO PASA ALGO
  // =========================================================================
  function gap(state, zone, v) {
    const h = ((v % DAY) + DAY) % DAY / 60;
    const tired = 1 + ensure(state).n * 0.1; // Según avanza el día, la calle se calma
    // Con banda ya te llegan cosas por todos lados: la calle molesta menos
    return Math.round((18 + Math.random() * 26) * (state.era > 0 ? 2.2 : 1) * tired * (occasion(state, zone) ? 0.6 : 1) * IC.Fest.mod(state, 'gente', zone, v) * (h >= 3 && h < 8 ? 2.5 : 1));
  }

  const meetsHere = (state) => state.phone.messages.filter((m) => m.kind === 'client_order' && m.status === 'accepted' && m.locationId === state.street.location);

  // ¿Sin nada entre manos, en la calle o en casa?
  function free(state) {
    const st = state.street;
    return !inTutorial(state) && !st.travelingTo && !st.jailUntilV && !state.op && !state.policeStop && !state.pendingEvent && !(state.skills && state.skills.act);
  }
  const idle = (state) => ZONES.includes(state.street.location) && free(state);
  const atHome = (state) => state.street.location === 'piso' && free(state);
  const isDoor = (ev) => !!(defOf(ev.id) || {}).door;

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
    return (state.phone.contacts || []).filter((c) => !c.ghosted && !c.blockedByPlayer && !busy.has(c.id) && (c.trust || 0) >= 15 && !IC.People.isAway(state, c, v) && IC.People.peek(c, v).p.phases.includes(phase));
  }

  function strangers(state, v) {
    const phase = IC.State.getDayPhase(v).id;
    return IC.Road.strangers(state).filter((c) => (c.preferredPhases || ['tarde', 'noche']).includes(phase));
  }

  // De lo que llevas encima, qué se lleva y por cuánto
  function pickSale(state, from, to) {
    // Solo se vende lo que ya va embolsado, así que se lleva lo que salga justo con tus bolsas
    const lots = IC.Police.carried(state)
      .filter((l) => IC.Catalog.WEED_STRAINS[l.strainId])
      .map((l) => Object.assign(l, { can: IC.Stash.amounts(state, l, from, to) }))
      .filter((l) => l.can.length);
    if (!lots.length) return null;
    let r = Math.random() * lots.reduce((n, l) => n + l.grams, 0);
    const lot = lots.find((l) => (r -= l.grams) <= 0) || lots[0];
    const grams = pick(lot.can);
    const unit = IC.Catalog.fairUnit(lot.strainId, lot.qualityId, grams) * (0.92 + Math.random() * 0.22) * (occasion(state, state.street.location) ? 1.1 : 1) * IC.Fest.mod(state, 'precio', state.street.location);
    return { strain: lot.strainId, q: lot.qualityId, g: grams, p: Math.max(grams, Math.round(grams * unit)) };
  }

  const otherZone = (state, zone) => {
    const b = ensure(state);
    return pick(ZONES.filter((z) => z !== zone && !b.rivals[z])) || ZONES.find((z) => z !== zone);
  };

  // Los precios de los recados: suben con la era
  const some = (state, a, b) => between(a, b) * priceScale(state);
  const house = (state, a, b) => round5(between(a, b) * [1, 5, 9, 16][Math.min(3, state.era)]);
  // Un amigo tuyo que ande por aquí y se fíe de ti
  const buddy = (state, v, trust) => pick(friends(state, v).filter((c) => (c.trust || 0) >= trust));
  function bargain(state) {
    const mine = new Set((state.street.inventory || []).map((l) => l.strainId));
    const strain = pick(Object.keys(IC.Catalog.WEED_STRAINS).filter((id) => !mine.has(id) && !IC.Breed.isMade(id)));
    const r = Math.random();
    const q = r < 0.25 ? 'mala' : r < 0.72 ? 'neutra' : 'buena';
    const g = between(4, 8);
    return strain && IC.State.canFitInventoryLot(state, strain, q, g, 'bags') ? { strain, q, g, p: Math.max(g, Math.round(g * IC.Catalog.getStreetPricePerGram(strain, q) * 0.45)) } : null;
  }
  function bill(state) {
    const s = pickSale(state, 1, 3);
    return s && s.p <= 45 && state.cash >= 50 - s.p ? Object.assign(s, { change: 50 - s.p }) : null;
  }
  const oldRival = (state) => ({ rival: pick(D.RIVALS.filter((id) => ensure(state).gone[id])) || pick(D.RIVALS) });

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
    pipas: (state, zone) => (ensure(state).watch || (zone === 'parque' && IC.Quests.perk(state, 'banco')) ? null : { p: 4 * priceScale(state) }),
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
      const g = between(3, 7);
      return IC.State.canFitInventoryLot(state, strain, q, g, 'bags') ? { strain, q, g, p: between(8, 14) * priceScale(state) } : null;
    },
    vecina: () => ({}),
    vinos: () => ({}),
    pelea: () => ({}),
    exigente: (state) => {
      const s = pickSale(state, 1, 4);
      return s && Object.assign(s, { p2: Math.max(s.p + 1, Math.round(s.p * 1.35)) });
    },
    fiado: (state) => pickSale(state, 1, 3),
    billete: bill,
    billete_malo: bill,
    lote: (state) => {
      const s = pickSale(state, 12, 20);
      return s && Object.assign(s, { p: Math.round(s.p * 0.86), p2: Math.round(s.p * 1.08) });
    },
    trae: (state, zone, v) => {
      const c = buddy(state, v, 25);
      const other = c && pick(strangers(state, v));
      const s = other && pickSale(state, 1, 3);
      return s ? Object.assign(s, { contact: c.id, pool: other.id, name: other.name }) : null;
    },
    musico: (state, zone) => (occasion(state, zone) ? null : { p: some(state, 3, 5) }),
    sargento: (state) => (IC.Police.carriedGrams(state) > 0 ? {} : null),
    sargento2: () => ({}),
    agente: (state) => (state.heat >= 12 ? { p: 3 * priceScale(state) } : null),
    colecta: (state) => ({ p: some(state, 5, 8), p2: some(state, 14, 20) }),
    saldo: bargain,
    oregano: bargain,
    carga: (state) => ({ p: some(state, 9, 14) }),
    moto: () => ({}),
    taxi: (state) => ({ p: some(state, 8, 12), p2: some(state, 7, 11) }),
    ajedrez: (state) => ({ p: some(state, 5, 9) }),
    pulso: (state) => ({ p: some(state, 6, 10) }),
    rifa: (state) => ({ p: 3 * priceScale(state), p2: 8 * priceScale(state), p3: 45 * priceScale(state) }),
    prestamo: (state, zone, v) => {
      const c = buddy(state, v, 30);
      const p = some(state, 5, 9) * 2;
      return c ? { contact: c.id, p, p2: p / 2 } : null;
    },
    movil: (state) => ({ p: some(state, 8, 12), p2: some(state, 18, 26) }),
    lluvia: () => ({}),
    camara: (state) => ({ p: some(state, 6, 9) }),
    directo: () => ({}),
    caida: () => ({}),
    portal: () => ({}),
    mural: (state) => ({ p: some(state, 20, 30) }),
    boda: (state) => ({ p: some(state, 9, 14) }),
    loro: () => ({}),
    loro2: (state) => ({ p: some(state, 9, 13) }),
    encuesta: () => ({}),
    tuna: (state) => ({ p: some(state, 4, 7) }),
    mago: (state) => ({ p: some(state, 6, 10) }),
    grua: (state, zone, v) => {
      const c = buddy(state, v, 0);
      return c ? { contact: c.id, p: some(state, 9, 13) } : null;
    },
    // --- Los que llaman a la puerta ---
    olor_piso: (state) => {
      const b = state.grow.indoor;
      return b && (b.status === 'drying' || IC.Actions.getGrowPct(b) > 55) ? { p: 12 } : null;
    },
    contador: (state) => (state.grow.indoor && state.grow.indoor.status === 'growing' ? { p: between(12, 20) } : null),
    pizza: () => ({ p: 9 }),
    visita: (state, zone, v) => {
      const c = buddy(state, v, 30);
      return c ? { contact: c.id } : null;
    },
    vecina_sal: () => ({}),
    piano: () => ({}),
    censo: (state) => (state.grow.indoor ? { p: some(state, 9, 13) } : null),
    sillas: (state) => ({ p: house(state, 24, 36) }),
    cafetera: (state) => {
      const p = house(state, 14, 20);
      return state.henchmen.length ? { p, p2: round5(p * 0.55) } : null;
    },
    botones: () => ({}),
    olor_local: (state) => ({ p: house(state, 12, 20) }),
    luz_local: (state) => ({ p: house(state, 12, 22) }),
    curro: (state) => (state.henchmen.length ? { p: house(state, 5, 8), p2: house(state, 10, 14) } : null),
    tierra: (state) => {
      const p = house(state, 12, 18);
      return { p, p2: round5(p * 0.6) };
    },
    rutina: (state) => (state.heat >= 15 ? { p: house(state, 16, 26) } : null),
    rival_local: (state) => Object.assign(oldRival(state), { p: house(state, 14, 20) }),
    paquete: (state) => ({ p: house(state, 18, 30) }),
    alquiler: (state) => {
      const p = house(state, 14, 24);
      return { p, p2: round5(p * 1.4) };
    },
    verbena: (state) => (state.henchmen.length ? { p: house(state, 16, 26) } : null),
    apagon: (state) => (state.henchmen.length ? { p: house(state, 12, 20) } : null),
    antiguo: (state, zone, v) => {
      const c = buddy(state, v, 15);
      return c ? { contact: c.id } : null;
    },
  };

  function rivalNumbers(state, zone, v, who) {
    const untilV = Math.ceil((v + between(200, 340)) / 30) * 30;
    return { rival: who, p: round5(8 + Math.min(110, state.respect) * 0.2), untilV, other: otherZone(state, zone) };
  }

  const friendName = (state, id) => plain((state.phone.contacts.find((c) => c.id === id) || {}).name) || 'Alguien';
  const nameOf = (state, ev) => {
    if (ev.knock) return 'Llaman a la puerta';
    if (!ev.who) return (defOf(ev.id) || {}).name || '';
    if (ev.d.contact && ev.who === ev.d.contact) return friendName(state, ev.who);
    return D.PEOPLE[ev.who] || 'Alguien del barrio';
  };

  function fill(state, ev, text) {
    const d = ev.d;
    const map = {
      g: d.g, h: strainName(d.strain), h2: strainName(d.strain2), p: d.p, p2: d.p2, q: qualityOf(d.q2).name.toLowerCase(),
      c: d.contact ? friendName(state, d.contact) : '', prov: d.emp ? IC.Catalog.STREET_EMPLOYERS[d.emp].dealerName : '',
      r: d.rival ? D.PEOPLE[d.rival] : '', otra: d.other ? placeName(d.other) : '', hasta: d.untilV ? IC.State.formatVirtualHM(d.untilV) : '', n: d.name || '',
      p3: d.p3, q1: qualityOf(d.q).name.toLowerCase(), cambio: d.change,
    };
    return String(text).replace(/\{(\w+)\}/g, (all, k) => (map[k] === undefined ? all : map[k]));
  }

  // De una lista de frases, una que no hayas oído hace poco. Si las has oído todas, la más antigua
  function fresh(b, key, n) {
    const age = Array.from({ length: n }, (x, i) => b.heard.lastIndexOf(`${key}${i}`));
    const left = age.map((a, i) => (a < 0 ? i : -1)).filter((i) => i >= 0);
    const i = left.length ? pick(left) : age.indexOf(Math.min(...age));
    const id = `${key}${i}`;
    b.heard = b.heard.filter((x) => x !== id).concat(id).slice(-HEARD);
    return i;
  }

  function speak(state, ev, from, key) {
    const b = ensure(state);
    const again = from.again ? Object.keys(from.again).find((m) => b.marks[m]) : '';
    const list = again ? from.again[again] : Array.isArray(from.say) ? from.say : from.say[ev.who];
    const i = fresh(b, `${ev.id}.${Array.isArray(from.say) ? '' : ev.who}${key || ''}${again || ''}.`, list.length);
    ev.text = fill(state, ev, list[i]);
    ev.tell = Array.isArray(from.tell) ? !!from.tell[i] : !!from.tell;
  }

  function start(state, id, d, who, v) {
    const b = ensure(state);
    const def = defOf(id);
    const ev = { id, zone: state.street.location, who, d, used: [], got: [], fromV: v, untilV: v + (def.door ? KNOCK[state.era > 0 ? 1 : 0] : PATIENCE), end: null };
    if (def.door) ev.knock = true;
    if (def.who === 'rival') ev.who = d.rival;
    speak(state, ev, def);
    // Con buen ojo se nota antes
    ev.hint = def.hint && IC.State.getEffectiveStats(state).astucia >= 5 && Math.random() < 0.7 ? def.hint : '';
    b.ev = ev;
    b.n += 1;
    b.last = b.last.concat(id).slice(-5);
    b.seen[id] = v;
    return ev;
  }

  // Lo que ya pasó tarda unos días en repetirse, y lo que hace más que no ves sale antes
  function ripe(b, id, def, v) {
    const seen = b.seen[id];
    if ((def.if && !b.marks[def.if]) || (def.not && b.marks[def.not]) || (def.once && seen !== undefined)) return 0;
    if (def.sale && b.last.slice(-1).includes(id)) return 0;
    const days = seen === undefined ? 99 : (v - seen) / DAY;
    if (days < (def.every === undefined ? (def.sale ? 0 : 1) : def.every)) return 0;
    return def.sale ? 1 : clamp(days / 4, 0.25, 1.4);
  }

  // door: quien llama a tu puerta, y no quien se te acerca en la calle
  function spawn(state, v, door) {
    const b = ensure(state);
    const zone = state.street.location;
    const h = ((v % DAY) + DAY) % DAY / 60;
    const era = state.era > 0 ? 1 : 0;
    const fest = IC.Fest.on(state, v);
    const fits = (def) => !!def.door === !!door && !(def.not && fest && def.not.includes(fest.id)) && (def.era === undefined || def.era === era) && (!def.zones || def.zones.includes(zone)) && ((h >= def.hours[0] && h < def.hours[1]) || h < def.hours[1] - 24);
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
      if (!fits(def)) return;
      let w = def.w * ripe(b, id, def, v);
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
    if (ev.id === 'revancha' || ev.id === 'dueno' || ev.id === 'paga') b.later.push({ id: ev.id, v: v + between(500, 1300), who: ev.who, d: ev.d });
    if (ev.id === 'rival') settle(state, ev, v, { stays: true });
    const { gone } = defOf(ev.id) || {};
    finish(ev, v, gone ? fill(state, ev, gone) : text, true);
  }

  // Alguien llama a tu puerta. Con una cita encima, que llamen luego
  function knock(state, b, v, summary) {
    const gap = DOOR_GAP[state.era > 0 ? 1 : 0];
    if (!b.doorV) b.doorV = v + between(gap[0] / 2, gap[1] / 2);
    if (v < b.doorV) return;
    if (state.phone.messages.some((m) => m.kind === 'client_order' && m.status === 'accepted' && (m.meetAtV || 0) - v < 60)) {
      b.doorV = v + 30;
      return;
    }
    const ev = spawn(state, v, true);
    b.doorV = v + (ev ? between(...gap) : 90);
    if (ev && summary) summary.street = ev;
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
    if (b.crowd && v >= b.crowd.toV) b.crowd = null;
    if (state.era > 0) {
      b.rivals = {};
      b.later = b.later.filter((x) => defOf(x.id) && defOf(x.id).era !== 0);
    }
    if (st.travelingTo) b.at = '';
    else arrive(state, b, v);
    if (b.ev) {
      const ev = b.ev;
      const door = isDoor(ev);
      if (isOffline || !(door ? atHome(state) : idle(state)) || st.location !== ev.zone) b.ev = null;
      else if (ev.end) {
        if (v >= ev.end.untilV) dismiss(state);
      } else if (door) {
        if (v < ev.untilV) return;
        if (ev.knock) b.ev = null; // Se cansan de llamar
        else giveUp(state, ev, v, 'Se cansa de esperar y se va.');
      } else if (st.watch && v >= st.watch.startV) giveUp(state, ev, v, 'Ve el coche patrulla y desaparece por la primera calle.');
      else if (v >= ev.untilV) giveUp(state, ev, v, 'Se cansa de esperar y se va.');
      return;
    }
    if (!isOffline && atHome(state)) return knock(state, b, v, summary);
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
  // show: lo que parece que vas a cobrar, que no siempre es lo que cobras
  const salePrice = (o) => o.win.sell || o.win.show || (o.win.sting ? 'p' : '');
  const asks = (o) => !!((o.lose && o.lose.stay) || o.test);
  const TEST = { good: (ev) => qualityOf(ev.d.q).tier >= 2 };

  function chanceOf(state, o) {
    const lvl = IC.State.getEffectiveStats(state)[o.stat];
    return clamp(o.base + (lvl - 3) * 0.07, 0.08, 0.95);
  }

  function whyNot(state, ev, o) {
    const d = ev.d;
    const cost = num(ev, o.cost);
    if (cost > state.cash) return `Te faltan ${IC.State.dots(cost - Math.floor(state.cash))} €`;
    if (o.energy && state.energy < o.energy) return `Necesitas ${o.energy} de energía`;
    if (o.give && IC.Police.carriedGrams(state) < o.give) return 'No llevas nada encima';
    if (o.giveAll && IC.Police.carriedGrams(state) < d.g) return `No llevas ${d.g} g encima`;
    if (o.change && d.change > state.cash) return `No llevas ${IC.State.dots(d.change)} € para el cambio`;
    if ((salePrice(o) || o.win.swap || o.win.lend) && !IC.Stash.canHand(state, d.strain, d.q, d.g)) return 'Ya no la llevas';
    if (o.win.swap && !IC.State.canFitInventoryLot(state, d.strain2, d.q2, d.g, 'bags')) return `No te cabe ${IC.State.inStore(state)}`;
    if (o.win.get && !IC.State.canFitInventoryLot(state, d.strain, d.q, d.g, 'bags')) return `No te cabe ${IC.State.inStore(state)}`;
    return '';
  }

  // Lo que se pinta: null si no hay nadie delante
  function view(state) {
    const ev = ensure(state).ev;
    if (!ev || state.street.location !== ev.zone || state.street.travelingTo) return null;
    const v = vNow(state);
    const wait = ev.knock ? KNOCK[state.era > 0 ? 1 : 0] : PATIENCE;
    if (ev.knock) return { id: ev.id, knock: true, door: true, face: '', name: nameOf(state, ev), text: '', tell: true, hint: '', got: [], opts: [], end: null, left: clamp((ev.untilV - v) / wait, 0, 1) };
    return {
      door: isDoor(ev),
      id: ev.id, face: ev.who, name: ev.id === 'numero' ? ev.d.name : nameOf(state, ev), got: ev.got, hint: ev.end ? '' : ev.hint,
      text: ev.end ? ev.end.text : ev.text, tell: ev.end ? ev.end.tell : ev.tell, end: ev.end, left: clamp((ev.untilV - v) / PATIENCE, 0, 1),
      opts: ev.end
        ? []
        : optsOf(ev).map((o) => ({
            id: o.id, label: fill(state, ev, o.label), why: whyNot(state, ev, o), stat: o.stat || '', lvl: o.stat ? IC.State.getEffectiveStats(state)[o.stat] : 0,
            // Preguntar no es vender: si se viera el precio, se sabría quién va de paisano
            chance: o.stat ? chanceOf(state, o) : 0, pays: asks(o) ? 0 : num(ev, salePrice(o)), cost: num(ev, o.cost), energy: o.energy || 0, mins: IC.State.sharedClock() ? 0 : o.mins || 0,
            note: o.note ? fill(state, ev, o.note) : '',
            lot: salePrice(o) && !asks(o) ? `${ev.d.g} g de ${strainName(ev.d.strain)}` : '',
          })),
    };
  }

  // Gasta gramos de lo que llevas encima, empezando por lo peor
  const takeWorst = (state, grams) => IC.Stash.lose(state, grams);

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
    if (r.lend) {
      IC.State.removeInventoryLot(state, d.strain, d.q, d.g);
      got.push({ text: `-${d.g} g de ${strainName(d.strain)}`, good: false });
    }
    if (r.sell) {
      const price = d[r.sell];
      IC.State.removeInventoryLot(state, d.strain, d.q, d.g);
      state.cash += price;
      IC.Quests.on(state, 'sale', { g: d.g });
      IC.Market.sold(state, d.strain, d.g);
      state.heat = clamp(state.heat + (r.heat ? 0 : 1), 0, 100);
      got.push({ text: `+${IC.State.dots(price)} €`, good: true, cash: price });
      got.push({ text: `-${d.g} g de ${strainName(d.strain)}`, good: false });
      IC.Skills.practice(state, 'labia', 0.05);
      IC.State.addLog(state, `Vendes ${d.g} g de ${strainName(d.strain)} en ${placeName(ev.zone)} por ${IC.State.dots(price)} €.`, 'success', now);
      IC.Tell.say(state, 'calle', { strain: d.strain, grams: d.g, place: ev.zone, cash: price });
      if (contact && ev.id !== 'trae') {
        IC.People.onSale(contact, d.g, price, v);
        IC.People.remember(contact, d.strain, d.q, price / d.g);
        contact.deals = (contact.deals || 0) + 1;
      }
    }
    if (r.swap) {
      IC.State.removeInventoryLot(state, d.strain, d.q, d.g);
      IC.State.addInventoryLot(state, d.strain2, d.q2, d.g, 'bags');
      IC.Tell.say(state, 'cambio', { strain: d.strain, other: d.strain2, grams: d.g });
      got.push({ text: `+${d.g} g de ${strainName(d.strain2)}, ${qualityOf(d.q2).name.toLowerCase()}`, good: true });
      got.push({ text: `-${d.g} g de ${strainName(d.strain)}`, good: false });
    }
    if (r.get) {
      IC.State.addInventoryLot(state, d.strain, d.q, d.g, 'bags');
      got.push({ text: `+${d.g} g de ${strainName(d.strain)}`, good: true });
    }
    if (r.cash) {
      state.cash += num(ev, r.cash);
      got.push({ text: `+${IC.State.dots(num(ev, r.cash))} €`, good: true, cash: num(ev, r.cash) });
    }
    if (r.pay) {
      const n = Math.min(Math.floor(state.cash), num(ev, r.pay));
      state.cash -= n;
      if (n > 0) got.push({ text: `-${IC.State.dots(n)} €`, good: false, cash: -n });
    }
    if (r.lost) {
      const n = Math.round(Math.min(state.cash * r.lost, 80 * priceScale(state)));
      state.cash -= n;
      if (n > 0) got.push({ text: `-${IC.State.dots(n)} €`, good: false });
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
    if (r.moral) state.moral = clamp((state.moral || 0) + r.moral, -100, 100);
    if (r.mark) b.marks[r.mark] = v;
    if (r.trustAll) {
      state.phone.contacts.forEach((c) => (c.trust = clamp((c.trust || 0) + r.trustAll, 0, 100)));
      got.push({ text: 'El barrio se fía más de ti', good: true });
    }
    if (r.crew && state.henchmen.length) {
      state.henchmen.forEach((h) => (h.loyalty = clamp((h.loyalty || 0) + r.crew, 0, 100)));
      got.push({ text: r.crew > 0 ? 'Tu gente está más contenta' : 'A tu gente no le ha hecho gracia', good: r.crew > 0 });
    }
    if (r.supply) {
      const [id, n] = r.supply;
      state.grow.supplies[id] = (state.grow.supplies[id] || 0) + n;
      got.push({ text: `+${n} ${n === 1 ? 'abono completo' : 'abonos completos'}`, good: true });
    }
    if (r.seed) {
      const all = Object.keys(IC.Catalog.WEED_STRAINS).filter((id) => !IC.Breed.isMade(id));
      const id = pick(all.sort((x, y) => IC.Catalog.getSeedPrice(y) - IC.Catalog.getSeedPrice(x)).slice(0, 10));
      state.grow.seeds[id] = (state.grow.seeds[id] || 0) + 1;
      got.push({ text: `1 semilla de ${strainName(id)}`, good: true });
    }
    if (r.crowd && ZONES.includes(ev.zone)) {
      b.crowd = { zone: ev.zone, text: D.CROWDS[ev.id] || 'gente alrededor', fromV: v, toV: v + r.crowd };
      got.push({ text: `Hay gente hasta las ${IC.State.formatVirtualHM(b.crowd.toV)}`, good: true });
    }
    if (r.soon) b.nextV = v + between(4, 9);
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
    if (r.later) {
      const l = LATER[r.later] || r.later;
      const id = Math.random() < (l.p === undefined ? 1 : l.p) ? l.id : l.else;
      const more = { revancha: () => ({ p: round5(14 + Math.min(110, state.respect) * 0.4) }), dueno: () => ({ p: Math.max(5, Math.round(d.g * IC.Catalog.getStreetPricePerGram(d.strain, d.q) * 1.2)) }) }[id];
      if (id) b.later = b.later.concat({ id, v: v + between(...l.in), who: id === 'dueno' ? 'ba_bolsa' : ev.who, d: Object.assign({}, d, more ? more() : {}) }).slice(-10);
    }
    ev.got = got;
    return got;
  }

  // A quien acaba de comprarte y no conoces le puede apetecer repetir
  function offersNumber(state, ev, r, v) {
    const b = ensure(state);
    const def = IC.Road.strangers(state).find((c) => c.id === ev.d.pool);
    if (!r.sell || !def || ev.id === 'trae' || v < b.friendV) return false;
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
    if (ev.knock) {
      ev.knock = false;
      ev.fromV = vNow(state);
      ev.untilV = ev.fromV + PATIENCE * 2;
      IC.State.saveState(state);
      return { ok: true, win: true, cash: 0, message: '' };
    }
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
    const win = o.test ? TEST[o.test](ev) : !o.stat || Math.random() < chanceOf(state, o);
    if (o.stat) IC.Skills.practice(state, o.stat, win ? 0.12 : 0.07);
    if (o.mins) IC.State.spend(state, o.mins);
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
    // Lo que se han llevado sin que tú quisieras: se avisa a los demás
    const lost = win || r.sell || r.swap || r.lend ? [] : got.filter((x) => !x.good && /( g|€)$/.test(x.text)).map((x) => x.text.slice(1));
    if (o.giveAll) lost.push(`${ev.d.g} g`);
    if (lost.length) IC.Tell.say(state, 'lio', { place: ev.zone, item: IC.Tell.listing(lost) });
    if (cost > 0) got.unshift({ text: `-${IC.State.dots(cost)} €`, good: false });
    if (r.stay) {
      ev.used.push(o.id);
      ev.untilV = v + PATIENCE;
      ev.hint = '';
      speak(state, ev, r, `${o.id}${win ? '+' : '-'}`);
    } else {
      speak(state, ev, r, `${o.id}${win ? '+' : '-'}`);
      if (offersNumber(state, ev, r, v)) {
        ev.id = 'numero';
        ev.used = [];
        ev.untilV = v + PATIENCE;
        speak(state, ev, D.NUMBER, 'n');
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
    if (state.street.location === 'parque' && IC.Quests.perk(state, 'banco')) return WATCHED; // Desde su banco, siempre
    const w = state.barrio && state.barrio.watch;
    return w && w.zone === state.street.location && vNow(state) < w.untilV ? WATCHED : 1;
  };

  function signature(state) {
    const b = state.barrio;
    if (!b) return '';
    const ev = b.ev;
    return [ev ? `${ev.id}${ev.knock ? 'x' : ''}${ev.fromV}${ev.used.length}${ev.end ? 1 : 0}${ev.text.length}` : '', b.crowd ? b.crowd.toV : 0, JSON.stringify(b.rivals), b.watch ? b.watch.untilV : 0, today(state).filter((o) => o.fromV <= vNow(state)).length].join('|');
  }

  IC.Barrio = { ZONES, ensure, tick, waitLimit, hang, answer, dismiss, face, view, occasion, crowdAt, today, idle, clearFor, watchMult, signature, start, placeName, _test: { MAKE, spawn } };
})(window);
