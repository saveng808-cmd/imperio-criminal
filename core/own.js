// Imperio Criminal — core/own.js
// Desde la Era II, lo que hace tu gente también lo puedes hacer tú: llevar una carga a otro barrio, cobrar a quien debe,
// acompañar a los chavales y cuadrar la caja. Los textos están en data/own.js y las pantallas en ui/own.js.
//
//   state.op.own    = { kind: 'viaje' | 'cobro', ... } mientras lo juegas, momento a momento (core/jobs.js)
//   state.own       = { tripV: cuándo puedes volver a salir de viaje }  de cada jugador
//   state.staff.debts  = [{ uid, cid, name, n, kind, v, by, backV }]  quien debe. by y backV: a quién has mandado
//   state.staff.debtDay, debtV    último día que se miró y última vez que te avisaron
//   state.staff.roundV    hasta cuándo dura tu ronda con los chavales
//   state.staff.booksTurn, booksV    última caja que has cuadrado tú

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.OwnData;

  const YO = 'yo';
  const TRIP_ENERGY = 24;
  const DEBT_ENERGY = 12;
  const ROUND_ENERGY = 14;
  const ROUND_MINS = 45;
  const ROUND_LASTS = 480;
  const BOOKS_ENERGY = 6;
  const BOOKS_MINS = 25;
  const BOOKS_LAST = 1440; // Lo que duran al día las cuentas que haces tú
  const MOST_DEBTS = 3;
  const DEBT_LASTS = 4 * 1440;
  const TELL_EVERY = 2 * 1440;
  const SCALE = [0, 1, 1.8, 3];

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const euros = (n) => `${money(n)} €`;
  const first = (h) => IC.State.firstName(h.name);
  const fill = (t, d) => t.replace(/\{(\w+)\}/g, (_, k) => d[k]);
  const join = (t) => t.replace(/\b(a|de) el /g, '$1l ').replace(/\bdel /g, 'del '); // «de el» es «del»
  const lvl = (state, id) => IC.Trade.level(state, id);

  const mine = (state) => state.own || (state.own = { tripV: 0 });

  // Por qué ahora no puedes ponerte con nada, o ''
  function busy(state, energy) {
    if (!(state.era > 0)) return 'Todavía no tienes banda';
    if (state.op) return 'Ya tienes algo entre manos';
    if (IC.Police.blocked(state)) return IC.Police.blocked(state);
    if (state.injuredUntil > IC.State.nowSec()) return 'Tienes una herida';
    if (state.pendingEvent) return 'Acaba antes lo que tienes a medias';
    if (state.street.travelingTo) return 'Vas de camino a otro sitio';
    if (state.energy < energy) return `Necesitas ${energy} de energía`;
    return '';
  }

  // Lo que empieza se juega con la pantalla de los encargos
  function start(state, key, path, more) {
    const v = vNow(state);
    IC.Skills.leave(state);
    Object.assign(state.street, { watch: null, hidden: null, handoff: null });
    state.op = Object.assign(
      {
        id: `own_${v}_${Math.floor(Math.random() * 1e5)}`, key, kind: 'own', startV: v, step: 0, path, chase: false,
        pay: 0, loot: 0, tons: 0, alert: Math.round(clamp(4 + state.heat * 0.2, 0, 30)), goods: null, itemId: '', amount: 0, seen: [], hurt: false, help: 0,
      },
      more
    );
  }

  // =========================================================================
  // LLEVAR TÚ LA CARGA
  // =========================================================================
  // Como quien reparte, pero sin comisión. Lo usa previewTrip de core/staff.js
  const me = (state) => ({ id: YO, name: 'Tú', role: 'conductor', trait: '', iq: 95, loyalty: 100, life: { cut: 0 }, work: { lvl: lvl(state, 'conductor'), press: 47, firm: 82 } });
  const faster = (state) => 0.7 * IC.Trade.faster(state);

  function tripWhy(state) {
    const wait = mine(state).tripV - vNow(state);
    return busy(state, TRIP_ENERGY) || (wait > 0 ? `Acabas de volver. Descansa hasta las ${hm(mine(state).tripV)}` : '');
  }

  function trip(state, key, grams, destId, methodId) {
    const why = tripWhy(state);
    if (why) return fail(`${why}.`);
    const S = IC.Staff;
    if (S.methodLock(state, methodId)) return fail(`Para eso necesitas ${S.methodLock(state, methodId).toLowerCase()}.`);
    const p = S.previewTrip(state, YO, key, grams, destId, methodId);
    if (!p) return fail('Elige qué carga llevas y a dónde.');
    if (state.cash < p.cost) return fail(`Prepararlo cuesta ${euros(p.cost)} y no te llega.`);
    const v = vNow(state);
    IC.Books.move(state, 'repartos', -p.cost);
    S.takeLoad(state, p);
    state.energy = clamp(state.energy - TRIP_ENERGY, 0, 100);
    mine(state).tripV = v + Math.round(p.hours * 60);
    const long = p.hours >= 3.5;
    const seen = mine(state).seen || [];
    const road = IC.Jobs.twistsFor(state, ['carretera']);
    const fresh = road.filter((t) => !seen.includes(t));
    const one = pick(fresh.length ? fresh : road);
    mine(state).seen = [one].concat(seen).slice(0, 2);
    const path = [one, long ? pick(IC.Jobs.twistsFor(state, ['coche', 'ruta'])) : null, pick(D.ARRIVE)].filter(Boolean);
    start(state, 'viaje', path, {
      pay: p.gross,
      alert: Math.round(clamp(4 + p.risk * 130, 0, 55)),
      help: IC.Trade.luck(state, 'conductor'),
      own: { kind: 'viaje', dest: destId, strainId: p.lot.strainId, itemId: p.lot.itemId, qualityId: p.lot.qualityId, grams: p.grams, mins: Math.round((p.hours * 60) / path.length) },
    });
    IC.State.addLog(state, `Sales hacia ${IC.Crew.ZONES[destId]} con ${S.lotAmount(p.lot, p.grams)} de ${S.lotName(p.lot)}.`, 'info');
    IC.Tell.say(state, 'viaje-voy', { item: `${S.lotAmount(p.lot, p.grams)} de ${S.lotName(p.lot)}`, room: IC.Crew.ZONES[destId] });
    return ok('');
  }

  // =========================================================================
  // QUIEN DEBE
  // =========================================================================
  const debts = (state) => (state.staff && state.staff.debts) || [];
  const open = (state) => debts(state).filter((d) => !d.by && !d.taken);
  const debtWhy = (state, d) => (d.taken ? 'Ya hay alguien en ello' : d.by ? 'Ya ha ido alguien' : busy(state, DEBT_ENERGY));
  const freeGuard = (state) => IC.Staff.onDuty(state, 'maton').find((h) => !h.guard && !debts(state).some((d) => d.by === h.id));

  // Los clientes a los que atiende tu gente
  const buyers = (state) => (IC.Coop.hostPhoneOf(state).contacts || []).filter((c) => !c.mine && !c.ghosted && !c.blockedByPlayer && !c.boss && !debts(state).some((d) => d.cid === c.id));

  function newDebt(state) {
    const list = buyers(state);
    if (!list.length) return null;
    const c = pick(list);
    const d = {
      uid: `debe_${vNow(state)}_${Math.floor(Math.random() * 1e5)}`, cid: c.id, name: c.name, kind: pick(['olvido', 'olvido', 'evita', 'bravo']),
      n: Math.round((rnd(70, 180) * (SCALE[state.era] || 1)) / 10) * 10, v: vNow(state),
    };
    state.staff.debts = debts(state).concat(d);
    return d;
  }
  const drop = (state, uid) => (state.staff.debts = debts(state).filter((d) => d.uid !== uid));
  const debtorOf = (state, d) => (IC.Coop.hostPhoneOf(state).contacts || []).find((c) => c.id === d.cid);
  const feel = (state, d, n) => {
    const c = debtorOf(state, d);
    if (c) c.trust = clamp((c.trust || 0) + n, 0, 100);
  };
  const closeNote = (state, uid) =>
    IC.Pirri.phones(state).forEach((p) =>
      (p.messages || []).forEach((m) => {
        if (m.kind !== 'debt' || m.debt !== uid || m.status !== 'unread') return;
        m.status = 'done';
        delete m.live;
      })
    );

  function visit(state, uid) {
    const d = debts(state).find((x) => x.uid === uid);
    if (!d) return fail('Eso ya está arreglado.');
    const why = debtWhy(state, d);
    if (why) return fail(`${why}.`);
    d.taken = true;
    d.takenV = vNow(state);
    closeNote(state, uid);
    state.energy = clamp(state.energy - DEBT_ENERGY, 0, 100);
    start(state, 'cobro', [`${d.kind}_1`, pick(D.ENDS)], {
      pay: d.n, help: IC.Trade.luck(state, 'maton'), own: { kind: 'cobro', uid, cid: d.cid, name: d.name, n: d.n, mins: 15 },
    });
    return ok('');
  }

  function send(state, uid) {
    const d = debts(state).find((x) => x.uid === uid);
    if (!d || d.by || d.taken) return fail('Eso ya está en marcha.');
    const h = freeGuard(state);
    if (!h) return fail('No tienes a nadie libre para eso.');
    d.by = h.id;
    d.backV = vNow(state) + Math.round(rnd(70, 130));
    closeNote(state, uid);
    return ok(`${first(h)} va a hablar con ${d.name}. Vuelve a las ${hm(d.backV)}.`);
  }

  function forgive(state, uid) {
    const d = debts(state).find((x) => x.uid === uid);
    if (!d || d.by || d.taken) return fail('Eso ya está en marcha.');
    drop(state, uid);
    closeNote(state, uid);
    feel(state, d, 8);
    state.moral = clamp(state.moral + 1, -100, 100);
    return ok(`${d.name} se queda en paz y no lo va a olvidar.`);
  }

  // Vuelve quien has mandado
  function sent(state, d, summary) {
    const h = IC.Crew.byId(state, d.by);
    const good = h && h.work ? Math.random() < 0.5 + 0.08 * h.work.lvl - (d.kind === 'bravo' ? 0.08 : 0) : false;
    const how = !h ? 'mal' : good ? 'bien' : Math.random() < 0.6 ? 'medio' : 'mal';
    const n = how === 'bien' ? d.n : how === 'medio' ? Math.round((d.n * rnd(0.3, 0.6)) / 5) * 5 : 0;
    if (n) IC.Books.move(state, 'cobros', n);
    if (how === 'mal' && h) {
      d.by = '';
      d.backV = 0;
    } else drop(state, d.uid);
    if (how !== 'mal') feel(state, d, -2);
    if (!h) return;
    const text = fill(pick(D.DONE[how]), { who: d.name, n: euros(n) });
    IC.State.addLog(state, `${first(h)}: ${text}`, n ? 'success' : 'warning');
    IC.Pirri.post(state, [text], summary, null, null, { id: h.face || h.id, name: h.name, tag: IC.Crew.roleName(h) });
  }

  function tell(state, d, summary) {
    const kids = IC.Staff.onDuty(state, 'chaval');
    const h = kids.find((k) => IC.Staff.clientsOf(state, k).some((x) => x.id === d.cid)) || pick(kids);
    if (!h) return;
    state.staff.debtV = vNow(state);
    IC.Pirri.post(state, [fill(pick(D.TELL[d.kind]), { who: d.name, n: euros(d.n) }), pick(D.ASK)], summary, { kind: 'debt', debt: d.uid, live: 1, expiresAtV: d.v + DEBT_LASTS }, null, { id: h.face || h.id, name: h.name, tag: IC.Crew.roleName(h) });
  }

  function options(state, msg) {
    if (msg.kind !== 'debt' || msg.status !== 'unread') return [];
    const d = debts(state).find((x) => x.uid === msg.debt);
    if (!d) return [];
    const h = freeGuard(state);
    return [
      { id: 'voy', label: 'Voy yo a cobrar', hint: `${DEBT_ENERGY} de energía`, why: debtWhy(state, d) },
      { id: 'mando', label: h ? `Que vaya ${first(h)}` : 'Que vaya un matón', hint: 'Tarda un par de horas', why: h ? '' : 'No tienes a nadie libre' },
      { id: 'perdono', label: `Perdonar los ${euros(d.n)}`, hint: 'Se fiará más de vosotros' },
    ];
  }
  function answer(state, msgId, choice) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    const o = msg && options(state, msg).find((x) => x.id === choice);
    if (!o) return fail('Eso ya está arreglado.');
    if (o.why) return fail(`${o.why}.`);
    const h = freeGuard(state);
    const v = vNow(state);
    const res = { voy: visit, mando: send, perdono: forgive }[choice](state, msg.debt);
    if (!res.ok) return res;
    const say = (t) => fill(t, { maton: h ? first(h) : '' });
    msg.chatLog.push({ from: 'me', text: say(pick(D.SAY[choice])), vMin: v }, { from: 'client', text: say(pick(D.BACK[choice])), vMin: v });
    msg.text = msg.chatLog[msg.chatLog.length - 1].text;
    return ok('', { go: choice === 'voy' });
  }

  // =========================================================================
  // LA RONDA CON LOS CHAVALES
  // =========================================================================
  const onRound = (state) => ((state.staff && state.staff.roundV) || 0) > vNow(state);
  // Lo que cuentas como protección (core/staff.js)
  const guards = (state) => (onRound(state) ? state.staff.roundN || 1 : 0);
  const roundWhy = (state) => (onRound(state) ? `La última dura hasta las ${hm(state.staff.roundV)}` : !IC.Staff.onDuty(state, 'chaval').length ? 'No hay chavales en la calle' : busy(state, ROUND_ENERGY));
  function round(state) {
    if (!IC.Staff.ensure(state)) return fail('Todavía no tienes banda.');
    const why = roundWhy(state);
    if (why) return fail(`${why}.`);
    state.energy = clamp(state.energy - ROUND_ENERGY, 0, 100);
    IC.State.spend(state, ROUND_MINS);
    state.staff.roundV = vNow(state) + ROUND_LASTS + IC.Gun.roundMins(state);
    state.staff.roundN = lvl(state, 'maton') >= 3 ? 2 : 1;
    IC.Trade.did(state, 'maton', 5);
    IC.Skills.practice(state, 'fuerza', 0.12);
    IC.State.addLog(state, `Haces la ronda con los chavales. Hasta las ${hm(state.staff.roundV)} nadie se les acerca con malas ideas.`, 'success');
    IC.Tell.say(state, 'ronda', { v: state.staff.roundV });
    return ok(`Te han visto con ellos. Hasta las ${hm(state.staff.roundV)} tendrán menos sustos.`);
  }

  // =========================================================================
  // CUADRAR LA CAJA
  // =========================================================================
  const turnOf = (v) => Math.floor((v - 510) / 720); // Como el contable: a las 8:30 y a las 20:30
  const held = (state) => state.henchmen.reduce((n, h) => n + (h.life && h.life.off && h.life.off.why === 'jail' ? 0 : Math.floor(h.pendingCash || 0)), 0) + Math.floor(state.buildings.tapaderaVault || 0);
  const booksWhy = (state) => (state.staff && state.staff.booksTurn === turnOf(vNow(state)) ? `Ya está cuadrada. La siguiente, a las ${hm((turnOf(vNow(state)) + 1) * 720 + 510)}` : !state.henchmen.some((h) => h.role === 'chaval') ? 'Sin nadie vendiendo no hay caja que cuadrar' : busy(state, BOOKS_ENERGY));
  const kept = (state) => ((state.staff && state.staff.booksV) || -1e6) + BOOKS_LAST > vNow(state); // ¿Están las cuentas al día sin contable?

  // Lo que falta en los sobres, más o menos: sale de lo que se ha vendido hoy
  function lost(state) {
    const day = IC.Books.sum(state, 1);
    const sold = Math.max(held(state), ...day.in.filter((x) => x.id === 'barrio' || x.id === 'contactos').map((x) => x.n), 0);
    const k = SCALE[state.era] || 1;
    return Math.round(clamp(sold * 0.06, 18 * k, 90 * k));
  }
  // right: los que has pillado; all: los que había; bad: los que estaban bien y has marcado
  function books(state, right, all, bad) {
    if (!IC.Staff.ensure(state)) return fail('Todavía no tienes banda.');
    const why = booksWhy(state);
    if (why) return fail(`${why}.`);
    const total = clamp(Math.floor(Number(all) || 0), 1, 3);
    const hit = clamp(Math.floor(Number(right) || 0), 0, total);
    const miss = clamp(Math.floor(Number(bad) || 0), 0, 6);
    const pool = lost(state) * IC.Trade.finds(state);
    const found = Math.max(0, Math.round((pool * (hit - miss * 0.5)) / total));
    const st = state.staff;
    st.booksTurn = turnOf(vNow(state));
    state.energy = clamp(state.energy - BOOKS_ENERGY, 0, 100);
    IC.State.spend(state, BOOKS_MINS);
    const vault = Math.floor(state.buildings.tapaderaVault || 0);
    let got = IC.Staff.gather(state);
    if (vault > 0) {
      IC.Books.move(state, 'tapadera', vault);
      state.buildings.tapaderaVault = 0;
      got += vault;
    }
    if (found) IC.Books.move(state, 'gente', found);
    st.booksV = vNow(state);
    IC.Trade.did(state, 'contable', 4 + hit * 2);
    IC.Skills.practice(state, 'astucia', 0.1 + hit * 0.06);
    IC.State.addLog(state, `Cuadras la caja: ${euros(got)} recogidos${found ? ` y ${euros(found)} que faltaban` : ''}.`, 'success');
    IC.Tell.say(state, 'cuadro', { cash: got + found });
    return ok('', { got, found, hit, all: total, bad: miss });
  }

  // =========================================================================
  // LO QUE PIDE core/jobs.js
  // =========================================================================
  const ART = { barrio_asfalto: 'callejon', mercado_viejo: 'trastero', zona_industrial: 'desguace', muelles_sur: 'muelles', suburbio_digital: 'puerta', distrito_financiero: 'mesa' };
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const last = (op) => op.step >= op.path.length - 1;
  function opDef(state, op) {
    const w = op.own;
    if (w.kind === 'viaje') return { title: 'Llevas tú la carga', place: last(op) ? cap(IC.Crew.ZONES[w.dest]) : join(`De camino a ${IC.Crew.ZONES[w.dest]}`), zone: '', art: last(op) ? ART[w.dest] : 'desguace', heat: 3, respect: 1, mins: w.mins };
    return { title: `${w.name} te debe ${euros(w.n)}`, place: 'En su portal', zone: '', art: 'puerta', heat: 1, respect: 1, giver: w.cid, giverName: w.name, mins: w.mins };
  }
  const worth = (op) => Math.round(op.pay * clamp(op.loot, 0, 1.1));
  const secured = (state, op) => ({ money: 0, items: 0, text: euros(worth(op)) });
  function opView(state, op) {
    const n = worth(op);
    const viaje = op.own.kind === 'viaje';
    return {
      steps: !viaje ? ['En la puerta', 'Arreglarlo'] : op.path.length > 2 ? ['El camino', 'Un susto', 'La entrega'] : ['El camino', 'La entrega'], mark: 1, defense: false,
      goal: `${euros(op.pay)} en juego`,
      have: n ? `Llevas ${euros(n)}` : viaje ? 'Aún no has llegado' : 'Aún no te ha dado nada',
      leave: viaje ? 'Dar la vuelta con la carga' : n ? `Largarte con ${euros(n)}` : 'Dejarlo por hoy',
      help: op.help ? `Se te da bien: +${Math.round(op.help * 100)} % en todo.` : '',
      risk: viaje ? 'Si te pillan, pierdes la carga.' : 'Si te pillan, no cobras nada.',
      gain: (k) => `${k > 0 ? '+' : '−'}${IC.State.dots(money(Math.abs(op.pay * k)))} €`,
    };
  }
  // Quien tienes delante en un cobro es quien debe
  const personOf = (op) => (op.own.kind === 'cobro' ? { id: op.own.cid, name: op.own.name } : null);

  function settle(state, op, how, end) {
    const caught = how === 'caught' || how === 'surrender';
    end.money = 0;
    end.chips = [];
    (op.own.kind === 'viaje' ? endTrip : endDebt)(state, op, how, end, caught);
  }

  function endTrip(state, op, how, end, caught) {
    const w = op.own;
    const S = IC.Staff;
    const where = IC.Crew.ZONES[w.dest];
    end.quiet = true;
    if (caught) {
      end.heading = 'Te paran con todo';
      end.chips.push({ text: `Pierdes ${S.lotAmount(w, w.grams)} de ${S.lotName(w)}`, tone: 'bad' });
      return;
    }
    if (how === 'left' || how === 'escaped') {
      const back = Math.max(1, Math.round(w.grams * (how === 'left' ? 0.95 : 0.45)));
      if (w.itemId) IC.State.addContrabandLot(state, w.itemId, back, w.qualityId, true);
      else IC.State.addInventoryLot(state, w.strainId, w.qualityId, back, '', { force: true });
      end.heading = how === 'left' ? 'Media vuelta' : 'Por los pelos';
      end.chips.push({ text: `Vuelven ${S.lotAmount(w, back)} al almacén`, tone: how === 'left' ? '' : 'bad' });
      end.bad = how === 'escaped';
      IC.State.addLog(state, join(`Vuelves de ${where} con ${S.lotAmount(w, back)} sin vender.`), 'warning');
      IC.Trade.did(state, 'conductor', 3);
      return;
    }
    const share = clamp(op.loot, 0, 1.1);
    const n = Math.round(op.pay * share);
    end.money = n;
    end.share = share;
    end.heading = share >= 0.95 ? 'Entrega perfecta' : share >= 0.75 ? 'Entregado' : 'Llega lo que llega';
    IC.Books.move(state, 'repartos', n);
    const g = w.itemId ? Math.round(op.pay / 5) : w.grams;
    IC.Climb.count(state, 'sold', g);
    if (!w.itemId) IC.Quests.on(state, 'sale', { g });
    state.respect += Math.floor(g / 250);
    IC.Trade.did(state, 'conductor', 10 + (share >= 0.95 ? 4 : 0));
    IC.State.addLog(state, join(`Vuelves de ${where} con ${euros(n)}.`), 'success');
    IC.Tell.say(state, 'viaje', { room: where, cash: n });
  }

  function endDebt(state, op, how, end, caught) {
    const w = op.own;
    const d = debts(state).find((x) => x.uid === w.uid);
    const share = caught ? 0 : clamp(op.loot, 0, 1);
    const n = Math.round((op.pay * share) / 5) * 5;
    end.share = share;
    end.money = n;
    end.mood = n >= op.pay * 0.9 ? 'neutral' : n ? 'suspicious' : 'angry';
    end.heading = caught ? 'Alguien ha llamado a la policía' : share >= 0.9 ? 'Deuda cobrada' : n ? 'Algo es algo' : 'Hoy no paga';
    end.bad = !n;
    end.quote = caught ? '«Yo no he llamado a nadie, ¿eh?».' : pick(D.PAID[share >= 0.9 ? 'bien' : n ? 'medio' : 'nada']);
    if (n) IC.Books.move(state, 'cobros', n);
    if (d) {
      if (n || caught) drop(state, w.uid);
      else {
        d.taken = false;
        end.chips.push({ text: 'Puedes volver otro día', tone: '' });
      }
      feel(state, d, share >= 0.9 ? -1 : 1);
    }
    IC.Trade.did(state, 'maton', n ? 8 : 4);
    IC.State.addLog(state, n ? `${w.name} te paga ${euros(n)} de lo que debía.` : `${w.name} no te paga.`, n ? 'success' : 'warning');
    if (n) IC.Tell.say(state, 'deuda', { who: w.name, cash: n });
  }

  // =========================================================================
  // EL RELOJ
  // =========================================================================
  function tick(state, isOffline, summary) {
    if (!(state.era > 0) || !state.staff || (state.tutorialStep || 0) < 3 || IC.Coop.getActorId() !== 'host') return;
    const st = state.staff;
    const v = vNow(state);
    debts(state).slice().forEach((d) => {
      if (d.by && v >= d.backV) sent(state, d, summary);
      else if (d.taken && v - (d.takenV || 0) > 720 && !playing(state, d.uid)) d.taken = false; // Se fue a medias
      else if (!d.by && !d.taken && v - d.v > DEBT_LASTS) {
        drop(state, d.uid);
        closeNote(state, d.uid);
      }
    });
    const day = Math.floor(v / 1440);
    const hour = Math.floor((v % 1440) / 60);
    if (isOffline || hour < 11 || hour > 20 || st.debtDay === day || !IC.Staff.onDuty(state, 'chaval').length) return;
    const isNew = st.debtDay === undefined;
    st.debtDay = day;
    if (debts(state).length >= MOST_DEBTS || (!isNew && Math.random() > 0.62)) return;
    const d = newDebt(state);
    if (d && v - (st.debtV || -1e6) >= TELL_EVERY) tell(state, d, summary);
  }
  const playing = (state, uid) => [state].concat(Object.values((state.coop && state.coop.profiles) || {})).some((p) => p.op && p.op.own && p.op.own.uid === uid);

  const signature = (state) => {
    const st = state.staff || {};
    return state.era > 0 ? [debts(state).map((d) => `${d.uid}${d.by || ''}${d.taken ? 1 : 0}`).join(), onRound(state) ? 1 : 0, st.booksTurn, turnOf(vNow(state)), kept(state) ? 1 : 0, (state.own || {}).tripV > vNow(state) ? 1 : 0].join('|') : '';
  };

  const action = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, { ownTrip: action(trip), visitDebt: action(visit), sendDebt: action(send), forgiveDebt: action(forgive), answerDebt: action(answer), ownRound: action(round), ownBooks: action(books) });

  IC.Own = { YO, busy, TRIP_ENERGY, DEBT_ENERGY, ROUND_ENERGY, BOOKS_ENERGY, me, faster, tripWhy, debts, open, debtWhy, freeGuard, newDebt, options, guards, onRound, roundWhy, booksWhy, held, kept, opDef, secured, opView, personOf, settle, tick, signature };
})(window);
