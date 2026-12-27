// Imperio Criminal — core/brew.js
// Tu mesa del laboratorio: los domingos El Profesor te enseña a hacer algo y el resto de la semana haces tú los lotes.
// Mezclas (un juego de capas), lo dejas reposar solo, lo repasas (ui/belt.js) y al almacén. Cada jugador tiene su mesa.
// Las mesas de tu gente van aparte, en core/lab.js. La pantalla es ui/brew.js y los textos, data/brew.js.
//
// state.quests.marks.profesor   ya da clase (de toda la partida)
// state.own.brew = {            la mesa de cada jugador
//   know: [lo que sabes hacer], week: semana de tu última clase,
//   batch: { item, size, mat, v, readyV, units, hand, told }   hand: cómo salió la mezcla, de 0 a 1
//   last: { v, item, units, q } }

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.LabData;
  const L = IC.Lab;

  const CLASS_ENERGY = 10;
  const CLASS_MINS = 90;
  const HOURS = [10, 20];
  const MIX_ENERGY = 12;
  const MIX_MINS = 40;
  const CHECK_MINS = 20;
  const REST = 0.8; // Lo que reposa, comparado con lo que tarda alguien contratado
  const ORDER = ['purple_drank', 'extasis', 'mdma', 'cristal', 'cocaina', 'sinteticos'];
  const NEEDS = { small: 1, normal: 2, big: 4 }; // Nivel del oficio para cada tamaño
  const BASE = 30;

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = IC.State.clamp;
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const part = (n) => clamp(Number(n) || 0, 0, 1);

  const open = (state) => state.era > 0 && L.isOpen(state) && !!(state.quests && state.quests.marks && state.quests.marks.profesor);
  const NONE = { know: [], week: -1, batch: null, last: null };
  const read = (state) => (state.own && state.own.brew) || NONE;
  function mine(state) {
    const own = state.own || (state.own = { tripV: 0 });
    return own.brew || (own.brew = { know: [], week: -1, batch: null, last: null });
  }
  const lvl = (state) => IC.Trade.level(state, 'quimico');

  // =========================================================================
  // LAS CLASES: los domingos, y en cada una se aprende a hacer otra cosa
  // =========================================================================
  const weekOf = (v) => Math.floor(L.nightOf(v) / 7);
  const isSunday = (v) => L.weekdayOf(v) === 6;
  const knows = (state) => read(state).know.filter((id) => !L.lockOf(state, id));
  const nextOf = (state) => ORDER.find((id) => !read(state).know.includes(id) && !L.lockOf(state, id)) || '';
  const hoursText = `de ${HOURS[0]}:00 a ${HOURS[1]}:00`;

  // hour: es cosa de esperar, no de que falte algo
  function classLock(state) {
    if (!open(state)) return { why: 'Todavía no conoces a nadie que dé clase' };
    const v = vNow(state);
    const hour = (v % 1440) / 60;
    if (read(state).week === weekOf(v)) return { why: 'Ya has ido a la última. Hasta el domingo', hour: true };
    if (!isSunday(v) || hour >= HOURS[1]) return { why: `El domingo, ${hoursText}`, hour: true };
    if (hour < HOURS[0]) return { why: `Hoy, ${hoursText}`, hour: true };
    return { why: IC.Own.busy(state, CLASS_ENERGY) };
  }

  function attend(state, score) {
    const lock = classLock(state);
    if (lock.why) return fail(`${lock.why}.`);
    const hand = part(score);
    const b = mine(state);
    const item = nextOf(state);
    if (item) b.know.push(item);
    b.week = weekOf(vNow(state));
    IC.Skills.leave(state);
    state.energy = clamp(state.energy - CLASS_ENERGY, 0, 100);
    IC.State.spend(state, CLASS_MINS);
    IC.Trade.did(state, 'quimico', 6 + Math.round(hand * 6));
    IC.Skills.practice(state, 'astucia', 0.15 + hand * 0.15);
    IC.State.addLog(state, item ? `Clase con El Profesor: ya sabes hacer ${L.inText(item)}.` : 'Clase con El Profesor: repasáis todo lo que sabes.', 'success');
    IC.Tell.say(state, item ? 'clase' : 'clase-repaso', { item: item ? L.inText(item) : '' });
    IC.Quests.on(state, 'class', {});
    return ok('', { hand, item });
  }

  // =========================================================================
  // CÓMO SALE
  // =========================================================================
  const TIERS = [[84, 'excelente'], [62, 'buena'], [40, 'neutra'], [-999, 'mala']];
  const qualityAt = (pts) => TIERS.find(([min]) => pts >= min)[1];
  const handPts = (hand) => Math.round(-8 + 26 * hand);
  // La mezcla, si aún no la has hecho, se cuenta como regular
  function forecast(state, o) {
    const parts = [
      ['Lo que te enseñó El Profesor', 12],
      ['Tu oficio', lvl(state) * 4],
      [o.hand === undefined ? 'Una mezcla normal' : 'Tu mezcla', handPts(o.hand === undefined ? 0.6 : o.hand)],
      ['Los apuntes de El Profesor', IC.Quests.perk(state, 'apuntes') ? L.NOTES : 0],
      ['Material del bueno', D.BOXES[o.mat].q],
      [D.SIZES[o.size].q < 0 ? 'Lote grande' : 'Lote pequeño', D.SIZES[o.size].q],
      ['El repaso', o.check || 0],
    ].map(([label, n]) => ({ label, n })).filter((p) => p.n);
    const pts = BASE + parts.reduce((n, p) => n + p.n, 0);
    return { pts, parts, qualityId: qualityAt(pts) };
  }
  const unitsOf = (state, item, size) => Math.max(1, Math.round(D.GOODS[item].units * D.SIZES[size].n * (0.9 + 0.05 * lvl(state)) * (1 + IC.Trade.bigger(state))));
  const restOf = (item, size) => Math.round((D.GOODS[item].mins * D.SIZES[size].t * REST) / 10) * 10;
  const sizeLock = (state, size) => (lvl(state) >= NEEDS[size] ? '' : `Nivel ${NEEDS[size]}`);

  function preview(state, item, size, mat) {
    const f = forecast(state, { size, mat });
    const units = unitsOf(state, item, size);
    return Object.assign(f, { units, boxes: L.boxesFor(item, size), rest: restOf(item, size), value: Math.round(units * L.priceOf(state, { itemId: item, qualityId: f.qualityId })) });
  }

  // =========================================================================
  // HACERLO
  // =========================================================================
  const ready = (state) => !!read(state).batch && vNow(state) >= read(state).batch.readyV;

  function mixWhy(state, item, size, mat) {
    if (!open(state)) return 'Antes te lo tiene que enseñar alguien';
    if (read(state).batch) return 'Tu mesa está ocupada';
    if (!D.GOODS[item] || !D.SIZES[size] || !D.BOXES[mat]) return 'Elige qué haces';
    if (!knows(state).includes(item)) return 'Eso todavía no lo sabes hacer';
    if (sizeLock(state, size)) return 'Para ese tamaño te falta oficio';
    const need = L.boxesFor(item, size);
    if (L.ensure(state).mat[mat] < need) return `Hacen falta ${need} ${need === 1 ? 'caja' : 'cajas'} de material`;
    return IC.Own.busy(state, MIX_ENERGY);
  }

  function mix(state, item, size, mat, score) {
    const why = mixWhy(state, item, size, mat);
    if (why) return fail(`${why}.`);
    const b = mine(state);
    IC.Skills.leave(state);
    state.lab.mat[mat] -= L.boxesFor(item, size);
    state.energy = clamp(state.energy - MIX_ENERGY, 0, 100);
    const units = unitsOf(state, item, size);
    IC.State.spend(state, MIX_MINS);
    const v = vNow(state);
    b.batch = { item, size, mat, v, readyV: v + restOf(item, size), units, hand: part(score), told: false };
    // Huele mientras reposa: se cuenta de una vez
    const smell = D.GOODS[item].smell * D.SIZES[size].risk * (1 - 0.27 * state.lab.hood) * (restOf(item, size) / 60) * 0.6;
    state.heat = clamp(state.heat + smell, 0, 100);
    IC.Trade.did(state, 'quimico', 4);
    IC.Skills.practice(state, 'astucia', 0.08);
    IC.State.addLog(state, `Dejas reposando un lote de ${L.inText(item)} en tu mesa, hasta las ${hm(b.batch.readyV)}.`, 'info');
    IC.Tell.say(state, 'lote-voy', { item: L.inText(item) });
    return ok('', { hand: b.batch.hand, readyV: b.batch.readyV });
  }

  function checkWhy(state) {
    const b = read(state).batch;
    if (!b) return 'En tu mesa no hay nada';
    if (!ready(state)) return `Reposa hasta las ${hm(b.readyV)}`;
    if (!IC.State.canFitContraband(state, b.item, forecast(state, b).qualityId, b.units)) return 'No cabe en el almacén. Haz sitio antes';
    return IC.Own.busy(state, 0);
  }

  // El repaso: cuántas malas había, cuántas has quitado y cuántas buenas has tirado. Al acabar, al almacén
  function finish(state, bad, hits, wrong) {
    const why = checkWhy(state);
    if (why) return fail(`${why}.`);
    const own = mine(state);
    const b = own.batch;
    const r = L.checked(b.units, bad, hits, wrong);
    const units = Math.max(1, b.units - r.lost);
    const qualityId = forecast(state, Object.assign({}, b, { check: r.bonus })).qualityId;
    if (!IC.State.addContrabandLot(state, b.item, units, qualityId)) return fail('No cabe en el almacén. Haz sitio antes.');
    IC.State.spend(state, CHECK_MINS);
    own.batch = null;
    own.last = { v: vNow(state), item: b.item, units, q: qualityId };
    L.made(state, b.item, qualityId);
    IC.Quests.on(state, 'brew', {});
    IC.Trade.did(state, 'quimico', 6 + (IC.Catalog.WEED_QUALITIES[qualityId].tier >= 2 ? 2 : 0));
    IC.State.addLog(state, `De tu mesa salen ${L.amount(b.item, units)} de ${L.inText(b.item)}, calidad ${IC.Catalog.WEED_QUALITIES[qualityId].name.toLowerCase()}.`, 'success');
    IC.Tell.say(state, 'lote', { item: `${L.amount(b.item, units)} de ${L.inText(b.item)}` });
    return ok('', { bonus: r.bonus, lost: r.lost, item: b.item, units, qualityId });
  }

  // Tirar lo que hay: por si cambias de idea
  function toss(state) {
    if (!read(state).batch) return fail('En tu mesa no hay nada.');
    mine(state).batch = null;
    return ok('Al cubo. La mesa vuelve a estar libre.');
  }

  // Avisa cuando ya se puede repasar
  function tick(state) {
    const b = read(state).batch;
    if (!b || b.told || !ready(state)) return;
    b.told = true;
    IC.State.addLog(state, `Tu lote de ${L.inText(b.item)} ya ha reposado. Repásalo y al almacén.`, 'success');
  }

  function signature(state) {
    if (!open(state)) return '';
    const m = read(state);
    const b = m.batch;
    return [m.know.join(), m.week, b ? `${b.item}${b.readyV}${Math.round(progress(state) * 25)}${checkWhy(state)}` : '', classLock(state).why, lvl(state)].join('|');
  }
  function progress(state) {
    const b = read(state).batch;
    return b ? clamp((vNow(state) - b.v) / Math.max(1, b.readyV - b.v), 0, 1) : 0;
  }

  const action = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, { brewClass: action(attend), brewMix: action(mix), brewFinish: action(finish), brewToss: action(toss) });

  IC.Brew = {
    CLASS_ENERGY, MIX_ENERGY, ORDER,
    open, read, knows, nextOf, classLock, sizeLock, preview, forecast, mixWhy, checkWhy, ready, progress, tick, signature, hoursText,
  };
})(window);
