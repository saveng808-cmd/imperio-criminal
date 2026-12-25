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

  // Días torcidos: aunque se fíe de ti, hoy no
  const AWAY = {
    limpio: {
      label: 'Hoy no fuma',
      lines: ['Hoy no, estoy de descanso. Llevo unos días dándole demasiado.', 'Paso por ahora, tengo analítica en el curro y no me la juego.'],
    },
    malo: {
      label: 'Está con fiebre',
      lines: ['Estoy en la cama con fiebre, no me muevo de aquí.', 'Qué va, estoy con la garganta fatal. Cuando se me pase te digo.'],
    },
    fuera: {
      label: 'Está fuera de la ciudad',
      lines: ['Estoy fuera, en casa de la familia. Te escribo a la vuelta.', 'Hoy ando fuera de la ciudad, imposible quedar.'],
    },
    liado: {
      label: 'No para en todo el día',
      lines: ['Hoy voy de culo, no tengo ni cinco minutos.', 'Me han cambiado el turno y no salgo hasta las mil. Otro día.'],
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
    });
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
  function planOrder(contact, v, unitBase, likedUnit, paidUnit) {
    const n = peek(contact, v);
    const m = MONEY[n.p.money];
    const unit = Math.max(2, unitBase * m.budgetMult, Math.min(likedUnit || 0, m.unit * 1.3), paidUnit || 0);
    const flush = n.wallet >= n.p.pay * 0.8;
    let grams = n.p.minG + Math.floor(Math.random() * (n.p.maxG - n.p.minG + 1));
    if (flush && n.p.payEvery > 1 && Math.random() < 0.6) grams = n.p.maxG + Math.round(n.p.maxG * 0.3 * Math.random());
    const affordable = Math.floor((n.wallet * 0.9) / unit);
    const tight = affordable < grams;
    grams = IC.State.clamp(tight ? affordable : grams, 1, 40);
    // De vez en cuando se lleva una bolsa redonda: de 5 o de 10
    const round = grams < 5 ? 5 : grams < 10 ? 10 : 0;
    if (!tight && round && affordable >= round && Math.random() < 0.13) grams = round;
    // Un gramo suelto son 5 €, y dos no bajan de 9
    const each = Math.max(unit, grams === 1 ? 5 : grams === 2 ? 4.5 : 0);
    return { grams, budget: Math.max(2, Math.min(euros(n.wallet), Math.round(grams * each))), flush: flush && n.p.payEvery > 1, tight, urgent: n.stash <= 0 };
  }

  function orderText(contact, plan, strainName, liked, hour, v) {
    const line = orderLine(contact, plan, strainName, liked, hour, v);
    return grudge(contact, v) ? `${pick(['Esta vez ven, eh.', 'A ver si hoy sí apareces.', 'No me dejes esperando otra vez, ¿vale?'])} ${line}` : line;
  }

  function orderLine(contact, plan, strainName, liked, hour, v) {
    const g = `${plan.grams}g`;
    const p = `${plan.budget}€`;
    const lastDays = contact.lastBuy ? Math.max(1, Math.round((v - contact.lastBuy.v) / DAY)) : 0;
    if (plan.flush) {
      return pick([
        `¡He cobrado! Quiero ${g} de ${strainName || 'lo que tengas'} y así voy servido unos días. ¿A las ${hour}? Llevo ${p}.`,
        `Buenas, ya tengo la nómina 💸 ¿Me preparas ${g}${strainName ? ` de ${strainName}` : ''} para las ${hour}? Unos ${p}.`,
      ]);
    }
    if (plan.tight) {
      return pick([
        `Ey, voy justo de pasta. Con ${p}, ¿me llega para ${g}${strainName ? ` de ${strainName}` : ''}? A las ${hour}.`,
        `Hola, no cobro hasta dentro de poco... ¿me pasas ${g}${strainName ? ` de ${strainName}` : ' de lo que tengas'} por ${p}? A las ${hour} puedo.`,
      ]);
    }
    if (liked) {
      return pick([
        lastDays ? `La ${strainName} me ha durado ${lastDays === 1 ? 'un día' : `${lastDays} días`} 😅 ¿Me pasas ${g} más a las ${hour}? Llevo ${p}.` : `Se me acabó la ${strainName}. ¿Tienes ${g} para las ${hour}? Llevo ${p}.`,
        `Hola, ¿te queda ${strainName} como la de la última vez? Quería ${g} (~${p}) a las ${hour}.`,
      ]);
    }
    if (plan.urgent) {
      return strainName
        ? `Ey, me he quedado a cero. ¿Tienes ${g} de ${strainName} para las ${hour}? Llevo unos ${p}.`
        : `Ey, me he quedado seco y me da igual cuál sea. ¿Me pasas ${g} (~${p}) a las ${hour}?`;
    }
    return strainName
      ? pick([
          `Hola, ¿tienes ${strainName}? Quería pillar unos ${g} (~${p}) a las ${hour}.`,
          `Buenas. Me queda poco y me apetece ${strainName}: ${g}, unos ${p}. ¿A las ${hour}?`,
        ])
      : pick([
          `Hola, quiero pillar ${g} para fumar a las ${hour} (~${p}). Me da igual la variedad, ponme lo que tengas.`,
          `¿Andas por ahí? A las ${hour} me vendrían bien ${g} de lo que lleves. Tengo ${p}.`,
        ]);
  }

  // --- LO QUE YA TE HA PAGADO ---
  // contact.paid[variedad] = { unit: €/g más alto que ha pagado a gusto, q: la calidad que probó por ese dinero }
  const tierOf = (q) => (IC.Catalog.WEED_QUALITIES[q] || { tier: 1 }).tier;
  const CHEAPER = 0.7; // Si se la dejas mucho más barata que la otra vez, ya no espera que sea la misma

  function remember(contact, strainId, qualityId, unit) {
    const was = (contact.paid = contact.paid || {})[strainId];
    if (!was || unit > was.unit + 0.01) contact.paid[strainId] = { unit: Math.round(unit * 100) / 100, q: qualityId };
    // Si le cuelas otra peor sin que se entere, se acostumbra a esa
    else if (unit >= was.unit * CHEAPER && tierOf(qualityId) < tierOf(was.q)) was.q = qualityId;
  }

  const forget = (contact, strainId) => {
    if (contact.paid) delete contact.paid[strainId];
  };

  // seenQ: la calidad que ha visto en foto. Si es peor que la de entonces, aquel precio ya no cuenta
  function paidFor(contact, strainId, seenQ) {
    const p = contact && contact.paid && Object.prototype.hasOwnProperty.call(contact.paid, strainId) ? contact.paid[strainId] : null;
    return p && p.unit > 0 && !(seenQ && tierOf(seenQ) < tierOf(p.q)) ? p : null;
  }

  const topPaid = (contact) => Math.max(0, ...Object.values(contact.paid || {}).map((p) => p.unit || 0));
  const usualUnit = (contact) => MONEY[getProfile(contact).money].unit * 1.3;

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
  function risk(state, msg, a, qualityId) {
    const contact = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    const want = expects(contact, msg, a);
    const gap = want.tier - tierOf(qualityId);
    if (gap <= 0) return { gap: 0, why: '', spot: 0, home: 0, p: 0 };
    const trust = contact ? contact.trust || 0 : 25;
    const knows = IC.Actions.getContactKnowledge(state, msg.contactId, msg).id;
    const eye = (EYE[knows] || EYE.habitual) + Math.min(0.3, ((contact && contact.burnt) || 0) * 0.15) - (trust - 50) * 0.002;
    const rough = tierOf(qualityId) === 0 ? 0.25 : 0; // La mala sabe a rayos
    const notes = IC.State.clamp(eye * [0.85, 1.1, 1.3][Math.min(3, gap) - 1] + rough, 0.08, 0.97);
    const sees = knows === 'entendido';
    const spot = sees ? notes * 0.8 : 0;
    const home = notes * (sees ? 0.5 : 0.75);
    return { gap, why: want.why, spot, home, p: 1 - (1 - spot) * (1 - home) };
  }

  // --- EL PESO DE LA BOLSA ---
  // La pesas tú a mano, así que puede ir algo larga o algo corta. Cada uno lo nota según lo que entiende: al cogerla o, si
  // tiene báscula, en casa. contact.weight (-3 a 3) es lo que recuerda: si te ha pillado bolsas cortas, la próxima mira
  // más; si sabe que le echas de más, mira menos y regatea menos. contact.owesMore: le prometiste echarle de más
  const slack = (grams) => Math.max(0.1, Math.round(grams * 0.4) / 10); // Por tan poco nadie dice nada
  const IN_HAND = { novato: 1, habitual: 1.8, entendido: 3 };
  const AT_HOME = { novato: 0.2, habitual: 0.5, entendido: 0.85 };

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
    const wary = diff > 0 ? 1.4 : mem < 0 ? 1 - mem * 0.35 : 1 - mem * 0.15; // Lo que va de más se ve con mejores ojos
    const spot = IC.State.clamp(rel * (IN_HAND[knows] || IN_HAND.habitual) * wary, 0.02, 0.97);
    const home = IC.State.clamp((AT_HOME[knows] || AT_HOME.habitual) * Math.min(1, 0.3 + rel * 4) * wary, 0.03, 0.95);
    return { real, diff, spot, home, p: 1 - (1 - spot) * (1 - home), trust: diff > 0 ? Math.min(8, Math.round(2 + rel * 18)) : -Math.round(3 + rel * 22) };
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
    let soft = ''; // Lo que le frena sin cerrarle la puerta: 'horas' | 'queda'
    const sore = grudge(who, v);
    if (sore) score -= sore.pen;

    // Solo cuando escribes tú: si te ha escrito él, es que quiere y puede quedar
    if (msg.isOutgoing) {
      const away = awayToday(state, who, v);
      if (away) {
        block = 'dia';
        reasons.push(away.label);
      } else if (!isAwake(n.p, v)) {
        score -= 45;
        soft = 'horas';
        reasons.push('No son sus horas');
      }
      if (n.daysLeft >= 1.2) {
        block = block || 'servido';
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
    let pays = 'ok';
    if (price > wallet) {
      const canOwe = trust >= 50 && (who.deals || 0) >= 1 && !(who.owedToYou > 0) && wallet >= price * 0.5 && price - wallet <= n.p.pay * 0.7;
      pays = canOwe ? 'owe' : 'no';
      if (canOwe) {
        score -= 18;
        reasons.push(`No le llega: te debería ${price - wallet}€`);
      } else {
        block = block || 'dinero';
        reasons.push('No tiene tanto dinero');
      }
    } else if (price > wallet * 0.7 && price > (msg.clientBudget || 0) * 1.1) {
      score -= Math.round((price / Math.max(1, wallet) - 0.7) * 110);
      reasons.push(n.next.days <= 1 ? 'Se queda pelado hasta que cobre' : 'Se dejaría casi todo el dinero');
    }

    // Tener el dinero no es querer tirarlo: cada uno está hecho a pagar lo suyo, y a lo que ya te ha pagado
    const raised = !!mem && !mem.ok;
    const usual = Math.max(MONEY[n.p.money].unit, raised ? 0 : (msg.clientBudget || 0) / Math.max(1, msg.requestedGrams || grams));
    const maxTimes = 1.5 + trust * 0.005;
    const stretch = mem && mem.ok ? 0 : (unit - Math.max(usual * maxTimes, raised ? 0 : topPaid(who))) / usual;
    if (stretch > 0) {
      score -= Math.round(10 + stretch * 65);
      reasons.push(`Nunca paga a ${Math.round(unit)}€/g`);
    }

    return {
      who,
      block,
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

  function refusal(j, price) {
    if (j.block === 'dia') return pick(j.away.lines);
    if (j.block === 'servido' && j.sore) return `Ya pillé por otro lado cuando no viniste. Me queda para ${formatDays(j.daysLeft)}.`;
    if (j.block === 'servido') {
      return pick([
        `Voy servido, me queda para ${formatDays(j.daysLeft)}. Cuando se me acabe te escribo yo.`,
        `Gracias por avisar, pero aún tengo de sobra. Dame ${formatDays(j.daysLeft)}.`,
      ]);
    }
    return pick([
      `${(j.who.trust || 0) >= 55 ? 'Me fío de ti, no es eso. Es que' : 'No, tío.'} ${price}€ no los tengo, voy con ${j.wallet}€. Cobro ${payText(j.next)}.`,
      `Ojalá, pero tengo ${j.wallet}€ hasta que cobre (${payText(j.next)}). Guárdame algo para entonces.`,
      `Imposible, estoy a dos velas. ${price}€ ahora mismo ni de coña. Hablamos cuando cobre, ${payText(j.next)}.`,
    ]);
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

  IC.People = { ensure, peek, birth, personOf, desire, pickBuyer, planOrder, remember, forget, paidFor, expects, risk, slack, weighing, weighed, usualUnit, orderText, judge, refusal, onSale, onMissed, onStoodUp, grudge, onDebtPaid, debtDueAt, describe, lastsText: (c, v) => formatDays(peek(c, v).daysLeft), isAwake: (c, v) => isAwake(getProfile(c), v), isAway: (state, c, v) => !!awayToday(state, c, v) };
})(window);
