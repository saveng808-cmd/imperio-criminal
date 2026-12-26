// Imperio Criminal — core/market.js
// Los precios de la calle no están quietos. Cambian cada mañana, a las seis, y los mueven tres cosas:
//   - la marea: hay semanas que una variedad gusta más y semanas que menos. Sale de la seed: es la misma para todos
//   - lo que vendéis: si el barrio está lleno de la misma, baja. Se le pasa en unos días
//   - lo que ocurre: un camión parado, un barco que llega, una canción. Se oye en El Patio la víspera (data/market.js) y no
//     siempre es verdad. A un proveedor que se fíe de ti se lo puedes preguntar, y a él sí le puedes creer
// Todo el que pregunta un precio lo hace en data/catalog.js, que mira aquí: clientes, tu gente, misiones y vecinos cuentan con
// lo mismo. Los proveedores lo notan solo a medias: cuando algo sube le ganas más, y cuando baja, menos.
//
// state.market = {
//   from, day: el primer día y el último hecho,  nextV: cuándo se oye algo,  n: cuántos rumores van
//   f: { [variedad]: lo que se paga hoy, siendo 1 lo de siempre },  was: lo de ayer,  why: { [variedad]: 'glut|up|down|e<rumor>' }
//   sold: { [variedad]: gramos vendidos, contando cada día menos los de antes },  hist: { [variedad]: los últimos días }
//   ev: [{ id, k, t, s, who, v, day, ok, sure }] los rumores: clase, historia, variedad, quién y cuándo lo dice, el día que se
//     nota, si es verdad (a los invitados no se les manda) y lo que ha dicho un proveedor ({ by, ok }). Con me, lo hacéis correr vosotros
//   rec: { [quién]: [aciertos, rumores] },  past: las últimas historias contadas
// }

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.MarketData;

  const DAY = 1440;
  const OPENS = 6 * 60;
  const [LOW, HIGH] = [0.76, 1.22];
  const BASE = 0.02; // Lo que se paga de más por lo que no habéis tocado: compensa lo que baja lo que vendéis
  const TIDE = { size: 0.07, days: 5 };
  const GLUT = 0.15; // Lo más que baja por mucho que vendáis
  const DEPTH = [35, 180, 700, 2500]; // Gramos al día de la misma que el barrio se traga sin que se note mucho, según la Era
  const FADE = 0.6; // De lo vendido, lo que aún cuenta al día siguiente
  const SHAPE = [1, 0.9, 0.6, 0.3]; // Cómo se pasa lo que ha ocurrido, día a día
  const EASE = 3; // Los días que tarda en moverse del todo una partida que empieza, o que viene de cuando no se movía
  const HEARD = [11 * 60, 20 * 60]; // Entre qué horas se oye algo
  const CHANCE = 0.72;
  const MOST = 3; // Los que puede haber a la vez
  const REST = 5; // Días hasta que se vuelve a hablar de la misma
  const HALF = 0.5; // Lo que notan los proveedores
  const NOTE = 5; // Por debajo de este tanto por ciento, para el jugador está como siempre
  const KEEP = 8;

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const tenth = (n) => Math.round(n * 10) / 10;
  const cent = (n) => Math.round(n * 100) / 100;
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - OPENS) / DAY);
  const ready = (state) => (state.tutorialStep || 0) >= 3;
  const always = () => Object.keys(IC.Catalog.WEED_STRAINS); // Las de siempre. Las que creáis no salen al recorrerlo
  const nameOf = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;

  // Un número fijo entre 0 y 1 para cada texto. Se revuelve bien: los de dos días seguidos no se pueden parecer
  function noise(str) {
    let h = IC.State.hashString(str) | 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // =========================================================================
  // LO QUE CUESTA HOY
  // =========================================================================
  let cur = {}; // La de la partida que se está viendo: quien pregunta un precio no lleva la partida encima
  const use = (state) => (cur = (state && state.market && state.market.f) || {});
  const factor = (id) => (has(cur, id) ? cur[id] : 1);
  const pct = (id) => Math.round((factor(id) - 1) * 100);
  const times = (base, k) => (k === 1 ? base : Math.max(1, tenth(base * k)));
  const street = (id, base) => times(base, factor(id));
  const trade = (id, base) => times(base, 1 + (factor(id) - 1) * HALF);

  function ensure(state) {
    const m = state.market;
    if (!m || typeof m !== 'object' || !m.f || !Array.isArray(m.ev)) {
      const day = dayOf(vNow(state));
      state.market = { from: day, day, nextV: (day + 1) * DAY + rnd(HEARD[0], HEARD[0] + 180), n: 0, f: {}, was: {}, why: {}, sold: {}, hist: {}, ev: [], rec: {} };
      use(state);
    }
    return state.market;
  }

  // =========================================================================
  // CADA MAÑANA
  // =========================================================================
  // De -1 a 1, sin saltos: cada pocos días cambia de rumbo, y cada variedad por su cuenta
  function tide(seed, id, day) {
    const at = day / TIDE.days + noise(`${id}:marea:${seed}`) * 7;
    const k = Math.floor(at);
    const t = at - k;
    const knot = (n) => noise(`${n}:${id}:marea:${seed}`) * 2 - 1;
    return knot(k) + (knot(k + 1) - knot(k)) * t * t * (3 - 2 * t);
  }
  const depthOf = (state) => DEPTH[state.era] || DEPTH[DEPTH.length - 1];
  const sizeOf = (e, day) => {
    const K = D.KINDS[e.k];
    const n = day - e.day;
    return K && e.ok && n >= 0 && n < K.days ? K.size * SHAPE[n] : 0;
  };
  const isOn = (e, day) => !!sizeOf(e, day);

  // Lo que se paga ese día por una, y por qué
  function level(state, m, id, day) {
    const mine = IC.Breed.isMade(id); // Las que creáis solo las vendéis vosotros: ni gustan por temporadas ni se habla de ellas
    const calm = clamp((day - m.from) / EASE, 0, 1);
    const list = [
      ['', (mine ? 0 : BASE) * calm],
      ['tide', mine ? 0 : TIDE.size * tide((state.world && state.world.seed) || '', id, day) * calm],
      ['glut', -GLUT * (1 - Math.exp(-(m.sold[id] || 0) / depthOf(state))) * calm],
    ].concat(m.ev.filter((e) => e.s === id).map((e) => [`e${e.id}`, sizeOf(e, day)]));
    const f = clamp(cent(1 + list.reduce((n, x) => n + x[1], 0)), LOW, HIGH);
    if (Math.abs(f - 1) * 100 < NOTE) return { f, why: '' };
    const most = list.filter((x) => x[0] && x[1] * (f - 1) > 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    return { f, why: !most ? '' : most[0] === 'tide' ? (f > 1 ? 'up' : 'down') : most[0] };
  }

  function open(state, m, day) {
    // Lo que se decía ayer: hoy se ve si era verdad
    m.ev.forEach((e) => {
      if (e.day !== day || e.done) return;
      e.done = 1;
      if (e.me) return;
      const r = (m.rec[e.who] = m.rec[e.who] || [0, 0]);
      r[1] += 1;
      if (e.ok) r[0] += 1;
    });
    m.was = m.f;
    m.f = {};
    m.why = {};
    always()
      .concat(Object.keys(m.sold).filter((id) => IC.Breed.isMade(id)))
      .forEach((id) => {
        const { f, why } = level(state, m, id, day);
        if (f !== 1) m.f[id] = f;
        if (why) m.why[id] = why;
        m.hist[id] = (m.hist[id] || []).concat(f).slice(-KEEP);
      });
    Object.keys(m.hist).forEach((id) => !IC.Catalog.WEED_STRAINS[id] && delete m.hist[id]);
    Object.keys(m.sold).forEach((id) => {
      m.sold[id] = tenth(m.sold[id] * FADE);
      if (m.sold[id] < 1) delete m.sold[id];
    });
    m.ev = m.ev.filter((e) => day - e.day <= REST);
    m.day = day;
  }

  // =========================================================================
  // LO QUE SE DICE
  // =========================================================================
  // Se habla sobre todo de lo que os toca: lo que tenéis, lo que habéis plantado y lo que hay en la mesa de los proveedores
  function strainFor(state, m) {
    const w = {};
    always().forEach((id) => (w[id] = 0.25));
    const seen = {};
    const add = (id, n, why) => {
      if (!has(w, id) || seen[`${why}:${id}`]) return;
      seen[`${why}:${id}`] = 1;
      w[id] += n;
    };
    IC.State.getSlots(state).forEach((l) => l && l.strainId && add(l.strainId, 3, 'tengo'));
    Object.values(state.grow || {}).forEach((b) => b && b.strainId && add(b.strainId, 2.5, 'planta'));
    IC.Supplier.list(state).forEach((d) => (state.street.employers[d.id].stock || []).forEach((l) => add(l.strainId, 1.5, 'mesa')));
    (state.phone.contacts || []).forEach((c) => c.liked && add(c.liked.strainId, 0.6, 'gusta'));
    m.ev.forEach((e) => delete w[e.s]);
    const ids = Object.keys(w);
    let r = Math.random() * ids.reduce((n, id) => n + w[id], 0);
    return ids.find((id) => (r -= w[id]) <= 0) || ids[0];
  }

  function rumour(state, m, v) {
    const day = dayOf(v);
    if (m.ev.filter((e) => !e.done || isOn(e, day)).length >= MOST || Math.random() > CHANCE) return;
    const s = strainFor(state, m);
    // Lo que está caro es más fácil que baje, y al revés
    const up = Math.random() < clamp(0.52 - ((has(m.f, s) ? m.f[s] : 1) - 1) * 2.2, 0.15, 0.85);
    const lately = m.ev.slice(-4);
    const all = Object.keys(D.KINDS).filter((k) => D.KINDS[k].w && D.KINDS[k].size > 0 === up);
    // Ninguna historia se repite hasta que han salido casi todas
    const past = m.past || [];
    const unsaid = (x) => D.KINDS[x].tales.map((_, i) => i).filter((i) => !past.includes(`${x}${i}`));
    const rest = all.filter((x) => !lately.some((e) => e.k === x));
    const news = rest.filter((x) => unsaid(x).length);
    const list = news.length ? news : rest.length ? rest : all;
    let r = Math.random() * list.reduce((n, k) => n + D.KINDS[k].w, 0);
    const k = list.find((x) => (r -= D.KINDS[x].w) <= 0) || list[0];
    const people = D.KINDS[k].who.filter((id) => !lately.some((e) => e.who === id));
    const who = pick(people.length ? people : D.KINDS[k].who);
    const age = (i) => past.lastIndexOf(`${k}${i}`);
    const t = unsaid(k).length ? pick(unsaid(k)) : D.KINDS[k].tales.map((_, i) => i).sort((a, b) => age(a) - age(b))[0];
    m.past = past.concat(`${k}${t}`).slice(-18);
    m.n += 1;
    m.ev.push({ id: m.n, k, t, s, who, v, day: day + 1, ok: Math.random() * 100 < D.TRUE[who] ? 1 : 0 });
  }

  // Lo que ha pasado con lo tuyo esta mañana, en una línea del registro
  function note(state, m) {
    const owned = goods(state);
    const top = Object.keys(owned)
      .map((id) => ({ id, now: Math.round(((m.f[id] || 1) - 1) * 100), step: Math.round(((m.f[id] || 1) - (m.was[id] || 1)) * 100) }))
      .filter((x) => Math.abs(x.now) >= NOTE && Math.abs(x.step) >= NOTE && x.now * x.step > 0)
      .sort((a, b) => Math.abs(b.step) - Math.abs(a.step))[0];
    if (top) IC.State.addLog(state, `En la calle, la ${nameOf(top.id)} se paga hoy un ${Math.abs(top.now)} % ${top.now > 0 ? 'más' : 'menos'}.`, top.now > 0 ? 'success' : 'info');
  }

  function tick(state) {
    if (!ready(state)) return use(state);
    const m = ensure(state);
    const v = vNow(state);
    const day = dayOf(v);
    if (v >= m.nextV) {
      rumour(state, m, m.nextV > v - DAY ? m.nextV : v);
      m.nextV = (Math.max(day, dayOf(m.nextV)) + 1) * DAY + rnd(HEARD[0], HEARD[1]);
    }
    if (day > m.day) {
      for (let d = Math.max(m.day + 1, day - KEEP); d <= day; d++) open(state, m, d);
      note(state, m);
    }
    use(state);
  }

  // Una venta en el barrio, la haga quien la haga
  function sold(state, id, grams) {
    if (!ready(state) || !(grams > 0) || !IC.Catalog.WEED_STRAINS[id]) return;
    const m = ensure(state);
    m.sold[id] = tenth((m.sold[id] || 0) + grams);
  }

  // =========================================================================
  // PARA LAS PANTALLAS (también en el navegador de un invitado)
  // =========================================================================
  function goods(state) {
    const out = {};
    IC.State.getSlots(state).forEach((l) => l && l.grams > 0 && l.strainId && !IC.State.isContrabandSlot(l) && (out[l.strainId] = (out[l.strainId] || 0) + l.grams));
    ((state.street && state.street.inventory) || []).forEach((l) => l.grams > 0 && !has(out, l.strainId) && (out[l.strainId] = l.grams));
    Object.values(state.grow || {}).forEach((b) => b && b.strainId && !has(out, b.strainId) && (out[b.strainId] = 0));
    return out;
  }

  // Si no jugáis solos o ya tenéis gente, lo vendido es cosa de varios
  const several = (state) => state.era > 0 || IC.Coop.isGuest() || Object.keys((state.coop && state.coop.profiles) || {}).length > 0;

  function whyOf(state, id) {
    const m = state.market;
    const w = m && m.why ? m.why[id] : '';
    if (!w) return '';
    if (w === 'glut') return several(state) ? 'Habéis vendido mucha estos días' : 'Has vendido mucha estos días';
    if (w === 'up') return 'Estos días gusta más';
    if (w === 'down') return 'Estos días gusta menos';
    const e = m.ev.find((x) => `e${x.id}` === w);
    return e ? D.KINDS[e.k].why : '';
  }

  const sayOf = (e, i) => D.KINDS[e.k].tales[e.t][i || 0].replace(/\{s\}/g, nameOf(e.s));
  // Los que se han dicho y aún cuentan: los de mañana y los que están pasando. Y los falsos de hoy, para que se sepa
  function talk(state) {
    const m = state.market;
    if (!m) return [];
    const v = vNow(state);
    const day = dayOf(v);
    return m.ev
      .filter((e) => !e.me && e.v <= v && (!e.done || isOn(e, day) || (!e.ok && e.day === day)))
      .map((e) => ({
        id: e.id, s: e.s, name: nameOf(e.s), who: e.who, up: D.KINDS[e.k].size > 0, why: D.KINDS[e.k].why,
        text: sayOf(e), at: from(e), first: e.day === day, when: !e.done ? 'soon' : e.ok ? 'on' : 'no', sure: e.sure || null, rec: m.rec[e.who] || null,
      }))
      .reverse();
  }

  // --- PREGUNTÁRSELO A UN PROVEEDOR (core/supplier.js) ---
  // Lo de mañana que aún no le has preguntado y que nadie te ha aclarado. Primero, lo que tenga él en la mesa
  function toAsk(state, empId) {
    const m = state.market;
    if (!m) return null;
    const v = vNow(state);
    const list = m.ev.filter((e) => !e.me && !e.done && !e.sure && e.v <= v && !(e.asked || []).includes(empId));
    const table = ((state.street.employers[empId] || {}).stock || []).map((l) => l.strainId);
    const e = list.find((x) => table.includes(x.s)) || list[0];
    return e ? { id: e.id, s: e.s, who: e.who, text: `¿Es verdad lo de la ${nameOf(e.s)}?` } : null;
  }
  // Solo en el navegador que lleva la partida: los invitados no saben si es verdad
  function answer(state, empId, trust, id) {
    const e = (state.market ? state.market.ev : []).find((x) => x.id === id && !x.done);
    if (!e || !D.ASK[empId]) return null;
    e.asked = (e.asked || []).concat(empId);
    const knows = Math.random() < clamp(0.1 + (trust || 0) / 45, 0, 1);
    if (knows) e.sure = { by: empId, ok: e.ok };
    const key = !knows ? 'dunno' : !e.ok ? 'no' : D.KINDS[e.k].size > 0 ? 'up' : 'down';
    return { key, knows, ok: !!e.ok, up: D.KINDS[e.k].size > 0, s: e.s, text: pick(D.ASK[empId][key]).replace(/\{s\}/g, nameOf(e.s)) };
  }

  // --- CORRER LA VOZ (core/patio.js) ---
  // De cuáles de las que tienes: ni de la que ya se habla ni de la que ya está por las nubes. why: por qué ahora no se puede
  const AGAIN = 4; // Días hasta que el barrio se vuelve a creer algo vuestro
  function voices(state) {
    const m = state.market;
    if (!m) return { ids: [], why: 'Aún es pronto para eso' };
    const day = dayOf(vNow(state));
    const owned = goods(state);
    const have = Object.keys(owned).filter((id) => owned[id] > 0 && !IC.Breed.isMade(id));
    if (!have.length) return { ids: [], why: 'No tienes nada que vender' };
    if (m.ev.some((e) => e.me && day + 1 - e.day < AGAIN)) return { ids: [], why: 'El barrio aún se acuerda de la última vez' };
    const ids = have.filter((id) => factor(id) < 1.12 && !m.ev.some((e) => e.s === id && (!e.done || isOn(e, day)))).sort((a, b) => owned[b] - owned[a]);
    return { ids: ids.slice(0, 5), why: ids.length ? '' : 'De lo tuyo ya habla todo el mundo' };
  }
  function spread(state, me, s, ok) {
    const m = ensure(state);
    const v = vNow(state);
    m.n += 1;
    m.ev.push({ id: m.n, k: 'voz', t: 0, s, who: '', me, v, day: dayOf(v) + 1, ok: ok ? 1 : 0, told: 3 });
  }

  // --- PARA EL PATIO (core/patio.js) ---
  const from = (e) => e.day * DAY + OPENS; // Cuándo se nota
  const fresh = (state, v) => (state.market ? state.market.ev.find((e) => !e.told && e.v <= v && v < from(e)) || null : null);
  const settled = (state, v) => (state.market ? state.market.ev.find((e) => e.told === 1 && e.done && v >= from(e) + 60 && v < from(e) + 20 * 60 && (!e.ok || e.id % 3)) || null : null);

  // Lo que se le manda a un invitado: todo menos si lo que se dice es verdad
  const forGuest = (m) => Object.assign({}, m, { ev: m.ev.map((e) => (e.done ? e : Object.assign({}, e, { ok: undefined }))) });

  // Para saber cuándo hay que volver a pintar
  const signature = (state) => (state.market ? `${state.market.day}|${state.market.ev.map((e) => [e.id, e.done, e.sure ? e.sure.ok : '', (e.asked || []).length].join(':')).join()}` : '');

  IC.Market = {
    use, factor, pct, street, trade, ensure, tick, sold, goods, whyOf, talk, sayOf, toAsk, answer, fresh, settled, voices, spread, forGuest, nameOf, signature,
    NOTE, _test: { open, rumour, level, tide, dayOf, DEPTH },
  };
})(window);
