// Imperio Criminal — core/haggle.js
// Los tratos con los proveedores desde que tienes un local. Dices hasta cuánto te gastas y cuántos gramos quieres: con
// eso te da lo mejor de su mesa que te llegue. Luego puedes cerrar así o apretarle: cuanto más aguantas, más gramos por lo
// mismo (o menos dinero), hasta que se planta. Si se planta, pierdes género o pagas más; y si ya le habías sacado mucho,
// no hay trato. Un trato al día con cada uno. Lo que dicen está en data/haggle.js.
//
// street.employers[id].deal = { day: el día del último trato, run, tell: el gesto que le delata, seen: las veces que se lo
//   has visto, n: tratos cerrados, best: lo más que le has sacado, last: el último { grams, money, strainId, qualityId } }
//   run = { id, by: quién negocia, strainId, qualityId, slotId, grams, money, mode: 'grams' | 'money', credit,
//     cut: hasta dónde aguanta (1.3 = un 30 % más), show: [[segundo, gesto]], ts: cuándo empezó }

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.HaggleData;

  const BREAK = 1.6; // Si se planta más allá, no hay trato
  const LESS = 0.78; // Si se planta antes, te quita género...
  const MORE = 1.22; // ...o te sube el precio
  const MOST = 2.6; // Nadie aguanta más
  const FEE = 1.06; // Lo que cuesta que te fíe la mitad
  const STALE = 60; // Segundos de verdad: si te vas a medias, os quedáis con lo hablado

  const ok = (extra) => Object.assign({ ok: true, message: '' }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const today = (state) => IC.State.getVirtualDay(vNow(state));
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const weight = (g) => IC.State.formatWeight(g);
  const labiaOf = (state) => clamp(IC.State.getEffectiveStats(state).labia, 1, 10);

  function ensure(rel) {
    if (!rel.deal || typeof rel.deal !== 'object') rel.deal = { day: -1, run: null, tell: '', seen: 0, n: 0, best: 1 };
    return rel.deal;
  }

  // =========================================================================
  // CUÁNTO CUESTA Y CUÁNTO TE VENDE
  // =========================================================================
  // Lo que rebaja por llevarte más de una vez
  const volume = (g) => clamp(0.6 - 0.1433 * Math.log10(Math.max(20, g) / 20), 0.4, 0.6);
  // Parte del precio de la calle que te cobra
  const share = (state, id, g) => {
    const { rel } = IC.Actions.getDealerState(state, id);
    return volume(g) * IC.Catalog.getTrustTierInfo(rel.trust).priceMult * IC.Supplier.dealOf(state, id) * IC.Road.priceMult(state, id);
  };
  const perOf = (state, id, lot, g) => IC.Catalog.getStreetPricePerGram(lot.strainId, lot.qualityId) * share(state, id, g);
  const priceOf = (state, id, lot, g) => Math.max(5, Math.ceil((perOf(state, id, lot, g) * g) / 5) * 5);

  const leastOf = (state, id) => (IC.Supplier.isBig(state, id) ? 20 : 10);
  // Lo más que te vende de una vez: cuanto más se fía de ti, más
  function mostOf(state, id) {
    const { rel } = IC.Actions.getDealerState(state, id);
    const n = (IC.Supplier.isBig(state, id) ? 120 + 3.8 * rel.trust : 40 + 0.8 * rel.trust) * (IC.SupplierData.GROWTH[state.era] || 1);
    return Math.round(n / 10) * 10;
  }
  // Lo más que te adelanta: bastante más que cuando empezabas. Con una deuda pendiente, nada
  function creditOf(state, id) {
    const { rel } = IC.Actions.getDealerState(state, id);
    if (rel.debt > 0 || IC.Catalog.getTrustTierInfo(rel.trust).tier < 1) return 0;
    const k = (IC.Supplier.isBig(state, id) ? 1.6 : 2) * (IC.SupplierData.GROWTH[state.era] || 1);
    return Math.floor((IC.Actions.getCreditLimit(state, id) * k) / FEE / 5) * 5;
  }

  // Por qué hoy no puedes negociar con alguien. '' = puedes
  function stop(state, id) {
    const { def, rel } = IC.Actions.getDealerState(state, id);
    const d = ensure(rel);
    if (!(state.era > 0)) return 'Necesitas un local para tratos así.';
    if (state.respect < def.minRespect) return `Necesitas ${def.minRespect} de respeto para tratar con ${def.dealerName}.`;
    if (rel.meet) return `Primero preséntate a ${def.dealerName}.`;
    if (IC.Road.closed(state, def.id)) return `${def.dealerName} ya no te vende nada.`;
    if (d.run && d.run.by !== IC.Coop.getActorId()) return `${nameOf(state, d.run.by)} está negociando ahora mismo.`;
    if (d.day === today(state)) return d.last ? D.TODAY[def.id] : D.SULK;
    return '';
  }
  const nameOf = (state, by) => ((state.coop && state.coop.profiles && state.coop.profiles[by]) || { name: IC.Coop.getHostName(state) }).name;

  // Lo que tiene en la mesa, de lo más caro a lo más barato, y si te llega con lo que pones
  const onSale = (state, id) => (IC.Actions.getDealerState(state, id).rel.stock || []).filter((l) => l.stockGrams >= leastOf(state, id));
  function offers(state, id, money, grams) {
    return onSale(state, id)
      .map((lot) => {
        const price = priceOf(state, id, lot, grams);
        const short = lot.stockGrams < grams;
        return { lot, per: perOf(state, id, lot, grams), price, ok: !short && price <= money, short, miss: Math.max(0, price - money) };
      })
      .sort((a, b) => b.per - a.per);
  }

  // Lo que hace falta para sentarse a hablar. money es lo más que pagarías: paga lo que pida. Si falta algo, { why }
  function terms(state, id, slotId, money, grams, credit) {
    const why = stop(state, id);
    if (why) return { why };
    const { def, rel } = IC.Actions.getDealerState(state, id);
    if (ensure(rel).run) return { why: 'Ya estáis en ello.' };
    const lot = (rel.stock || []).find((l) => l.slotId === slotId && l.stockGrams > 0);
    const g = Math.floor(Number(grams) || 0);
    const m = Math.floor(Number(money) || 0);
    if (!lot) return { why: 'Se lo acaba de llevar otro.' };
    if (g < leastOf(state, id)) return { why: `${def.dealerName} no vende menos de ${leastOf(state, id)} g.` };
    if (g > mostOf(state, id)) return { why: `De momento no te vende más de ${weight(mostOf(state, id))} de una vez.` };
    if (g > lot.stockGrams) return { why: `Solo le quedan ${weight(lot.stockGrams)}.` };
    const price = priceOf(state, id, lot, g);
    if (m < price) return { why: `Por eso pide ${euros(price)}.` };
    const half = credit ? Math.floor(price / 2) : 0;
    if (half > creditOf(state, id)) return { why: `${def.dealerName} no te fía tanto.` };
    if (state.cash < price - half) return { why: `Te faltan ${euros(price - half - state.cash)}.` };
    if (!IC.State.canFitInventoryLot(state, lot.strainId, lot.qualityId, g, 'packed')) return { why: IC.State.noRoom(state) };
    return { def, rel, lot, grams: g, money: price, credit: !!credit };
  }

  // =========================================================================
  // APRETARLE: lo que le llevas sacado crece cada vez más deprisa
  // =========================================================================
  const gainAt = (secs) => 1 + 0.022 * Math.pow(Math.max(0, secs), 1.5);
  const timeAt = (x) => Math.pow(Math.max(0, x - 1) / 0.022, 1 / 1.5);

  // Hasta dónde aguanta: su carácter, lo que se fía de ti y tu labia
  const nerveOf = (state, t) => clamp(D.WHO[t.def.id].nerve + t.rel.trust * 0.0016 + (labiaOf(state) - 3) * 0.018, 0.2, 0.85);

  // Los gestos que hace mientras tanto. Antes de plantarse casi siempre se le escapa el suyo
  function gestures(state, t, secs) {
    const all = D.WHO[t.def.id].tells;
    const d = ensure(t.rel);
    if (!all.some((g) => g.id === d.tell)) d.tell = pick(all).id;
    const his = all.findIndex((g) => g.id === d.tell);
    const skill = labiaOf(state) - 3;
    const at = secs - clamp(0.95 + skill * 0.06 + t.rel.trust * 0.0025, 0.9, 1.65);
    const warns = at > 0.7 && Math.random() < clamp(0.74 + t.rel.trust * 0.0012 + skill * 0.015, 0.7, 0.95);
    const until = (warns ? at : secs) - 0.55;
    const list = [];
    let last = -1;
    for (let s = 0.9 + Math.random() * 0.8; s < until; s += 1.3 + Math.random() * 1.1) {
      last = pick(all.map((_, i) => i).filter((i) => i !== his && i !== last));
      list.push([Math.round(s * 100) / 100, last]);
    }
    if (warns) list.push([Math.round(at * 100) / 100, his]);
    return list;
  }

  function start(state, id, slotId, money, grams, mode, credit) {
    const t = terms(state, id, slotId, money, grams, credit);
    if (t.why) return fail(t.why);
    if (mode !== 'grams' && mode !== 'money') return fail('Eso no se lo puedes pedir.');
    const cut = Math.min(MOST, 1.05 - nerveOf(state, t) * Math.log(1 - Math.random()));
    t.rel.deal.run = {
      id: `t${vNow(state)}_${Math.floor(Math.random() * 1e6)}`, by: IC.Coop.getActorId(), slotId: t.lot.slotId, strainId: t.lot.strainId, qualityId: t.lot.qualityId,
      grams: t.grams, money: t.money, mode, credit: t.credit, cut: Math.round(cut * 1000) / 1000, show: gestures(state, t, timeAt(cut)), ts: IC.State.nowSec(),
    };
    IC.State.saveState(state);
    return ok({ dealerId: t.def.id, run: t.rel.deal.run, say: pick(D.WHO[t.def.id].push) });
  }

  // =========================================================================
  // CERRAR
  // =========================================================================
  // Se hace el cambio. Si entre medias te has quedado sin dinero, te da lo que puedas pagar
  function settle(state, def, rel, o, grams, money) {
    let owe = o.credit ? Math.floor(money / 2) : 0;
    let now = money - owe;
    let g = grams;
    if (state.cash < now) {
      const k = Math.max(0, state.cash) / now;
      g = Math.floor(g * k);
      owe = Math.round(owe * k);
      now = Math.floor(Math.max(0, state.cash));
    }
    if (g < 1 || !IC.State.addInventoryLot(state, o.strainId, o.qualityId, g, 'packed', { force: true })) return null;
    state.cash -= now;
    let due = '';
    if (owe > 0) {
      const v = vNow(state);
      owe = Math.round(owe * FEE);
      rel.debt = (rel.debt || 0) + owe;
      rel.debtDueAtV = v + IC.Catalog.getTrustTierInfo(rel.trust).creditHours * 60;
      rel.debtOverdueNotified = false;
      due = `Día ${IC.State.getVirtualDay(rel.debtDueAtV)} a las ${IC.State.formatVirtualHM(rel.debtDueAtV)}`;
    }
    // De la mesa sale lo acordado; lo que le has sacado de más lo pone él
    const lot = rel.stock.find((l) => l.slotId === o.slotId);
    if (lot) {
      lot.stockGrams -= Math.min(lot.stockGrams, o.grams);
      if (lot.stockGrams < leastOf(state, def.id)) lot.stockGrams = 0;
      IC.Supplier.clear(state, def, rel);
    }
    state.street.activeEmployer = def.id;
    rel.deals = (rel.deals || 0) + 1;
    return { grams: g, money: now + owe, owe, due };
  }

  // Cuánto se fía más de ti: según el tamaño del trato y lo que le hayas apretado
  function thanks(state, def, rel, o, x) {
    const size = Math.min(4, (o.grams / mostOf(state, def.id)) * 4);
    return Math.round(clamp(4 + size - (x >= BREAK ? 5 : x > 1.35 ? 3 : 0), 0, 9));
  }

  function shake(state, def, rel, o, grams, money, x, say, mood) {
    const plus = thanks(state, def, rel, o, x);
    const done = settle(state, def, rel, o, grams, money);
    const d = ensure(rel);
    d.day = today(state);
    d.last = done && { grams: done.grams, money: done.money, strainId: o.strainId, qualityId: o.qualityId };
    if (!done) return null;
    d.n += 1;
    d.best = Math.max(d.best || 1, Math.round(x * 100) / 100);
    rel.trust = clamp((rel.trust || 0) + (x < 1 ? -2 : plus), 0, 100);
    rel.lastMood = mood;
    rel.lastDialogue = say;
    const what = `${weight(done.grams)} de ${IC.Catalog.WEED_STRAINS[o.strainId].name} (${IC.Catalog.WEED_QUALITIES[o.qualityId].name})`;
    IC.State.addLog(state, `Trato con ${def.dealerName}: ${what} por ${euros(done.money)}${done.owe ? `, la mitad fiada hasta el ${done.due}` : ''}.`, 'success');
    IC.Tell.say(state, done.owe ? 'medias' : 'compra', { dealer: def.dealerName, strain: o.strainId, quality: o.qualityId, grams: done.grams, cash: done.money - done.owe, owe: done.owe ? rel.debt : 0, due: done.owe ? rel.debtDueAtV : 0 });
    return Object.assign(done, { trust: x < 1 ? -2 : plus });
  }

  // Sin apretar: lo que has dicho y ya está
  function deal(state, id, slotId, money, grams, credit) {
    const t = terms(state, id, slotId, money, grams, credit);
    if (t.why) return fail(t.why);
    const o = { slotId: t.lot.slotId, strainId: t.lot.strainId, qualityId: t.lot.qualityId, grams: t.grams, credit: t.credit };
    const say = pick(D.WHO[t.def.id].base);
    const res = shake(state, t.def, t.rel, o, t.grams, t.money, 1, say, 'happy');
    if (!res) return fail('Se ha torcido y no hay trato.');
    IC.Skills.practice(state, 'labia', 0.06);
    IC.State.saveState(state);
    return ok(Object.assign({ dealerId: t.def.id, kind: 'base', say }, res, { message: `${weight(res.grams)} de ${IC.Catalog.WEED_STRAINS[o.strainId].name} por ${euros(res.money)}.` }));
  }

  // Los que hace falta verle el gesto para calarle. Con labia, menos
  const needOf = (state) => (labiaOf(state) >= 6 ? 2 : 3);
  const tellOf = (def, rel) => (D.WHO[def.id].tells.find((g) => g.id === ensure(rel).tell) || { text: '' }).text;

  // secs: cuánto has aguantado antes de cerrar
  function conclude(state, def, rel, secs) {
    const w = D.WHO[def.id];
    const d = ensure(rel);
    const run = d.run;
    d.run = null;
    const cutAt = timeAt(run.cut);
    const planted = secs >= cutAt - 0.001;
    const x = planted ? run.cut : gainAt(secs);
    const his = w.tells.findIndex((g) => g.id === d.tell);
    const saw = run.show.some(([s, i]) => i === his && s <= secs - 0.1);
    const before = d.seen >= needOf(state);
    if (saw) d.seen += 1;
    const byGrams = run.mode === 'grams';
    const res = {
      x: Math.round(x * 1000) / 1000, mode: run.mode, asked: { grams: run.grams, money: run.money },
      far: byGrams ? Math.round(run.grams * run.cut) : Math.round(run.money / run.cut),
      tell: saw ? tellOf(def, rel) : '', learnt: !before && d.seen >= needOf(state), left: Math.max(0, needOf(state) - d.seen),
    };
    if (planted && run.cut >= BREAK) {
      d.day = today(state);
      d.last = null;
      rel.trust = clamp((rel.trust || 0) - 6, 0, 100);
      rel.lastMood = 'angry';
      rel.lastDialogue = pick(w.broke);
      IC.State.addLog(state, `${def.dealerName} se harta de ti y rompe el trato.`, 'warning');
      IC.Tell.say(state, 'roto', { dealer: def.dealerName });
      return Object.assign(res, { kind: 'broke', say: rel.lastDialogue, trust: -6, grams: 0, money: 0 });
    }
    const grams = byGrams ? Math.round(run.grams * (planted ? LESS : x)) : run.grams;
    const money = byGrams ? run.money : Math.max(1, Math.round(run.money * (planted ? MORE : 1 / x)));
    const say = pick(planted ? (byGrams ? w.less : w.more) : x > 1.35 ? w.tight : x > 1.03 ? w.won : w.base);
    const done = shake(state, def, rel, run, grams, money, planted ? 0.9 : x, say, planted ? 'suspicious' : x > 1.35 ? 'suspicious' : 'happy');
    if (!done) return Object.assign(res, { kind: 'none', say, trust: 0, grams: 0, money: 0 });
    return Object.assign(res, done, { kind: planted ? (byGrams ? 'less' : 'more') : x > 1.003 ? 'won' : 'base', say });
  }

  function finish(state, id, runId, ms) {
    const { def, rel } = IC.Actions.getDealerState(state, id);
    const run = ensure(rel).run;
    if (!run || run.id !== runId || run.by !== IC.Coop.getActorId()) return fail('Ese trato ya está cerrado.');
    const res = conclude(state, def, rel, Math.max(0, Number(ms) || 0) / 1000);
    IC.Skills.practice(state, 'labia', res.x > 1.1 ? 0.18 : 0.08);
    IC.State.saveState(state);
    return ok(Object.assign({ dealerId: def.id }, res));
  }

  // Quien se fue a medias se queda con lo que habíais hablado
  function tick(state) {
    if (!(state.era > 0)) return;
    const now = IC.State.nowSec();
    IC.Supplier.list(state).forEach((def) => {
      const rel = state.street.employers[def.id];
      if (rel.deal && rel.deal.run && Math.abs(now - rel.deal.run.ts) > STALE) IC.Books.as(state, 'genero', () => conclude(state, def, rel, 0));
    });
  }

  // Lo que la ventana necesita saber
  function view(state, id) {
    const { def, rel } = IC.Actions.getDealerState(state, id);
    const d = ensure(rel);
    const need = needOf(state);
    return {
      stop: stop(state, id), done: d.day === today(state), least: leastOf(state, id), most: mostOf(state, id),
      credit: creditOf(state, id), hours: IC.Catalog.getTrustTierInfo(rel.trust).creditHours,
      knows: d.seen >= need ? tellOf(def, rel) : '', n: d.n, last: d.last || null,
      run: d.run && d.run.by === IC.Coop.getActorId() ? d.run : null,
    };
  }

  // Lo que se ve en las tarjetas de la sección Comprar: lo que queda en cada mesa y con quién has cerrado hoy
  const signature = (state) =>
    IC.Supplier.list(state)
      .map((x) => {
        const { deal: d, stock, trust, debt } = state.street.employers[x.id];
        return [d && d.day === today(state) ? 1 : 0, d && d.run ? d.run.by : '', trust, debt, (stock || []).reduce((n, l) => n + l.stockGrams, 0)];
      })
      .join('|');

  IC.Haggle = {
    BREAK, LESS, MORE, FEE,
    share, priceOf, perOf, leastOf, mostOf, creditOf, stop, onSale, offers, gainAt, timeAt, nerveOf,
    deal, start, finish, tick, view, signature,
    _test: { ensure, terms, conclude, gestures },
  };
})(window);
