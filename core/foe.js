// Imperio Criminal — core/foe.js
// El rival de la Era II, El Franquicias: te escribe, abre puestos en tus esquinas, tienta a tu gente y acaba inaugurando
// enfrente de tu local. Cuando le ganas, te enteras de quién está por encima y se abre la puerta a la Era III.
// Los textos están en data/foe.js y la pantalla en ui/foe.js. Los encuentros se juegan con core/jobs.js.
//
//   state.foe = (de todos los jugadores de la partida)
//     { step: por dónde va la historia, nextV: cuándo sigue, log: lo que habéis hablado, met: ya os conocéis,
//       ask: lo que espera respuesta { id, kind, n, hid, untilV, log, who }   log y who, si te lo pregunta alguien de tu gente
//       stands: { esquina: { shut, busyV, retryV, by: { h, name, untilV } } }   shut: lo has cerrado; by: ha ido un matón
//       marks: lo que sabes de él { tarjeta, cuentas }   ally: alguien tuyo que trabaja para él { id, name }
//       final: ya inaugura, tries: veces que has perdido, nextTryV, busyV
//       end: { how: 'win' | 'lejos', v }   perk: qué se te queda ('fichar') }
//   state.op.foe = { mode: 'puesto' | 'final', z }   mientras juegas un encuentro
// Quien funda su cártel desde que existe (state.road.end.foe) tiene que ganarle para dar el salto a la ciudad.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.FoeData;

  const DAY = 1440;
  const FIRST = [1500, 2100]; // De fundar el cártel a que aparezca
  const HURRY = 240; // Si ya solo te falta él para el salto, no te hace esperar
  const SLOW = 0.8; // Lo que venden tus chavales en una esquina con puesto suyo
  const CARDS = 1.06; // Y con sus tarjetas, si lo fichas
  const ENOUGH = { puesto: 0.6, final: 0.7 }; // Terreno que hay que ganarle
  const BACK = 600; // Lo que se tarda en poder volver a por un puesto
  const AGAIN = 1200; // Y a por él
  const TRIP = 110; // Lo que tarda un matón
  const KEEP = 40;
  const ZONES = Object.keys(D.STANDS);

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const fill = (t, d) => String(t).replace(/\{(\w+)\}/g, (_, k) => (d && d[k] !== undefined ? d[k] : ''));
  const first = (h) => IC.State.firstName(h.name);
  const active = (state) => state.era === 1;

  function ensure(state) {
    let f = state.foe;
    if (!f || typeof f !== 'object') {
      if (!active(state)) return null;
      f = state.foe = { step: 0, nextV: vNow(state) + FIRST[0] + Math.floor(Math.random() * (FIRST[1] - FIRST[0])), log: [] };
    }
    if (!Array.isArray(f.log)) f.log = [];
    ['stands', 'marks'].forEach((k) => {
      if (!f[k] || typeof f[k] !== 'object') f[k] = {};
    });
    return f;
  }
  const isOpen = (f, z) => !!(f && !f.end && f.stands && f.stands[z] && !f.stands[z].shut);
  const opened = (f) => ZONES.filter((z) => isOpen(f, z));
  const shut = (f) => ZONES.filter((z) => f.stands[z] && f.stands[z].shut);
  // ¿Hace falta ganarle para dar el salto?
  const needed = (state) => active(state) && !!(state.road && state.road.end && state.road.end.foe) && !(state.foe && state.foe.end);

  // Lo que se nota en la calle: lo pregunta core/live.js por cada chaval
  function pace(state, zone) {
    const f = state.foe;
    if (!f) return 1;
    return (active(state) && isOpen(f, zone) ? SLOW : 1) * (f.perk === 'fichar' ? CARDS : 1);
  }

  // =========================================================================
  // LO QUE OS ESCRIBÍS
  // =========================================================================
  // El hilo es el mismo en todos los móviles, conteste quien conteste
  function send(state, f, summary, fresh) {
    if (f.log.length > KEEP) f.log.splice(0, f.log.length - KEEP);
    const mine = !!f.ask && !f.ask.who;
    IC.Pirri.thread(state, { key: 'foe', id: 'foe', kind: 'foe', who: D.WHO, log: f.log, wait: mine, live: active(state) }, summary, fresh);
  }
  const sendSide = (state, a, wait, summary, fresh) => IC.Pirri.thread(state, { key: 'foe', id: a.id, kind: 'foe', who: a.who, log: a.log, wait, live: true }, summary, fresh);
  const add = (log, from, text, v) => log.push({ from, text, vMin: v });
  function says(state, lines, summary) {
    const f = ensure(state);
    const v = vNow(state);
    [].concat(lines).forEach((t) => add(f.log, 'client', t, v));
    send(state, f, summary, true);
  }
  function crewSays(state, h, lines, summary) {
    IC.Pirri.post(state, [].concat(lines), summary, null, null, { id: h.face || h.id, name: h.name, tag: IC.Catalog.HENCHMAN_ROLES[h.role].name });
  }

  // =========================================================================
  // LA HISTORIA
  // =========================================================================
  const goalsGot = (state) => Object.keys(IC.Climb.ensure(state).got).length;
  const strict = (state) => !!(state.road && state.road.end && state.road.end.rules === 2);
  // Ya tienes todo lo demás para el salto
  const waitingYou = (state) => {
    const i = IC.Climb.leapInfo(state);
    return !i.left && i.local >= i.needLocal && i.respect >= i.needRespect;
  };
  const crewFor = (state) => IC.Team.free(state).sort((a, b) => b.loyalty - a.loyalty);

  function ready(state, f, s, v) {
    if (state.respect < s.respect || (strict(state) && goalsGot(state) < s.goals)) return false;
    if (v < f.nextV && !(waitingYou(state) && v >= (f.lastV || 0) + HURRY)) return false;
    return s.from !== 'crew' || crewFor(state).length > 0;
  }

  function openStand(state, f, z) {
    if (z && !f.stands[z]) f.stands[z] = { shut: false, busyV: 0, retryV: 0, by: null };
  }

  function advance(state, f, s, summary) {
    const v = vNow(state);
    f.step += 1;
    f.lastV = v;
    f.nextV = v + ((D.STEPS[f.step] || {}).gap || 0);
    f.met = true;
    openStand(state, f, s.zone);
    if (s.zone) IC.State.addLog(state, `El Franquicias abre un puesto en ${D.STANDS[s.zone].name}.`, 'warning');
    if (!s.opts) {
      f.final = true;
      says(state, s.text, summary);
      if (f.ally && IC.Crew.byId(state, f.ally.id)) crewSays(state, IC.Crew.byId(state, f.ally.id), D.ALLY, summary);
      return;
    }
    const h = s.from === 'crew' ? crewFor(state)[0] : null;
    const n = s.kind === 'ficha' ? 90 + 20 * h.work.lvl : s.kind === 'oferta' ? Math.max(2500, Math.round((state.cash * 0.8) / 500) * 500) : 0;
    const a = (f.ask = { id: `foe_${s.kind}_${v}`, kind: s.kind, n, hid: h ? h.id : '', untilV: v + D.MINS });
    const lines = s.text.map((t) => fill(t, { n: Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' }) }));
    if (!h) return says(state, lines, summary);
    a.who = { id: h.face || h.id, name: h.name, tag: IC.Catalog.HENCHMAN_ROLES[h.role].name };
    a.log = [];
    lines.forEach((t) => add(a.log, 'client', t, v));
    sendSide(state, a, true, summary, true);
  }

  const optsOf = (a) => (a.kind === 'despues' ? D.AFTER.opts : (D.STEPS.find((s) => s.kind === a.kind) || {}).opts || []);
  function options(state, a) {
    const eff = IC.State.getEffectiveStats(state);
    return optsOf(a).map((x) => {
      const cost = x.cost ? a.n : 0;
      return { id: x.id, label: x.label, hint: x.hint || '', cost, stat: x.stat || '', chance: x.stat ? clamp(x.base + (eff[x.stat] - 5) * 0.07, 0.1, 0.95) : 0, why: cost > state.cash ? `Te faltan ${euros(cost - state.cash)}` : '' };
    });
  }
  // Lo que se puede contestar a un mensaje, si es el que espera
  const askOf = (state, msg) => {
    const a = state.foe && state.foe.ask;
    return a && msg && msg.kind === 'foe' && msg.wait && msg.foe === (a.who ? a.id : 'foe') ? a : null;
  };

  const love = (state, a, n) => {
    const h = IC.Crew.byId(state, a.hid);
    if (h) IC.Crew.shift(h, n);
  };
  const respect = (state, n) => void (state.respect = Math.max(0, state.respect + n));
  // Lo que cambia con cada respuesta
  const DO = {
    tarjeta: (state, f) => void (f.marks.tarjeta = 1),
    fuera: (state) => respect(state, 3),
    clientes: (state, f, a, win) => {
      if (!win) return;
      f.marks.tarjeta = 1;
      respect(state, 2);
    },
    sube: (state, f, a) => love(state, a, 10),
    topo: (state, f, a, win) => {
      const h = IC.Crew.byId(state, a.hid);
      if (win && h) f.ally = { id: h.id, name: first(h) };
    },
    libre: (state, f, a, win) => love(state, a, win ? 6 : -5),
    no: (state) => respect(state, 4),
    cuentas: (state, f, a, win) => void (win && (f.marks.cuentas = 1)),
    burla: (state, f, a, win) => win && respect(state, 6),
    fichar: (state, f) => void (f.perk = 'fichar'),
    nombres: (state) => Object.keys(state.factions).forEach((k) => IC.Actions.adjustFaction(state, k, 10)),
    irse: (state) => respect(state, 8),
  };

  // Cierra lo que esperaba respuesta. say: { me, back, note }
  function close(state, f, a, say, summary) {
    const v = vNow(state);
    const h = a.hid && IC.Crew.byId(state, a.hid);
    const d = { quien: h ? first(h) : 'Tu gente' };
    const log = a.log || f.log;
    if (say.me) add(log, 'me', say.me, v);
    add(log, 'client', fill(say.back, d), v);
    if (say.note) add(log, 'note', fill(say.note, d), v);
    f.ask = null;
    if (a.who) sendSide(state, a, false, summary, true);
    else send(state, f, summary, true);
  }

  function answer(state, askId, choice) {
    const f = state.foe;
    const a = f && f.ask;
    if (!a || a.id !== askId) return fail('Eso ya está contestado.');
    const o = options(state, a).find((x) => x.id === choice);
    if (!o) return fail('Esa respuesta no existe.');
    if (o.why) return fail(`${o.why}.`);
    const book = a.kind === 'despues' ? D.AFTER.say[o.id] : D.SAY[o.id];
    const h = a.hid && IC.Crew.byId(state, a.hid);
    const win = o.stat ? Math.random() < o.chance : o.id === 'libre' ? !!h && h.loyalty >= 55 : true;
    if (o.stat) IC.Skills.practice(state, o.stat, win ? 0.3 : 0.15);
    if (o.cost) IC.Books.move(state, 'gente', -o.cost);
    DO[o.id](state, f, a, win);
    const said = book.si ? Object.assign({ me: book.me }, win ? book.si : book.no) : book;
    close(state, f, a, said, null);
    if (o.cost) IC.Tell.say(state, 'rival-subo', { who: h ? h.name : 'Tu gente', cash: o.cost });
    else IC.Tell.say(state, 'rival-dije', { item: o.label });
    return ok('', { cost: o.cost });
  }

  // No has contestado a tiempo
  function lapse(state, f, summary) {
    const a = f.ask;
    if (a.kind === 'ficha') love(state, a, -5);
    close(state, f, a, a.kind === 'despues' ? { back: D.AFTER.silence } : a.kind === 'ficha' ? D.SAY.callarFicha : a.kind === 'oferta' ? D.SAY.callarOferta : D.SAY.callar, summary);
  }

  // =========================================================================
  // LOS PUESTOS
  // =========================================================================
  const guardFor = (state) => IC.Team.free(state).filter((h) => h.role === 'maton').sort((a, b) => b.work.lvl - a.work.lvl)[0] || null;
  const oddsOf = (h) => clamp(0.42 + 0.08 * h.work.lvl, 0.3, 0.85);

  function standWhy(state, z) {
    const f = state.foe;
    if (!isOpen(f, z)) return 'Ahí ya no hay ningún puesto';
    const s = f.stands[z];
    const v = vNow(state);
    if (s.by) return `Ha ido ${s.by.name}`;
    if (s.busyV > v) return 'Ya hay alguien en ello';
    return s.retryV > v ? `Ahora vigilan. Desde las ${IC.State.formatVirtualHM(s.retryV)}` : '';
  }
  const goWhy = (state, z) => standWhy(state, z) || IC.Own.busy(state, D.STAND_FIGHT.energy);
  const sendWhy = (state, z) => standWhy(state, z) || (guardFor(state) ? '' : 'No tienes a ningún matón libre');

  // Ir allí y ponerse a ello
  function begin(state, foe, path, help, zone) {
    const v = vNow(state);
    const st = state.street;
    const def = foe.mode === 'final' ? D.FIGHT : D.STAND_FIGHT;
    IC.Skills.leave(state);
    state.energy = clamp(state.energy - def.energy, 0, 100);
    if (zone && st.location !== zone) {
      const mins = IC.Actions.getTravelCostMins(state);
      IC.Police.onLeave(state);
      st.location = zone;
      IC.State.spend(state, mins);
    }
    Object.assign(st, { watch: null, hidden: null, handoff: null });
    state.op = {
      id: `foe_${v}_${Math.floor(Math.random() * 1e5)}`, key: 'foe', kind: 'foe', startV: v, step: 0, path, chase: false,
      pay: 0, loot: 0, tons: 0, alert: Math.round(clamp(4 + state.heat * 0.2, 0, 30)), goods: null, itemId: '', amount: 0, seen: [], hurt: false,
      help: Math.round(help * 100) / 100, foe,
    };
    return ok('');
  }

  function visit(state, z) {
    const why = goWhy(state, z);
    if (why) return fail(`${why}.`);
    const f = state.foe;
    f.stands[z].busyV = vNow(state) + 180; // En cooperativo, que no vayan dos a la vez
    return begin(state, { mode: 'puesto', z }, [D.STANDS[z].moment, pick(D.MORE)], f.marks.tarjeta ? 0.04 : 0, z);
  }

  function sendGuard(state, z) {
    const why = sendWhy(state, z);
    if (why) return fail(`${why}.`);
    const h = guardFor(state);
    const untilV = vNow(state) + TRIP;
    state.foe.stands[z].by = { h: h.id, name: first(h), untilV };
    h.life.off = { why: 'golpe', text: `Hablando con los ${D.STANDS[z].de}`, untilV: untilV + 200, mode: 'golpe' };
    IC.Tell.say(state, 'rival-mando', { who: h.name, item: D.STANDS[z].de });
    return ok('');
  }

  function shutStand(state, f, z, cash, summary) {
    f.stands[z] = { shut: true, busyV: 0, retryV: 0, by: null };
    respect(state, 3);
    IC.Books.move(state, 'otros', cash);
    IC.State.addLog(state, `Cierras el puesto de El Franquicias en ${D.STANDS[z].name} (+${euros(cash)}).`, 'success');
    const n = shut(f).length;
    says(state, fill(D.CLOSED[(n - 1) % D.CLOSED.length], { zona: D.STANDS[z].name, de: D.STANDS[z].de }), summary);
  }
  const till = () => 50 + Math.floor(Math.random() * 8) * 10;

  // El matón vuelve
  function guardBack(state, f, z, summary) {
    const { by } = f.stands[z];
    const h = IC.Crew.byId(state, by.h);
    f.stands[z].by = null;
    if (!h) return;
    if (h.life.off && h.life.off.why === 'golpe') h.life.off = null;
    const win = Math.random() < oddsOf(h);
    crewSays(state, h, fill(pick(D.SENT[win ? 'si' : 'no']), D.STANDS[z]), summary);
    if (win) shutStand(state, f, z, till(), null);
    else f.stands[z].retryV = vNow(state) + BACK;
  }

  // =========================================================================
  // LA INAUGURACIÓN
  // =========================================================================
  const hourOk = (v) => {
    const h = (v % DAY) / 60;
    return h >= D.FIGHT.hours[0] || h < D.FIGHT.hours[1] - 24;
  };
  const allyOf = (state) => {
    const f = state.foe;
    const h = f && f.ally && IC.Crew.byId(state, f.ally.id);
    // Con el día libre también iría: es la fiesta de su otro jefe
    return h && !(h.life && h.life.off && ['jail', 'hurt', 'viaje', 'golpe'].includes(h.life.off.why)) ? h : null;
  };
  // Lo que llevas ganado y lo que te pesa al llegar: { text, n }
  function helps(state) {
    const f = state.foe;
    const n = shut(f).length;
    const left = opened(f).length;
    return [
      f.marks.tarjeta && { text: 'Sabes cómo trabaja', n: 0.03 },
      f.marks.cuentas && { text: 'Has visto sus cuentas', n: 0.06 },
      allyOf(state) && { text: `${first(allyOf(state))} está dentro`, n: 0.05 },
      n && { text: n === 1 ? 'Un puesto cerrado' : `${n} puestos cerrados`, n: 0.03 * n },
      left && { text: left === 1 ? 'Le queda un puesto' : `Le quedan ${left} puestos`, n: -0.04 * left },
      f.tries && { text: 'Ya conoces la fiesta', n: 0.05 * Math.min(3, f.tries) },
    ].filter(Boolean);
  }
  function fight(state) {
    const f = state.foe;
    if (!active(state) || !f || !f.final || f.end) return null;
    const v = vNow(state);
    const eff = IC.State.getEffectiveStats(state);
    const why = f.busyV > v ? 'Ya hay alguien en ello' : f.nextTryV > v ? `Vuelve a inaugurar a las ${IC.State.formatVirtualHM(Math.ceil(f.nextTryV / 30) * 30)}` : !hourOk(v) ? 'Abre a las 19:00' : IC.Own.busy(state, D.FIGHT.energy);
    return { why, on: hourOk(v) && !(f.nextTryV > v), helps: helps(state), stats: ['labia', 'astucia', 'fuerza'].map((id) => ({ id, lvl: eff[id] })), energy: D.FIGHT.energy };
  }
  function startFight(state) {
    const x = fight(state);
    if (!x) return fail('Ahora no hay ninguna inauguración.');
    if (x.why) return fail(`${x.why}.`);
    const F = D.FIGHT;
    state.foe.busyV = vNow(state) + 240;
    IC.State.addLog(state, `${F.title}.`, 'info');
    return begin(state, { mode: 'final', z: '' }, [F.start, allyOf(state) ? F.ally : pick(F.twists), F.end], x.helps.reduce((n, h) => n + h.n, 0), '');
  }

  // =========================================================================
  // LO QUE PIDE core/jobs.js
  // =========================================================================
  const isFinal = (op) => op.foe.mode === 'final';
  function opDef(state, op) {
    if (isFinal(op)) return { title: D.FIGHT.title, place: D.FIGHT.place, zone: '', art: D.FIGHT.art, heat: 6, respect: 0, giver: '', stats: ['labia', 'astucia', 'fuerza'], mins: 10 };
    const s = D.STANDS[op.foe.z];
    return { title: `El puesto ${s.de}`, place: s.name, zone: op.foe.z, art: s.art, heat: 3, respect: 0, giver: '', stats: ['labia', 'astucia', 'fuerza'], mins: 10 };
  }
  // La cara de quien tienes infiltrado
  function personOf(state) {
    const h = state.foe && state.foe.ally && IC.Crew.byId(state, state.foe.ally.id);
    return { id: (h && h.face) || 'foe_chico', name: h ? first(h) : 'Tu topo' };
  }
  const secured = () => ({ money: 0, items: 0, text: '' });
  const enough = (op) => op.loot >= ENOUGH[op.foe.mode] - 0.005;
  function opView(state, op) {
    const pct = Math.round(clamp(op.loot, 0, 1) * 100);
    const need = Math.round(ENOUGH[op.foe.mode] * 100);
    return {
      steps: isFinal(op) ? D.FIGHT.steps : D.STAND_FIGHT.steps, mark: ENOUGH[op.foe.mode], defense: true,
      goal: isFinal(op) ? `Con un ${need} % se acabó la franquicia` : `Con un ${need} % cierran el puesto`,
      have: enough(op) ? `Lo tienes: ${pct} %` : pct > 0 ? `Le has ganado un ${pct} %` : 'Aún manda él',
      leave: isFinal(op) ? 'Irte de la fiesta' : 'Dejarlo por hoy',
      help: op.help ? `${op.help > 0 ? 'Llegas con ventaja' : 'Llegas con desventaja'}: ${op.help > 0 ? '+' : '−'}${Math.abs(Math.round(op.help * 100))} % en todo.` : '',
      risk: 'Si te pillan, el puesto sigue abierto.',
      gain: (n) => (n > 0 ? `le ganas un ${Math.round(n * 100)} %` : `pierdes un ${Math.round(-n * 100)} %`),
    };
  }

  function settle(state, op, how, end) {
    const f = ensure(state);
    const v = vNow(state);
    const caught = how === 'caught' || how === 'surrender';
    const win = !caught && how !== 'left' && enough(op);
    const final = isFinal(op);
    const e = final ? D.ENDS[win ? 'win' : caught ? 'caught' : how === 'left' ? 'left' : 'lose'] : D.ENDS[win ? 'puestoWin' : caught ? 'puestoCaught' : 'puestoLose'];
    Object.assign(end, { heading: e.heading, quote: e.quote, giver: final ? D.WHO.id : 'foe_chico', giverName: final ? D.WHO.name : '', mood: win === final ? 'suspicious' : 'happy', bad: !win, chips: [], money: 0 });
    const chip = (text, tone) => end.chips.push({ text, tone: tone || '' });
    if (!f || f.end) return chip('Esto ya estaba arreglado');
    if (final) {
      f.busyV = 0;
      if (win) return beaten(state, f, end, chip);
      f.tries = (f.tries || 0) + 1;
      f.nextTryV = v + AGAIN;
      if (how === 'done' && !win) {
        const lost = Math.min(400, Math.round(state.cash * 0.12));
        IC.Books.move(state, 'otros', -lost);
        respect(state, -2);
        if (lost) chip(`Pierdes ${euros(lost)} en el alboroto`, 'bad');
      }
      chip('Podrás volver mañana, y ya conocerás la fiesta');
      IC.Tell.say(state, 'rival-mal', { item: D.WHO.name });
      return;
    }
    const s = f.stands[op.foe.z];
    if (!s || s.shut) return chip('Este puesto ya estaba cerrado');
    s.busyV = 0;
    if (!win) {
      s.retryV = v + BACK;
      chip('Podrás volver en unas horas');
      return;
    }
    const cash = till();
    shutStand(state, f, op.foe.z, cash, null);
    end.money = cash;
    chip('Tu gente vuelve a vender aquí como siempre', 'good');
    IC.Trade.did(state, 'maton', 8);
    IC.Tell.say(state, 'rival-puesto', { item: D.STANDS[op.foe.z].de, cash });
  }

  function beaten(state, f, end, chip) {
    const cash = 600;
    release(state, f);
    f.end = { how: 'win', v: vNow(state) };
    f.nextV = vNow(state) + 60;
    f.after = true;
    respect(state, 15);
    IC.Books.move(state, 'otros', cash);
    end.money = cash;
    chip('Se acabaron los puestos en tu barrio', 'good');
    chip(needed(state) || IC.Climb.leapInfo(state).ready ? 'Ya puedes dar el salto a la ciudad' : 'Un paso menos para la ciudad', 'good');
    IC.State.addLog(state, `El Franquicias cierra para siempre (+${euros(cash)}). Arriba hay cuatro bandas que preguntan por ti.`, 'success');
    IC.Tell.say(state, 'rival-gana', { item: D.WHO.name, cash });
  }

  // Vuelve quien estuviera en uno de sus puestos
  function release(state, f) {
    ZONES.forEach((z) => {
      const by = f.stands[z] && f.stands[z].by;
      const h = by && IC.Crew.byId(state, by.h);
      if (h && h.life.off && h.life.off.why === 'golpe') h.life.off = null;
      if (by) f.stands[z].by = null;
    });
  }

  // Das el salto a la ciudad: lo que quede a medias se cierra solo
  function leave(state) {
    const f = state.foe;
    if (!f) return;
    release(state, f);
    if (f.ask) lapse(state, f, null);
    f.after = false;
    if (!f.end) f.end = { how: 'lejos', v: vNow(state) };
    if (f.log.length) IC.Pirri.thread(state, { key: 'foe', id: 'foe', kind: 'foe', who: D.WHO, log: f.log, wait: false, live: false }, null, false);
  }

  // =========================================================================
  // EL RELOJ
  // =========================================================================
  function tick(state, isOffline, summary) {
    if (!active(state) || (state.tutorialStep || 0) < 3 || IC.Coop.getActorId() !== 'host') return;
    const f = ensure(state);
    const v = vNow(state);
    ZONES.forEach((z) => f.stands[z] && f.stands[z].by && v >= f.stands[z].by.untilV && guardBack(state, f, z, summary));
    if (f.ask && v >= f.ask.untilV) lapse(state, f, summary);
    if (f.ally && !IC.Crew.byId(state, f.ally.id)) f.ally = null;
    const hour = (v % DAY) / 60;
    if (isOffline || f.ask || hour < 10 || hour >= 21) return;
    if (f.end) {
      if (!f.after || v < f.nextV) return;
      f.after = false;
      f.ask = { id: `foe_despues_${v}`, kind: 'despues', n: 0, hid: '', untilV: v + D.MINS };
      says(state, D.AFTER.text, summary);
      return;
    }
    // El Pirri lo ve al rato
    if (f.step === 1 && !f.told && v >= f.lastV + 90) {
      f.told = true;
      if (isOpen(f, 'esquina')) IC.Pirri.post(state, D.PIRRI, summary);
    }
    const s = D.STEPS[f.step];
    if (s && ready(state, f, s, v)) advance(state, f, s, summary);
  }

  // =========================================================================
  // Lo que enseña la pantalla: null si todavía no ha aparecido
  function view(state) {
    const f = state.foe;
    if (!active(state) || !f || !f.met) return null;
    const guard = guardFor(state);
    return {
      mood: f.end ? 'fin' : f.final ? 'final' : f.step > 1 ? 'crece' : 'lejos',
      ask: f.ask, beaten: !!f.end, needed: needed(state), perk: f.perk || '',
      stands: ZONES.map((z) => {
        const s = f.stands[z];
        return Object.assign({ id: z, shut: !!s && s.shut, open: isOpen(f, z), why: isOpen(f, z) ? goWhy(state, z) : '', sendWhy: isOpen(f, z) ? sendWhy(state, z) : '', by: s && s.by ? s.by : null }, D.STANDS[z]);
      }),
      guard: guard ? { name: first(guard), odds: oddsOf(guard) } : null,
      fight: fight(state), energy: D.STAND_FIGHT.energy, slow: Math.round((1 - SLOW) * 100),
    };
  }
  function signature(state) {
    const f = state.foe;
    if (!f || !f.met) return '';
    const x = view(state);
    return x ? [x.mood, f.ask ? f.ask.id : '', x.stands.map((s) => `${s.open ? 1 : 0}${s.shut ? 1 : 0}${s.why}${s.sendWhy}`).join(), x.fight ? x.fight.why : '', x.guard ? x.guard.name : '', f.end ? 1 : 0].join('|') : f.perk || '';
  }

  const action = (run) => (state, ...args) => {
    const res = run(state, ...args.map((x) => String(x === undefined ? '' : x)));
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, { foeAnswer: action(answer), foeVisit: action(visit), foeSend: action(sendGuard), foeFight: action(startFight) });

  IC.Foe = { ensure, active, needed, pace, options, askOf, fight, view, tick, leave, signature, personOf, opDef, opView, secured, settle, _test: { advance, standWhy, helps } };
})(window);
