// Imperio Criminal — core/patio.js
// El Patio, la red social del barrio. Lo que se publica sale de lo que pasa de verdad: quién se ha quedado sin nada, quién
// ha cobrado, a quién has dejado plantado, por dónde pasa la policía, dónde hay ambiente... Por eso sirve para jugar.
// Los textos están en data/patio.js, los días señalados en core/fest.js y lo que se ve, en ui/patio.js.
//
// state.patio = {
//   n: cuántas van · nextV: cuándo sale la siguiente · seen: cuándo salió cada tipo · heard: frases ya usadas · told: lo ya contado
//   posts: [{ id, n, v, k: tipo, who: su cara, name, tag, text, pic, l: a cuántos les va a gustar, by: jugadores que le han dado,
//             com: [{ who, name, text, v }], act: { t, ... } lo que se puede hacer con ella, ask: qué se le puede contestar (ASK),
//             ans: { o, by, name, win, chips } la respuesta, cid / hid / f / zone / o: de quién o de dónde habla, imp: te toca }]
//   mine: { jugador: { day, n, used } } lo que ha subido hoy · fans: { jugador: cuántos le siguen } · jail: quién está en el calabozo
// }
// Los comentarios y los «me gusta» llevan su hora: hasta que llega no se ven. Así no hay que ir apuntando nada.
// phone.patioN y phone.patioV = hasta dónde ha leído cada jugador.
//
// Es de todos los jugadores: el reloj solo lo mueve el anfitrión. A cada publicación se le contesta una vez, la que sea.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.PatioData;

  const DAY = 1440;
  const LONG_AGO = -99999;
  const KEEP = 26;
  const OLD = 3.5 * DAY;
  const GAP = [80, 165]; // Minutos entre una y otra, de día
  const HEARD = 330; // Frases que se recuerdan para no repetirlas: caben todas las de relleno
  const MOST = 3; // Lo que puede subir cada jugador en un día
  const FAN_EVERY = 3 * DAY; // Cada cuánto pregunta alguien nuevo por tu número
  const ZONES = ['esquina', 'callejon', 'parque'];

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const chance = (p) => Math.random() < p;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const mix = (arr) => arr.map((x) => ({ x, r: Math.random() })).sort((a, b) => a.r - b.r).map((o) => o.x);
  const hash01 = (str) => (IC.State.hashString(str) % 10007) / 10007;
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - 240) / DAY);
  const hourOf = (v) => (((v % DAY) + DAY) % DAY) / 60;
  const hm = (v) => IC.State.formatVirtualHM(v);
  const first = (name) => IC.State.firstName(name);
  const up = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const ready = (state) => (state.tutorialStep || 0) >= 3;
  const placeName = (id) => IC.Barrio.placeName(id);
  // El jugador que está haciendo algo: su seña y su nombre ('' si nunca ha jugado con nadie)
  const meOf = () => IC.Talk.idOf(IC.Coop.getActorId());
  const myName = (state) => IC.Coop.getActorName(state) || (state.coop && state.coop.hostName) || '';

  function ensure(state) {
    if (!state.patio || typeof state.patio !== 'object' || !Array.isArray(state.patio.posts)) {
      state.patio = { n: 0, nextV: 0, seen: {}, heard: [], told: {}, posts: [], mine: {}, fans: {}, jail: {} };
    }
    return state.patio;
  }

  // =========================================================================
  // QUIÉN HABLA
  // =========================================================================
  const clientOf = (id) => IC.Catalog.getClientDef(id);
  const isNeighbor = (id) => !!IC.BarrioData.PEOPLE[id];
  // Cómo se presenta cada uno: { who, name, tag }
  function person(state, id) {
    if (isNeighbor(id)) return { who: id, name: IC.BarrioData.PEOPLE[id], tag: 'Del barrio' };
    if (id === 'nico_growshop') return { who: id, name: 'Nico', tag: 'Grow Shop' };
    if (id === 'el_pirri') return { who: id, name: 'El Pirri', tag: 'Tu mano derecha' };
    if (id === 'policia') return { who: D.POLICE.who, name: D.POLICE.name, tag: 'Cuenta oficial' };
    const dealer = IC.Catalog.STREET_EMPLOYERS[id];
    if (dealer) return { who: id, name: dealer.dealerName, tag: 'Tu proveedor' };
    const c = (state.phone.contacts || []).find((x) => x.id === id);
    const def = clientOf(id);
    return { who: id, name: (c || def || { name: 'Alguien' }).name, tag: ((c && c.relation) || (def && def.relation) || 'Del barrio').split(' (')[0] };
  }
  const crewPerson = (h) => ({ who: h.face || h.id, name: h.name, tag: IC.Crew.roleName(h), hid: h.id });

  const femaleOf = (id, name) => (isNeighbor(id) ? /^(La|Una|Doña) /.test(name) : clientOf(id) ? IC.Voice.isFemale({ id }) : IC.Crew.isFemale(name || ''));
  function fill(text, w, female) {
    const words = Object.assign({ o: female ? 'a' : 'o' }, w);
    return text.replace(/\{(\w+)\}/g, (all, k) => {
      if (words[k] !== undefined) return words[k];
      const low = k.charAt(0).toLowerCase() + k.slice(1);
      return words[low] !== undefined ? up(String(words[low])) : all;
    });
  }

  // Una frase que no haya salido hace poco. Si ya han salido todas, la más antigua
  const mark = (text) => (IC.State.hashString(text) >>> 0).toString(36);
  function one(P, list) {
    const age = (t) => P.heard.indexOf(mark(t));
    const fresh = list.filter((t) => age(t) < 0);
    const text = fresh.length ? pick(fresh) : list.reduce((a, b) => (age(b) < age(a) ? b : a));
    const m = mark(text);
    P.heard = P.heard.filter((x) => x !== m).concat(m).slice(-HEARD);
    return text;
  }
  const unsaid = (P, list) => list.some((t) => !P.heard.includes(mark(t)));
  // Con su voz si tiene frases propias; si no, las de todos
  function voiced(P, id, set) {
    const mine = set[IC.Voice.voiceOf({ id })] || [];
    return one(P, mine.length && (!set.all || chance(0.6)) ? mine : (set.all || []).concat(mine));
  }

  // =========================================================================
  // LOS COMENTARIOS
  // =========================================================================
  // Quien puede comentar: gente de tu agenda, del barrio y, en lo de tu gente, sus compañeros
  function crowdFor(state, spec) {
    const out = [];
    if (spec.hid) state.henchmen.filter((h) => h.id !== spec.hid && IC.Crew.isFree(h)).forEach((h) => out.push(crewPerson(h), crewPerson(h)));
    mix(state.phone.contacts.filter((c) => !c.ghosted && !c.blockedByPlayer)).slice(0, 8).forEach((c) => out.push(person(state, c.id)));
    mix(Object.keys(D.NEIGHBORS)).slice(0, 5).forEach((id) => out.push(person(state, id)));
    mix(Object.keys(D.LIFE)).slice(0, 3).forEach((id) => out.push(person(state, id)));
    if (state.era === 1 && state.pirri && state.pirri.metV) out.push(person(state, 'el_pirri'));
    const used = new Set([spec.who]);
    return mix(out).filter((p) => !used.has(p.who) && used.add(p.who));
  }

  function lineFor(P, p, pool) {
    if (p.who === 'ba_paquita' && chance(0.75)) return one(P, D.COMMENTS.paquita);
    if (p.who === 'el_pirri' && chance(0.75)) return one(P, D.COMMENTS.pirri);
    const any = D.COMMENTS.any[IC.Voice.voiceOf({ id: p.who })] || D.COMMENTS.any.barrio;
    return one(P, pool && chance(0.75) ? pool : any);
  }

  function chatter(state, P, spec, pool, n, words) {
    const people = crowdFor(state, spec);
    let at = spec.v;
    return people.slice(0, n).map((p) => {
      at += rnd(4, 50);
      return { who: p.who, name: p.name, text: fill(lineFor(P, p, pool), words || {}, femaleOf(p.who, p.name)), v: at };
    });
  }

  // =========================================================================
  // QUÉ SE PUBLICA
  // =========================================================================
  const free = (state) => (state.phone.contacts || []).filter((c) => !c.ghosted && !c.blockedByPlayer);
  const busy = (state, c) => state.phone.messages.some((m) => m.contactId === c.id && ['client_order', 'client_dispute'].includes(m.kind) && ['unread', 'accepted'].includes(m.status));
  const awake = (c, v) => IC.People.peek(c, v).p.phases.includes(IC.State.getDayPhase(v).id);
  const isLow = (c, v) => {
    const n = IC.People.peek(c, v);
    return n.daysLeft < 0.3 && n.wallet >= Math.max(4, n.p.minG * 3);
  };
  const by = (state, c, set, P) => Object.assign(person(state, c.id), { cid: c.id, text: fill(voiced(P, c.id, set), {}, femaleOf(c.id)) });
  const plants = (state) => Object.values(IC.Catalog.GROW_PLOTS).flat().map((id) => ({ id, b: (state.grow || {})[id] })).filter((x) => x.b && x.b.strainId && (x.b.status === 'growing' || x.b.status === 'ready_harvest'));
  const grown = (b) => (b.status === 'ready_harvest' ? 1 : IC.Actions.getGrowPct(b) / 100);
  const birthday = (state, c) => 4 + Math.floor(hash01(`${(state.world && state.world.seed) || ''}:cumple:${c.id}`) * 70);
  const talks = (state, c) => IC.Petty.isOwn(state, c); // Desde la Era II, a los que no llevas tú les escribe tu gente
  const team = (state) => (state.era > 0 ? state.henchmen.filter((h) => h.life && IC.Crew.isFree(h)) : []);
  const strangers = (state) => {
    const known = new Set((state.phone.contacts || []).map((c) => c.id).concat(IC.Coop.getTakenContactIds(state)));
    return IC.Catalog.REFERRAL_POOL.filter((c) => !known.has(c.id) && (c.minRespect || 0) <= state.respect + 4 && !state.phone.messages.some((m) => m.contactId === c.id));
  };

  // w = cuánto sale    every = minutos que tarda en repetirse    imp = te toca: sale antes que lo demás y se avisa
  const KINDS = {
    // --- LO QUE NO PUEDE ESPERAR ---
    planton: {
      imp: true,
      make(state, P, v) {
        const c = free(state).find((x) => x.stood && x.stood.open && v - x.stood.v >= 15 && v - x.stood.v < 700 && !P.told[`pl:${x.id}:${x.stood.v}`]);
        if (!c) return null;
        P.told[`pl:${c.id}:${c.stood.v}`] = v;
        const w = { sitio: placeName(c.stood.loc) || 'la calle', hora: hm(c.stood.at) };
        return Object.assign(person(state, c.id), { cid: c.id, text: fill(voiced(P, c.id, D.CLIENTS.planton), w, femaleOf(c.id)), ask: 'planton', com: 2, l: rnd(12, 30) });
      },
    },
    queja: {
      imp: true,
      make(state, P, v) {
        const m = state.phone.messages.find((x) => x.kind === 'client_dispute' && x.status === 'unread' && v - (x.vMin || v) >= 60 && !P.told[`qu:${x.id}`]);
        const c = m && free(state).find((x) => x.id === m.contactId);
        if (!c) return null;
        P.told[`qu:${m.id}`] = v;
        return Object.assign(by(state, c, D.CLIENTS.queja, P), { act: { t: 'chat', id: c.id }, com: 2, l: rnd(12, 30) });
      },
    },
    festAntes: {
      imp: true,
      make(state, P, v) {
        const f = IC.Fest.next(state);
        // La tarde de antes, o por la mañana si te has pasado la tarde durmiendo. Nunca con fecha de hace rato: dice «mañana»
        if (!f || f.on || P.told[`f:${f.day}`] || vNow(state) - v > 20 || (!f.today && hourOf(v) < 13)) return null;
        P.told[`f:${f.day}`] = v;
        return fromFest(state, P, f, 'antes');
      },
    },
    harto: {
      imp: true,
      make(state, P, v) {
        const h = team(state).find((x) => x.loyalty < 38 && v - (P.told[`ha:${x.id}`] || LONG_AGO) > 2.5 * DAY);
        if (!h || v - (P.seen.harto || LONG_AGO) < DAY) return null;
        P.told[`ha:${h.id}`] = v;
        return Object.assign(crewPerson(h), { text: fill(one(P, D.CREW.harto), {}, IC.Crew.isFemale(h.name)), ask: 'harto', com: 2 });
      },
    },
    // --- LOS DÍAS SEÑALADOS ---
    festDia: {
      w: 26, every: 70,
      make(state, P, v) {
        const f = IC.Fest.on(state, v);
        const def = f && IC.Fest.def(f.id);
        if (!f || (P.told[`fd:${f.day}`] || 0) >= def.posts.dia.length) return null;
        P.told[`fd:${f.day}`] = (P.told[`fd:${f.day}`] || 0) + 1;
        return fromFest(state, P, f, 'dia');
      },
    },
    festLuego: {
      w: 14, every: 200,
      make(state, P, v) {
        const f = [IC.Fest.of(state, dayOf(v)), IC.Fest.of(state, dayOf(v) - 1)].find((x) => x && v >= x.toV + 30 && v < x.toV + 14 * 60);
        if (!f || (P.told[`fl:${f.day}`] || 0) >= 2) return null;
        P.told[`fl:${f.day}`] = (P.told[`fl:${f.day}`] || 0) + 1;
        return fromFest(state, P, f, 'luego');
      },
    },
    // --- LOS PRECIOS (core/market.js) ---
    precio: {
      imp: true,
      make(state, P, v) {
        const e = IC.Market.fresh(state, v);
        if (!e) return null;
        e.told = 1;
        return Object.assign(person(state, e.who), { text: IC.Market.sayOf(e), pool: IC.MarketData.KINDS[e.k].size > 0 ? 'precioSube' : 'precioBaja', act: { t: 'precios' }, com: 2, l: rnd(10, 40) });
      },
    },
    precioLuego: {
      w: 24, every: 60,
      make(state, P, v) {
        const e = IC.Market.settled(state, v);
        if (!e) return null;
        e.told = 2;
        return Object.assign(person(state, e.who), { text: IC.Market.sayOf(e, e.ok ? 1 : 2), pool: e.ok ? 'precioCierto' : 'precioFalso', act: { t: 'precios' }, com: 2, l: rnd(8, 45) });
      },
    },
    // --- LOS CLIENTES ---
    acaba: {
      w: 9, every: 190,
      make(state, P, v) {
        const list = free(state).filter((c) => talks(state, c) && (c.deals || 0) >= 1 && isLow(c, v) && awake(c, v) && !busy(state, c) && !IC.People.isAway(state, c, v) && (c.cooldownUntilV || 0) <= v && !((IC.People.grudge(c, v) || {}).open) && v - (P.told[`ac:${c.id}`] || LONG_AGO) > 0.8 * DAY);
        if (!list.length) return null;
        const c = pick(list);
        P.told[`ac:${c.id}`] = v;
        return Object.assign(by(state, c, D.CLIENTS.acaba, P), { act: { t: 'chat', id: c.id }, com: 1 });
      },
    },
    cobro: {
      w: 4, every: 700,
      make(state, P, v) {
        const at = Math.floor((v - 480) / DAY) * DAY + 480; // Se cobra a las 8:00
        const c = pick(free(state).filter((x) => (x.deals || 0) >= 1 && IC.People.peek(x, v).p.payEvery > 1 && IC.People.peek(x, at - 1).next.atV === at && !busy(state, x)));
        return c ? Object.assign(by(state, c, D.CLIENTS.cobro, P), { act: talks(state, c) ? { t: 'chat', id: c.id } : null, com: 2 }) : null;
      },
    },
    contento: {
      w: 9, every: 0.9 * DAY,
      make(state, P, v) {
        const c = pick(free(state).filter((x) => talks(state, x) && x.lastBuy && v - x.lastBuy.v > 45 && v - x.lastBuy.v < 900 && x.liked && (x.trust || 0) >= 45 && !(x.stood && x.stood.open)));
        if (!c) return null;
        const fan = state.era === 0 && v - (P.seen.fan || LONG_AGO) > FAN_EVERY ? pick(strangers(state)) : null;
        if (fan) P.seen.fan = v;
        return Object.assign(by(state, c, D.CLIENTS.contento, P), { ask: fan ? 'contento' : '', fan: fan ? fan.id : '', com: 1, l: rnd(14, 40) });
      },
    },
    fueraDeJuego: {
      w: 6, every: 240,
      make(state, P, v) {
        const list = free(state).map((c) => ({ c, a: IC.People.awayId(state, c, v) })).filter((x) => D.CLIENTS[x.a] && !P.told[`aw:${x.c.id}:${dayOf(v)}`]);
        const x = pick(list);
        if (!x) return null;
        P.told[`aw:${x.c.id}:${dayOf(v)}`] = v;
        return Object.assign(by(state, x.c, D.CLIENTS[x.a], P), { pool: x.a, ask: D.ASK[x.a] ? x.a : '', com: 2 });
      },
    },
    cumple: {
      w: 22,
      make(state, P, v) {
        const c = free(state).find((x) => birthday(state, x) === dayOf(v) && !P.told[`cu:${x.id}`]);
        if (!c || hourOf(v) < 8) return null;
        P.told[`cu:${c.id}`] = v;
        return Object.assign(by(state, c, D.CLIENTS.cumple, P), { ask: 'cumple', com: 3, l: rnd(20, 55), pic: { k: 'tarta' } });
      },
    },
    vida: {
      w: 9,
      make(state, P) {
        // Quien aún tenga algo nuevo que contar. Casi siempre, alguien de tu agenda
        const all = Object.keys(D.LIFE).filter((x) => unsaid(P, D.LIFE[x]));
        const known = free(state).map((c) => c.id).filter((x) => all.includes(x));
        const id = known.length && chance(0.7) ? pick(known) : pick(all.length ? all : Object.keys(D.LIFE));
        return Object.assign(person(state, id), { text: one(P, D.LIFE[id]), com: rnd(1, 3), l: rnd(5, 45) });
      },
    },
    // --- EL BARRIO ---
    vecino: {
      w: 10,
      make(state, P) {
        const all = Object.keys(D.NEIGHBORS).filter((x) => unsaid(P, D.NEIGHBORS[x]));
        const id = all.includes('ba_paquita') && chance(0.15) ? 'ba_paquita' : pick(all.length ? all : Object.keys(D.NEIGHBORS));
        return Object.assign(person(state, id), { text: one(P, D.NEIGHBORS[id]), com: rnd(1, 3), l: rnd(3, 50) });
      },
    },
    policia: {
      w: 2, every: 1.2 * DAY,
      make: (state, P, v) => Object.assign(person(state, 'policia'), { text: fill(one(P, D.POLICE.vida), { hora: hm(v) }), com: 2, l: rnd(2, 12) }),
    },
    busca: {
      w: 5, every: 1.6 * DAY,
      make(state, P) {
        if (state.heat < 35) return null;
        return Object.assign(person(state, 'policia'), { text: fill(one(P, D.POLICE.busca), { sitio: placeName(pick(ZONES)) }), ask: 'busca', com: 2, l: rnd(2, 15) });
      },
    },
    ronda: {
      w: 8, every: 0.9 * DAY,
      make(state, P) {
        const r = unknownRound(state);
        if (!r) return null;
        const S = D.NEWS.ronda;
        return Object.assign(person(state, pick(S.who)), { text: fill(one(P, S.all), { sitio: placeName(r.zone), hora: hm(r.start) }), act: { t: 'ronda', zone: r.zone, idx: r.idx }, com: 1, l: rnd(8, 35) });
      },
    },
    ambiente: {
      w: 9, every: 150,
      make(state, P, v) {
        const o = IC.Barrio.today(state).find((x) => !x.fest && x.toV - v >= 60 && x.fromV - v < 300 && !P.told[`am:${x.fromV}`]);
        if (!o) return null;
        P.told[`am:${o.fromV}`] = v;
        const S = D.NEWS.ambiente;
        return Object.assign(person(state, pick(S.who)), { text: fill(one(P, S.all), { sitio: placeName(o.zone), que: o.text, desde: hm(o.fromV), hasta: hm(o.toV) }), pic: { k: 'sitio', at: o.zone }, act: { t: 'mapa' }, com: 2, l: rnd(20, 60) });
      },
    },
    olor: {
      w: 6, every: 1.7 * DAY,
      make(state, P) {
        if (state.era !== 0) return null;
        const flower = plants(state).some((x) => IC.Actions.getPlotEnv(x.id) !== 'outdoor' && grown(x.b) >= 0.6);
        if (!flower && state.heat < 45) return null;
        return Object.assign(person(state, 'ba_paquita'), { text: one(P, D.NEWS.olor.all), ask: 'olor', com: 2, l: rnd(4, 18) });
      },
    },
    local: {
      w: 4, every: 2.2 * DAY,
      make(state, P) {
        if (!(state.era > 0) || state.heat < 20) return null;
        return Object.assign(person(state, pick(D.NEWS.local.who)), { text: one(P, D.NEWS.local.all), ask: 'local', com: 2, l: rnd(4, 18) });
      },
    },
    tienda: {
      w: 9,
      make(state, P, v) {
        const s = state.grow && state.grow.shop;
        if (!s || !IC.Shop.cameToday(state) || !(s.fresh || []).length || P.told.shop === s.cameV || state.era > 1) return null;
        P.told.shop = s.cameV;
        return Object.assign(person(state, 'nico_growshop'), { text: fill(one(P, D.NEWS.tienda.all), { vars: IC.Shop.namesOf(s.fresh) }), pic: { k: 'bud', s: s.fresh[0], q: 'buena' }, act: { t: 'sitio', id: 'growshop' }, com: 2, l: rnd(10, 40) });
      },
    },
    genero: {
      w: 6, every: 500,
      make(state, P, v) {
        if (state.era > 2) return null;
        const list = IC.Supplier.list(state).filter((d) => D.NEWS.genero[d.id] && (state.street.employers[d.id].stock || []).some((s) => s.stockGrams > 0 && v - (s.inV || 0) < 300 && v >= (s.inV || 0)) && (state.street.employers[d.id].trust || 0) > 0);
        const d = pick(list);
        return d ? Object.assign(person(state, d.id), { text: one(P, D.NEWS.genero[d.id]), act: { t: 'prov', id: d.id }, com: 1, l: rnd(5, 25) }) : null;
      },
    },
    rival: {
      w: 9, every: 600,
      make(state, P, v) {
        const b = state.barrio && state.barrio.rivals;
        const zone = b && pick(Object.keys(b).filter((z) => b[z].untilV - v > 90 && D.NEWS.rival[b[z].who]));
        if (!zone) return null;
        const who = b[zone].who;
        return Object.assign(person(state, who), { text: fill(one(P, D.NEWS.rival[who]), { sitio: placeName(zone) }), zone, ask: 'rival', com: 2, tag: 'Quiere tu sitio', pic: { k: 'sitio', at: zone, who: [who] } });
      },
    },
    jefe: {
      w: 7, every: 1.3 * DAY,
      make(state, P) {
        if (!(state.era >= 2) || !state.war) return null;
        const f = pick(Object.keys(D.NEWS.jefe).filter((x) => IC.War.bossOf(x)));
        const b = f && IC.War.bossOf(f);
        return b ? { who: b.id, name: b.short, tag: 'La competencia', f, text: one(P, D.NEWS.jefe[f]), ask: 'jefe', com: 2, l: rnd(40, 160) } : null;
      },
    },
    // --- TU GENTE ---
    libre: {
      w: 20,
      make(state, P) {
        const h = team(state).find((x) => P.jail[x.id]);
        if (!h) return null;
        delete P.jail[h.id];
        return Object.assign(crewPerson(h), { text: one(P, D.CREW.libre), ask: 'crew', com: 2 });
      },
    },
    pique: {
      w: 8, every: 1.1 * DAY,
      make(state, P) {
        const x = pick(pairsOf(state, ['mal', 'guerra']));
        if (!x) return null;
        const [a, b] = chance(0.5) ? [x.a, x.b] : [x.b, x.a];
        const spec = Object.assign(crewPerson(a), { o: b.id, text: fill(one(P, D.CREW.pique), { otro: first(b.name), L: first(b.name).charAt(0) }, IC.Crew.isFemale(a.name)), ask: 'pique', com: 1 });
        return spec;
      },
    },
    pareja: {
      w: 6, every: 1.4 * DAY,
      make(state, P) {
        const x = pick(pairsOf(state, ['pareja']));
        if (!x) return null;
        const [a, b] = chance(0.5) ? [x.a, x.b] : [x.b, x.a];
        return Object.assign(crewPerson(a), { o: b.id, text: one(P, D.CREW.pareja), ask: 'pareja', com: 3, l: rnd(15, 50), pic: { k: 'sitio', at: pick(ZONES), who: [crewPerson(a).who, crewPerson(b).who] }, os: IC.Crew.isFemale(a.name) && IC.Crew.isFemale(b.name) ? 'a' : 'o' });
      },
    },
    amigos: {
      w: 4, every: 1.2 * DAY,
      make(state, P) {
        const x = pick(pairsOf(state, ['una', 'bien']));
        if (!x) return null;
        const [a, b] = chance(0.5) ? [x.a, x.b] : [x.b, x.a];
        return Object.assign(crewPerson(a), { o: b.id, text: fill(one(P, D.CREW.amigos), { otro: first(b.name) }), ask: 'crew', com: 2, pic: { k: 'sitio', at: pick(ZONES), who: [crewPerson(a).who, crewPerson(b).who] } });
      },
    },
    equipo: {
      w: 11, every: 180,
      make(state, P) {
        const h = pick(team(state));
        if (!h) return null;
        const set = h.loyalty >= 85 && chance(0.4) ? D.CREW.orgullo : chance(0.55) && D.CREW.vida[h.life.story] ? D.CREW.vida[h.life.story] : D.CREW.oficio[h.role] || D.CREW.vida[h.life.story];
        if (!set) return null;
        return Object.assign(crewPerson(h), { text: fill(one(P, set), {}, IC.Crew.isFemale(h.name)), ask: 'crew', com: 2 });
      },
    },
    pirri: {
      w: 5, every: 500,
      make(state, P) {
        if (state.era !== 1 || !state.pirri || !state.pirri.metV || state.pirri.byeV) return null;
        return Object.assign(person(state, 'el_pirri'), { text: one(P, D.PIRRI), ask: 'pirri', com: 2, l: rnd(4, 20) });
      },
    },
  };

  const pairsOf = (state, levels) => (state.era > 0 && state.henchmen.length > 1 ? IC.Ties.pairs(state).filter((x) => levels.includes(x.level) && IC.Crew.isFree(x.a) && IC.Crew.isFree(x.b)) : []);

  function fromFest(state, P, f, when) {
    const def = IC.Fest.def(f.id);
    const left = def.posts[when].filter(([, t]) => !P.heard.includes(mark(t)));
    const [id, said] = pick(left.length ? left : def.posts[when]);
    one(P, [said]);
    const text = when === 'antes' && f.today ? said.replace(/Mañana/g, 'Hoy').replace(/mañana/g, 'hoy') : said;
    return Object.assign(person(state, id), {
      text, pool: when === 'luego' ? 'festLuego' : def.crowd ? 'fest' : 'festMal', com: when === 'luego' ? 2 : 3, l: rnd(35, 140), fest: f.id,
      pic: when === 'antes' ? { k: 'fest', id: f.id } : null,
      act: when === 'antes' ? { t: 'fest', id: f.id } : def.ronda && when === 'dia' && id === 'ba_tecnica' ? { t: 'rondas' } : null,
    });
  }

  // Una patrulla activa que nadie ha apuntado todavía
  function unknownRound(state) {
    const list = [];
    ZONES.concat('trastero').forEach((zone) => {
      const known = (state.patrol && state.patrol.known && state.patrol.known[zone]) || [];
      IC.Police.rounds(state, zone).forEach((r) => state.heat >= r.heat && !known.includes(r.idx) && list.push({ zone, idx: r.idx, start: r.start }));
    });
    return pick(list);
  }

  // =========================================================================
  // EL RELOJ
  // =========================================================================
  function put(state, k, spec, v) {
    const P = ensure(state);
    P.n += 1;
    const post = Object.assign({ id: `p${P.n}`, n: P.n, v, k, l: rnd(4, 24), by: {} }, spec);
    post.com = typeof spec.com === 'number' ? chatter(state, P, post, D.COMMENTS[spec.pool || COMMENT_OF[k] || k], spec.com, spec.os ? { o: spec.os } : {}) : spec.com || [];
    if (spec.fan) {
      const f = person(state, spec.fan);
      post.com.unshift({ who: f.who, name: f.name, text: one(P, D.COMMENTS.donde), v: v + rnd(2, 5) });
    }
    if (spec.o && k === 'pique') {
      const o = state.henchmen.find((h) => h.id === spec.o);
      if (o) post.com.unshift(Object.assign(crewPerson(o), { text: one(P, D.COMMENTS.pique), v: v + rnd(3, 9) }));
    }
    post.com.sort((a, b) => a.v - b.v);
    ['pool', 'os'].forEach((x) => delete post[x]);
    ['pic', 'act', 'ask', 'fan', 'tag'].forEach((x) => !post[x] && delete post[x]);
    if ((KINDS[k] || {}).imp) post.imp = 1;
    P.seen[k] = v;
    P.posts.push(post);
    return post;
  }
  // Los comentarios que van con cada tipo, si no se llaman igual
  const COMMENT_OF = { equipo: 'crew', libre: 'crew', amigos: 'crew', harto: 'crew', pirri: 'any0', policia: 'any0', vida: 'any0', vecino: 'any0' };

  function write(state, v) {
    const P = ensure(state);
    const imp = Object.keys(KINDS).filter((k) => KINDS[k].imp);
    for (const k of imp) {
      const spec = KINDS[k].make(state, P, v);
      if (spec) return put(state, k, spec, v);
    }
    const last = P.posts.length ? P.posts[P.posts.length - 1].k : '';
    let pool = Object.keys(KINDS).filter((k) => !KINDS[k].imp && v - (P.seen[k] === undefined ? LONG_AGO : P.seen[k]) >= (KINDS[k].every || 0) && k !== last);
    while (pool.length) {
      let r = Math.random() * pool.reduce((s, k) => s + KINDS[k].w, 0);
      const k = pool.find((x) => (r -= KINDS[x].w) <= 0) || pool[0];
      const spec = KINDS[k].make(state, P, v);
      if (spec) return put(state, k, spec, v);
      pool = pool.filter((x) => x !== k);
    }
    return null;
  }

  function trim(P, v) {
    // Una tuya se queda un poco más, para ver qué te han dicho
    P.posts = P.posts.filter((p) => v - p.v < OLD).slice(-KEEP);
    Object.keys(P.told).forEach((k) => {
      if (k === 'shop' || k.startsWith('cu:')) return;
      const old = /^f[dl]:/.test(k) ? dayOf(v) - Number(k.slice(3)) > 6 : v - P.told[k] > 6 * DAY;
      if (old) delete P.told[k];
    });
  }

  const gapAt = (state, v) => Math.round(rnd(GAP[0], GAP[1]) * (hourOf(v) >= 2 && hourOf(v) < 7.5 ? 2.4 : 1) * (state.era > 0 ? 0.85 : 1));

  function tick(state) {
    if (!ready(state)) return;
    const P = ensure(state);
    const v = vNow(state);
    if (state.era > 0) state.henchmen.forEach((h) => h.life && h.life.off && h.life.off.why === 'jail' && !h.life.off.open && (P.jail[h.id] = 1));
    // La primera vez ya hay cosas: el barrio llevaba tiempo hablando
    if (!P.nextV) {
      for (let i = 6; i > 0; i--) {
        const spec = KINDS[i % 2 ? 'vecino' : 'vida'].make(state, P, v);
        put(state, i % 2 ? 'vecino' : 'vida', spec, Math.max(1, v - i * rnd(40, 75)));
      }
      P.nextV = v + 6;
    }
    // Lo que no puede esperar no espera su turno
    if (v < P.nextV) {
      if (v % 7 === 0 && v >= (P.impV || 0)) {
        for (const k of Object.keys(KINDS).filter((x) => KINDS[x].imp)) {
          const spec = KINDS[k].make(state, P, v);
          if (!spec) continue;
          put(state, k, spec, v);
          P.impV = v + 45;
          trim(P, v);
          break;
        }
      }
      return;
    }
    // Si has dormido, lo que se ha dicho mientras tanto
    for (let i = 0; i < 4 && P.nextV <= v; i++) {
      write(state, P.nextV);
      P.nextV += gapAt(state, P.nextV);
    }
    if (P.nextV <= v) P.nextV = v + rnd(15, 60);
    P.posts.sort((a, b) => a.v - b.v);
    trim(P, v);
  }

  // =========================================================================
  // CONTESTAR
  // =========================================================================
  const find = (state, id) => (state.patio ? state.patio.posts.find((p) => p.id === id) : null);
  const crewOf = (state, id) => (state.henchmen || []).find((h) => h.id === id) || null;
  const contactOf = (state, id) => (state.phone.contacts || []).find((c) => c.id === id && !c.ghosted && !c.blockedByPlayer) || null;

  function chanceOf(state, o) {
    const lvl = IC.State.getEffectiveStats(state)[o.stat] || 0;
    return clamp(o.base + (lvl - 3) * 0.07, 0.08, 0.95);
  }

  // Las respuestas que valen ahora. Ninguna si ya le han contestado o si de quien habla ya no está
  function options(state, p) {
    if (!p.ask || p.ans) return [];
    if (p.hid && !crewOf(state, p.hid)) return [];
    if (p.cid && !contactOf(state, p.cid)) return [];
    if (p.k === 'rival') {
      const r = state.barrio && state.barrio.rivals && state.barrio.rivals[p.zone];
      if (!r || r.who !== p.who) return [];
    }
    if (p.k === 'pirri' && state.era !== 1) return [];
    const h = p.hid && crewOf(state, p.hid);
    return (D.ASK[p.ask] || []).filter((o) => (!o.push || p.ask === 'harto' || h.role === 'chaval') && (!o.fan || (p.fan && !contactOf(state, p.fan))) && (!o.fx.tie || crewOf(state, p.o)));
  }

  function apply(state, p, fx, o, chips) {
    const add = (text, good) => chips.push({ text, good });
    const signed = (n) => `${n > 0 ? '+' : '-'}${Math.abs(n)}`;
    if (fx.trust && p.cid) {
      const c = contactOf(state, p.cid);
      if (c) {
        c.trust = clamp((c.trust || 40) + fx.trust, 0, 100);
        add(`${signed(fx.trust)} de confianza`, fx.trust > 0);
      }
    }
    if (fx.respect) {
      state.respect = Math.max(0, state.respect + fx.respect);
      add(`${signed(fx.respect)} de respeto`, fx.respect > 0);
    }
    if (fx.heat) heat(state, fx.heat, chips);
    if (fx.loyal) {
      [p.hid].concat(o.both ? p.o : []).map((id) => crewOf(state, id)).filter(Boolean).forEach((h) => {
        const was = h.loyalty;
        IC.Crew.shift(h, fx.loyal);
        if (h.loyalty !== was) add(`${first(h.name)}: ${signed(h.loyalty - was)} de lealtad`, h.loyalty > was);
      });
    }
    if (fx.tie) {
      const [a, b] = [crewOf(state, p.hid), crewOf(state, p.o)];
      if (a && b) {
        IC.Ties.move(state, a, b, fx.tie);
        add(`${first(a.name)} y ${first(b.name)} se llevan ${fx.tie > 0 ? 'mejor' : 'peor'}`, fx.tie > 0);
      }
    }
    if (fx.bond) {
      IC.Pirri.shift(state, fx.bond, 'Le dijiste algo bonito en El Patio');
      add('A El Pirri le ha gustado', true);
    }
    if (fx.mood && p.f) {
      state.factions[p.f] = clamp((state.factions[p.f] || 0) + fx.mood, -100, 100);
      add(`${signed(fx.mood)} con ${p.name}`, fx.mood > 0);
    }
  }
  function heat(state, n, chips) {
    const was = Math.round(state.heat);
    state.heat = clamp(state.heat + n, 0, 100);
    const d = Math.round(state.heat) - was;
    if (d) chips.push({ text: `${d > 0 ? '+' : '-'}${Math.abs(d)} % de calor`, good: d < 0 });
  }

  function reply(state, id, optId) {
    const p = find(state, id);
    if (!p) return fail('Esa publicación ya no está.');
    if (p.ans) return fail(p.ans.by === meOf() ? 'Ya has contestado.' : `${p.ans.name || 'Alguien'} ya ha contestado.`);
    const o = options(state, p).find((x) => x.id === optId);
    if (!o) return fail('Ahora ya no pega contestar eso.');
    const v = vNow(state);
    const win = o.joke ? !!D.LAUGHS[IC.Voice.voiceOf({ id: p.cid })] : !o.stat || Math.random() < chanceOf(state, o);
    const res = win ? o : o.lose;
    const chips = [];
    apply(state, p, res.fx, o, chips);
    if (win && o.push) {
      const h = crewOf(state, p.hid);
      if (h && h.role === 'chaval' && h.work) {
        h.work.boost = { k: 1.25, untilV: v + 180 };
        chips.push({ text: `${first(h.name)} vende más deprisa tres horas`, good: true });
      }
    }
    if (win && o.gone && state.barrio.rivals[p.zone]) {
      delete state.barrio.rivals[p.zone];
      chips.push({ text: `${p.name} se va de ${placeName(p.zone)}`, good: true });
    }
    if (win && o.fan) {
      const def = strangers(state).find((c) => c.id === p.fan);
      const c = def && IC.Road.addFriend(state, `Por El Patio, de parte de ${first(p.name)}`, def);
      if (c) {
        state.phone.callFirst = { id: c.id, untilV: v + 600 };
        chips.push({ text: `Contacto nuevo: ${c.name}`, good: true });
        IC.State.addLog(state, `${c.name} te ha encontrado por El Patio y ya tiene tu número.`, 'success');
      }
    }
    if (o.stat && win) IC.Skills.practice(state, o.stat, 0.12);
    if (p.ask === 'planton') {
      const c = contactOf(state, p.cid);
      if (c && c.stood && o.id !== 'libro' && win) c.stood.open = false; // Ya le has dicho algo
    }
    const who = myName(state);
    p.ans = { o: o.id, by: meOf(), name: who, win, chips };
    p.com = p.com.filter((c) => c.v <= v);
    p.com.push({ me: meOf(), name: who, face: state.face || '', text: o.say, v }, { who: p.who, name: p.name, text: fill(pick(res.back), { otro: first((crewOf(state, p.o) || { name: '' }).name) }, femaleOf(p.who, p.name)), v });
    fans(state, win ? rnd(2, 6) : rnd(0, 2));
    return ok(chips.map((c) => c.text).join(' · '), { win, chips });
  }

  function like(state, id) {
    const p = find(state, id);
    if (!p) return fail('Esa publicación ya no está.');
    const me = meOf();
    if (p.by[me]) delete p.by[me];
    else p.by[me] = 1;
    return ok('');
  }

  // Lo que se puede hacer con una publicación sin escribir nada: de momento, apuntarse las patrullas
  function note(state, id) {
    const p = find(state, id);
    if (!p || !p.act || p.act.done) return fail('Eso ya está apuntado.');
    let n = 0;
    if (p.act.t === 'ronda') n += IC.Police.learn(state, p.act.zone, p.act.idx) ? 1 : 0;
    else if (p.act.t === 'rondas') {
      ZONES.concat('trastero').forEach((zone) => IC.Police.rounds(state, zone).forEach((r) => state.heat >= r.heat && IC.Police.learn(state, zone, r.idx) && (n += 1)));
    } else return fail('Eso no se puede apuntar.');
    p.act.done = 1;
    if (n) IC.State.addLog(state, n > 1 ? `Apuntas ${n} patrullas que venían en El Patio.` : `Apuntas la patrulla de ${placeName(p.act.zone)} que han contado en El Patio.`, 'info');
    return ok(n > 1 ? `${n} patrullas apuntadas en el mapa` : n ? 'Patrulla apuntada en el mapa' : 'Ya las tenías todas apuntadas');
  }

  // =========================================================================
  // LO QUE SUBES TÚ
  // =========================================================================
  const fameOf = (state, id) => D.FAME.filter((f) => ((state.patio && state.patio.fans[id]) || 0) >= f.min).pop();
  function fans(state, n) {
    const P = ensure(state);
    P.fans[meOf()] = Math.max(0, (P.fans[meOf()] || rnd(6, 14)) + n);
  }
  const bestPlant = (state) => plants(state).filter((x) => grown(x.b) >= 0.3).sort((a, b) => (b.b.careScore || 0) + grown(b.b) * 30 - (a.b.careScore || 0) - grown(a.b) * 30)[0] || null;
  const needy = (state, v) => free(state).filter((c) => IC.People.peek(c, v).daysLeft < 0.6 && IC.People.peek(c, v).wallet >= 4 && !busy(state, c) && !IC.People.isAway(state, c, v) && (c.cooldownUntilV || 0) <= v && awake(c, v) && !(IC.People.grudge(c, v) || {}).open && IC.Coop.handlesContact(state, c)).sort((a, b) => IC.People.peek(a, v).daysLeft - IC.People.peek(b, v).daysLeft);
  const team3 = (state) => team(state).slice().sort((a, b) => a.loyalty - b.loyalty).slice(0, 3);
  const cars = (state) => (state.deals && state.era === 1 ? state.deals.cars : []) || [];

  // La foto de cada cosa, tal y como está ahora. También para verla antes de subirla
  function picOf(state, kind) {
    const at = state.street.location;
    const out = ZONES.includes(at);
    if (kind === 'sitio') return { k: 'sitio', at, me: 1 };
    if (kind === 'cara') return { k: 'cara', at: out ? at : 'piso', me: 1 };
    if (kind === 'gente') return { k: 'sitio', at: out ? at : 'esquina', me: 1, who: team3(state).map((h) => crewPerson(h).who) };
    if (kind === 'fruta') return { k: 'fruta' };
    if (kind === 'coche') return cars(state).length ? { k: 'coche', c: cars(state).slice(-1)[0].kind } : null;
    if (kind === 'voz') return null;
    const x = kind === 'planta' && bestPlant(state);
    return x ? { k: 'planta', id: x.id, s: x.b.strainId, p: Math.round(grown(x.b) * 100) / 100, v: x.b.startedAtV, t: x.b.training } : null;
  }

  // Por qué ahora no se puede subir algo, o ''
  const CANT = {
    sitio: (state) => (ZONES.includes(state.street.location) && !state.street.travelingTo ? '' : D.SHOTS.sitio.off),
    planta: (state) => (bestPlant(state) ? '' : D.SHOTS.planta.off),
    cara: (state) => (free(state).length ? '' : D.SHOTS.cara.off),
    fruta: (state) => (IC.State.getTotalGrams(state) < 2 ? D.SHOTS.fruta.off : needy(state, vNow(state)).length ? '' : 'Ahora mismo nadie de tu agenda va justo'),
    gente: (state) => (team(state).length ? '' : D.SHOTS.gente.off),
    coche: (state) => (cars(state).length ? '' : D.SHOTS.coche.off),
    voz: (state) => IC.Market.voices(state).why,
    frase: () => '',
  };
  const shotIds = (state) => Object.keys(D.SHOTS).filter((id) => (id === 'fruta' ? state.era === 0 : id === 'gente' ? state.era > 0 : id === 'coche' ? state.era === 1 : true));
  const HOURS = [2, 2.5, 3, 4];
  // Lo que te cree la gente cuando dices que algo va a faltar: tu Astucia y lo conocida que es tu cuenta
  const vozOdds = (state, id) => clamp(chanceOf(state, { stat: 'astucia', base: 0.4 }) + (fameOf(state, id) || D.FAME[0]).k * 0.07, 0.1, 0.9);
  const today = (state, id) => {
    const m = state.patio && state.patio.mine[id];
    return m && m.day === dayOf(vNow(state)) ? m : { day: dayOf(vNow(state)), n: 0, used: false };
  };
  // Para elegir qué subir: { left, used, fans, fame, list: [{ id, name, does, why, heat, say }] }
  function studio(state, id) {
    const mine = today(state, id);
    const f = fameOf(state, id) || D.FAME[0];
    const hours = HOURS[f.k];
    const w = { h: hours === 2.5 ? 'dos horas y media' : ['', '', 'dos horas', 'tres horas', 'cuatro horas'][hours], n: ['', '', 'dos personas', 'tres personas', 'cuatro personas', 'cinco personas'][2 + f.k], sitio: placeName(state.street.location), pc: Math.round(vozOdds(state, id) * 100) };
    return {
      left: Math.max(0, MOST - mine.n), used: mine.used, fans: (state.patio && state.patio.fans[id]) || 0, fame: f,
      list: shotIds(state).map((k) => {
        const S = D.SHOTS[k];
        return { id: k, name: S.name, does: fill(S.does, w), why: CANT[k](state), heat: S.heat ? S.heat + f.k : 0, say: S.say.map((t) => fill(t, w)), strains: k === 'voz' ? IC.Market.voices(state).ids : [] };
      }),
    };
  }

  // Sin nada que pueda colarse en la página. La pantalla lo limpia antes de mandarlo y aquí se vuelve a mirar
  const clean = (raw) => String(raw || '').replace(/<3/g, '♥').replace(/[<>&`\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);

  // strainId: de cuál, si es correr la voz
  function share(state, kind, raw, strainId) {
    if (!ready(state) || !state.patio) return fail('Aún no tienes cuenta en El Patio.');
    const S = Object.prototype.hasOwnProperty.call(D.SHOTS, kind) && D.SHOTS[kind];
    if (!S || !shotIds(state).includes(kind)) return fail('Eso no se puede subir.');
    const why = CANT[kind](state);
    if (why) return fail(`${why}.`);
    const P = ensure(state);
    const me = meOf();
    const v = vNow(state);
    const mine = today(state, me);
    if (mine.n >= MOST) return fail('Por hoy ya has subido bastante. Deja algo para mañana.');
    const place = placeName(state.street.location);
    const about = kind === 'voz' ? IC.Market.voices(state).ids : [];
    const st = about.includes(strainId) ? strainId : about[0];
    const text = clean(raw) || fill(one(P, S.say), { sitio: place, st: st ? IC.Market.nameOf(st) : '' });
    const f = fameOf(state, me) || D.FAME[0];
    const chips = [];
    const guests = []; // Quien comenta seguro
    const fresh = !mine.used && kind !== 'frase';
    const pic = picOf(state, kind);
    let went = !fresh; // Si os creen

    if (kind === 'sitio') {
      if (fresh) {
        const b = IC.Barrio.ensure(state);
        b.crowd = { zone: state.street.location, text: 'gente que te ha visto en El Patio', fromV: v, toV: v + HOURS[f.k] * 60 };
        b.nextV = Math.min(b.nextV || v + 10, v + rnd(5, 12));
        chips.push({ text: `Más gente en ${place} hasta las ${hm(v + HOURS[f.k] * 60)}`, good: true });
      }
    } else if (kind === 'planta') {
      const x = bestPlant(state);
      if (fresh) {
        const n = 1 + Math.round((x.b.careScore || 0) / 40) + (f.k > 1 ? 1 : 0);
        state.respect += n;
        chips.push({ text: `+${n} de respeto`, good: true });
      }
    } else if (kind === 'cara') {
      if (fresh) {
        const list = mix(free(state).filter((c) => (c.trust || 0) < 96 && !(IC.People.grudge(c, v) || {}).open)).slice(0, 2 + f.k);
        list.forEach((c) => {
          c.trust = clamp((c.trust || 40) + 2, 0, 100);
          guests.push(person(state, c.id));
        });
        if (list.length) chips.push({ text: `+2 de confianza con ${IC.Tell.listing(list.map((c) => first(c.name)))}`, good: true });
      }
    } else if (kind === 'fruta') {
      if (fresh) {
        const c = needy(state, v)[0];
        state.phone.callFirst = { id: c.id, untilV: v + 300 };
        state.phone.nextMsgAtV = Math.min(state.phone.nextMsgAtV > 0 ? state.phone.nextMsgAtV : 1e12, v + rnd(5, 14));
        guests.push(person(state, c.id));
        chips.push({ text: `${first(c.name)} te va a escribir`, good: true });
      }
    } else if (kind === 'gente') {
      const list = team3(state);
      list.forEach((h) => {
        guests.push(crewPerson(h));
        if (fresh) IC.Crew.shift(h, 2);
      });
      if (fresh) chips.push({ text: `+2 de lealtad: ${IC.Tell.listing(list.map((h) => first(h.name)))}`, good: true });
    } else if (kind === 'coche') {
      if (fresh) {
        state.respect += 2;
        chips.push({ text: '+2 de respeto', good: true });
      }
    } else if (kind === 'voz' && fresh) {
      went = chance(vozOdds(state, me));
      IC.Market.spread(state, me, st, went);
      chips.push(went ? { text: `Ha colado: mañana la ${IC.Market.nameOf(st)} se paga mejor`, good: true } : { text: `No ha colado: la ${IC.Market.nameOf(st)} se queda como está` });
    }
    const say = D.TO_YOU[kind === 'voz' && !went ? 'vozno' : kind];

    const post = { who: '', name: '', tag: '', me, face: state.face || '', text, pic, l: Math.round((rnd(6, 16) + ((P.fans[me] || 0) / 4)) * (kind === 'frase' ? 0.7 : 1)), com: [] };
    post.name = myName(state);
    P.n += 1;
    Object.assign(post, { id: `p${P.n}`, n: P.n, v, k: 'mia', by: {} });
    const words = { sitio: place };
    let at = v;
    guests.slice(0, 5).forEach((g) => {
      at += rnd(2, 14);
      post.com.push({ who: g.who, name: g.name, text: fill(one(P, say), words, femaleOf(g.who, g.name)), v: at });
    });
    crowdFor(state, { who: '' }).filter((p) => !guests.some((g) => g.who === p.who)).slice(0, rnd(2, 3) + (f.k > 1 ? 1 : 0)).forEach((p) => {
      at += rnd(3, 40);
      const line = p.who === 'ba_paquita' && chance(0.6) ? one(P, D.COMMENTS.paquita) : one(P, say);
      post.com.push({ who: p.who, name: p.name, text: fill(line, words, femaleOf(p.who, p.name)), v: at });
    });
    // Los uniformes también tienen móvil
    let extra = fresh && S.heat ? S.heat + f.k : 0;
    if (extra && state.heat >= 45 && kind !== 'gente' && chance(0.5)) {
      extra += 2;
      const cop = person(state, 'policia');
      post.com.splice(1, 0, { who: cop.who, name: cop.name, text: one(P, D.TO_YOU.policia), v: v + rnd(6, 20) });
    }
    if (extra) heat(state, extra, chips);
    post.com.sort((a, b) => a.v - b.v);
    if (chips.length) post.chips = chips;
    P.posts.push(post);
    P.mine[me] = { day: mine.day, n: mine.n + 1, used: mine.used || fresh };
    fans(state, rnd(3, 9) + Math.round(post.l / 6));
    trim(P, v);
    IC.State.addLog(state, `Subes algo a El Patio: «${text}»`, 'info');
    IC.Tell.say(state, kind !== 'voz' || !fresh ? 'patio' : went ? 'voz' : 'vozno', { item: S.name, strain: kind === 'voz' ? st : '' });
    return ok(chips.length ? chips.map((c) => c.text).join(' · ') : 'Publicado', { chips, fresh, id: post.id });
  }

  // =========================================================================
  // LO QUE SE VE
  // =========================================================================
  const likesOf = (p, v) => Math.round((p.l || 0) * (1 - Math.exp(-Math.max(0, v - p.v) / 110))) + Object.keys(p.by || {}).length;
  const shown = (state) => (state.patio ? state.patio.posts.filter((p) => p.v <= vNow(state)).slice().reverse() : []);
  const comsOf = (p, v) => p.com.filter((c) => c.v <= v);

  // Lo que tiene algo para ti y aún no has visto: { n: cuántas, dot: hay cosas nuevas aunque no te toquen }
  function unread(state, me) {
    if (!state.patio || !ready(state)) return { n: 0, dot: false };
    const v = vNow(state);
    const N = state.phone.patioN || 0;
    const V = state.phone.patioV || 0;
    let n = 0;
    let dot = false;
    shown(state).forEach((p) => {
      if (p.me === me) n += comsOf(p, v).filter((c) => c.me !== me && c.v > V).length ? 1 : 0;
      else if (p.n > N) {
        dot = true;
        if (p.imp || (p.act && ['chat', 'ronda', 'rondas'].includes(p.act.t) && !p.act.done)) n += 1;
      }
    });
    return { n, dot };
  }
  function read(state) {
    const P = state.patio;
    if (!P) return ok('');
    state.phone.patioN = P.n;
    state.phone.patioV = vNow(state);
    return ok('');
  }

  // Lo que cambia y hay que volver a pintar
  function signature(state) {
    const P = state.patio;
    if (!P) return '';
    const v = vNow(state);
    const last = P.posts[P.posts.length - 1];
    return [P.n, P.posts.length, last ? comsOf(last, v).length : 0, P.posts.filter((p) => p.ans).length, state.phone.patioN || 0].join();
  }

  const action = (run, quiet) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return quiet && res.ok ? Object.assign(res, { quiet: true }) : res;
  };
  Object.assign(IC.Actions, { patioReply: action(reply), patioLike: action(like, true), patioNote: action(note), patioShare: action(share), patioRead: action(read, true) });

  IC.Patio = {
    ensure, tick, ready, shown, comsOf, likesOf, options, chanceOf, unread, studio, picOf, person, signature, clean, MOST,
    _test: { KINDS, put, write, share, reply, one, fromFest, birthday, strangers, needy },
  };
})(window);
