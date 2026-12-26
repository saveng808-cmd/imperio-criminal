// Imperio Criminal — core/supplier.js
// El género de los proveedores. No eres su único cliente: a cada hora se llevan algo otros y lo que se acaba
// desaparece de la mesa. Cada mañana traen variedades nuevas; lo de hace dos días pasa atrás, y de ahí sale lo que
// te enseñan si preguntas «¿tienes algo más?». Si no tienen lo que buscas, intentan traértelo al día siguiente.
// Los pequeños traen poco cada día; con tu propio local traen más y tardan más en reponer. Quien se fía de ti del todo
// te presenta a su jefe, que mueve otras cantidades. Quiénes son y lo que dicen está en data/suppliers.js.
//
// street.employers[id]: stock = la mesa [{ slotId, strainId, qualityId, stockGrams, from, inV, pull, forYou, old }]
//   rest = lo que queda atrás [{ strainId, qualityId, grams, inV }]   gone = lo que se han llevado otros [{ strainId, v }]
//   seen = lo último que ha traído   wish = lo que le has encargado   atV = hasta cuándo está hecha la cuenta
//   fullV = cuándo se fio de ti del todo   told = ya te ha dicho que necesitas un local   rank = 2 si lleva el almacén
//   de su jefe   metV = cuándo os presentaron   meet = aún no le has dicho ni hola   out = ya no está en el negocio

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.SupplierData;
  const { TALK, REMARK, SHY } = D;

  const MAX_LOTS = 3; // Lo más que saca en un día sin pedirle nada concreto
  const FADE = [1, 0.7, 0.5]; // Cada vez que insistes queda menos
  const DAY = 1440;
  const OPENS = 9 * 60; // A esta hora llega lo nuevo
  const TABLE_LIFE = 2 * DAY; // Lo que lleva una variedad en la mesa antes de pasar atrás
  const BACK_LIFE = 6 * DAY; // Pasado ese tiempo, lo de atrás ya no existe
  const KEEP_ALL = 6; // Lo más que guarda atrás
  const RUSH = { mala: 0.8, neutra: 1, buena: 1.15, excelente: 1.3 }; // Lo bueno vuela
  const SHY_TRUST = 30; // Por debajo aún no te lo enseña todo
  const FULL = 100; // Con esta confianza te presenta a quien manda más

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const nameOf = (id) => IC.Catalog.WEED_STRAINS[id].name;
  const today = (state) => IC.State.getVirtualDay(Math.floor(state.worldMinutes || 570));
  const names = (ids) => ids.map(nameOf).join(', ').replace(/, ([^,]*)$/, ' y $1');
  const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const onTable = (rel, strainId) => (rel.stock || []).find((s) => s.strainId === strainId && s.stockGrams > 0);

  // =========================================================================
  // QUIÉNES SON: a los de siempre los conoces desde el principio; a sus jefes te los tienen que presentar
  // =========================================================================
  const defs = () => Object.values(IC.Catalog.STREET_EMPLOYERS);
  const relOf = (state, id) => state.street.employers[id];
  const known = (state, id) => !!relOf(state, id) && !relOf(state, id).out;
  const list = (state) => defs().filter((d) => known(state, d.id));
  const bossOf = (def) => (def.next ? IC.Catalog.STREET_EMPLOYERS[def.next] : null);
  const titleOf = (state, def) => ((relOf(state, def.id) || {}).rank === 2 ? D.HEIR.title : def.dealerTitle || def.name);
  // Lo que cambia para quien se ha quedado con el almacén de su jefe
  const stockOf = (def, rel) => (rel && rel.rank === 2 ? bossOf(def) : def);
  const isBig = (state, id) => {
    const def = IC.Catalog.STREET_EMPLOYERS[id];
    return !!def && stockOf(def, relOf(state, id)).tier === 2;
  };
  // Comprar a lo grande sale más barato
  const dealOf = (state, id) => {
    const def = IC.Catalog.STREET_EMPLOYERS[id];
    return (def && stockOf(def, relOf(state, id)).deal) || 1;
  };

  // Cuánto trae de cada variedad y cada cuántos días
  function sizeOf(state, def) {
    const set = D.SIZES[stockOf(def, relOf(state, def.id)).id];
    const [min, max, top, days] = (state.era > 0 ? set[1] : set[0]) || set[1];
    const k = D.GROWTH[state.era] || 1;
    return { min: Math.round(min * k), max: Math.round(max * k), top: Math.round(top * k), days };
  }

  // Lo que ya le has preguntado hoy
  const asked = (state, rel) => (rel.back && rel.back.day === today(state) ? rel.back : { day: today(state), lots: 0, done: false });

  function chanceOf(def, rel, extra) {
    return Math.min(0.95, (def.backroomChance || 0.5) + (rel.trust || 0) / 220 + extra);
  }

  // Tu pregunta se guarda con su respuesta: en cuanto diga otra cosa, deja de enseñarse
  function say(rel, question, answer, mood) {
    rel.lastMood = mood;
    rel.lastDialogue = answer;
    rel.lastAsk = { q: question, a: answer };
  }

  // =========================================================================
  // LA MESA: lo que llega, lo que se llevan otros y lo que pasa atrás
  // =========================================================================
  let serial = 0;
  function lot(def, strainId, qualityId, grams, v) {
    const pull = (0.6 + Math.random() * 0.9) * (RUSH[qualityId] || 1);
    serial += 1;
    return { slotId: `${def.id}_${strainId}_${qualityId}_${v}_${serial}_${between(100, 999)}`, strainId, qualityId, stockGrams: grams, from: grams, inV: v, pull: Number(pull.toFixed(2)) };
  }

  function rollQuality(def, rel) {
    const weights = Object.assign({}, stockOf(def, rel).qualityWeights);
    if ((rel.trust || 0) >= 55) {
      weights.buena = (weights.buena || 0.2) + 0.15;
      weights.excelente = (weights.excelente || 0.05) + 0.08;
    }
    return IC.State.rollWeightedQuality(weights);
  }

  // Cuanto más se fía de ti, más cantidad trae
  function load(state, def, rel) {
    const s = sizeOf(state, def);
    return Math.min(s.top, Math.round(between(s.min, s.max) * (1 + (rel.trust || 0) / 160)));
  }

  // Algo que no tenga ya ni haya traído hace poco
  function novelty(def, rel) {
    const pool = IC.State.getEmployerStrainPool(def).filter((id) => !onTable(rel, id));
    const has = (id) => rel.seen.includes(id) || rel.rest.some((r) => r.strainId === id);
    const unseen = pool.filter((id) => !has(id));
    return pick(unseen.length ? unseen : pool);
  }

  const nextOpening = (v) => (Math.floor((v - OPENS) / DAY) + 1) * DAY + OPENS;
  const nextLoad = (v, days) => nextOpening(v) + (days - 1) * DAY;

  // Quien trae cada día, si se queda sin nada, no espera a mañana. Quien trae mucho de una vez, sí
  function hurry(state, def, rel, v) {
    if (rel.stock.length === 0 && sizeOf(state, def).days === 1) rel.nextRestockV = Math.min(rel.nextRestockV, Math.ceil((v + 360) / 60) * 60);
  }

  // Quita de la mesa lo que se ha acabado
  function clear(state, def, rel) {
    rel.stock = rel.stock.filter((l) => l.stockGrams > 0);
    hurry(state, def, rel, Math.floor(state.worldMinutes || 570));
  }

  const backLife = (days) => Math.max(BACK_LIFE, 2 * days * DAY);
  function putAway(rel, l, v, days) {
    const grams = l.old || v - l.inV >= backLife(days) ? 0 : Math.round(l.stockGrams * (0.35 + Math.random() * 0.35));
    if (grams >= 3) rel.rest.push({ strainId: l.strainId, qualityId: l.qualityId, grams, inV: l.inV });
    else rel.gone.push({ strainId: l.strainId, v });
  }

  // Quien trae mucho trae de varias calidades, para que haya donde elegir
  const LEVELS = ['mala', 'neutra', 'buena', 'excelente'];
  function mix(rel, v) {
    const fresh = rel.stock.filter((l) => l.inV === v);
    if (fresh.length < 2 || fresh.some((l) => l.qualityId !== fresh[0].qualityId)) return;
    const i = LEVELS.indexOf(fresh[0].qualityId);
    fresh[1].qualityId = LEVELS[i < 3 ? i + 1 : i - 1];
  }

  // Llega lo del día
  function deliver(state, def, rel, v, quiet) {
    const { days } = sizeOf(state, def);
    const life = Math.max(TABLE_LIFE, days * DAY);
    rel.rest = rel.rest
      .filter((r) => v - r.inV < backLife(days) && Math.random() > 0.2)
      .map((r) => Object.assign(r, { grams: Math.round(r.grams * 0.8) }))
      .filter((r) => r.grams >= 3);
    const stay = [];
    rel.stock.forEach((l) => (v - l.inV >= life || l.stockGrams < 4 ? putAway(rel, l, v, days) : stay.push(l)));
    rel.stock = stay;
    rel.rest = rel.rest.slice(-KEEP_ALL);

    const news = [];
    let saved = '';
    let missed = '';
    const bring = (strainId, more) => {
      rel.stock.push(Object.assign(lot(def, strainId, rollQuality(def, rel), load(state, def, rel), v), more));
      rel.seen = rel.seen.filter((id) => id !== strainId).concat(strainId).slice(-12);
      news.push(strainId);
    };
    rel.wish.forEach((id) => {
      if (onTable(rel, id)) return;
      const his = IC.State.getEmployerStrainPool(def).includes(id) ? 1 : 0.6; // Lo que no suele llevar cuesta más
      if (Math.random() < Math.min(0.95, 0.6 + (rel.trust || 0) / 280) * his) {
        saved = id;
        bring(id, { forYou: true });
      } else missed = id;
    });
    rel.wish = [];
    const more = (rel.trust || 0) / 160;
    const size = Math.random() < 0.1 - more / 10 ? 2 : 3 + (Math.random() < 0.3 + more ? 1 : 0) + (Math.random() < more ? 1 : 0);
    for (let n = Math.max(news.length ? 0 : 1, size - rel.stock.length); n > 0; n -= 1) bring(novelty(def, rel));
    if (days > 1) mix(rel, v);

    if (!rel.meet && !rel.debtOverdueNotified && !IC.Road.closed(state, def.id)) {
      const talk = TALK[def.id];
      rel.lastMood = saved ? 'happy' : 'neutral';
      rel.lastDialogue = saved ? pick(talk.saved).replace('{s}', nameOf(saved)) : missed ? pick(talk.sorry).replace('{s}', nameOf(missed)) : pick(talk.fresh).replace('{s}', names(news));
      if (!quiet && state.respect >= def.minRespect && (state.era === 0 || days > 3)) {
        IC.State.addLog(state, `📦 ${def.dealerName} trae género nuevo: ${names(news)}.${saved ? ` Te guarda la ${nameOf(saved)}.` : ''}`, 'info');
      }
    }
  }

  // Una hora de ventas a otra gente. De día y hasta la una de la madrugada
  function others(state, def, rel, v) {
    const hour = Math.floor(v / 60) % 24;
    if (hour > 1 && hour < 10) return;
    if (rel.deal && rel.deal.run) return; // Mientras negociáis no atiende a nadie más
    const s = sizeOf(state, def);
    const most = Math.max(2, Math.round((s.min + s.max) / 11));
    rel.stock.forEach((l) => {
      if (l.forYou && v - l.inV < DAY) return;
      if (Math.random() > (0.3 * l.pull) / s.days) return;
      // Si no vuelve a traer en días, los demás no se lo llevan todo: algo queda siempre para ti
      const floor = s.days > 1 ? Math.min(l.stockGrams, Math.round(l.from * 0.35)) : 0;
      l.stockGrams = Math.max(floor, l.stockGrams - between(1, most));
      if (l.stockGrams <= 0) rel.gone.push({ strainId: l.strainId, v });
    });
    rel.stock = rel.stock.filter((l) => l.stockGrams > 0);
    hurry(state, def, rel, v);
  }

  // Lo de una partida nueva o de antes de que hubiera más compradores
  function ensure(state, def) {
    const rel = state.street.employers[def.id];
    const v = Math.floor(state.worldMinutes || 570);
    if (!Array.isArray(rel.stock)) rel.stock = [];
    const before = !Array.isArray(rel.rest);
    ['rest', 'gone', 'seen', 'wish'].forEach((k) => {
      if (!Array.isArray(rel[k])) rel[k] = [];
    });
    const { days } = sizeOf(state, def);
    if (typeof rel.nextRestockV !== 'number' || rel.nextRestockV > v + (days + 1) * DAY) rel.nextRestockV = nextOpening(v);
    rel.nextRestockV = Math.ceil(rel.nextRestockV / 60) * 60;
    if (typeof rel.atV !== 'number' || rel.atV > v) rel.atV = Math.min(v, rel.nextRestockV - 1);
    if (!rel.seen.length) rel.seen = rel.stock.map((l) => l.strainId);
    rel.stock.forEach((l) => {
      if (typeof l.inV === 'number') return;
      Object.assign(l, lot(def, l.strainId, l.qualityId, l.stockGrams, v), { slotId: l.slotId });
      if (before && (state.tutorialStep || 0) >= 3) l.inV = v - TABLE_LIFE;
    });
    // Una partida ya empezada se pone al día de golpe: lo de siempre pasa atrás y entra género nuevo
    if (before && (state.tutorialStep || 0) >= 3) deliver(state, def, rel, v, true);
    return rel;
  }

  function tick(state, summary) {
    if (!state.street || !state.street.employers) return;
    const v = Math.floor(state.worldMinutes || 570);
    // Mientras te atiende a ti, los demás esperan
    const here = state.era === 0 && state.street.location === 'trastero' && !state.street.travelingTo;
    list(state).forEach((def) => {
      const rel = ensure(state, def);
      const { days } = sizeOf(state, def);
      hurry(state, def, rel, v);
      const until = !here ? v : v >= rel.nextRestockV ? rel.nextRestockV : rel.atV;
      const learning = (state.tutorialStep || 0) < 3; // En los primeros pasos no se mueve nada
      for (let h = (Math.floor(Math.max(rel.atV, until - 6 * DAY) / 60) + 1) * 60; h <= until; h += 60) {
        if (!learning) others(state, def, rel, h);
        if (h >= rel.nextRestockV) {
          rel.nextRestockV = nextLoad(h, days);
          deliver(state, def, rel, h, v - h > DAY);
        }
      }
      rel.atV = until;
      rel.gone = rel.gone.filter((g) => v - g.v < DAY).slice(-8);
    });
    if (IC.Coop && IC.Coop.isActingAsGuest()) return;
    IC.Haggle.tick(state);
    inherit(state, v, summary);
    introductions(state, v, summary);
  }

  // =========================================================================
  // QUIÉN TE PRESENTA A QUIÉN
  // =========================================================================
  // Os lo escribe a todos los que estéis jugando
  const write = (state, def, lines, summary, extra) =>
    IC.Pirri.post(state, lines, summary, Object.assign({ kind: 'boss_note' }, extra), null, { id: def.id, name: def.dealerName, tag: 'Proveedor' });

  // Se fía de ti del todo, pero sus jefes no tratan con quien no tiene un local. El Tuerto, sí
  const needsPlace = (state, def) => state.era === 0 && def.id !== 'tuerto';

  function introductions(state, v, summary) {
    const hour = (v % DAY) / 60;
    list(state).forEach((def) => {
      const rel = relOf(state, def.id);
      if ((rel.trust || 0) >= FULL && !rel.fullV) rel.fullV = v;
    });
    if (hour < 10 || hour >= 22 || state.op || v - (state.street.metV || -DAY) < DAY / 2) return;
    const def = list(state).find((d) => {
      const rel = relOf(state, d.id);
      const up = bossOf(d);
      if (!rel.fullV || v - rel.fullV < 30 || !up || relOf(state, up.id) || rel.rank === 2) return false;
      return needsPlace(state, d) ? !rel.told : state.era > 0 || IC.Road.canHandOver(state);
    });
    if (!def) return;
    state.street.metV = v;
    if (needsPlace(state, def)) {
      relOf(state, def.id).told = v;
      write(state, def, D.LATER[def.id], summary);
      return;
    }
    introduce(state, def, bossOf(def), v, summary);
  }

  function introduce(state, def, up, v, summary) {
    const m = D.MEET[up.id];
    state.street.employers[up.id] = {
      trust: 0, suspicion: 0, debt: 0, debtDueAtV: 0, debtOverdueNotified: false, deals: 0, stock: [], rest: [], gone: [], seen: [], wish: [],
      nextRestockV: nextLoad(v, sizeOf(state, up).days), atV: v, backroomAskedDay: {}, lastDialogue: m.hello, lastMood: 'neutral', metV: v, meet: true,
    };
    const rel = relOf(state, up.id);
    rel.trust = 20; // Lo que trae el primer día no depende de cómo os caigáis
    deliver(state, up, rel, v, true);
    rel.trust = 0;
    write(state, def, m.intro.map((t) => t.replace('{donde}', m.where ? m.where[state.era > 0 ? 1 : 0] : '')), summary, { dealer: up.id });
    IC.State.addLog(state, `${def.dealerName} te presenta a ${up.dealerName}.`, 'success');
    if (state.era === 0) IC.Road.handOver(state);
  }

  // Lo primero que le dices a alguien que te acaban de presentar
  function greet(state, empId, optId) {
    const def = IC.Catalog.STREET_EMPLOYERS[empId];
    const rel = def && relOf(state, def.id);
    const o = rel && D.MEET[def.id] && D.MEET[def.id].opts.find((x) => x.id === optId);
    if (!o || !rel.meet || rel.out) return { ok: false, message: 'Ya os conocéis.' };
    const no = away(state, def);
    if (no) return { ok: false, message: no };
    rel.meet = false;
    rel.trust = o.trust;
    say(rel, o.label, o.say, o.face);
    if (o.respect) state.respect += o.respect;
    if (o.annoy) IC.Road.annoy(state, o.annoy);
    IC.State.addLog(state, `Conoces a ${def.dealerName}. Empezáis con ${o.trust} de confianza.`, 'info');
    IC.State.saveState(state);
    return { ok: true, message: '', dealerId: def.id, mood: rel.lastMood };
  }

  // Cuando El Barbero cae, su almacén pasa a manos de quien te lo presentó
  function inherit(state, v, summary) {
    const end = state.road && state.road.end;
    const rel = relOf(state, 'tuerto');
    if (!(state.era > 0) || !end || !end.seen || !rel || rel.rank === 2 || !D.HEIR[end.how]) return;
    if (v - end.v < (end.how === 'barbero' ? 90 : 2 * DAY)) return;
    const def = IC.Catalog.STREET_EMPLOYERS.tuerto;
    rel.rank = 2;
    rel.trust = Math.max(rel.trust || 0, 60);
    rel.nextRestockV = Math.min(rel.nextRestockV, nextOpening(v)); // Lo primero le llega mañana
    write(state, def, D.HEIR[end.how], summary, { dealer: def.id });
    IC.State.addLog(state, 'El Tuerto se queda con el almacén del Barbero: ahora trae mucho más.', 'success');
  }

  // Lo saca y lo deja en la mesa
  function bringOut(state, def, rel, it, line, question, ts) {
    const v = Math.floor(state.worldMinutes || 570);
    const l = Object.assign(lot(def, it.strainId, it.qualityId, it.grams, it.inV), { old: it.inV < v });
    rel.stock.push(l);
    rel.rest = rel.rest.filter((r) => r !== it);
    const weight = IC.State.formatWeight(it.grams);
    say(rel, question, `${line.replace('{g}', weight).replace('{s}', nameOf(it.strainId)).replace('{d}', since(it.inV, v))} ${REMARK[it.qualityId]}`, 'happy');
    IC.State.addLog(state, `🔍 ${def.dealerName} saca de atrás ${weight} de ${nameOf(it.strainId)} (${IC.Catalog.WEED_QUALITIES[it.qualityId].name}).`, 'success', ts);
    return l.slotId;
  }
  function surprise(state, def, rel, strainId) {
    const s = sizeOf(state, def);
    return { strainId, qualityId: rollQuality(def, rel), grams: between(Math.round(s.min * 0.5), Math.round(s.max * 0.6)), inV: Math.floor(state.worldMinutes || 570) };
  }
  const daysAgo = (inV, v) => IC.State.getVirtualDay(v) - IC.State.getVirtualDay(inV);
  const since = (inV, v) => {
    const n = daysAgo(inV, v);
    return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`;
  };

  function away(state, def) {
    if (state.respect < def.minRespect) return `Necesitas ${def.minRespect} de Respeto para hablar con ${def.dealerName}.`;
    if (state.era === 0 && state.street.location !== 'trastero') return 'Ve a 📦 Proveedores / Almacén para hablar con los proveedores.';
    if (IC.Road.closed(state, def.id)) return `${def.dealerName} no quiere ni verte.`;
    return '';
  }
  const blocked = (state, def) => away(state, def) || (relOf(state, def.id).meet ? `Primero preséntate a ${def.dealerName}.` : '');

  const questionFor = (lots) => ['¿Tienes algo más?', '¿Y nada más?', '¿Seguro que no te queda algo?'][lots] || '¿Tienes algo más?';

  // «¿Tienes algo más?»
  function askMore(state, empId, now) {
    const ts = now || IC.State.nowSec();
    const { def } = IC.Actions.getDealerState(state, empId);
    const no = blocked(state, def);
    if (no) return { ok: false, message: no };
    const rel = ensure(state, def);
    const talk = TALK[def.id];
    const back = asked(state, rel);
    const question = questionFor(back.lots);
    // Casi siempre son restos de otros días; alguna vez, algo que aún no ha sacado
    const old = rel.rest.filter((r) => !onTable(rel, r.strainId)).sort((a, b) => a.inV - b.inV)[0];
    let slotId = '';
    if (!back.done && old && Math.random() < chanceOf(def, rel, 0.25) * FADE[back.lots]) slotId = bringOut(state, def, rel, old, pick(talk.old), question, ts);
    else if (!back.done && Math.random() < chanceOf(def, rel, 0) * 0.35 * FADE[back.lots]) slotId = bringOut(state, def, rel, surprise(state, def, rel, novelty(def, rel)), pick(back.lots ? talk.more : talk.found), question, ts);
    if (slotId) {
      back.lots += 1;
      back.done = back.lots >= MAX_LOTS;
    } else {
      const shy = !back.lots && (rel.trust || 0) < SHY_TRUST ? ` ${SHY}` : '';
      say(rel, question, pick(back.lots ? talk.done : talk.none) + shy, 'neutral');
      back.done = true;
    }
    rel.back = back;
    IC.State.saveState(state);
    return { ok: true, message: '', dealerId: def.id, mood: rel.lastMood, slotId };
  }

  // «¿Tienes Thai?»: una vez al día por variedad
  function askStrain(state, empId, strainId, now) {
    const ts = now || IC.State.nowSec();
    const { def } = IC.Actions.getDealerState(state, empId);
    if (!Object.prototype.hasOwnProperty.call(IC.Catalog.WEED_STRAINS, strainId)) return { ok: false, message: 'Variedad inválida.' };
    if (IC.Breed.isMade(strainId)) return { ok: false, message: 'Esa es tuya: no la tiene nadie más.' };
    const no = blocked(state, def);
    if (no) return { ok: false, message: no };
    const rel = ensure(state, def);
    const talk = TALK[def.id];
    const question = `¿Tienes ${nameOf(strainId)}?`;
    const there = onTable(rel, strainId);
    let slotId = '';
    if (there) {
      slotId = there.slotId;
      say(rel, question, `¿${nameOf(strainId)}? Si la tienes delante de las narices.`, 'neutral');
    } else if (rel.backroomAskedDay[strainId] === today(state)) {
      say(rel, question, `Ya te lo he dicho: ${nameOf(strainId)}, hoy no. Vuelve mañana.`, 'suspicious');
    } else {
      rel.backroomAskedDay[strainId] = today(state);
      const old = rel.rest.find((r) => r.strainId === strainId);
      if (old) slotId = bringOut(state, def, rel, old, pick(talk.yes), question, ts);
      else if (Math.random() < chanceOf(def, rel, 0) * 0.35) slotId = bringOut(state, def, rel, surprise(state, def, rel, strainId), pick(talk.yes), question, ts);
      else {
        rel.wish = rel.wish.filter((id) => id !== strainId).concat(strainId).slice(-2);
        say(rel, question, `${pick(talk.no).replace('{s}', nameOf(strainId))} ${pick(sizeOf(state, def).days > 1 ? D.NEXT_LOAD : talk.order)}`, 'neutral');
      }
    }
    IC.State.saveState(state);
    return { ok: true, message: '', dealerId: def.id, mood: rel.lastMood, slotId };
  }

  // «¿Es verdad lo de la Thai?»: lo que se dice en El Patio de los precios (core/market.js)
  function askRumour(state, empId, id) {
    const { def } = IC.Actions.getDealerState(state, empId);
    const no = blocked(state, def);
    if (no) return { ok: false, message: no };
    const rel = ensure(state, def);
    const r = IC.Market.answer(state, def.id, rel.trust, id);
    if (!r) return { ok: false, message: 'De eso ya no habla nadie.' };
    say(rel, `¿Es verdad lo de la ${nameOf(r.s)}?`, r.text, r.knows ? 'happy' : 'neutral');
    if (r.knows) IC.Tell.say(state, !r.ok ? 'bulo' : r.up ? 'sube' : 'baja', { strain: r.s, dealer: def.dealerName });
    IC.State.saveState(state);
    return { ok: true, message: '', dealerId: def.id, mood: rel.lastMood };
  }

  // Lo que te piden tus clientes, no llevas encima y él no tiene en la mesa
  function wanted(state, rel) {
    const need = {};
    state.phone.messages.forEach((m) => {
      if (m.kind !== 'client_order' || (m.status !== 'unread' && m.status !== 'accepted')) return;
      const deal = m.status === 'accepted' && m.agreed;
      if (!deal && (m.isOutgoing || m.denied)) return;
      const id = deal ? m.agreed.strainId : m.requestedStrainId;
      if (!Object.prototype.hasOwnProperty.call(IC.Catalog.WEED_STRAINS, id) || IC.Breed.isMade(id)) return; // Le vale cualquiera, o es una tuya
      need[id] = need[id] || { strainId: id, name: nameOf(id), grams: 0, who: [] };
      need[id].grams += Math.max(1, (deal ? m.agreed.grams : m.requestedGrams) || 2);
      if (!need[id].who.includes(m.sender)) need[id].who.push(m.sender);
    });
    const have = (id) => IC.State.getSlots(state).reduce((sum, l) => sum + (l && !IC.State.isContrabandSlot(l) && l.strainId === id ? l.grams : 0), 0);
    return Object.values(need)
      .filter((n) => have(n.strainId) < n.grams && !onTable(rel, n.strainId))
      .slice(0, 3)
      .map((n) => Object.assign(n, { refused: rel.backroomAskedDay[n.strainId] === today(state), coming: rel.wish.includes(n.strainId) }));
  }

  // Lo que hay que saber de cada variedad de la mesa, en dos palabras
  function noteOf(state, l, mixed) {
    const v = Math.floor(state.worldMinutes || 570);
    if (l.forYou && v - l.inV < DAY) return { text: 'Te la guarda hoy', tone: 'you' };
    if (l.stockGrams <= 5 || l.stockGrams < l.from * 0.3) return { text: 'Se acaba', tone: 'last' };
    if (l.old) return { text: `De ${since(l.inV, v)}`, tone: 'old' };
    return mixed && daysAgo(l.inV, v) <= 0 ? { text: 'Nueva', tone: 'new' } : null;
  }

  // Lo que pasa cuando se fía de ti del todo
  function ahead(state, def, rel) {
    const up = bossOf(def);
    if (!up || relOf(state, up.id) || rel.rank === 2 || IC.Road.closed(state, def.id)) return '';
    if (needsPlace(state, def)) return rel.fullV ? 'Te presentará a quien manda cuando tengas un local.' : `Con ${FULL} de confianza y un local, te presenta a quien manda.`;
    if (!rel.fullV) return `Con ${FULL} de confianza te presenta a alguien más importante.`;
    return state.era > 0 || IC.Road.calm(state) ? 'Va a presentarte a alguien más importante.' : 'Quiere presentarte a alguien, pero antes se le tiene que pasar el mosqueo.';
  }

  // Todo lo que la ventana necesita saber
  function view(state, empId) {
    const { def } = IC.Actions.getDealerState(state, empId);
    const rel = ensure(state, def);
    const back = asked(state, rel);
    const v = Math.floor(state.worldMinutes || 570);
    const taken = [...new Set(rel.gone.filter((g) => v - g.v < DAY && !onTable(rel, g.strainId)).map((g) => g.strainId))];
    const day = daysAgo(v, rel.nextRestockV);
    const mixed = rel.stock.some((l) => daysAgo(l.inV, v) > 0); // Si todo es de hoy, no hace falta decirlo
    return {
      taken: taken.length ? names(taken.slice(-3)) : '',
      next: `${day <= 0 ? 'hoy' : day === 1 ? 'mañana' : `en ${day} días`} a las ${IC.State.formatVirtualHM(rel.nextRestockV)}`,
      notes: rel.stock.reduce((all, l) => Object.assign(all, { [l.slotId]: noteOf(state, l, mixed) }), {}),
      done: back.done,
      question: questionFor(back.lots),
      wanted: wanted(state, rel),
      rumour: IC.Market.toAsk(state, def.id),
      later: sizeOf(state, def).days > 1, // No trae todos los días
      title: titleOf(state, def),
      ahead: ahead(state, def, rel),
      meet: rel.meet ? D.MEET[def.id] : null,
      last: rel.lastAsk && rel.lastAsk.a === rel.lastDialogue ? rel.lastAsk.q : '',
    };
  }

  // Para saber cuándo hay que volver a pintar
  const signature = (state) =>
    list(state).map((d) => [d.id, relOf(state, d.id).meet ? 1 : 0, relOf(state, d.id).rank || 1]).join() + (state.era > 0 ? IC.Haggle.signature(state) : '');

  IC.Supplier = { MAX_LOTS, FULL, tick, clear, askMore, askStrain, askRumour, view, list, known, isBig, dealOf, sizeOf, titleOf, greet, signature, _test: { introduce, deliver, nextLoad } };
})(window);
