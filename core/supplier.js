// Imperio Criminal — core/supplier.js
// Lo que los proveedores guardan atrás: preguntar «¿tienes algo más?» o por lo que te ha pedido un cliente.
// Lo que sacan se queda en la mesa. Cada día hay para poco y, cuanto más se fían de ti, más te enseñan.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const MAX_LOTS = 3; // Lo más que saca en un día sin pedirle nada concreto
  const FADE = [1, 0.7, 0.5]; // Cada vez que insistes queda menos
  const SHY_TRUST = 30; // Por debajo aún no te lo enseña todo

  // {g}: gramos, {s}: variedad
  const TALK = {
    tuerto: {
      found: ['Espera… En la caja de atrás me quedan {g} de {s}.', 'Algo tenía apartado. {g} de {s}, mira.', 'A ver qué hay por aquí… {g} de {s}. Te lo pongo en la mesa.'],
      more: ['Mira que eres pesado. {g} de {s}.', 'Rebuscando, rebuscando… {g} de {s}.'],
      none: ['Lo que ves es lo que hay, chaval.', 'Hoy ando seco. Apáñate con lo de la mesa.'],
      done: ['Ya te lo he sacado todo. ¿Qué quieres, el colchón?', 'Se acabó, no queda ni una hebra. Mañana será otro día.'],
      yes: ['¿{s}? Estás de suerte: me quedan {g} atrás.', '{s}… Sí, algo guardaba. {g}, para ti.'],
      no: ['De {s} no me queda nada hoy. Prueba con otro.', '¿{s}? Eso vuela. Hoy no tengo.'],
    },
    puerto: {
      found: ['En el palé del fondo quedan {g} de {s}.', 'Llegó una caja sin apuntar: {g} de {s}.'],
      more: ['Venga, abro otra caja. {g} de {s}.', 'Al fondo del contenedor… {g} de {s}.'],
      none: ['Todo lo que ha bajado del barco está en la mesa.', 'Nada más. Hoy ha venido poca carga.'],
      done: ['El barco ya está vacío. Mañana entra otro.', 'No queda ni una caja por abrir.'],
      yes: ['{s}, sí. Vienen {g} en la última caja.', 'De {s} me quedan {g}. Te los saco.'],
      no: ['{s} no ha venido en este barco.', 'Hoy no hay {s}. Pregunta en otro sitio.'],
    },
    perros: {
      found: ['Tengo {g} de {s} en el maletero. No se lo saco a cualquiera.', 'Para ti, {g} de {s}. Y no preguntes de dónde.'],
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

  function bringOut(state, def, rel, strainId, line, question, ts) {
    const weights = Object.assign({}, def.qualityWeights);
    if ((rel.trust || 0) >= 55) {
      weights.buena = (weights.buena || 0.2) + 0.15;
      weights.excelente = (weights.excelente || 0.05) + 0.08;
    }
    const qualityId = IC.State.rollWeightedQuality(weights);
    const grams = Math.min(def.maxStockPerSlot, def.restockAddMin + Math.floor(Math.random() * (def.restockAddMax - def.restockAddMin + 1)));
    const slotId = `${def.id}_${strainId}_${qualityId}_back_${ts}`;
    rel.stock.push({ slotId, strainId, qualityId, stockGrams: grams });
    const weight = IC.State.formatWeight(grams);
    say(rel, question, `${line.replace('{g}', weight).replace('{s}', nameOf(strainId))} ${REMARK[qualityId]}`, 'happy');
    IC.State.addLog(state, `🔍 ${def.dealerName} saca de atrás ${weight} de ${nameOf(strainId)} (${IC.Catalog.WEED_QUALITIES[qualityId].name}).`, 'success', ts);
    return slotId;
  }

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
    const { def, rel } = IC.Actions.getDealerState(state, empId);
    const no = blocked(state, def);
    if (no) return { ok: false, message: no };
    const talk = TALK[def.id];
    const back = asked(state, rel);
    const question = questionFor(back.lots);
    const pool = IC.State.getEmployerStrainPool(def).filter((id) => !onTable(rel, id));
    let slotId = '';
    if (!back.done && pool.length && Math.random() < chanceOf(def, rel, 0.25) * FADE[back.lots]) {
      slotId = bringOut(state, def, rel, pick(pool), pick(back.lots ? talk.more : talk.found), question, ts);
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
    const { def, rel } = IC.Actions.getDealerState(state, empId);
    if (!Object.prototype.hasOwnProperty.call(IC.Catalog.WEED_STRAINS, strainId)) return { ok: false, message: 'Variedad inválida.' };
    const no = blocked(state, def);
    if (no) return { ok: false, message: no };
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
      if (Math.random() < chanceOf(def, rel, 0)) slotId = bringOut(state, def, rel, strainId, pick(talk.yes), question, ts);
      else say(rel, question, pick(talk.no).replace('{s}', nameOf(strainId)), 'neutral');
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
      .map((n) => Object.assign(n, { refused: rel.backroomAskedDay[n.strainId] === today(state) }));
  }

  // Todo lo que la ventana necesita saber
  function view(state, empId) {
    const { rel } = IC.Actions.getDealerState(state, empId);
    const back = asked(state, rel);
    return {
      done: back.done,
      question: questionFor(back.lots),
      wanted: wanted(state, rel),
      last: rel.lastAsk && rel.lastAsk.a === rel.lastDialogue ? rel.lastAsk.q : '',
    };
  }

  IC.Supplier = { MAX_LOTS, askMore, askStrain, view };
})(window);
