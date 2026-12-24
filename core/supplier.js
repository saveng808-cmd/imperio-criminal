// Imperio Criminal — core/supplier.js
// El género de los proveedores. No eres su único cliente: a cada hora se llevan algo otros y lo que se acaba
// desaparece de la mesa. Cada mañana traen variedades nuevas; lo de hace dos días pasa atrás, y de ahí sale lo que
// te enseñan si preguntas «¿tienes algo más?». Si no tienen lo que buscas, intentan traértelo al día siguiente.
//
// street.employers[id]: stock = la mesa [{ slotId, strainId, qualityId, stockGrams, from, inV, pull, forYou, old }]
//   rest = lo que queda atrás [{ strainId, qualityId, grams, inV }]   gone = lo que se han llevado otros [{ strainId, v }]
//   seen = lo último que ha traído   wish = lo que le has encargado   atV = hasta cuándo está hecha la cuenta

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const MAX_LOTS = 3; // Lo más que saca en un día sin pedirle nada concreto
  const FADE = [1, 0.7, 0.5]; // Cada vez que insistes queda menos
  const DAY = 1440;
  const OPENS = 9 * 60; // A esta hora llega lo nuevo
  const TABLE_LIFE = 2 * DAY; // Lo que lleva una variedad en la mesa antes de pasar atrás
  const BACK_LIFE = 6 * DAY; // Pasado ese tiempo, lo de atrás ya no existe
  const KEEP_ALL = 6; // Lo más que guarda atrás
  const RUSH = { mala: 0.8, neutra: 1, buena: 1.15, excelente: 1.3 }; // Lo bueno vuela
  const SHY_TRUST = 30; // Por debajo aún no te lo enseña todo

  // {g}: gramos, {s}: variedad
  const TALK = {
    tuerto: {
      found: ['Esto acaba de llegar y ni lo he sacado: {g} de {s}.', 'Algo tenía apartado. {g} de {s}, mira.'],
      old: ['Espera… En la caja de atrás me quedan {g} de {s}, de {d}.', 'A ver qué hay por aquí… {g} de {s}. Es de {d}, pero está bien.'],
      fresh: ['Me ha entrado {s} esta mañana. No creo que llegue a la noche.', 'Ayer me vaciaron la mesa. Hoy tengo {s}, y ya me han preguntado dos.'],
      saved: ['La {s} que querías. La tengo guardada para ti, pero solo hoy.'],
      sorry: ['De {s}, nada, no ha habido manera. Si la sigues queriendo, dímelo y pruebo otra vez.'],
      order: ['Mañana pregunto por ahí, a ver si te la traigo.'],
      more: ['Mira que eres pesado. {g} de {s}.', 'Rebuscando, rebuscando… {g} de {s}.'],
      none: ['Lo que ves es lo que hay, chaval.', 'Hoy ando seco. Apáñate con lo de la mesa.'],
      done: ['Ya te lo he sacado todo. ¿Qué quieres, el colchón?', 'Se acabó, no queda ni una hebra. Mañana será otro día.'],
      yes: ['¿{s}? Estás de suerte: me quedan {g} atrás.', '{s}… Sí, algo guardaba. {g}, para ti.'],
      no: ['De {s} no me queda nada hoy. Prueba con otro.', '¿{s}? Eso vuela. Hoy no tengo.'],
    },
    puerto: {
      found: ['Llegó una caja sin apuntar: {g} de {s}.', 'Esto lo han bajado hace un rato: {g} de {s}.'],
      old: ['En el palé del fondo quedan {g} de {s}, de {d}.', '{g} de {s}. Vino en el barco de {d}.'],
      fresh: ['Hoy ha bajado {s}. Hay más gente esperando, así que decide.', 'Barco nuevo: {s}. Lo de ayer ya voló casi todo.'],
      saved: ['Tu {s} venía en el barco. Te la aparto hasta mañana.'],
      sorry: ['{s} no venía en el barco. Si la quieres, la vuelvo a pedir.'],
      order: ['Miro si viene en el barco de mañana.'],
      more: ['Venga, abro otra caja. {g} de {s}.', 'Al fondo del contenedor… {g} de {s}.'],
      none: ['Todo lo que ha bajado del barco está en la mesa.', 'Nada más. Hoy ha venido poca carga.'],
      done: ['El barco ya está vacío. Mañana entra otro.', 'No queda ni una caja por abrir.'],
      yes: ['{s}, sí. Vienen {g} en la última caja.', 'De {s} me quedan {g}. Te los saco.'],
      no: ['{s} no ha venido en este barco.', 'Hoy no hay {s}. Pregunta en otro sitio.'],
    },
    perros: {
      found: ['Tengo {g} de {s} en el maletero. No se lo saco a cualquiera.', 'Para ti, {g} de {s}. Y no preguntes de dónde.'],
      old: ['Me quedan {g} de {s}, de {d}. O te los llevas tú o se los doy a otro.', '{g} de {s}. Llevan ahí desde {d}.'],
      fresh: ['Hoy hay {s}. Mañana, ya veremos.', 'Recién traído: {s}. El que llega tarde no fuma.'],
      saved: ['Tu {s}. Me ha costado, así que no me hagas guardarla dos días.'],
      sorry: ['{s} no he encontrado. Insiste y la busco otra vez.'],
      order: ['La pido. Mañana te digo.'],
      more: ['Eres insaciable. {g} de {s}.', 'Me vas a dejar pelado. {g} de {s}.'],
      none: ['¿Te parece poco lo que hay? Pues es todo.', 'Nada. Y no me mires así.'],
      done: ['Ni un gramo más. No me hagas repetirlo.', 'Se acabó por hoy. Compra o circula.'],
      yes: ['¿{s}? Tú sabes lo que quieres. {g}, ahí van.', '{g} de {s}. Que no se entere nadie.'],
      no: ['{s}, hoy no. Búscate la vida.', 'No tengo {s}. Siguiente pregunta.'],
    },
  };
  const REMARK = {
    mala: 'Es floja, no te voy a engañar.',
    neutra: 'Normalita, de la que se vende sola.',
    buena: 'De la buena.',
    excelente: 'De lo mejor que vas a ver por aquí.',
  };
  const SHY = 'Cuando nos conozcamos mejor, igual te enseño más.';

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const nameOf = (id) => IC.Catalog.WEED_STRAINS[id].name;
  const today = (state) => IC.State.getVirtualDay(Math.floor(state.worldMinutes || 570));
  const names = (ids) => ids.map(nameOf).join(', ').replace(/, ([^,]*)$/, ' y $1');
  const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const onTable = (rel, strainId) => (rel.stock || []).find((s) => s.strainId === strainId && s.stockGrams > 0);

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
    const weights = Object.assign({}, def.qualityWeights);
    if ((rel.trust || 0) >= 55) {
      weights.buena = (weights.buena || 0.2) + 0.15;
      weights.excelente = (weights.excelente || 0.05) + 0.08;
    }
    return IC.State.rollWeightedQuality(weights);
  }

  // Cuanto más se fía de ti, más cantidad trae
  const load = (def, rel) => Math.min(def.maxStockPerSlot, Math.round(between(def.restockGramsMin, def.restockGramsMax) * (1 + (rel.trust || 0) / 160)));

  // Algo que no tenga ya ni haya traído hace poco
  function novelty(def, rel) {
    const pool = IC.State.getEmployerStrainPool(def).filter((id) => !onTable(rel, id));
    const has = (id) => rel.seen.includes(id) || rel.rest.some((r) => r.strainId === id);
    const unseen = pool.filter((id) => !has(id));
    return pick(unseen.length ? unseen : pool);
  }

  const nextOpening = (v) => (Math.floor((v - OPENS) / DAY) + 1) * DAY + OPENS;

  // Si se queda sin nada, no espera a mañana
  function hurry(rel, v) {
    if (rel.stock.length === 0) rel.nextRestockV = Math.min(rel.nextRestockV, Math.ceil((v + 360) / 60) * 60);
  }

  // Quita de la mesa lo que se ha acabado
  function clear(state, rel) {
    rel.stock = rel.stock.filter((l) => l.stockGrams > 0);
    hurry(rel, Math.floor(state.worldMinutes || 570));
  }

  function putAway(rel, l, v) {
    const grams = l.old || v - l.inV >= BACK_LIFE ? 0 : Math.round(l.stockGrams * (0.35 + Math.random() * 0.35));
    if (grams >= 3) rel.rest.push({ strainId: l.strainId, qualityId: l.qualityId, grams, inV: l.inV });
    else rel.gone.push({ strainId: l.strainId, v });
  }

  // Llega lo del día
  function deliver(state, def, rel, v, quiet) {
    rel.rest = rel.rest
      .filter((r) => v - r.inV < BACK_LIFE && Math.random() > 0.2)
      .map((r) => Object.assign(r, { grams: Math.round(r.grams * 0.8) }))
      .filter((r) => r.grams >= 3);
    const stay = [];
    rel.stock.forEach((l) => (v - l.inV >= TABLE_LIFE || l.stockGrams < 4 ? putAway(rel, l, v) : stay.push(l)));
    rel.stock = stay;
    rel.rest = rel.rest.slice(-KEEP_ALL);

    const news = [];
    let saved = '';
    let missed = '';
    const bring = (strainId, more) => {
      rel.stock.push(Object.assign(lot(def, strainId, rollQuality(def, rel), load(def, rel), v), more));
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

    if (!rel.debtOverdueNotified && !IC.Road.closed(state, def.id)) {
      const talk = TALK[def.id];
      rel.lastMood = saved ? 'happy' : 'neutral';
      rel.lastDialogue = saved ? pick(talk.saved).replace('{s}', nameOf(saved)) : missed ? pick(talk.sorry).replace('{s}', nameOf(missed)) : pick(talk.fresh).replace('{s}', names(news));
      if (!quiet && state.era === 0 && state.respect >= def.minRespect) {
        IC.State.addLog(state, `📦 ${def.dealerName} trae género nuevo: ${names(news)}.${saved ? ` Te guarda la ${nameOf(saved)}.` : ''}`, 'info');
      }
    }
  }

  // Una hora de ventas a otra gente. De día y hasta la una de la madrugada
  function others(def, rel, v) {
    const hour = Math.floor(v / 60) % 24;
    if (hour > 1 && hour < 10) return;
    const most = Math.max(2, Math.round((def.restockGramsMin + def.restockGramsMax) / 11));
    rel.stock.forEach((l) => {
      if (l.forYou && v - l.inV < DAY) return;
      if (Math.random() > 0.3 * l.pull) return;
      l.stockGrams -= between(1, most);
      if (l.stockGrams <= 0) rel.gone.push({ strainId: l.strainId, v });
    });
    rel.stock = rel.stock.filter((l) => l.stockGrams > 0);
    hurry(rel, v);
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
    if (typeof rel.nextRestockV !== 'number' || rel.nextRestockV > v + 2 * DAY) rel.nextRestockV = nextOpening(v);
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

  function tick(state) {
    if (!state.street || !state.street.employers) return;
    const v = Math.floor(state.worldMinutes || 570);
    // Mientras te atiende a ti, los demás esperan
    const here = state.era === 0 && state.street.location === 'trastero' && !state.street.travelingTo;
    Object.values(IC.Catalog.STREET_EMPLOYERS).forEach((def) => {
      if (!state.street.employers[def.id]) return;
      const rel = ensure(state, def);
      hurry(rel, v);
      const until = !here ? v : v >= rel.nextRestockV ? rel.nextRestockV : rel.atV;
      const learning = (state.tutorialStep || 0) < 3; // En los primeros pasos no se mueve nada
      for (let h = (Math.floor(Math.max(rel.atV, until - 6 * DAY) / 60) + 1) * 60; h <= until; h += 60) {
        if (!learning) others(def, rel, h);
        if (h >= rel.nextRestockV) {
          rel.nextRestockV = nextOpening(h);
          deliver(state, def, rel, h, v - h > DAY);
        }
      }
      rel.atV = until;
      rel.gone = rel.gone.filter((g) => v - g.v < DAY).slice(-8);
    });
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
  const surprise = (state, def, rel, strainId) => ({ strainId, qualityId: rollQuality(def, rel), grams: between(def.restockAddMin, def.restockAddMax), inV: Math.floor(state.worldMinutes || 570) });
  const daysAgo = (inV, v) => IC.State.getVirtualDay(v) - IC.State.getVirtualDay(inV);
  const since = (inV, v) => {
    const n = daysAgo(inV, v);
    return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`;
  };

  function blocked(state, def) {
    if (state.respect < def.minRespect) return `Necesitas ${def.minRespect} de Respeto para hablar con ${def.dealerName}.`;
    if (state.era === 0 && state.street.location !== 'trastero') return 'Ve a 📦 Proveedores / Almacén para hablar con los proveedores.';
    if (IC.Road.closed(state, def.id)) return `${def.dealerName} no quiere ni verte.`;
    return '';
  }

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
        say(rel, question, `${pick(talk.no).replace('{s}', nameOf(strainId))} ${pick(talk.order)}`, 'neutral');
      }
    }
    IC.State.saveState(state);
    return { ok: true, message: '', dealerId: def.id, mood: rel.lastMood, slotId };
  }

  // Lo que te piden tus clientes, no llevas encima y él no tiene en la mesa
  function wanted(state, rel) {
    const need = {};
    state.phone.messages.forEach((m) => {
      if (m.kind !== 'client_order' || (m.status !== 'unread' && m.status !== 'accepted')) return;
      const deal = m.status === 'accepted' && m.agreed;
      if (!deal && (m.isOutgoing || m.denied)) return;
      const id = deal ? m.agreed.strainId : m.requestedStrainId;
      if (!Object.prototype.hasOwnProperty.call(IC.Catalog.WEED_STRAINS, id)) return; // Le vale cualquiera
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
      last: rel.lastAsk && rel.lastAsk.a === rel.lastDialogue ? rel.lastAsk.q : '',
    };
  }

  IC.Supplier = { MAX_LOTS, tick, clear, askMore, askStrain, view };
})(window);
