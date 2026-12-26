// Imperio Criminal — core/deals.js
// Los negocios grandes: El Pirri trae pocas ofertas y despacio. Tú contestas, él lleva el recado y la respuesta tarda horas.
// Cerrado el trato hay que preparar la carga, elegir coche y quién lo lleva, y el viaje también tiene lo suyo.
// La gente, los coches y las frases están en data/deals.js; cómo os lleváis, en core/pirri.js.
//
// state.deals = { nextV: cuándo traerá algo, list: los negocios abiertos y los últimos cerrados, people: lo que se fía de ti
//   cada uno, cars: los coches, share: lo que se lleva El Pirri, trunk: lo que ha vuelto y no cabe, owed: lo que te deben,
//   done: lo hecho hasta ahora, told: lo que ya te ha explicado }
// Un negocio: { kind: venta | casa | compra | porte | vuelo, who, want, grams, money, status: oferta (te toca contestar) |
//   espera (te van a contestar) | hecho (hay cita) | ruta (en marcha) | fin, plan: lo preparado, trip: el viaje, ev: lo que
//   ha pasado por el camino, log: la conversación }

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.DealsData;
  const S = IC.Staff;

  const DAY = 1440;
  const GRACE = 60; // Minutos de cortesía al llegar
  const LATEST = 360; // Más tarde ya no queda nadie
  const ASK_MINS = 180; // Lo que espera quien conduce a que le contestes
  const STAY = 60; // Lo que se tarda en contar y despedirse
  const KEEP = 8; // Negocios cerrados que se recuerdan
  const MORE_DAYS = 3;
  const PLATES = 180;
  const RESALE = 0.6;
  const MAX_LOTS = 6; // Bolsas distintas en un mismo viaje
  // Lo que mueve cada negocio, en euros, según el nivel de tu local
  const VALUE = [null, [420, 850], [1500, 2900], [3400, 6200], [6000, 11000], [10000, 18000], [15000, 26000]];

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const between = (a, b) => a + Math.random() * (b - a);
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const minOf = (v) => ((Math.floor(v) % DAY) + DAY) % DAY;
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const weight = (n) => (n > 999 ? IC.State.formatWeight(n) : `${Math.round(n)} g`);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const byId = (state, id) => IC.Crew.byId(state, id);
  const first = (h) => IC.State.firstName(h.name);
  const person = (id) => D.PEOPLE[id];
  const short = (id) => person(id).name.split(' «')[0];
  const cityOf = (d) => D.CITIES[person(d.who).city];
  const tierOf = (q) => (IC.Catalog.WEED_QUALITIES[q] || { tier: 0 }).tier;
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const live = (d) => d.status !== 'fin';

  // Cifras redondas, que es como se habla por teléfono
  function round(n, steps) {
    const s = steps.find(([to]) => n < to)[1];
    return Math.max(s, Math.round(n / s) * s);
  }
  const niceMoney = (n) => round(n, [[400, 10], [1500, 25], [5000, 50], [15000, 100], [Infinity, 250]]);
  const niceGrams = (n) => round(n, [[120, 5], [400, 10], [1000, 25], [3000, 50], [Infinity, 100]]);

  // =========================================================================
  // LO QUE SE GUARDA
  // =========================================================================
  function ensure(state) {
    if (!(state.era > 0)) return null;
    if (!state.deals || typeof state.deals !== 'object') {
      state.deals = { nextV: 0, list: [], people: {}, cars: [{ id: 'pirri', kind: 'pirri', seen: 22 }], share: 10, trunk: [], owed: [], done: { n: 0, sold: 0, worth: 0, money: 0 }, told: {}, no: 0, recent: [] };
    }
    return state.deals;
  }
  const byDeal = (state, id) => (state.deals ? state.deals.list.find((d) => d.id === id) : null) || null;
  const friend = (state, id) => state.deals.people[id] || (state.deals.people[id] = { trust: 40, n: 0, lastV: -99999 });
  const trustOf = (state, id) => ((state.deals && state.deals.people[id]) || { trust: 40 }).trust;
  // Cómo os lleváis. Cuando El Pirri ya no está, lo lleva tu gente sin manías
  const relOf = (state) => (state.era > 1 || !state.pirri ? 60 : state.pirri.rel);
  const please = (state, n, why) => IC.Pirri.shift(state, n, why);
  function befriend(state, id, n) {
    const f = friend(state, id);
    f.trust = clamp(Math.round(f.trust + n), 0, 100);
  }

  // =========================================================================
  // CÓMO SE DICE
  // =========================================================================
  const WEED = { neutra: 'hierba normal', buena: 'hierba buena', excelente: 'hierba de la mejor' };
  const LINE = { indica: 'índica', sativa: 'sativa', hibrida: 'híbrida' };
  function goodsText(d) {
    const w = d.want;
    if (d.kind === 'porte') return 'un paquete cerrado';
    if (w.item) return `${IC.Lab.inText(w.item)}${w.q === 'buena' ? ' del bueno' : ''}`;
    if (w.strain) return `${strainName(w.strain)} ${w.q === 'excelente' ? 'de la mejor' : w.q}`;
    return `${WEED[w.q]}${w.lin ? `, solo ${LINE[w.lin]}` : ''}`;
  }
  const pills = (item) => !!item && IC.Lab.unitOf(item) === 'u';
  const amount = (d, n) => (pills(d.want.item) ? `${money(n)} pastillas` : weight(n));
  const lotText = (l, n) => (pills(l.itemId) ? `${money(n)} pastillas` : `${weight(n)} de ${l.itemId ? IC.Lab.inText(l.itemId) : strainName(l.strainId)}`);
  const lotName = (l) => (l.itemId ? IC.Lab.nameOf(l.itemId) : strainName(l.strainId));
  // Lo que abulta: las pastillas, casi nada
  const bulk = (item, n) => (pills(item) ? n / 3 : n);

  function when(state, v) {
    const diff = IC.State.getVirtualDay(v) - IC.State.getVirtualDay(vNow(state));
    const day = diff <= 0 ? 'hoy' : diff === 1 ? 'mañana' : diff === 2 ? 'pasado mañana' : diff < 7 ? `el ${IC.Lab.dayName(v)}` : `el día ${IC.State.getVirtualDay(v)}`;
    return `${day} a ${minOf(v) >= 60 && minOf(v) < 120 ? 'la' : 'las'} ${hm(v)}`;
  }
  function fill(state, d, text, more) {
    const p = person(d.who);
    const f = p.f;
    const map = Object.assign({ quien: short(d.who), ciudad: cityOf(d).name, g: amount(d, d.grams), que: goodsText(d), n: money(d.money), cuando: when(state, d.dueV || dueIf(state, d)), o: f ? 'a' : 'o', a: f ? 'a' : '' }, more);
    return text
      .replace(/\{(\w+)\}/g, (_, k) => (map[k] === undefined ? '' : map[k]))
      .replace(/ de el /g, ' del ')
      .replace(/ a el /g, ' al ');
  }
  const say = (state, d, list, more) => fill(state, d, pick(list), more);
  const mood = (state) => (relOf(state) >= 70 ? 'bien' : relOf(state) < 35 ? 'mal' : 'normal');

  // --- LA CONVERSACIÓN: una por negocio, la misma en todos los móviles ---
  const waits = (d) => d.status === 'oferta' || (d.status === 'ruta' && !!d.ev && d.ev.state === 'ask');

  const sync = (state, d, summary, fresh) => IC.Pirri.thread(state, { key: 'dealId', id: d.id, kind: 'deal', who: { id: d.face, name: d.sender, tag: d.tag }, log: d.log, wait: waits(d), live: live(d) }, summary, fresh);

  // lines: lo que te escribe; me: lo que has contestado tú antes
  function tell(state, d, lines, summary, me) {
    const v = vNow(state);
    if (me) d.log.push({ from: 'me', text: me, vMin: v });
    lines.filter(Boolean).forEach((text) => d.log.push({ from: 'client', text, vMin: v }));
    if (d.log.length > 40) d.log.splice(0, d.log.length - 40);
    sync(state, d, summary, true);
  }

  // =========================================================================
  // LO QUE TE OFRECEN
  // =========================================================================
  const localOf = (state) => clamp(state.buildings.garito || 1, 1, VALUE.length - 1);

  // Lo mejor que has demostrado saber hacer
  function bestTier(state) {
    const kept = S.lots(state, true).filter((l) => l.grams >= 10).map((l) => tierOf(l.qualityId));
    return Math.max(1, ((state.road && state.road.best) || 0) - 1, ...kept);
  }
  // Del laboratorio solo piden lo que puedes hacer o ya tienes
  function canMake(state, item) {
    if (S.labLots(state, true).some((l) => l.itemId === item && l.grams >= (pills(item) ? 60 : 20))) return true;
    return IC.Lab.isOpen(state) && !IC.Lab.lockOf(state, item) && S.crewOf(state, 'quimico').some((h) => IC.Lab.fitOf(h, item) !== 'none');
  }

  // Lo que vale un gramo «de esos» en la calle: lo normal de esa calidad, sin mirar el nombre
  function streetOf(state, want) {
    if (want.item) return IC.Lab.priceOf(state, { itemId: want.item, qualityId: want.q });
    if (want.strain) return IC.Catalog.getStreetPricePerGram(want.strain, want.q);
    const list = Object.values(IC.Catalog.WEED_STRAINS).filter((s) => !want.lin || s.lineage === want.lin).map((s) => s.prices[want.q]).sort((a, b) => a - b);
    return list[Math.floor(list.length * 0.4)] * (want.lin ? 1.05 : 1);
  }

  const carsOf = (state) => (state.deals ? state.deals.cars : []).filter((c) => !D.CARS[c.kind].own || state.era < 2);
  const ownCars = (state) => carsOf(state).filter((c) => !D.CARS[c.kind].own);
  // Lo que cabe en un coche. Con el vagón 14, una parte va en tren (core/quests.js)
  const roomOf = (state, kind) => Math.round(D.CARS[kind].load * (IC.Quests.perk(state, 'vagon') ? 1.25 : 1));
  const biggest = (state) => Math.max(0, ...carsOf(state).map((c) => roomOf(state, c.kind)));

  function choices(state) {
    const n = state.deals;
    const lv = localOf(state);
    const rel = relOf(state);
    const v = vNow(state);
    const top = bestTier(state);
    const busy = n.list.filter(live).map((d) => d.who);
    const store = S.lots(state).reduce((sum, l) => sum + l.grams, 0);
    const list = [];
    const drives = state.era < 2 || S.crewOf(state, 'conductor').length > 0;
    Object.keys(D.PEOPLE).forEach((id) => {
      const p = person(id);
      const city = D.CITIES[p.city];
      const f = friend(state, id);
      if (busy.includes(id) || v - f.lastV < 2.5 * DAY) return;
      if (lv < (p.price > 1 && !city.fly ? 3 : city.fly || city.hours > 5 ? 2 : 1)) return; // Los que están lejos o pagan más, cuando ya se te conoce
      const known = f.n ? 1.35 : 1;
      if (p.does.includes('venta')) {
        p.wants.forEach((w) => {
          if (w.item ? !canMake(state, w.item) : tierOf(w.q) > top) return;
          const want = w.item ? { item: w.item, q: Math.random() < 0.25 ? 'buena' : 'neutra' } : { q: w.q, lin: Math.random() < 0.18 ? pick(['indica', 'sativa', 'hibrida']) : '' };
          // Se inclina por lo que ya tienes a medias: así no te pide siempre lo imposible
          const have = goodsFor(state, { kind: 'venta', want }).reduce((sum, l) => sum + l.grams, 0);
          const k = w.w * known * (have > 40 ? 1.6 : 0.8);
          if (city.fly) {
            if (n.done.n >= 2 && rel >= 50) list.push({ kind: 'vuelo', who: id, want, w: k * 0.7 });
            return;
          }
          if (drives) list.push({ kind: 'venta', who: id, want, w: k });
          list.push({ kind: 'casa', who: id, want, w: k * (lv === 1 ? 0.8 : 0.35) });
        });
      }
      if (p.does.includes('compra') && drives && state.cash > VALUE[lv][0] * 0.5) {
        const q = pick(p.sells.filter((x) => x !== 'excelente' || (top >= 2 && Math.random() < 0.5)).concat(p.sells[0]));
        const lineup = Object.keys(IC.Catalog.WEED_STRAINS);
        list.push({ kind: 'compra', who: id, want: { q, strain: pick(lineup) }, w: (store < 120 ? 3.2 : 1.1) * known });
      }
      if (drives && ownCars(state).length && !city.fly) list.push({ kind: 'porte', who: id, want: {}, w: store < 80 ? 0.9 : 0.45 });
    });
    return list;
  }

  function create(state, c) {
    const n = state.deals;
    const p = person(c.who);
    const city = D.CITIES[p.city];
    const f = friend(state, c.who);
    const lv = localOf(state);
    const rel = relOf(state);
    const style = D.STYLES[p.style];
    const room = between(style.room[0], style.room[1]);
    const warm = Math.min(1, 0.72 + 0.07 * n.done.n); // Los primeros son para probarte
    let value = between(VALUE[lv][0], VALUE[lv][1]) * (p.size || 1) * (0.9 + f.trust * 0.0025) * warm * (state.era > 1 ? 1.25 : 1);
    const nice = (1 + (rel - 60) * 0.0013) * (1 + (f.trust - 40) * 0.0011);
    const d = { id: `${vNow(state).toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`, kind: c.kind, who: c.who, want: c.want, hour: p.at, more: 0, turns: style.turns, final: false, v: vNow(state), log: [], plan: null, trip: null, ev: null, warned: 0 };
    if (c.kind === 'porte') {
      const fee = (value * 0.13 + 60 + city.hours * 16) * nice;
      d.grams = niceGrams(clamp(between(0.35, 0.8) * Math.max(...ownCars(state).map((x) => roomOf(state, x.kind))), 80, 1500));
      d.money = niceMoney(fee * (1 - room / 2));
      d.cap = fee * (1 + room / 2);
    } else if (c.kind === 'compra') {
      value = Math.min(value, state.cash * 0.8);
      const unit = streetOf(state, c.want) * (0.55 - (f.trust - 40) * 0.0008) * (2 - nice);
      d.grams = niceGrams(value / unit);
      if (biggest(state) && d.grams > biggest(state)) d.grams = niceGrams(biggest(state) * between(0.75, 0.97));
      d.money = niceMoney(d.grams * unit * (1 + room / 2));
      d.cap = unit * (1 - room / 2);
    } else {
      const unit = streetOf(state, c.want) * p.price * (c.kind === 'casa' ? (IC.Quests.perk(state, 'mesa') ? 0.924 : 0.84) : 1) * nice; // Con la mesa de Bruno pagan más
      let grams = (value * (c.want.item ? 0.62 : 1)) / unit;
      // A veces piden más de lo que cabe en tus coches: o vas con menos, o es hora de uno más grande
      const limit = c.kind === 'vuelo' ? D.PLANE.load * 0.97 : c.kind === 'venta' ? Math.max(300, biggest(state)) * (Math.random() < 0.2 ? 1.35 : 0.97) : Infinity;
      if (bulk(c.want.item, grams) > limit) grams *= limit / bulk(c.want.item, grams);
      d.grams = niceGrams(grams);
      d.money = niceMoney(d.grams * unit * (1 - room / 2));
      d.cap = unit * (1 + room / 2);
    }
    if (c.kind === 'casa') d.hour = clamp(p.at, 11, 21); // Al local se viene a horas normales
    d.days = c.kind === 'casa' ? 1 : c.kind === 'vuelo' || bulk(c.want.item, d.grams) > 500 ? 2 : 1;
    d.open = { grams: d.grams, money: d.money };
    return d;
  }

  // La primera vez es fácil: vienen a casa a por algo que ya tienes
  function starter(state) {
    const lots = S.lots(state, true).filter((l) => tierOf(l.qualityId) >= 1);
    const q = lots.filter((l) => tierOf(l.qualityId) >= 2).reduce((n, l) => n + l.grams, 0) >= 70 ? 'buena' : 'neutra';
    return { kind: 'casa', who: q === 'buena' ? 'socio_mana' : pick(['socio_becas', 'socio_mana']), want: { q, lin: '' } };
  }

  function propose(state, summary, forced) {
    const n = ensure(state);
    const from = IC.Pirri.voice(state);
    if (!from) return null;
    let c = forced;
    if (!c && !n.told.todo) c = starter(state);
    if (!c) {
      const list = choices(state);
      if (!list.length) return null;
      let roll = Math.random() * list.reduce((sum, x) => sum + x.w, 0);
      c = list.find((x) => (roll -= x.w) <= 0) || list[list.length - 1];
    }
    const d = create(state, c);
    // Para empezar, algo que casi puedas cubrir con lo que ya tienes
    if (!n.told.todo) {
      const most = Math.max(60, goodsFor(state, d).reduce((sum, l) => sum + l.grams, 0) * 1.2);
      if (d.grams > most) {
        const g = niceGrams(most);
        d.money = niceMoney((d.money * g) / d.grams);
        d.grams = g;
        d.open = { grams: d.grams, money: d.money };
      }
    }
    Object.assign(d, { face: from.id, sender: from.name, tag: from.tag, status: 'oferta', untilV: IC.Crew.deadline(vNow(state), 780) });
    n.list.unshift(d);
    const f = friend(state, d.who);
    const p = person(d.who);
    const lines = [say(state, d, D.OFFER[d.kind], { quien: f.met ? short(d.who) : p.name })];
    if (!f.met && state.era < 2) lines.push(p.intro);
    if (state.era < 2) {
      if (!n.told.todo) lines.push(D.FIRST.todo);
      else if ((d.kind === 'venta' || d.kind === 'compra') && !n.told.coche && !ownCars(state).length) lines.push(D.FIRST.coche);
      else if (d.kind === 'vuelo' && !n.told.vuelo) lines.push(D.FIRST.vuelo);
    }
    if (d.kind === 'venta' && bulk(d.want.item, d.grams) > biggest(state)) lines.push(D.FIRST.grande);
    n.told.todo = 1;
    if (d.kind === 'venta' || d.kind === 'compra') n.told.coche = 1;
    if (d.kind === 'vuelo') n.told.vuelo = 1;
    f.met = 1;
    tell(state, d, lines, summary);
    trim(n);
    return d;
  }

  function trim(n) {
    let shut = 0;
    n.list = n.list.filter((d) => live(d) || ++shut <= KEEP);
  }

  // Cuándo volverá a traer algo: cuanto mejor os lleváis, más a menudo
  function rest(state, k) {
    const days = (2.6 - relOf(state) * 0.0135) * (k || 1) * between(0.8, 1.2);
    state.deals.nextV = Math.max(state.deals.nextV, Math.round(vNow(state) + days * DAY));
  }
  const room = (state) => (localOf(state) >= 3 ? 3 : 2);

  // =========================================================================
  // EL TIRA Y AFLOJA
  // =========================================================================
  // Cuánto te pasas pidiendo: 1 es justo su límite
  function judge(d, n, g, days) {
    if (d.kind === 'porte') return n / (d.cap * (1 - days * 0.03));
    const big = g / d.open.grams;
    if (d.kind === 'compra') {
      const cap = d.cap * (1 + clamp(1 - big, 0, 0.6) * 0.14 - clamp(big - 1, 0, 0.4) * 0.08 + days * 0.02);
      return cap / (n / g);
    }
    const cap = d.cap * (1 - clamp(big - 1, 0, 0.4) * 0.3 + clamp(1 - big, 0, 0.6) * 0.06 - days * 0.025);
    return n / g / cap;
  }
  const askLimits = (d) => {
    const g0 = d.kind === 'porte' ? d.open.grams : niceGrams(d.open.grams * 0.4);
    const g1 = d.kind === 'porte' ? d.open.grams : niceGrams(d.open.grams * 1.35);
    return { g0, g1, u0: (d.open.money / d.open.grams) * 0.55, u1: (d.open.money / d.open.grams) * 1.6 };
  };

  // Lo que opina El Pirri antes de llamar
  function opinion(state, d, n, g, days) {
    const rel = relOf(state);
    if (rel < 35) return { tone: 'off', text: D.VIEW.vago[IC.State.hashString(d.id) % 2] };
    const blur = rel >= 70 ? 0 : ((IC.State.hashString(`${d.id}|${d.turns}`) % 100) / 100 - 0.5) * 0.12;
    const r = judge(d, n, g, days) * (1 + blur);
    const id = r <= 0.94 ? 'si' : r <= 1 ? 'justo' : r <= 1.24 ? 'duro' : 'loco';
    const one = D.VIEW[id][IC.State.hashString(`${d.id}${id}`) % 2];
    return { tone: { si: 'good', justo: 'mid', duro: 'low', loco: 'bad' }[id], text: one };
  }

  function answer(state, id, what) {
    const n = ensure(state);
    const d = n && byDeal(state, id);
    if (!d || d.status !== 'oferta') return fail('Eso ya está contestado.');
    if (what === 'si') {
      seal(state, d, null, pick(D.YOU.si));
      return ok('', { closed: true });
    }
    if (what !== 'no') return fail('No puedes contestar eso.');
    const m = mood(state);
    n.no += 1;
    if (n.no >= 3) please(state, -2, 'Tres negocios seguidos que dejas pasar');
    end(state, d, 'no');
    tell(state, d, [say(state, d, D.PASS[n.no >= 3 ? 'mal' : m])], null, pick(D.YOU.no));
    rest(state, 0.65);
    return ok('');
  }

  // Cuándo sería la cita si se cierra ahora
  function dueIf(state, d) {
    const v = vNow(state);
    let t = (Math.floor(v / DAY) + d.days + d.more) * DAY + d.hour * 60;
    const need = d.kind === 'casa' ? 240 : cityOf(d).hours * 75 + 300;
    while (t - v < need) t += DAY;
    return t;
  }

  function seal(state, d, summary, me, lines) {
    d.dueV = dueIf(state, d);
    d.status = 'hecho';
    d.closedV = vNow(state);
    state.deals.no = 0;
    rest(state, 1);
    tell(state, d, (lines || []).concat(say(state, d, D.DEAL)), summary, me);
  }

  function ask(state, id, n, g, days) {
    ensure(state);
    const d = byDeal(state, id);
    if (!d || d.status !== 'oferta') return fail('Eso ya está contestado.');
    if (d.final) return fail('Es su última palabra: o lo tomas o lo dejas.');
    const L = askLimits(d);
    const grams = Math.floor(Number(g) || 0);
    const total = Math.floor(Number(n) || 0);
    const more = clamp(Math.floor(Number(days) || 0), 0, MORE_DAYS - d.more);
    if (grams < L.g0 || grams > L.g1) return fail('Esa cantidad se sale de lo hablado.');
    if (total < grams * L.u0 * 0.9 || total > grams * L.u1 * 1.1) return fail('Ese precio no tiene sentido.');
    d.ask = { n: total, g: grams, days: more };
    d.status = 'espera';
    // Se contesta con calma, y nunca de madrugada
    const [a, b] = D.STYLES[person(d.who).style].wait;
    let t = vNow(state) + between(a, b) * 60 * (1.18 - relOf(state) * 0.003) * (state.era > 1 ? 0.8 : 1);
    if (minOf(t) < 570 || minOf(t) > 1410) t = (Math.floor((t + DAY - 570) / DAY)) * DAY + 570 + rnd(0, 80);
    d.replyV = Math.round(t);
    const said = `${grams !== d.grams ? `${amount(d, grams)} por ` : ''}${money(total)} €${more ? ` y ${more === 1 ? 'un día más' : `${more} días más`} para prepararlo` : ''}`;
    tell(state, d, [pick(D.SENT[mood(state)])], null, `Pídele ${said}.`);
    return ok('');
  }

  function respond(state, d, summary) {
    const a = d.ask;
    const R = D.REPLY[person(d.who).style];
    const over = judge(d, a.n, a.g, a.days) - 1;
    d.ask = null;
    if (over <= 0 || (over <= 0.04 && Math.random() < 0.5)) {
      Object.assign(d, { money: a.n, grams: a.g, more: d.more + a.days });
      befriend(state, d.who, 1);
      seal(state, d, summary, '', [say(state, d, R.si)]);
      return;
    }
    d.turns -= over > 0.32 ? 2 : 1;
    if (d.turns < 0 || (over > 0.5 && Math.random() < 0.6)) {
      befriend(state, d.who, -4);
      const text = say(state, d, R.nada);
      end(state, d, 'nada');
      tell(state, d, [text], summary);
      rest(state, 0.8);
      return;
    }
    // Se acerca a lo que pides, más o menos según lo que te hayas pasado
    const k = over < 0.08 ? 0.9 : over < 0.18 ? 0.65 : 0.4;
    d.more += a.days;
    d.cap *= 1 - a.days * ({ porte: 0.03, compra: -0.02 }[d.kind] || 0.025);
    if (d.kind === 'porte') d.money = niceMoney(d.money + (d.cap - d.money) * k);
    else {
      const now = d.money / d.grams;
      const cap = d.kind === 'compra' ? Math.min(now, d.cap * (1 + clamp(1 - a.g / d.open.grams, 0, 0.6) * 0.14)) : Math.max(now, d.cap * (1 - clamp(a.g / d.open.grams - 1, 0, 0.4) * 0.3));
      d.grams = a.g;
      d.money = niceMoney(a.g * (now + (cap - now) * k));
    }
    d.final = d.turns <= 0;
    d.status = 'oferta';
    d.untilV = IC.Crew.deadline(vNow(state), 600);
    tell(state, d, [say(state, d, d.final ? R.final : R.otra)], summary);
  }

  // =========================================================================
  // PREPARARLO
  // =========================================================================
  const tierOk = (d, l) => tierOf(l.qualityId) >= tierOf(d.want.q);
  // Lo que hay en el almacén que cumple lo que piden, empezando por lo más barato
  function fits(d, l) {
    if (d.want.item) return l.itemId === d.want.item && tierOk(d, l);
    return !l.itemId && tierOk(d, l) && (!d.want.lin || (IC.Catalog.WEED_STRAINS[l.strainId] || {}).lineage === d.want.lin);
  }
  const sameKind = (d, l) => (d.want.item ? l.itemId === d.want.item : !l.itemId);
  const goodsFor = (state, d) => S.goods(state, true).filter((l) => fits(d, l)).sort((a, b) => S.worth(state, a) - S.worth(state, b));
  // Lo demás también se puede meter en la bolsa, pero no es lo hablado
  const goodsOther = (state, d) => S.goods(state, true).filter((l) => sameKind(d, l) && !fits(d, l)).sort((a, b) => tierOf(b.qualityId) - tierOf(a.qualityId));
  const needsGoods = (d) => d.kind !== 'compra' && d.kind !== 'porte';
  const travels = (d) => d.kind !== 'casa';

  // Quién puede conducir. El Pirri, solo mientras está contigo
  const isPirri = (id) => id === 'pirri';
  const drivers = (state) => S.crewOf(state, 'conductor');
  const guards = (state) => S.crewOf(state, 'maton');

  // Un coche o una persona no pueden estar en dos sitios a la vez
  function takenBy(state, d, what, id, from, to) {
    return state.deals.list.find((x) => {
      if (x === d || !live(x) || !x.plan || x.plan[what] !== id) return false;
      const a = x.trip ? x.trip.startV : x.plan.goV;
      const b = x.trip ? x.trip.backV : x.plan.backV;
      return a < to && b > from;
    });
  }

  function skillOf(state, id) {
    if (isPirri(id)) return { name: IC.PirriData.NAME, lvl: 4, care: 0.92, wit: 1.1, h: null };
    const h = byId(state, id);
    return h && h.work ? { name: first(h), lvl: h.work.lvl, care: S.care(h), wit: 0.85 + ((clamp(h.iq || 95, 65, 140) - 65) / 75) * 0.35, h } : null;
  }

  // Lo que ayuda en tu ciudad la policía que tienes comprada
  function bribed(state) {
    const now = IC.State.nowSec();
    return Object.keys(D.BRIBES).reduce((n, k) => n + ((state.police[`${k}Until`] || 0) > now ? D.BRIBES[k] : 0), 0);
  }

  const legIds = (d) => (d.fly || d.kind === 'vuelo' ? ['salida', 'destino'] : d.kind === 'compra' ? ['destino', 'carretera', 'entrada'] : ['salida', 'carretera', 'destino']);

  // En casa solo queda lo que haga quien viene: de quien se fía de ti no te llevas sustos
  const homeRisk = (state, d) => clamp(0.2 - trustOf(state, d.who) * 0.0018, 0.03, 0.2);

  // Todo lo que se sabe de un viaje antes de hacerlo. sel: { lots: [{ key, g }], car, driver, guard }
  function preview(state, d, sel) {
    const v = vNow(state);
    const s = sel || {};
    const fly = d.kind === 'vuelo';
    const home = d.kind === 'casa';
    const pool = S.goods(state, true);
    let left = d.grams; // Más de lo hablado no se lleva
    const lots = needsGoods(d) ? (s.lots || []).slice(0, MAX_LOTS).map((x) => {
      const l = pool.find((y) => y.key === x.key);
      const g = l ? clamp(Math.floor(Number(x.g) || 0), 0, Math.min(left, Math.floor(l.grams))) : 0;
      left -= g;
      return l && g > 0 && sameKind(d, l) ? { key: l.key, strainId: l.strainId, itemId: l.itemId, qualityId: l.qualityId, g, fits: fits(d, l) } : null;
    }).filter(Boolean) : [];
    const total = lots.reduce((n, l) => n + l.g, 0);
    const bad = lots.filter((l) => !l.fits).reduce((n, l) => n + l.g, 0);
    const res = { lots, total, bad, need: d.grams, home, fly, why: '' };
    const load = s.load !== undefined ? s.load : bulk(d.want.item, needsGoods(d) ? total : d.grams);
    const dueV = d.dueV || dueIf(state, d);
    if (needsGoods(d) && total < d.grams * 0.5) res.why = `Faltan ${amount(d, d.grams - total)}`;
    if (home) {
      Object.assign(res, { goV: dueV, meetV: dueV, backV: dueV, legs: [], cost: 0, risk: homeRisk(state, d) });
      return bill(state, d, res, null);
    }

    const car = fly ? null : carsOf(state).find((c) => c.id === s.car);
    const C = fly ? D.PLANE : car ? Object.assign({}, D.CARS[car.kind], { load: roomOf(state, car.kind) }) : null;
    const who = fly ? null : skillOf(state, s.driver);
    const guard = !fly && s.guard ? byId(state, s.guard) : null;
    const speed = fly ? 1 : (C ? C.speed : 1) * (who ? 0.94 + 0.015 * who.lvl : 1) * (1 + 0.02 * (state.buildings.garaje || 0));
    const one = Math.round((cityOf(d).hours * 60) / speed);
    const goV = Math.max(v, dueV - one - 20);
    const meetV = Math.max(goV + one, dueV);
    Object.assign(res, { car, C, who, guard, one, goV, meetV, backV: meetV + STAY + one, late: meetV - dueV });
    // Lo que llama la atención
    const parts = [];
    if (C) {
      const full = load / C.load;
      parts.push([fly ? 'Dos maletas entre cientos' : C.name, C.disc]);
      if (car && car.seen >= 8) parts.push(['Ya lo tienen visto', -Math.round(Math.min(26, car.seen * 0.36))]);
      if (full > 0.85) parts.push(['Va hasta arriba', -6]);
      else if (full < 0.4 && !fly) parts.push(['Va casi vacío', 4]);
      if (who) {
        const n = Math.round((who.care - 0.72) * 16 + (who.lvl - 1) * 1.5);
        if (n) parts.push([n > 0 ? `${who.name} conduce con cuidado` : `${who.name} conduce sin cuidado`, n]);
      }
    }
    const disc = clamp(parts.reduce((n, x) => n + x[1], 0), 5, 97);
    const pals = bribed(state);
    const city = cityOf(d);
    const f = trustOf(state, d.who);
    res.parts = parts;
    res.pals = pals;
    res.legs = legIds(d).map((id) => {
      const L = D.LEGS[id];
      const n = Math.round(clamp(disc + (L.home ? pals : 0), 5, 97));
      let risk = L.risk * (1 - n / 100) * (L.city ? city.risk : 1) * (L.home ? 1 + state.heat * 0.006 : 1);
      if (L.city && guard) risk *= 0.8;
      if (IC.Quests.perk(state, 'cortejo')) risk *= 0.85; // El coche de Amparo va delante
      return { id, name: L.name.replace('{ciudad}', city.name), disc: n, risk, home: !!L.home };
    });
    // Y lo que depende de la gente que espera al otro lado
    res.people = d.kind === 'porte' || fly ? 0 : clamp((0.26 - f * 0.0022) * (person(d.who).style === 'lio' ? 1.35 : 1) * (guard ? 0.6 : 1), 0.02, 0.4);
    res.risk = 1 - res.legs.reduce((n, l) => n * (1 - l.risk), 1 - res.people);
    res.cost = fly ? D.PLANE.cost : Math.round((C ? C.gas : 10) * (one / 60) * 2);
    res.load = load;
    if (!res.why) {
      const busyCar = car && takenBy(state, d, 'car', car.id, goV, res.backV);
      const busyWho = !fly && s.driver && takenBy(state, d, 'driver', s.driver, goV, res.backV);
      if (!fly && !car) res.why = 'Elige en qué se va';
      else if (car && car.outV > goV) res.why = `Ese coche está en el depósito hasta ${when(state, car.outV)}`;
      else if (busyCar) res.why = 'Ese coche ya está cogido para otro negocio';
      else if (!fly && !who) res.why = 'Elige quién conduce';
      else if (busyWho) res.why = `${who.name} ya tiene otro viaje`;
      else if (who && !who.h && IC.Pirri.dayOff(state, goV)) res.why = 'El Pirri libra ese día';
      else if (who && who.h && !awake(who.h, goV)) res.why = `${who.name} no estará a la hora de salir`;
      else if (guard && (!awake(guard, goV) || takenBy(state, d, 'guard', guard.id, goV, res.backV))) res.why = `${first(guard)} no puede ir`;
      else if (load > C.load) res.why = `No cabe: ahí entran ${amountOf(d, C.load)}`;
      else if (res.late > LATEST) res.why = 'Ya no da tiempo a llegar';
    }
    return bill(state, d, res, who);
  }
  const amountOf = (d, load) => amount(d, pills(d.want.item) ? load * 3 : load);
  // ¿Estará para salir a esa hora?
  const awake = (h, v) => S.present(h) && !(h.work.trip && h.work.trip.endV > v);

  // Las cuentas: lo que entra, lo que se lleva cada uno y lo que cuesta ir
  function bill(state, d, res, who) {
    const part = needsGoods(d) ? Math.min(1, res.total / d.grams) : 1;
    const share = state.era > 1 ? 0 : state.deals.share / 100;
    const late = res.late > GRACE ? 0.9 : 1;
    res.part = part;
    res.pays = d.kind === 'compra' ? 0 : Math.round(d.money * part * late);
    res.takes = d.kind === 'compra' ? d.money : 0;
    // De una compra se lleva menos: la hierba aún hay que venderla
    res.share = Math.round((res.pays || d.money * 0.4) * share);
    res.tip = who && who.h ? Math.round((res.pays || d.money) * 0.03) : 0;
    res.net = res.pays - res.takes - res.share - res.tip - res.cost;
    if (!res.why && res.takes + res.cost > state.cash) res.why = `Al salir hacen falta ${money(res.takes + res.cost)} € en la caja`;
    return res;
  }

  function autoLots(state, d, max) {
    let left = Math.min(d.grams, max === undefined ? Infinity : max);
    return goodsFor(state, d).map((l) => {
      const g = Math.min(Math.floor(l.grams), left);
      left -= g;
      return g > 0 ? { key: l.key, g } : null;
    }).filter(Boolean).slice(0, MAX_LOTS);
  }

  // Lo que haría El Pirri: el coche más discreto en el que quepa y quien esté libre
  function auto(state, d) {
    if (d.kind === 'casa' || d.kind === 'vuelo') return { lots: autoLots(state, d), car: '', driver: '', guard: '' };
    const who = (state.era < 2 ? ['pirri'] : []).concat(drivers(state).slice().sort((a, b) => b.work.lvl - a.work.lvl).map((h) => h.id));
    let best = null;
    carsOf(state).forEach((car) => {
      who.forEach((driver) => {
        const load = roomOf(state, car.kind) * (pills(d.want.item) ? 3 : 1);
        const sel = { lots: needsGoods(d) ? autoLots(state, d, load) : [], car: car.id, driver, guard: '' };
        const p = preview(state, d, sel);
        const score = (p.why ? -10 : 0) + p.part * 6 - p.risk * 4 - (p.late > GRACE ? 3 : 0) - (isPirri(driver) ? 0 : 0.05);
        if (!best || score > best.score) best = { sel, score };
      });
    });
    return best ? best.sel : { lots: needsGoods(d) ? autoLots(state, d) : [], car: '', driver: who[0] || '', guard: '' };
  }

  function prep(state, id, car, driver, guard, ...lots) {
    ensure(state);
    const d = byDeal(state, id);
    if (!d || d.status !== 'hecho') return fail('Eso ya no se puede preparar.');
    if (d.plan) unpack(state, d);
    const sel = { car, driver, guard, lots: lots.filter(Boolean).map((t) => ({ key: String(t).slice(0, String(t).lastIndexOf(':')), g: Number(String(t).split(':').pop()) })) };
    const p = preview(state, d, sel);
    if (p.why) return fail(`${p.why}.`);
    pack(state, d, sel, p);
    sync(state, d, null, false);
    return ok(d.kind === 'casa' ? `Apartado. ${short(d.who)} viene ${when(state, d.dueV)}.` : `Listo. ${d.kind === 'vuelo' ? 'Las maletas salen' : 'El coche sale'} ${when(state, p.goV)}.`);
  }

  function pack(state, d, sel, p) {
    p.lots.forEach((l) => take(state, l));
    d.plan = { car: d.kind === 'vuelo' ? 'avion' : sel.car || '', driver: sel.driver || '', guard: sel.guard || '', lots: p.lots.map((l) => ({ strainId: l.strainId, itemId: l.itemId, qualityId: l.qualityId, g: l.g, fits: l.fits })), goV: p.goV, backV: p.backV, one: p.one || 0 };
  }
  const take = (state, l) => (l.itemId ? IC.State.removeContrabandLot(state, l.itemId, l.qualityId, l.g) : IC.State.removeInventoryLot(state, l.strainId, l.qualityId, l.g));
  // Mete lo que quepa, kilo a kilo. Devuelve lo que se queda fuera
  function give(state, l) {
    let left = Math.floor(l.g);
    while (left > 0) {
      const n = Math.min(IC.Stash.KILO, left);
      if (!(l.itemId ? IC.State.addContrabandLot(state, l.itemId, n, l.qualityId) : IC.State.addInventoryLot(state, l.strainId, l.qualityId, n))) break;
      left -= n;
    }
    return left;
  }

  // Lo que vuelve al almacén. Si no cabe, espera en el maletero
  function store(state, lots) {
    lots.forEach((l) => {
      const g = Math.floor(l.g);
      if (g < 1) return;
      const lot = { strainId: l.strainId, itemId: l.itemId, qualityId: l.qualityId, g };
      const left = give(state, lot);
      if (left > 0) state.deals.trunk.push(Object.assign(lot, { g: left }));
    });
  }
  function emptyTrunk(state) {
    const n = state.deals;
    if (n.trunk.length) n.trunk = n.trunk.filter((l) => (l.g = give(state, l)) > 0);
  }

  function unpack(state, d) {
    if (!d.plan) return;
    store(state, d.plan.lots);
    d.plan = null;
  }
  function undo(state, id) {
    ensure(state);
    const d = byDeal(state, id);
    if (!d || d.status !== 'hecho' || !d.plan) return fail('No hay nada que deshacer.');
    unpack(state, d);
    sync(state, d, null, false);
    return ok('Todo vuelve al almacén.');
  }

  function cancel(state, id) {
    ensure(state);
    const d = byDeal(state, id);
    if (!d || d.status !== 'hecho') return fail('Eso ya no se puede anular.');
    unpack(state, d);
    befriend(state, d.who, -14);
    please(state, -6, `Anulaste lo de ${short(d.who)} con la cita hecha`);
    end(state, d, 'anulado');
    tell(state, d, [say(state, d, D.FAIL.anular)], null, pick(D.YOU.anular));
    return ok('');
  }

  // Cierra el negocio con su resultado
  function end(state, d, how, more) {
    d.status = 'fin';
    d.endV = vNow(state);
    d.ev = null;
    d.result = Object.assign({ how }, more);
    friend(state, d.who).lastV = d.endV;
  }

  // =========================================================================
  // EL VIAJE
  // =========================================================================
  // La previsión de lo que ya está preparado, con su carga de verdad
  const loadOf = (d) => bulk(d.want.item, needsGoods(d) ? d.plan.lots.reduce((n, l) => n + l.g, 0) : d.grams);
  const planned = (state, d) => preview(state, d, { car: d.plan.car, driver: d.plan.driver, guard: d.plan.guard, lots: [], load: loadOf(d) });
  const pirriAway = (state, d) => state.deals.list.some((x) => x !== d && x.trip && live(x) && x.plan && isPirri(x.plan.driver));
  const carOf = (state, d) => (d.plan ? state.deals.cars.find((c) => c.id === d.plan.car) : null) || null;
  const driverOf = (state, d) => (d.plan && d.plan.driver && !isPirri(d.plan.driver) ? byId(state, d.plan.driver) : null);
  const guardOf = (state, d) => (d.plan && d.plan.guard ? byId(state, d.plan.guard) : null);

  function depart(state, d, v, ctx) {
    const p = d.plan;
    const fly = d.kind === 'vuelo';
    if (!fly) {
      const h = driverOf(state, d);
      // Si quien iba a conducir no está, va El Pirri
      if (!isPirri(p.driver) && !(h && awake(h, v) && !h.work.trip)) {
        if (state.era > 1 || pirriAway(state, d)) return false;
        p.driver = 'pirri';
      }
      if (isPirri(p.driver) && pirriAway(state, d)) return false;
      const car = carOf(state, d);
      if (!car || car.outV > v || state.deals.list.some((x) => x !== d && x.trip && live(x) && x.plan && x.plan.car === p.car)) return false;
      const g = guardOf(state, d);
      if (p.guard && !(g && awake(g, v) && !g.work.trip)) p.guard = '';
    }
    const pv = planned(state, d);
    const need = pv.takes + pv.cost;
    if (state.cash < need) {
      if (!d.poor) tell(state, d, [`Para salir hacia ${cityOf(d).name} hacen falta ${money(need)} € y en la caja no están.`], ctx.summary);
      d.poor = 1;
      return false;
    }
    IC.Books.move(state, 'negocios', -need);
    const one = pv.one;
    d.ev = null;
    d.status = 'ruta';
    d.trip = { startV: v, meetV: Math.max(v + one, d.dueV), one, slow: 0, lost: 0, short: 0, back: 0, spent: need, paid: 0, cash: 0, met: false, cancel: false };
    d.trip.backV = d.trip.meetV + STAY + one;
    p.goV = v;
    p.backV = d.trip.backV;
    [driverOf(state, d), guardOf(state, d)].forEach((h) => h && (h.work.trip = { deal: d.id, city: person(d.who).city, startV: v, endV: d.trip.backV }));
    const car = carOf(state, d);
    if (car) car.seen = clamp(car.seen + (D.CARS[car.kind].load > 1000 ? 9 : 7), 0, 100);
    d.ev = roll(state, d, pv);
    const h = driverOf(state, d);
    const line = say(state, d, fly ? D.GO.vuelo : h ? D.GO.otro : D.GO.yo, { nombre: h ? first(h) : '', coche: car ? carText(car) : '', vuelta: when(state, d.trip.backV) });
    tell(state, d, [line], ctx.summary);
    IC.State.addLog(state, `Sale ${fly ? 'el vuelo' : 'el coche'} hacia ${cityOf(d).name}${needsGoods(d) ? ` con ${amount(d, p.lots.reduce((n, l) => n + l.g, 0))} de ${goodsText(d)}` : ''}.`, 'info');
    return true;
  }
  const carText = (car) => ({ pirri: 'mi coche', utilitario: 'el utilitario', furgoneta: 'la furgoneta', familiar: 'el familiar de la sillita', berlina: 'la berlina', funebre: 'el coche fúnebre', mudanzas: 'el camión de mudanzas' }[car.kind]);

  // Lo que va a pasar por el camino se decide al salir
  function roll(state, d, pv) {
    const n = state.deals;
    const t = d.trip;
    const home = d.kind === 'casa';
    const fly = d.kind === 'vuelo';
    const back = d.kind === 'compra';
    const from = back ? t.meetV + STAY : t.startV;
    const spot = {
      salida: () => from + t.one * between(0.04, 0.12),
      carretera: () => from + t.one * between(0.22, 0.85),
      destino: () => (back ? from + t.one * 0.05 : from + t.one * 0.96),
      entrada: () => from + t.one * 0.94,
    };
    const only = (e) => (!e.only || e.only === person(d.who).city) && (e.by === 'avion') === fly;
    const choose = (test) => {
      const list = Object.keys(D.EVENTS).filter((id) => only(D.EVENTS[id]) && test(D.EVENTS[id])).map((id) => ({ id, w: D.EVENTS[id].w * (n.recent.includes(id) ? 0.25 : 1) }));
      if (!list.length) return '';
      let r = Math.random() * list.reduce((s, x) => s + x.w, 0);
      return (list.find((x) => (r -= x.w) <= 0) || list[0]).id;
    };
    const make = (id, leg, atV) => {
      if (!id) return null;
      n.recent = [id].concat(n.recent).slice(0, 4);
      return { id, leg, atV: Math.round(atV), state: 'plan' };
    };
    if (!home) {
      for (const leg of pv.legs) {
        if (Math.random() < leg.risk) return make(choose((e) => e.bad && !e.people && e.leg.includes(leg.id)), leg.id, spot[leg.id]());
      }
    }
    // Con la gente que espera
    const p = home ? homeRisk(state, d) : pv.people;
    if (Math.random() < p) return make(choose((e) => e.bad && e.people && e.leg.includes(home ? 'casa' : 'destino') && !(back && e === D.EVENTS.rebaja)), home ? 'casa' : 'destino', t.meetV);
    if (fly || Math.random() > (home ? 0.45 : 0.62)) return null;
    const legs = home ? ['casa'] : back ? ['carretera'] : ['carretera', 'carretera', 'destino'];
    const leg = pick(legs);
    let at = leg === 'carretera' ? t.startV + t.one * between(0.25, 0.8) : t.meetV;
    if (leg === 'carretera' && Math.random() < 0.4) at = t.meetV + STAY + t.one * between(0.2, 0.7);
    if (leg === 'carretera' && minOf(at) < 420) return null; // De madrugada, que duerma todo el mundo
    return make(choose((e) => !e.bad && e.leg.includes(leg) && !(d.kind === 'porte' && e.people)), leg, at);
  }

  // Quien conduce te lo cuenta. Si no es El Pirri, él hace de altavoz
  function voiceOf(state, d) {
    const h = driverOf(state, d);
    return h ? (text) => `${first(h)}: «${text}»` : (text) => text;
  }

  // Lo probable que es que salga bien cada salida
  function chanceOf(state, d, o) {
    if (o.by === 'fijo') return o.p;
    const who = d.plan ? skillOf(state, d.plan.driver) || skillOf(state, 'pirri') : skillOf(state, 'pirri');
    // En el local, cualquiera de los tuyos que esté por allí
    const g = d.kind === 'casa' ? guards(state).filter((h) => awake(h, vNow(state))).sort((a, b) => b.work.lvl - a.work.lvl)[0] : guardOf(state, d);
    if (o.by === 'disc') {
      const pv = d.kind === 'casa' ? null : planned(state, d);
      const leg = pv && (pv.legs.find((l) => l.id === d.ev.leg) || pv.legs[0]);
      return clamp(o.base + (leg ? leg.disc : 60) * 0.0082, 0.1, 0.97);
    }
    if (o.by === 'maton') return clamp(o.base + (g ? 0.3 + g.work.lvl * 0.04 : 0) + (IC.State.getEffectiveStats(state).fuerza - 5) * 0.012, 0.08, 0.95);
    if (o.by === 'trato') return clamp(o.base + (trustOf(state, d.who) - 40) * 0.006, 0.1, 0.96);
    const n = o.by === 'mano' ? who.lvl * 0.07 + who.care * 0.08 : o.by === 'temple' ? who.care * 0.3 + (who.lvl - 1) * 0.025 : (who.wit - 0.85) * 0.75 + (who.lvl - 1) * 0.03;
    return clamp(o.base + n, 0.08, 0.96);
  }
  const DEPENDS = { disc: 'Depende de lo discreto que sea el coche', mano: 'Depende de quién conduce', temple: 'Depende de los nervios de quien conduce', labia: 'Depende de su labia', maton: 'Mejor si lleva escolta', trato: 'Depende de lo que se fíe de ti' };

  // Lo que puedes contestarle a quien conduce
  function eventOptions(state, d) {
    const e = d.ev && D.EVENTS[d.ev.id];
    if (!e) return [];
    return e.opts.map((o) => ({ id: o.id, label: o.label, chance: chanceOf(state, d, o), sure: o.by === 'fijo' && o.p >= 1, hint: [o.hint, DEPENDS[o.by]].filter(Boolean).join('. ') }));
  }

  function happen(state, d, v, ctx) {
    const e = D.EVENTS[d.ev.id];
    const text = voiceOf(state, d)(say(state, d, e.text));
    d.ev.text = text;
    d.ev.holdV = v;
    // Si te pilla durmiendo, decide quien conduce
    if (ctx.jump) {
      d.log.push({ from: 'client', text, vMin: v });
      settleEvent(state, d, e.own, true, ctx.summary);
      return;
    }
    d.ev.state = 'ask';
    d.ev.untilV = v + ASK_MINS;
    tell(state, d, [text], ctx.summary);
  }

  function choose(state, id, optId) {
    ensure(state);
    const d = byDeal(state, id);
    if (!d || !d.ev || d.ev.state !== 'ask') return fail('Eso ya está decidido.');
    if (!D.EVENTS[d.ev.id].opts.some((o) => o.id === optId)) return fail('No puedes contestar eso.');
    return ok('', { win: settleEvent(state, d, optId, false, null) });
  }

  function settleEvent(state, d, optId, alone, summary) {
    const v = vNow(state);
    const e = D.EVENTS[d.ev.id];
    const o = e.opts.find((x) => x.id === optId);
    const win = Math.random() < chanceOf(state, d, o);
    const fx = win || !o.lose ? o.win : o.lose;
    const voice = voiceOf(state, d);
    const held = v - (d.ev.holdV || v);
    Object.assign(d.ev, { state: 'done', opt: optId, win, alone });
    delay(state, d, held);
    const jailed = apply(state, d, fx);
    const lines = [voice(`${alone ? `${pick(D.ALONE)} ` : ''}${say(state, d, fx.text)}`)];
    if (jailed) lines.push(say(state, d, D.JAIL, { nombre: first(driverOf(state, d)) }));
    if (!alone) IC.Skills.practice(state, 'astucia', 0.12);
    tell(state, d, lines, summary, alone ? '' : `${o.label}.`);
    if (jailed) lockUp(state, d, summary);
    return win;
  }

  function delay(state, d, mins) {
    const t = d.trip;
    if (!t || !(mins > 0)) return;
    if (!t.met) {
      const was = t.meetV;
      if (vNow(state) >= was) t.meetV = was + mins; // Ya está en el sitio
      else {
        // Si iba con tiempo, el retraso se come la espera
        t.slow += mins;
        t.meetV = Math.max(d.dueV, t.startV + t.one + t.slow);
      }
      t.backV += t.meetV - was;
    } else t.backV += mins;
    [driverOf(state, d), guardOf(state, d)].forEach((h) => h && h.work.trip && (h.work.trip.endV = t.backV));
    if (d.plan) d.plan.backV = t.backV;
  }

  // Aplica lo que trae cada resultado. Devuelve si se llevan a quien conduce
  function apply(state, d, fx) {
    const t = d.trip;
    const h = driverOf(state, d);
    const car = carOf(state, d);
    if (fx.lose) t.lost = 1 - (1 - t.lost) * (1 - between(fx.lose[0], fx.lose[1]));
    if (fx.hours) delay(state, d, Math.round(fx.hours * 60));
    if (fx.pay) IC.Books.move(state, 'negocios', fx.pay > 0 ? -Math.min(state.cash, fx.pay) : -fx.pay);
    if (fx.seen && car) car.seen = clamp(car.seen + fx.seen, 0, 100);
    if (fx.heat) state.heat = clamp(state.heat + fx.heat, 0, 100);
    if (fx.short) t.short += fx.short;
    if (fx.owe) t.owe = Math.round(d.money * fx.owe);
    if (fx.back) t.back = fx.back;
    if (fx.cancel) t.cancel = true;
    if (fx.trust) befriend(state, d.who, fx.trust);
    if (fx.rel && !h) please(state, fx.rel, fx.rel > 0 ? 'Cuidaste de él en la carretera' : 'Le apretaste en la carretera');
    if (fx.loy && h) IC.Crew.shift(h, fx.loy);
    if (fx.respect) state.respect += fx.respect;
    if (fx.energy) state.energy = clamp((state.energy || 0) + fx.energy, 0, 100);
    if (fx.jail && h && Math.random() < fx.jail) return true;
    if (fx.jail && !h && Math.random() < fx.jail) t.lost = 1 - (1 - t.lost) * 0.7; // El Pirri siempre sabe por dónde salir
    return false;
  }

  // Detienen a quien conducía: adiós a la carga, y el coche al depósito
  function lockUp(state, d, summary) {
    const h = driverOf(state, d);
    const g = guardOf(state, d);
    const car = carOf(state, d);
    const grams = d.kind === 'compra' ? d.grams : (d.plan.lots || []).reduce((n, l) => n + l.g, 0);
    if (g && g.work.trip) g.work.trip = null;
    if (car) car.outV = vNow(state) + 2 * DAY;
    if (h) {
      h.work.trip = null;
      IC.Crew.arrest(state, h, 'ruta', summary || {}, { place: `la carretera de ${cityOf(d).name}`, g: Math.round(bulk(d.want.item, grams) * 0.6), text: d.kind === 'porte' ? 'un paquete' : `${amount(d, grams)} de ${goodsText(d)}` });
    }
    befriend(state, d.who, -5);
    end(state, d, 'preso', { n: 0, g: 0 });
    d.trip = null;
    sync(state, d, null, false);
  }

  // Cara a cara: se paga, se carga o se da media vuelta
  function meet(state, d) {
    const t = d.trip;
    t.met = true;
    const p = person(d.who);
    const late = t.startV + t.one + (t.slow || 0) - d.dueV;
    t.notes = [];
    if (t.cancel) return;
    if (late > LATEST) {
      t.cancel = true;
      t.notes.push('nuncaviene');
      befriend(state, d.who, -12);
      return;
    }
    const kept = 1 - t.lost;
    if (d.kind === 'porte') {
      t.cash = Math.round(d.money * Math.max(0, 1 - t.lost * 1.4) * (late > GRACE ? 0.9 : 1));
      return;
    }
    if (late > GRACE) {
      t.notes.push('tarde');
      befriend(state, d.who, -4);
    }
    if (d.kind === 'compra') {
      // Con quien aún no hay confianza, a veces la bolsa no es lo que decía la etiqueta
      const swap = Math.random() < clamp(0.16 - trustOf(state, d.who) * 0.002, 0, 0.12) && tierOf(d.want.q) > 1;
      t.goods = [{ strainId: d.want.strain, qualityId: swap ? { buena: 'neutra', excelente: 'buena' }[d.want.q] : d.want.q, g: d.grams }];
      t.swap = swap;
      return;
    }
    const total = d.plan.lots.reduce((n, l) => n + l.g, 0);
    const bad = d.plan.lots.filter((l) => !l.fits).reduce((n, l) => n + l.g, 0) / Math.max(1, total);
    const part = Math.min(1, (total * kept * (1 - t.back)) / d.grams);
    let pay = d.money * part * (late > GRACE ? 0.9 : 1);
    if (t.back) t.short = Math.max(0, t.short - t.back); // Paga lo que se queda
    pay *= 1 - Math.min(0.9, t.short);
    if (bad > 0.02) {
      // Entender ayuda; fiarse de ti, también
      if (Math.random() < clamp(p.eye * (0.45 + bad) * (1.25 - trustOf(state, d.who) * 0.005), 0.05, 0.98)) {
        pay *= 1 - 0.6 * bad;
        t.notes.push('pillado');
        befriend(state, d.who, -Math.round(8 + 12 * bad));
        please(state, -3, `Le colaste hierba floja a ${short(d.who)}`);
      } else t.notes.push('colado');
    }
    if (part < 0.93 && t.lost < 0.05 && !t.back) {
      t.notes.push('justo');
      befriend(state, d.who, -4);
    }
    t.cash = Math.round(pay);
    t.sold = Math.round(total * kept * (1 - t.back));
  }

  // De vuelta con lo que haya: se reparte, se guarda y se cuenta
  function arrive(state, d, ctx) {
    const v = vNow(state);
    const n = state.deals;
    const t = d.trip;
    const h = driverOf(state, d);
    const g = guardOf(state, d);
    const fly = d.kind === 'vuelo';
    const kept = 1 - t.lost;
    const lines = [];
    const f = friend(state, d.who);
    // Lo que no se ha vendido vuelve
    const left = needsGoods(d) ? (t.cancel ? kept : t.back ? kept * t.back : 0) : 0;
    if (left) store(state, d.plan.lots.map((l) => Object.assign({}, l, { g: Math.floor(l.g * left) })));
    if (d.kind === 'compra' && t.cancel) IC.Books.move(state, 'negocios', d.money);
    const share = state.era > 1 ? 0 : n.share / 100;
    let how = 'bien';
    let got = 0;
    if (d.kind === 'compra' && !t.cancel) {
      const goods = t.goods.map((l) => Object.assign({}, l, { g: Math.floor(l.g * kept) }));
      store(state, goods);
      got = goods[0].g;
      const cut = Math.round(d.money * 0.4 * share) + (h ? Math.round(d.money * 0.03) : 0);
      if (cut) IC.Books.move(state, 'negocios', -Math.min(state.cash, cut));
      how = got < d.grams * 0.75 ? (got ? 'poco' : 'nada') : 'bien';
      lines.push(say(state, d, how === 'nada' ? D.END.nada : D.END.compra, { g: weight(got) }));
      if (t.swap) lines.push(`Eso sí: al abrirla no era ${d.want.q === 'excelente' ? 'de la mejor' : 'tan buena'}. ${short(d.who)} dice que se habrá equivocado de saco. Ya.`);
      if (n.trunk.length) lines.push('No cabe todo en el almacén. Lo que sobra se queda en el maletero hasta que hagas sitio.');
    } else {
      const cut = Math.round(t.cash * share) + (h ? Math.round(t.cash * 0.03) : 0);
      const net = t.cash - cut;
      if (net > 0) IC.Books.move(state, 'negocios', net);
      got = t.cash;
      const full = d.money * 0.8;
      how = t.cash <= 0 ? 'nada' : t.cash < full ? 'poco' : 'bien';
      t.notes.forEach((k) => lines.push(say(state, d, D.CHEAT[k])));
      if (t.cancel) lines.push(d.kind === 'compra' ? 'El dinero vuelve a la caja, entero.' : left ? 'La carga está otra vez en el almacén.' : 'Eso es todo.');
      else if (how !== 'bien' || !t.notes.includes('pillado')) lines.push(say(state, d, how === 'bien' ? D.END[d.kind] : D.END[how], { n: money(t.cash) }));
      if (cut && t.cash > 0) lines.push(`Quitando ${[share ? 'mi parte' : '', h ? `la de ${first(h)}` : ''].filter(Boolean).join(' y ')}, te quedan ${money(net)} €.`);
      if (t.owe) {
        n.owed.push({ who: d.who, n: t.owe, v: v + rnd(1.6 * DAY, 2.6 * DAY) });
        lines.push(`Y ${short(d.who)} nos debe ${money(t.owe)} €.`);
      }
    }
    const big = d.kind === 'compra' ? d.money : t.cash;
    const good = how === 'bien' && !t.notes.includes('pillado');
    if (good) {
      befriend(state, d.who, 7 + (d.kind === 'compra' ? 0 : 1));
      please(state, 3, `Lo de ${short(d.who)} salió redondo`);
      state.respect += 2 + Math.floor(big / 1500);
    } else if (how === 'poco') {
      befriend(state, d.who, 1);
      state.respect += 1;
    }
    f.n += how === 'nada' ? 0 : 1;
    if (how !== 'nada') {
      n.done.n += 1;
      n.done.money += Math.round(big);
      if (needsGoods(d)) {
        n.done.sold += t.sold || 0;
        n.done.worth += Math.round(bulkWorth(state, d, t.sold || 0));
      }
    }
    if (h) {
      h.work.trip = null;
      h.work.busyV = v + 90;
      h.work.trips = (h.work.trips || 0) + 1;
      S.gain(state, h, 26 + (t.backV - t.startV) / 40, v);
      if (good) S.good(h, v, `lo del viaje a ${cityOf(d).name}`);
    }
    if (g) {
      g.work.trip = null;
      S.gain(state, g, 26, v);
    }
    state.heat = clamp(state.heat + (fly ? 0.6 : 1.2), 0, 100);
    end(state, d, how, { n: Math.round(d.kind === 'compra' ? d.money : t.cash), g: d.kind === 'compra' ? got : t.sold || 0, lost: t.lost });
    IC.State.addLog(state, d.kind === 'compra' ? `De vuelta de ${cityOf(d).name} con ${weight(got)} de ${goodsText(d)}.` : `Negocio con ${short(d.who)}: ${t.cash > 0 ? `${money(t.cash)} €` : 'no se cobra nada'}.`, how === 'bien' ? 'success' : 'warning');
    tell(state, d, lines, ctx.summary);
    afterTrip(state, d, ctx);
  }
  // Un kilo de hierba es un kilo; lo del laboratorio, lo que valdría en hierba
  const bulkWorth = (state, d, n) => (d.want.item ? (n * streetOf(state, d.want)) / 6.5 : n);

  // Lo que viene después de un viaje: su coche no da más de sí, o el tuyo ya les suena
  function afterTrip(state, d, ctx) {
    const n = state.deals;
    if (state.era > 1 || d.kind === 'casa' || d.kind === 'vuelo') return;
    const car = carOf(state, d);
    if (!ownCars(state).length && !n.told.comprar) {
      n.told.comprar = 1;
      IC.Pirri.post(state, D.BUYCAR.slice(), ctx.summary);
    } else if (car && !D.CARS[car.kind].own && car.seen >= 45 && !car.told) {
      car.told = 1;
      IC.Pirri.post(state, [pick(D.SEEN).replace('{coche}', carText(car))], ctx.summary);
    }
  }

  // =========================================================================
  // EL RELOJ
  // =========================================================================
  // Lo más tarde que puede salir el coche para llegar a tiempo de algo
  function leaveBy(state, d) {
    if (d.kind === 'casa') return d.dueV;
    if (d.plan) return d.plan.goV;
    const sel = auto(state, d);
    const p = preview(state, d, sel);
    return d.dueV - (p.one || cityOf(d).hours * 60) - 20;
  }

  function runDeal(state, d, v, ctx) {
    if (d.status === 'oferta') {
      if (v < d.untilV) return;
      please(state, -4, `No contestaste a lo de ${short(d.who)}`);
      end(state, d, 'tarde');
      tell(state, d, [say(state, d, D.LATE.oferta)], ctx.summary);
      rest(state, 1);
      return;
    }
    if (d.status === 'espera') {
      if (v >= d.replyV) respond(state, d, ctx.summary);
      return;
    }
    if (d.status === 'hecho') {
      const go = leaveBy(state, d);
      if (!d.plan) {
        if (!d.warned && v >= warnV(go)) warn(state, d, go, ctx);
        if (v < go) return;
        // Si se te ha pasado y os lleváis bien, lo prepara él
        const sel = auto(state, d);
        const p = preview(state, d, sel);
        if (relOf(state) >= 50 && !p.why && p.part >= 0.9 && !p.bad) {
          pack(state, d, sel, p);
          please(state, -1, 'Tuvo que prepararlo él');
          tell(state, d, [say(state, d, D.DIDIT)], ctx.summary);
        } else if (v >= go + (d.kind === 'casa' ? GRACE : LATEST - 30)) {
          miss(state, d, ctx);
          return;
        } else return;
      }
      if (v < d.plan.goV) return;
      if (d.kind === 'casa') {
        d.status = 'ruta';
        d.trip = { home: true, startV: v, meetV: v, backV: v, one: 0, lost: 0, short: 0, back: 0, cash: 0, met: false, cancel: false };
        d.ev = roll(state, d, null);
      } else if (!depart(state, d, v, ctx)) {
        if (v >= d.dueV - d.plan.one + LATEST) {
          unpack(state, d);
          miss(state, d, ctx);
        }
        return;
      }
    }
    if (d.status !== 'ruta') return;
    if (d.ev && d.ev.state === 'ask') {
      if (v >= d.ev.untilV) {
        please(state, -1, 'No le cogiste el teléfono en mitad de un viaje');
        settleEvent(state, d, D.EVENTS[d.ev.id].own, true, ctx.summary);
      }
      return;
    }
    if (d.ev && d.ev.state === 'plan' && v >= d.ev.atV) {
      happen(state, d, v, ctx);
      if (d.status !== 'ruta' || d.ev.state === 'ask') return;
    }
    const t = d.trip;
    if (!t.met && v >= t.meetV) meet(state, d);
    if (t.met && v >= t.backV) arrive(state, d, ctx);
  }

  // Avisa unas horas antes. Si toca de madrugada, la noche anterior
  function warnV(go) {
    const t = go - 420;
    return minOf(t) < 570 ? t - minOf(t) - 180 : t;
  }
  function warn(state, d, go, ctx) {
    d.warned = 1;
    const have = needsGoods(d) ? goodsFor(state, d).reduce((n, l) => n + l.grams, 0) : Infinity;
    const lines = [say(state, d, D.WARN[d.kind === 'casa' ? 'casa' : 'viaje'], { hora: hm(go) })];
    if (have < d.grams) lines[0] = say(state, d, D.WARN.poco);
    tell(state, d, lines, ctx.summary);
  }

  function miss(state, d, ctx) {
    befriend(state, d.who, -20);
    please(state, -9, `Dejamos plantad${person(d.who).f ? 'a' : 'o'} a ${short(d.who)}`);
    end(state, d, 'plantado');
    tell(state, d, [say(state, d, D.FAIL[d.kind === 'casa' ? 'casa' : 'viaje'])], ctx.summary);
  }

  // Va con el reloj de la banda, de diez en diez minutos
  function step(state, v, ctx) {
    const n = ensure(state);
    if (!n || !state.pirri || !state.pirri.metV) return;
    if (!n.nextV) n.nextV = Math.max(state.pirri.metV + Math.round(1.1 * DAY), v + rnd(90, 240));
    if (minOf(v) === 360) n.cars.forEach((c) => (c.seen = Math.max(D.CARS[c.kind].own ? 15 : 0, c.seen - 4)));
    if (n.trunk.length) emptyTrunk(state);
    catchUp(state);
    n.owed.filter((o) => v >= o.v).forEach((o) => {
      IC.Books.move(state, 'negocios', o.n);
      IC.Pirri.post(state, [`${short(o.who)} ha pagado lo que debía: ${money(o.n)} €. Con un detalle por la espera.`], ctx.summary);
    });
    n.owed = n.owed.filter((o) => v < o.v);
    n.list.slice().forEach((d) => live(d) && runDeal(state, d, v, ctx));
    // Algo nuevo, en horas de oficina y sin amontonar
    const hour = minOf(v) / 60;
    if (v < n.nextV || hour < 10 || hour >= 21 || n.list.filter(live).length >= room(state) || n.list.some((d) => d.status === 'oferta')) return;
    if (state.era < 2 && state.pirri.rel < 20) return; // Está harto: primero, hacer las paces
    const lots = S.goods(state, true).reduce((sum, l) => sum + l.grams, 0);
    if (!n.told.todo && lots < 60 && v - state.pirri.metV < 4 * DAY) return;
    if (!propose(state, ctx.summary)) n.nextV = v + 300;
    else rest(state, 0.5);
  }

  // =========================================================================
  // LOS COCHES
  // =========================================================================
  const places = (state) => 1 + Math.floor((state.buildings.garaje || 0) / 2);
  const inUse = (state, id) => state.deals.list.find((d) => live(d) && d.plan && d.plan.car === id) || null;

  function buyCar(state, kind) {
    const n = ensure(state);
    const C = D.CARS[kind];
    if (!n || !C || C.own) return fail('Ese coche no está a la venta.');
    if (ownCars(state).length >= places(state)) return fail(`No tienes dónde aparcarlo. ${(state.buildings.garaje || 0) < 6 ? 'Amplía el garaje' : 'Vende alguno'}.`);
    if (state.cash < C.price) return fail(`Necesitas ${money(C.price)} €.`);
    IC.Books.move(state, 'negocios', -C.price);
    n.cars.push({ id: `c${Date.now().toString(36)}${rnd(0, 1295).toString(36)}`, kind, seen: 0, v: vNow(state) });
    if (!n.told.primer) please(state, 4, 'Por fin hay coche de empresa');
    n.told.primer = n.told.comprar = 1;
    IC.State.addLog(state, `Compras un coche para la empresa: ${C.name.toLowerCase()} (-${money(C.price)} €).`, 'success');
    IC.Tell.say(state, 'coche', { item: C.name.toLowerCase(), cash: C.price });
    return ok(`${C.name}: ya es tuyo.`);
  }

  function sellCar(state, id) {
    const n = ensure(state);
    const car = n && n.cars.find((c) => c.id === id);
    if (!car || D.CARS[car.kind].own) return fail('Ese coche no es tuyo.');
    if (inUse(state, id)) return fail('Ese coche está cogido para un negocio.');
    const back = Math.round(D.CARS[car.kind].price * RESALE);
    n.cars = n.cars.filter((c) => c !== car);
    IC.Books.move(state, 'negocios', back);
    IC.Tell.say(state, 'vendo', { item: D.CARS[car.kind].name.toLowerCase(), cash: back });
    return ok(`Vendido por ${money(back)} €.`, { netCash: back });
  }

  function plates(state, id) {
    const n = ensure(state);
    const car = n && n.cars.find((c) => c.id === id);
    if (!car || D.CARS[car.kind].own) return fail('Ese coche no es tuyo.');
    if (car.seen < 8) return fail('A ese coche aún no lo conoce nadie.');
    if (state.cash < PLATES) return fail(`Necesitas ${IC.State.dots(PLATES)} €.`);
    IC.Books.move(state, 'negocios', -PLATES);
    car.seen = 0;
    car.told = 0;
    return ok('Matrícula nueva: para la policía es otro coche.');
  }

  function setShare(state, n) {
    const deals = ensure(state);
    const pct = Number(n);
    if (!deals || state.era > 1 || !D.SHARES[pct]) return fail('Ese reparto no vale.');
    if (deals.share === pct) return ok('');
    const up = pct > deals.share;
    deals.share = pct;
    please(state, up ? 3 : -4, up ? 'Le subiste su parte' : 'Le bajaste su parte');
    IC.Pirri.post(state, [D.SHARES[pct].say], null);
    return ok(`Desde ahora, El Pirri se lleva ${D.SHARES[pct].label.toLowerCase()} de cada negocio.`);
  }

  // =========================================================================
  // LO QUE SE VE
  // =========================================================================
  // Por dónde va el viaje, de 0 a 1, y en qué punto está
  function progress(state, d) {
    const t = d.trip;
    if (!t || t.home) return { p: 1, text: 'En el local', back: false };
    const v = vNow(state);
    const span = Math.max(1, t.backV - t.startV);
    const hold = d.ev && d.ev.state === 'ask' ? d.ev.holdV : v;
    const p = clamp((hold - t.startV) / span, 0, 1);
    const city = cityOf(d).name;
    const text = d.ev && d.ev.state === 'ask' ? D.EVENTS[d.ev.id].title : !t.met ? (hold >= t.meetV - 5 || hold - t.startV >= t.one ? `En ${city}` : `Camino de ${city}`) : hold < t.meetV + STAY ? `En ${city}` : 'De vuelta';
    return { p, text, back: t.met && hold >= t.meetV + STAY, meet: (t.meetV - t.startV) / span };
  }

  // En qué está cada negocio, en una línea
  function stateOf(state, d) {
    if (d.status === 'oferta') return { tone: 'hot', text: d.final ? 'Es su última palabra' : 'Espera tu respuesta', till: d.untilV };
    if (d.status === 'espera') return { tone: 'off', text: `Esperando a que conteste ${short(d.who)}` };
    if (d.status === 'hecho') {
      if (d.plan) return { tone: 'ok', text: d.kind === 'casa' ? `Todo apartado. Viene ${when(state, d.dueV)}` : `${d.kind === 'vuelo' ? 'Vuela' : 'Sale'} ${when(state, d.plan.goV)}` };
      const go = leaveBy(state, d);
      return { tone: go - vNow(state) < 420 ? 'hot' : 'mid', text: d.kind === 'casa' ? `Aparta la mercancía antes de ${when(state, d.dueV)}` : `Prepáralo antes de ${when(state, go)}` };
    }
    if (d.status === 'ruta') return d.ev && d.ev.state === 'ask' ? { tone: 'hot', text: `${D.EVENTS[d.ev.id].title}. Te preguntan qué hacer`, till: d.ev.untilV } : { tone: 'ok', text: `${progress(state, d).text}. Vuelve ${when(state, d.trip.backV)}` };
    const R = { bien: ['ok', 'Salió bien'], poco: ['mid', 'Salió a medias'], nada: ['bad', 'No se cobró nada'], preso: ['bad', 'Acabó con una detención'], plantado: ['bad', 'No fuimos a la cita'], anulado: ['off', 'Lo anulaste'], no: ['off', 'Dijiste que no'], tarde: ['off', 'No contestaste a tiempo'] };
    if (d.result.how === 'nada' && !d.closedV) return { tone: 'off', text: `${short(d.who)} se levantó de la mesa` };
    const [tone, text] = R[d.result.how] || ['off', 'Terminado'];
    return { tone, text };
  }

  // Lo que toca hoy, para el parte de la mañana
  function agenda(state) {
    if (!state.deals) return [];
    const today = IC.State.getVirtualDay(vNow(state));
    return state.deals.list
      .filter(live)
      .map((d) => {
        if (d.status === 'hecho' && d.kind === 'casa' && IC.State.getVirtualDay(d.dueV) === today) return `Hoy a las ${hm(d.dueV)} viene ${short(d.who)}${d.plan ? '' : ', y aún hay que apartar lo suyo'}.`;
        if (d.status === 'hecho' && d.kind !== 'casa') {
          const go = leaveBy(state, d);
          if (IC.State.getVirtualDay(go) === today) return `Hoy a las ${hm(go)} hay que salir hacia ${cityOf(d).name}${d.plan ? '' : ', y no hay nada preparado'}.`;
        }
        if (d.status === 'ruta' && d.trip && !d.trip.home && IC.State.getVirtualDay(d.trip.backV) === today) return `El coche de ${cityOf(d).name} vuelve hoy a las ${hm(d.trip.backV)}.`;
        return '';
      })
      .filter(Boolean)
      .slice(0, 2);
  }

  // Cuándo tiene que salir quien ya está apuntado a un viaje: hasta entonces puede hacer otros, si vuelve a tiempo
  function bookedV(state, id) {
    const list = state.deals ? state.deals.list.filter((d) => d.status === 'hecho' && d.plan && (d.plan.driver === id || d.plan.guard === id)).map((d) => d.plan.goV) : [];
    return list.length ? Math.min(...list) : Infinity;
  }
  // El Pirri se va: lo que hay a medias lo sigue tu gente
  function handOver(state) {
    if (!state.deals) return;
    const from = IC.Pirri.voice(state);
    state.deals.list.filter(live).forEach((d) => {
      if (d.plan && isPirri(d.plan.driver) && d.status === 'hecho') unpack(state, d);
      if (!from || d.face === from.id) return;
      IC.Pirri.thread(state, { key: 'dealId', id: d.id, kind: 'deal', who: { id: d.face, name: d.sender, tag: d.tag }, log: d.log, wait: false, live: false }, null, false);
      IC.Pirri.phones(state).forEach((phone) => phone.messages.forEach((m) => m.dealId === d.id && (m.dealId = `${d.id}_antes`)));
      Object.assign(d, { face: from.id, sender: from.name, tag: from.tag, log: d.log.filter((l) => l.from !== 'me').slice(-1) });
      sync(state, d, null, true);
    });
  }
  // Quien se conecta después también tiene que ver lo que hay abierto
  function catchUp(state) {
    state.deals.list.filter(live).forEach((d) => IC.Pirri.phones(state).some((p) => !p.messages.some((m) => m.dealId === d.id)) && sync(state, d, null, false));
  }
  const pirriTrip = (state) => (state.deals ? state.deals.list.find((d) => d.status === 'ruta' && d.plan && isPirri(d.plan.driver)) : null) || null;

  function signature(state) {
    const n = state.deals;
    if (!n) return '';
    return [
      n.list.map((d) => [d.id, d.status, d.money, d.grams, d.plan ? `${d.plan.car}${d.plan.driver}${d.plan.guard}${d.plan.lots.length}` : '', d.ev ? d.ev.state : '', d.trip ? Math.round(progress(state, d).p * 60) : '', d.log.length].join('.')).join(),
      n.cars.map((c) => [c.id, c.seen, c.outV || 0].join('.')).join(),
      Object.entries(n.people).map(([id, f]) => `${id}${f.trust}`).join(),
      n.share, n.trunk.length, n.owed.length, n.done.n,
    ].join('|');
  }

  IC.Deals = {
    CARS: D.CARS, MORE_DAYS, PLATES, RESALE, GRACE,
    ensure, step, byId: byDeal, live, waits, answer, ask, prep, undo, cancel, choose,
    preview, auto, autoLots, goodsFor, goodsOther, opinion, askLimits, eventOptions,
    carsOf, ownCars, roomOf, places, inUse, buyCar, sellCar, plates, setShare,
    drivers, guards, goodsText, amount, lotText, lotName, niceMoney, niceGrams, when, dueIf, leaveBy, stateOf, progress, agenda, handOver,
    cityOf, person, short, trustOf, relOf, streetOf, travels, needsGoods, fits, bookedV, pirriTrip, signature,
    _test: { propose, create, choices, respond, judge, roll, starter, depart, meet, arrive, settleEvent, chanceOf, bestTier },
  };
})(window);
