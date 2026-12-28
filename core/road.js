// Imperio Criminal — core/road.js
// El camino de la Era I: las metas con premio y la historia con quien manda en el barrio, que acaba con tu propio
// cártel. Empieza siendo El Tuerto; si se fía de ti del todo te presenta a su jefe, El Barbero, y la traición es suya.
// Los textos están en data/road.js, la pantalla en ui/road.js y el encuentro final se juega con core/jobs.js.
//
//   state.road = { got: { meta: minuto en que la cumples }, paid: { meta: minuto en que recoges el premio },
//                  best: mejor calidad cosechada, crops: cosechas decentes y home: lo que han dado { g, worth }, boss,
//                  end: cómo acabó la Era I { how, v, seen, rules: con qué reglas se fundó, ... } }
//   boss = { who: quién manda ('tuerto' o 'barbero'), mood: cuánto le molestas (0-100), step: por dónde va la
//            historia, nextV: cuándo sigue,
//            issue: lo que te ha preguntado { id, kind, n, untilV }, promiseV: hasta cuándo esperas para comprarle,
//            ally: Chispa (o El Tuerto, contra El Barbero) está contigo, warned: te avisará, fooled: no sospecha
//            que sabes nada, meetV: hora de la cita, war: ya no te vende,
//            nextTryV: cuándo puedes volver a por él, tries: veces que has perdido,
//            peace: os habéis dado la mano y te consigue el local más barato }

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.RoadData;

  const DAY = 1440;
  const FOUND = { cash: 1800, respect: 200, rent: 900, friend: 600, crops: 3 };
  // El equipo de casa: sin él no se aprende a llevar un local
  const GEAR = [['lights', 'Armario y luz'], ['pots', 'Maceta'], ['wateringCan', 'Regadera'], ['dryer', 'Secado']];
  // Lo que hace falta para cada era siguiente. Quien fundó su cártel cuando se pedía menos sigue con lo de entonces
  const NEXT = { 1: { local: 2, respect: 400 }, 2: { local: 3, respect: 800 } };
  const NEXT_OLD = { 1: { local: 2, respect: 95 }, 2: { local: 3, respect: 220 } };
  const ENOUGH = 0.7; // Terreno que hay que ganarle para quedarse la esquina
  const FRIEND = 40; // Por debajo, El Tuerto se despide a buenas
  const HOSTILE = 55; // Por encima, prepara la encerrona
  const CASE_MONEY = 650; // Lo que guarda en su almacén
  const MEET_HOUR = 22;
  const MEET_MINS = 240; // Hasta las 2:00
  const ENERGY = 15;
  // Con cuánto respeto da cada paso, y cuánto espera desde el anterior
  const GAP = 2.5 * DAY;
  const STEPS = {
    tuerto: [
      { kind: 'visto', respect: 14, gap: 0 },
      { kind: 'parte', respect: 40, gap: GAP },
      { kind: 'chispa', respect: 90, gap: GAP },
      { kind: 'cita', respect: 150, gap: GAP },
    ],
    // El Barbero no espera a que le molestes: espera a que estés a punto de montar lo tuyo
    barbero: [
      { kind: 'planes', respect: 0, gap: 2 * DAY },
      { kind: 'aviso', respect: 100, gap: 2 * DAY },
      { kind: 'llaves', respect: FOUND.respect, gap: DAY / 2, ready: true },
    ],
  };
  const AMBUSH = ['cita', 'llaves']; // Con estos te espera una encerrona
  const FIGHT = 150; // Con menos respeto, quitarle el sitio no serviría de nada: nadie te seguiría

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor(v / DAY);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const fail = (message) => ({ ok: false, message });
  const ok = (message, more) => Object.assign({ ok: true, message: message || '' }, more);
  const money = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.'); // El navegador no pone punto a 1.800
  const fill = (text, data) => text.replace(/\{(\w+)\}/g, (_, k) => (data && data[k] !== undefined ? (typeof data[k] === 'number' ? money(data[k]) : data[k]) : ''));
  // Quien manda ahora en el barrio, con sus frases
  const bossOf = (state) => D.BOSSES[ensure(state).boss.who] || D.BOSSES.tuerto;
  const relOf = (state) => state.street.employers[bossOf(state).id] || state.street.employers.tuerto;
  const say = (state, key, data) => fill(pick([].concat(bossOf(state).SAY[key] || D.BOSSES.tuerto.SAY[key])), data);
  const defOf = (id) => D.GOALS.find((g) => g.id === id);
  const saved = (state) => Math.floor(state.cash) + Math.floor(state.street.mattressCash || 0);
  const started = (state) => state.era === 0 && (state.tutorialStep || 0) >= 3;

  const freshBoss = () => ({ who: 'tuerto', mood: 20, step: 0, nextV: 0, day: -1, issue: null, promiseV: 0, ally: false, warned: false, fooled: false, meetV: 0, war: false, nextTryV: 0, tries: 0, peace: false });

  function ensure(state) {
    let r = state.road;
    if (!r || typeof r !== 'object') r = state.road = { got: {}, paid: {}, best: 0, boss: freshBoss(), end: null };
    if (!r.got || typeof r.got !== 'object') r.got = {};
    if (!r.paid || typeof r.paid !== 'object') r.paid = {};
    // Antes no se contaban: valen las que ya hubieras recogido
    if (!Number.isFinite(r.crops)) r.crops = r.best >= 2 ? Math.max(1, Object.values((state.garden && state.garden.grown) || {}).reduce((s, n) => s + n, 0)) : 0;
    if (!r.home || typeof r.home !== 'object') r.home = { g: 0, worth: 0 };
    if (!r.boss || typeof r.boss !== 'object' || !Number.isFinite(r.boss.mood)) r.boss = freshBoss();
    if (r.boss.who === 'barbero' && !state.street.employers.barbero) r.boss.who = 'tuerto'; // Si no os han presentado, no puede mandar él
    return r;
  }

  // =========================================================================
  // LAS METAS
  // =========================================================================
  // Con quien más tratos has hecho, para saber quién te presenta a su gente
  const bestClient = (state) => (state.phone.contacts || []).filter((c) => !c.ghosted && !c.blockedByPlayer).reduce((a, c) => ((c.deals || 0) > ((a && a.deals) || 0) ? c : a), null);

  function countOf(state, id) {
    const g = state.grow || {};
    if (id === 'pase') return state.tutorialStep || 0;
    if (id === 'fijo') return ((bestClient(state) || {}).deals || 0);
    if (id === 'sonia' || id === 'rafa') return Math.floor(state.respect);
    if (id === 'colchon') return Math.floor(state.street.mattressCash || 0);
    if (id === 'plantar') return ensure(state).best > 0 || Object.values(IC.Catalog.GROW_PLOTS).flat().some((p) => g[p]) || Object.keys((state.garden && state.garden.grown) || {}).length ? 1 : 0;
    if (id === 'cosecha') return ensure(state).best >= 2 ? 1 : 0;
    if (id === 'cosechas') return ensure(state).crops;
    return saved(state);
  }

  // Lo que te falta para plantar por primera vez
  function gearText(state) {
    const n = IC.Actions.getMissingGrowGear(state, 'indoor').reduce((sum, x) => sum + x.cost, 0);
    return n ? `te cuesta ${money(n)} €` : 'ya lo tienes';
  }

  // Lo que tienes en casa para plantar, y lo que ya le has sacado
  const gear = (state) => GEAR.map(([id, name]) => ({ id, name, have: IC.Rooms.level(state, id, 'indoor') > 0 }));
  function cropText(state) {
    const h = ensure(state).home;
    return h.g ? ` Hasta ahora te han dado ${money(h.g)} g: unos ${money(h.worth)} € en la calle.` : '';
  }

  function goals(state) {
    const r = ensure(state);
    return D.GOALS.map((g) => {
      const last = g.id === 'cartel';
      const done = !!r.got[g.id];
      const need = last ? g.need - spared(state) : g.need;
      const n = done && !last ? need : Math.min(need, countOf(state, g.id));
      const friend = g.id === 'fijo' ? bestClient(state) : null;
      return Object.assign({}, g, {
        who: g.who || (friend ? friend.id : ''),
        name: friend ? friend.name : g.name,
        how: fill(g.how, { equipo: gearText(state), cosechado: cropText(state) }),
        now: n,
        need,
        share: clamp(n / need, 0, 1),
        done,
        ready: done && !r.paid[g.id] && !last,
        paid: !!r.paid[g.id],
        last,
      });
    });
  }
  // La que toca: la primera sin cumplir. Las demás también cuentan si llegan antes
  const current = (state) => goals(state).find((g) => !g.done) || goals(state)[D.GOALS.length - 1];
  const waiting = (state) => goals(state).filter((g) => g.ready);

  // Apunta las que se acaban de cumplir
  function check(state) {
    if (state.era !== 0) return [];
    const r = ensure(state);
    const v = vNow(state);
    const news = D.GOALS.filter((g) => g.id !== 'cartel' && !r.got[g.id] && countOf(state, g.id) >= g.need);
    news.forEach((g) => {
      r.got[g.id] = v;
      IC.State.addLog(state, `Meta cumplida: ${g.title}. Tienes un premio por recoger.`, 'success');
    });
    return news;
  }

  // Gente del barrio que aún no está en la agenda de nadie
  function strangers(state) {
    const known = new Set((state.phone.contacts || []).map((c) => c.id));
    if (IC.Coop) IC.Coop.getTakenContactIds(state).forEach((id) => known.add(id));
    const free = IC.Catalog.REFERRAL_POOL.filter((c) => !known.has(c.id) && !(state.phone.messages || []).some((m) => m.contactId === c.id));
    const near = free.filter((c) => (c.minRespect || 0) <= state.respect + 6);
    return near.length ? near : free;
  }

  // Alguien nuevo en la agenda, con ganas de comprar ya
  function addFriend(state, relation, who) {
    const def = who || pick(strangers(state));
    if (!def) return null;
    const v = vNow(state);
    const c = {
      id: def.id, name: def.name, relation, weedKnowledge: def.weedKnowledge || 'habitual', locationId: def.locationId,
      preferredPhases: def.preferredPhases || ['tarde', 'noche'], minGrams: def.minGrams, maxGrams: def.maxGrams, trust: 50, heat: def.heat, deals: 0,
      owedToYou: 0, debtDueAtV: 0, cooldownUntilV: 0, texts: def.texts,
    };
    c.life = IC.People.birth(c, v);
    c.life.stash = 0;
    c.life.wallet = Math.max(c.life.wallet, Math.round(IC.People.peek(c, v).p.pay * 0.8));
    if (IC.Coop) c.handledBy = IC.Coop.getActorId();
    state.phone.contacts.push(c);
    return c;
  }

  // Lo mejor que cuadra con el sitio: de lo que tenga quien te lo regala, y si no, de lo que sea
  function gift(state, empId, qualityId, grams) {
    const stock = ((state.street.employers[empId] || {}).stock || []).map((x) => x.strainId);
    const strainId = pick(stock.length ? stock : Object.keys(IC.Catalog.WEED_STRAINS));
    if (!IC.State.addInventoryLot(state, strainId, qualityId, grams, 'bags')) return null;
    return `${grams} g de ${IC.Catalog.WEED_STRAINS[strainId].name}`;
  }

  // Cada premio devuelve lo que te llevas, en pocas palabras. null = ahora no te cabe
  const PRIZES = {
    pase(state) {
      state.cash += 20;
      return { text: '+20 €', gained: 20 };
    },
    fijo(state) {
      const friend = bestClient(state);
      const c = addFriend(state, `De parte de ${friend ? IC.State.firstName(friend.name) : 'un cliente'}`);
      if (c) return { text: `${c.name} ya tiene tu número` };
      state.cash += 40;
      return { text: '+40 €', gained: 40 };
    },
    sonia(state) {
      const t = gift(state, 'puerto', 'buena', 5);
      return t && { text: `+${t}` };
    },
    rafa(state) {
      const t = gift(state, 'perros', 'excelente', 4);
      return t && { text: `+${t}` };
    },
    colchon(state) {
      let n = 0;
      for (let i = 0; i < 5; i++) if (IC.Police.learnRandom(state)) n++;
      return { text: n ? `Apuntas ${n} ${n === 1 ? 'ronda' : 'rondas'} de la patrulla` : 'Ya sabías todas las rondas' };
    },
    plantar(state) {
      const seeds = Object.keys(IC.Catalog.WEED_STRAINS).filter((id) => IC.Catalog.WEED_STRAINS[id].lineage !== 'sativa' && IC.Catalog.getSeedPrice(id) >= 22);
      const id = pick(seeds);
      state.grow.supplies.fert_green = (state.grow.supplies.fert_green || 0) + 2;
      state.grow.seeds[id] = (state.grow.seeds[id] || 0) + 1;
      return { text: `+2 abonos completos y una semilla de ${IC.Catalog.WEED_STRAINS[id].name}` };
    },
    cosecha(state) {
      const eq = ['lights', 'pots', 'wateringCan'].find((k) => IC.Rooms.level(state, k, 'indoor') < 2);
      if (eq) {
        IC.Rooms.setLevel(state, eq, 'indoor', 2);
        return { text: `Nico te instala: ${IC.Catalog.GROW_EQUIPMENT[eq].tiers[2].name}` };
      }
      state.cash += 150;
      return { text: '+150 € de Nico', gained: 150 };
    },
    cosechas(state) {
      const seeds = Object.keys(IC.Catalog.WEED_STRAINS).sort((a, b) => IC.Catalog.getSeedPrice(b) - IC.Catalog.getSeedPrice(a)).slice(0, 6);
      const id = pick(seeds);
      state.grow.seeds[id] = (state.grow.seeds[id] || 0) + 2;
      return { text: `+2 semillas de ${IC.Catalog.WEED_STRAINS[id].name}` };
    },
  };

  function claim(state, id) {
    const g = defOf(id);
    const r = ensure(state);
    if (!g || !PRIZES[id]) return fail('Esa meta no existe.');
    if (!r.got[id]) return fail('Todavía no la has cumplido.');
    if (r.paid[id]) return fail('Ese premio ya lo has recogido.');
    const p = PRIZES[id](state);
    if (!p) return fail(IC.State.noRoom(state));
    r.paid[id] = vNow(state);
    IC.State.addLog(state, `Premio de «${g.title}»: ${p.text}.`, 'success');
    check(state);
    IC.State.saveState(state);
    return ok(p.text, { gained: p.gained || 0 });
  }

  // De una cosecha recogida: 1 mala, 2 neutra, 3 buena, 4 excelente. g y worth: los gramos y lo que valen en la calle
  function onHarvest(state, tier, g, worth) {
    const r = ensure(state);
    r.best = Math.max(r.best || 0, tier + 1);
    if (state.era === 0) {
      if (tier >= 1) r.crops += 1;
      r.home.g += Math.round(g || 0);
      r.home.worth += Math.round(worth || 0);
    }
    check(state);
  }

  // =========================================================================
  // QUIEN MANDA EN EL BARRIO
  // =========================================================================
  const moodOf = (state) => bossOf(state).MOODS.find((m) => ensure(state).boss.mood < m.to);
  const active = (state) => started(state) && !ensure(state).end;
  // Cómo está contigo, solo si es quien manda en la esquina y todavía te vende
  const moodFor = (state, empId) => (active(state) && state.era === 0 && bossOf(state).id === empId && !ensure(state).boss.war ? moodOf(state) : null);
  function annoy(state, n) {
    if (!active(state)) return;
    const b = ensure(state).boss;
    b.mood = clamp(b.mood + n, 0, 100);
  }

  const closed = (state, empId) => state.era === 0 && ensure(state).boss.war && empId === bossOf(state).id;

  // El Tuerto te ha presentado a su jefe: desde ahora la historia es con él, y El Tuerto queda de tu lado.
  // Lo que te prometió del local sigue en pie
  const calm = (state) => ensure(state).boss.mood < 50;
  function canHandOver(state) {
    const b = ensure(state).boss;
    return active(state) && b.who !== 'barbero' && !b.war && !b.meetV && !b.issue && calm(state);
  }
  function handOver(state) {
    const v = vNow(state);
    const b = ensure(state).boss;
    Object.assign(b, { who: 'barbero', mood: 10, step: 0, nextV: v + STEPS.barbero[0].gap, day: dayOf(v), promiseV: 0, warned: b.warned || b.ally, ally: false, tries: 0 });
  }

  // Mosqueado te cobra más; contento, un poco menos. Al Barbero no se le nota nunca
  function priceMult(state, empId) {
    if (empId !== 'tuerto' || !active(state)) return 1;
    const { who, mood } = ensure(state).boss;
    if (who !== 'tuerto') return 0.93;
    return mood >= 72 ? 1.3 : mood >= 50 ? 1.15 : mood < 15 ? 0.93 : 1;
  }
  const dealerPrice = (state, empId, strainId, qualityId, grams, trust) =>
    Math.max(grams, Math.round(IC.Catalog.getDealerOfferPrice(strainId, qualityId, grams, trust) * priceMult(state, empId) * IC.Supplier.dealOf(state, empId)));

  function bubble(state, text, kind, extra) {
    const v = vNow(state);
    const boss = bossOf(state);
    const from = (extra && extra.from) || boss.id;
    const msg = {
      id: `camino_${v}_${Math.floor(Math.random() * 1e6)}`, contactId: from, sender: (extra && extra.fromName) || boss.name, roleTag: (extra && extra.role) || 'Proveedor',
      kind: kind || 'boss_note', text, status: 'unread', ts: IC.State.nowSec(), vMin: v, expiresAtV: 0, chatLog: [{ from: 'client', text, vMin: v }],
    };
    if (extra && extra.issueId) msg.issueId = extra.issueId;
    IC.Crew.withHostPhone(state, () => IC.Actions.pushPhoneMessage(state, msg));
    return msg;
  }
  function tell(state, key, summary, data, extra) {
    const msg = bubble(state, say(state, key, data), 'boss_note', extra);
    if (summary && !summary.newPhoneMsg) summary.newPhoneMsg = msg;
  }

  function onBuy(state, empId, grams) {
    if (!active(state)) return;
    const b = ensure(state).boss;
    if (b.who === 'barbero' && empId === 'tuerto') return; // Es de la casa
    if (empId !== b.who) {
      annoy(state, 3);
      return;
    }
    annoy(state, -Math.min(6, 2 + Math.floor(grams / 5)));
    if (b.promiseV && grams >= 5) {
      b.promiseV = 0;
      annoy(state, -10);
      tell(state, 'comproSi');
    }
  }
  const onDebtPaid = (state, empId, onTime) => empId === bossOf(state).id && annoy(state, onTime ? -4 : 2);

  // --- LO QUE TE PREGUNTA ---
  const SPY = { from: 'op_chispa', fromName: 'Chispa', role: 'Trabaja para El Tuerto' };
  const FRIENDLY = { from: 'tuerto', fromName: 'El Tuerto', role: 'Proveedor' };
  const whisper = (state) => (bossOf(state).id === 'barbero' ? FRIENDLY : SPY);

  function open(state, kind, summary) {
    const b = ensure(state).boss;
    const a = bossOf(state).ASKS[kind];
    const v = vNow(state);
    const n = kind === 'parte' ? clamp(Math.round((saved(state) * 0.18) / 5) * 5, 40, 120) : kind === 'chispa' ? 60 : 0;
    b.issue = { id: `${bossOf(state).id}_${kind}_${v}`, kind, n, untilV: v + a.mins };
    const msg = bubble(state, fill(pick(a.text), { n }), 'boss_ask', { issueId: b.issue.id, from: a.from, fromName: a.fromName, role: a.role });
    if (summary) summary.newPhoneMsg = msg;
    // Si alguien de los suyos está de tu lado, la cita no te pilla de nuevas
    if (AMBUSH.includes(kind) && (b.ally || b.warned)) tell(state, 'encerrona', null, null, whisper(state));
  }

  function options(state, issue) {
    const eff = IC.State.getEffectiveStats(state);
    return bossOf(state).ASKS[issue.kind].opts.map((x) => {
      const cost = x.cost ? issue.n : 0;
      return {
        id: x.id, label: x.label, hint: x.hint || '', cost, stat: x.stat || '',
        chance: x.stat ? clamp(x.base + (eff[x.stat] - 3) * 0.07 - ensure(state).boss.mood * 0.002, 0.1, 0.95) : 0,
        why: cost > saved(state) ? `Te faltan ${money(cost - saved(state))} €` : '',
      };
    });
  }

  // Paga con lo que llevas y, si no llega, con lo de casa
  function spend(state, n) {
    const hand = Math.min(n, Math.floor(state.cash));
    state.cash -= hand;
    state.street.mattressCash = Math.max(0, (state.street.mattressCash || 0) - (n - hand));
  }

  function goToWar(state) {
    const b = ensure(state).boss;
    b.war = true;
    b.meetV = 0;
    b.mood = Math.max(b.mood, 80);
    b.nextTryV = vNow(state) + 300;
    const rel = relOf(state);
    rel.debt = 0; // Ya no os debéis nada: lo que queda se arregla cara a cara
    rel.debtDueAtV = 0;
    rel.debtOverdueNotified = false;
    rel.meet = false;
    rel.lastMood = 'angry';
    rel.lastDialogue = say(state, 'cerrado');
    IC.State.addLog(state, b.who === 'barbero' ? 'El Barbero ya no te vende. Lo vuestro se arregla en la barbería.' : 'El Tuerto ya no te vende. Lo vuestro se arregla en el callejón.', 'warning');
  }

  // Qué pasa con cada respuesta. Devuelve la frase que te contestan
  const DO = {
    visto: {
      jurar: (state, b, win) => (annoy(state, win ? -12 : 7), win ? 'jurarSi' : 'jurarNo'),
      comprar: (state, b) => ((b.promiseV = vNow(state) + 2 * DAY), annoy(state, -4), 'comprar'),
      precio: (state) => ((state.respect += 2), annoy(state, 14), 'precio'),
    },
    parte: {
      pagar: (state) => (annoy(state, -22), 'pagar'),
      trato: (state, b, win) => (annoy(state, win ? -9 : 9), win ? 'tratoSi' : 'tratoNo'),
      negarse: (state) => ((state.respect += 3), annoy(state, 20), 'negarse'),
    },
    chispa: {
      fichar: (state, b) => ((b.ally = true), 'ficharSi'),
      avisar: (state, b, win) => ((b.warned = win), win ? 'avisarSi' : 'avisarNo'),
      venga: (state) => ((state.respect += 2), annoy(state, 6), 'venga'),
    },
    cita: {
      ir: (state, b) => ((b.meetV = b.issue.meetV), 'ir'),
      no: (state) => (goToWar(state), 'no'),
    },
    // Con El Barbero
    planes: {
      verdad: (state) => ((state.respect += 3), annoy(state, 16), 'planesVerdad'),
      mentira: (state, b, win) => ((b.fooled = win), annoy(state, win ? -8 : 10), win ? 'planesMentiraSi' : 'planesMentiraNo'),
      callar: (state, b, win) => ((b.fooled = win), annoy(state, win ? -4 : 7), win ? 'planesCallarSi' : 'planesCallarNo'),
    },
    aviso: {
      ayuda: (state, b, win) => ((b.ally = win), win ? 'avisoAyudaSi' : 'avisoAyudaNo'),
      avisa: (state, b) => ((b.warned = true), 'avisoAvisa'),
      nada: (state) => ((state.respect += 2), 'avisoNadaDices'),
    },
    llaves: {
      ir: (state, b) => ((b.meetV = b.issue.meetV), 'ir'),
      no: (state) => (goToWar(state), 'no'),
    },
  };

  function answer(state, issueId, optId) {
    const b = ensure(state).boss;
    const i = b.issue;
    if (!i || i.id !== issueId) return fail('Ese mensaje ya no espera respuesta.');
    const o = options(state, i).find((x) => x.id === optId);
    if (!o) return fail('Eso ahora no puedes decirlo.');
    if (o.why) return fail(`${o.why}.`);
    const win = !o.stat || Math.random() < o.chance;
    if (o.stat) IC.Skills.practice(state, o.stat, win ? 0.25 : 0.12);
    if (o.cost) spend(state, o.cost);
    if (AMBUSH.includes(i.kind)) i.meetV = meetTime(state);
    const key = DO[i.kind][optId](state, b, win);
    closeIssue(state, [{ from: 'me', text: o.label }, { from: 'client', text: say(state, key) }]);
    IC.State.saveState(state);
    return ok('', { win, cost: o.cost });
  }

  function closeIssue(state, lines) {
    const b = ensure(state).boss;
    const v = vNow(state);
    const id = b.issue && b.issue.id;
    b.issue = null;
    IC.Crew.withHostPhone(state, (phone) => {
      const msg = phone.messages.find((m) => m.issueId === id);
      if (!msg) return;
      msg.status = 'done';
      lines.forEach((l) => msg.chatLog.push({ from: l.from, text: l.text, vMin: v }));
    });
  }

  // La próxima vez que den las diez de la noche
  function meetTime(state) {
    const v = vNow(state);
    const tonight = dayOf(v) * DAY + MEET_HOUR * 60;
    return v < tonight + 120 ? tonight : tonight + DAY;
  }

  // Lo que hace si no le contestas
  function expire(state, summary) {
    const b = ensure(state).boss;
    const { kind } = b.issue;
    closeIssue(state, []);
    if (kind === 'visto') annoy(state, 8);
    if (kind === 'parte') annoy(state, 13);
    if (kind === 'planes') annoy(state, 6);
    if (kind === 'chispa' || kind === 'aviso') tell(state, `${kind}Nada`, summary, null, whisper(state));
    else if (AMBUSH.includes(kind)) {
      goToWar(state);
      tell(state, 'plantado', summary);
    } else tell(state, `${kind}Nada`, summary);
  }

  // =========================================================================
  // EL ENCUENTRO
  // =========================================================================
  const hourOf = (v) => (((v % DAY) + DAY) % DAY) / 60;

  // Cómo está la cosa ahora mismo: null si no hay nada pendiente con él
  function fight(state) {
    if (!active(state)) return null;
    const b = ensure(state).boss;
    const v = vNow(state);
    if (!b.war && !b.meetV) return null;
    const mode = b.war ? 'ida' : 'cita';
    const boss = bossOf(state);
    const barber = boss.id === 'barbero';
    const h = hourOf(v);
    const eff = IC.State.getEffectiveStats(state);
    const helps = [];
    if (b.ally) helps.push({ text: `${barber ? 'El Tuerto' : 'Chispa'} está contigo`, n: 0.08 });
    if (b.warned || b.ally) helps.push({ text: barber ? 'Sabes dónde se esconden' : 'Sabes quiénes son', n: 0.04 });
    if (b.fooled && !b.war) helps.push({ text: 'Cree que no sospechas nada', n: 0.05 });
    if (b.tries) helps.push({ text: 'Ya sabes cómo pelean', n: Math.min(0.12, b.tries * 0.05) });
    let why = '';
    if (state.op) why = 'Acaba antes lo que tienes entre manos';
    else if (IC.Police.blocked(state)) why = IC.Police.blocked(state);
    else if (state.injuredUntil > IC.State.nowSec()) why = 'Tienes una herida';
    else if (state.pendingEvent) why = 'Acaba antes lo que tienes a medias';
    else if (state.street.travelingTo) why = 'Vas de camino a otro sitio';
    else if (mode === 'cita' && v < b.meetV) why = `Te esperan ${dayOf(b.meetV) === dayOf(v) ? 'esta noche' : 'mañana'} a las ${IC.State.formatVirtualHM(b.meetV)}`;
    else if (mode === 'ida' && lacks(state).length) why = `Antes: ${lacks(state)[0]}`;
    else if (mode === 'ida' && state.respect < FIGHT) why = `Necesitas ${FIGHT} de respeto`;
    else if (mode === 'ida' && v < b.nextTryV) why = `Está sobre aviso. Espera ${waitText(b.nextTryV - v)}`;
    else if (mode === 'ida' && !(h >= 20 || h < 4)) why = `Cierra ${barber ? 'la barbería' : 'el almacén'} a partir de las 20:00`;
    else if (state.energy < ENERGY) why = `Necesitas ${ENERGY} de energía`;
    return { mode, title: boss.FIGHT[mode].title, brief: boss.FIGHT[mode].brief, place: barber ? 'la barbería' : 'El Callejón', meetV: b.meetV, untilV: b.meetV ? b.meetV + MEET_MINS : 0, helps, help: Math.min(0.2, helps.reduce((n, x) => n + x.n, 0)), energy: ENERGY, stats: ['fuerza', 'labia', 'astucia'].map((id) => ({ id, lvl: eff[id] })), why };
  }
  const waitText = (mins) => (mins >= 90 ? `${Math.round(mins / 60)} horas` : `${Math.max(1, Math.round(mins))} min`);

  function startFight(state) {
    const f = fight(state);
    if (!f) return fail('Nadie te espera en ningún sitio.');
    if (f.why) return fail(`${f.why}.`);
    const b = ensure(state).boss;
    const st = state.street;
    const v = vNow(state);
    IC.Skills.leave(state);
    state.energy = clamp(state.energy - ENERGY, 0, 100);
    if (st.location !== 'callejon') {
      const mins = IC.Actions.getTravelCostMins(state);
      IC.Police.onLeave(state);
      st.location = 'callejon';
      IC.State.spend(state, mins);
    }
    st.watch = null;
    st.hidden = null;
    st.handoff = null;
    const F = bossOf(state).FIGHT;
    state.op = {
      id: `${b.who}_${v}`, key: f.mode, kind: 'boss', startV: v, step: 0, path: [F[f.mode].start, F.friend && b.ally ? F.friend : pick(F.twists), F.end], chase: false,
      pay: 0, loot: 0, tons: 0, alert: Math.round(clamp(4 + state.heat * 0.2, 0, 30)), goods: null, itemId: '', amount: 0, seen: [], hurt: false, help: f.help,
      boss: { mode: f.mode, ally: b.ally, who: b.who },
    };
    b.meetV = 0;
    b.nextTryV = v + 240; // En cooperativo, que no vayan dos a la vez
    IC.State.addLog(state, `${f.title}.`, 'info');
    IC.State.saveState(state);
    return ok('');
  }

  // --- LO QUE LE PREGUNTA EL MOTOR DE LOS ENCARGOS (core/jobs.js) ---
  const bookOf = (op) => D.BOSSES[op.boss.who] || D.BOSSES.tuerto;
  const barberOp = (op) => bookOf(op).id === 'barbero';
  const opDef = (state, op) => ({ title: bookOf(op).FIGHT[op.boss.mode].title, place: barberOp(op) ? 'La barbería, por detrás' : 'El Callejón', zone: 'callejon', art: barberOp(op) ? 'puerta' : 'callejon', heat: 10, respect: 0, giver: '', stats: ['fuerza', 'labia', 'astucia'], mins: 8 });
  const secured = () => ({ money: 0, items: 0, text: '' });
  const enough = (op) => op.loot >= ENOUGH - 0.005;
  function opView(state, op) {
    const pct = Math.round(clamp(op.loot, 0, 1) * 100);
    return {
      steps: bookOf(op).FIGHT.steps, mark: ENOUGH, defense: true,
      goal: `Con un ${ENOUGH * 100} % ${barberOp(op) ? 'el barrio es tuyo' : 'la esquina es tuya'}`,
      have: enough(op) ? `La tienes: ${pct} %` : pct > 0 ? `Le has ganado un ${pct} %` : 'Manda él',
      leave: 'Salir corriendo',
      help: op.help ? `${op.boss.ally ? (barberOp(op) ? 'El Tuerto está contigo' : 'Chispa está contigo') : 'Vienes sobre aviso'}: +${Math.round(op.help * 100)} % en todo.` : '',
      risk: barberOp(op) ? 'Si te pillan, El Barbero se queda con todo.' : 'Si te pillan, El Tuerto se queda la esquina.',
      gain: (n) => (n > 0 ? `le ganas un ${Math.round(n * 100)} %` : `pierdes un ${Math.round(-n * 100)} %`),
    };
  }

  function settle(state, op, how, end) {
    const r = ensure(state);
    const b = r.boss;
    const v = vNow(state);
    const caught = how === 'caught' || how === 'surrender';
    const win = !caught && how !== 'left' && enough(op);
    const res = win ? 'win' : caught ? 'caught' : how === 'left' ? 'left' : 'lose';
    const boss = bookOf(op);
    const barber = barberOp(op);
    end.heading = boss.ENDS[res].heading;
    end.quote = boss.ENDS[res].quote;
    end.giver = boss.id;
    end.giverName = boss.name;
    end.mood = win ? 'suspicious' : 'angry';
    end.bad = !win;
    end.chips = [];
    if (win) {
      const cash = Math.round((CASE_MONEY * clamp(op.loot, ENOUGH, 1.1)) / 10) * 10;
      state.cash += cash;
      end.money = cash;
      state.respect += 12;
      b.war = false;
      b.mood = 0;
      const rel = relOf(state);
      if (!barber) rel.trust = Math.max(rel.trust || 0, 60);
      rel.debt = 0;
      rel.debtDueAtV = 0;
      rel.lastMood = 'neutral';
      rel.lastDialogue = say(state, 'vencido');
      const c = addFriend(state, `la libreta ${boss.del}`);
      end.chips.push({ text: 'El local te sale gratis', tone: 'good' });
      if (barber) end.chips.push({ text: 'El Tuerto se queda con su almacén', tone: 'good' });
      if (c) end.chips.push({ text: `En su libreta estaba ${c.name}`, tone: 'good' });
      end.eraUp = true;
      IC.State.addLog(state, `Le quitas ${barber ? 'el barrio al Barbero' : 'la esquina al Tuerto'}: +${money(cash)} € de su almacén.`, 'success');
      close(state, barber ? 'barbero' : 'guerra');
      delete IC.Quests.ensure(state).perks.llave;
      IC.Actions.unlockCartelEra(state, '', true);
      return;
    }
    b.tries += 1;
    goToWar(state);
    b.nextTryV = v + (res === 'left' ? 1 : 1.5) * DAY;
    if (res === 'lose') {
      const lost = Math.round(Math.floor(state.cash) * 0.35);
      state.cash -= lost;
      if (lost) end.chips.push({ text: `Te quitan ${money(lost)} €`, tone: 'bad' });
      if (state.street.mattressCash > 0) end.chips.push({ text: 'Lo de casa sigue a salvo', tone: 'good' });
    }
    if (res !== 'left') state.respect = Math.max(0, state.respect - 2);
    end.chips.push({ text: 'Podrás volver a intentarlo', tone: '' });
    const lostLog = barber
      ? ['Sales corriendo de la barbería. El Barbero sigue mandando en el barrio.', 'El Barbero te echa a la calle. Podrás volver a por él.']
      : ['Sales corriendo del callejón. El Tuerto sigue mandando en la esquina.', 'El Tuerto te echa de la esquina. Podrás volver a por él.'];
    IC.State.addLog(state, lostLog[res === 'left' ? 0 : 1], 'warning');
  }

  // =========================================================================
  // FUNDAR TU CÁRTEL
  // =========================================================================
  // Con El Barbero de por medio, El Tuerto está de tu parte: el local te lo busca él
  const friendly = (state) => active(state) && (ensure(state).boss.who === 'barbero' || (!!ensure(state).boss.peace && ensure(state).boss.mood < FRIEND));
  // Lo que te falta por aprender en casa antes de llevar un local
  function lacks(state) {
    const missing = gear(state).filter((x) => !x.have);
    const left = FOUND.crops - ensure(state).crops;
    return [missing.length ? `compra ${{ lights: 'el armario', pots: 'la maceta', wateringCan: 'la regadera', dryer: 'el secado' }[missing[0].id]}` : '', left > 0 ? `${left === 1 ? 'recoge otra cosecha decente' : `recoge ${left} cosechas decentes`}` : ''].filter(Boolean);
  }
  // Lo que te perdona Doña Herminia por su local (core/quests.js)
  const spared = (state) => (IC.Quests.perk(state, 'llave') ? 400 : 0);
  function foundInfo(state) {
    const need = FOUND.cash - spared(state);
    const have = saved(state);
    const friend = friendly(state);
    const less = lacks(state);
    return { have, need, respect: Math.floor(state.respect), needRespect: FOUND.respect, gear: gear(state), crops: Math.min(FOUND.crops, ensure(state).crops), needCrops: FOUND.crops, home: ensure(state).home, lacks: less, rent: (friend ? FOUND.friend : FOUND.rent) - spared(state), spared: spared(state), friend, ready: have >= need && state.respect >= FOUND.respect && !less.length };
  }
  // Lo que pide la era siguiente: nivel del local y respeto
  const nextEra = (state) => (state.road && state.road.end && state.road.end.rules === 2 ? NEXT : NEXT_OLD)[state.era] || null;

  function close(state, how) {
    const c = state.phone.contacts || [];
    // El Barbero desaparece del barrio. Su almacén lo hereda El Tuerto (core/supplier.js)
    if (D.BOSSES[ensure(state).boss.who] === D.BOSSES.barbero && state.street.employers.barbero) state.street.employers.barbero.out = vNow(state);
    ensure(state).end = { how, v: vNow(state), day: IC.State.getVirtualDay(vNow(state)), deals: state.street.dealsDone || 0, contacts: c.filter((x) => !x.ghosted).length, money: saved(state), rules: 2, foe: 1, seen: false };
  }

  function found(state, name) {
    const i = foundInfo(state);
    if (i.have < i.need) return fail(`Te faltan ${money(i.need - i.have)} € para montar tu cártel.`);
    if (i.respect < i.needRespect) return fail(`Te faltan ${i.needRespect - i.respect} de respeto para que la gente trabaje para ti.`);
    if (i.lacks.length) return fail(`Antes aprende a llevar un cultivo: ${i.lacks[0]}.`);
    const b = ensure(state).boss;
    if (b.who === 'barbero' && !b.war) return keys(state);
    close(state, b.who === 'barbero' ? 'navaja' : i.friend ? 'paz' : 'ahorro');
    spend(state, i.rent);
    delete IC.Quests.ensure(state).perks.llave; // Doña Herminia ya ha cumplido
    IC.Actions.unlockCartelEra(state, name, false);
    return ok('');
  }

  // El día que vas a montar lo tuyo, El Barbero se entera antes que nadie y te ofrece unas llaves
  function keys(state) {
    const b = ensure(state).boss;
    if (b.meetV) return fail(`Has quedado con El Barbero a las ${IC.State.formatVirtualHM(b.meetV)} para ver un local.`);
    if (b.issue && b.issue.kind === 'llaves') return ok('Contesta antes al Barbero.', { chat: 'barbero' });
    if (b.issue) closeIssue(state, []);
    b.step = STEPS.barbero.length;
    open(state, 'llaves');
    IC.State.saveState(state);
    return ok('El Barbero te ha escrito. Dice que tiene un local para ti.', { chat: 'barbero' });
  }

  // El cierre de la Era I: ponerle nombre y empezar
  function nameCartel(state, name) {
    const r = ensure(state);
    if (!r.end || r.end.seen) return fail('Eso ya está hecho.');
    const clean = String(name || '').trim().slice(0, 28);
    if (clean) state.cartelName = clean;
    r.end.seen = true;
    IC.State.saveState(state);
    return ok('');
  }

  // =========================================================================
  // CON EL RELOJ
  // =========================================================================
  function tick(state, isOffline, summary) {
    const r = ensure(state);
    if (state.era !== 0) return;
    check(state);
    if (!active(state) || isOffline) return;
    const b = r.boss;
    const v = vNow(state);

    // Cada día que creces le gusta un poco menos
    if (b.day !== dayOf(v)) {
      const before = b.mood;
      if (b.day >= 0 && !b.war) annoy(state, clamp(Math.round((state.respect - 10) / 22), 0, 5));
      if (b.day >= 0 && b.who === 'tuerto' && before < 50 && b.mood >= 50) tell(state, 'subida', summary);
      b.day = dayOf(v);
    }
    if (b.promiseV && v >= b.promiseV) {
      b.promiseV = 0;
      annoy(state, 16);
      tell(state, 'comproNo', summary);
    }
    if (b.issue && v >= b.issue.untilV) expire(state, summary);
    if (b.peace && b.who === 'tuerto' && b.mood >= HOSTILE) {
      b.peace = false; // Lo que os disteis la mano ya no vale
      b.step = 3;
      b.nextV = v + DAY / 2;
    }
    if (b.meetV && v >= b.meetV + MEET_MINS && !state.op) {
      goToWar(state);
      tell(state, 'plantado', summary);
    }

    // El siguiente paso de la historia, de día y sin pisar otra pregunta
    const steps = STEPS[b.who] || STEPS.tuerto;
    const next = steps[b.step];
    const h = hourOf(v);
    if (!next || b.issue || b.war || b.meetV || state.op || state.respect < next.respect || v < b.nextV || h < 10 || h >= 21) return;
    if (AMBUSH.includes(next.kind) && h >= 19) return; // Con tiempo para contestar antes de las diez
    if (next.ready && !foundInfo(state).ready) return;
    if (next.kind === 'cita' && lacks(state).length) return; // El local no te lo vas a jugar sin saber qué hacer con él
    if (b.who === 'barbero' && relOf(state).meet) return; // Aún no le conoces
    const quiet = (next.kind === 'chispa' && b.mood < HOSTILE - 10) || (next.kind === 'cita' && b.mood < HOSTILE);
    b.step += 1;
    b.nextV = v + ((steps[b.step] || {}).gap || 0);
    if (!quiet) open(state, next.kind, summary);
    else if (next.kind === 'chispa') b.step = 3; // Está tranquilo: nadie tiene nada que contarte
    else if (b.mood < FRIEND) {
      b.peace = true;
      tell(state, 'paz', summary, { n: FOUND.friend });
    } else {
      // Ni a buenas ni a malas: vuelve a mirarlo mañana
      b.step = 3;
      b.nextV = v + DAY;
    }
  }

  // Lo que tiene que enterarse la pantalla para volver a pintarse
  function signature(state) {
    const r = ensure(state);
    if (state.era !== 0) return r.end && !r.end.seen ? 'fin' : '';
    const b = r.boss;
    return [b.who, Object.keys(r.got).length, Object.keys(r.paid).length, moodOf(state).id, b.issue ? b.issue.id : '', b.meetV, b.war ? 1 : 0, b.tries, b.ally ? 1 : 0].join('|');
  }

  IC.Road = {
    FOUND, ENOUGH, ensure, goals, current, waiting, check, claim, onHarvest,
    bossOf, moodOf, moodFor, closed, dealerPrice, priceMult, calm, canHandOver, handOver, annoy, onBuy, onDebtPaid, options, answer, fight, startFight,
    opDef, secured, opView, settle, foundInfo, nextEra, strangers, addFriend, found, nameCartel, tick, signature,
    hasNeighbor: (state) => !!ensure(state).paid.colchon,
  };
})(window);
