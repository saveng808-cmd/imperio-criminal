// Imperio Criminal — core/stash.js
// Cómo se guarda la hierba: suelta o en bolsas cerradas de 1, 5, 10, 20, 50 y 100 g y en paquetes de kilo. Van como los
// billetes: cuanto más grande la bolsa, menos sitio ocupa. En cada hueco caben 200 g sueltos, 20 bolsas iguales o un kilo.
//
//   En la calle solo se venden bolsas cerradas, y se embolsa en casa. Al salir te llevas las pequeñas y lo que te han
//   encargado; lo suelto, las de 100 g y los kilos se quedan en el piso.
//
//   state.street.slots: un hueco es { strainId, qualityId, pack, grams } (pack 0 o sin poner = suelta) o género del laboratorio
//   state.street.carry: lo que lleva encima quien está en la calle, por 'variedad|calidad|bolsa'. En casa no cuenta
//   msg.bag:            la bolsa que has preparado para una cita, { strainId, qualityId, grams }. No ocupa hueco
//   msg.bagHome:        en cooperativo, la que te ha preparado otro jugador (by). Se queda en casa hasta que pases a por ella
//   state.street.dust:  las bolsas de las citas se pesan a mano, con décimas. Aquí queda el pico de cada hierba, de 0,1 a 0,9 g,
//                       por 'variedad|calidad': así los huecos llevan siempre gramos enteros y no se pierde nada

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const PACKS = [1, 5, 10, 20, 50, 100, 1000];
  const KILO = 1000;
  const LOOSE = 200; // Lo que cabe suelto en un hueco
  const PER_SLOT = 20; // Bolsas iguales que caben en un hueco, sin pasar del kilo
  const POCKET = 50; // La bolsa más grande que se saca a la calle
  const ORDER_MINS = 2; // Lo que se tarda en preparar un encargo
  const MOST = 200; // Bolsas de una vez
  const LEAST = 0.5; // Menos que esto no es una bolsa

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const sum = (list) => list.reduce((n, l) => n + l.grams, 0);
  const tenth = (n) => Math.round(n * 10) / 10;
  const nice = (g) => String(tenth(g)).replace('.', ',');
  const weight = (g) => IC.State.formatWeight(g).replace(/(\d)(k?g)$/, '$1 $2');
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const price = (l) => IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);

  const isLab = (s) => IC.State.isContrabandSlot(s);
  const isWeed = (s) => !!s && s.grams > 0 && !isLab(s);
  const keyOf = (l) => `${l.strainId}|${l.qualityId}|${l.pack || 0}`;
  const sameLot = (a, b) => a.strainId === b.strainId && a.qualityId === b.qualityId;
  const capOf = (pack) => (pack ? Math.max(pack, Math.min(KILO, pack * PER_SLOT)) : LOOSE);
  const packName = (pack) => (!pack ? 'suelta' : pack >= KILO ? '1 kg' : `${pack} g`);

  // =========================================================================
  // LOS HUECOS
  // =========================================================================
  // lot: { strainId, qualityId, pack } o { itemId, qualityId }. Primero donde ya hay de lo mismo, luego en los huecos
  // libres y, si no queda ninguno, se apunta fuera de sitio: nunca se pierde nada
  function pour(slots, lot, grams) {
    const cap = lot.itemId ? KILO : capOf(lot.pack);
    const same = lot.itemId
      ? (s) => isLab(s) && s.itemId === lot.itemId && IC.State.gradeOf(s) === (lot.qualityId || 'neutra')
      : (s) => isWeed(s) && keyOf(s) === keyOf(lot);
    let left = grams;
    slots.forEach((s) => {
      if (left <= 0 || !s || !same(s) || s.grams >= cap) return;
      const n = Math.min(left, cap - s.grams);
      s.grams += n;
      left -= n;
    });
    while (left > 0) {
      const n = Math.min(left, cap);
      const one = lot.itemId
        ? { kind: 'contraband', itemId: lot.itemId, qualityId: lot.qualityId || 'neutra', grams: n }
        : { kind: 'weed', strainId: lot.strainId, qualityId: lot.qualityId, pack: lot.pack || 0, grams: n };
      const i = slots.findIndex((s) => !s || !(s.grams > 0));
      if (i < 0) slots.push(one);
      else slots[i] = one;
      left -= n;
    }
  }

  // Saca gramos de una bolsa concreta, empezando por los huecos que menos tienen
  function pull(slots, lot, grams) {
    let left = grams;
    slots
      .map((s, i) => ({ s, i }))
      .filter((x) => isWeed(x.s) && keyOf(x.s) === keyOf(lot))
      .sort((a, b) => a.s.grams - b.s.grams)
      .forEach(({ s, i }) => {
        const n = Math.min(left, s.grams);
        s.grams -= n;
        left -= n;
        if (s.grams <= 0) slots[i] = null;
      });
    return grams - left;
  }

  const used = (slots) => slots.filter((s) => s && s.grams > 0).length;
  const free = (state) => Math.max(0, IC.State.slotCount(state) - used(IC.State.getSlots(state)));
  // Lo que no cabe en ningún hueco. No se pierde, pero hasta que haya sitio no se puede guardar nada más
  const over = (state) => Math.max(0, used(IC.State.getSlots(state)) - IC.State.slotCount(state));
  function room(state) {
    const total = IC.State.slotCount(state);
    const extra = over(state);
    const n = Math.min(total, used(IC.State.getSlots(state)));
    return { used: n, total, over: extra, full: n >= total, text: `${n} de ${total} huecos${extra ? ` y ${extra} ${isOut(state) ? 'sin sitio' : 'por el suelo'}` : ''}` };
  }
  // Los huecos que quedarían ocupados después de este cambio
  function after(state, change) {
    const slots = IC.State.getSlots(state).map((s) => (s ? Object.assign({}, s) : null));
    change(slots);
    return used(slots);
  }
  // ¿Cabe todo? Quien ya iba pasado de huecos puede seguir igual, pero no peor
  const fits = (state, change) => after(state, change) <= Math.max(IC.State.slotCount(state), used(IC.State.getSlots(state)));

  // Los mismos gramos en bolsas grandes, o en chivatos
  function split(grams, sizes) {
    let left = grams;
    const out = [];
    sizes.forEach((p) => {
      const n = Math.floor(left / (p || 1)) * (p || 1);
      if (n > 0) out.push([p, n]);
      left -= n;
    });
    return out;
  }
  const big = (g) => split(g, [1000, 100, 0]);
  const small = (g) => split(g, [50, 20, 10, 5, 1]);
  // Todas las bolsas iguales: 14 g en catorce de 1 g van en un hueco; en una de 10 y cuatro de 1, en dos
  const alike = (g) => [50, 20, 10, 5, 1].filter((p) => g % p === 0 && g / p <= PER_SLOT).map((p) => [[p, g]]);

  // Con local propio lo ordenan los jardineros: todo lo que no llega al kilo se junta en bolsas de 100 g. Si anda justo de
  // sitio (snug), lo que quepa en un hueco se deja suelto
  function tidy(slots, lot, extra, snug) {
    let g = extra;
    slots.forEach((s, i) => {
      if (!isWeed(s) || !sameLot(s, lot) || (s.pack || 0) >= KILO) return;
      g += s.grams;
      slots[i] = null;
    });
    const last = g % KILO;
    (snug && last <= LOOSE ? [[KILO, g - last], [0, last]] : big(g)).forEach(([pack, n]) => n > 0 && pour(slots, Object.assign({}, lot, { pack }), n));
  }

  // =========================================================================
  // QUÉ HAY Y DÓNDE
  // =========================================================================
  const isOut = (state) => !(state.era > 0) && (state.street.location !== 'piso' || !!state.street.travelingTo);

  // Lo que llevan encima los demás jugadores que están en la calle: no está en casa para ti
  function others(state) {
    if (state.street.others) return state.street.others;
    return IC.Coop && IC.Coop.othersCarry ? IC.Coop.othersCarry(state) : {};
  }

  // where: 'out' lo que llevas encima (en casa, lo que tienes a mano), 'home' lo que hay en casa, 'mine' las dos cosas
  function list(state, where) {
    if (where === 'out' && state.era > 0 && (state.street.location !== 'piso' || state.street.travelingTo)) return [];
    const by = {};
    IC.State.getSlots(state).forEach((s) => {
      if (!isWeed(s)) return;
      const k = keyOf(s);
      by[k] = by[k] || { strainId: s.strainId, qualityId: s.qualityId, pack: s.pack || 0, grams: 0 };
      by[k].grams += s.grams;
    });
    const rest = state.era > 0 ? {} : others(state);
    const out = isOut(state);
    const mine = out ? state.street.carry : null;
    return Object.keys(by)
      .map((k) => {
        const l = by[k];
        const avail = Math.max(0, l.grams - (rest[k] || 0));
        const onMe = !out ? 0 : mine ? Math.min(mine[k] || 0, l.grams) : avail;
        const home = !out ? avail : mine ? Math.max(0, avail - onMe) : 0;
        return Object.assign(l, { grams: where === 'home' || !out ? home : where === 'mine' ? home + onMe : onMe });
      })
      .filter((l) => l.grams > 0);
  }
  const ofLot = (state, where, lot) => list(state, where).filter((l) => sameLot(l, lot));

  // Lo mismo, junto por variedad y calidad
  function lots(state, where) {
    const by = {};
    list(state, where).forEach((l) => {
      const k = `${l.strainId}|${l.qualityId}`;
      by[k] = by[k] || { strainId: l.strainId, qualityId: l.qualityId, grams: 0, loose: 0, packs: {} };
      by[k].grams += l.grams;
      if (l.pack) by[k].packs[l.pack] = l.grams / l.pack;
      else by[k].loose = l.grams;
    });
    return Object.values(by).sort((a, b) => price(b) - price(a) || b.grams - a.grams);
  }

  function carryAdd(state, lot, grams) {
    const c = state.street.carry;
    if (!isOut(state) || !c) return; // Sin apuntar nada, va todo encima
    const k = keyOf(lot);
    c[k] = Math.max(0, (c[k] || 0) + grams);
    if (!c[k]) delete c[k];
  }

  // =========================================================================
  // METER Y SACAR
  // =========================================================================
  // how: 'loose' suelta, 'packed' como te la da quien vende al por mayor, 'bags' en chivatos, 'ones' en bolsas de 1 g
  function plans(state, g, how) {
    if (state.era > 0) return [null, 'snug'];
    if (how === 'ones') return [[[1, g]], small(g), ...alike(g)];
    if (how === 'bags') return [small(g), ...alike(g)];
    if (how === 'packed') return [big(g), [[0, g]]];
    return [[[0, g]], big(g)];
  }
  const putter = (lot, g, plan) => (slots) =>
    Array.isArray(plan) ? plan.forEach(([pack, n]) => pour(slots, Object.assign({}, lot, { pack }), n)) : tidy(slots, lot, g, plan === 'snug');

  function canAdd(state, strainId, qualityId, grams, how) {
    const g = Math.max(1, Math.floor(Number(grams) || 1));
    return plans(state, g, how).some((p) => fits(state, putter({ strainId, qualityId }, g, p)));
  }

  // opt.force: entra aunque no quepa     opt.home: va a casa aunque estés en la calle
  function add(state, strainId, qualityId, grams, how, opt) {
    const g = Math.floor(Number(grams) || 0);
    if (g <= 0) return false;
    const o = opt || {};
    const lot = { strainId, qualityId };
    const all = plans(state, g, how);
    let plan = all.find((p) => fits(state, putter(lot, g, p)));
    if (plan === undefined) {
      if (!o.force) return false;
      // En casa, si ya hay un montón de lo mismo, vuelve al montón. Si no cabe de ninguna forma, la que menos ocupe
      const pile = (!isOut(state) || o.home) && state.era === 0 ? [[[0, g]]] : [];
      plan = all
        .concat(pile)
        .map((p) => ({ p, n: after(state, putter(lot, g, p)) }))
        .sort((a, b) => a.n - b.n)[0].p;
    }
    putter(lot, g, plan)(IC.State.getSlots(state));
    if (Array.isArray(plan) && !o.home) plan.forEach(([pack, n]) => carryAdd(state, Object.assign({}, lot, { pack }), n));
    IC.State.syncLegacyInventory(state);
    if (o.force) settle(state);
    return true;
  }

  // Cuando no cabe todo, se junta lo que hay de una misma hierba: en bolsas iguales o, si está en casa y el montón suelto es
  // mayor, con el montón. Lo de casa y lo que llevas encima no se mezclan. Devuelve lo que ha juntado, moviendo lo menos posible
  function squeeze(state) {
    const slots = IC.State.getSlots(state);
    const now = used(slots);
    let best = null;
    const attempt = (lot, from, plan, onMe) => {
      const change = (s) => {
        from.forEach((l) => pull(s, l, l.grams));
        plan.forEach(([pack, n]) => pour(s, Object.assign({}, lot, { pack }), n));
      };
      const g = sum(from);
      if (after(state, change) < now && (!best || g < best.g)) best = { g, lot, plan, change, from: onMe ? from : [] };
    };
    (isOut(state) ? ['home', 'out'] : ['home']).forEach((where) =>
      lots(state, where).forEach((l) => {
        const lot = { strainId: l.strainId, qualityId: l.qualityId };
        if (state.era > 0) {
          const change = (s) => tidy(s, lot, 0, true);
          if (after(state, change) < now && (!best || l.grams < best.g)) best = { g: l.grams, lot, plan: [], change, from: [] };
          return;
        }
        const have = ofLot(state, where, lot).filter((x) => x.pack || where === 'home');
        const groups = have.map((a) => [a]);
        have.forEach((a, i) => have.slice(i + 1).forEach((b) => groups.push([a, b])));
        if (have.length > 2) groups.push(have);
        groups.forEach((from) => {
          const g = sum(from);
          const loose = sum(from.filter((x) => !x.pack));
          alike(g).forEach((plan) => attempt(lot, from, plan, where === 'out'));
          if (loose * 2 >= g) attempt(lot, from, [[0, g]]);
        });
      })
    );
    if (best) {
      best.change(slots);
      best.from.forEach((l) => carryAdd(state, l, -l.grams));
      if (best.from.length) best.plan.forEach(([pack, n]) => carryAdd(state, Object.assign({}, best.lot, { pack }), n));
    }
    return best;
  }
  // Lo que estaba fuera de sitio pasa a los huecos que han quedado libres
  function seat(state) {
    const slots = IC.State.getSlots(state);
    const total = IC.State.slotCount(state);
    for (let i = slots.length - 1; i >= total; i--) {
      if (!slots[i] || !(slots[i].grams > 0)) continue;
      const j = slots.findIndex((s, k) => k < total && (!s || !(s.grams > 0)));
      if (j < 0) return;
      slots[j] = slots[i];
      slots[i] = null;
    }
  }
  function settle(state) {
    const done = [];
    if (IC.State.getSlots(state).length <= IC.State.slotCount(state)) return done;
    for (let i = 0; i < 20 && over(state) > 0; i++) {
      const b = squeeze(state);
      if (!b) break;
      done.push(b);
    }
    seat(state);
    if (!done.length) return done;
    IC.State.syncLegacyInventory(state);
    done.forEach((b) => {
      const p = b.plan[0];
      IC.State.addLog(state, `No cabía todo: has juntado ${strainName(b.lot.strainId)}${p && p[0] ? ` en ${p[1] / p[0]} ${p[1] > p[0] ? 'bolsas' : 'bolsa'} de ${packName(p[0])}` : ''}.`, 'info');
    });
    return done;
  }

  // El pico que queda de esa hierba, en gramos
  const dustOf = (state, strainId, qualityId) => ((state.street.dust || {})[`${strainId}|${qualityId}`] || 0) / 10;
  function setDust(state, strainId, qualityId, tenths) {
    const d = (state.street.dust = state.street.dust || {});
    if (tenths > 0) d[`${strainId}|${qualityId}`] = tenths;
    else delete d[`${strainId}|${qualityId}`];
  }
  // Saca de casa gramos con décimas: tira del pico y, si no llega, abre otro gramo
  function weighOut(state, strainId, qualityId, grams) {
    const t = Math.round(grams * 10);
    const dust = Math.round(dustOf(state, strainId, qualityId) * 10);
    const more = t % 10 > dust ? 1 : 0;
    if (!take(state, strainId, qualityId, Math.floor(t / 10) + more, 'home')) return false;
    setDust(state, strainId, qualityId, dust - (t % 10) + more * 10);
    return true;
  }
  function weighIn(state, strainId, qualityId, grams, how, opt) {
    const t = Math.round(grams * 10) + Math.round(dustOf(state, strainId, qualityId) * 10);
    setDust(state, strainId, qualityId, t % 10);
    if (t >= 10) add(state, strainId, qualityId, Math.floor(t / 10), how, opt);
  }

  // Con qué bolsas salen justo esos gramos: { bolsa: gramos }, o null si no hay forma. bags: todas de la misma hierba
  function combo(bags, grams) {
    const sizes = bags.filter((l) => l.pack > 0 && l.pack <= grams).sort((a, b) => b.pack - a.pack);
    const go = (i, left) => {
      if (!left) return {};
      if (i >= sizes.length) return null;
      const { pack } = sizes[i];
      for (let n = Math.min(Math.floor(left / pack), Math.floor(sizes[i].grams / pack)); n >= 0; n--) {
        const rest = go(i + 1, left - n * pack);
        if (rest) return n ? Object.assign(rest, { [pack]: n * pack }) : rest;
      }
      return null;
    };
    return grams > 0 ? go(0, Math.floor(grams)) : null;
  }

  // Gasta gramos de lo que hay en have: con bolsas justas si salen, y si no, lo suelto y las pequeñas primero. Si hay que
  // abrir una más grande, lo que sobra queda suelto
  function spend(state, have, lot, grams, onMe) {
    const slots = IC.State.getSlots(state);
    let use = onMe ? combo(have, grams) : null;
    let rest = 0;
    if (!use) {
      use = {};
      let left = grams;
      const order = have.slice().sort((a, b) => a.pack - b.pack);
      order.forEach((l) => {
        const unit = l.pack || 1;
        const n = Math.min(l.grams, Math.floor(left / unit) * unit);
        if (n > 0) use[l.pack] = n;
        left -= Math.max(0, n);
      });
      if (left > 0) {
        const o = order.find((l) => l.pack > left && l.grams - (use[l.pack] || 0) >= l.pack);
        if (o) {
          use[o.pack] = (use[o.pack] || 0) + o.pack;
          rest = o.pack - left;
        }
      }
    }
    Object.keys(use).forEach((p) => {
      const one = Object.assign({}, lot, { pack: Number(p) });
      pull(slots, one, use[p]);
      if (onMe) carryAdd(state, one, -use[p]);
    });
    if (rest > 0) {
      (onMe ? [[0, rest]] : big(rest)).forEach(([pack, n]) => {
        const one = Object.assign({}, lot, { pack });
        pour(slots, one, n);
        if (onMe) carryAdd(state, one, n);
      });
    }
  }

  // Quita gramos sin mirar en qué van: primero lo que llevas encima y luego lo de casa
  function take(state, strainId, qualityId, grams, from) {
    let need = Math.floor(Number(grams) || 0);
    if (need <= 0) return true;
    const lot = { strainId, qualityId };
    if (from ? sum(ofLot(state, from, lot)) < need : IC.State.getGramsOf(state, strainId, qualityId) < need) return false;
    (from ? [from] : isOut(state) ? ['out', 'home'] : ['home']).forEach((where) => {
      const have = ofLot(state, where, lot);
      const n = Math.min(need, sum(have));
      if (n > 0) spend(state, have, lot, n, where === 'out' && isOut(state));
      need -= n;
    });
    if (need > 0) {
      // Lo que queda lo lleva otro jugador
      const all = IC.State.getSlots(state).filter((s) => isWeed(s) && sameLot(s, lot)).map((s) => ({ pack: s.pack || 0, grams: s.grams }));
      const by = {};
      all.forEach((l) => (by[l.pack] = (by[l.pack] || 0) + l.grams));
      spend(state, Object.keys(by).map((p) => ({ pack: Number(p), grams: by[p] })), lot, need, false);
    }
    IC.State.syncLegacyInventory(state);
    settle(state); // Si se ha abierto una bolsa, lo que sobra también quiere su sitio
    return true;
  }

  // =========================================================================
  // LOS ENCARGOS: qué llevas ya para cada cita
  // =========================================================================
  const openOrder = (m) => m.kind === 'client_order' && m.status === 'accepted';
  const orders = (state) => (state.phone.messages || []).filter(openOrder).sort((a, b) => (a.meetAtV || 0) - (b.meetAtV || 0));
  const agreedOf = (m) => m.agreed || { strainId: m.requestedStrainId || 'og_kush', qualityId: 'neutra', grams: m.grams || 2, price: m.payout || 6 };

  // how: 'bolsa' ya la has preparado, 'justo' te sale con los chivatos que llevas, 'casa' hay que embolsarla, 'nada' no tienes,
  // 'espera' te la ha hecho otro jugador y está en casa
  function board(state) {
    const pool = list(state, 'out').filter((l) => l.pack && l.pack <= POCKET);
    const mine = list(state, 'mine');
    return orders(state).map((msg) => {
      const a = agreedOf(msg);
      if (msg.bag) return { msg, a, how: 'bolsa', grams: msg.bag.grams };
      if (msg.bagHome) return { msg, a, how: 'espera', grams: msg.bagHome.grams };
      const bags = pool.filter((l) => sameLot(l, a));
      const use = combo(bags, a.grams);
      if (use) {
        bags.forEach((l) => (l.grams -= use[l.pack] || 0));
        return { msg, a, how: 'justo', use, grams: a.grams };
      }
      const have = sum(mine.filter((l) => l.strainId === a.strainId));
      const same = sum(mine.filter((l) => sameLot(l, a)));
      return { msg, a, how: have > 0 ? 'casa' : 'nada', grams: 0, short: Math.max(0, a.grams - Math.max(same, have)) };
    });
  }
  const statusOf = (state, msg) => board(state).find((x) => x.msg.id === msg.id) || null;
  const isReady = (x) => !!x && (x.how === 'bolsa' || x.how === 'justo');

  const atHome = (state) => state.street.location === 'piso' && !state.street.travelingTo;
  const homeName = (state) => (state.era > 0 ? 'el local' : 'tu piso');
  const wait = (state, mins) => IC.State.spend(state, Math.max(1, Math.round(mins)));

  // Devuelve a su sitio lo que había en la bolsa de una cita
  function giveBack(state, msg, how, opt) {
    const b = msg.bag || msg.bagHome;
    const o = Object.assign({ force: true }, msg.bag ? null : { home: true }, opt);
    delete msg.bag;
    delete msg.bagHome;
    if (b && b.grams > 0) weighIn(state, b.strainId, b.qualityId, b.grams, how, o);
  }

  // Al estar en casa coges las bolsas que te ha dejado hechas otro jugador
  function collect(state) {
    if (!atHome(state)) return;
    orders(state).filter((m) => m.bagHome).forEach((m) => {
      const { by, strainId, qualityId, grams } = m.bagHome;
      m.bag = { strainId, qualityId, grams };
      delete m.bagHome;
      IC.Tell.say(state, 'cojo', { who: m.sender, mate: by }, m.id);
    });
  }

  // Pesa la bolsa de una cita. where: 'bag' si ya la tiene quien ha quedado, 'bagHome' si se queda en casa esperando
  function weigh(state, msg, qualityId, grams, where) {
    if (!msg || !openOrder(msg)) return fail('Esa cita ya no está en pie.');
    if (!atHome(state)) return fail(`Las bolsas se preparan en ${homeName(state)}.`);
    const a = agreedOf(msg);
    const q = IC.Catalog.WEED_QUALITIES[qualityId] ? qualityId : a.qualityId;
    const g = Math.max(LEAST, Math.min(a.grams * 2 + 5, tenth(Number(grams) || a.grams)));
    const inBag = msg.bag && msg.bag.qualityId === q ? msg.bag.grams : 0;
    const lot = { strainId: a.strainId, qualityId: q };
    if (tenth(sum(ofLot(state, 'home', lot)) + dustOf(state, a.strainId, q) + inBag) < g) return fail(`No te quedan ${nice(g)} g de ${strainName(a.strainId)}.`);
    if (msg.bag) giveBack(state, msg, 'loose');
    weighOut(state, a.strainId, q, g);
    msg[where] = { strainId: a.strainId, qualityId: q, grams: g };
    wait(state, ORDER_MINS);
    return ok(`Bolsa lista: ${nice(g)} g de ${strainName(a.strainId)} para ${IC.State.firstName(msg.sender)}.`, { bagged: g });
  }

  function prepare(state, msgId, qualityId, grams) {
    collect(state);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    const res = weigh(state, msg, qualityId, grams, 'bag');
    if (res.ok) IC.Tell.say(state, 'bolsa', { who: msg.sender, grams: res.bagged, strain: msg.bag.strainId }, msg.id);
    return res;
  }

  // La bolsa de una cita de otro jugador (owner es su seña del chat). Si está aquí se la das en mano; si no, le espera en casa
  function prepareFor(state, owner, msgId, qualityId, grams) {
    const mate = IC.Coop.mateOf(state, owner);
    const msg = mate && mate.phone.messages.find((m) => m.id === msgId);
    if (!msg) return fail('Esa cita ya no está en pie.');
    if (msg.bag || msg.bagHome) return fail(`La bolsa de ${IC.State.firstName(msg.sender)} ya está hecha.`);
    const where = mate.home ? 'bag' : 'bagHome';
    const res = weigh(state, msg, qualityId, grams, where);
    if (!res.ok) return res;
    if (!mate.home) msg.bagHome.by = IC.Coop.getActorName(state) || IC.Coop.getHostName(state);
    IC.Tell.say(state, 'para', { who: msg.sender, mate: mate.name, grams: res.bagged, strain: msg[where].strainId, pick: mate.home ? '' : 'Pasa por el piso a cogerla.' }, msg.id);
    return res;
  }

  function undo(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || !msg.bag) return fail('Esa bolsa ya no está.');
    if (!atHome(state)) return fail(`Para abrirla tienes que estar en ${homeName(state)}.`);
    if (!canAdd(state, msg.bag.strainId, msg.bag.qualityId, msg.bag.grams, 'loose')) return fail('No te queda hueco para dejarla suelta.');
    giveBack(state, msg, 'loose');
    return ok('');
  }

  // Las bolsas de las citas que se han caído vuelven con las demás, en chivatos para poder venderlas a otro
  function sweep(state) {
    (state.phone.messages || []).forEach((m) => {
      if ((m.bag || m.bagHome) && !openOrder(m)) giveBack(state, m, 'bags');
    });
    collect(state);
    settle(state);
  }
  // Quien se va de la partida deja aquí las bolsas que tuviera hechas
  function release(state, phone) {
    (phone.messages || []).forEach((m) => (m.bag || m.bagHome) && giveBack(state, m, 'bags', { home: true }));
  }
  const bagGrams = (state) => tenth((state.phone.messages || []).reduce((n, m) => n + (m.bag ? m.bag.grams : 0), 0));

  // Lo que le contestas al cerrar un trato
  function promise(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || !openOrder(msg) || msg.promisedBag) return false;
    msg.promisedBag = true;
    const s = statusOf(state, msg);
    msg.chatLog = msg.chatLog || [{ from: 'client', text: msg.text, vMin: msg.vMin || Math.floor(state.worldMinutes) }];
    msg.chatLog.push({ from: 'me', text: IC.Voice.say(null, isReady(s) ? 'yo_justo' : 'yo_casa'), vMin: Math.floor(state.worldMinutes) });
    return true;
  }

  // =========================================================================
  // EMBOLSAR EN CASA
  // =========================================================================
  // Lo que se usa para hacer bolsas: lo suelto, luego se abren las más grandes y, si no llega, las más pequeñas
  function gather(slots, lot, have, pack, need) {
    let left = need;
    let rest = 0;
    const from = (l, n) => {
      pull(slots, Object.assign({}, lot, { pack: l.pack }), n);
      left -= n;
    };
    have.filter((l) => !l.pack).forEach((l) => from(l, Math.min(l.grams, left)));
    have.filter((l) => l.pack > pack).sort((a, b) => a.pack - b.pack).forEach((l) => {
      if (left <= 0) return;
      from(l, Math.min(l.grams, Math.ceil(left / l.pack) * l.pack));
    });
    if (left < 0) rest = -left;
    const less = have.filter((l) => l.pack && l.pack < pack).sort((a, b) => b.pack - a.pack);
    less.forEach((l) => {
      if (left <= 0) return;
      const n = Math.min(l.grams, Math.floor(left / l.pack) * l.pack);
      l.used = n;
      if (n > 0) from(l, n);
    });
    if (left > 0) {
      const o = less.reverse().find((l) => l.pack > left && l.grams - (l.used || 0) >= l.pack);
      if (o) {
        from(o, o.pack);
        rest = -left;
      }
    }
    big(rest).forEach(([p, n]) => pour(slots, Object.assign({}, lot, { pack: p }), n));
  }

  const listing = (x) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} y ${x[x.length - 1]}` : x[0] || '');
  // '1:10;5:2' son diez bolsas de 1 g y dos de 5 g
  const parse = (text) =>
    String(text || '')
      .split(';')
      .map((x) => x.split(':'))
      .map(([p, n]) => ({ pack: Number(p), n: Math.floor(Number(n) || 0) }))
      .filter((x) => PACKS.includes(x.pack) && x.n > 0);

  // Qué pasaría: { need, have, n, slots (huecos que quedarían libres), mins, why }
  function preview(state, strainId, qualityId, text) {
    const lot = { strainId, qualityId };
    const want = parse(text);
    const need = want.reduce((t, x) => t + x.pack * x.n, 0);
    const n = want.reduce((t, x) => t + x.n, 0);
    // De mayor a menor: así al hacer las pequeñas no se abren las que acabas de cerrar
    const change = (slots) => {
      const kept = {}; // Las que ya tenías de los tamaños que haces ahora no se tocan
      const have = () => {
        const by = {};
        slots.forEach((s) => isWeed(s) && sameLot(s, lot) && (by[s.pack || 0] = (by[s.pack || 0] || 0) + s.grams));
        return Object.keys(by)
          .map((p) => ({ pack: Number(p), grams: by[p] - (kept[p] || 0) }))
          .filter((l) => l.grams > 0);
      };
      const others = list(state, 'home').filter((l) => sameLot(l, lot));
      // Lo que lleva encima otro jugador tampoco
      have().forEach((l) => (kept[l.pack] = Math.max(0, l.grams - (others.find((x) => x.pack === l.pack) || { grams: 0 }).grams)));
      want
        .slice()
        .sort((a, b) => b.pack - a.pack)
        .forEach((x) => {
          const mine = have();
          kept[x.pack] = (kept[x.pack] || 0) + (mine.find((l) => l.pack === x.pack) || { grams: 0 }).grams + x.pack * x.n;
          gather(slots, lot, mine.filter((l) => l.pack !== x.pack), x.pack, x.pack * x.n);
          pour(slots, Object.assign({}, lot, { pack: x.pack }), x.pack * x.n);
        });
    };
    const have = sum(ofLot(state, 'home', lot).filter((l) => !want.some((x) => x.pack === l.pack)));
    let why = '';
    let left = free(state);
    if (!atHome(state)) why = `Se embolsa en ${homeName(state)}`;
    else if (!n) why = 'Elige cuántas';
    else if (need > have) why = `Te faltan ${weight(need - have)}`;
    else if (n > MOST) why = 'Demasiadas de una vez';
    else {
      const slots = IC.State.getSlots(state).map((s) => (s ? Object.assign({}, s) : null));
      change(slots);
      left = IC.State.slotCount(state) - used(slots);
      if (!fits(state, change)) why = `No te caben: ${left === -1 ? 'falta un hueco' : `faltan ${-left} huecos`}`;
    }
    return { want, need, have, n, free: left, mins: Math.max(1, Math.ceil(n / 3)), why, change };
  }

  function make(state, strainId, qualityId, text) {
    const p = preview(state, strainId, qualityId, text);
    if (p.why) return fail(`${p.why}.`);
    p.change(IC.State.getSlots(state));
    IC.State.syncLegacyInventory(state);
    state.street.packed = 2; // Ya sabe hacerlos
    wait(state, p.mins);
    const packs = {};
    p.want.forEach((x) => (packs[x.pack] = (packs[x.pack] || 0) + x.n));
    IC.Tell.say(state, 'chivatos', { strain: strainId, packs });
    return ok(`Embolsado: ${listing(p.want.map((x) => `${x.n} de ${packName(x.pack)}`))}.`, { bags: p.n });
  }

  // Abre lo que hay en un hueco: un kilo son diez de 100 g; las grandes, de una en una; las pequeñas, todas a la vez
  function open(state, slotIdx) {
    if (!atHome(state)) return fail(`Para abrirla tienes que estar en ${homeName(state)}.`);
    const s = IC.State.getSlots(state)[Number(slotIdx)];
    if (!isWeed(s) || !s.pack) return fail('Eso ya está suelto.');
    const lot = { strainId: s.strainId, qualityId: s.qualityId, pack: s.pack };
    const here = (ofLot(state, 'home', lot).find((l) => l.pack === s.pack) || { grams: 0 }).grams;
    const g = Math.min(here, s.pack >= POCKET ? s.pack : s.grams);
    if (!g) return fail('Esas bolsas las lleva encima otro.');
    const change = (slots) => {
      pull(slots, lot, g);
      pour(slots, Object.assign({}, lot, { pack: s.pack >= KILO ? 100 : 0 }), g);
    };
    if (!fits(state, change)) return fail('No te queda hueco para dejarla suelta.');
    change(IC.State.getSlots(state));
    IC.State.syncLegacyInventory(state);
    return ok(s.pack >= KILO ? 'Kilo abierto: diez bolsas de 100 g.' : `${weight(g)} sueltos.`);
  }

  // Lo suelto y lo de 100 g, en las bolsas más grandes que salgan
  function packUp(state, strainId, qualityId) {
    if (!atHome(state)) return fail(`Se embolsa en ${homeName(state)}.`);
    const lot = { strainId, qualityId };
    const have = ofLot(state, 'home', lot).filter((l) => !l.pack || l.pack === 100);
    const g = sum(have);
    const loose = sum(have.filter((l) => !l.pack));
    if (loose < 100 && g < KILO) return fail('Aún no llega para una bolsa de 100 g.');
    const change = (slots) => {
      have.forEach((l) => pull(slots, l, l.grams));
      big(g).forEach(([pack, n]) => pour(slots, Object.assign({}, lot, { pack }), n));
    };
    if (!fits(state, change)) return fail('No te queda hueco para las bolsas y lo que sobra.');
    change(IC.State.getSlots(state));
    IC.State.syncLegacyInventory(state);
    wait(state, 5);
    IC.Tell.say(state, 'junto', { strain: strainId });
    return ok(`${strainName(strainId)}: ${listing(big(g).map(([p, n]) => (p ? `${n / p} de ${packName(p)}` : `${n} g sueltos`)))}.`);
  }

  // =========================================================================
  // LA BASURA
  // =========================================================================
  // Todo lo que ocupa hueco se puede tirar. key: 'variedad|calidad|bolsa', o 'lab|cosa|calidad' para lo demás
  const tossKey = (s) => (isLab(s) ? `lab|${s.itemId}|${IC.State.gradeOf(s)}` : keyOf(s));
  // Lo que puedes tirar de ese hueco: en la calle, solo lo que llevas encima
  function tossMax(state, s) {
    if (isLab(s)) return Math.floor(s.grams);
    const mine = list(state, isOut(state) ? 'out' : 'home').find((l) => keyOf(l) === keyOf(s));
    return Math.min(s.grams, mine ? mine.grams : 0);
  }
  // Con quién has quedado para darle de esa, si aún no tiene hecha su bolsa
  function tossNeeds(state, s) {
    const m = !isLab(s) && orders(state).find((x) => !x.bag && !x.bagHome && agreedOf(x).strainId === s.strainId);
    return m ? IC.State.firstName(m.sender) : '';
  }
  function toss(state, key, grams) {
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    if ((state.tutorialStep || 0) < 3) return fail('Primero véndela, que la debes.');
    const slots = IC.State.getSlots(state);
    // Del hueco que menos tiene de los que bastan. Si no basta ninguno, no era lo que enseñaba la pantalla
    const n = Math.floor(Number(grams) || 0);
    const s = slots.filter((x) => x && x.grams >= n && tossKey(x) === key).sort((a, b) => a.grams - b.grams)[0];
    if (!s || n <= 0 || (s.pack && n % s.pack) || n > tossMax(state, s)) return fail('Eso ya no está ahí.');
    const what = `${s.pack ? `${n / s.pack} de ${packName(s.pack)}` : IC.State.formatSlotAmount(Object.assign({}, s, { grams: n }))} de ${isLab(s) ? IC.Catalog.CONTRABAND_CATALOG[s.itemId].name : strainName(s.strainId)}`;
    if (!isLab(s)) carryAdd(state, s, -n);
    s.grams -= n;
    if (s.grams <= 0) slots[slots.indexOf(s)] = null;
    seat(state);
    IC.State.syncLegacyInventory(state);
    IC.State.addLog(state, `Has tirado a la basura ${what}.`, 'info');
    IC.Tell.say(state, 'tiro', { item: what });
    return ok(`A la basura: ${what}.`);
  }

  // =========================================================================
  // SALIR A LA CALLE Y DARLA
  // =========================================================================
  // Al salir de casa: todos los chivatos, o solo lo que necesitas para tus citas
  function leave(state) {
    const st = state.street;
    collect(state);
    st.carry = {};
    if (state.era > 0) return;
    if (st.light) {
      board(state).forEach((x) => {
        if (x.how === 'justo') Object.keys(x.use).forEach((p) => {
          const k = keyOf(Object.assign({}, x.a, { pack: Number(p) }));
          st.carry[k] = (st.carry[k] || 0) + x.use[p];
        });
      });
      return;
    }
    list(state, 'home').forEach((l) => {
      if (l.pack && l.pack <= POCKET) st.carry[keyOf(l)] = l.grams;
    });
  }

  // Lo que le das a alguien. packs: 'bag:1;5:2' (la bolsa preparada y dos de 5 g). Sin decirlo, lo que cuadre con los gramos
  // strainId: si no es la que habéis hablado, se la estás colando
  function hand(state, msg, qualityId, grams, packs, strainId) {
    const a = agreedOf(msg);
    const lot = { strainId: strainId || a.strainId, qualityId };
    const have = ofLot(state, 'out', lot).filter((l) => l.pack && l.pack <= POCKET);
    const bag = msg.bag && msg.bag.strainId === lot.strainId && msg.bag.qualityId === qualityId ? msg.bag : null;
    let use = null;
    let withBag = false;
    if (packs) {
      withBag = !!bag && /(^|;)bag:1/.test(packs);
      use = {};
      parse(packs).forEach((x) => (use[x.pack] = x.pack * x.n));
      if (Object.keys(use).some((p) => use[p] > (have.find((l) => l.pack === Number(p)) || { grams: 0 }).grams)) use = null;
    } else {
      const g = tenth(Number(grams) || (bag ? bag.grams : a.grams));
      withBag = !!bag && bag.grams <= g;
      const rest = tenth(g - (withBag ? bag.grams : 0));
      use = !rest ? {} : Number.isInteger(rest) ? combo(have, rest) : null;
    }
    const total = tenth((use ? Object.values(use).reduce((n, x) => n + x, 0) : 0) + (withBag ? bag.grams : 0));
    if (!use || total < LEAST) return { grams: 0, why: 'Eso no lo llevas embolsado. Se prepara en casa.' };
    return {
      grams: total,
      commit() {
        if (withBag) delete msg.bag;
        const slots = IC.State.getSlots(state);
        Object.keys(use).forEach((p) => {
          const one = Object.assign({}, lot, { pack: Number(p) });
          pull(slots, one, use[p]);
          carryAdd(state, one, -use[p]);
        });
        IC.State.syncLegacyInventory(state);
      },
    };
  }

  // ¿Llevas en bolsas otra variedad que se le pueda colar? Mientras aprendes a vender, no
  const canPass = (state, msg) => (state.tutorialStep || 0) >= 3 && list(state, 'out').some((l) => l.pack && l.pack <= POCKET && l.strainId !== agreedOf(msg).strainId);

  // Vender en la calle a quien pasa: los gramos que salen justos con las bolsas que llevas
  const canHand = (state, strainId, qualityId, g) => !!combo(ofLot(state, 'out', { strainId, qualityId }).filter((l) => l.pack && l.pack <= POCKET), g);
  function amounts(state, lot, from, to) {
    const out = [];
    for (let g = from; g <= to; g++) if (canHand(state, lot.strainId, lot.qualityId, g)) out.push(g);
    return out;
  }

  // Lo que te quitan o tienes que soltar: empieza por lo más barato y, al final, las bolsas de las citas
  function lose(state, grams) {
    let left = Math.min(grams, 1e9);
    lots(state, 'out').sort((a, b) => price(a) - price(b)).forEach((l) => {
      const n = Math.min(left, l.grams);
      if (n > 0 && take(state, l.strainId, l.qualityId, n, 'out')) left -= n;
    });
    (state.phone.messages || []).forEach((m) => {
      if (!m.bag || left <= 0) return;
      const n = Math.min(left, m.bag.grams);
      m.bag.grams = tenth(m.bag.grams - n);
      left -= n;
      if (m.bag.grams <= 0) delete m.bag;
    });
    return tenth(Math.min(grams, 1e9) - left);
  }

  // =========================================================================
  // PASARSE BOLSAS: en cooperativo, cuando dos coincidís en la calle
  // =========================================================================
  // Quien tienes delante. to: su seña del chat. null si ya no está aquí
  function beside(state, to) {
    const mate = isOut(state) && !state.street.travelingTo ? IC.Coop.mateOf(state, to) : null;
    return mate && !mate.at.travelingTo && mate.at.location === state.street.location ? mate : null;
  }
  // use: { bolsa: gramos }, siempre de una misma hierba
  function pass(state, mate, lot, use) {
    mate.at.carry = mate.at.carry || {};
    Object.keys(use).forEach((p) => {
      const one = Object.assign({}, lot, { pack: Number(p) });
      const k = keyOf(one);
      carryAdd(state, one, -use[p]);
      mate.at.carry[k] = (mate.at.carry[k] || 0) + use[p];
    });
  }

  function passBag(state, to, strainId, qualityId, pack) {
    const mate = beside(state, to);
    if (!mate) return fail('Ya no está aquí.');
    const p = Number(pack);
    const lot = { strainId, qualityId };
    if (!ofLot(state, 'out', lot).some((l) => l.pack && l.pack === p && p <= POCKET)) return fail('Esa bolsa ya no la llevas.');
    pass(state, mate, lot, { [p]: p });
    IC.Tell.say(state, 'paso', { mate: mate.name, strain: strainId, grams: p });
    return ok(`Le has pasado ${packName(p)} de ${strainName(strainId)} a ${mate.name}.`);
  }

  // Lo que le falta para una cita suya, si te sale justo con tus bolsas
  function passFor(state, to, msgId) {
    const mate = beside(state, to);
    if (!mate) return fail('Ya no está aquí.');
    const msg = mate.phone.messages.find((m) => m.id === msgId);
    if (!msg || !openOrder(msg)) return fail('Esa cita ya no está en pie.');
    const a = agreedOf(msg);
    const lot = { strainId: a.strainId, qualityId: a.qualityId };
    const use = combo(ofLot(state, 'out', lot).filter((l) => l.pack && l.pack <= POCKET), a.grams);
    if (!use) return fail('No llevas bolsas que sumen justo eso.');
    pass(state, mate, lot, use);
    IC.Tell.say(state, 'paso', { mate: mate.name, strain: a.strainId, grams: a.grams, who: msg.sender }, msg.id);
    return ok(`Le has dado a ${mate.name} lo de ${IC.State.firstName(msg.sender)}.`);
  }

  // =========================================================================
  // PARTIDAS DE ANTES: cada variedad iba en un solo hueco, sin límite
  // =========================================================================
  const phonesOf = (state) => [IC.Coop ? IC.Coop.hostPhoneOf(state) : state.phone].concat(Object.values((state.coop && state.coop.profiles) || {}).map((p) => p.phone));

  // Al montar la banda ya no embolsas tú: las citas que quedan en pie salen con su bolsa hecha
  function readyAll(state) {
    phonesOf(state).forEach((phone) =>
      ((phone && phone.messages) || []).forEach((m) => {
        if (!openOrder(m) || m.bag) return;
        if (m.bagHome) {
          m.bag = m.bagHome;
          delete m.bagHome;
          return;
        }
        const a = agreedOf(m);
        const l = lots(state, 'home').filter((x) => x.strainId === a.strainId).sort((x, y) => (y.qualityId === a.qualityId) - (x.qualityId === a.qualityId))[0];
        const g = l ? Math.min(l.grams, a.grams) : 0;
        if (g > 0 && take(state, l.strainId, l.qualityId, g)) m.bag = { strainId: l.strainId, qualityId: l.qualityId, grams: g };
      })
    );
  }

  function migrate(state) {
    const st = state.street;
    if (st.packed) return;
    const slots = st.slots;
    const weed = {};
    const lab = {};
    slots.forEach((s, i) => {
      if (!s || !(s.grams > 0)) return;
      const k = isLab(s) ? `${s.itemId}|${IC.State.gradeOf(s)}` : `${s.strainId}|${s.qualityId}`;
      const by = isLab(s) ? lab : weed;
      by[k] = by[k] || Object.assign({}, s, { grams: 0 });
      by[k].grams += Math.round(s.grams);
      slots[i] = null;
    });
    // Las citas que ya tenías cerradas salen con su bolsa hecha
    phonesOf(state).forEach((phone) => {
      ((phone && phone.messages) || []).forEach((m) => {
        if (!openOrder(m) || m.bag) return;
        const a = agreedOf(m);
        const l = weed[`${a.strainId}|${a.qualityId}`];
        if (!l || l.grams < a.grams) return;
        l.grams -= a.grams;
        m.bag = { strainId: a.strainId, qualityId: a.qualityId, grams: a.grams };
        m.promisedBag = true;
      });
    });
    Object.values(weed).forEach((l) => big(l.grams).forEach(([pack, n]) => pour(slots, { strainId: l.strainId, qualityId: l.qualityId, pack }, n)));
    Object.values(lab).forEach((l) => pour(slots, { itemId: l.itemId, qualityId: IC.State.gradeOf(l) }, l.grams));
    st.packed = 1;
    // Lo demás se queda en casa, estés donde estés
    [st].concat(Object.values((state.coop && state.coop.profiles) || {})).forEach((p) => {
      delete p.atHome;
      p.carry = {};
    });
    IC.State.syncLegacyInventory(state);
  }

  const signature = (state) => [state.street.carry || 0, state.street.others || 0, (state.phone.messages || []).map((m) => (m.bag ? `${m.id}${m.bag.qualityId}${m.bag.grams}` : m.bagHome ? `${m.id}casa` : '')).join('')];

  IC.Stash = {
    PACKS, POCKET, LOOSE, PER_SLOT, KILO, LEAST, tenth, nice, dustOf, capOf, packName, keyOf, pour, fits, free, used, over, room, settle, big, small, canAdd, add, take, list, lots, combo,
    orders, agreedOf, board, statusOf, isReady, atHome, homeName, prepare, prepareFor, undo, sweep, release, bagGrams, promise, preview, make, open, packUp, tossKey, tossMax, tossNeeds, toss,
    leave, hand, canPass, canHand, amounts, lose, passBag, passFor, readyAll, migrate, signature,
  };
})(window);
