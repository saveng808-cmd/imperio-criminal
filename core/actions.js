// Imperio Criminal — core/actions.js
// Acciones de las 4 Eras: Esquina de El Tuerto, Fundación del Cártel, Guerra de Facciones y Exportación Global.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  function ok(message, extra) {
    return Object.assign({ ok: true, message }, extra || {});
  }

  function fail(message) {
    return { ok: false, message };
  }

  function calcInjuryDuration(state, baseSecs, now) {
    const enfReduction = Math.min(0.6, state.buildings.enfermeria * 0.1);
    const sargentoBonus = state.police.sargentoUntil > now ? 0.2 : 0;
    const totalMult = Math.max(0.25, 1 - enfReduction - sargentoBonus - IC.Skills.injuryCut(state.stats.fuerza));
    return Math.max(60, Math.round(baseSecs * totalMult));
  }

  function checkAndTriggerRaid(state, now) {
    if (state.heat < 100) return false;
    const share = IC.Quests.perk(state, 'doble') ? 0.2 : 0.4; // Con un doble, no saben a cuál de los dos llevarse
    const lostCash = Math.floor(state.cash * share);
    state.cash = Math.max(0, state.cash - lostCash);
    state.heat = 30;
    const injurySecs = calcInjuryDuration(state, 900, now);
    state.injuredUntil = Math.max(state.injuredUntil, now + injurySecs);
    IC.Crew.onRaid(state);
    IC.State.addLog(
      state,
      `¡REDADA AUTOMÁTICA! Pierdes ${lostCash.toLocaleString('es-ES', { useGrouping: 'always' })}€ (${Math.round(share * 100)}%), el Calor baja a 30% y acabas con una herida: ${Math.ceil(injurySecs / 60)} min.`,
      'danger',
      now
    );
    return { lostCash, injurySecs };
  }

  function adjustFaction(state, factionId, delta) {
    if (typeof state.factions[factionId] !== 'number') return;
    state.factions[factionId] = IC.State.clamp(state.factions[factionId] + delta, -100, 100);
  }

  function checkEraAdvancement(state, now) {
    const ts = now || IC.State.nowSec();
    let promotedEra = null;

    const reached = (era) => {
      const n = state.era === era && IC.Road.nextEra(state);
      return !!n && state.buildings.garito >= n.local && state.respect >= n.respect;
    };
    if (reached(2)) {
      state.era = 3;
      state.exports.tonsStock = Number((state.exports.tonsStock + 1.0).toFixed(2));
      promotedEra = IC.Catalog.ERAS[3];
      IC.State.addLog(
        state,
        `✈ ¡MODO EL PATRÓN DESBLOQUEADO! ${promotedEra.name}: Ya puedes exportar toneladas por Lancha, Avioneta, Contenedor y Narcosubmarino (+1.0 t inicial).`,
        'success',
        ts
      );
    }

    return promotedEra;
  }

  // =========================================================================
  // ERA 0: LOCALIZACIONES, PISO, MÓVIL DESECHABLE Y EL TUERTO
  // =========================================================================

  function pushPhoneMessage(state, msg) {
    if (typeof msg.vMin !== 'number') msg.vMin = Math.floor(state.worldMinutes || 570);
    IC.State.matchRequest(msg);
    IC.Chat.recallNo(state, msg);
    state.phone.messages.unshift(msg);
    // Se olvidan las conversaciones cerradas más viejas, nunca una abierta
    for (let i = state.phone.messages.length - 1; i > 0 && state.phone.messages.length > 46; i--) {
      const m = state.phone.messages[i];
      if (!['unread', 'accepted'].includes(m.status) && !m.live) state.phone.messages.splice(i, 1);
    }
    if (msg.status === 'unread') {
      state.phone.unreadCount = (state.phone.unreadCount || 0) + 1;
    }
  }

  const TRAVEL_SECS = 2; // Lo que dura el camino en pantalla

  function getTravelCostMins(state) {
    if (IC.State.sharedClock()) return TRAVEL_SECS; // El reloj no da saltos: se tarda lo que se ve, a minuto por segundo
    // Salir desde Tu Piso cuesta 15m (prepararte y bajar); si ya estás en la calle, moverte a otro punto son solo 5m
    const mins = IC.Skills.travelMins(state.stats.conduccion, !!state.street && state.street.location === 'piso') + IC.Fest.mod(state, 'viaje');
    return IC.Quests.perk(state, 'azoteas') ? Math.max(1, Math.round(mins / 2)) : mins; // Por arriba se llega antes
  }

  function getTravelEnergyCost(state, locationId) {
    // Volver a Tu Piso siempre es gratis (0⚡) para no quedarte nunca atrapado sin descansar
    if (locationId === 'piso') return 0;
    if (state.street && state.street.location === locationId) return 0;
    // El bus de Abel, de noche (core/quests.js)
    const hour = ((state.worldMinutes || 570) % 1440) / 60;
    if ((hour >= 21 || hour < 6) && IC.Quests.perk(state, 'bus')) return 0;
    return IC.Skills.travelEnergy(state.stats.fuerza, !!state.street && state.street.location === 'piso');
  }

  function travelToLocation(state, locationId, now) {
    const ts = now || IC.State.nowSec();
    const loc = IC.Catalog.STREET_LOCATIONS[locationId];
    if (!loc) return fail('Lugar desconocido.');
    const destName = state.era > 0 && locationId === 'piso' ? IC.Rooms.hqName(state) : loc.name;
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    if (state.street.location === locationId && !state.street.travelingTo) {
      return ok(`Ya estás en ${destName}.`);
    }
    const minsCost = getTravelCostMins(state);
    const energyCost = getTravelEnergyCost(state, locationId);
    if (energyCost > 0 && state.energy < energyCost) {
      return fail(`Necesitas ${energyCost}⚡ de Energía para ir a ${loc.name}. Vuelve ${state.era > 0 ? 'al local' : 'a Tu Piso'} (0⚡) para descansar.`);
    }
    if (energyCost > 0) {
      state.energy = IC.State.clamp(state.energy - energyCost, 0, 100);
    }
    IC.Skills.leave(state);
    IC.Skills.practice(state, 'conduccion', 0.04);
    IC.Police.onLeave(state);
    state.street.travelingTo = {
      locationId,
      startedAt: ts,
      endsAt: ts + TRAVEL_SECS, // Y al llegar, +15m desde Tu Piso o +5m desde la calle (core/tick.js)
      virtualMinutesCost: minsCost,
    };
    IC.State.saveState(state);
    return ok(`Yendo a ${destName} (+${minsCost} min${energyCost > 0 ? ` · -${energyCost}⚡` : ''})...`);
  }

  function waitUntilMeetup(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.status !== 'accepted') return fail('Cita no disponible.');
    const meetV = msg.meetAtV || state.worldMinutes;
    if (state.worldMinutes >= meetV) return ok(`${msg.sender} ya está aquí.`);
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    const safeV = IC.Police.waitLimit(state, meetV);
    const targetV = Math.min(safeV, IC.Barrio.waitLimit(state, meetV));

    const deltaV = Math.ceil(targetV - state.worldMinutes);
    state.worldMinutes = targetV;
    // Esperar tranquilamente recupera algo de energía (+1 por cada 15 min virtuales)
    const energyGain = Math.floor(deltaV / 15);
    if (energyGain > 0) state.energy = IC.State.clamp(state.energy + energyGain, 0, 100);
    // Alguien se te acerca antes de que llegue: se atiende y se sigue esperando
    const happens = targetV < safeV && targetV < meetV;
    if (happens) IC.Barrio.tick(state, false, {}, IC.State.nowSec());
    IC.State.saveState(state);
    if (happens) return ok('');
    if (targetV < meetV) return ok(`Dejas de esperar: hay una patrulla. ${msg.sender} llega a las ${IC.State.formatVirtualHM(meetV)}.`, { needsTime: true });
    return ok(`Esperas ${deltaV} min hasta las ${IC.State.formatVirtualHM(targetV)}. ¡${msg.sender} acaba de llegar!`);
  }

  const home = (state) => (state.era > 0 ? 'el local' : 'Tu Piso');

  function sleepUntilMorning(state) {
    if (state.street.location !== 'piso') return fail(`Para dormir tienes que estar en ${home(state)}.`);
    const awake = IC.War.keepsAwake(state);
    if (awake) return fail(awake);
    const curMin = Math.floor(state.worldMinutes);
    const minInDay = ((curMin % 1440) + 1440) % 1440;
    // Saltar hasta las 09:00 de mañana (o +6h si ya es de mañana temprano)
    let targetDay = Math.floor(curMin / 1440);
    if (minInDay >= 8 * 60) targetDay += 1;
    const targetV = targetDay * 1440 + 9 * 60;
    const sleptHours = Math.max(1, Math.round((targetV - curMin) / 60));
    IC.Skills.leave(state);

    state.worldMinutes = targetV;
    state.energy = 100;
    state.heat = IC.State.clamp(state.heat - 10, 0, 100);
    if (state.tutorialStep >= 3) {
      state.phone.nextMsgAtV = targetV + 18;
    }
    IC.State.addLog(
      state,
      `🌙 Duermes ${sleptHours}h en ${home(state)}. Amanece el Día ${IC.State.getVirtualDay(targetV)} (09:00) con Energía al 100% y -10% Calor.`,
      'success'
    );
    IC.State.saveState(state);
    return ok(`Buenos días (Día ${IC.State.getVirtualDay(targetV)} · 09:00). Energía al 100%.`);
  }

  function stashMattressCash(state, amount) {
    if (state.street.location !== 'piso' && state.era === 0) {
      return fail('Vuelve a Tu Piso para esconder dinero bajo el colchón.');
    }
    const amt = Math.min(Math.floor(state.cash), Math.floor(Number(amount) || 0));
    if (amt <= 0) return fail('No tienes efectivo en mano para esconder.');
    state.cash -= amt;
    state.street.mattressCash += amt;
    IC.State.addLog(state, `Escondes ${amt.toLocaleString('es-ES', { useGrouping: 'always' })}€ bajo el colchón (a salvo de redadas).`, 'info');
    IC.Tell.say(state, 'guardo', { cash: amt });
    IC.State.saveState(state);
    return ok(`${amt.toLocaleString('es-ES', { useGrouping: 'always' })}€ guardados bajo el colchón.`);
  }

  // amount: cuánto sacas; sin decir nada, todo
  function withdrawMattressCash(state, amount) {
    if (state.street.location !== 'piso' && state.era === 0) {
      return fail('Vuelve a Tu Piso para sacar tu dinero del colchón.');
    }
    const all = Math.floor(state.street.mattressCash || 0);
    const amt = amount === undefined ? all : Math.min(all, Math.floor(Number(amount) || 0));
    if (amt <= 0) return fail('No hay dinero bajo el colchón.');
    state.cash += amt;
    state.street.mattressCash = all - amt;
    IC.State.addLog(state, `Sacas ${amt.toLocaleString('es-ES', { useGrouping: 'always' })}€ de tu escondite del colchón.`, 'info');
    IC.Tell.say(state, 'saco', { cash: amt });
    IC.State.saveState(state);
    return ok(`Recuperados ${amt.toLocaleString('es-ES', { useGrouping: 'always' })}€.`);
  }

  function restInApartment(state, now) {
    const ts = now || IC.State.nowSec();
    if (state.street.location !== 'piso') return fail(`Para descansar tienes que estar en ${home(state)}.`);
    if (state.energy >= 100) return fail('Tu energía ya está al máximo.');
    IC.Skills.leave(state);
    const gain = IC.Skills.restGain(state.stats.fuerza);
    state.energy = IC.State.clamp(state.energy + gain, 0, 100);
    const mins = IC.State.spend(state, 45);
    const text = `Descansas ${mins ? `${mins} min` : 'un rato'}`;
    state.street.lastRestAt = ts;
    IC.State.addLog(state, `${text} en ${home(state)} (+${gain} Energía${mins ? ` · ahora son las ${IC.State.formatVirtualHM(state.worldMinutes)}` : ''}).`, 'success', ts);
    IC.State.saveState(state);
    return ok(`${text} (+${gain} Energía).`);
  }

  function acceptPhoneMessage(state, msgId, now) {
    const ts = now || IC.State.nowSec();
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg) return fail('Mensaje no encontrado.');
    if (msg.status !== 'unread') return fail('Este mensaje ya fue atendido.');

    if (msg.kind === 'client_order') {
      const agreed = msg.agreed || {
        strainId: msg.requestedStrainId || 'og_kush',
        qualityId: msg.requestedQualityId || 'neutra',
        grams: msg.grams || 2,
        price: msg.payout || (msg.grams || 2) * 3,
      };
      msg.agreed = agreed;
      msg.grams = agreed.grams;
      msg.payout = agreed.price;
      msg.status = 'accepted';
      const locName = IC.Catalog.STREET_LOCATIONS[msg.locationId]?.name || msg.locationId;
      const horaStr = IC.State.formatVirtualHM(msg.meetAtV || state.worldMinutes);
      IC.State.addLog(state, `📱 Trato cerrado con ${msg.sender}: ${agreed.grams}g (${IC.Catalog.WEED_STRAINS[agreed.strainId]?.name}) por ${IC.State.dots(agreed.price)}€ a las ${horaStr} en ${locName}.`, 'info', ts);
      IC.Tell.deal(state, msg);
      IC.State.saveState(state);
      return ok(`Cita cerrada con ${msg.sender} a las ${horaStr} en ${locName}.`);
    }

    if (msg.kind === 'broker_flash') {
      msg.status = 'accepted';
      state.phone.flashExportBonus = {
        destId: msg.destId,
        bonusPct: msg.bonusPct || 25,
        endsAt: ts + 600,
        sender: msg.sender,
      };
      IC.State.addLog(state, `📱 Encargo VIP aceptado: +${msg.bonusPct || 25}% en envíos a ${msg.destName} durante 10 min.`, 'success', ts);
      IC.State.saveState(state);
      return ok(`Bono +${msg.bonusPct || 25}% activado en ${msg.destName}.`);
    }

    msg.status = 'read';
    IC.State.saveState(state);
    return ok('Mensaje leído.');
  }

  function declinePhoneMessage(state, msgId) {
    const vCurr = Math.floor(state.worldMinutes || 570);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg) return fail('Mensaje no encontrado.');

    if (msg.kind === 'client_order' && msg.status === 'unread') {
      if (msg.isOutgoing && (!msg.rounds || msg.rounds === 0)) {
        state.phone.messages = state.phone.messages.filter((m) => m.id !== msgId);
        IC.State.saveState(state);
        return ok('Borrador cancelado.');
      }
      const res = IC.Chat.decline(state, msg, vCurr);
      IC.State.saveState(state);
      return ok(res.more ? `${msg.sender} te pregunta algo más.` : `Le contestaste a ${msg.sender} que no tienes ahora mismo.`);
    }

    if (msg.kind === 'side_errand' && msg.status === 'unread') {
      msg.chatLog = msg.chatLog || [{ from: 'client', text: msg.text, vMin: msg.vMin || vCurr }];
      msg.chatLog.push({ from: 'me', text: 'Paso de esto ahora mismo, demasiado marrón para mí.', vMin: vCurr });
      msg.chatLog.push({ from: 'client', text: 'Como veas. Ya buscaré a otro que tenga huevos.', vMin: vCurr });
      msg.status = 'declined';
      state.phone.nextErrandAtV = Math.max(state.phone.nextErrandAtV || 0, vCurr + 24 * 60);
      const uw = (state.phone.underworldContacts || []).find((x) => x.id === msg.contactId);
      if (uw) uw.cooldownUntilV = Math.max(uw.cooldownUntilV || 0, vCurr + 2 * 1440);
      IC.State.saveState(state);
      return ok(`Rechazaste el golpe peligroso de ${msg.sender}.`);
    }

    msg.status = 'declined';
    IC.State.saveState(state);
    return ok('Mensaje descartado.');
  }

  function blockPhoneContact(state, msgId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg) return fail('Mensaje no encontrado.');

    state.phone.blockedList = state.phone.blockedList || [];
    const blockId = msg.contactId || msg.sender;
    if (!state.phone.blockedList.includes(blockId)) {
      state.phone.blockedList.push(blockId);
    }

    // Si era un contacto de la agenda, marcarlo como bloqueado para que no vuelva a escribir
    const cRef = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    if (cRef) {
      cRef.ghosted = true;
      cRef.blockedByPlayer = true;
      cRef.cooldownUntilV = vCurr + 999999;
    }

    msg.chatLog = msg.chatLog || [{ from: 'client', text: msg.text, vMin: msg.vMin || vCurr }];
    msg.chatLog.push({
      from: 'me',
      text: `🚫 Contacto bloqueado (${msg.sender}).`,
      vMin: vCurr,
    });
    msg.counterOffer = null;
    msg.status = 'blocked';

    if (msg.isTrap) {
      state.respect += 2;
      IC.State.addLog(state, `🚫 ¡Bien hecho! Bloqueaste la trampa de "${msg.sender}" a tiempo (+2 Respeto).`, 'success', ts);
      IC.State.saveState(state);
      return ok(`🚫 Trampa de ${msg.sender} bloqueada (+2 Respeto).`);
    }

    IC.State.addLog(state, `🚫 Has bloqueado a ${msg.sender} en tu móvil.`, 'info', ts);
    IC.State.saveState(state);
    return ok(`🚫 ${msg.sender} bloqueado.`);
  }

  function markMessageRead(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    // Lo que espera respuesta sigue pendiente aunque lo hayas leído
    if (msg && (['boss_note', 'crew_note', 'war_note'].includes(msg.kind) || msg.wait === false) && msg.status === 'unread') msg.status = 'read';
    IC.State.saveState(state);
    return ok('');
  }

  const getActiveEmployer = (state) => getDealerState(state);

  function switchStreetEmployer(state, employerId) {
    if (state.era !== 0) return fail('Ya tienes tu propio cártel.');
    const def = IC.Catalog.STREET_EMPLOYERS[employerId];
    if (!def || !IC.Supplier.known(state, employerId)) return fail('Proveedor inválido.');
    if (state.respect < def.minRespect) {
      return fail(`Necesitas al menos ${def.minRespect} de Respeto para trabajar con ${def.name}.`);
    }
    state.street.activeEmployer = employerId;
    IC.State.addLog(state, `Ahora trabajas comprando lotes a: ${def.name}.`, 'info');
    IC.State.saveState(state);
    return ok(`Proveedor activo: ${def.name}.`);
  }

  const URGENCY_META = {
    urgent: { id: 'urgent', label: '🔥 Con prisa', color: '#F59E0B', subMod: 18, sameMod: 6 },
    neutral: { id: 'neutral', label: '😐 Neutral', color: '#94A3B8', subMod: 0, sameMod: 0 },
    patient: { id: 'patient', label: '🧊 Sin prisa', color: '#38BDF8', subMod: -18, sameMod: -4 },
  };

  function getContactKnowledge(state, contactId, msg) {
    const contact = (state.phone && state.phone.contacts ? state.phone.contacts : []).find((c) => c.id === contactId);
    let kId = contact && contact.weedKnowledge;
    if (!kId && msg && msg.referralDefId) {
      const rDef = (IC.Catalog.REFERRAL_POOL || []).find((r) => r.id === msg.referralDefId);
      if (rDef && rDef.weedKnowledge) kId = rDef.weedKnowledge;
    }
    if (!kId) {
      const initDef = (IC.Catalog.INITIAL_KNOWN_CONTACTS || []).find((d) => d.id === contactId);
      if (initDef && initDef.weedKnowledge) kId = initDef.weedKnowledge;
    }
    if (!kId) kId = msg && msg.requestedStrainId === 'any' ? 'novato' : 'habitual';
    const meta = (IC.Catalog.WEED_KNOWLEDGE_META && IC.Catalog.WEED_KNOWLEDGE_META[kId]) || {
      id: 'habitual',
      label: '🌿 Habitual',
      color: '#4ade80',
      premiumMod: 0,
      capMult: 1.0,
    };
    return meta;
  }

  // Lo que ya te ha pagado por esa misma hierba manda: a ese precio no hay nada que discutir,
  // y si se lo subes un poco se acuerda, pero no lo juzga como si fuera la primera vez
  function computeNegotiationDetails(state, msg, strainId, qualityId, grams, price, pitchTone, shortMode, photo) {
    const weigh = (mem) => {
      const how = (asTop) => weighOffer(state, msg, strainId, qualityId, grams, price, pitchTone, shortMode, photo, mem, asTop);
      const plain = how();
      // Pagaría más si se cree que es buena: por menos dinero no puede querer menos
      const top = plain.isPremiumAsk || (mem && mem.ok) ? plain : how(true);
      return top.chance > plain.chance ? Object.assign({}, plain, { chance: top.chance, reasons: top.reasons }) : plain;
    };
    const who = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    // Por foto solo sabe la calidad quien entiende mucho
    const seen = IC.Chat.sharp(state, msg) && (photo || IC.Chat.hasSeen(msg, { strainId, qualityId }));
    const paid = IC.People.paidFor(who, strainId, seen ? qualityId : null);
    if (!paid) return weigh(null);
    const raised = weigh(Object.assign({}, paid, { ok: false }));
    if (price <= Math.ceil(paid.unit * grams - 0.01)) {
      const same = weigh(Object.assign({}, paid, { ok: true, same: true }));
      return raised.chance > same.chance ? Object.assign(same, { chance: raised.chance, reasons: raised.reasons }) : same;
    }
    if (price / Math.max(1, grams) > Math.min(paid.unit * 1.15, IC.Catalog.getStreetPricePerGram(strainId, 'excelente') * 1.1)) return raised;
    const near = weigh(Object.assign({}, paid, { ok: true }));
    return near.chance > raised.chance ? near : raised;
  }

  const euroUnit = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

  // Lo que daría por gramo cuando le pides demasiado. Cuanto más te pasas, menos: pedir una barbaridad no sirve para que te digan su tope
  function wouldGive(details, unit) {
    const from = Math.min(details.ceiling * 0.92, Math.max(details.statedUnitBudget, details.street * 0.95));
    const give = IC.State.clamp(0.6 - (unit / details.ceiling - 1) * 1.1, 0.05, 0.6) * (0.75 + Math.random() * 0.5);
    return from + (details.ceiling * 0.97 - from) * give;
  }

  function weighOffer(state, msg, strainId, qualityId, grams, price, pitchTone, shortMode, photo, mem, asTop) {
    const eff = IC.State.getEffectiveStats(state);
    const reqStrainId = msg.requestedStrainId || 'og_kush';
    const wantsAny = !msg.picked && (reqStrainId === 'any' || !!msg.isOutgoing);
    const sameStrain = wantsAny || strainId === reqStrainId;
    const urgencyInfo = URGENCY_META[msg.urgency] || URGENCY_META.neutral;

    // El cliente NO sabe la calidad (estrellas) antes de recibirla:
    // juzga por variedad, precio que pides, CONFIANZA en tu palabra y SU CONOCIMIENTO en porros (Novato/Habitual/Entendido).
    const contact = (state.phone && state.phone.contacts ? state.phone.contacts : []).find(
      (c) => c.id === msg.contactId
    );
    // Que te pregunte qué más llevas no abre la puerta a la que te acaba de rechazar
    const wantsOther = !!msg.askedOther && !IC.Chat.saidNo(msg, strainId);
    const dealsWithClient = contact ? contact.deals || 0 : 0;
    const clientTrust = contact ? contact.trust || 40 : 25;
    const isNewClient = !!msg.isReferral || dealsWithClient === 0;
    const knowledge = getContactKnowledge(state, msg.contactId, msg);
    const eye = knowledge.id === 'entendido';
    // La ha elegido en la foto de todo y te acaba de preguntar a cuánto está
    const asksPrice = !!msg.ask && msg.ask.kind === 'howmuch';

    const baseNeutraUnit = IC.Catalog.fairUnit(strainId, 'neutra', grams);
    const topRefUnit = IC.Catalog.getStreetPricePerGram(strainId, 'excelente');
    const askedUnit = price / Math.max(1, grams);

    const reqGramsSafe = Math.max(1, msg.requestedGrams || 2);
    const trusted = mem && mem.ok ? askedUnit : 0;
    const saidUnit = msg.clientBudget ? msg.clientBudget / reqGramsSafe : baseNeutraUnit;
    // Lo que trae pensado sale de lo que te pagó: no es una excusa para subirle otro tanto cada vez
    const statedUnitBudget = mem && !mem.ok ? Math.min(saidUnit, Math.max(baseNeutraUnit, IC.People.usualUnit(contact))) : saidUnit;
    const baselineExpectedUnit = Math.max(baseNeutraUnit, statedUnitBudget);
    // Nadie paga el triple de lo que cuesta en la calle. Lo que ya te ha pagado, sí; y lo que ha dicho que paga, si no ve que es peor
    const sees = eye && (!!photo || IC.Chat.hasSeen(msg, { strainId, qualityId }));
    const worse = sees && IC.Catalog.WEED_QUALITIES[qualityId].tier < 2;
    const buyer = contact || IC.People.personOf(state, msg);
    const how = { q: qualityId, seen: sees, pitch: pitchTone === 'premium', grams, trust: clientTrust };
    const ceiling = !buyer
      ? Infinity
      : Math.max(IC.People.topUnit(buyer, strainId, how), mem ? mem.unit * 1.005 : 0, sameStrain && !worse ? saidUnit : 0);

    // Solo es "venta Premium / cara" si pides por gramo bastante MAS de lo que el propio cliente ya esperaba pagar
    const premiumPitch =
      (pitchTone === 'premium' && askedUnit > baselineExpectedUnit * 1.12) ||
      askedUnit >= Math.max(baseNeutraUnit * 1.45, statedUnitBudget * 1.25);
    // A lo que ya ha pagado no hay que convencerle de que lo vale
    const isPremiumAsk = (premiumPitch || !!asTop) && !trusted;

    // Cantidad parcial: el cliente pidió más gramos de los que le ofreces
    const isPartialGrams = (!msg.isOutgoing || !!msg.picked) && grams < reqGramsSafe;
    const ownedForReq = wantsAny
      ? IC.State.getTotalGrams(state)
      : (state.street.inventory || [])
          .filter((l) => l.strainId === strainId)
          .reduce((s, l) => s + (l.grams || 0), 0);
    const isActuallyShort = isPartialGrams && ownedForReq <= grams;
    const isHoldingBack = isPartialGrams && ownedForReq > grams;
    const effectiveShortMode = !isPartialGrams
      ? null
      : isActuallyShort
      ? 'truth_empty'
      : shortMode === 'reserved'
      ? 'reserved'
      : 'white_lie';

    // Cuánto €/g está dispuesto a CREERSE que merece la pena según confianza + conocimiento + Labia + pases
    const trustNorm = IC.State.clamp(clientTrust / 100, 0, 1);
    const dealsBonusNorm = Math.min(0.22, dealsWithClient * 0.045);
    const labiaNorm = Math.min(0.25, Math.max(0, eff.labia - 2) * 0.045);
    const pitchCredFactor = IC.State.clamp((trustNorm * 0.85 + dealsBonusNorm + labiaNorm) * (knowledge.capMult || 1.0), 0.1, 1.35);

    // Techo creíble por gramo si les vendes calidad superior: interpola desde baseNeutraUnit hasta topRefUnit
    const credibilityCapUnit = Math.min(ceiling, Math.max(
      statedUnitBudget,
      trusted,
      baseNeutraUnit + (topRefUnit - baseNeutraUnit) * Math.min(1.18, pitchCredFactor)
    ));

    const trustPriceExp = clientTrust >= 75 ? 1.45 : clientTrust >= 55 ? 1.2 : 1.0;
    const expectedUnit = Math.max(baseNeutraUnit, Math.round(baseNeutraUnit * trustPriceExp), trusted);
    // Si te ha preguntado qué más llevas, lo que traía para gastar vale también para otra variedad
    const refUnit = sameStrain || wantsOther || msg.haggling ? Math.max(expectedUnit, statedUnitBudget) : expectedUnit;
    const fairTotal = refUnit * grams;

    const baseBudget = msg.clientBudget ? statedUnitBudget * reqGramsSafe : Math.max(6, reqGramsSafe * refUnit);
    const scaledBudget = (baseBudget / reqGramsSafe) * grams;
    const labiaBoost = Math.max(0, eff.labia - 3) * 0.06;
    const maxWillingNormal = Math.max(fairTotal * 1.22, scaledBudget * (1.22 + labiaBoost));
    const maxWillingPremium = Math.max(maxWillingNormal, credibilityCapUnit * grams * (1.06 + labiaBoost * 0.5));

    const priceRatioFair = price / Math.max(1, fairTotal);
    const priceRatioBudget = price / Math.max(1, isPremiumAsk ? maxWillingPremium : maxWillingNormal);

    const reasons = [];
    let score = 0;

    if (sameStrain) {
      score = (msg.isOutgoing ? 78 : 86) + urgencyInfo.sameMod;
      if (msg.picked) {
        score += 8;
        reasons.push('La ha elegido en tu foto (+8%)');
      } else if (msg.isOutgoing) reasons.push('Le escribes tú primero');
      if (dealsWithClient > 0) score += Math.min(12, dealsWithClient * 3);

      if (isPremiumAsk) {
        // Estás pidiendo más dinero asegurando mejor calidad: mandan su CONFIANZA + su CONOCIMIENTO en porros
        const credRatio = askedUnit / Math.max(1, credibilityCapUnit);
        if (knowledge.id === 'entendido') {
          score += knowledge.premiumMod || 14;
          reasons.push('🔥 Entendido: valora calidad Top (+14%)');
        } else if (knowledge.id === 'novato') {
          score += knowledge.premiumMod || -10;
          reasons.push('🌱 Novato: no entiende precios tan altos (-10%)');
        }

        if (clientTrust >= 65) {
          score += 10;
          reasons.push(`Confía en tu palabra (Conf. ${clientTrust})`);
        } else if (clientTrust >= 45) {
          score += 2;
          reasons.push(`Confianza media (${clientTrust})`);
        } else {
          score -= 22;
          reasons.push(`Poca confianza (${clientTrust}) para ${IC.State.dots(Math.round(askedUnit))}€/g`);
        }

        if (pitchTone === 'premium') {
          const pitchBoost = clientTrust >= 45 || knowledge.id === 'entendido' ? 10 : 4;
          score += pitchBoost;
          reasons.push(`Vendes calidad top (+${pitchBoost}%)`);
        }

        if (credRatio > 1.0) {
          score -= (credRatio - 1.0) * 95;
          reasons.push(`Duda que valga ${IC.State.dots(Math.round(askedUnit))}€/g`);
        } else if (credRatio <= 0.85) {
          score += 6;
          reasons.push('Precio top razonable para él');
        }
      } else if (priceRatioFair > 1.05) {
        score -= (priceRatioFair - 1.05) * 110;
        reasons.push('Precio alto');
      } else if (priceRatioFair < 0.92) {
        score += Math.min(12, Math.round((1 - priceRatioFair) * 45));
        reasons.push('Buen precio');
      }
    } else {
      // Ofrecer una variedad DISTINTA a la que pidió
      if (isNewClient) {
        score = 22;
        reasons.push('Cliente nuevo (busca lo que pidió)');
      } else if (dealsWithClient <= 2) {
        score = 36;
        reasons.push(`Poco trato (${dealsWithClient} pases)`);
      } else if (dealsWithClient <= 5) {
        score = 48;
        reasons.push(`Habitual (${dealsWithClient} pases)`);
      } else {
        score = 56;
        reasons.push(`Cliente fijo (${dealsWithClient} pases)`);
      }

      score += urgencyInfo.subMod;
      if (wantsOther) {
        score += 16;
        reasons.unshift('Te ha preguntado qué más llevas (+16%)');
      }
      const talk = IC.Breed.talk(state, strainId, contact); // Lo que le suena, si es una que has creado tú
      if (talk) {
        score += talk.score;
        reasons.push(talk.reason);
      }
      if (urgencyInfo.id === 'urgent') reasons.push('Tiene prisa (+18%)');
      else if (urgencyInfo.id === 'patient') reasons.push('Sin prisa (-18%)');

      if (!isNewClient) {
        score += Math.round((clientTrust - 50) * 0.2);
      }

      // Sinergia de linaje botánico (Índica / Sativa / Híbrida) al ofrecer otra variedad
      const offSt = IC.Catalog.WEED_STRAINS[strainId];
      const reqSt = IC.Catalog.WEED_STRAINS[reqStrainId];
      if (offSt && reqSt && offSt.lineage && reqSt.lineage) {
        const offLin = IC.Catalog.WEED_LINEAGES && IC.Catalog.WEED_LINEAGES[offSt.lineage];
        const reqLin = IC.Catalog.WEED_LINEAGES && IC.Catalog.WEED_LINEAGES[reqSt.lineage];
        if (offSt.lineage === reqSt.lineage) {
          score += 14;
          reasons.push(`Mismo linaje ${offLin ? offLin.short : offSt.lineage} (+14%)`);
        } else if (offSt.lineage === 'hibrida' || reqSt.lineage === 'hibrida') {
          score += 7;
          reasons.push('Cruce Híbrida compatible (+7%)');
        } else {
          score -= 6;
          reasons.push(`Quería ${reqLin ? reqLin.short : reqSt.lineage}, no ${offLin ? offLin.short : offSt.lineage} (-6%)`);
        }
      }

      if (isPremiumAsk) {
        const credRatio = askedUnit / Math.max(1, credibilityCapUnit);
        if (knowledge.id === 'entendido') {
          score += 10;
          reasons.push('🔥 Entendido: le interesa crema (+10%)');
        }
        if (pitchTone === 'premium' && clientTrust >= 50) {
          score += 8;
          reasons.push('Se fía de que traes crema (+8%)');
        }
        if (credRatio > 0.95) {
          score -= (credRatio - 0.95) * 110;
          reasons.push('Cara para cambiar de variedad');
        }
      } else if (priceRatioFair > 1.0) {
        score -= (priceRatioFair - 1.0) * 140;
        reasons.push('Cara para ser otra variedad');
      } else if (priceRatioFair < 0.92) {
        const discBonus = Math.min(15, Math.round((1 - priceRatioFair) * 55));
        score += discBonus;
        reasons.push(`Rebaja (+${discBonus}%)`);
      }
    }

    if (priceRatioBudget > 1.0) {
      score -= (priceRatioBudget - 1.0) * (isPremiumAsk ? 85 : 120);
      reasons.push(isPremiumAsk ? 'Se le va mucho de bolsillo' : 'Supera su presupuesto');
    }

    const reqG = msg.requestedGrams || 2;
    if (grams > reqG * 2) {
      score -= 18;
      reasons.push('Demasiados gramos');
    } else if (isPartialGrams) {
      const gramsRatio = grams / Math.max(1, reqG);
      const fairForPartial = !isPremiumAsk && askedUnit <= statedUnitBudget * 1.06 && price <= Math.max(baseBudget, fairTotal);
      if (sameStrain && fairForPartial) {
        if (gramsRatio >= 0.5) {
          const partialBonus = effectiveShortMode === 'reserved' ? 3 : 7;
          score += partialBonus;
          reasons.push(
            isActuallyShort
              ? `Solo tienes ${grams}g y precio justo (+${partialBonus}%)`
              : effectiveShortMode === 'white_lie'
              ? `Le dices que solo quedan ${grams}g (+${partialBonus}%)`
              : `Le guardas el resto, precio justo (+${partialBonus}%)`
          );
        } else {
          // Pide mucho menos de la mitad (ej: 1g de 5g): alguien muy fumón puede quedarse corto
          const shortPen = Math.round((knowledge.id === 'entendido' && urgencyInfo.id === 'patient' ? 12 : 4) + (0.5 - gramsRatio) * 30);
          score -= shortPen;
          reasons.unshift(`Quería ${reqG}g, se le queda corto (-${shortPen}%)`);
        }
      } else if (gramsRatio < 0.5) {
        score -= 8;
        reasons.push(`Poca cantidad frente a ${reqG}g`);
      }
    }

    // Seguir la conversación: ceder ayuda, marear cansa
    const last = IC.Chat.lastOffer(msg);
    if (last && !msg.counterOffer && IC.Chat.sameDeal(msg, last, { strainId, qualityId, photo: photo && eye }) && grams >= last.grams && price < last.price) {
      // Si el regateo lo ha pedido él, una rebaja de verdad casi siempre le vale
      const begged = msg.ask && msg.ask.kind === 'price';
      const eased = Math.min(begged ? 40 : 24, Math.round((1 - price / last.price) * (begged ? 200 : 90)));
      score += eased;
      reasons.unshift(`Le has bajado el precio (+${eased}%)`);
    }
    const tries = (msg.rounds || 0) - (msg.menu ? 1 : 0); // Enseñarle lo que llevas no cuenta como darle vueltas
    if (tries >= 2 && !asksPrice) {
      score -= (tries - 1) * 8;
      reasons.push('Se está cansando de darle vueltas');
    }

    // Cómo le has pesado las otras bolsas
    const weight = (contact && contact.weight) || 0;
    if (weight) {
      score += weight * (weight > 0 ? 3 : 4);
      reasons.push(weight > 0 ? `Sabe que le echas de más (+${weight * 3}%)` : `Le diste bolsas cortas (${weight * 4}%)`);
    }

    // Con foto delante, quien entiende juzga la calidad
    if (photo || IC.Chat.hasSeen(msg, { strainId, qualityId })) {
      const seen = IC.Chat.photoOdds({ strainId, qualityId }, clientTrust, isPremiumAsk, eye);
      if (seen) {
        score += seen.score;
        reasons.push(seen.reason);
      }
    }

    score += (eff.labia - 3) * 3;
    let maxCap = sameStrain ? (isPremiumAsk ? 92 : 97) : wantsOther ? 90 : 82;
    // La confianza convence, pero no pone dinero en el bolsillo ni gasta lo que tiene en casa
    const life = IC.People.judge(state, msg, grams, price, mem);
    if (life) {
      score += life.score;
      reasons.unshift(...life.reasons);
    }
    if (mem) {
      const up = askedUnit / mem.unit - 1;
      score += mem.same ? 20 + Math.min(12, Math.max(0, -up) * 45) : mem.ok ? -30 - up * 250 : -Math.min(12, up * 40);
    }
    // Sobre la mesa hay una contraoferta suya: cuenta lo cerca que te quedes de ella
    const offer = { strainId, qualityId, grams, price, photo: photo && eye };
    const odds = IC.Chat.haggleOdds(state, msg, offer, score, !!mem && !!mem.same) || IC.Chat.afterNo(state, msg, offer, IC.State.clamp(score, 5, maxCap));
    if (odds) {
      score = odds.score;
      maxCap = 97;
      reasons.unshift(odds.reason);
    }
    const again = !!odds && !!odds.again;
    // Hasta lo que cree que cuesta no hay nada que pensar. De ahí a lo más que daría, cada vez más. Pasado eso, casi nadie
    const pull = askedUnit / ceiling;
    const over = pull > 1.004;
    const from = Math.max(expectedUnit, sameStrain ? statedUnitBudget : 0, buyer ? IC.People.believes(buyer, strainId, how) : 0);
    const drag = over ? 24 + (pull - 1) * 600 : trusted || odds || askedUnit <= from ? 0 : 24 * IC.State.clamp((askedUnit - from) / Math.max(0.5, ceiling - from), 0, 1);
    const chance = again || (life && life.block) || pull > 1.4 ? 0 : IC.State.clamp(Math.round(Math.min(score, maxCap) - drag), pull > 1.1 ? 0 : 5, maxCap);
    const street = buyer ? IC.People.knownPrice(buyer, strainId, how) : baseNeutraUnit;
    let limit = '';
    if (over && !again) {
      // Si no sabe lo que le vendes, el problema es ese. Si lo sabe, es el precio
      const blind = !sees && street < IC.Catalog.fairUnit(strainId, qualityId, grams) * 0.97;
      limit = !blind ? `En la calle está a ${IC.State.dots(euroUnit(street))} €/g` : how.pitch ? 'No se cree que sea tan buena' : 'No le has dicho que es de la buena';
      if (chance < 40) reasons.push(limit);
      else reasons.unshift(limit);
    }
    if (life && life.sore) {
      const note = `La última vez no fuiste (-${life.sore.pen}%)`;
      if (chance < 40) reasons.push(note);
      else reasons.unshift(note);
    }
    if (mem && !mem.t) {
      const then = `${IC.State.dots(euroUnit(mem.was || mem.unit))}€/g`;
      const note = mem.moved ? `Te la pagó a ${then}, pero ha ${mem.moved === 'sube' ? 'subido' : 'bajado'}` : `${mem.same ? 'Ya te la pagó' : 'Antes se la dejabas'} a ${then}`;
      // El móvil enseña el principio de la lista si pinta bien y el final si pinta mal
      if (chance < 40) reasons.push(note);
      else reasons.unshift(note);
    }

    return {
      chance,
      again,
      photo: photo && eye,
      qualityId,
      life,
      sameStrain,
      isNewClient,
      dealsWithClient,
      clientTrust,
      knowledge,
      isPremiumAsk,
      premiumPitch,
      known: mem,
      isPartialGrams,
      isActuallyShort,
      isHoldingBack,
      effectiveShortMode,
      reqGramsSafe,
      statedUnitBudget,
      credibilityCapUnit: Math.round(credibilityCapUnit),
      ceiling,
      over,
      limit,
      sees,
      street,
      urgencyInfo,
      reasons,
    };
  }

  function computeNegotiationChance(state, msg, strainId, qualityId, grams, price, pitchTone, shortMode) {
    return computeNegotiationDetails(state, msg, strainId, qualityId, grams, price, pitchTone, shortMode).chance;
  }

  // Lo que le escribes al ofrecer. El móvil enseña este mismo texto antes de enviarlo
  function buildOfferLine(msg, strainId, g, p, details, vCurr) {
    const next = IC.Chat.offerLine(msg, strainId, g, p, details, vCurr);
    if (next) return next;
    const top = details.isPremiumAsk;
    const reserved = details.effectiveShortMode === 'reserved';
    const tier = (q) => (IC.Catalog.WEED_QUALITIES[q] || { tier: 1 }).tier;
    const again = details.known && details.known.same && tier(details.qualityId) >= tier(details.known.q);
    const words = IC.Voice.goods({
      g,
      p,
      st: IC.Catalog.WEED_STRAINS[strainId].name,
      req: (IC.Catalog.WEED_STRAINS[msg.requestedStrainId] || IC.Catalog.WEED_STRAINS.og_kush).name,
      h: IC.State.formatVirtualHM(IC.Chat.meetAt(msg, vCurr)),
      a: IC.State.firstName(msg.sender),
    });
    const few = details.isPartialGrams ? (reserved ? '_reserva' : '_poco') : '';
    const key = msg.isOutgoing
      ? `of_hola${IC.Chat.isOldNo(msg, strainId) ? '_insiste' : again ? '_igual' : top ? '_top' : ''}`
      : details.sameStrain
      ? `of${few || '_tengo'}${top ? '_top' : ''}`
      : `of_otra${top && few ? '_poco' : few}${top ? '_top' : ''}`;
    return IC.Voice.fixed(`${msg.id}|${strainId}`, null, key, words);
  }

  function submitChatOffer(state, msgId, strainId, qualityId, grams, price, now, pitchTone, shortMode, photo) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.kind !== 'client_order' || msg.status !== 'unread') return fail('Este chat ya está cerrado.');

    const g = Math.max(1, Math.floor(Number(grams) || 1));
    const p = Math.max(1, Math.round(Number(price) || 1));
    const lot = state.street.inventory.find((l) => l.strainId === strainId && l.qualityId === qualityId);
    if (!lot || lot.grams < g) return fail(`No tienes ${g}g de esa variedad y calidad.`);

    const stDef = IC.Catalog.WEED_STRAINS[strainId];
    const qDef = IC.Catalog.WEED_QUALITIES[qualityId];
    const reqStrainId = msg.requestedStrainId || 'og_kush';
    const wantsAny = !msg.picked && (reqStrainId === 'any' || !!msg.isOutgoing);
    const reqDef = wantsAny ? null : IC.Catalog.WEED_STRAINS[reqStrainId];
    IC.Chat.setMeet(msg, vCurr);
    const horaStr = IC.State.formatVirtualHM(msg.meetAtV || vCurr + 30);

    if (!photo && IC.Chat.isFirm(msg, { strainId, qualityId, grams: g, price: p })) {
      msg.lastOffer.qualityId = qualityId;
      return IC.Chat.answer(state, msgId, 'firm', ts);
    }

    const details = computeNegotiationDetails(state, msg, strainId, qualityId, g, p, pitchTone, shortMode, !!photo);
    const sameStrain = details.sameStrain;
    const isPremium = details.isPremiumAsk;
    const isPartial = details.isPartialGrams;
    const sMode = details.effectiveShortMode;

    if (!msg.chatLog) {
      msg.chatLog = msg.isOutgoing ? [] : [{ from: 'client', text: msg.text, vMin: msg.vMin || vCurr }];
    }

    // El cliente no sabe la calidad antes de recibir la bolsa:
    // si le ofreces menos gramos de los que pidió, le explicas por qué (verdad o excusa)
    // msg.resume: esto ya se lo habías escrito, pero primero te ha echado en cara que no fueras a la última cita
    const myLine = buildOfferLine(msg, strainId, g, p, details, vCurr);
    msg.lastOfferedQualityId = qualityId;
    const line = { from: 'me', text: myLine, vMin: vCurr, qualityId };
    if (photo && !IC.Chat.hasSeen(msg, { strainId, qualityId })) {
      line.pic = IC.Chat.budPic({ strainId, qualityId, grams: g });
      IC.Chat.markSeen(state, msg, { strainId, qualityId });
    }
    if (!msg.resume) msg.chatLog.push(line);
    if (!msg.resume && IC.Chat.sulk(state, msg, details.life, vCurr, { kind: 'offer', strainId, qualityId, grams: g, price: p, pitchTone: pitchTone || null, shortMode: shortMode || null, photo: !!photo })) {
      IC.State.saveState(state);
      return ok(`${msg.sender} no se ha olvidado de la última cita.`, { countered: msg.status === 'unread' });
    }
    // Si entiende, la ha visto y la quiere igual, luego no puede decir que le vendiste humo
    msg.pitchedAsPremium = details.premiumPitch && !(qDef.tier < 2 && IC.Chat.knowsLot(msg, { strainId, qualityId }));

    const chance = details.chance;
    const offer = { strainId, qualityId, grams: g, price: p, pitchedAsPremium: msg.pitchedAsPremium, shortMode: sMode === 'reserved' ? 'reserved' : 'white_lie' };
    const prevCo = msg.counterOffer;
    const prevOffer = IC.Chat.lastOffer(msg);
    msg.counterOffer = null;
    msg.rounds = (msg.rounds || 0) + 1;
    // ¿Es el primer precio que oye? Preguntarte a cuánto está empieza de nuevo
    const tries = msg.ask && msg.ask.kind === 'howmuch' ? 1 : msg.rounds - (msg.menu ? 1 : 0);
    msg.lastOffer = offer;
    msg.offered = (msg.offered || []).concat(strainId);
    msg.ask = null;

    // Cada uno contesta a su manera (core/voice.js)
    const who = IC.People.personOf(state, msg);
    const locName = IC.Catalog.STREET_LOCATIONS[msg.locationId]?.name || '';
    const words = IC.Voice.goods({ g, p, st: stDef.name, h: horaStr, w: locName, req: reqDef && reqDef.name, pide: `${details.reqGramsSafe}g`, ahora: `${IC.State.dots(euroUnit(p / g))}€` });
    const speak = (key, more) => IC.Voice.say(who, key, more ? Object.assign({}, words, more) : words);
    const kId = (details.knowledge && details.knowledge.id) || 'habitual';
    const isNovato = kId === 'novato';
    const isEntendido = kId === 'entendido';
    const known = details.known;
    // Lo que pagó la otra vez, con lo que haya pasado desde entonces en la calle
    const thenKey = !known || !known.moved ? 'antes' : known.moved === 'sube' ? 'antes_sube' : 'antes_baja';
    const then = known ? `${IC.State.dots(euroUnit(known.was || known.unit))}€` : '';

    if (msg.isTrap || (chance > 0 && Math.random() * 100 <= chance)) {
      const owes = IC.Chat.seal(msg, offer, details.life);
      const trusts = details.clientTrust >= 60;
      const key = !msg.isTrap && IC.Chat.isOldNo(msg, strainId)
        ? 'si_insiste'
        : msg.isTrap && details.over
        ? 'trampa_cara' // Quien dice que sí a cualquier precio no está mirando el precio
        : isPremium && isNovato
        ? trusts ? 'top_novato_fia' : 'top_novato'
        : isPremium && isEntendido
        ? trusts ? 'top_entiende_fia' : 'top_entiende'
        : isPremium
        ? trusts ? 'top_fia' : 'top'
        : known && known.same
        ? known.moved === 'sube' && p / g > known.was * 1.02 ? 'si_sube' : known.t || p / g < (known.was || known.unit) * 0.95 ? 'si_barata' : 'si_igual'
        : known && !known.t
        ? known.moved === 'baja' && p / g <= known.was * 1.02 ? 'si_baja' : 'si_cara'
        : msg.isOutgoing
        ? 'si_saliente'
        : isPartial && sameStrain
        ? 'si_poco'
        : sameStrain
        ? 'si'
        : details.urgencyInfo.id === 'urgent'
        ? 'si_otra_urge'
        : !details.isNewClient
        ? 'si_otra'
        : 'si_otra_nuevo';
      let acceptLine = speak(key);
      const fameLine = known || (isPremium && !sameStrain) ? '' : IC.Breed.says(state, strainId, reqStrainId === strainId); // Una de las tuyas, que no se ve en ningún otro sitio
      if (fameLine) acceptLine = `${fameLine} ${g}g por ${IC.State.dots(p)}€, a las ${horaStr} en ${locName}.`;
      // Si ya llevabais un rato hablando, cierra contestando a lo último
      if (msg.rounds > 1) acceptLine = IC.Chat.dealLine(msg, prevCo, prevOffer, offer, `Nos vemos a las ${horaStr} en ${locName}.`, who);
      if (owes) {
        acceptLine = speak('si_debe', { lleva: `${IC.State.dots(msg.shortOffer)}€`, falta: `${IC.State.dots(p - msg.shortOffer)}€` });
      }
      msg.chatLog.push({ from: 'client', text: acceptLine, vMin: vCurr });
      IC.Skills.practice(state, 'labia', msg.haggling || msg.held || prevCo ? 0.14 : 0.07); // Regatear enseña más
      IC.Chat.planFollowUp(state, msg, vCurr);
      IC.State.addLog(state, `📱 Acuerdo con ${msg.sender}: ${g}g ${stDef.name} (${qDef.name}) por ${IC.State.dots(p)}€ a las ${horaStr}.`, 'success', ts);
      IC.Tell.deal(state, msg);
      IC.State.saveState(state);
      return ok(`¡Trato cerrado! ${g}g por ${IC.State.dots(p)}€ a las ${horaStr}.`, { accepted: true });
    }

    const life = details.life;
    if (life && life.block) {
      // Si además es una burrada, lo primero es el precio: ni lo pide fiado ni se lleva menos a eso
      if (!details.over && IC.Chat.askCredit(state, msg, life, offer, vCurr)) {
        IC.State.saveState(state);
        return ok(`A ${msg.sender} no le llega y te pide que le fíes.`, { countered: true });
      }
      const dear = details.over || (known && !known.same);
      const unit = Math.min(p / g, known && !known.same ? known.unit : details.over ? wouldGive(details, p / g) : Infinity);
      const fits = Math.min(dear ? g : g - 1, Math.floor((life.wallet + 0.01) / Math.max(0.5, unit)));
      if (life.block === 'dinero' && fits >= 1 && tries <= 2 && ((life.who.trust || 0) >= 30 || (dear && Math.random() < 0.7))) {
        const fitPrice = Math.max(1, Math.min(life.wallet, p - 1, Math.round(unit * fits)));
        const all = fits === g; // Dinero para eso sí tiene: lo que no paga es ese precio
        msg.counterOffer = { strainId, qualityId, grams: fits, price: fitPrice, pitchedAsPremium: details.premiumPitch };
        msg.chatLog.push({
          from: 'client',
          text: speak(all ? (known && !known.t ? thenKey : details.sees ? 'techo_ve' : 'techo') : prevCo ? 'no_llega2' : 'no_llega', {
            c: `${IC.State.dots(fitPrice)}€`,
            lleva: `${IC.State.dots(life.wallet)}€`,
            ug2: fits === 1 ? 'un gramo' : `${fits}g`,
            antes: then,
          }),
          vMin: vCurr,
        });
        IC.State.saveState(state);
        return ok(all ? `A ${msg.sender} le parece carísimo: te ofrece ${IC.State.dots(fitPrice)}€.` : `A ${msg.sender} no le llega: te pide ${fits}g por ${IC.State.dots(fitPrice)}€.`, { countered: true });
      }
      msg.chatLog.push({ from: 'client', text: IC.People.refusal(life, p), vMin: vCurr });
      IC.Chat.drop(state, msg, vCurr, 180);
      IC.State.addLog(state, `📱 ${msg.sender} no te compra: ${life.why.toLowerCase()}.`, 'info', ts);
      IC.State.saveState(state);
      return ok(`${msg.sender}: ${life.why.toLowerCase()}.`);
    }

    IC.Chat.noteNo(msg, offer);
    if (details.again && !prevCo) {
      const more = IC.Chat.stillNo(state, msg, offer, prevOffer, vCurr);
      IC.State.saveState(state);
      return more ? ok(`A eso ${msg.sender} ya te ha dicho que no.`, { countered: true }) : ok(`${msg.sender} se cansa de que le ofrezcas lo mismo.`);
    }

    // Al precio que ya te pagó no se queja: o hoy le viene mal, o te pide una rebaja pequeña
    if (known && known.same && !prevCo) {
      const soft = life && msg.isOutgoing ? life.soft : '';
      const less = Math.min(p - 1, Math.max(2, Math.round(p * 0.92)));
      const broke = life && less > life.wallet;
      if (soft || broke || tries > 1) {
        const no = soft === 'queda' ? speak('noigual_queda') : soft ? speak('noigual_horas') : broke ? IC.People.refusal(life, p) : speak('noigual');
        msg.chatLog.push({ from: 'client', text: no, vMin: vCurr });
        IC.Chat.drop(state, msg, vCurr);
        IC.State.addLog(state, `📱 ${msg.sender} hoy no te compra ${stDef.name}.`, 'info', ts);
        IC.State.saveState(state);
        return ok(`${msg.sender} hoy no te compra.`);
      }
      if (p > 2) {
        msg.counterOffer = { strainId, qualityId, grams: g, price: less, pitchedAsPremium: details.premiumPitch };
        msg.chatLog.push({
          from: 'client',
          text: speak(known.moved === 'sube' && p / g > known.was ? 'rebaja_sube' : 'rebaja', { c: `${IC.State.dots(less)}€` }),
          vMin: vCurr,
        });
        IC.State.saveState(state);
        return ok(`${msg.sender} te pide una rebaja pequeña: ${IC.State.dots(less)}€.`, { countered: true });
      }
    }

    // Se la subes: se acuerda de lo que pagó y te ofrece lo mismo
    const before = known && !known.same ? Math.min(p - 1, Math.round(known.unit * g)) : 0;
    if (before > 0 && tries === 1 && (!life || before <= life.wallet)) {
      msg.counterOffer = { strainId, qualityId, grams: g, price: before, pitchedAsPremium: details.premiumPitch };
      msg.chatLog.push({
        from: 'client',
        text: speak(known.t ? 'techo' : thenKey, { c: `${IC.State.dots(before)}€`, antes: then }),
        vMin: vCurr,
      });
      IC.State.saveState(state);
      return ok(known.moved ? `${msg.sender} sabe a cuánto está hoy y te ofrece ${IC.State.dots(before)}€.` : `${msg.sender} te ofrece lo que pagó la otra vez: ${IC.State.dots(before)}€.`, { countered: true });
    }

    // Le pides mucho más de lo que suele pagar, o de lo que cuesta: te dice lo que sí pagaría
    const steep = !!life && life.stretch > 0 && details.clientTrust >= 40;
    if (life && tries === 1 && sameStrain && (steep || (details.over && (details.clientTrust >= 40 || Math.random() < 0.7)))) {
      const top = Math.max(1, Math.min(p - 1, life.wallet, Math.round(Math.min(steep ? life.fairUnit : Infinity, wouldGive(details, p / g)) * g)));
      msg.counterOffer = { strainId, qualityId, grams: g, price: top, pitchedAsPremium: details.premiumPitch };
      msg.chatLog.push({
        from: 'client',
        text: speak(details.over ? (details.sees ? 'techo_ve' : 'techo') : 'pasada', { c: `${IC.State.dots(top)}€` }),
        vMin: vCurr,
      });
      IC.State.saveState(state);
      return ok(`A ${msg.sender} le parece carísimo: te ofrece ${IC.State.dots(top)}€.`, { countered: true });
    }

    // Ahora que ve en la foto lo que es, lo que ofrecía antes le parece mucho
    if (prevCo && details.sees && prevCo.price > details.ceiling * prevCo.grams) prevCo.price = Math.max(1, Math.floor(details.ceiling * 0.97 * prevCo.grams));
    if (prevCo && IC.Chat.holdFirm(msg, prevCo, offer, vCurr, who)) {
      IC.State.saveState(state);
      return ok(`${msg.sender} no pasa de ${IC.State.dots(prevCo.price)}€. ¿Aceptas?`, { countered: true });
    }

    const willingRefTotal = isPremium
      ? Math.max(g * 3, Math.round(details.credibilityCapUnit * g))
      : Math.max(IC.Catalog.getStreetPricePerGram(strainId, 'neutra'), sameStrain ? details.statedUnitBudget : 0) * g; // Nunca menos de lo que te dijo que llevaba
    const canCounter = sameStrain
      ? tries === 1 && chance >= 26
      : tries === 1 && chance >= 38 && (details.urgencyInfo.id === 'urgent' || !details.isNewClient) && Math.random() < 0.45;

    if (canCounter) {
      const targetPrice = Math.max(
        g * 2,
        Math.round((p + Math.min(p - 1, willingRefTotal)) / 2)
      );
      // Regatear dos euros en doscientos no es regatear
      const finalCounter = Math.max(1, Math.min(targetPrice >= p ? Math.max(g * 2, p - 2) : targetPrice, Math.floor(details.ceiling * g), p >= 20 ? Math.floor(p * 0.95) : p));
      msg.counterOffer = { strainId, qualityId, grams: g, price: finalCounter, pitchedAsPremium: details.premiumPitch };
      const counterLine = speak(isPremium ? (isNovato ? 'contra_top_novato' : isEntendido ? 'contra_top_entiende' : 'contra_top') : sameStrain ? 'contra' : 'contra_otra', { c: `${IC.State.dots(finalCounter)}€` });
      msg.chatLog.push({ from: 'client', text: counterLine, vMin: vCurr });
      IC.State.saveState(state);
      return ok(`${msg.sender} contraoferta ${IC.State.dots(finalCounter)}€. ¿Aceptas?`, { countered: true });
    }

    if (IC.Chat.afterReject(state, msg, details, offer, vCurr, prevCo)) {
      IC.State.saveState(state);
      return ok(`A ${msg.sender} no le convence, pero sigue hablando.`, { countered: true });
    }
    IC.Chat.drop(state, msg, vCurr);
    const rejectLine = speak(
      prevCo
        ? 'no_regateo'
        : isPremium && isNovato
        ? details.clientTrust >= 60 ? 'no_top_novato_fia' : 'no_top_novato'
        : isPremium && isEntendido
        ? details.clientTrust < 55 ? 'no_top_entiende' : 'no_top_entiende_fia'
        : isPremium
        ? details.clientTrust < 55 ? 'no_top_nuevo' : 'no_top'
        : msg.isOutgoing && !msg.picked
        ? 'no_saliente'
        : isPartial && sameStrain && g / Math.max(1, details.reqGramsSafe) < 0.5
        ? 'no_poco'
        : sameStrain
        ? 'no'
        : msg.picked
        ? 'no_otra_elige'
        : details.isNewClient
        ? 'no_otra_nuevo'
        : details.urgencyInfo.id === 'patient'
        ? 'no_otra_calma'
        : 'no_otra'
    );
    msg.chatLog.push({ from: 'client', text: rejectLine, vMin: vCurr });
    IC.State.addLog(state, `📱 ${msg.sender} rechazó tu oferta (${g}g ${stDef.name} por ${IC.State.dots(p)}€).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`${msg.sender} rechazó tu oferta.`);
  }

  function acceptCounterOffer(state, msgId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || !msg.counterOffer || msg.status !== 'unread') return fail('No hay contraoferta activa.');
    const co = msg.counterOffer;
    const lot = state.street.inventory.find((l) => l.strainId === co.strainId && l.qualityId === co.qualityId);
    if (!lot || lot.grams < co.grams) return fail('Ya no tienes esos gramos.');

    IC.Chat.setMeet(msg, vCurr);
    IC.Chat.seal(msg, Object.assign({}, co, { pitchedAsPremium: !!co.pitchedAsPremium || !!msg.pitchedAsPremium }));
    IC.Chat.planFollowUp(state, msg, vCurr);
    const horaStr = IC.State.formatVirtualHM(msg.meetAtV || vCurr + 30);
    const locName = IC.Catalog.STREET_LOCATIONS[msg.locationId]?.name || '';
    msg.chatLog = msg.chatLog || [];
    msg.chatLog.push({ from: 'me', text: IC.Voice.say(null, 'yo_hecho', { p: `${IC.State.dots(co.price)}€` }), vMin: vCurr });
    msg.chatLog.push({ from: 'client', text: IC.Voice.say(IC.People.personOf(state, msg), 'trato', { h: horaStr, w: locName }), vMin: vCurr });
    IC.State.addLog(state, `📱 Contraoferta aceptada con ${msg.sender}: ${co.grams}g por ${IC.State.dots(co.price)}€ a las ${horaStr}.`, 'success', ts);
    IC.Tell.deal(state, msg);
    IC.State.saveState(state);
    return ok(`Cerrado en ${IC.State.dots(co.price)}€ a las ${horaStr}.`);
  }

  function startOutgoingPitch(state, contactId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    if (IC.State.getTotalGrams(state) <= 0) {
      return fail('No te queda hierba que ofrecer.');
    }
    const contact = (state.phone.contacts || []).find((c) => c.id === contactId);
    if (!contact) return fail('Contacto no encontrado.');
    if (contact.ghosted || contact.blockedByPlayer) {
      return fail(`${contact.name} ya no quiere tratos contigo.`);
    }
    if (!IC.Petty.isOwn(state, contact)) return fail(`A ${contact.name} le vende tu gente.`);
    if ((contact.cooldownUntilV || 0) > vCurr) {
      const remMins = Math.max(1, contact.cooldownUntilV - vCurr);
      return fail(`Acabas de hablar con ${contact.name}. Dale un rato (~${Math.ceil(remMins / 60)}h).`);
    }
    const busyWith = IC.Coop ? IC.Coop.whoIsDealingWith(state, contact.id) : '';
    if (busyWith) return fail(`${contact.name} ya está tratando con ${busyWith}.`);
    const existingActive = state.phone.messages.find(
      (m) =>
        m.contactId === contact.id &&
        (m.kind === 'client_order' || m.kind === 'client_dispute') &&
        (m.status === 'unread' || m.status === 'accepted')
    );
    if (existingActive) {
      return ok(`Ya tienes un chat abierto con ${contact.name}.`, { threadKey: contact.id });
    }

    const phase = IC.State.getDayPhase(vCurr);
    const inPreferred = IC.People.isAwake(contact, vCurr);
    if (!inPreferred && phase.id === 'madrugada') return fail(`${contact.name} no contesta a estas horas.`);
    const meetAtV = Math.ceil((vCurr + 30) / 5) * 5;
    const plan = IC.People.planOrder(contact, vCurr, 6);
    const msg = {
      id: `msg_out_${ts}_${contact.id}`,
      contactId: contact.id,
      sender: contact.name,
      roleTag: contact.relation,
      kind: 'client_order',
      isOutgoing: true,
      locationId: contact.locationId || 'callejon',
      requestedStrainId: 'any',
      requestedGrams: Math.max(1, plan.grams), // Lo que quiere él: lo que llevas encima no lo sabe
      clientBudget: plan.budget,
      urgency: inPreferred ? 'neutral' : 'patient',
      grams: 1,
      payout: 6,
      heat: contact.heat || 2,
      isReferral: false,
      isTrap: false,
      meetAtV,
      expiresAtV: meetAtV + 90,
      text: `Inicias conversación con ${contact.name} para ofrecerle algo de lo que tienes.`,
      chatLog: [],
      status: 'unread',
      ts,
      vMin: vCurr,
    };
    pushPhoneMessage(state, msg);
    IC.State.saveState(state);
    return ok(`Abriendo chat para ofrecer mercancía a ${contact.name}.`, { threadKey: contact.id, msgId: msg.id });
  }

  function resolveClientDispute(state, msgId, choice, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.kind !== 'client_dispute' || msg.status !== 'unread') {
      return fail('Esta conversación ya se resolvió.');
    }

    const contact = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    const eff = IC.State.getEffectiveStats(state);
    const refundAmt = msg.refundAmt || Math.max(2, Math.round((msg.paidNow || 10) * 0.25));
    const pickLine = (arr) => arr[Math.floor(Math.random() * arr.length)];

    msg.chatLog = msg.chatLog || [{ from: 'client', text: msg.text, vMin: msg.vMin || vCurr }];

    if (choice === 'calm') {
      const excuse = {
        missing: 'Se me iría la mano con la báscula, perdona. En la próxima te lo echo de más.',
        strain: 'Se me cruzaron las bolsas, perdona. La próxima te llevas la que pediste.',
        before: 'Es la misma variedad, pero me vino de otra tanda. La próxima te la busco como la de siempre.',
        photo: 'Perdona, metí la mano en la bolsa que no era. La próxima te llevas la de la foto.',
        promise: 'A mí también me la vendieron como buena. En la próxima te lo compenso.',
      }[msg.missing ? 'missing' : msg.why] || 'Es lo que me cuesta a mí. En la próxima te la ajusto y te lo compenso.';
      msg.chatLog.push({ from: 'me', text: excuse, vMin: vCurr });

      const successChance = IC.State.clamp(22 + eff.labia * 4 + (contact ? Math.round((contact.trust || 40) * 0.25) : 0), 12, 95);
      const calmed = Math.random() * 100 <= successChance;
      const delta = calmed ? 6 : -6;
      if (contact) contact.trust = IC.State.clamp((contact.trust || 40) + delta, 0, 100);
      if (calmed) state.moral = IC.State.clamp(state.moral + 2, -100, 100);
      if (msg.missing && contact) contact.owesMore = 1; // Se lo has dicho, y se va a acordar
      msg.chatLog.push({
        from: 'client',
        text: calmed
          ? pickLine(['Bueno... te creo esta vez porque ya nos conocemos. Pero la próxima la pruebo delante de ti.', 'Vale, un despiste lo tiene cualquiera. Que no se repita.'])
          : pickLine(['Sí claro, excusas... No me cuela.', 'Ya, ya. Siempre es culpa de otro. Me lo apunto.']),
        vMin: vCurr,
      });
      msg.status = 'done';
      IC.State.addLog(state, calmed ? `Tranquilizas a ${msg.sender} (+${delta} Confianza).` : `${msg.sender} no se traga la excusa (${delta} Confianza).`, calmed ? 'success' : 'warning', ts);
      IC.State.saveState(state);
      return ok(calmed ? `${msg.sender} se queda más tranquilo (+${delta} de confianza).` : `${msg.sender} no te cree (${delta} de confianza).`);
    }

    if (choice === 'compensate') {
      if (state.cash < refundAmt) {
        return fail(`Necesitas ${IC.State.dots(refundAmt)}€ en efectivo para devolverle esa parte.`);
      }
      state.cash -= refundAmt;
      const tGain = 9;
      const mGain = 2;
      if (contact) contact.trust = IC.State.clamp((contact.trust || 40) + tGain, 0, 100);
      state.moral = IC.State.clamp(state.moral + mGain, -100, 100);

      msg.chatLog.push({
        from: 'me',
        text: `Tienes razón y no quiero malos rollos. Te devuelvo ${IC.State.dots(refundAmt)}€.`,
        vMin: vCurr,
      });
      msg.chatLog.push({ from: 'client', text: `Al menos das la cara. Con los ${IC.State.dots(refundAmt)}€ lo dejamos pasar, pero que no se repita.`, vMin: vCurr });
      msg.status = 'done';
      IC.State.addLog(state, `🎁 Compensaste a ${msg.sender} (-${IC.State.dots(refundAmt)}€, +${tGain} Confianza, +${mGain} Moral).`, 'success', ts);
      IC.Tell.say(state, 'devuelvo', { who: msg.sender, cash: refundAmt });
      IC.State.saveState(state);
      return ok(`Compensaste a ${msg.sender} (-${IC.State.dots(refundAmt)}€, +${tGain} Confianza).`);
    }

    if (choice === 'tough') {
      msg.chatLog.push({
        from: 'me',
        text: 'Es lo que hay. Si no te gusta, búscate a otro.',
        vMin: vCurr,
      });
      state.moral = IC.State.clamp(state.moral - 5, -100, 100);
      state.respect += 1;

      const tLoss = -16;
      if (contact) {
        contact.trust = IC.State.clamp((contact.trust || 40) + tLoss, 0, 100);
        if (contact.trust <= 12) {
          contact.ghosted = true;
          contact.cooldownUntilV = vCurr + 999999;
          msg.chatLog.push({
            from: 'client',
            text: 'Pues que te den por culo. No me vuelvas a escribir en la vida.',
            vMin: vCurr,
          });
          msg.status = 'done';
          IC.State.addLog(state, `💥 Te pusiste chulo con ${msg.sender} y rompió todo trato contigo (${tLoss} Confianza, -5 Moral).`, 'danger', ts);
          IC.State.saveState(state);
          return ok(`${msg.sender} se ha enfadado y corta el trato contigo.`);
        }
      }
      msg.chatLog.push({ from: 'client', text: 'Vaya humos. Me lo apunto.', vMin: vCurr });
      msg.status = 'done';
      IC.State.addLog(state, `🔥 Cortaste en seco a ${msg.sender} (${tLoss} Confianza, -5 Moral, +1 Respeto).`, 'warning', ts);
      IC.State.saveState(state);
      return ok(`Cortaste en seco a ${msg.sender} (${tLoss} Confianza, +1 Respeto).`);
    }

    return fail('Opción no válida.');
  }

  function getDealerState(state, empId) {
    const asked = empId || state.street.activeEmployer || 'tuerto';
    // Solo cuentan los que conoces y siguen en el negocio
    const id = IC.Catalog.STREET_EMPLOYERS[asked] && IC.Supplier.known(state, asked) ? asked : 'tuerto';
    return { def: IC.Catalog.STREET_EMPLOYERS[id], rel: state.street.employers[id] };
  }

  // De gramo en gramo solo se compra al principio: con un local se negocia por lotes (core/haggle.js)
  const BY_LOTS = 'Ahora compras por lotes: dile cuánto te gastas y cuántos gramos quieres.';

  function buyFromDealer(state, empId, slotId, grams, now) {
    const ts = now || IC.State.nowSec();
    const { def, rel } = getDealerState(state, empId);
    if (state.era > 0) return fail(BY_LOTS);
    if (state.respect < def.minRespect) {
      return fail(`Necesitas ${def.minRespect} de Respeto para tratar con ${def.dealerName}.`);
    }
    if (state.era === 0 && state.street.location !== 'trastero') {
      return fail('Ve a 📦 Proveedores / Almacén para hablar con los proveedores.');
    }
    if (rel.meet) return fail(`Primero preséntate a ${def.dealerName}.`);
    const slot = (rel.stock || []).find((s) => s.slotId === slotId);
    if (!slot || slot.stockGrams <= 0) return fail('Se lo acaba de llevar otro.');
    const g = Math.max(1, Math.floor(Number(grams) || 5));
    if (g < Math.min(def.least || 1, slot.stockGrams)) return fail(`${def.dealerName} no vende menos de ${def.least} g.`);
    if (slot.stockGrams < g) return fail(`Solo le quedan ${IC.State.formatWeight(slot.stockGrams)} de este lote.`);
    if (!IC.State.canFitInventoryLot(state, slot.strainId, slot.qualityId, g, 'packed')) {
      return fail(IC.State.noRoom(state));
    }

    if (IC.Road.closed(state, def.id)) return fail(`${def.dealerName} ya no te vende nada.`);
    const cost = IC.Road.dealerPrice(state, def.id, slot.strainId, slot.qualityId, g, rel.trust);
    if (state.cash < cost) return fail(`Necesitas ${IC.State.dots(cost)}€ en efectivo (tienes ${IC.State.dots(Math.floor(state.cash))}€).`);

    state.cash -= cost;
    slot.stockGrams -= g;
    IC.State.addInventoryLot(state, slot.strainId, slot.qualityId, g, 'packed');
    state.street.activeEmployer = def.id;

    IC.Road.onBuy(state, def.id, g);
    const trustGain = Math.min(8, Math.max(2, Math.round(g / 4) + 2));
    rel.trust = IC.State.clamp((rel.trust || 0) + trustGain, 0, 100);
    rel.deals = (rel.deals || 0) + 1;

    const tierInfo = IC.Catalog.getTrustTierInfo(rel.trust);
    const stName = IC.Catalog.WEED_STRAINS[slot.strainId]?.name;
    const qName = IC.Catalog.WEED_QUALITIES[slot.qualityId]?.name;
    rel.lastMood = 'happy';
    rel.lastDialogue =
      tierInfo.tier >= 2
        ? `Trato hecho, ${g}g de ${stName} por ${IC.State.dots(cost)}€. Contigo da gusto hacer negocios, te mantengo precio de socio.`
        : `Toma tus ${g}g de ${stName} (${IC.State.dots(cost)}€). Sigue comprando al contado y pronto te bajaré el precio.`;

    IC.Supplier.clear(state, def, rel);

    IC.State.addLog(state, `🤝 Compras ${g}g de ${stName} (${qName}) a ${def.dealerName} por ${IC.State.dots(cost)}€ (+${trustGain} Confianza).`, 'success', ts);
    IC.Tell.say(state, 'compra', { dealer: def.dealerName, strain: slot.strainId, quality: slot.qualityId, grams: g, cash: cost });
    IC.State.saveState(state);
    return ok(`+${g}g ${stName} (${qName}) por ${IC.State.dots(cost)}€ (+${trustGain} Confianza).`, { dealerId: def.id, mood: 'happy' });
  }

  // Hasta cuánto te fía: según lo que se fía de ti, tu labia y lo grande que sea
  const creditLimit = (state, def, rel) =>
    Math.round((IC.Catalog.getTrustTierInfo(rel.trust).maxCreditValue + Math.max(0, IC.State.getEffectiveStats(state).labia - 3) * 8) * (IC.Supplier.isBig(state, def.id) ? 2.5 : 1));

  function requestDealerCredit(state, empId, slotId, grams, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const { def, rel } = getDealerState(state, empId);
    if (state.era > 0) return fail(BY_LOTS);
    if (state.respect < def.minRespect) {
      return fail(`Necesitas ${def.minRespect} de Respeto para pedirle fiado a ${def.dealerName}.`);
    }
    if (state.era === 0 && state.street.location !== 'trastero') {
      return fail('Ve a 📦 Proveedores / Almacén para pedir fiado cara a cara.');
    }
    if (IC.Road.closed(state, def.id)) return fail(`${def.dealerName} ya no te fía nada.`);
    if (rel.meet) return fail(`Primero preséntate a ${def.dealerName}.`);

    const slot =
      (rel.stock || []).find((s) => s.slotId === slotId && s.stockGrams > 0) ||
      (slotId ? null : (rel.stock || []).find((s) => s.stockGrams >= 5) || (rel.stock || [])[0]);
    if (!slot || slot.stockGrams <= 0) return fail(slotId ? 'Se lo acaba de llevar otro.' : `A ${def.dealerName} no le queda nada para fiarte.`);

    const isFirstTutorial = state.tutorialStep === 0 && def.id === 'tuerto';
    const g = isFirstTutorial ? 5 : Math.max(1, Math.min(slot.stockGrams, Math.floor(Number(grams) || 5)));
    if (g < Math.min(def.least || 1, slot.stockGrams)) return fail(`${def.dealerName} no vende menos de ${def.least} g.`);
    const how = isFirstTutorial ? 'ones' : 'packed'; // La primera vez te la da ya en chivatos
    if (!IC.State.canFitInventoryLot(state, slot.strainId, slot.qualityId, g, how)) {
      return fail(IC.State.noRoom(state));
    }

    // Si ya tiene una deuda vencida sin pagar, rechaza en seco
    if (!isFirstTutorial && rel.debt > 0 && rel.debtDueAtV > 0 && vCurr >= rel.debtDueAtV) {
      rel.trust = IC.State.clamp((rel.trust || 0) - 4, 0, 100);
      rel.lastMood = 'angry';
      rel.lastDialogue = `¿Otra vez pidiendo fiado? Me debes ${IC.State.dots(rel.debt)} € y se te ha pasado el plazo. Primero me pagas y luego hablamos.`;
      IC.State.saveState(state);
      return fail(`${def.dealerName} se niega: tienes ${IC.State.dots(rel.debt)}€ vencidos (-4 Confianza).`);
    }

    const tierInfo = IC.Catalog.getTrustTierInfo(rel.trust);
    const baseOffer = IC.Road.dealerPrice(state, def.id, slot.strainId, slot.qualityId, g, rel.trust);
    const creditFee = tierInfo.tier >= 2 ? 1.06 : 1.15;
    const debtAdd = isFirstTutorial ? 12 : Math.max(g * 2, Math.round(baseOffer * creditFee));
    const maxLimit = creditLimit(state, def, rel);

    if (!isFirstTutorial && rel.debt + debtAdd > maxLimit) {
      const overRatio = (rel.debt + debtAdd) / Math.max(1, maxLimit);
      const trustLoss = overRatio > 1.45 ? 6 : 3;
      rel.trust = IC.State.clamp((rel.trust || 0) - trustLoss, 0, 100);
      rel.lastMood = overRatio > 1.45 ? 'angry' : 'suspicious';
      rel.lastDialogue =
        overRatio > 1.45
          ? `¿Tú te crees que nací ayer? Pedirme ${IC.State.dots(debtAdd)} € fiados es echarle mucha cara. Te fío ${IC.State.dots(maxLimit)} € y gracias.`
          : `Demasiado riesgo. Hasta que nos conozcamos mejor te fío ${IC.State.dots(maxLimit)} € en total. Pide menos o paga ahora.`;
      IC.State.addLog(state, `🗣 ${def.dealerName} rechaza fiarte ${g}g (${IC.State.dots(debtAdd)}€) — confianza insuficiente (-${trustLoss} Confianza).`, 'warning', ts);
      IC.State.saveState(state);
      return fail(`${def.dealerName} rechaza el fiado (-${trustLoss} Confianza). Límite: ${IC.State.dots(maxLimit)}€.`);
    }

    // Acepta fiártelo con plazo virtual realista!
    const deadlineHours = isFirstTutorial ? 24 : tierInfo.creditHours;
    const dueV = vCurr + deadlineHours * 60;
    slot.stockGrams -= g;
    IC.Supplier.clear(state, def, rel);
    IC.State.addInventoryLot(state, slot.strainId, slot.qualityId, g, how);
    rel.debt = (rel.debt || 0) + debtAdd;
    rel.debtDueAtV = rel.debtDueAtV > vCurr ? Math.min(rel.debtDueAtV, dueV) : dueV;
    rel.debtOverdueNotified = false;
    state.street.activeEmployer = def.id;
    IC.Road.onBuy(state, def.id, g);

    const stName = IC.Catalog.WEED_STRAINS[slot.strainId]?.name;
    const qName = IC.Catalog.WEED_QUALITIES[slot.qualityId]?.name;
    const dueDay = IC.State.getVirtualDay(rel.debtDueAtV);
    const dueHM = IC.State.formatVirtualHM(rel.debtDueAtV);

    rel.lastMood = 'suspicious';
    rel.lastDialogue = isFirstTutorial
      ? `Cinco bolsitas de un gramo, de ${stName}. Tráeme los 12 € antes de mañana a las ${dueHM} y nos llevaremos bien.`
      : `Vale, te fío ${g} g de ${stName}. Quiero mis ${IC.State.dots(debtAdd)} € antes del día ${dueDay} a las ${dueHM}. No me falles.`;

    IC.State.addLog(
      state,
      `🤝 ${def.dealerName} te fía ${g}g de ${stName} (${qName}) por ${IC.State.dots(debtAdd)}€ — Plazo: Día ${dueDay} ${dueHM}.`,
      'info',
      ts
    );
    IC.Tell.say(state, 'fiado', { dealer: def.dealerName, strain: slot.strainId, grams: g, owe: rel.debt, due: rel.debtDueAtV });

    if (isFirstTutorial) {
      state.tutorialStep = 1;
      state.phone.nextMsgAtV = state.worldMinutes + 3;
      state.phone.messages.forEach((m) => { if (m.kind === 'boss_note') m.status = 'read'; });
    }

    IC.State.saveState(state);
    return ok(`+${g}g ${stName} fiados (+${IC.State.dots(debtAdd)}€ deuda · plazo ${deadlineHours}h).`, { dealerId: def.id, mood: 'suspicious' });
  }

  function payDealerDebt(state, empId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const { def, rel } = getDealerState(state, empId);
    if (state.era === 0 && state.street.location !== 'trastero') {
      return fail('Ve a 📦 Proveedores / Almacén para pagarle en mano.');
    }
    if ((rel.debt || 0) <= 0) return fail(`No le debes nada a ${def.dealerName}.`);
    const pay = Math.min(Math.floor(state.cash), rel.debt);
    if (pay <= 0) return fail('No tienes efectivo encima.');

    const onTime = !rel.debtDueAtV || vCurr <= rel.debtDueAtV;
    state.cash -= pay;
    rel.debt -= pay;

    if (rel.debt <= 0) {
      rel.debt = 0;
      rel.debtDueAtV = 0;
      rel.debtOverdueNotified = false;
      const trustBonus = onTime ? 14 : 4;
      rel.trust = IC.State.clamp((rel.trust || 0) + trustBonus, 0, 100);
      rel.suspicion = IC.State.clamp((rel.suspicion || 0) - 20, 0, 100);
      state.respect += onTime ? 2 : 1;
      IC.Road.onDebtPaid(state, def.id, onTime);
      rel.lastMood = onTime ? 'happy' : 'neutral';
      rel.lastDialogue = onTime
        ? `Así me gusta, hasta el último euro y sin tener que ir a buscarte. Sigue así y te haré mejor precio.`
        : `Ya era hora de ver mi dinero. Estamos en paz, pero la próxima vez no me hagas esperar.`;
      IC.State.addLog(
        state,
        `💶 Deuda saldada con ${def.dealerName} (${IC.State.dots(pay)}€ · ${onTime ? `A TIEMPO +${trustBonus} Confianza` : 'con retraso'}).`,
        'success',
        ts
      );
      completeTutorialIfDebtCleared(state, rel, ts);
    } else {
      rel.trust = IC.State.clamp((rel.trust || 0) + 3, 0, 100);
      rel.lastMood = 'neutral';
      rel.lastDialogue = `Me quedo estos ${IC.State.dots(pay)} €, pero todavía me debes ${IC.State.dots(rel.debt)} €. Trae el resto a tiempo.`;
      IC.State.addLog(state, `Pagas ${IC.State.dots(pay)}€ a cuenta a ${def.dealerName}. Pendiente: ${IC.State.dots(rel.debt)}€.`, 'info', ts);
    }
    IC.Tell.say(state, rel.debt > 0 ? 'acuenta' : 'pago', { dealer: def.dealerName, cash: pay, owe: rel.debt });

    IC.State.saveState(state);
    return ok(
      rel.debt === 0 ? `¡Deuda saldada con ${def.dealerName}!` : `Pagados ${IC.State.dots(pay)}€ (restan ${IC.State.dots(rel.debt)}€).`,
      { dealerId: def.id, mood: rel.lastMood }
    );
  }

  function buyEmployerSlot(state, slotId, grams) {
    return buyFromDealer(state, state.street.activeEmployer, slotId, grams);
  }

  // --- CULTIVO INTERIOR (Índicas/Híbridas) Y EXTERIOR (Sativas/Híbridas) + GROW SHOP ---
  function ensureGrowState(state) {
    if (!state.grow) {
      state.grow = {
        indoor: null,
        outdoor: null,
        seeds: { og_kush: 2, northern_lights: 1, mexican_sativa: 1 },
        supplies: { fert_red: 0, fert_blue: 0, fert_green: 0, neem: 0, fungicida: 0, calmag: 0 },
        upgrades: { indoorDryer: 0, outdoorRopes: 0, wateringCan: 0, pots: 0, lights: 0, soil: 0 },
      };
    }
    state.grow.seeds = state.grow.seeds || {};
    state.grow.supplies = state.grow.supplies || { fert_red: 0, fert_blue: 0, fert_green: 0, neem: 0, fungicida: 0, calmag: 0 };
    state.grow.upgrades = Object.assign(
      { indoorDryer: 0, outdoorRopes: 0, wateringCan: 0, pots: 0, lights: 0, soil: 0 },
      state.grow.upgrades || {}
    );
    return state.grow;
  }

  // Una pieza del equipo de una habitación (core/rooms.js). Sin decir cuál, la primera donde tiene sentido
  function getGrowEquipTier(state, equipId, plotId) {
    ensureGrowState(state);
    const def = IC.Catalog.GROW_EQUIPMENT[equipId];
    if (!def) return { def: null, lvl: 0, current: {}, next: null };
    const lvl = IC.Rooms.level(state, equipId, plotId);
    return { def, lvl, current: def.tiers[lvl], next: def.tiers[lvl + 1] || null };
  }

  // --- HUECOS DE CULTIVO ('indoor', 'indoor2'...): cada uno guarda su planta en state.grow[plotId] ---
  const isPlot = (plotId) => IC.Rooms.isPlot(plotId);
  const getPlotEnv = (plotId) => IC.Rooms.envOf(plotId);
  const getPlant = (state, plotId) => (isPlot(plotId) && state.grow && state.grow[plotId]) || null;
  const getPlotLabel = (plotId, state) => IC.Rooms.label(state, plotId);

  // open: se puede plantar ahí. unlocked: se ve, aunque solo sea porque queda algo creciendo de antes
  function getGrowPlots(state, envId) {
    ensureGrowState(state);
    return IC.Catalog.GROW_PLOTS[envId].map((id, i) => ({
      id,
      number: i + 1,
      open: IC.Rooms.isOpen(state, id),
      unlocked: IC.Rooms.isOpen(state, id) || !!state.grow[id],
      batch: state.grow[id] || null,
    }));
  }

  const getGrowPct = (b) => IC.State.clamp(((b.progressV || 0) / Math.max(1, b.durationVMins || 1)) * 100, 0, 100);

  function getRipeness(b) {
    const R = IC.Catalog.GROW_RIPENESS;
    if (b.early) return R.early;
    return (b.ripeV || 0) > R.untilV ? R.late : R.peak;
  }

  const getTraining = (b) => IC.Catalog.GROW_TRAINING[b.training] || IC.Catalog.GROW_TRAINING.natural;

  function getGrowDryingUpgrade(state, plotId) {
    ensureGrowState(state);
    const id = IC.Rooms.plotOf('dryer', plotId);
    const lvl = IC.Rooms.level(state, 'dryer', id);
    const list = IC.Catalog.GROW_DRYING_UPGRADES[getPlotEnv(id)];
    return { key: 'dryer', plotId: id, lvl, current: list[lvl] || list[0], next: list[lvl + 1] || null };
  }

  // Lo que se puede saber de cómo va a salir una planta (las reglas están en core/garden.js)
  const computeGrowExpectedQuality = (state, batch, skipDrying) => IC.Garden.forecast(state, batch, skipDrying);

  // Lo que da de sí una planta: en el piso, poco; en tu local, según lo grande que sea
  const baseYield = (state) => (state.era === 0 ? 12 : IC.Catalog.hqYield(state.buildings.garito || 1));

  function computeGrowPreview(state, plotId, strainId, fertId) {
    const g = ensureGrowState(state);
    const envId = getPlotEnv(plotId);
    const env = IC.Catalog.GROW_ENVIRONMENTS[envId];
    const st = IC.Catalog.WEED_STRAINS[strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const match = IC.Catalog.evaluateGrowMatch(st.id, env.id);
    const gear = (id) => getGrowEquipTier(state, id, plotId).current;
    const pots = gear('pots');
    const lights = gear('lights');
    const fan = gear('fan');
    const soil = gear('soil');
    const cover = gear('cover');
    const fert = fertId && IC.Catalog.GROW_FERTILIZERS[fertId] ? IC.Catalog.GROW_FERTILIZERS[fertId] : null;

    // Dentro manda la maceta; en el patio, la tierra y lo que la cubre
    const envYieldMult = envId === 'outdoor' ? soil.yieldMult * cover.yieldMult : pots.yieldMult;
    const gene = IC.Breed.mods(st.id); // Los rasgos que ha heredado, si es una tuya
    const grams = Math.max(5, Math.round(baseYield(state) * match.yieldMult * envYieldMult * gene.grams * (fert ? fert.yieldMult : 1.0)));

    const baseVirtualMins = 3 * 1440;
    const envTimeMult = envId === 'indoor' ? lights.timeMult * fan.timeMult : 1.0;
    const durationVMins = Math.max(
      18 * 60,
      Math.round(baseVirtualMins * match.timeMult * envTimeMult * (fert ? fert.timeMult : 1.0))
    );

    const heatMod = (envId === 'indoor' ? lights : cover).heatMod || 0;
    const heatGain = Math.max(1, env.heatGain + heatMod + gene.heat);
    const seedsOwned = g.seeds[st.id] || 0;

    return {
      env,
      strain: st,
      match,
      grams,
      durationVMins,
      heatGain,
      seedsOwned,
      seedPrice: IC.Catalog.getSeedPrice(st.id),
      fert,
      quality: IC.Garden.preview(state, plotId, match.rating, fert ? fert.id : '', durationVMins, st.id),
    };
  }

  // Lo que falta para poder plantar ahí
  function getMissingGrowGear(state, plotId) {
    const missing = [];
    IC.Rooms.needs(state, plotId).forEach((eqId) => {
      const info = getGrowEquipTier(state, eqId, plotId);
      if (info.lvl < 1 && info.def && info.def.tiers[1]) {
        missing.push({
          id: eqId,
          icon: info.def.icon,
          name: info.def.tiers[1].name,
          cost: info.def.tiers[1].cost,
        });
      }
    });
    return missing;
  }

  function buyGrowSeed(state, strainId, qty, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar semillas.');
    }
    const g = ensureGrowState(state);
    const st = IC.Catalog.WEED_STRAINS[strainId];
    if (!st) return fail('Variedad inválida.');
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const left = IC.Shop.seedsLeft(state, st.id);
    if (left < 1) return fail(`A Nico no le queda ${st.name}. Trae género ${IC.Shop.nextText(state)}.`);
    if (left < count) return fail(`A Nico solo le ${left === 1 ? 'queda 1 semilla' : `quedan ${left} semillas`} de ${st.name}.`);
    const unitPrice = IC.Catalog.getSeedPrice(st.id);
    const totalCost = count >= 3 ? Math.round(unitPrice * count * 0.9) : unitPrice * count;
    if (state.cash < totalCost) return fail(`Necesitas ${IC.State.dots(totalCost)}€ para comprar ${count} semilla(s) de ${st.name}.`);

    state.cash -= totalCost;
    IC.Shop.take(state, 'seeds', st.id, count);
    g.seeds[st.id] = (g.seeds[st.id] || 0) + count;
    IC.State.addLog(state, `🏪 Grow Shop: compras ${count} ${count === 1 ? 'semilla' : 'semillas'} de ${st.name} (-${IC.State.dots(totalCost)}€).`, 'info', ts);
    IC.Tell.say(state, 'semillas', { strain: st.id, n: count, cash: totalCost });
    IC.State.saveState(state);
    return ok(`${count === 1 ? 'Una semilla' : `${count} semillas`} de ${st.name}. Ya tienes ${g.seeds[st.id]}.`);
  }

  function buyGrowSupply(state, itemId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar fertilizantes o remedios.');
    }
    const g = ensureGrowState(state);
    const item = IC.Catalog.GROW_FERTILIZERS[itemId] || IC.Catalog.GROW_REMEDIES[itemId];
    if (!item) return fail('Producto no encontrado en el Grow Shop.');
    if (IC.Shop.suppliesLeft(state, item.id) < 1) return fail(`A Nico no le queda ${item.name}. Trae género ${IC.Shop.nextText(state)}.`);
    if (state.cash < item.cost) return fail(`Necesitas ${IC.State.dots(item.cost)}€ para comprar ${item.name}.`);

    state.cash -= item.cost;
    IC.Shop.take(state, 'supplies', item.id, 1);
    g.supplies[item.id] = (g.supplies[item.id] || 0) + 1;
    IC.State.addLog(state, `🏪 Grow Shop: compras ${item.icon} ${item.name} (-${IC.State.dots(item.cost)}€).`, 'info', ts);
    IC.Tell.say(state, 'grow', { item: IC.Tell.plain(item.name), times: 1, cash: item.cost });
    IC.State.saveState(state);
    return ok(`${item.icon} +1 ${item.name} (tienes ${g.supplies[item.id]}).`);
  }

  const LOCAL_ONLY = 'Eso es para cuando tengas tu propio local. En tu piso solo cabe un armario.';

  // Una mejora de una habitación. plotId: de cuál; la regadera es la misma para todas
  function upgradeGrowEquipment(state, equipId, plotId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar equipo de cultivo.');
    }
    const info = getGrowEquipTier(state, equipId, plotId);
    if (!info.def) return fail('Eso no lo vende Nico.');
    const shared = equipId === 'wateringCan';
    const id = shared ? '' : IC.Rooms.plotOf(equipId, plotId);
    if (!shared && (!IC.Rooms.isOpen(state, id) || (equipId === 'fan' && state.era === 0))) return fail(LOCAL_ONLY);
    if (!info.next) return fail('Ya tienes este equipo al máximo nivel.');
    if (state.cash < info.next.cost) return fail(`Necesitas ${IC.State.dots(info.next.cost)}€ para comprar ${info.next.name}.`);

    state.cash -= info.next.cost;
    IC.Rooms.setLevel(state, equipId, id, info.next.level);
    IC.State.addLog(state, `🏪 Grow Shop: ${info.next.name}${shared ? '' : ` para ${IC.Rooms.place(state, id)}`} (-${IC.State.dots(info.next.cost)}€).`, 'success', ts);
    IC.Tell.say(state, shared ? 'grow' : 'equipo', { item: IC.Tell.plain(info.next.name), room: shared ? '' : IC.Rooms.place(state, id), times: 1, cash: info.next.cost });
    IC.State.saveState(state);
    return ok(`${info.next.name}: ${shared ? 'ya lo tienes' : `en ${IC.Rooms.place(state, id)}`}.`);
  }

  // Monta de una vez lo que le falta a una habitación para poder plantar
  function fitOutRoom(state, plotId, now) {
    ensureGrowState(state);
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar equipo de cultivo.');
    }
    if (!IC.Rooms.isOpen(state, plotId)) return fail(LOCAL_ONLY);
    const missing = getMissingGrowGear(state, plotId);
    if (!missing.length) return fail('Ya tiene todo lo que hace falta.');
    const cost = missing.reduce((s, m) => s + m.cost, 0);
    if (state.cash < cost) return fail(`Montarlo cuesta ${IC.State.dots(cost)}€ y no te llega.`);

    state.cash -= cost;
    missing.forEach((m) => IC.Rooms.setLevel(state, m.id, plotId, 1));
    const where = IC.Rooms.place(state, plotId);
    IC.State.addLog(state, `🏪 Montas ${where}: ${missing.map((m) => m.name.toLowerCase()).join(', ')} (-${IC.State.dots(cost)}€).`, 'success', now || IC.State.nowSec());
    IC.Tell.say(state, 'sala', { room: where, cash: cost });
    IC.State.saveState(state);
    return ok(`Listo: ya puedes plantar en ${where}.`);
  }

  function startWeedGrow(state, plotId, strainId, fertId, now) {
    if (!isPlot(plotId)) return fail('Entorno o variedad inválida.');
    const envId = getPlotEnv(plotId);
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const g = ensureGrowState(state);
    const env = IC.Catalog.GROW_ENVIRONMENTS[envId];
    const st = IC.Catalog.WEED_STRAINS[strainId];
    if (!env || !st) return fail('Entorno o variedad inválida.');
    if (state.era === 0 && (state.tutorialStep || 0) < 3) {
      return fail('Completa primero el tutorial inicial (salda tu primera deuda con El Tuerto).');
    }
    if (!IC.Rooms.isOpen(state, plotId)) return fail('En tu piso solo cabe una planta. Cuando tengas tu propio local podrás poner más.');
    const where = IC.Rooms.place(state, plotId);
    if (g[plotId]) return fail(`Ya hay una planta en ${where}. Termínala antes de plantar otra.`);
    const missingGear = getMissingGrowGear(state, plotId);
    if (missingGear.length > 0) {
      return fail(`Para plantar en ${where} te falta: ${missingGear.map((m) => m.name).join(', ')}. Lo tiene Nico.`);
    }
    if ((g.seeds[st.id] || 0) < 1) {
      return fail(`No tienes semillas de ${st.name}. ${st.made ? 'Saca más en tu semillero' : 'Mira si le quedan a Nico en el Grow Shop'}.`);
    }

    const useFert = fertId && IC.Catalog.GROW_FERTILIZERS[fertId] ? fertId : null;
    if (useFert && (g.supplies[useFert] || 0) < 1) {
      return fail(`No tienes botes de ${IC.Catalog.GROW_FERTILIZERS[useFert].name}. Cómpralo en el Grow Shop.`);
    }

    const prev = computeGrowPreview(state, plotId, strainId, useFert);
    g.seeds[st.id] -= 1;
    if (g.seeds[st.id] <= 0) delete g.seeds[st.id];
    if (useFert) g.supplies[useFert] = Math.max(0, (g.supplies[useFert] || 0) - 1);

    state.heat = IC.State.clamp(state.heat + prev.heatGain, 0, 100);
    g[plotId] = {
      envId,
      plotId,
      training: null,
      deadLeaves: [],
      ripeV: 0,
      strainId: st.id,
      grams: prev.grams,
      qualityBonus: prev.match.qualityBonus,
      rating: prev.match.rating,
      fertilizerId: useFert,
      diseaseId: null,
      diseaseNotified: false,
      status: 'growing', // growing -> ready_harvest -> drying -> ready_bag
      hydration: 100,
      careScore: IC.Garden.CARE.start,
      know: IC.Garden.ensure(state).lvl,
      luck: IC.Garden.roll(),
      waterings: 0,
      progressV: 0,
      durationVMins: prev.durationVMins,
      startedAtV: vCurr,
      endsAtV: vCurr + prev.durationVMins,
      lastUpdateV: vCurr,
      waterNotified: false,
      harvestNotified: false,
      dryStartV: 0,
      dryEndV: 0,
      dryUpgradeLvl: 0,
      dryNotified: false,
    };

    const daysLabel = `${Math.floor(prev.durationVMins / 1440)}d ${Math.floor((prev.durationVMins % 1440) / 60)}h`;
    const fertNote = useFert ? ` con ${IC.Catalog.GROW_FERTILIZERS[useFert].short}` : '';
    const linDef = IC.Catalog.WEED_LINEAGES[st.lineage] || IC.Catalog.WEED_LINEAGES.hibrida;
    IC.State.addLog(
      state,
      `🌱 Plantas 1 semilla de ${st.name} (${linDef.short}) en ${where}${fertNote}: ~${prev.grams}g en ${daysLabel} (+${prev.heatGain}% Calor).`,
      prev.match.rating === 'bad' ? 'warning' : 'info',
      ts
    );
    IC.Tell.say(state, 'planto', { strain: st.id, room: where });
    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(`🌱 Semilla de ${st.name} plantada en ${where}${fertNote}.`, { raid });
  }

  function applyFertilizerToPlant(state, envId, fertId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const g = ensureGrowState(state);
    const b = getPlant(state, envId);
    const fert = IC.Catalog.GROW_FERTILIZERS[fertId];
    if (!b || b.status !== 'growing') return fail('Solo puedes fertilizar una planta en crecimiento.');
    if (!fert) return fail('Fertilizante inválido.');
    if (b.fertilizerId) return fail('Esta planta ya tiene fertilizante aplicado (máx. 1 por cosecha).');
    if ((g.supplies[fert.id] || 0) < 1) return fail(`No tienes botes de ${fert.name}. Cómpralo en el 🏪 Grow Shop.`);

    g.supplies[fert.id] -= 1;
    b.fertilizerId = fert.id;
    const pctDone = IC.State.clamp((b.progressV || 0) / Math.max(1, b.durationVMins || 1), 0, 0.99);
    b.grams = Math.max(4, Math.round(b.grams * fert.yieldMult));
    b.durationVMins = Math.max(18 * 60, Math.round(b.durationVMins * fert.timeMult));
    b.progressV = Math.round(b.durationVMins * pctDone);
    b.endsAtV = vCurr + Math.max(1, b.durationVMins - b.progressV);

    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    IC.State.addLog(state, `${fert.icon} Aplicas ${fert.name} a tu ${st.name}.`, 'success', ts);
    IC.Tell.say(state, 'abono', { item: IC.Tell.plain(fert.name), list: [b.strainId] });
    IC.State.saveState(state);
    return ok(`${fert.icon} ${fert.name} aplicado a ${st.name}.`);
  }

  function treatPlantDisease(state, envId, now) {
    const ts = now || IC.State.nowSec();
    const g = ensureGrowState(state);
    const b = getPlant(state, envId);
    if (!b || !b.diseaseId) return fail('Esta planta está sana.');
    const dis = IC.Catalog.GROW_DISEASES[b.diseaseId];
    const rem = dis && IC.Catalog.GROW_REMEDIES[dis.remedyId];
    if (!rem) {
      b.diseaseId = null;
      IC.State.saveState(state);
      return ok('Planta curada.');
    }
    if ((g.supplies[rem.id] || 0) < 1) {
      return fail(`Necesitas ${rem.icon} ${rem.name} (${IC.State.dots(rem.cost)}€ en el 🏪 Grow Shop) para curar ${dis.name}.`);
    }

    g.supplies[rem.id] -= 1;
    b.diseaseId = null;
    b.diseaseNotified = false;
    b.careScore = IC.State.clamp((b.careScore || 0) + 5, 0, 100);
    IC.Garden.touch(state, b);
    const up = IC.Garden.learn(state, IC.Garden.LEARN.cure);
    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    IC.State.addLog(state, `🩺 Curas la ${dis.name} de tu ${st.name} con ${rem.icon} ${rem.name} (+5% Cuidado).`, 'success', ts);
    IC.Tell.say(state, 'cura', { strain: b.strainId, item: IC.Tell.plain(dis.name) });
    IC.State.saveState(state);
    return ok(`🩺 ¡${dis.name} curada con ${rem.icon} ${rem.name}!${up ? ` ${up}` : ''}`);
  }

  function waterPlant(state, envId, now) {
    const ts = now || IC.State.nowSec();
    const b = getPlant(state, envId);
    if (!b || b.status !== 'growing') return fail('No hay ninguna planta creciendo aquí para regar.');
    if ((b.hydration || 0) >= 82) {
      return fail(`La tierra sigue húmeda (${Math.round(b.hydration)}%). Espera a que baje para no ahogar las raíces.`);
    }

    const prevHyd = Math.round(b.hydration || 0);
    const careGain = IC.Garden.waterGain(state, prevHyd);
    const gainText = `+${String(careGain).replace('.', ',')}% Cuidado`;
    const onPoint = prevHyd >= 18 && prevHyd <= 58;
    const note = onPoint ? '¡Riego en el punto exacto!' : prevHyd < 18 ? 'Salvada por los pelos de secarse' : 'Regada antes de que lo pidiera';

    b.hydration = 100;
    b.careScore = IC.State.clamp((b.careScore || 0) + careGain, 0, 100);
    IC.Garden.touch(state, b);
    const up = onPoint ? IC.Garden.learn(state, IC.Garden.LEARN.water) : '';
    b.waterings = (b.waterings || 0) + 1;
    b.waterNotified = false;

    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    IC.State.addLog(
      state,
      `💧 Riegas tu ${st.name} (${getPlotLabel(envId, state)}): ${note} (${gainText} → ${Math.round(b.careScore)}%).`,
      'success',
      ts
    );
    IC.Tell.say(state, 'riego', { list: [b.strainId] });
    IC.State.saveState(state);
    return ok(up || `💧 ${note} (${gainText} · Humedad 100%).`);
  }

  function waterAllPlants(state, envId, now) {
    if (getGrowEquipTier(state, 'wateringCan').lvl < 2) return fail('Necesitas la Regadera de Ducha Fina para regar todas a la vez.');
    const dry = (envId === 'all' ? IC.Rooms.all() : IC.Catalog.GROW_PLOTS[envId] || []).filter((id) => {
      const b = getPlant(state, id);
      return b && b.status === 'growing' && (b.hydration || 0) < 82;
    });
    if (dry.length === 0) return fail('Todas tienen la tierra húmeda.');
    dry.forEach((id) => waterPlant(state, id, now));
    return ok(`💧 ${dry.length === 1 ? 'Planta regada' : `${dry.length} plantas regadas`}.`);
  }

  // Poda o guiado: se elige una vez, en plena fase de crecimiento
  function trainPlant(state, plotId, trainingId, now) {
    const b = getPlant(state, plotId);
    const tr = IC.Catalog.GROW_TRAINING[trainingId];
    const win = IC.Catalog.GROW_TRAINING_WINDOW;
    if (!b || b.status !== 'growing' || !tr) return fail('Aquí no hay ninguna planta creciendo.');
    if (b.training) return fail('Esta planta ya tiene su forma decidida.');
    const pct = getGrowPct(b);
    if (pct < win.minPct) return fail('Todavía es muy pequeña para darle forma.');
    if (pct > win.maxPct) return fail('Ya está floreciendo: podarla ahora la estropearía.');

    b.training = tr.id;
    b.totalBuds = { natural: 7, topped: 8, lst: 9 }[tr.id];
    b.grams = Math.round(b.grams * tr.yieldMult);
    b.durationVMins = Math.round(b.durationVMins * tr.timeMult);
    b.progressV = (b.durationVMins * pct) / 100;
    b.endsAtV = Math.floor(state.worldMinutes) + Math.max(1, Math.round(b.durationVMins - b.progressV));
    b.careScore = IC.State.clamp((b.careScore || 0) - tr.careCost, 5, 100);
    IC.Garden.touch(state, b);
    const up = IC.Garden.learn(state, IC.Garden.LEARN.train);
    const st = IC.Catalog.WEED_STRAINS[b.strainId];
    IC.State.addLog(state, `${tr.icon} ${st.name} (${getPlotLabel(plotId, state)}): ${tr.name}. ${tr.desc}.`, 'info', now || IC.State.nowSec());
    if (tr.id !== 'natural') IC.Tell.say(state, tr.id === 'lst' ? 'guiado' : 'poda', { list: [b.strainId] });
    IC.State.saveState(state);
    return ok(up || `${tr.icon} ${tr.name}: hecho.`);
  }

  function pluckDeadLeaf(state, plotId, leafId) {
    const b = getPlant(state, plotId);
    const idx = b && Array.isArray(b.deadLeaves) ? b.deadLeaves.indexOf(Number(leafId)) : -1;
    if (idx < 0) return fail('Esa hoja ya no está.');
    b.deadLeaves.splice(idx, 1);
    b.careScore = IC.State.clamp((b.careScore || 0) + 2, 0, 100);
    IC.Garden.touch(state, b);
    const up = IC.Garden.learn(state, IC.Garden.LEARN.leaf);
    IC.State.saveState(state);
    return ok(up);
  }

  function harvestEarly(state, plotId, now) {
    const b = getPlant(state, plotId);
    const R = IC.Catalog.GROW_RIPENESS;
    if (!b || b.status !== 'growing' || getGrowPct(b) < R.earlyMinPct) return fail('Aún es pronto para cortarla.');
    b.early = true;
    b.grams = Math.max(3, Math.round(b.grams * R.early.yieldMult));
    b.status = 'ready_harvest';
    b.harvestNotified = true;
    IC.State.addLog(state, `✂️ Decides cortar ${IC.Catalog.WEED_STRAINS[b.strainId].name} antes de tiempo.`, 'info', now || IC.State.nowSec());
    IC.Tell.say(state, 'pronto', { strain: b.strainId });
    IC.State.saveState(state);
    return ok('✂️ La cortas antes de tiempo. Recorta los cogollos.');
  }

  function snipPlantBud(state, envId, budIdx, now) {
    const ts = now || IC.State.nowSec();
    const b = getPlant(state, envId);
    if (!b || b.status !== 'ready_harvest') return fail('Esta planta no está lista para recortar.');
    const total = b.totalBuds || 7;
    b.totalBuds = total;
    b.snippedBuds = Array.isArray(b.snippedBuds) ? b.snippedBuds : [];
    const idx = Number(budIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= total) return fail('Ahí no hay ningún cogollo.');
    if (!b.snippedBuds.includes(idx)) {
      b.snippedBuds.push(idx);
    }
    const done = b.snippedBuds.length >= total;
    if (done && !b.trimmed) {
      b.trimmed = true;
      b.careScore = IC.State.clamp((b.careScore || 0) + IC.Garden.CARE.trim, 0, 100);
      IC.Garden.touch(state, b);
      const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
      IC.State.addLog(state, `✂️ ¡Manicura perfecta! Cortaste todos los cogollos de ${st.name} (+${IC.Garden.CARE.trim}% Cuidado). Ya puedes ponerla a secar.`, 'success', ts);
    }
    IC.State.saveState(state);
    return ok(
      done ? '✂️ ¡Todos los cogollos cortados! Ponlos a secar.' : '',
      { trimmed: done, snipped: b.snippedBuds.length, total }
    );
  }

  function cutAndDryPlant(state, plotId, skipDrying, now) {
    const envId = getPlotEnv(plotId);
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const b = getPlant(state, plotId);
    if (!b || b.status !== 'ready_harvest') return fail('Esta planta aún no está madura para cortar.');

    if (skipDrying) {
      return collectDriedPlant(state, plotId, ts, true);
    }

    const dryInfo = getGrowDryingUpgrade(state, plotId);
    const dryDef = dryInfo.current;
    b.status = 'drying';
    b.dryStartV = vCurr;
    b.dryEndV = vCurr + (dryDef ? dryDef.dryVMins : 12 * 60);
    b.dryUpgradeLvl = dryInfo.lvl;
    b.dryNotified = false;

    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const hrs = Math.round(((dryDef ? dryDef.dryVMins : 720) / 60));
    const verb = envId === 'outdoor' ? 'la cuelgas a secar en' : 'la metes a secar en';
    IC.State.addLog(
      state,
      `✂️ Cortas ${st.name} y ${verb} ${dryDef.icon} ${dryDef.name} (${hrs}h virtuales).`,
      'info',
      ts
    );
    IC.Tell.say(state, 'corto', { strain: b.strainId });
    IC.State.saveState(state);
    return ok(`✂️ Cortada y secando en ${dryDef.icon} ${dryDef.name} (${hrs}h virtuales).`);
  }

  // Los gramos que salen de una planta al embolsarla
  function cropGrams(state, b, wet) {
    const { dryDef } = computeGrowExpectedQuality(state, b, wet);
    const dryYieldMult = wet ? 0.9 : (dryDef && dryDef.yieldMult) || 1.0;
    const careYieldMult = 0.72 + (IC.State.clamp(b.careScore || 0, 0, 100) / 100) * 0.34;
    return Math.max(3, Math.round(b.grams * dryYieldMult * careYieldMult * IC.Trade.crop(state)));
  }

  function collectDriedPlant(state, envId, now, forcedWetSkip) {
    const ts = now || IC.State.nowSec();
    const b = getPlant(state, envId);
    if (!b) return fail('No hay cosecha aquí.');
    if (!forcedWetSkip && b.status !== 'ready_bag') return fail('Todavía se está secando y curando.');

    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const evalQ = computeGrowExpectedQuality(state, b, !!forcedWetSkip);
    const qualityId = IC.Garden.qualityAt(IC.Garden.finalPts(state, b, !!forcedWetSkip));
    const qDef = IC.Catalog.WEED_QUALITIES[qualityId] || IC.Catalog.WEED_QUALITIES.neutra;

    const finalGrams = cropGrams(state, b, !!forcedWetSkip);
    if (!IC.State.canFitInventoryLot(state, st.id, qualityId, finalGrams)) {
      return fail(IC.State.noRoom(state));
    }

    IC.State.addInventoryLot(state, st.id, qualityId, finalGrams);
    if (qDef.tier >= 2) IC.Skills.practice(state, 'astucia', 0.2);
    const up = IC.Garden.onHarvest(state, b, !!forcedWetSkip);
    state.grow[envId] = null;
    state.respect += qDef.tier >= 3 ? 4 : qDef.tier >= 2 ? 2 : 1;
    const worth = finalGrams * IC.Catalog.getStreetPricePerGram(st.id, qualityId);
    IC.Road.onHarvest(state, qDef.tier, finalGrams, worth);
    IC.Quests.on(state, 'crop', { strainId: st.id, tier: qDef.tier });

    IC.State.addLog(
      state,
      `📦 Cosecha recogida (${getPlotLabel(envId, state)}): +${IC.State.formatWeight(finalGrams)} de ${st.name} (${qDef.stars} ${qDef.name}) · ${getRipeness(b).name} · Cuidado ${Math.round(b.careScore || 0)}%${forcedWetSkip ? ' (sin secar)' : ` + ${evalQ.dryDef.icon} ${evalQ.dryDef.name}`}.`,
      qDef.tier === 0 ? 'warning' : 'success',
      ts
    );
    IC.Tell.say(state, 'cosecha', { strain: st.id, grams: finalGrams, quality: qualityId });
    IC.State.saveState(state);
    return ok(`📦 +${IC.State.formatWeight(finalGrams)} de ${st.name} (${qDef.stars} ${qDef.name}) ${IC.State.inStore(state)}.${state.era === 0 ? ` En la calle valen unos ${IC.State.dots(Math.round(worth))} €.` : ''}${up ? ` ${up}` : ''}`);
  }

  function upgradeGrowDrying(state, plotId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar mejoras de secado.');
    }
    const info = getGrowDryingUpgrade(state, plotId);
    if (!IC.Rooms.isOpen(state, info.plotId)) return fail(LOCAL_ONLY);
    if (!info.next) return fail('Ya tienes el mejor sistema de secado aquí.');
    if (state.cash < info.next.cost) {
      return fail(`Necesitas ${IC.State.dots(info.next.cost)}€ para instalar ${info.next.name}.`);
    }

    state.cash -= info.next.cost;
    IC.Rooms.setLevel(state, 'dryer', info.plotId, info.next.level);
    const where = IC.Rooms.place(state, info.plotId);
    IC.State.addLog(state, `🏪 Grow Shop: ${info.next.name} para ${where} (-${IC.State.dots(info.next.cost)}€).`, 'success', ts);
    IC.Tell.say(state, 'equipo', { item: IC.Tell.plain(info.next.name), room: where, times: 1, cash: info.next.cost });
    IC.State.saveState(state);
    return ok(`${info.next.name}: en ${where}.`);
  }

  function vetReferralMessage(state, msgId, now) {
    const ts = now || IC.State.nowSec();
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || !msg.isReferral) return fail('No hay referencia que contrastar.');
    if (msg.vetResult) return fail('Ya has consultado a tu contacto sobre esta persona.');

    const refName = msg.referredByName || 'tu contacto';
    const friend = (state.phone.contacts || []).find((c) => c.id === msg.referredById) || null;
    const nameless = /^(Desconocido|Número|Primo de)/.test(msg.sender);
    const vMin = Math.floor(state.worldMinutes);
    // En su chat se ve lo que le preguntas y lo que contesta
    const talk = (answer) => ({
      text: answer,
      chatLog: [
        { from: 'me', text: IC.Voice.say(friend, nameless ? 'aval_yo_nadie' : 'aval_yo', { quien: IC.State.firstName(msg.sender) }), vMin },
        { from: 'client', text: answer, vMin },
      ],
    });

    if (msg.isTrap) {
      msg.vetResult = 'trap';
      IC.Skills.practice(state, 'astucia', 0.2);
      pushPhoneMessage(state, {
        id: `msg_vet_${ts}`,
        contactId: msg.referredById, // Sin esto el móvil lo trataba como otra persona con el mismo nombre
        sender: refName,
        roleTag: 'Confirmación',
        kind: 'boss_note',
        ...talk(IC.Voice.say(friend, nameless ? 'aval_no_nadie' : 'aval_no', { quien: IC.State.firstName(msg.sender) })),
        status: 'read',
        ts,
        expiresAt: 0,
      });
      state.respect += 1;
      IC.State.addLog(state, `🔍 ${refName} confirma que "${msg.sender}" es una TRAMPA. ¡Esquivada!`, 'warning', ts);
      IC.Tell.say(state, 'dudoso', { who: msg.sender });
      IC.State.saveState(state);
      return ok(`⚠ ¡TRAMPA DETECTADA! ${refName} no conoce a esa persona.`);
    } else {
      msg.vetResult = 'safe';
      pushPhoneMessage(state, {
        id: `msg_vet_${ts}`,
        contactId: msg.referredById,
        sender: refName,
        roleTag: 'Confirmación',
        kind: 'boss_note',
        ...talk(IC.Voice.say(friend, 'aval_si', { quien: IC.State.firstName(msg.sender) })),
        status: 'read',
        ts,
        expiresAt: 0,
      });
      IC.State.addLog(state, `🔍 ${refName} verifica que ${msg.sender} es de fiar.`, 'success', ts);
      IC.Tell.say(state, 'fiable', { who: msg.sender });
      IC.State.saveState(state);
      return ok(`✓ Verificado por ${refName}: cliente de fiar.`);
    }
  }

  // give*: lo que le das de verdad (otra calidad, de menos o de más). secs: lo que has tardado en dárselo
  // packs: con qué bolsas, 'bag:1;5:2' (core/stash.js). giveStrainId: otra variedad, si le estás dando el cambiazo
  function completePhoneMeetup(state, msgId, allowCredit, now, giveQualityId, giveGrams, secs, packs, giveStrainId) {
    const ts = now || IC.State.nowSec();
    if (state.injuredUntil > ts) return fail('Tienes una herida. Espera a recuperarte.');
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.status !== 'accepted') return fail('El cliente ya no está aquí.');
    if (state.street.location !== msg.locationId) {
      return fail(`Debes ir primero a ${IC.Catalog.STREET_LOCATIONS[msg.locationId].name}.`);
    }
    if (msg.meetAtV && state.worldMinutes < msg.meetAtV) {
      return fail(`${msg.sender} todavía no ha llegado (quedasteis a las ${IC.State.formatVirtualHM(msg.meetAtV)}). Pulsa Esperar.`);
    }

    // Si caíste en una TRAMPA sin contrastarla
    if (msg.isTrap) {
      msg.status = 'done';
      state.pendingEvent = {
        eventId: 'trampa_cliente',
        baseReward: 0,
        baseHeat: 0,
        trapGrams: msg.grams,
        jobTitle: `Encuentro sospechoso con ${msg.sender}`,
      };
      IC.State.addLog(state, `🚨 ¡ERA UNA TRAMPA! ${msg.sender} no venía de parte de ${msg.referredByName}.`, 'danger', ts);
      IC.Tell.say(state, 'trampa', { who: msg.sender });
      IC.State.saveState(state);
      return ok('¡ERA UNA TRAMPA! Decide cómo salir de esta.', { betrayalTriggered: true, netCash: 0 });
    }

    const agreed = msg.agreed || {
      strainId: msg.requestedStrainId || 'og_kush',
      qualityId: 'neutra',
      grams: msg.grams || 2,
      price: msg.payout || (msg.grams || 2) * 3,
    };
    const qualityId = IC.Catalog.WEED_QUALITIES[giveQualityId] ? giveQualityId : msg.bag && !packs ? msg.bag.qualityId : agreed.qualityId;
    const strainId = Object.keys(IC.Catalog.WEED_STRAINS).includes(giveStrainId) ? giveStrainId : agreed.strainId;
    const passed = strainId !== agreed.strainId;
    if (passed && (state.tutorialStep || 0) < 3) return fail(`${msg.sender} quiere lo que habéis hablado.`);
    const give = IC.Stash.hand(state, msg, qualityId, giveGrams, packs, strainId);
    const { grams } = give;
    if (grams > agreed.grams * 2 + 5) return fail('Eso es demasiado para lo que habéis hablado.');
    let fullPrice = agreed.price;
    const isShort = msg.shortOffer && msg.shortOffer < fullPrice;

    if (isShort && !allowCredit) {
      const eff = IC.State.getEffectiveStats(state);
      // A quien de verdad no lo tiene no hay labia que se lo saque
      const persuadeChance = msg.brokeForReal ? 0 : Math.min(0.8, Math.max(0.3, 0.3 + (eff.labia - 2) * 0.12));
      if (Math.random() < persuadeChance && grams > 0) {
        msg.shortOffer = 0;
        IC.Skills.practice(state, 'labia', 0.15);
        IC.State.addLog(state, `🗣 Convences a ${msg.sender} de que saque el resto: paga los ${IC.State.dots(fullPrice)}€ completos.`, 'success', ts);
      } else {
        msg.status = 'declined';
        const cRef = state.phone.contacts.find((c) => c.id === msg.contactId);
        if (cRef) {
          cRef.trust = IC.State.clamp((cRef.trust || 40) - 4, 0, 100);
          IC.People.onMissed(cRef, state.worldMinutes);
        }
        IC.State.addLog(state, `✋ No le fías a ${msg.sender}. Se va y conservas tu mercancía.`, 'info', ts);
        IC.Tell.say(state, 'sinfiar', { who: msg.sender });
        IC.State.saveState(state);
        return ok(`No le fiaste a ${msg.sender}. Conservas tus gramos.`, {
          netCash: 0,
          outcome: { left: true, line: IC.Voice.say(IC.People.personOf(state, msg), msg.brokeForReal ? 'mano_nohay' : 'mano_nofias') },
        });
      }
    }

    if (!grams) return fail(give.why);

    // ¿Se da cuenta de que le das de menos, o de que no es la que espera? La calidad solo la sabes tú (core/people.js)
    const baseNeutraUnit = IC.Catalog.fairUnit(agreed.strainId, 'neutra', agreed.grams);
    const askedUnit = agreed.price / Math.max(1, agreed.grams);
    const wasPremiumPitch = !!agreed.pitchedAsPremium || !!msg.pitchedAsPremium || askedUnit >= baseNeutraUnit * 1.45;
    const knows = getContactKnowledge(state, msg.contactId, msg).id;
    // Solo quien entiende mucho ve a simple vista lo buena que es. Los demás lo saben al probarla
    const sees = knows === 'entendido' || (state.tutorialStep || 0) < 3;
    const weight = IC.People.weighing(state, msg, agreed, grams);
    const missing = Math.max(0, -weight.diff);
    const extra = Math.max(0, weight.diff);
    const say = IC.Stash.nice;
    const risk = IC.People.risk(state, msg, agreed, qualityId, strainId);
    const sawMissing = missing > 0 && Math.random() < weight.spot;
    const sawSwap = !sawMissing && Math.random() < risk.spot;
    // Ve que es otra variedad: ni la prueba. Se va, y tú te quedas con las bolsas
    if (passed && sawSwap) {
      msg.status = 'declined';
      const c = (state.phone.contacts || []).find((x) => x.id === msg.contactId);
      if (c) {
        c.trust = IC.State.clamp((c.trust || 40) - 14, 0, 100);
        c.burnt = (c.burnt || 0) + 1;
        IC.People.onMissed(c, state.worldMinutes);
      }
      state.street.handoff = null;
      IC.State.spend(state, 5);
      IC.State.addLog(state, `${msg.sender} ve que no es ${IC.Catalog.WEED_STRAINS[agreed.strainId].name} y se va sin comprar (-14 Confianza).`, 'warning', ts);
      IC.Tell.say(state, 'pillado', { who: msg.sender, strain: agreed.strainId }, msg.id);
      IC.State.saveState(state);
      return ok(`${msg.sender} se ha dado cuenta y se va.`, {
        netCash: 0,
        outcome: { left: true, bad: true, caught: true, trust: c ? -14 : 0, line: IC.Voice.say(c || IC.People.personOf(state, msg), 'mano_colada', { st: IC.Catalog.WEED_STRAINS[agreed.strainId].name }) },
      });
    }
    // Le dijiste que esta vez le echarías de más: lo mira seguro
    const client = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    const owedMore = !!(client && client.owesMore);
    const sawExtra = extra > 0 && !sawSwap && (owedMore || Math.random() < weight.spot);
    if (sawMissing) fullPrice = Math.max(1, Math.floor((agreed.price * grams) / agreed.grams));
    if (sawSwap) fullPrice = Math.max(1, Math.min(fullPrice, Math.round(IC.Catalog.getStreetPricePerGram(agreed.strainId, qualityId) * grams)));

    // Ya gastaste la energía al desplazarte hasta aquí: entregar el paquete no gasta energía
    give.commit();

    const paidNow = isShort && allowCredit ? Math.min(msg.shortOffer, fullPrice) : fullPrice;
    const owedNow = fullPrice - paidNow;

    const dayPhase = IC.State.getDayPhase(state.worldMinutes);
    // Un pase limpio llama menos la atención que estar medio minuto con la mochila abierta en la calle
    const paceHeat = typeof secs !== 'number' ? 0 : secs <= 9 ? -1 : secs > 30 ? 2 : 0;
    // Con la patrulla delante, peor
    const watch = IC.Police.sight(state);
    const watchHeat = watch && watch.here && !watch.bribed ? 3 : 0;
    state.street.handoff = null;
    const finalHeat = Math.max(1, (msg.heat || 2) + (dayPhase.heatMod || 0) + paceHeat + watchHeat);
    const qualDef = IC.Catalog.WEED_QUALITIES[qualityId] || IC.Catalog.WEED_QUALITIES.neutra;

    // Satisfacción real del cliente al ver/probar la calidad (estrellas) tras la entrega!
    let satisfactionTrust = 4;
    let satisfactionNote = `${qualDef.stars} conforme`;
    let respectExtra = 0;
    let later = null; // Lo que cambiará su confianza cuando la pruebe
    const fairDelivered = IC.Catalog.getStreetPricePerGram(strainId, qualityId) * grams;
    // Buena, sí, pero a precio de oro: le gusta, y menos de lo que podría
    const dear = qualDef.tier >= 2 && fullPrice > fairDelivered * (qualDef.tier >= 3 ? 1.22 : 1.35);
    // Se va contento sin saber que se la has colado. Puede que lo note al probarla, o al pesarla en casa
    const fooled = risk.gap > 0 && !sawSwap;
    const findsOut = fooled && Math.random() < risk.home;
    const hiddenMissing = sawMissing ? 0 : missing;
    const weighs = hiddenMissing > 0 && Math.random() <= weight.home;
    const giftHome = extra > 0 && !sawExtra && !sawSwap && !findsOut && Math.random() <= weight.home;

    if (fooled) {
      satisfactionTrust = 3;
      satisfactionNote = 'no nota nada raro (+3 Confianza)';
    } else if (qualDef.tier === 0) {
      satisfactionTrust = fullPrice > fairDelivered * 1.15 ? -8 : -3;
      satisfactionNote = `${qualDef.stars} ${satisfactionTrust < -3 ? 'decepcionado' : 'floja, pero barata'} (${satisfactionTrust} Confianza)`;
    } else if (qualDef.tier === 1) {
      satisfactionTrust = 4;
      satisfactionNote = `${qualDef.stars} contento (+4 Confianza)`;
    } else if (dear) {
      satisfactionTrust = qualDef.tier >= 3 ? 12 : 6;
      respectExtra = qualDef.tier - 1;
      satisfactionNote = `${qualDef.stars} le gusta, aunque le ha salido cara (+${satisfactionTrust} Confianza)`;
    } else if (qualDef.tier === 2) {
      satisfactionTrust = wasPremiumPitch ? 13 : 10;
      respectExtra = 1;
      satisfactionNote = `${qualDef.stars} muy contento (+${satisfactionTrust} Confianza)`;
    } else if (qualDef.tier >= 3) {
      satisfactionTrust = wasPremiumPitch ? 22 : 18;
      respectExtra = 2;
      satisfactionNote = `${qualDef.stars} ¡alucinado! (+${satisfactionTrust} Confianza)`;
    }
    if (!sees && !sawMissing && !fooled && qualDef.tier !== 1) {
      later = { trust: qualDef.tier === 0 ? (satisfactionTrust < -3 ? -9 : -5) : satisfactionTrust - 4, respect: respectExtra };
      satisfactionTrust = 4;
      respectExtra = 0;
      satisfactionNote = 'aún no la ha probado (+4 Confianza)';
    }
    if (sawMissing) {
      satisfactionTrust = weight.trust;
      satisfactionNote = `pilla que ${missing === 1 ? 'falta' : 'faltan'} ${say(missing)} g (${satisfactionTrust} Confianza)`;
    } else if (sawSwap) {
      satisfactionTrust = -12;
      satisfactionNote = `nota que no es lo prometido (-12 Confianza)`;
    } else if (sawExtra && satisfactionTrust > 0) {
      satisfactionTrust += weight.trust + (owedMore ? 4 : 0);
      satisfactionNote = `ve que le pones ${say(extra)} g de más (+${satisfactionTrust} Confianza)`;
    } else if (owedMore && !extra) {
      satisfactionTrust -= 5;
      satisfactionNote = `esperaba algo de más, como le dijiste (${satisfactionTrust > 0 ? '+' : ''}${satisfactionTrust} Confianza)`;
    }

    state.cash += paidNow;
    state.respect += Math.max(1, Math.floor(grams / 2) + respectExtra);
    state.heat = IC.State.clamp(state.heat + finalHeat, 0, 100);
    IC.State.spend(state, 10);
    state.street.dealsDone += 1;

    const { rel } = getActiveEmployer(state);
    rel.deals += 1;

    state.phone.lastClientId = msg.contactId || msg.sender;
    let contact = state.phone.contacts.find((c) => c.id === msg.contactId);
    let addedNewContact = false;

    if (!contact && msg.isReferral && msg.referralDefId) {
      const rDef = IC.Catalog.REFERRAL_POOL.find((r) => r.id === msg.referralDefId);
      if (rDef) {
        contact = {
          id: rDef.id,
          name: rDef.name,
          relation: `De parte de ${msg.referredByName || rDef.referredByName || 'un conocido'}`,
          weedKnowledge: rDef.weedKnowledge || 'habitual',
          locationId: rDef.locationId,
          preferredPhases: rDef.preferredPhases || ['tarde', 'noche'],
          minGrams: rDef.minGrams,
          maxGrams: rDef.maxGrams,
          trust: 45,
          heat: rDef.heat,
          deals: 0,
          owedToYou: 0,
          debtDueAtV: 0,
          cooldownUntilV: 0,
          texts: rDef.texts,
          life: msg.life || null,
        };
        if (!contact.life) contact.life = IC.People.birth(contact, state.worldMinutes);
        if (state.era > 0 && IC.Petty.room(state) > 0) IC.Petty.take(state, contact);
        state.phone.contacts.push(contact);
        addedNewContact = true;
      }
    }

    const before = contact && (contact.deals || 0) > 0 ? { again: !!IC.People.paidFor(contact, agreed.strainId) } : null;
    if (contact) {
      contact.handledBy = IC.Coop ? IC.Coop.getActorId() : 'host';
      contact.deals = (contact.deals || 0) + 1;
      // Recuerda lo que le gustó: volverá a por lo mismo y se lo recomendará a sus amigos
      if (satisfactionTrust > 0) {
        contact.liked = { strainId: agreed.strainId, qualityId, unitPrice: IC.People.sane(contact, agreed.strainId, qualityId, fullPrice / Math.max(1, grams)) };
      } else if (contact.liked && contact.liked.strainId === agreed.strainId) {
        contact.liked = null;
      }
      if (sawSwap) contact.burnt = (contact.burnt || 0) + 1; // Quien te pilla una vez, mira más la siguiente
      // Y se acuerda de cómo pesas. Con una bolsa justa se le va pasando el enfado
      if (sawMissing || sawExtra) IC.People.weighed(contact, sawMissing ? -1 : 1);
      else if (!missing && contact.weight < 0) IC.People.weighed(contact, 1);
      delete contact.owesMore;
      if (passed) contact.passed = (contact.passed || 0) + 1;
      else IC.Breed.onSale(state, agreed.strainId, { grams, tier: qualDef.tier, happy: satisfactionTrust > 0, fresh: !IC.People.paidFor(contact, agreed.strainId) });
      // Y lo que pagó a gusto: la próxima vez ese precio no le sorprenderá
      if (satisfactionTrust > 0) IC.People.remember(contact, agreed.strainId, qualityId, agreed.price / Math.max(1, agreed.grams));
      else IC.People.forget(contact, agreed.strainId);
      contact.trust = IC.State.clamp((contact.trust || 40) + satisfactionTrust + (owedNow > 0 ? 5 : 0), 0, 100);
      // Volverá cuando se le acabe: cuanto más se lleva, más tarda
      IC.People.onSale(contact, grams, paidNow, state.worldMinutes);
      contact.cooldownUntilV = state.worldMinutes + 60;
      if (owedNow > 0) {
        contact.owedToYou = (contact.owedToYou || 0) + owedNow;
        contact.debtDueAtV = IC.People.debtDueAt(contact, state.worldMinutes);
      }
      // Lo que te dirá cuando la pruebe. Cuándo, lo decide core/verdict.js
      if ((state.tutorialStep || 0) >= 3) {
        let fbType = null;
        if (sawMissing || sawSwap) {
          fbType = null; // Ya te lo ha dicho a la cara
        } else if (weighs || findsOut) {
          fbType = 'real_scam'; // Solo se queja quien tiene motivos
        } else if (hiddenMissing || fooled) {
          fbType = null; // Ni se ha enterado
        } else if (qualDef.tier >= 3 || (qualDef.tier === 2 && (later || wasPremiumPitch || Math.random() < 0.55))) {
          fbType = 'praise';
        } else if (later) {
          fbType = 'weak'; // Floja, pero le costó poco: te lo dice y ya está
        } else if (giftHome) {
          fbType = 'gift'; // Ha pesado la bolsa en casa y hay de más
        }
        // Si aún no te había dicho qué tal la anterior, cuenta igual
        const was = contact.pendingFeedback;
        if (was && was.later) contact.trust = IC.State.clamp(contact.trust + was.later.trust, 0, 100);
        if (fbType && !(was && was.type === 'real_scam')) {
          contact.pendingFeedback = {
            type: fbType,
            soldAtV: state.worldMinutes,
            first: !before,
            again: !!before && before.again && !passed,
            strainId: agreed.strainId,
            given: strainId,
            qualityId,
            grams,
            paidNow: fullPrice,
            wasPremiumPitch,
            dear,
            why: weighs ? 'missing' : risk.why,
            missing: weighs ? hiddenMissing : 0,
            extra: giftHome ? extra : 0,
            weightTrust: weighs || giftHome ? weight.trust : 0,
            later,
          };
          contact.pendingFeedback.dueAtV = IC.Verdict.plan(contact, contact.pendingFeedback, state.worldMinutes);
        }
      }
    }

    msg.status = 'done';
    IC.Road.check(state);
    IC.Quests.on(state, 'sale', { g: grams });
    IC.Climb.count(state, 'sold', grams);
    IC.Trade.did(state, 'chaval', 3);
    if (contact) contact.trust = IC.State.clamp((contact.trust || 40) + IC.Trade.trust(state), 0, 100);
    IC.Market.sold(state, strainId, grams);

    if (state.tutorialStep === 1) {
      state.tutorialStep = 2;
      state.phone.nextMsgAtV = state.worldMinutes + 5;
    }

    const nameOf = (id) => IC.Catalog.WEED_STRAINS[id]?.name || 'hierba';
    const stName = passed ? `${nameOf(strainId)} como si fuera ${nameOf(agreed.strainId)}` : nameOf(agreed.strainId);
    // Lo que dice al abrir la bolsa
    const mood = sawMissing
      ? missing / agreed.grams < 0.2 ? 'pizca' : 'falta'
      : sawSwap
      ? risk.why === 'before' ? 'otra' : 'cambiada'
      : owedNow > 0
      ? 'debe'
      : sawExtra
      ? owedMore ? 'cumple' : 'extra'
      : owedMore && !extra
      ? 'olvido'
      : !sees
      ? 'ciego'
      : fooled
      ? 1
      : Math.min(3, qualDef.tier);
    const outcome = {
      paid: paidNow,
      owed: owedNow,
      trust: contact ? satisfactionTrust + (owedNow > 0 ? 5 : 0) : 0,
      heat: finalHeat,
      bad: satisfactionTrust < 0,
      fooled: fooled || (hiddenMissing > 0 && !sawSwap),
      unseen: extra > 0 && !sawExtra && !sawSwap,
      waits: !!later,
      isNew: addedNewContact,
      lasts: contact ? IC.People.lastsText(contact, state.worldMinutes) : '',
      line: IC.Voice.say(contact || IC.People.personOf(state, msg), `mano_${mood}`),
    };
    IC.State.addLog(
      state,
      owedNow > 0
        ? `🤝 Pase de ${say(grams)}g ${stName} (${qualDef.name}) con ${msg.sender}: cobras ${IC.State.dots(paidNow)}€, debe ${IC.State.dots(owedNow)}€ · ${satisfactionNote}.`
        : `🤝 Pase de ${say(grams)}g ${stName} (${qualDef.name}) con ${msg.sender}: +${IC.State.dots(paidNow)}€ · ${satisfactionNote}${addedNewContact ? ' (★ ¡Añadido a tu agenda!)' : ''}.`,
      qualDef.tier === 0 ? 'warning' : 'success',
      ts
    );
    IC.Tell.say(state, owedNow > 0 ? 'debe' : passed ? 'cambiazo' : 'venta', { who: msg.sender, strain: strainId, other: agreed.strainId, grams, cash: paidNow, owe: owedNow }, msg.id);

    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(
      owedNow > 0
        ? `Cobras ${IC.State.dots(paidNow)}€ (debe ${IC.State.dots(owedNow)}€) · ${msg.sender}: ${satisfactionNote}.`
        : addedNewContact
        ? `+${IC.State.dots(paidNow)}€ · ${satisfactionNote} · ★ ¡Añadido a tu agenda!`
        : `+${IC.State.dots(paidNow)}€ · ${msg.sender}: ${satisfactionNote}.`,
      { raid, netCash: paidNow, outcome }
    );
  }

  function collectClientDebt(state, msgId, now) {
    const ts = now || IC.State.nowSec();
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.kind !== 'debt_repay' || msg.status !== 'unread') return fail('Ya cobraste esta deuda.');
    const amt = msg.payout || 0;
    state.cash += amt;
    state.respect += 1;
    state.moral = IC.State.clamp(state.moral + 2, -100, 100);
    msg.status = 'done';
    const c = state.phone.contacts.find((x) => x.id === msg.contactId);
    if (c) {
      c.owedToYou = 0;
      c.trust = IC.State.clamp((c.trust || 50) + 6, 0, 100);
    }
    IC.State.addLog(state, `💶 ${msg.sender} te devuelve los ${IC.State.dots(amt)}€ que te debía. ¡Es de palabra!`, 'success', ts);
    IC.Tell.say(state, 'cobro', { who: msg.sender, cash: amt });
    IC.State.saveState(state);
    return ok(`Cobrados +${IC.State.dots(amt)}€ de ${msg.sender}.`, { netCash: amt });
  }

  function askEmployerStock(state, now) {
    const ts = now || IC.State.nowSec();
    if (state.era !== 0) return fail('Ya produces tu propia mercancía en el cártel.');
    const { def, rel } = getActiveEmployer(state);
    if (IC.Road.closed(state, def.id)) return fail(`${def.dealerName} no te contesta. Pregunta a otro proveedor en el Almacén.`);
    const stockSummary = (rel.stock || [])
      .map((s) => {
        const stN = IC.Catalog.WEED_STRAINS[s.strainId]?.name;
        const qN = IC.Catalog.WEED_QUALITIES[s.qualityId]?.name;
        const c5 = IC.Road.dealerPrice(state, def.id, s.strainId, s.qualityId, 5, rel.trust);
        return `${stN} [${qN}] (${s.stockGrams}g disp. · 5g=${IC.State.dots(c5)}€)`;
      })
      .join(' y ');
    pushPhoneMessage(state, {
      id: `msg_ask_${ts}_${Math.floor(Math.random() * 999)}`,
      sender: def.name.split(' (')[0],
      roleTag: 'Proveedor',
      kind: 'boss_note',
      text: `${stockSummary ? `Hoy tengo en el Almacén: ${stockSummary}` : 'Hoy me lo han quitado todo de las manos. Pásate luego'}.${rel.debt > 0 ? ` Recuerda que me debes ${IC.State.dots(rel.debt)}€.` : ''}`,
      status: 'read',
      ts,
      expiresAtV: 0,
    });
    IC.State.saveState(state);
    return ok(`${def.name.split(' (')[0]} te mandó su lista de hoy.`);
  }

  function completeTutorialIfDebtCleared(state, rel, ts) {
    if ((state.tutorialStep === 1 || state.tutorialStep === 2) && state.street.dealsDone >= 1 && rel.debt <= 0) {
      state.tutorialStep = 3;
      state.phone.nextMsgAtV = state.worldMinutes + 20;
      pushPhoneMessage(state, {
        id: `msg_tut_done_${ts}`,
        sender: 'El Tuerto',
        roleTag: 'Proveedor',
        kind: 'boss_note',
        text: 'Tienes palabra y ya no me debes nada. Cuando quieras más, pregúntame por aquí o pásate. Y un consejo: cuanto más te lleves de golpe, más barato te sale.',
        status: 'read',
        ts,
        expiresAtV: 0,
      });
      IC.State.addLog(state, '★ ¡Tutorial completado! Ya operas libremente en la calle.', 'success', ts);
      IC.Road.check(state);
    }
  }

  function takeBagsFromBoss(state, now) {
    return requestDealerCredit(state, state.street.activeEmployer, null, 5, now);
  }

  function payBossDebt(state, now) {
    return payDealerDebt(state, state.street.activeEmployer, now);
  }

  // --- VENDERLE A UN PROVEEDOR LO QUE NO ES HIERBA: lo de los encargos y, desde la Era II, lo del laboratorio ---
  const LOAD_DAYS = 4;
  // Lo que ya le has llevado estos días, en euros de la calle: se le va olvidando
  const loadOf = (state, rel) => (rel.load ? Math.max(0, rel.load.n * (1 - (state.worldMinutes - rel.load.v) / (LOAD_DAYS * 1440))) : 0);
  function getCartelContrabandOffer(state, empId, sl, amount) {
    const item = IC.Catalog.CONTRABAND_CATALOG[sl.itemId];
    if (!item) return { pay: 0, drop: 1 };
    const { def, rel } = getDealerState(state, empId);
    const n = Math.max(1, Math.min(sl.grams, Math.floor(Number(amount) || 0) || Infinity));
    const value = n * IC.State.getSlotUnitValue(sl);
    // Se queda su parte por moverlo: menos cuanto más se fía de ti, y paga más por lo que mejor vende
    const share = (0.52 + (IC.State.clamp(rel.trust || 0, 0, 100) / 100) * 0.2) * (item.preferredCartel === def.id ? 1.15 : 1);
    const room = 600 + 500 * state.era + 300 * (state.buildings.garito || 0);
    const drop = IC.State.clamp(1 - (0.45 * (loadOf(state, rel) + value * 0.5)) / room, 0.35, 1);
    return { n, value, drop, pay: Math.max(8, Math.round(value * share * drop)) };
  }

  function deliverContrabandToCartel(state, empId, slotIdx, amount) {
    const { def, rel } = getDealerState(state, empId);
    if (state.respect < def.minRespect) return fail(`Necesitas ${def.minRespect} de Respeto para tratar con ${def.dealerName}.`);
    const slots = IC.State.getSlots(state);
    const idx = Number(slotIdx);
    const sl = slots[idx];
    if (!sl || !IC.State.isContrabandSlot(sl) || sl.grams <= 0) return fail('Eso ya no está ahí.');
    const item = IC.Catalog.CONTRABAND_CATALOG[sl.itemId];
    if (!item) return fail('Producto inválido.');

    const deal = getCartelContrabandOffer(state, def.id, sl, amount);
    const what = `${IC.State.formatSlotAmount({ ...sl, grams: deal.n })} de ${IC.Lab.inText(sl.itemId)}`;
    const pref = item.preferredCartel === def.id;
    sl.grams -= deal.n;
    if (sl.grams <= 0) slots[idx] = null;
    state.cash += deal.pay;
    rel.load = { n: loadOf(state, rel) + deal.value, v: state.worldMinutes };
    // Al empezar, llevarle algo así es un detalle enorme. Con un laboratorio, es un negocio más
    const trustGain = state.era === 0 ? Math.min(18, 6 + item.tier * 3 + (pref ? 4 : 0)) : Math.min(6, Math.round(deal.pay / 250) + (pref ? 1 : 0));
    rel.trust = IC.State.clamp((rel.trust || 0) + trustGain, 0, 100);
    rel.deals = (rel.deals || 0) + 1;
    state.respect += state.era === 0 ? item.tier + (pref ? 2 : 1) : Math.floor(deal.pay / 400);

    const paid = `${deal.pay.toLocaleString('es-ES', { useGrouping: 'always' })} €`;
    rel.lastMood = 'happy';
    rel.lastDialogue =
      deal.drop < 0.7
        ? `Me traes más de lo que puedo mover. ${paid}, y no me traigas más en unos días.`
        : pref
        ? `Justo lo que mejor vende mi gente. ${what}... Esta misma noche está en la calle. Toma, ${paid}.`
        : state.era === 0
        ? `Buen golpe. Tú no tienes a quién vendérselo, así que se encarga mi gente. Toma, ${paid}.`
        : `No es lo que más se mueve por aquí, pero lo colocaré. ${paid}.`;
    IC.State.addLog(state, `Le vendes ${what} a ${def.dealerName}: +${paid}.`, 'success');
    IC.Tell.say(state, 'coloco', { item: what, dealer: def.dealerName, cash: deal.pay });
    IC.State.saveState(state);
    return ok(`${def.dealerName} te da ${paid} por ${what}.`, { netCash: deal.pay, dealerId: def.id, mood: 'happy' });
  }

  function unlockCartelEra(state, customName, viaBetrayal, now) {
    const ts = now || IC.State.nowSec();
    state.era = 1;
    IC.State.emptyMattress(state);
    state.street.location = 'piso';
    state.street.travelingTo = null;
    state.street.betrayed = !!viaBetrayal;
    state.cartelName = customName && customName.trim() ? customName.trim().slice(0, 28) : 'Cártel del Sur';
    state.buildings.garito = 1;
    IC.Rooms.onFound(state);
    IC.Books.ensure(state);
    IC.Staff.ensure(state);
    IC.Lab.ensure(state);
    IC.Deals.ensure(state);
    IC.State.addLog(
      state,
      `🔥 ¡NACE "${state.cartelName.toUpperCase()}"! Has salido de la esquina: ya tienes local propio, con sitio para seis plantas y un almacén, y puedes contratar a tu primera gente.`,
      'success',
      ts
    );
    IC.Tell.say(state, 'cartel', { item: state.cartelName });
  }

  function foundOwnCartel(state, customName, now) {
    const ts = now || IC.State.nowSec();
    if (state.era !== 0) return fail('Ya fundaste tu cártel.');
    if (state.op) return fail('Acaba antes lo que tienes entre manos.');
    const done = IC.Road.found(state, customName); // Paga el local y cierra la Era I
    if (!done.ok || done.chat) return done; // O te encuentras con que alguien más quiere hablar del tema
    state.respect += 10;
    state.moral = IC.State.clamp(state.moral + 6, -100, 100);
    state.exports.tonsStock = Number((state.exports.tonsStock + 0.15).toFixed(2));
    IC.State.saveState(state);
    return ok('', { eraUp: true });
  }

  // De la Era II a la III se pasa cuando tú quieres, con el botón de tu camino (core/climb.js)
  function openCity(state, ts) {
    IC.Climb.close(state);
    IC.Foe.leave(state);
    state.era = 2;
    state.districtControl.barrio_asfalto = Math.max(state.districtControl.barrio_asfalto || 0, 15);
    IC.State.addLog(state, `${IC.Catalog.ERAS[2].name}: se abre el mapa. Cuatro bandas se reparten la ciudad y ya saben tu nombre.`, 'success', ts);
  }
  function leapEra(state, now) {
    if (state.era !== 1) return fail('Eso ya lo has hecho.');
    if (state.op) return fail('Acaba antes lo que tienes entre manos.');
    const why = IC.Climb.lacks(state);
    if (why) return fail(why);
    openCity(state, now || IC.State.nowSec());
    IC.State.saveState(state);
    return ok('', { eraUp: true });
  }

  function debugAdvanceEra(state, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0) {
      state.cash += 1800;
      state.respect = Math.max(state.respect, IC.Road.FOUND.respect);
      IC.State.addInventoryLot(state, 'og_kush', 'neutra', 1000);
      IC.State.addInventoryLot(state, 'white_widow', 'buena', 250);
      unlockCartelEra(state, 'Cártel del Sur', false, ts);
    } else if (state.era === 1) {
      state.buildings.garito = Math.max(state.buildings.garito, 2);
      state.buildings.garaje = Math.max(state.buildings.garaje, 1);
      state.buildings.tapadera = Math.max(state.buildings.tapadera, 1);
      state.buildings.enfermeria = Math.max(state.buildings.enfermeria, 1);
      state.cash += 4500;
      state.respect = Math.max(state.respect, IC.Road.nextEra(state).respect);
      openCity(state, ts);
    } else if (state.era === 2) {
      state.buildings.garito = Math.max(state.buildings.garito, 3);
      state.cash += 25000;
      state.respect = Math.max(state.respect, IC.Road.nextEra(state).respect);
      state.exports.tonsStock = Number((state.exports.tonsStock + 5.0).toFixed(2));
      checkEraAdvancement(state, ts);
    } else {
      return fail('Ya estás en la Era máxima (El Patrón).');
    }
    IC.State.saveState(state);
    return ok(`Avanzado a ${IC.Catalog.ERAS[state.era].name}.`, { eraUp: true });
  }

  // =========================================================================
  // ERA 1+: SEDE, STATS, ENCARGOS, BANDA, COMISARÍA, MAPA
  // =========================================================================

  function startBuildingUpgrade(state, buildingId, now) {
    const ts = now || IC.State.nowSec();
    const def = IC.Catalog.BUILDINGS[buildingId];
    if (!def) return fail('Edificio desconocido.');
    if (state.buildings.upgrading) return fail('Ya hay una obra en marcha.');

    const currentLevel = state.buildings[buildingId];
    const name = IC.Rooms.buildingName(state, buildingId);
    if (currentLevel >= def.maxLevel) return fail(`${name} ya está al nivel máximo.`);

    // Compra inicial (Nv.0 -> Nv.1) instantánea para el edificio bloqueado
    if (currentLevel === 0) {
      if (state.buildings.garito < 1) return fail('Primero necesitas tu propio local.');
      if (state.cash < def.unlockCost) return fail(`Necesitas ${def.unlockCost.toLocaleString('es-ES', { useGrouping: 'always' })}€ para comprar ${name}.`);
      state.cash -= def.unlockCost;
      state.buildings[buildingId] = 1;
      state.respect += 4;
      IC.State.addLog(state, `Compras ${name}.`, 'success', ts);
      IC.Tell.say(state, 'compro', { item: IC.Tell.building(state, buildingId), cash: def.unlockCost });
      if (buildingId === 'enfermeria') IC.Lab.onBuy(state);
      checkEraAdvancement(state, ts);
      IC.State.saveState(state);
      return ok(`${name}: ya es tuyo.`);
    }

    if (buildingId !== 'garito' && currentLevel >= state.buildings.garito) {
      return fail(`Amplía antes tu local (ahora es de nivel ${state.buildings.garito}).`);
    }

    const cost = def.upgradeCost(currentLevel);
    const duration = def.upgradeDuration(currentLevel);
    if (state.cash < cost) return fail(`Necesitas ${cost.toLocaleString('es-ES', { useGrouping: 'always' })}€.`);

    state.cash -= cost;
    state.buildings.upgrading = {
      buildingId,
      targetLevel: currentLevel + 1,
      startedAt: ts,
      endsAt: ts + duration,
    };
    IC.State.addLog(state, `Empieza la obra: ${name} pasa a nivel ${currentLevel + 1} (-${cost.toLocaleString('es-ES', { useGrouping: 'always' })}€).`, 'info', ts);
    IC.Tell.say(state, 'obra', { item: IC.Tell.building(state, buildingId), n: currentLevel + 1, cash: cost });
    IC.State.saveState(state);
    return ok(`Empieza la obra: ${name}, nivel ${currentLevel + 1}.`);
  }

  function collectTapaderaVault(state) {
    const amount = Math.floor(state.buildings.tapaderaVault);
    if (amount <= 0) return fail('La caja fuerte está vacía.');
    state.cash += amount;
    state.buildings.tapaderaVault = 0;
    IC.State.addLog(state, `Caja fuerte del Negocio Tapadera vaciada: +${amount.toLocaleString('es-ES', { useGrouping: 'always' })}€.`, 'success');
    IC.Tell.say(state, 'caja', { cash: amount });
    IC.State.saveState(state);
    return ok(`Recogidos ${amount.toLocaleString('es-ES', { useGrouping: 'always' })}€ de la Tapadera.`);
  }

  function resolveNarrativeEvent(state, optionKey, now) {
    const ts = now || IC.State.nowSec();
    if (!state.pendingEvent) return fail('No hay evento pendiente.');

    const pending = state.pendingEvent;
    const ev = IC.Catalog.NARRATIVE_EVENTS[pending.eventId];
    if (!ev) return fail('Evento desconocido.');

    const eff = IC.State.getEffectiveStats(state);
    let cashDelta = pending.baseReward || 0;
    let heatDelta = pending.baseHeat || 0;
    let moralDelta = 0;
    let respectDelta = 4;
    let tonsDelta = pending.tonsBonus || 0;
    let outcomeText = '';
    let injured = false;
    let eraUp = false;

    if (optionKey === 'FALLBACK') {
      const anyAvailable = ev.options.some((o) => o.check(state, eff, ts));
      if (anyAvailable) return fail('Tienes opciones disponibles.');
      heatDelta += 5;
      outcomeText = 'Te retiras discretamente con el pago base sin arriesgar más.';
    } else {
      const opt = ev.options.find((o) => o.key === optionKey);
      if (!opt) return fail('Opción inválida.');
      if (!opt.check(state, eff, ts)) return fail(`Requisito no cumplido: ${opt.reqLabel}.`);

      const fx = opt.effects;
      if (typeof fx.cash === 'number') cashDelta += fx.cash;
      if (typeof fx.heat === 'number') heatDelta += fx.heat;
      if (typeof fx.moral === 'number') moralDelta += fx.moral;
      if (typeof fx.respect === 'number') respectDelta += fx.respect;
      if (typeof fx.tons === 'number') tonsDelta += fx.tons;
      if (fx.factions) {
        Object.keys(fx.factions).forEach((fid) => adjustFaction(state, fid, fx.factions[fid]));
      }

      // Resultado especial: Intercepción de Envío Internacional
      if (fx.exportOutcome && pending.exportShipment) {
        const shp = pending.exportShipment;
        const mult = fx.exportOutcome === 'full' ? 1 : fx.exportOutcome === 'partial' ? 0.8 : 0.5;
        const earned = Math.round(shp.payout * mult);
        cashDelta = earned;
        state.exports.totalTonsExported = Number((state.exports.totalTonsExported + shp.tons * mult).toFixed(2));
        state.exports.totalExportRevenue += earned;
      }

      // Si se pierde la mercancía al huir de una trampa de cliente
      if (fx.loseTrapGrams && pending.trapGrams) {
        IC.Stash.lose(state, pending.trapGrams);
      }

      if (fx.injuryRisk) {
        const statVal = eff[fx.injuryStat || 'fuerza'] || 5;
        const mitigatedChance = Math.max(0.1, fx.injuryRisk - Math.max(0, statVal - 5) * 0.05);
        if (Math.random() < mitigatedChance) {
          injured = true;
          const dur = calcInjuryDuration(state, 420, ts);
          state.injuredUntil = Math.max(state.injuredUntil, ts + dur);
        }
      }
      outcomeText = opt.outcomeText;
    }

    const hasImpulsive = state.henchmen.some((h) => h.trait === 'impulsivo' && !h.activeRoute && IC.Crew.isFree(h));
    if (hasImpulsive && Math.random() < 0.25) heatDelta += 5;

    state.cash = Math.max(0, state.cash + cashDelta);
    state.heat = IC.State.clamp(state.heat + heatDelta, 0, 100);
    state.moral = IC.State.clamp(state.moral + moralDelta, -100, 100);
    state.respect = Math.max(0, state.respect + respectDelta);
    if (tonsDelta > 0 && state.era >= 1) {
      state.exports.tonsStock = Number((state.exports.tonsStock + tonsDelta).toFixed(2));
    }

    if (moralDelta <= -10) {
      state.henchmen.forEach((h) => {
        if (h.trait === 'ex_policia') h.loyalty = IC.State.clamp(h.loyalty - 8, 0, 100);
      });
    }

    state.pendingEvent = null;

    const summaryParts = [];
    summaryParts.push(cashDelta >= 0 ? `+${cashDelta.toLocaleString('es-ES', { useGrouping: 'always' })}€` : `-${Math.abs(cashDelta).toLocaleString('es-ES', { useGrouping: 'always' })}€`);
    if (tonsDelta > 0 && state.era >= 1) summaryParts.push(`+${tonsDelta.toFixed(2)}t`);
    if (respectDelta) summaryParts.push(`+${respectDelta} Resp`);
    if (heatDelta) summaryParts.push(`+${heatDelta}% Calor`);
    if (injured) summaryParts.push('HERIDO');

    IC.State.addLog(state, `[${ev.title}] ${outcomeText} (${summaryParts.join(' · ')})`, injured ? 'warning' : 'success', ts);

    if (checkEraAdvancement(state, ts)) eraUp = true;
    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(outcomeText, { raid, injured, eraUp, summary: summaryParts.join(' · ') });
  }

  // --- COMISARÍA & FACCIONES ---

  function payPoliceBribe(state, contactId, now) {
    const ts = now || IC.State.nowSec();
    const def = IC.Catalog.POLICE_CONTACTS.find((c) => c.id === contactId);
    if (!def) return fail('Contacto inválido.');
    if (state.buildings.garito < def.requiredHq) return fail(`Necesitas un local de nivel ${def.requiredHq}.`);
    if (state.cash < def.cost) return fail(`Necesitas ${def.cost.toLocaleString('es-ES', { useGrouping: 'always' })}€.`);

    state.cash -= def.cost;
    const key = `${contactId}Until`;
    state.police[key] = Math.max(ts, state.police[key] || 0) + def.durationSecs;
    state.moral = IC.State.clamp(state.moral - 2, -100, 100);
    adjustFaction(state, 'firma', 3);
    adjustFaction(state, 'puerto', -2);
    IC.State.addLog(state, `Soborno pagado a ${def.name} (${def.cost.toLocaleString('es-ES', { useGrouping: 'always' })}€, ${def.durationLabel}).`, 'info', ts);
    IC.Tell.say(state, 'soborno', { item: IC.Tell.plain(def.name), cash: def.cost });
    IC.State.saveState(state);
    return ok(`${def.name} en nómina (${def.durationLabel}).`);
  }

  function executePoliceOp(state, opId, factionId, now) {
    const ts = now || IC.State.nowSec();
    if (state.police.comisarioUntil <= ts) return fail('Debes tener al Comisario Jefe activo.');
    const op = IC.Catalog.POLICE_OPS.find((o) => o.id === opId);
    const faction = IC.Catalog.FACTIONS[factionId];
    if (!op || !faction) return fail('Operación inválida.');
    if ((state.police.opCooldowns[opId] || 0) > ts) return fail('Operación en enfriamiento.');
    if (state.cash < op.cost) return fail(`Necesitas ${op.cost.toLocaleString('es-ES', { useGrouping: 'always' })}€.`);

    state.cash -= op.cost;
    state.police.opCooldowns[opId] = ts + op.cooldownSecs;
    adjustFaction(state, factionId, -18);
    state.moral = IC.State.clamp(state.moral - 6, -100, 100);

    let msg = '';
    if (opId === 'precintar') {
      state.police.activeEffects.precintar = { factionId, endsAt: ts + op.effectSecs };
      msg = `Locales de ${faction.name} precintados por la policía durante 12h.`;
    } else if (opId === 'redada_ruta') {
      const loot = 2200 + Math.floor(Math.random() * 1001);
      state.cash += loot;
      state.exports.tonsStock = Number((state.exports.tonsStock + 0.8).toFixed(2));
      state.heat = IC.State.clamp(state.heat + 6, 0, 100);
      state.respect += 10;
      msg = `Redada contra ${faction.name}: confiscas ${loot.toLocaleString('es-ES', { useGrouping: 'always' })}€ y +0.8 t de mercancía.`;
      checkAndTriggerRaid(state, ts);
    } else if (opId === 'orden_captura') {
      state.police.activeEffects.orden_captura = { factionId, endsAt: ts + op.effectSecs };
      msg = `Orden de Captura emitida contra la cúpula de ${faction.name} (6h).`;
    }

    IC.State.addLog(state, `[Comisario Jefe] ${msg}`, 'warning', ts);
    checkEraAdvancement(state, ts);
    IC.State.saveState(state);
    return ok(msg);
  }

  function useFantasmasHeatClear(state, now) {
    const ts = now || IC.State.nowSec();
    if (state.factions.fantasmas < 15) return fail('Requiere afinidad ≥ +15 con Los Fantasmas.');
    if (state.cash < 450) return fail('Necesitas 450€.');
    if (state.heat <= 0) return fail('Tu Calor ya está al 0%.');
    state.cash -= 450;
    state.heat = IC.State.clamp(state.heat - 25, 0, 100);
    IC.State.addLog(state, 'Los Fantasmas borran tus antecedentes (-25% Calor).', 'success', ts);
    IC.State.saveState(state);
    return ok('-25% Calor Policial.');
  }

  function collectDistrictTax(state) {
    const amount = Math.floor(state.pendingDistrictTax);
    if (amount <= 0) return fail('No hay impuestos pendientes.');
    state.cash += amount;
    state.pendingDistrictTax = 0;
    IC.State.addLog(state, `Cobras lo de tus barrios: +${amount.toLocaleString('es-ES', { useGrouping: 'always' })}€.`, 'success');
    IC.Tell.say(state, 'barrios', { cash: amount });
    IC.State.saveState(state);
    return ok(`Tus barrios te dejan ${amount.toLocaleString('es-ES', { useGrouping: 'always' })} €.`);
  }

  // --- TU BANDA ---

  // La vida de tu gente está en core/crew.js y su trabajo, en core/staff.js
  const crewAction = (name) => (state, ...args) => {
    const res = IC.Crew[name](state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  const payHenchmanBonus = crewAction('bonus');
  const dismissHenchman = crewAction('dismiss');
  const answerCrew = crewAction('answer');
  const talkCrew = crewAction('talk');
  const faceCrew = crewAction('face');
  const dayOffCrew = crewAction('dayOff');

  // =========================================================================
  // ERA 3: EXPORTACIÓN GLOBAL DE TONELADAS (AVIONETAS, LANCHAS, SUBMARINOS)
  // =========================================================================

  function buyWholesaleTons(state, tonsAmount) {
    if (state.era < 3) return fail('Desbloquea la Era IV (El Patrón) para comprar al por mayor.');
    const unitCost = 4200; // 4.200€ por tonelada al productor local
    const cost = Math.round(unitCost * tonsAmount);
    if (state.cash < cost) return fail(`Necesitas ${cost.toLocaleString('es-ES', { useGrouping: 'always' })}€ para comprar ${tonsAmount} t.`);
    state.cash -= cost;
    state.exports.tonsStock = Number((state.exports.tonsStock + tonsAmount).toFixed(2));
    IC.State.addLog(state, `Almacén cargado: compras ${tonsAmount} tonelada(s) al por mayor por ${cost.toLocaleString('es-ES', { useGrouping: 'always' })}€.`, 'info');
    IC.Tell.say(state, 'toneladas', { item: IC.Tell.tons(tonsAmount), cash: cost });
    IC.State.saveState(state);
    return ok(`+${tonsAmount} t en el almacén.`);
  }

  function unlockExportVehicle(state, vehicleId) {
    if (state.era < 3) return fail('Requiere Era IV (El Patrón).');
    const v = IC.Catalog.EXPORT_VEHICLES.find((x) => x.id === vehicleId);
    if (!v) return fail('Vehículo inválido.');
    if (state.exports.unlockedVehicles.includes(vehicleId)) return fail('Ya tienes este transporte.');
    if (state.cash < v.unlockCost) return fail(`Necesitas ${v.unlockCost.toLocaleString('es-ES', { useGrouping: 'always' })}€ para adquirir ${v.name}.`);

    state.cash -= v.unlockCost;
    state.exports.unlockedVehicles.push(vehicleId);
    state.respect += 20;
    IC.State.addLog(state, `★ ¡FLOTA AMPLIADA! Has adquirido: ${v.name} (Capacidad ${v.capacityTons} t).`, 'success');
    IC.Tell.say(state, 'compro', { item: IC.TalkData.FLEET[v.id] || v.name, cash: v.unlockCost });
    IC.State.saveState(state);
    return ok(`${v.name} lista para operar.`);
  }

  function computeExportRisk(state, vehicle, dest, now) {
    const eff = IC.State.getEffectiveStats(state);
    let risk = vehicle.baseRisk + dest.customsRisk;
    if (dest.preferred.includes(vehicle.id)) risk -= 0.05;
    risk -= Math.max(0, eff.astucia - 5) * 0.015;
    risk -= eff.hackerCustomsBonus;
    if (state.police.inspectorUntil > now) risk -= 0.12;
    if (vehicle.id === 'contenedor' && state.factions.puerto >= 20) risk -= 0.08;
    if (vehicle.id === 'avioneta' && state.factions.firma >= 20) risk -= 0.08;
    if (state.factions.fantasmas >= 25) risk -= 0.06;
    return IC.State.clamp(Number(risk.toFixed(2)), 0.04, 0.75);
  }

  function launchGlobalExport(state, vehicleId, destId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era < 3) return fail('Desbloquea la Era IV para exportar toneladas.');
    const v = IC.Catalog.EXPORT_VEHICLES.find((x) => x.id === vehicleId);
    const d = IC.Catalog.EXPORT_DESTINATIONS.find((x) => x.id === destId);
    if (!v || !d) return fail('Transporte o destino inválido.');
    if (!state.exports.unlockedVehicles.includes(vehicleId)) return fail(`Primero debes comprar ${v.name}.`);
    if (state.exports.activeShipments.length >= 3) return fail('Máximo 3 envíos internacionales simultáneos.');
    if (state.exports.tonsStock < v.capacityTons) {
      return fail(`Necesitas ${v.capacityTons} t en almacén (tienes ${state.exports.tonsStock.toFixed(2)} t).`);
    }
    if (state.cash < v.runCost) return fail(`Necesitas ${v.runCost.toLocaleString('es-ES', { useGrouping: 'always' })}€ de costes logísticos.`);

    const eff = IC.State.getEffectiveStats(state);
    const speedMult = Math.max(0.45, 1 - state.buildings.garaje * 0.05 - Math.max(0, eff.conduccion - 5) * 0.02);
    const duration = Math.max(25, Math.round(v.durationSecs * speedMult));
    const risk = computeExportRisk(state, v, d, ts);
    let flashMult = 1;
    if (
      state.phone &&
      state.phone.flashExportBonus &&
      state.phone.flashExportBonus.destId === d.id &&
      state.phone.flashExportBonus.endsAt > ts
    ) {
      flashMult = 1 + state.phone.flashExportBonus.bonusPct / 100;
      state.phone.flashExportBonus = null;
    }
    const payout = Math.round(v.capacityTons * d.pricePerTon * destPreferredBonus(v, d) * flashMult);

    state.cash -= v.runCost;
    state.exports.tonsStock = Number((state.exports.tonsStock - v.capacityTons).toFixed(2));
    state.heat = IC.State.clamp(state.heat + Math.round(v.heatGain / 2), 0, 100);

    state.exports.activeShipments.push({
      id: `exp_${ts}_${Math.floor(Math.random() * 9999)}`,
      vehicleId: v.id,
      destId: d.id,
      tons: v.capacityTons,
      startedAt: ts,
      endsAt: ts + duration,
      payout,
      risk,
      heatOnArrive: Math.round(v.heatGain / 2),
    });

    IC.State.addLog(
      state,
      `${v.icon} Envío lanzado: ${v.capacityTons} t rumbo a ${d.name} (${duration}s · est. ${payout.toLocaleString('es-ES', { useGrouping: 'always' })}€ · riesgo ${Math.round(risk * 100)}%).`,
      'info',
      ts
    );
    IC.Tell.say(state, 'envio', { item: IC.Tell.tons(v.capacityTons), room: d.name });
    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(`${v.name} rumbo a ${d.name} (${v.capacityTons} t).`, { raid });
  }

  function destPreferredBonus(v, d) {
    return d.preferred.includes(v.id) ? 1.1 : 1.0;
  }

  // Hace algo de otro módulo y, si sale, guarda la partida
  const saved = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };

  // Cerrar un trato por el chat: al final le contestas si lo llevas encima o si vas a preparárselo
  const sealing = (run) => (state, msgId, ...args) => {
    const res = run(state, msgId, ...args);
    if (res.ok && IC.Stash.promise(state, msgId)) IC.State.saveState(state);
    return res;
  };

  IC.Actions = {
    // La hierba en bolsas (core/stash.js)
    prepareBag: saved((state, msgId, qualityId, grams) => IC.Stash.prepare(state, msgId, qualityId, grams)),
    passBag: saved((state, to, strainId, qualityId, pack) => IC.Stash.passBag(state, to, strainId, qualityId, pack)),
    passFor: saved((state, to, msgId) => IC.Stash.passFor(state, to, msgId)),
    prepareFor: saved((state, owner, msgId, qualityId, grams) => IC.Stash.prepareFor(state, owner, msgId, qualityId, grams)),
    undoBag: saved((state, msgId) => IC.Stash.undo(state, msgId)),
    makeBags: saved((state, strainId, qualityId, packs) => IC.Stash.make(state, strainId, qualityId, packs)),
    openBags: saved((state, slotIdx) => IC.Stash.open(state, slotIdx)),
    toss: saved((state, key, grams) => IC.Stash.toss(state, key, grams)),
    packUp: saved((state, strainId, qualityId) => IC.Stash.packUp(state, strainId, qualityId)),
    // Los negocios grandes, los coches de la empresa y El Pirri
    dealAnswer: saved((state, id, what) => IC.Deals.answer(state, id, what)),
    dealAsk: saved((state, id, money, grams, days) => IC.Deals.ask(state, id, money, grams, days)),
    dealPrep: saved((state, id, car, driver, guard, ...lots) => IC.Deals.prep(state, id, car, driver, guard, ...lots)),
    dealUndo: saved((state, id) => IC.Deals.undo(state, id)),
    dealCancel: saved((state, id) => IC.Deals.cancel(state, id)),
    dealChoose: saved((state, id, optId) => IC.Deals.choose(state, id, optId)),
    dealShare: saved((state, pct) => IC.Deals.setShare(state, pct)),
    carBuy: saved((state, kind) => IC.Deals.buyCar(state, kind)),
    carSell: saved((state, id) => IC.Deals.sellCar(state, id)),
    carPlates: saved((state, id) => IC.Deals.plates(state, id)),
    pirriTalk: saved((state) => IC.Pirri.talk(state)),
    pirriReply: saved((state, convId, optId) => IC.Pirri.reply(state, convId, optId)),
    checkAndTriggerRaid,
    calcInjuryDuration,
    answerStop: (state, choice, now) => IC.Police.answer(state, choice, now),
    hideBag: (state) => IC.Police.hideBag(state),
    openBag: (state, msgId) => IC.Police.openBag(state, msgId),
    closeBag: (state) => IC.Police.closeBag(state),
    setLight: (state, on) => IC.Police.setLight(state, on),
    moveMeet: (state, msgId) => IC.Chat.moveMeet(state, msgId),
    adjustFaction,
    checkEraAdvancement,
    pushPhoneMessage,
    getTravelCostMins,
    getTravelEnergyCost,
    travelToLocation,
    waitUntilMeetup,
    sleepUntilMorning,
    stashMattressCash,
    withdrawMattressCash,
    restInApartment,
    acceptPhoneMessage: sealing(acceptPhoneMessage),
    declinePhoneMessage,
    showMenu: (state, msgId, now) => IC.Chat.showMenu(state, msgId, now),
    answerClient: sealing((state, msgId, choice, now) => IC.Chat.answer(state, msgId, choice, now)),
    blockPhoneContact,
    vetReferralMessage,
    URGENCY_META,
    getContactKnowledge,
    computeNegotiationDetails,
    computeNegotiationChance,
    buildOfferLine,
    submitChatOffer: sealing(submitChatOffer),
    acceptCounterOffer: sealing(acceptCounterOffer),
    startOutgoingPitch,
    resolveClientDispute,
    completePhoneMeetup,
    collectClientDebt,
    markMessageRead,
    getActiveEmployer,
    getDealerState,
    switchStreetEmployer,
    buyFromDealer,
    requestDealerCredit,
    payDealerDebt,
    askDealerForStrain: (state, empId, strainId, now) => IC.Supplier.askStrain(state, empId, strainId, now),
    askDealerForMore: (state, empId, now) => IC.Supplier.askMore(state, empId, now),
    askDealerRumour: (state, empId, id) => IC.Supplier.askRumour(state, empId, id),
    greetDealer: (state, empId, optId) => IC.Supplier.greet(state, empId, optId),
    haggleDeal: (state, empId, slotId, money, grams, credit) => IC.Haggle.deal(state, empId, slotId, money, grams, credit),
    haggleStart: (state, empId, slotId, money, grams, mode, credit) => IC.Haggle.start(state, empId, slotId, money, grams, mode, credit),
    haggleEnd: (state, empId, runId, ms) => IC.Haggle.finish(state, empId, runId, ms),
    getCreditLimit: (state, empId) => {
      const { def, rel } = getDealerState(state, empId);
      return creditLimit(state, def, rel);
    },
    buyEmployerSlot,
    getGrowEquipTier,
    getMissingGrowGear,
    getGrowDryingUpgrade,
    computeGrowExpectedQuality,
    computeGrowPreview,
    buyGrowSeed,
    buyGrowSupply,
    upgradeGrowEquipment,
    fitOutRoom,
    startWeedGrow,
    applyFertilizerToPlant,
    treatPlantDisease,
    askNico: (state) => IC.Garden.askNico(state),
    waterPlant,
    snipPlantBud,
    waterAllPlants,
    trainPlant,
    pluckDeadLeaf,
    harvestEarly,
    getPlotEnv,
    getPlotLabel,
    getGrowPlots,
    getGrowPct,
    getRipeness,
    getTraining,
    cutAndDryPlant,
    cropGrams,
    collectDriedPlant,
    upgradeGrowDrying,
    getCartelContrabandOffer,
    deliverContrabandToCartel,
    askEmployerStock,
    takeBagsFromBoss,
    payBossDebt,
    foundOwnCartel,
    unlockCartelEra,
    claimGoal: (state, id) => (state.era > 0 ? IC.Climb : IC.Road).claim(state, id),
    closeClimb: (state) => IC.Climb.seen(state),
    leapEra,
    answerBoss: (state, issueId, optId) => IC.Road.answer(state, issueId, optId),
    startShowdown: (state) => IC.Road.startFight(state),
    // Las misiones que te llegan (core/quests.js)
    questAnswer: (state, uid, choice) => IC.Quests.answer(state, uid, choice),
    questDo: (state, uid, what) => IC.Quests.act(state, uid, what),
    questLater: (state, uid) => IC.Quests.shelve(state, uid),
    questResume: (state, uid) => IC.Quests.resume(state, uid),
    questClaim: (state, uid) => IC.Quests.claim(state, uid),
    answerStreet: (state, optId, now) => IC.Barrio.answer(state, optId, now),
    dismissStreet: (state) => IC.Barrio.dismiss(state),
    faceRival: (state, now) => IC.Barrio.face(state, now),
    hangAround: (state, now) => IC.Barrio.hang(state, now),
    nameCartel: (state, name) => IC.Road.nameCartel(state, name),
    debugAdvanceEra,
    startTraining: (state, actId, now) => IC.Skills.start(state, actId, now),
    stopTraining: (state) => IC.Skills.stop(state),
    trainRep: (state, kind) => IC.Skills.rep(state, kind),
    startBuildingUpgrade,
    collectTapaderaVault,
    startOp: (state, id, lot) => IC.Jobs.begin(state, id, lot),
    chooseOp: (state, index, key) => IC.Jobs.choose(state, index, key),
    leaveOp: (state) => IC.Jobs.leave(state),
    // Los que hacéis entre dos: las reglas están en core/duo.js
    duoAid: (state, id, key) => IC.Duo.aid(state, id, key),
    duoTell: (state, what, key) => IC.Duo.tell(state, what, key),
    duoMove: (state, what, key) => IC.Duo.move(state, what, key),
    duoSkip: (state, key) => IC.Duo.skip(state, key),
    refreshBoard: (state) => IC.Jobs.refreshBoard(state),
    resolveNarrativeEvent,
    payPoliceBribe,
    executePoliceOp,
    useFantasmasHeatClear,
    // La guerra por los barrios: las reglas están en core/war.js
    startHit: (state, districtId, mode) => IC.War.hit(state, districtId, mode),
    guardCrew: (state, id, districtId) => IC.War.guard(state, id, districtId),
    joinDefense: (state, on) => IC.War.join(state, on),
    hireDefense: (state) => IC.War.hire(state),
    answerRival: (state, issueId, choice) => IC.War.answer(state, issueId, choice),
    callRival: (state, faction, what) => IC.War.call(state, faction, what),
    collectDistrictTax,
    payHenchmanBonus,
    dismissHenchman,
    answerCrew,
    talkCrew,
    faceCrew,
    dayOffCrew,
    buyWholesaleTons,
    unlockExportVehicle,
    computeExportRisk,
    launchGlobalExport,
  };
})(window);
