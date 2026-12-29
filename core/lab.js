// Imperio Criminal — core/lab.js
// El laboratorio (Era II en adelante). Cada nivel trae una mesa; en cada mesa se sienta un químico y saca lotes. Lo bien
// que salen depende de su especialidad, de su oficio, de cómo os lleváis y de lo que le aprietes. A medio lote te hacen
// preguntas (data/lab.js, ASKS), que van por el mismo camino que los demás asuntos de tu gente (core/crew.js).
//
// state.lab = {
//   desks: [{ who, item, size, mat, repeat, gear, batch, last }]   una mesa por nivel, hasta cuatro
//     batch: { item, size, mat, v, work, need, units, q, more, lost, slip, check, av, ran, askAt, events, wait }
//   mat: cajas de material { base, fine }; order: el pedido en camino { base, fine, v }; auto: que lo pida el contable
//   hood: extractor; stamp: { shape, color, rep }; night: lo vendido esta noche { n, sold }; buzz: { n, k }; cat: el gato
//   activeBatch: un lote del laboratorio de antes, que aún acaba en core/tick.js
// }
// De tu gente: h.work.learn (0 a 1, lo que lleva aprendido de su segunda especialidad) y h.work.done (lo ya preguntado).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.LabData;
  const S = IC.Staff;

  const DAY = 1440;
  const STEP = 10;
  const OPEN = 10; // De 10:00 a 22:00
  const SHUT = 22;
  const MOST = 4; // Mesas
  const REST = [0.3, 0.5]; // El reposo sigue solo, haya alguien o no
  const CHECK_FROM = 0.5;
  const STAMP_COST = 120;
  const NOTES = 4; // Lo que suman los apuntes de El Profesor

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hourOf = (v) => (((Math.floor(v) % DAY) + DAY) % DAY) / 60;
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const first = (h) => IC.State.firstName(h.name);
  const pay = (state, n) => IC.Books.move(state, 'lab', n);

  const nameOf = (itemId) => (IC.Catalog.CONTRABAND_CATALOG[itemId] || { name: 'eso' }).name;
  const unitOf = (itemId) => (IC.Catalog.CONTRABAND_CATALOG[itemId] || {}).unit || 'g';
  const amount = (itemId, n) => (unitOf(itemId) === 'u' ? `${money(n)} ${itemId === 'extasis' ? 'pastillas' : 'uds'}` : IC.State.formatWeight(n));
  const inText = (itemId) => (itemId === 'mdma' || itemId === 'purple_drank' ? nameOf(itemId) : nameOf(itemId).toLowerCase());

  // =========================================================================
  // LAS MESAS
  // =========================================================================
  const levelOf = (state) => state.buildings.enfermeria || 0;
  const isOpen = (state) => state.era > 0 && levelOf(state) > 0;
  const deskCount = (state) => (state.era > 0 ? Math.min(MOST, levelOf(state)) : 0);
  const freshDesk = () => ({ who: '', item: '', size: 'normal', mat: 'base', repeat: false, gear: 0, batch: null, last: null });

  function ensure(state) {
    if (!(state.era > 0)) return null;
    if (!state.lab || typeof state.lab !== 'object') state.lab = { activeBatch: null };
    const L = state.lab;
    if (!Array.isArray(L.desks)) {
      Object.assign(L, { desks: [], mat: { base: 0, fine: 0 }, order: null, auto: false, hood: 0, stamp: { shape: 'corona', color: 'rosa', rep: 28, chosen: false }, night: { n: 0, sold: {} }, buzz: null, asked: [], cat: false, openV: 0, scareV: -99999 });
    }
    while (L.desks.length < deskCount(state)) L.desks.push(freshDesk());
    // La primera vez, unas cajas para empezar
    if (isOpen(state) && !L.openV) {
      L.openV = vNow(state);
      L.mat.base += 6;
    }
    return L;
  }

  const deskOf = (state, id) => (state.lab && state.lab.desks ? state.lab.desks.find((d) => d.who === id) : null) || null;
  const chemistOf = (state, d) => (d && d.who ? IC.Crew.byId(state, d.who) : null);
  const inHours = (v) => hourOf(v) >= OPEN && hourOf(v) < SHUT;
  const isAt = (h, v) => !!h && S.present(h) && inHours(v);

  // --- EN QUÉ DESTACA CADA UNO ---
  const specsOf = (h) => D.SPECS[h.face || IC.Crew.faceOf(h.name)] || ['mdma', 'extasis'];
  const learnt = (h) => !!h.work && (h.work.learn || 0) >= 1;
  function fitOf(h, itemId) {
    const [main, second] = specsOf(h);
    return itemId === main ? 'main' : itemId === second && learnt(h) ? 'second' : 'none';
  }

  // Lo que falta para poder hacer algo. '' = se puede
  function lockOf(state, itemId) {
    const g = D.GOODS[itemId];
    if (!g) return 'Eso no se hace aquí';
    if (state.era < g.era) return `En la Era ${['I', 'II', 'III', 'IV'][g.era]}`;
    return levelOf(state) < g.lab ? `Laboratorio de nivel ${g.lab}` : '';
  }
  const goods = () => Object.keys(D.GOODS);
  // Al fichar solo aparece gente que ya podría trabajar aquí
  function useful(state, faceId) {
    const g = D.GOODS[(D.SPECS[faceId] || [])[0]];
    return !!g && state.era >= g.era && Math.max(1, levelOf(state)) >= g.lab;
  }
  const boxesFor = (itemId, size) => Math.max(1, Math.ceil(D.GOODS[itemId].boxes * D.SIZES[size].box));

  // =========================================================================
  // CÓMO DE BIEN SALE
  // =========================================================================
  const BASE = 30;
  const TIERS = [[84, 'excelente'], [62, 'buena'], [40, 'neutra'], [-999, 'mala']];
  const qualityAt = (pts) => TIERS.find(([min]) => pts >= min)[1];
  // Lo que hace vuestra relación con el lote: calidad y ritmo
  const BOND = { equipo: [5, 1.05], amigos: [8, 1], trabajo: [0, 1], nuevo: [0, 1], distancia: [-4, 0.92], miedo: [-8, 1.06] };

  // Lo que pone quien trabaja, según cómo está ahora: cuidado, relación y presión
  const stateOf = (h) => [clamp((h.work.firm - 55) / 5, -9, 8), BOND[S.bondOf(h)][0], h.work.press >= S.BURN ? -12 : h.work.press >= 62 ? -4 : 0];

  // Todo lo que suma y resta. real: también lo que te esconden
  function partsOf(state, h, o, b, real) {
    const fit = fitOf(h, o.item);
    const [care, bond, press] = b && b.ran ? b.av : stateOf(h);
    const hides = b && !real && S.bondOf(h) === 'miedo';
    return [
      [fit === 'main' ? 'Es su especialidad' : fit === 'second' ? 'Ya sabe hacerlo' : 'No es lo suyo', { main: 18, second: 9, none: -6 }[fit]],
      ['Su oficio', h.work.lvl * 5],
      [care < 0 ? 'Se despista' : 'Trabaja con cuidado', care],
      ['Cómo os lleváis', bond],
      ['Demasiada presión', press],
      ['Repasa todo tres veces', S.temperOf(h).fine ? 6 : 0],
      ['La mesa', o.gear * 5],
      ['Material del bueno', D.BOXES[o.mat].q],
      ['Los apuntes de El Profesor', IC.Quests.perk(state, 'apuntes') ? NOTES : 0],
      [D.SIZES[o.size].q < 0 ? 'Lote grande' : 'Lote pequeño', D.SIZES[o.size].q],
      ['Lo que has decidido', b ? b.q : 0],
      ['El repaso', b ? b.check || 0 : 0],
      ['Fallos', b && !hides ? b.slip : 0],
    ]
      .map(([label, n]) => ({ label, n: Math.round(n) }))
      .filter((p) => p.n);
  }
  function forecast(state, h, o, b, real) {
    const parts = partsOf(state, h, o, b, real);
    const pts = BASE + parts.reduce((n, p) => n + p.n, 0);
    return { pts, qualityId: qualityAt(pts), parts, said: !!b && S.bondOf(h) === 'miedo' };
  }

  const rateOf = (h, itemId, gear) => S.output(h) * S.skill(h) * { main: 1, second: 0.95, none: 0.8 }[fitOf(h, itemId)] * BOND[S.bondOf(h)][1] * (1 + 0.05 * gear);
  const unitsOf = (h, itemId, size, gear) => Math.max(1, Math.round(D.GOODS[itemId].units * D.SIZES[size].n * (0.93 + 0.05 * h.work.lvl) * (1 + 0.04 * gear)));
  const needOf = (itemId, size) => D.GOODS[itemId].mins * D.SIZES[size].t;
  const outOf = (b) => Math.max(1, Math.round(b.units * (1 + b.more) * (1 - b.lost)));

  const progress = (b) => clamp(b.work / b.need, 0, 1);
  const isResting = (b) => progress(b) >= REST[0] && progress(b) < REST[1];
  const phaseOf = (b) => (progress(b) < REST[0] ? 0 : progress(b) < REST[1] ? 1 : progress(b) < 0.8 ? 2 : 3);

  // Cuándo acabaría si todo sigue igual
  function eta(state, h, o, b) {
    const rate = rateOf(h, o.item, o.gear);
    const need = b ? b.need : needOf(o.item, o.size);
    let work = b ? b.work : 0;
    let v = vNow(state);
    for (let i = 0; i < 900 && work < need; i++) {
      const p = work / need;
      if (p >= REST[0] && p < REST[1]) work += STEP;
      else if (inHours(v)) work += STEP * rate;
      v += STEP;
    }
    return v;
  }

  // Lo que saldría si empieza ahora
  function preview(state, i, itemId, size, mat) {
    const d = state.lab && state.lab.desks[i];
    const h = chemistOf(state, d);
    if (!h || !h.work || !D.GOODS[itemId]) return null;
    const o = { item: itemId, size, mat, gear: d.gear };
    const f = forecast(state, h, o, null);
    const units = unitsOf(h, itemId, size, d.gear);
    return Object.assign(f, { h, units, boxes: boxesFor(itemId, size), endV: eta(state, h, o, null), value: Math.round(units * priceOf(state, { itemId, qualityId: f.qualityId })), fit: fitOf(h, itemId), lock: lockOf(state, itemId) });
  }

  // =========================================================================
  // LO QUE MANDAS TÚ
  // =========================================================================
  const getDesk = (state, i) => {
    const L = ensure(state);
    return (L && Number.isInteger(Number(i)) && Number(i) < deskCount(state) && L.desks[Number(i)]) || null;
  };

  // Al llegar alguien nuevo se sienta en la primera mesa libre
  function seatFree(state, h) {
    const L = ensure(state);
    if (!L || h.role !== 'quimico' || deskOf(state, h.id)) return;
    const d = L.desks.slice(0, deskCount(state)).find((x) => !chemistOf(state, x));
    if (d) sit(state, d, h);
  }
  function sit(state, d, h) {
    d.who = h.id;
    if (d.batch) return;
    const mine = specsOf(h).filter((id, i) => !lockOf(state, id) && (i === 0 || learnt(h)));
    d.item = mine[0] || goods().find((id) => !lockOf(state, id)) || 'mdma';
    d.repeat = false;
  }

  function seat(state, i, henchId) {
    const d = getDesk(state, i);
    if (!d) return fail('Esa mesa no existe.');
    const now = chemistOf(state, d);
    if (d.batch && now && !now.life.off) return fail(`Deja que ${first(now)} acabe el lote.`);
    if (!henchId) {
      d.who = '';
      return ok('Mesa libre.');
    }
    const h = IC.Crew.byId(state, henchId);
    if (!h || h.role !== 'quimico') return fail('Eso es cosa de un químico.');
    const old = deskOf(state, h.id);
    if (old === d) return ok('');
    if (old && old.batch) return fail(`${first(h)} está a medio lote en otra mesa.`);
    if (old) old.who = '';
    sit(state, d, h);
    return ok(`${first(h)} se sienta en la mesa ${Number(i) + 1}.`);
  }

  function start(state, i, itemId, size, mat) {
    const d = getDesk(state, i);
    if (!d) return fail('Esa mesa no existe.');
    if (d.batch) return fail('En esa mesa ya hay un lote en marcha.');
    const h = chemistOf(state, d);
    if (!h) return fail('Primero sienta a alguien en esa mesa.');
    if (h.life.off) return fail(`${first(h)} no está ahora.`);
    if (!D.GOODS[itemId] || !D.SIZES[size] || !D.BOXES[mat]) return fail('Elige qué se hace.');
    if (lockOf(state, itemId)) return fail(`Para eso hace falta: ${lockOf(state, itemId).toLowerCase()}.`);
    const boxes = boxesFor(itemId, size);
    const L = state.lab;
    if (L.mat[mat] < boxes) return fail(`Hacen falta ${boxes} ${boxes === 1 ? 'caja' : 'cajas'} de material y ${L.mat[mat] ? `te ${L.mat[mat] === 1 ? 'queda 1' : `quedan ${L.mat[mat]}`}` : 'no te queda ninguna'}.`);
    L.mat[mat] -= boxes;
    Object.assign(d, { item: itemId, size, mat });
    d.batch = {
      item: itemId, size, mat,
      v: vNow(state),
      work: 0,
      need: needOf(itemId, size),
      units: unitsOf(h, itemId, size, d.gear),
      q: 0, more: 0, lost: 0, slip: 0, check: null,
      av: [0, 0, 0],
      ran: 0,
      askAt: Math.random() < 0.7 ? 0.08 + Math.random() * 0.66 : 0, // En qué momento te pregunta algo
      events: [],
      wait: false,
    };
    IC.Tell.say(state, 'lab', { item: inText(itemId) });
    return ok(`${first(h)} se pone con ${inText(itemId)}.`);
  }

  function setRepeat(state, i, on) {
    const d = getDesk(state, i);
    const h = chemistOf(state, d);
    if (!d || !h) return fail('Primero sienta a alguien en esa mesa.');
    if (on && h.work.lvl < 2) return fail(`${first(h)} aún necesita que estés encima. Cuando se defienda.`);
    d.repeat = !!on;
    return ok(on ? `${first(h)} empezará otro al acabar, mientras haya material.` : 'Este lote y ya está.');
  }

  function stop(state, i) {
    const d = getDesk(state, i);
    if (!d || !d.batch) return fail('En esa mesa no hay nada.');
    const h = chemistOf(state, d);
    d.batch = null;
    d.repeat = false;
    if (h) IC.Crew.shift(h, -5);
    return ok(h ? `Al cubo. ${first(h)} no dice nada, pero se le nota.` : 'Al cubo.');
  }

  // --- MATERIAL ---
  const orderCost = (kind, n) => Math.round(D.BOXES[kind].price * n * (n >= 12 ? 0.85 : n >= 6 ? 0.92 : 1));
  // La furgoneta tarda cuatro horas si se pide por la mañana; si no, viene al día siguiente
  function arrival(v) {
    const h = hourOf(v);
    return h >= 8 && h < 17 ? Math.ceil((v + 240) / STEP) * STEP : (Math.floor(v / DAY) + (h < 8 ? 0 : 1)) * DAY + 600;
  }
  function order(state, kind, n) {
    const L = ensure(state);
    if (!L || !isOpen(state)) return fail('Primero compra el laboratorio.');
    const many = Math.floor(Number(n) || 0);
    if (!D.BOXES[kind] || ![2, 6, 12].includes(many)) return fail('Pedido inválido.');
    const cost = orderCost(kind, many);
    if (state.cash < cost) return fail(`Te faltan ${money(Math.ceil(cost - state.cash))} €.`);
    pay(state, -cost);
    const v = vNow(state);
    // Lo que se pide mientras la furgoneta está en camino va en el mismo viaje
    if (!L.order) L.order = { base: 0, fine: 0, v: arrival(v) };
    L.order[kind] += many;
    return ok(`${many} cajas de camino. Llegan a las ${IC.State.formatVirtualHM(L.order.v)}${L.order.v - v > 720 || Math.floor(L.order.v / DAY) > Math.floor(v / DAY) ? ' de mañana' : ''}.`);
  }
  const canAuto = (state) => S.crewOf(state, 'contable').length > 0;
  function setAuto(state, on) {
    const L = ensure(state);
    if (!L || !isOpen(state)) return fail('Primero compra el laboratorio.');
    if (on && !canAuto(state)) return fail('Para eso hace falta un contable.');
    L.auto = !!on;
    return ok(on ? 'Tu contable pedirá material cuando quede poco.' : 'El material lo pides tú.');
  }

  function upgrade(state, kind, i) {
    const L = ensure(state);
    if (!L || !isOpen(state)) return fail('Primero compra el laboratorio.');
    const d = kind === 'gear' ? getDesk(state, i) : null;
    if (kind === 'gear' && !d) return fail('Esa mesa no existe.');
    if (kind !== 'gear' && kind !== 'hood') return fail('Eso no se puede mejorar.');
    const list = kind === 'gear' ? D.GEAR : D.HOOD;
    const next = list[(kind === 'gear' ? d.gear : L.hood) + 1];
    if (!next) return fail('No hay nada mejor.');
    if (state.cash < next.cost) return fail(`Te faltan ${money(Math.ceil(next.cost - state.cash))} €.`);
    pay(state, -next.cost);
    if (kind === 'gear') d.gear += 1;
    else L.hood += 1;
    return ok(`${next.name}: instalado.`);
  }

  function setStamp(state, shape, color) {
    const L = ensure(state);
    if (!L || !isOpen(state)) return fail('Primero compra el laboratorio.');
    if (!D.SHAPES[shape] || !D.COLORS[color]) return fail('Ese sello no existe.');
    const s = L.stamp;
    if (s.shape === shape && s.color === color && s.chosen) return ok('');
    if (s.chosen) {
      if (state.cash < STAMP_COST) return fail(`Hacer un sello nuevo cuesta ${IC.State.dots(STAMP_COST)} €.`);
      pay(state, -STAMP_COST);
      s.rep = Math.min(s.rep, 28); // Hay que volver a darse a conocer
    }
    Object.assign(s, { shape, color, chosen: true });
    return ok(`Tus pastillas llevan ${{ luna: 'una luna', corona: 'una corona', estrella: 'una estrella', ancla: 'un ancla' }[shape] || `un ${D.SHAPES[shape].toLowerCase()}`}.`);
  }

  // Lo que da un repaso: calidad de más o de menos, y lo que se pierde por tirar lo que estaba bien
  function checked(units, bad, hits, wrong) {
    const n = clamp(Math.floor(Number(bad) || 0), 1, 40);
    const good = clamp(Math.floor(Number(hits) || 0), 0, n);
    const miss = clamp(Math.floor(Number(wrong) || 0), 0, 30);
    return { bonus: clamp(Math.round((12 * good) / n) - miss * 2, -6, 12), share: miss * 0.015, lost: Math.round(units * miss * 0.015), right: good / n };
  }

  // Lo que trae un lote acabado, lo haga quien lo haga
  function made(state, itemId, qualityId) {
    state.respect += IC.Catalog.WEED_QUALITIES[qualityId].tier >= 2 ? 2 : 1;
    IC.Climb.count(state, 'lots', 1);
    IC.Quests.on(state, 'lab', {});
    if (state.era >= 2) state.exports.tonsStock = Number((state.exports.tonsStock + 0.35).toFixed(2));
  }

  // El repaso del lote: cuántas piezas malas había, cuántas has quitado y cuántas buenas has tirado
  function check(state, i, bad, hits, wrong) {
    const d = getDesk(state, i);
    const b = d && d.batch;
    if (!b) return fail('En esa mesa no hay nada.');
    if (b.check !== null) return fail('Este lote ya está repasado.');
    if (progress(b) < CHECK_FROM) return fail('Todavía no se puede repasar.');
    const r = checked(b.units, bad, hits, wrong);
    b.check = r.bonus;
    b.lost = clamp(b.lost + r.share, 0, 0.6);
    const h = chemistOf(state, d);
    if (h && r.right >= 0.6) IC.Crew.shift(h, 2); // Que te sientes con ellos se agradece
    IC.Trade.did(state, 'quimico', 2);
    return ok('', { bonus: b.check, lost: r.lost });
  }

  // =========================================================================
  // EL TRABAJO: cada diez minutos, con el reloj de tu gente (core/staff.js)
  // =========================================================================
  function step(state, v, ctx) {
    const L = ensure(state);
    if (!L || !isOpen(state)) return;
    if (L.order && v >= L.order.v) {
      const o = L.order;
      L.order = null;
      L.mat.base += o.base;
      L.mat.fine += o.fine;
      IC.State.addLog(state, `Llega el pedido de ${D.SHOP}: ${o.base + o.fine} cajas de material.`, 'info');
    }
    L.desks.slice(0, deskCount(state)).forEach((d, i) => d.batch && run(state, d, i, v, ctx));
    L.desks.slice(0, deskCount(state)).forEach((d, i) => !d.batch && d.repeat && again(state, d, i, v));
    autoOrder(state, v);
  }

  function run(state, d, i, v, ctx) {
    const b = d.batch;
    const h = chemistOf(state, d);
    if (b.wait) return finish(state, d, i, v, ctx);
    const asked = h && IC.Crew.issueOf(state, h);
    const waits = asked && IC.CrewData.ASKS[asked.kind].lab && asked.kind !== 'lab_susto';
    if (isResting(b)) b.work += STEP;
    else if (isAt(h, v)) {
      const now = stateOf(h);
      b.ran += STEP;
      b.av = b.av.map((n, k) => n + (now[k] - n) * (STEP / b.ran));
      b.work += STEP * rateOf(h, b.item, d.gear);
      const G = D.GOODS[b.item];
      const Z = D.SIZES[b.size];
      state.heat = clamp(state.heat + (G.smell * Z.risk * (1 - 0.27 * state.lab.hood) * STEP) / 60, 0, 100);
      if (Math.random() < S.slipChance(h, 0.0065) * Z.risk * (1 - 0.1 * state.lab.hood)) slip(state, d, h, v, ctx);
      if (d.batch && b.askAt && progress(b) >= b.askAt) {
        b.askAt = 0;
        if (!ctx.isOffline && !IC.Crew.issueOf(state, h)) ask(state, d, h, v, ctx.summary);
      }
    }
    // Hasta que no contestes no lo da por acabado
    if (waits) b.work = Math.min(b.work, b.need * 0.96);
    if (d.batch && b.work >= b.need) finish(state, d, i, v, ctx);
  }

  function slip(state, d, h, v, ctx) {
    const b = d.batch;
    const burnt = h.work.press >= S.BURN || (S.care(h) < 0.5 && state.lab.hood < 1);
    const kind = burnt && Math.random() < 0.18 ? 'quemadura' : pick(['derrame', 'derrame', 'tiempo', 'tiempo', 'humo']);
    const T = D.SLIPS[kind];
    if (kind === 'derrame') b.lost = clamp(b.lost + 0.1 + Math.random() * 0.13, 0, 0.6);
    if (kind === 'tiempo') b.slip -= 9;
    if (kind === 'humo') {
      b.slip -= 4;
      state.heat = clamp(state.heat + 5 - state.lab.hood, 0, 100);
    }
    b.events.push({ v, text: pick(T.text), hid: S.bondOf(h) === 'miedo' });
    if (b.events.length > 5) b.events.shift();
    S.bad(state, h, v, T.que);
    if (kind === 'quemadura') {
      b.slip -= 3;
      IC.Crew.injure(state, h, 1, 'hurt');
      IC.State.addLog(state, `${first(h)} se quema una mano en el laboratorio.`, 'warning');
    }
  }

  function finish(state, d, i, v, ctx) {
    const b = d.batch;
    const h = chemistOf(state, d);
    const f = h ? forecast(state, h, Object.assign({ gear: d.gear }, b), b, true) : { pts: 45 };
    const qualityId = b.done || (b.done = qualityAt(f.pts + rnd(-4, 4)));
    const units = outOf(b);
    if (!IC.State.canFitContraband(state, b.item, qualityId, units)) {
      b.wait = true; // Se queda en la mesa hasta que haya sitio
      return;
    }
    const tier = IC.Catalog.WEED_QUALITIES[qualityId].tier;
    IC.State.addContrabandLot(state, b.item, units, qualityId);
    d.last = { v, item: b.item, q: qualityId, units, who: h ? first(h) : '', events: b.events };
    d.batch = null;
    made(state, b.item, qualityId);
    IC.State.addLog(state, `Laboratorio: ${amount(b.item, units)} de ${inText(b.item)}, calidad ${IC.Catalog.WEED_QUALITIES[qualityId].name.toLowerCase()}.`, 'success');
    if (!h) return;
    S.noted(state, 'batches', { who: first(h), item: b.item, n: units, q: qualityId });
    if (tier >= 2) S.good(h, v, `lo del lote de ${inText(b.item)}`);
    else if (tier === 0) S.bad(state, h, v, `lo del lote de ${inText(b.item)}, que no hay quien lo venda`);
    if (h.work.lvl >= 2 && !learnt(h)) h.work.learn = Math.min(1, (h.work.learn || 0) + (specsOf(h)[1] === b.item ? 0.34 : 0.08));
    S.gain(state, h, 30 * D.SIZES[b.size].t, v);
  }

  // Quien ya se defiende empieza otro igual por su cuenta
  function again(state, d, i, v) {
    const h = chemistOf(state, d);
    if (!isAt(h, v) || h.work.lvl < 2 || lockOf(state, d.item) || state.lab.mat[d.mat] < boxesFor(d.item, d.size)) return;
    start(state, i, d.item, d.size, d.mat);
  }

  // Si se lo has dicho, el contable pide cajas antes de que falten
  function autoOrder(state, v) {
    const L = state.lab;
    if (!L.auto || L.order || hourOf(v) < 9 || hourOf(v) >= 17 || !S.onDuty(state, 'contable').length) return;
    const need = { base: 0, fine: 0 };
    L.desks.slice(0, deskCount(state)).forEach((d) => d.item && chemistOf(state, d) && (need[d.mat] += boxesFor(d.item, d.size)));
    const kind = ['fine', 'base'].find((k) => need[k] && L.mat[k] < need[k]);
    if (!kind) return;
    const n = need[kind] - L.mat[kind] > 6 ? 12 : 6;
    if (state.cash > orderCost(kind, n) * 1.5) order(state, kind, n);
  }

  // =========================================================================
  // LO QUE TE PREGUNTAN
  // =========================================================================
  const once = (h, kind) => !(h.work.done || []).includes(kind);
  // x: { state, h, d, b, p: por dónde va, v, hour, mate: otro químico que esté por allí }
  const EVENTS = {
    lab_color: { w: 3, when: (x) => x.p > 0.25 },
    lab_atajo: { w: 3, when: (x) => x.p < 0.35 },
    lab_idea: { w: 2.2, when: (x) => x.h.work.lvl >= 2 || x.h.work.temper === 'orgulloso' },
    lab_estirar: { w: 2.4, when: (x) => x.p > 0.3 },
    lab_olor: { w: 2.2, when: (x) => x.state.lab.hood < 2, make: () => ({ n: 60 }) },
    lab_bote: { w: 2.4, when: (x) => !!x.mate, make: (x) => ({ other: x.mate.id, otherName: x.mate.name, otherF: IC.Crew.isFemale(x.mate.name), n: 90 }) },
    lab_noche: { w: 4, when: (x) => x.hour >= 18.5 && x.p < 0.8, make: () => ({ n: 80 }) },
    lab_muestra: { w: 2, when: (x) => D.GOODS[x.b.item].night > 0, make: (x) => ({ k: Math.max(20, Math.round((outOf(x.b) * 0.04 * priceOf(x.state, { itemId: x.b.item, qualityId: 'neutra' }) * 1.3) / 5) * 5) }) },
    lab_aprender: { w: 2.6, when: (x) => !learnt(x.h) && !lockOf(x.state, specsOf(x.h)[1]), make: (x) => ({ cosa: inText(specsOf(x.h)[1]) }) },
    lab_llave: { w: 1.6, when: (x) => once(x.h, 'lab_llave'), make: () => ({ n: 45 }) },
    lab_musica: { w: 1.8, when: (x) => once(x.h, 'lab_musica') },
    lab_duda: { w: 2, when: (x) => x.h.work.firm < 66 || x.h.work.temper === 'nervioso' },
    lab_visita: { w: 1.6, when: (x) => x.hour < 18, make: () => ({ n: 140 }) },
    lab_gato: { w: 1.4, when: (x) => !x.state.lab.cat && once(x.h, 'lab_gato') },
    lab_frutero: { w: 1.2, when: (x) => D.GOODS[x.b.item].night > 0 && once(x.h, 'lab_frutero') },
    lab_clinica: { w: 1.6, when: (x) => x.hour < 20 },
    lab_rival: { w: 1.8, make: () => ({ zona: pick(Object.keys(D.TASTE)) }) },
    lab_bata: { w: 1.4, when: (x) => once(x.h, 'lab_bata'), make: () => ({ n: 40 }) },
  };

  function ask(state, d, h, v, summary) {
    const L = state.lab;
    const x = { state, h, d, b: d.batch, p: progress(d.batch), v, hour: hourOf(v), mate: S.onDuty(state, 'quimico').find((o) => o !== h && deskOf(state, o.id)) };
    const list = Object.keys(EVENTS).filter((k) => !L.asked.includes(k) && (!EVENTS[k].when || EVENTS[k].when(x)));
    if (!list.length) return null;
    let roll = Math.random() * list.reduce((n, k) => n + EVENTS[k].w, 0);
    const kind = list.find((k) => (roll -= EVENTS[k].w) <= 0) || list[0];
    L.asked.push(kind);
    if (L.asked.length > 7) L.asked.shift();
    h.work.done = (h.work.done || []).concat(kind).slice(-12);
    const text = D.ASKS[kind].text;
    const variant = S.bondOf(h) === 'miedo' && text.miedo ? 'miedo' : h.work.temper;
    return IC.Crew.open(state, kind, h, Object.assign({ variant, item: d.batch.item }, EVENTS[kind].make && EVENTS[kind].make(x)), summary);
  }

  // Lo que cambia al contestar (o al decidir por su cuenta, si no contestas)
  function onAnswer(state, h, issue, o, win) {
    const L = ensure(state);
    const fx = (win ? o.fx : o.fxLose || o.fx) || {};
    const d = deskOf(state, h.id);
    const b = d && d.batch;
    const res = { lose: !win };
    if (b) {
      const plain = needOf(b.item, b.size);
      b.q += fx.q || 0;
      b.more = clamp(b.more + (fx.n || 0), -0.6, 0.6);
      if (fx.t) b.need = Math.max(b.work + STEP * 2, b.need + plain * fx.t);
    }
    if (fx.press) h.work.press = clamp(h.work.press + fx.press, 0, 100);
    if (fx.firm) h.work.firm = clamp(h.work.firm + fx.firm, 0, 100);
    if (fx.heat) state.heat = clamp(state.heat + fx.heat, 0, 100);
    if (fx.moral) state.moral = clamp((state.moral || 0) + fx.moral, -100, 100);
    if (fx.xp) S.gain(state, h, fx.xp, vNow(state));
    if (fx.learn) h.work.learn = Math.min(1, (h.work.learn || 0) + fx.learn);
    if (fx.cat) L.cat = true;
    if (fx.buzz) L.buzz = { n: nightOf(vNow(state)), k: clamp((L.buzz && L.buzz.n === nightOf(vNow(state)) ? L.buzz.k : 0) + fx.buzz, -0.6, 0.8) };
    if (fx.other) {
      const other = IC.Crew.byId(state, issue.data.other);
      if (other) IC.Crew.shift(other, fx.other);
    }
    if (fx.cash) {
      res.gained = issue.data[fx.cash] || 0;
      pay(state, res.gained);
    }
    if (fx.drop && issue.data.lot) {
      const [itemId, qualityId] = issue.data.lot.split('|');
      IC.State.removeContrabandLot(state, itemId, qualityId, IC.State.getContrabandGrams(state, itemId, qualityId));
    }
    return res;
  }

  // =========================================================================
  // LAS NOCHES DEL BARRIO
  // =========================================================================
  const nightOf = (v) => Math.floor((v - 360) / DAY); // De seis a seis
  const weekdayOf = (v) => ((nightOf(v) % 7) + 7) % 7;
  const dayName = (v) => D.WEEK[weekdayOf(v)];
  const isParty = (v) => D.PARTY.includes(weekdayOf(v));
  const isNight = (v) => hourOf(v) >= 21 || hourOf(v) < 4;
  // Cuántas noches faltan para la próxima de fiesta. 0 = esta
  function partyIn(v) {
    for (let i = 0; i < 7; i++) if (isParty(v + i * DAY)) return i;
    return 0;
  }

  const fameOf = (state) => (state.lab && state.lab.stamp ? state.lab.stamp.rep : 0);
  // Lo que se paga por una unidad en la calle
  function priceOf(state, lot) {
    const unit = IC.State.getSlotUnitValue({ kind: 'contraband', itemId: lot.itemId, qualityId: lot.qualityId });
    return lot.itemId === 'extasis' ? unit * (0.9 + fameOf(state) * 0.004) : unit;
  }

  // Lo que se gastaría tu barrio en algo esa noche, y lo que le queda por gastar
  function wants(state, itemId, v) {
    const G = D.GOODS[itemId];
    if (!G || !G.night) return 0;
    const L = state.lab || {};
    const buzz = L.buzz && L.buzz.n === nightOf(v) ? L.buzz.k : 0;
    return G.night * (0.7 + 0.3 * Math.max(1, state.buildings.garito || 1)) * (isParty(v) ? G.party : 1) * (1 + buzz) * (itemId === 'extasis' ? 0.85 + fameOf(state) * 0.006 : 1);
  }
  function soldTonight(state, itemId, v) {
    const n = state.lab && state.lab.night;
    return n && n.n === nightOf(v) ? n.sold[itemId] || 0 : 0;
  }
  const appetite = (state, itemId, v) => Math.max(0, wants(state, itemId, v) - soldTonight(state, itemId, v));

  const LIKE = { mala: 0.55, neutra: 1, buena: 1.15, excelente: 1.3 }; // Lo malo se vende menos

  // Un chaval vende de noche algo del laboratorio. Devuelve lo que le ha costado, en gramos de los suyos
  function nightSale(state, h, v, summary) {
    const L = state.lab;
    if (!L || !L.desks || !isNight(v)) return 0;
    const list = S.labLots(state, false, h).filter((l) => D.GOODS[l.itemId] && appetite(state, l.itemId, v) > priceOf(state, l) * 0.5);
    if (!list.length) return 0;
    // Primero lo que más piden
    const lot = list.sort((a, b) => appetite(state, b.itemId, v) * LIKE[b.qualityId] - appetite(state, a.itemId, v) * LIKE[a.qualityId])[0];
    const G = D.GOODS[lot.itemId];
    if (Math.random() > LIKE[lot.qualityId]) return G.effort * 0.5;
    const n = Math.min(Math.floor(lot.grams), rnd(G.some[0], G.some[1]));
    if (n < 1) return 0;
    const paid = n * priceOf(state, lot);
    if (L.night.n !== nightOf(v)) L.night = { n: nightOf(v), sold: {} };
    L.night.sold[lot.itemId] = (L.night.sold[lot.itemId] || 0) + paid;
    S.take(state, h, lot, n, paid, 'lab', v);
    state.heat = clamp(state.heat + paid * 0.0022, 0, 100);
    if (lot.itemId === 'extasis') L.stamp.rep = clamp(L.stamp.rep + (({ mala: 4, neutra: 38, buena: 76, excelente: 100 }[lot.qualityId] - L.stamp.rep) * n) / 900, 0, 100);
    scare(state, h, lot, n, v, summary);
    return G.effort * n;
  }

  // Lo malo tiene consecuencias
  function scare(state, h, lot, n, v, summary) {
    const L = state.lab;
    const p = { mala: 0.012, neutra: 0.0007 }[lot.qualityId] || 0;
    if (!p || v - L.scareV < 4 * DAY || IC.Crew.issueOf(state, h) || Math.random() > (p * n * priceOf(state, lot)) / 12) return;
    L.scareV = v;
    IC.Crew.open(state, 'lab_susto', h, { n: 180 + 20 * rnd(1, 8), lot: `${lot.itemId}|${lot.qualityId}`, g: amount(lot.itemId, Math.max(0, lot.grams)), cosa: inText(lot.itemId) }, summary);
  }

  // =========================================================================
  // LO DEMÁS
  // =========================================================================
  // Una redada se lleva material y el lote que pille más avanzado
  function onRaid(state) {
    const L = state.lab;
    if (!L || !L.desks || !isOpen(state)) return;
    const gone = Math.ceil(L.mat.base / 2) + Math.ceil(L.mat.fine / 2);
    L.mat.base = Math.floor(L.mat.base / 2);
    L.mat.fine = Math.floor(L.mat.fine / 2);
    const d = L.desks.filter((x) => x.batch).sort((a, b) => progress(b.batch) - progress(a.batch))[0];
    if (d) d.batch = null;
    if (gone || d) IC.State.addLog(state, `La redada también pasa por el laboratorio: se llevan ${[gone ? `${gone} cajas de material` : '', d ? 'un lote a medio hacer' : ''].filter(Boolean).join(' y ')}.`, 'danger');
  }

  function onLeave(state, h) {
    const d = deskOf(state, h.id);
    if (!d) return;
    d.who = '';
    d.repeat = false;
  }

  // Al comprarlo, El Pirri te cuenta cómo va
  function onBuy(state) {
    ensure(state);
    state.henchmen.forEach((h) => seatFree(state, h));
    IC.Pirri.onLab(state);
  }

  // Qué está haciendo ahora un químico. null = su vida, que la cuenta core/crew.js
  function doing(state, h) {
    const v = vNow(state);
    if (!inHours(v)) return null;
    const d = deskOf(state, h.id);
    if (!isOpen(state)) return { text: 'Sin laboratorio no puede trabajar', tone: 'bad' };
    if (!d) return { text: 'No tiene mesa', tone: 'bad' };
    if (!d.batch) return { text: 'Esperando a que le digas qué hacer', tone: 'bad' };
    if (d.batch.wait) return { text: 'No cabe el lote en el almacén', tone: 'bad' };
    return { text: `${D.GOODS[d.batch.item].steps[phaseOf(d.batch)]} de ${inText(d.batch.item)}`, tone: 'ok' };
  }

  // Lo que hace falta mirar en una mesa: texto, tono y si corre prisa
  function status(state, i) {
    const L = state.lab;
    const d = L && L.desks && L.desks[i];
    if (!d) return { text: `Nivel ${i + 1}`, tone: 'off', now: false };
    const h = chemistOf(state, d);
    const b = d.batch;
    const issue = h && IC.Crew.issueOf(state, h);
    if (!h) return { text: b ? 'Sin nadie' : 'Libre', tone: b ? 'bad' : 'free', now: !!b };
    if (h.life.off) return { text: 'No está', tone: 'bad', now: false };
    if (issue && IC.CrewData.ASKS[issue.kind].lab) return { text: 'Te pregunta', tone: 'hot', now: true };
    if (!b) return { text: 'Parada', tone: 'warn', now: true };
    if (b.wait) return { text: 'No cabe', tone: 'bad', now: true };
    if (b.check === null && progress(b) >= CHECK_FROM) return { text: 'Repásalo', tone: 'good', now: false };
    return { text: `${Math.round(progress(b) * 100)} %`, tone: 'calm', now: false };
  }

  function signature(state) {
    const L = state.lab;
    if (!L || !L.desks) return '';
    return [
      L.desks.map((d) => [d.who, d.item, d.size, d.mat, d.repeat ? 1 : 0, d.gear, d.batch ? [Math.round(progress(d.batch) * 50), d.batch.check, d.batch.q, d.batch.events.length, d.batch.wait ? 1 : 0].join('.') : '', d.last ? d.last.v : 0].join()).join(';'),
      L.mat.base, L.mat.fine,
      L.order ? L.order.v + L.order.base + L.order.fine : 0,
      L.auto ? 1 : 0, L.hood, L.cat ? 1 : 0,
      L.stamp.shape, L.stamp.color, Math.round(L.stamp.rep),
      Math.round(Object.values(L.night.sold).reduce((n, x) => n + x, 0)),
    ].join('|');
  }

  const action = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, {
    labSeat: action(seat),
    labStart: action(start),
    labRepeat: action(setRepeat),
    labStop: action(stop),
    labOrder: action(order),
    labAuto: action(setAuto),
    labUpgrade: action(upgrade),
    labStamp: action(setStamp),
    labCheck: action(check),
  });

  IC.Lab = {
    MOST, STAMP_COST, CHECK_FROM, NOTES,
    ensure, step, isOpen, levelOf, deskCount, deskOf, chemistOf, getDesk, seatFree,
    specsOf, learnt, fitOf, lockOf, goods, useful, boxesFor,
    forecast, preview, eta, progress, phaseOf, isResting, outOf,
    orderCost, arrival, canAuto,
    nameOf, unitOf, inText, amount, priceOf, wants, soldTonight, appetite, nightSale,
    checked, made, nightOf, weekdayOf, dayName, isParty, isNight, partyIn,
    onAnswer, onRaid, onLeave, onBuy, doing, status, signature,
    _test: { run, slip, finish, ask, EVENTS, scare, rateOf },
  };
})(window);
