// Imperio Criminal — core/people.js
// La vida de cada cliente fuera de tu móvil: cuánto dinero maneja y cuándo cobra, cuánto fuma al día,
// cuánto le queda en casa y a qué horas pilla. De aquí sale quién te escribe, cuándo, cuánto pide y por qué dice que no.
//
// Lo fijo de cada persona sale de data/clients.js (getClientLife). Lo que cambia se guarda en contact.life:
// { wallet: € para hierba, stash: gramos que le quedan, at: minuto virtual de la última actualización }.
// Solo se escribe cuando pasa algo (compra, deuda, plantón: contact.stood); entre medias se calcula con peek().

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const DAY = 1440;
  const PAY_AT = 8 * 60; // Se cobra a las 08:00
  const LOW_DAYS = 0.3; // Con menos de esto en casa empieza a pensar en pillar

  // Lo que gasta de normal por gramo según lo que maneja
  const MONEY = {
    1: { unit: 5, budgetMult: 0.9, label: 'Va siempre justo de dinero' },
    2: { unit: 7.5, budgetMult: 1, label: 'Se defiende' },
    3: { unit: 13, budgetMult: 1.25, label: 'Maneja dinero' },
    4: { unit: 26, budgetMult: 1.6, label: 'Le sobra el dinero' },
  };
  // Lo que da de más sobre el precio de la calle, según lo que maneja. Y otro poco si se fía de ti
  const OVER = { 1: 0.08, 2: 0.18, 3: 0.32, 4: 0.5 };
  const OVER_TRUST = 0.15;

  // Días torcidos: aunque se fíe de ti, hoy no
  const AWAY = {
    limpio: {
      label: 'Hoy no fuma',
      lines: [
        'Hoy no, estoy de descanso. Llevo unos días dándole demasiado.',
        'Paso por ahora, tengo analítica en el curro y no me la juego.',
        'Hoy toca día limpio. Lo he puesto en el calendario y todo.',
        'He prometido aguantar hasta mañana. No me tientes.',
        'Hoy no, que tengo comida con mis suegros y necesito la cabeza en su sitio.',
      ],
    },
    malo: {
      label: 'Está con fiebre',
      lines: [
        'Estoy en la cama con fiebre, no me muevo de aquí.',
        'Qué va, estoy con la garganta fatal. Cuando se me pase te digo.',
        'Tengo treinta y ocho y medio. De fiebre, no de años.',
        'Llevo todo el día a caldo y manta. Otro día.',
        'Me ha sentado algo mal y no me alejo del baño. No preguntes más.',
      ],
    },
    fuera: {
      label: 'Está fuera de la ciudad',
      lines: [
        'Estoy fuera, en casa de la familia. Te escribo a la vuelta.',
        'Hoy ando fuera de la ciudad, imposible quedar.',
        'Estoy en el pueblo. Aquí solo hay cobertura al lado de la fuente.',
        'Me pillas en un autobús, a tres horas de ahí. Mañana hablamos.',
        'He ido a ver a mi madre. Me está dando de cenar por tercera vez.',
      ],
    },
    liado: {
      label: 'No para en todo el día',
      lines: [
        'Hoy voy de culo, no tengo ni cinco minutos.',
        'Me han cambiado el turno y no salgo hasta las mil. Otro día.',
        'Tengo al fontanero en casa y no sé cuándo acaba. Él tampoco.',
        'Estoy de mudanza. Tengo una lavadora en brazos, casi literal.',
        'Hoy se me ha juntado todo. Mañana, si sigo por aquí.',
      ],
    },
  };

  const hash01 = (str) => (IC.State.hashString(str) % 10007) / 10007;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const euros = (n) => Math.max(0, Math.floor(n + 1e-6));

  // Quien te compra a menudo y se fía de ti acaba pillando también para sus amigos: hasta un 60 % más
  const FANS = { from: 3, trust: 55, step: 0.12, max: 0.6 };
  function fansOf(contact) {
    const deals = contact.deals || 0;
    return deals >= FANS.from && (contact.trust || 0) >= FANS.trust ? Math.min(FANS.max, (deals - FANS.from + 1) * FANS.step) : 0;
  }

  // --- LO FIJO DE CADA PERSONA ---
  function getProfile(contact) {
    const def = IC.Catalog.getClientLife(contact.id);
    const h = (tag) => hash01(`${contact.id}:${tag}`);
    const phases = contact.preferredPhases || ['tarde', 'noche'];
    const money = def ? def.money : 1 + Math.floor(h('money') * 3);
    const payEvery = def ? def.payEvery : [1, 3, 5, 7][Math.floor(h('pay') * 4)];
    const lasts = def ? def.lasts : 0.8 + h('lasts') * 0.9;
    const more = 1 + fansOf(contact);
    const minG = Math.round(Math.max(1, contact.minGrams || 1) * more);
    const maxG = Math.max(minG, Math.round((contact.maxGrams || 2) * more));
    const avgG = (minG + maxG) / 2;
    const use = avgG / lasts; // gramos al día
    const pay = Math.max(minG * 6, use * MONEY[money].unit * 1.25 * payEvery);
    return {
      money,
      payEvery,
      payOffset: Math.floor(h('offset') * payEvery),
      pay,
      cap: pay * 1.5, // Lo que no gasta en ti se le va en otras cosas
      use,
      minG,
      maxG,
      avgG,
      lasts,
      phases,
      hour: def ? def.hour : { manana: 11, tarde: 18, noche: 22, madrugada: 26 }[phases[0]] || 18,
      routine: def ? def.routine : '',
    };
  }

  const isPayday = (p, day) => (day + p.payOffset) % p.payEvery === 0;
  const payDayIndex = (v) => Math.floor((v - PAY_AT) / DAY);

  function daysToPay(p, v) {
    let d = payDayIndex(v) + 1;
    while (!isPayday(p, d)) d += 1;
    return { atV: d * DAY + PAY_AT, days: Math.floor((d * DAY + PAY_AT) / DAY) - Math.floor(v / DAY) };
  }

  function birth(contact, v) {
    const p = getProfile(contact);
    const h = (tag) => hash01(`${contact.id}:${tag}`);
    const justBought = (contact.cooldownUntilV || 0) > v && (contact.cooldownUntilV || 0) < v + DAY;
    // A mitad de ciclo: a unos les pilla recién cobrados y a otros a dos velas
    const sincePay = p.payEvery - (daysToPay(p, v).atV - v) / DAY;
    return {
      wallet: Math.round(Math.max(p.minG * 5, p.pay * Math.max(0.25, 1 - (sincePay / p.payEvery) * 0.8))),
      stash: justBought ? p.avgG * 0.9 : p.avgG * h('stash') * 0.8,
      at: v,
    };
  }

  // Todos los contactos tienen vida propia, también los de partidas antiguas
  function ensure(state) {
    const v = Math.floor(state.worldMinutes || 570);
    (state.phone.contacts || []).forEach((c) => {
      if (!c.life) c.life = birth(c, v);
      if (c.relation === 'Colega del instituto') c.relation = 'Amigo de toda la vida'; // Partidas de antes
    });
    if (state.phone.priced) return;
    // Todos vuelven a precios normales, pero solo te lo cuentan los que más pagaron: si no, sería lo mismo veinte veces
    (state.phone.contacts || []).filter(tame).sort((a, b) => b.wiser.u - a.wiser.u).slice(TELLERS).forEach((c) => (c.wiser.hush = 1));
    state.phone.priced = 1;
  }

  // Cómo está ahora mismo, sin tocar nada
  function peek(contact, v) {
    const p = getProfile(contact);
    const life = contact.life || birth(contact, v);
    const dt = Math.max(0, v - life.at);
    let wallet = life.wallet;
    for (let d = payDayIndex(life.at) + 1; d <= payDayIndex(v); d++) {
      if (isPayday(p, d)) wallet = Math.min(p.cap, wallet + p.pay);
    }
    const stash = Math.max(0, life.stash - (p.use * dt) / DAY);
    return { p, wallet, stash, daysLeft: stash / p.use, next: daysToPay(p, v) };
  }

  function commit(contact, v, change) {
    const now = peek(contact, v);
    contact.life = {
      wallet: Math.round(Math.max(0, now.wallet + (change.wallet || 0)) * 100) / 100,
      stash: Math.round(Math.max(0, now.stash + (change.stash || 0)) * 100) / 100,
      at: v,
    };
  }

  // El cliente detrás de un mensaje: alguien de tu agenda o un recomendado que aún no lo está
  function personOf(state, msg) {
    if (!msg || msg.isTrap || !msg.contactId) return null;
    const known = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    if (known) return known;
    const def = msg.referralDefId && IC.Catalog.getClientDef(msg.referralDefId);
    if (!def) return null;
    return { id: def.id, name: def.name, minGrams: def.minGrams, maxGrams: def.maxGrams, preferredPhases: def.preferredPhases, trust: 25, deals: 0, life: msg.life || null };
  }

  function awayToday(state, contact, v) {
    if ((state.tutorialStep || 0) < 3) return null;
    // Quien te ha pedido un favor para estos días está por aquí
    if (state.quests && (state.quests.list || []).some((r) => r.fav && r.who && r.who.id === contact.id && (r.st === 'offer' || r.st === 'on'))) return null;
    const roll = hash01(`${(state.world && state.world.seed) || ''}:${contact.id}:${Math.floor((v - 240) / DAY)}`);
    const id = roll < 0.035 ? 'limpio' : roll < 0.06 ? 'malo' : roll < 0.085 ? 'fuera' : roll < 0.12 ? 'liado' : null;
    return id && Object.assign({ id }, AWAY[id]);
  }

  // Hora del día en escala 3–27: la madrugada pertenece a la noche anterior
  function hourOf(v) {
    const h = (((v % DAY) + DAY) % DAY) / 60;
    return h < 3 ? h + 24 : h;
  }

  const isAwake = (p, v) => p.phases.includes(IC.State.getDayPhase(v).id);

  // --- QUIÉN QUIERE PILLAR AHORA ---
  function desire(state, contact, v) {
    const n = peek(contact, v);
    if (!isAwake(n.p, v) || awayToday(state, contact, v)) return 0;
    if (n.daysLeft >= LOW_DAYS || n.wallet < Math.max(4, n.p.minG * 3)) return 0;
    const late = hourOf(v) - n.p.hour;
    const inWindow = late >= -1 && late <= 4;
    // Fuera de su hora solo escribe si ya no le queda nada
    if (!inWindow && n.stash > 0) return 0;
    return 1 + (LOW_DAYS - n.daysLeft) * 3 + (inWindow ? 1.5 : 0);
  }

  function pickBuyer(state, v, isFree) {
    const list = (state.phone.contacts || [])
      .filter((c) => !c.ghosted && !c.blockedByPlayer && (c.cooldownUntilV || 0) <= v && isFree(c))
      .map((c) => ({ c, w: desire(state, c, v) }))
      .filter((x) => x.w > 0);
    // Alguien le ha dicho en la calle que te escriba: va antes que nadie
    const call = state.phone.callFirst;
    if (call) {
      const first = list.find((x) => x.c.id === call.id);
      if (first || v >= call.untilV) delete state.phone.callFirst;
      if (first) return first.c;
    }
    let r = Math.random() * list.reduce((s, x) => s + x.w, 0);
    return (list.find((x) => (r -= x.w) <= 0) || list[0] || { c: null }).c;
  }

  // Cuánto pide: recién cobrado hace acopio; si va justo, lo que le dé
  // likedUnit: lo que pagó por gramo quien se la recomendó. paidUnit: lo que ya te ha pagado él por esa misma
  // top: lo más que daría por un gramo (topUnit). De entrada dice algo menos, que para eso está el regateo
  function planOrder(contact, v, unitBase, likedUnit, paidUnit, top) {
    const n = peek(contact, v);
    const m = MONEY[n.p.money];
    const most = top || Infinity;
    const unit = Math.max(2, Math.min(Math.max(unitBase * m.budgetMult, Math.min(likedUnit || 0, m.unit * 1.3)), most * 0.88), Math.min(paidUnit || 0, most));
    const flush = n.wallet >= n.p.pay * 0.8;
    let grams = n.p.minG + Math.floor(Math.random() * (n.p.maxG - n.p.minG + 1));
    if (flush && n.p.payEvery > 1 && Math.random() < 0.6) grams = n.p.maxG + Math.round(n.p.maxG * 0.3 * Math.random());
    const affordable = Math.floor((n.wallet * 0.9) / unit);
    const tight = affordable < grams;
    grams = IC.State.clamp(tight ? affordable : grams, 1, 40);
    // De vez en cuando se lleva una bolsa redonda: de 5 o de 10
    const usual = n.p.maxG;
    const round = grams < 5 ? 5 : grams < 10 ? 10 : 0;
    if (!tight && round && affordable >= round && Math.random() < 0.13) grams = round;
    // Un gramo suelto son 5 €, y dos no bajan de 9
    const each = Math.max(unit, grams === 1 ? 5 : grams === 2 ? 4.5 : 0);
    return { grams, budget: Math.max(2, Math.min(euros(n.wallet), Math.round(grams * each))), flush: flush && n.p.payEvery > 1, more: grams > usual, tight, urgent: n.stash <= 0, next: n.next };
  }

  // Solo presume de haber cobrado el mismo día que cobra, una vez, y nunca más de dos personas al día
  const payTalk = { day: -1, n: 0 };
  function braggs(contact, v) {
    const p = getProfile(contact);
    const day = payDayIndex(v);
    if (p.payEvery < 2 || !isPayday(p, day) || contact.paySaid === day) return false;
    if (payTalk.day !== day) Object.assign(payTalk, { day, n: 0 });
    if (payTalk.n >= 2) return false;
    payTalk.n += 1;
    contact.paySaid = day;
    return true;
  }

  // Lo que te escribe cuando quiere pillar. Cada uno a su manera (core/voice.js)
  const span = (n) => (n === 1 ? 'un día' : `${n} días`);
  // moved: tanto por ciento que ha subido o bajado en la calle la que pide
  function orderText(contact, plan, strainName, liked, hour, v, moved) {
    const V = IC.Voice;
    const days = contact.lastBuy ? Math.max(1, Math.round((v - contact.lastBuy.v) / DAY)) : 0;
    const vars = V.goods({ g: plan.grams, p: plan.budget, st: strainName, h: hour, d: days ? span(days) : null, cobro: untilPay(plan.next) });
    const key = plan.flush && braggs(contact, v)
      ? 'cobro'
      : plan.more
      ? 'apilo'
      : plan.tight
      ? 'justo'
      : liked
      ? 'repite'
      : plan.urgent
      ? 'cero'
      : strainName
      ? 'normal'
      : 'cualquiera';
    if (grudge(contact, v)) {
      // Si saluda, el reproche va al final
      const [text, sting] = [V.say(contact, key, vars), V.say(contact, 'rencor')];
      return /^¡?(hola|buenas|ey|oye|perdona)/i.test(text) ? `${text} ${sting}` : `${sting} ${text}`;
    }
    // Pagó una barbaridad y ya le han dicho lo que cuesta
    const was = contact.wiser;
    if (was) {
      delete contact.wiser;
      const st = IC.Catalog.WEED_STRAINS[was.s];
      if (st && !was.hush) return `${V.say(contact, key, vars)} ${V.say(contact, 'sabe_precio', { st: st.name, u: `${String(was.u).replace('.', ',')}€` })}`;
    }
    // Quien pide una que está cara o barata suele saberlo
    if (Math.abs(moved || 0) >= 9 && Math.random() < 0.45) return `${V.say(contact, key, vars)} ${V.say(contact, moved > 0 ? 'pide_sube' : 'pide_baja', { st: strainName })}`;
    return V.say(contact, key, vars) + V.own(contact);
  }

  // --- LO QUE YA TE HA PAGADO ---
  // contact.paid[variedad] = { unit: €/g más alto que ha pagado a gusto, q: la calidad que probó por ese dinero, m: a cuánto
  //   estaba entonces en la calle, si no estaba como siempre (core/market.js) }
  const tierOf = (q) => (IC.Catalog.WEED_QUALITIES[q] || { tier: 1 }).tier;
  const CHEAPER = 0.7; // Si se la dejas mucho más barata que la otra vez, ya no espera que sea la misma

  function remember(contact, strainId, qualityId, paidUnit) {
    const unit = sane(contact, strainId, qualityId, paidUnit);
    const was = (contact.paid = contact.paid || {})[strainId];
    const m = IC.Market.factor(strainId);
    // Pagar más cuando está por las nubes no es acostumbrarse a pagar más: se compara con lo que costaba cada vez
    if (!was || was.t || unit / m > was.unit / (was.m || 1) + 0.01) contact.paid[strainId] = Object.assign({ unit: Math.round(unit * 100) / 100, q: qualityId }, m !== 1 && { m });
    // Si le cuelas otra peor sin que se entere, se acostumbra a esa
    else if (unit >= was.unit * CHEAPER && tierOf(qualityId) < tierOf(was.q)) was.q = qualityId;
  }

  const forget = (contact, strainId) => {
    if (contact.paid) delete contact.paid[strainId];
  };

  // seenQ: la calidad que ha visto en foto. Si es peor que la de entonces, aquel precio ya no cuenta
  // Si desde entonces ha subido o ha bajado en la calle, lo sabe: unit es a lo que le cuadra hoy; was, lo que pagó; moved, qué ha pasado
  const MOVED = 0.05;
  function paidFor(contact, strainId, seenQ) {
    const p = contact && contact.paid && Object.prototype.hasOwnProperty.call(contact.paid, strainId) ? contact.paid[strainId] : null;
    if (!p || !(p.unit > 0) || (seenQ && tierOf(seenQ) < tierOf(p.q))) return null;
    const k = IC.Market.factor(strainId) / (p.m || 1);
    return Math.abs(k - 1) < MOVED ? p : Object.assign({}, p, { unit: Math.round(p.unit * k * 100) / 100, was: p.unit, moved: k > 1 ? 'sube' : 'baja' });
  }

  const topPaid = (contact) => Math.max(0, ...Object.values(contact.paid || {}).map((p) => p.unit || 0));
  const usualUnit = (contact) => MONEY[getProfile(contact).money].unit * 1.3;

  // --- LO MÁS QUE DARÍA POR UN GRAMO ---
  // Sale de lo que cuesta en la calle lo que cree que le vendes: nadie paga el triple, por mucho que le sobre.
  // how: { q: la que le ofreces, seen: en la foto ve lo que es, pitch: le dices que es de la buena, grams, trust }
  const trustOf = (contact, how) => IC.State.clamp(how.trust !== undefined ? how.trust : contact.trust || 25, 0, 100);
  function believes(contact, strainId, how) {
    const at = (q) => IC.Catalog.fairUnit(strainId, q, how.grams || 3);
    if (how.seen) return at(how.q);
    // Sin verla se guía por lo que le dices. «Es crema» le suena a buena; que sea de las mejores, según lo que se fíe
    const faith = IC.State.clamp((trustOf(contact, how) - 35) / 65, 0, 1);
    const [plain, good] = [at('neutra'), at('buena')];
    const said = !how.pitch ? plain + (good - plain) * (0.3 + 0.5 * faith) : how.q === 'excelente' ? good + (at('excelente') - good) * Math.min(1, 0.5 + 0.9 * faith) : good;
    const had = paidFor(contact, strainId);
    return had ? Math.max(said, at(had.q)) : said;
  }
  // Lo que sabe que cuesta en la calle, que es lo que te va a echar en cara
  function knownPrice(contact, strainId, how) {
    const at = (q) => IC.Catalog.fairUnit(strainId, q, how.grams || 3);
    if (how.seen) return at(how.q);
    const had = paidFor(contact, strainId);
    return Math.max(had ? at(had.q) : 0, at(how.pitch ? 'buena' : 'neutra'));
  }
  function topUnit(contact, strainId, how) {
    const base = believes(contact, strainId, how);
    const over = OVER[getProfile(contact).money] + (OVER_TRUST * trustOf(contact, how)) / 100;
    const most = base * (1 + over * IC.State.clamp(1.25 - base / 40, 0.5, 1)); // Lo que ya es caro de por sí se estira menos
    // Y cuando está por las nubes, igual: ya está pagando de más
    const f = IC.Market.factor(strainId);
    return f > 1 ? Math.max(base * 1.02, (most * (1 + f)) / (2 * f)) : most;
  }

  // Lo que se le queda apuntado de un pago, sin pasar de lo que alguien daría en su mejor día
  function sane(contact, strainId, qualityId, unit) {
    const q = tierOf(qualityId) < 2 ? 'buena' : qualityId;
    return Math.min(unit, Math.round(topUnit(contact, strainId, { q, seen: true, grams: 1, trust: 100 }) * 104) / 100);
  }

  // Partidas de cuando no había tope: quien pagó una barbaridad se ha enterado de lo que cuesta, y la próxima vez te lo dice
  const TELLERS = 4;
  function tame(contact) {
    const now = (id, q) => Math.round(IC.Catalog.getStreetPricePerGram(id, q) * 115) / 100;
    let worst = null;
    Object.keys(contact.paid || {}).forEach((id) => {
      const p = contact.paid[id];
      if (!p || !(p.unit > sane(contact, id, p.q, p.unit))) return;
      if (!worst || p.unit > worst.u) worst = { s: id, u: Math.round(p.unit * 10) / 10 };
      p.unit = now(id, p.q);
      p.t = 1; // Esto no es lo que pagó, sino lo que sabe ahora que cuesta: que no lo cuente como si lo hubiera pagado
    });
    const l = contact.liked;
    if (l && l.unitPrice > sane(contact, l.strainId, l.qualityId, l.unitPrice)) l.unitPrice = now(l.strainId, l.qualityId);
    if (worst) contact.wiser = worst;
    return !!worst;
  }

  // --- LO QUE ESPERA ENCONTRAR EN LA BOLSA ---
  // La calidad solo la sabes tú. Él se guía por la que probó la otra vez, por lo que le prometiste, por lo que paga y,
  // si entiende mucho, por la foto que le mandaste. A simple vista solo nota el cambio quien entiende mucho; los demás,
  // si acaso, al probarla
  const EYE = { novato: 0.25, habitual: 0.45, entendido: 0.85 };

  function expects(contact, msg, a) {
    if (msg.told) return { tier: tierOf(msg.told), why: 'promise' };
    const seen = Object.keys(IC.Catalog.WEED_QUALITIES).filter((q) => IC.Chat.knowsLot(msg, { strainId: a.strainId, qualityId: q }));
    if (seen.length) return { tier: seen.includes(a.qualityId) ? tierOf(a.qualityId) : Math.max(...seen.map(tierOf)), why: 'photo' };
    const unit = a.price / Math.max(1, a.grams);
    const had = paidFor(contact, a.strainId);
    const worth = Object.keys(IC.Catalog.WEED_QUALITIES).filter((q) => IC.Catalog.getStreetPricePerGram(a.strainId, q) <= unit * 1.1);
    return [
      had && unit >= had.unit * CHEAPER ? { tier: tierOf(had.q), why: 'before' } : null,
      a.pitchedAsPremium || msg.pitchedAsPremium ? { tier: 2, why: 'promise' } : null,
      { tier: Math.max(0, ...worth.map(tierOf)), why: 'price' },
    ].filter(Boolean).reduce((x, y) => (y.tier > x.tier ? y : x));
  }

  // Lo que te juegas si en la bolsa va qualityId. gap: cuánto peor es de lo que espera; spot y home: probabilidad de que
  // lo vea al dársela o de que lo note al probarla; p: la de que te pille, de una forma o de otra
  // strainId: la variedad que le das, si no es la que habéis hablado
  function risk(state, msg, a, qualityId, strainId) {
    const contact = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    const want = expects(contact, msg, a);
    const other = !!strainId && strainId !== a.strainId;
    const gap = Math.max(other ? 1 : 0, want.tier - tierOf(qualityId));
    if (gap <= 0) return { gap: 0, why: '', spot: 0, home: 0, p: 0 };
    const trust = contact ? contact.trust || 0 : 25;
    const knows = IC.Actions.getContactKnowledge(state, msg.contactId, msg).id;
    const eye = (EYE[knows] || EYE.habitual) + Math.min(0.3, ((contact && contact.burnt) || 0) * 0.15) - (trust - 50) * 0.002;
    const rough = tierOf(qualityId) === 0 ? 0.25 : 0; // La mala sabe a rayos
    // Con otra variedad: quien ya ha probado la que pidió la distingue antes, y si le das una que vale más, se fija menos
    // contact.passed: las veces que ya se la has colado. De tanto probar, acaba comparando
    const tried = other ? (paidFor(contact, a.strainId) ? 0.15 : 0) + Math.min(0.5, ((contact && contact.passed) || 0) * 0.12) : 0;
    const finer = other && IC.Catalog.getStreetPricePerGram(strainId, qualityId) >= IC.Catalog.getStreetPricePerGram(a.strainId, a.qualityId) ? 0.5 : 1;
    const notes = IC.State.clamp(finer * (tried + eye * [0.85, 1.1, 1.3][Math.min(3, gap) - 1] + rough), 0.08, 0.97);
    const sees = knows === 'entendido';
    const spot = sees ? notes * 0.8 : 0;
    const home = notes * (sees ? 0.5 : 0.75);
    return { gap, why: other ? 'strain' : want.why, spot, home, p: 1 - (1 - spot) * (1 - home) };
  }

  // --- EL PESO DE LA BOLSA ---
  // La pesas tú a mano, así que puede ir algo larga o algo corta. Cada uno lo nota según lo que entiende: al cogerla o, si
  // tiene báscula, en casa. contact.weight (-3 a 3) es lo que recuerda: si te ha pillado bolsas cortas, la próxima mira
  // más; si sabe que le echas de más, mira menos y regatea menos. contact.owesMore: le prometiste echarle de más
  const slack = (grams) => Math.max(0.1, Math.round(grams * 0.4) / 10); // Por tan poco nadie dice nada
  // A partir de qué parte de la bolsa salta a la vista (dos gramos en veinte es 0,1): cuanto más entiende, menos hace falta
  const IN_HAND = { novato: 0.36, habitual: 0.25, entendido: 0.14 };
  const AT_HOME = { novato: 0.28, habitual: 0.17, entendido: 0.08 };
  const OWN_SCALE = { novato: 0.8, habitual: 0.92, entendido: 0.98 }; // Los que llegan a mirarlo con calma en casa
  // Y cada uno es como es: hay quien ni mira la bolsa y quien la pesa siempre
  function habit(contact) {
    const n = contact ? hash01(`${contact.id}:bolsa`) : 0.5;
    return n < 0.14 ? { k: 'despiste', x: 0.35 } : n > 0.86 ? { k: 'bascula', x: 1.8 } : { k: '', x: 1 };
  }

  // diff: gramos de más, o de menos en negativo. spot y home: probabilidad de que lo note al dársela o en casa; p: de una
  // forma o de otra. trust: lo que cambia su confianza si lo nota
  function weighing(state, msg, a, grams) {
    const real = Math.round((grams - a.grams) * 10) / 10;
    const diff = Math.abs(real) <= slack(a.grams) + 0.01 ? 0 : real;
    if (!diff) return { real, diff: 0, spot: 0, home: 0, p: 0, trust: 0 };
    const contact = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    const knows = IC.Actions.getContactKnowledge(state, msg.contactId, msg).id;
    const mem = (contact && contact.weight) || 0;
    const rel = Math.min(1, Math.abs(diff) / a.grams);
    const own = habit(contact);
    const wary = own.x * (diff > 0 ? 1 : mem < 0 ? 1 - mem * 0.35 : 1 - mem * 0.15);
    const k = IN_HAND[knows] ? knows : 'habitual';
    // Un poco casi nadie lo ve; la mitad de más o de menos, casi todos
    const sees = (from) => 1 - Math.exp(-wary * Math.pow(rel / from, 1.6));
    const spot = IC.State.clamp(sees(IN_HAND[k]), 0.02, 0.97);
    const home = IC.State.clamp(sees(AT_HOME[k]) * OWN_SCALE[k], 0.03, 0.97);
    return { real, diff, spot, home, habit: own.k, knows: k, p: 1 - (1 - spot) * (1 - home), trust: diff > 0 ? Math.min(8, Math.round(2 + rel * 18)) : -Math.round(3 + rel * 22) };
  }
  function weighed(contact, by) {
    const n = IC.State.clamp((contact.weight || 0) + by, -3, 3);
    if (n) contact.weight = n;
    else delete contact.weight;
  }

  // --- QUÉ PUEDE Y QUÉ QUIERE GASTAR EN TU OFERTA ---
  // mem: lo que te pagó por esa misma hierba, si la conoce ({ unit, ok: el precio de hoy le cuadra })
  function judge(state, msg, grams, price, mem) {
    const who = personOf(state, msg);
    if (!who || (state.tutorialStep || 0) < 3) return null;
    const v = Math.floor(state.worldMinutes || 570);
    const n = peek(who, v);
    const reasons = [];
    let score = 0;
    let block = null; // 'dinero' | 'servido' | 'dia' | 'horario'
    let why = ''; // Por qué no te compra, si no te compra
    let soft = ''; // Lo que le frena sin cerrarle la puerta: 'horas' | 'queda'
    const sore = grudge(who, v);
    if (sore) score -= sore.pen;

    // Solo cuando escribes tú: si te ha escrito él, es que quiere y puede quedar
    if (msg.isOutgoing) {
      const away = awayToday(state, who, v);
      if (away) {
        block = 'dia';
        reasons.push((why = away.label));
      } else if (!isAwake(n.p, v)) {
        score -= 45;
        soft = 'horas';
        reasons.push('No son sus horas');
      }
      if (n.daysLeft >= 1.2) {
        block = block || 'servido';
        why = why || `Le queda para ${formatDays(n.daysLeft)}`;
        reasons.push(`Le queda para ${formatDays(n.daysLeft)}`);
      } else if (n.daysLeft >= LOW_DAYS) {
        soft = soft || 'queda';
        score -= Math.round(18 + n.daysLeft * 38);
        reasons.push('Aún le queda algo');
      } else {
        score += 8;
        reasons.push('Se le está acabando');
      }
    }

    const wallet = euros(n.wallet);
    const trust = who.trust || 25;
    const unit = price / Math.max(1, grams);
    const OWES = 18;
    let pays = 'ok';
    if (price > wallet) {
      const canOwe = trust >= 50 && (who.deals || 0) >= 1 && !(who.owedToYou > 0) && wallet >= price * 0.5 && price - wallet <= n.p.pay * 0.7;
      pays = canOwe ? 'owe' : 'no';
      if (canOwe) {
        score -= OWES;
        reasons.push(`No le llega: te debería ${IC.State.dots(price - wallet)}€`);
      } else {
        block = block || 'dinero';
        why = why || 'No tiene tanto dinero';
        reasons.push('No tiene tanto dinero');
      }
    } else if (price > wallet * 0.7 && price > (msg.clientBudget || 0) * 1.1) {
      score -= Math.min(OWES, Math.round((price / Math.max(1, wallet) - 0.7) * 110)); // Quedarse a cero no frena más que deber
      reasons.push(n.next.days <= 1 ? 'Se queda pelado hasta que cobre' : 'Se dejaría casi todo el dinero');
    }

    // Tener el dinero no es querer tirarlo: cada uno está hecho a pagar lo suyo, y a lo que ya te ha pagado
    const raised = !!mem && !mem.ok;
    const usual = Math.max(MONEY[n.p.money].unit, raised ? 0 : (msg.clientBudget || 0) / Math.max(1, msg.requestedGrams || grams));
    const maxTimes = 1.5 + trust * 0.005;
    const stretch = mem && mem.ok ? 0 : (unit - Math.max(usual * maxTimes, raised ? 0 : topPaid(who))) / usual;
    if (stretch > 0) {
      score -= Math.round(10 + stretch * 65);
      reasons.push(`Nunca paga a ${IC.State.dots(Math.round(unit))}€/g`);
    }

    return {
      who,
      block,
      why,
      score,
      reasons,
      soft,
      stretch,
      fairUnit: Math.max(usual * maxTimes * 0.85, mem ? mem.unit : 0),
      pays,
      wallet,
      next: n.next,
      daysLeft: n.daysLeft,
      maxGrams: Math.floor((wallet * 0.98) / Math.max(0.5, unit)),
      away: msg.isOutgoing ? awayToday(state, who, v) : null,
      sore,
    };
  }

  const payText = (next) => (next.days <= 0 ? 'hoy mismo' : next.days === 1 ? 'mañana' : `en ${next.days} días`);
  const untilPay = (next) => (next.days <= 0 ? 'dentro de un rato' : next.days === 1 ? 'mañana' : `dentro de ${next.days} días`);

  function refusal(j, price) {
    const V = IC.Voice;
    if (j.block === 'dia') return V.pick(`dia:${j.away.id}`, j.away.lines);
    if (j.block === 'servido') return V.say(j.who, j.sore ? 'servido_enfado' : 'servido', { d: formatDays(j.daysLeft) });
    // Quien lleva para una compra normal no está sin blanca: es que le pides demasiado
    return V.say(j.who, j.wallet >= Math.max(price * 0.4, 12) || j.wallet >= 80 ? 'nollega_hoy' : 'sindinero', { p: `${IC.State.dots(price)}€`, lleva: `${IC.State.dots(j.wallet)}€`, cobra: payText(j.next) });
  }

    // --- LO QUE LE CAMBIA LA VIDA ---
  function onSale(contact, grams, paid, v) {
    commit(contact, v, { stash: grams, wallet: -paid });
    contact.lastBuy = { grams, v };
    if (contact.stood) Object.assign(contact.stood, { open: false, ok: true }); // Esta vez sí has ido
  }

  // Si no le sirves tú, tira de otro para salir del paso y no te insiste cada hora
  function onMissed(contact, v) {
    const n = peek(contact, v);
    const g = Math.min(n.p.avgG * 0.6, n.wallet / 5);
    commit(contact, v, { stash: g, wallet: -g * 5 });
  }

  // --- LE DEJASTE ESPERANDO ---
  // contact.stood = { v, n: veces seguidas, at y loc: la cita, open: aún no le has dicho nada, ok: ya está olvidado, gift: gramo que le debes }
  const STOOD = { forget: 4 * DAY, again: 7 * DAY };
  function onStoodUp(contact, v, msg) {
    const a = msg.agreed || { grams: msg.grams || 1, price: msg.payout || 5 };
    const was = contact.stood;
    const n = was && v - was.v < STOOD.again ? was.n + 1 : 1;
    const lost = n > 1 ? 10 : 6;
    commit(contact, v, { stash: a.grams, wallet: -a.price }); // Lo que dice es verdad: pilla por otro lado
    contact.trust = IC.State.clamp((contact.trust || 40) - lost, 0, 100);
    contact.cooldownUntilV = Math.max(contact.cooldownUntilV || 0, v + (n > 2 ? 2 * DAY : 60));
    contact.stood = { v, n, at: msg.meetAtV || v, loc: msg.locationId || '', open: true, ok: false, gift: 0 };
    return lost;
  }

  // Lo que le dura el mosqueo, si le dura
  function grudge(contact, v) {
    const s = contact && contact.stood;
    if (!s || s.ok || v - s.v >= STOOD.forget) return null;
    return { n: s.n, at: s.at, loc: s.loc, open: !!s.open, pen: Math.max(6, 10 + s.n * 5 - Math.floor((v - s.v) / DAY) * 3) };
  }

  function onDebtPaid(contact, amount, v) {
    commit(contact, v, { wallet: -amount });
  }

  function debtDueAt(contact, v) {
    return Math.max(v + 180, peek(contact, v).next.atV + 60) + Math.floor(Math.random() * 180);
  }

  // --- LO QUE SABES DE ÉL (vas aprendiendo con los pases) ---
  function formatDays(d) {
    if (d < 0.4) return 'unas horas';
    if (d < 0.8) return 'medio día';
    if (d < 1.5) return 'un día';
    return `${Math.round(d)} días`;
  }

  function describe(state, contact) {
    const v = Math.floor(state.worldMinutes || 570);
    const n = peek(contact, v);
    const deals = contact.deals || 0;
    const hour = `${String(Math.floor(n.p.hour) % 24).padStart(2, '0')}:${n.p.hour % 1 ? '30' : '00'}`;
    const facts = [{ icon: 'clock', text: `${n.p.routine ? `${n.p.routine}. ` : ''}Suele pillar sobre las ${hour}` }];
    if (deals >= 1) facts.push({ icon: 'leaf', text: `Pide ${n.p.minG === n.p.maxG ? n.p.minG : `${n.p.minG}–${n.p.maxG}`}g y le duran ${formatDays(n.p.lasts)}` });
    if (fansOf(contact)) facts.push({ icon: 'leaf', text: `Se fía de ti y pilla también para sus amigos: un ${Math.round(fansOf(contact) * 100)} % más` });
    if (deals >= 2) facts.push({ icon: 'coin', text: MONEY[n.p.money].label });
    if (deals >= 3 || (contact.toldPay && n.p.payEvery > 1)) facts.push({ icon: 'calendar', text: n.p.payEvery === 1 ? 'Saca algo de dinero cada día' : `Cobra cada ${n.p.payEvery} días. La próxima, ${payText(n.next)}` });
    const away = awayToday(state, contact, v);
    const open = (state.phone.messages || []).filter((m) => m.contactId === contact.id && m.kind === 'client_order' && (m.status === 'unread' || m.status === 'accepted'));
    const upset = (state.phone.messages || []).some((m) => m.contactId === contact.id && m.kind === 'client_dispute' && m.status === 'unread');
    const waiting = open.find((m) => m.promised && m.status === 'unread');
    const meet = open.find((m) => m.status === 'accepted');
    let now = null;
    if (contact.blockedByPlayer || contact.ghosted) now = null;
    else if (upset) now = { text: 'Espera una explicación', tone: 'hot' };
    else if (waiting) now = { text: `Te espera hasta las ${IC.State.formatVirtualHM(waiting.meetAtV)}`, tone: 'hot' };
    else if (meet) now = { text: `Cita a las ${IC.State.formatVirtualHM(meet.meetAtV)}`, tone: 'hot' };
    // Solo si te ha escrito él. Si le ofreces tú, lo que manda es cómo anda de hierba
    else if (open.some((m) => !m.isOutgoing)) now = { text: 'Quiere pillar', tone: 'hot' };
    else if ((grudge(contact, v) || {}).open) now = { text: 'Está de morros contigo', tone: 'hot' };
    else if (away && deals >= 1) now = { text: away.label, tone: 'off' };
    else if (deals < 1) now = { text: isAwake(n.p, v) ? 'Por el barrio' : 'No son sus horas', tone: isAwake(n.p, v) ? 'ok' : 'off' };
    else if (n.daysLeft < LOW_DAYS) now = { text: n.wallet < n.p.minG * 3 ? 'Seco y sin dinero' : 'Se le acaba', tone: n.wallet < n.p.minG * 3 ? 'off' : 'hot' };
    else now = { text: `Le queda para ${formatDays(n.daysLeft)}`, tone: 'ok' };
    return { facts, now, hidden: Math.max(0, (contact.toldPay && n.p.payEvery > 1 ? 2 : 3) - deals) };
  }

  IC.People = { payText, ensure, peek, birth, personOf, desire, pickBuyer, planOrder, remember, forget, paidFor, believes, knownPrice, topUnit, sane, expects, risk, slack, weighing, weighed, usualUnit, orderText, judge, refusal, onSale, onMissed, onStoodUp, grudge, onDebtPaid, debtDueAt, describe, lastsText: (c, v) => formatDays(peek(c, v).daysLeft), isAwake: (c, v) => isAwake(getProfile(c), v), isAway: (state, c, v) => !!awayToday(state, c, v), awayId: (state, c, v) => (awayToday(state, c, v) || { id: '' }).id };
})(window);
