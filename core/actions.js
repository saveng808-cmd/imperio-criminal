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
    const lostCash = Math.floor(state.cash * 0.4);
    state.cash = Math.max(0, state.cash - lostCash);
    state.heat = 30;
    const injurySecs = calcInjuryDuration(state, 900, now);
    state.injuredUntil = Math.max(state.injuredUntil, now + injurySecs);
    IC.State.addLog(
      state,
      `¡REDADA AUTOMÁTICA! Pierdes ${lostCash.toLocaleString('es-ES')}€ (40%), el Calor baja a 30% y quedas herido ${Math.ceil(injurySecs / 60)} min.`,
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

    if (state.era === 1 && state.buildings.garito >= 2 && state.respect >= 95) {
      state.era = 2;
      state.districtControl.barrio_asfalto = Math.max(state.districtControl.barrio_asfalto || 0, 15);
      promotedEra = IC.Catalog.ERAS[2];
      IC.State.addLog(
        state,
        `★ ¡NUEVA ERA DESBLOQUEADA! ${promotedEra.name}: Se abre el Mapa de la Ciudad y la Guerra de Facciones.`,
        'success',
        ts
      );
    }

    if (state.era === 2 && state.buildings.garito >= 3 && state.respect >= 220) {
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
    state.phone.messages.unshift(msg);
    // Se olvidan las conversaciones cerradas más viejas, nunca una abierta
    for (let i = state.phone.messages.length - 1; i > 0 && state.phone.messages.length > 36; i--) {
      if (!['unread', 'accepted'].includes(state.phone.messages[i].status)) state.phone.messages.splice(i, 1);
    }
    if (msg.status === 'unread') {
      state.phone.unreadCount = (state.phone.unreadCount || 0) + 1;
    }
  }

  function getTravelCostMins(state) {
    // Salir desde Tu Piso cuesta 15m (prepararte y bajar); si ya estás en la calle, moverte a otro punto son solo 5m
    return IC.Skills.travelMins(state.stats.conduccion, !!state.street && state.street.location === 'piso');
  }

  function getTravelEnergyCost(state, locationId) {
    // Volver a Tu Piso siempre es gratis (0⚡) para no quedarte nunca atrapado sin descansar
    if (locationId === 'piso') return 0;
    if (state.street && state.street.location === locationId) return 0;
    return IC.Skills.travelEnergy(state.stats.fuerza, !!state.street && state.street.location === 'piso');
  }

  function travelToLocation(state, locationId, now) {
    const ts = now || IC.State.nowSec();
    const loc = IC.Catalog.STREET_LOCATIONS[locationId];
    if (!loc) return fail('Lugar desconocido.');
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    if (state.street.location === locationId && !state.street.travelingTo) {
      return ok(`Ya estás en ${loc.name}.`);
    }
    const minsCost = getTravelCostMins(state);
    const energyCost = getTravelEnergyCost(state, locationId);
    if (energyCost > 0 && state.energy < energyCost) {
      return fail(`Necesitas ${energyCost}⚡ de Energía para ir a ${loc.name}. Vuelve a Tu Piso (0⚡) para descansar.`);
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
      endsAt: ts + 2, // 2s reales en pantalla -> +15m desde Tu Piso, +5m desde la calle
      virtualMinutesCost: minsCost,
    };
    IC.State.saveState(state);
    const destName = state.era > 0 && locationId === 'piso' ? 'La Sede' : loc.name;
    return ok(`Yendo a ${destName} (+${minsCost} min${energyCost > 0 ? ` · -${energyCost}⚡` : ''})...`);
  }

  function waitUntilMeetup(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.status !== 'accepted') return fail('Cita no disponible.');
    const meetV = msg.meetAtV || state.worldMinutes;
    if (state.worldMinutes >= meetV) return ok(`${msg.sender} ya está aquí.`);
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    const targetV = IC.Police.waitLimit(state, meetV);

    const deltaV = Math.ceil(targetV - state.worldMinutes);
    state.worldMinutes = targetV;
    // Esperar tranquilamente recupera algo de energía (+1 por cada 15 min virtuales)
    const energyGain = Math.floor(deltaV / 15);
    if (energyGain > 0) state.energy = IC.State.clamp(state.energy + energyGain, 0, 100);
    IC.State.saveState(state);
    if (targetV < meetV) return ok(`Dejas de esperar: hay una patrulla. ${msg.sender} llega a las ${IC.State.formatVirtualHM(meetV)}.`, { needsTime: true });
    return ok(`Esperas ${deltaV} min hasta las ${IC.State.formatVirtualHM(targetV)}. ¡${msg.sender} acaba de llegar!`);
  }

  function sleepUntilMorning(state) {
    if (state.street.location !== 'piso') return fail('Solo puedes dormir en Tu Piso.');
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
      `🌙 Duermes ${sleptHours}h en Tu Piso. Amanece el Día ${IC.State.getVirtualDay(targetV)} (09:00) con Energía al 100% y -10% Calor.`,
      'success'
    );
    IC.State.saveState(state);
    return ok(`Buenos días (Día ${IC.State.getVirtualDay(targetV)} · 09:00). Energía al 100%.`);
  }

  function stashMattressCash(state, amount) {
    if (state.street.location !== 'piso' && state.era === 0) {
      return fail('Vuelve a Tu Piso para esconder dinero bajo el colchón.');
    }
    const amt = Math.min(Math.floor(state.cash), amount);
    if (amt <= 0) return fail('No tienes efectivo en mano para esconder.');
    state.cash -= amt;
    state.street.mattressCash += amt;
    IC.State.addLog(state, `Escondes ${amt.toLocaleString('es-ES')}€ bajo el colchón (a salvo de redadas).`, 'info');
    IC.State.saveState(state);
    return ok(`${amt.toLocaleString('es-ES')}€ guardados bajo el colchón.`);
  }

  function withdrawMattressCash(state) {
    if (state.street.location !== 'piso' && state.era === 0) {
      return fail('Vuelve a Tu Piso para sacar tu dinero del colchón.');
    }
    const amt = Math.floor(state.street.mattressCash || 0);
    if (amt <= 0) return fail('No hay dinero bajo el colchón.');
    state.cash += amt;
    state.street.mattressCash = 0;
    IC.State.addLog(state, `Sacas ${amt.toLocaleString('es-ES')}€ de tu escondite del colchón.`, 'info');
    IC.State.saveState(state);
    return ok(`Recuperados ${amt.toLocaleString('es-ES')}€.`);
  }

  function restInApartment(state, now) {
    const ts = now || IC.State.nowSec();
    if (state.street.location !== 'piso') return fail('Solo puedes descansar en Tu Piso.');
    if (state.energy >= 100) return fail('Tu energía ya está al máximo.');
    IC.Skills.leave(state);
    const gain = IC.Skills.restGain(state.stats.fuerza);
    state.energy = IC.State.clamp(state.energy + gain, 0, 100);
    state.worldMinutes += 45; // Descansar gasta 45 min virtuales
    state.street.lastRestAt = ts;
    IC.State.addLog(state, `Descansas 45 min en Tu Piso (+${gain} Energía · ahora son las ${IC.State.formatVirtualHM(state.worldMinutes)}).`, 'success', ts);
    IC.State.saveState(state);
    return ok(`Descansas 45 min (+${gain} Energía).`);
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
      IC.State.addLog(state, `📱 Trato cerrado con ${msg.sender}: ${agreed.grams}g (${IC.Catalog.WEED_STRAINS[agreed.strainId]?.name}) por ${agreed.price}€ a las ${horaStr} en ${locName}.`, 'info', ts);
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
    if (msg && msg.kind === 'boss_note' && msg.status === 'unread') msg.status = 'read';
    IC.State.saveState(state);
    return ok('');
  }

  function getActiveEmployer(state) {
    const id = state.street.activeEmployer || 'tuerto';
    return {
      def: IC.Catalog.STREET_EMPLOYERS[id] || IC.Catalog.STREET_EMPLOYERS.tuerto,
      rel: state.street.employers[id] || state.street.employers.tuerto,
    };
  }

  function switchStreetEmployer(state, employerId) {
    if (state.era !== 0) return fail('Ya tienes tu propio cártel.');
    const def = IC.Catalog.STREET_EMPLOYERS[employerId];
    if (!def) return fail('Proveedor inválido.');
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

  function computeNegotiationDetails(state, msg, strainId, qualityId, grams, price, pitchTone, shortMode, photo) {
    const eff = IC.State.getEffectiveStats(state);
    const reqStrainId = msg.requestedStrainId || 'og_kush';
    const wantsAny = reqStrainId === 'any' || !!msg.isOutgoing;
    const sameStrain = wantsAny || strainId === reqStrainId;
    const urgencyInfo = URGENCY_META[msg.urgency] || URGENCY_META.neutral;

    // El cliente NO sabe la calidad (estrellas) antes de recibirla:
    // juzga por variedad, precio que pides, CONFIANZA en tu palabra y SU CONOCIMIENTO en porros (Novato/Habitual/Entendido).
    const contact = (state.phone && state.phone.contacts ? state.phone.contacts : []).find(
      (c) => c.id === msg.contactId
    );
    const dealsWithClient = contact ? contact.deals || 0 : 0;
    const clientTrust = contact ? contact.trust || 40 : 25;
    const isNewClient = !!msg.isReferral || dealsWithClient === 0;
    const knowledge = getContactKnowledge(state, msg.contactId, msg);

    const baseNeutraUnit = IC.Catalog.getStreetPricePerGram(strainId, 'neutra');
    const topRefUnit = IC.Catalog.getStreetPricePerGram(strainId, 'excelente');
    const askedUnit = price / Math.max(1, grams);

    const reqGramsSafe = Math.max(1, msg.requestedGrams || 2);
    const statedUnitBudget = msg.clientBudget ? msg.clientBudget / reqGramsSafe : baseNeutraUnit;
    const baselineExpectedUnit = Math.max(baseNeutraUnit, statedUnitBudget);

    // Solo es "venta Premium / cara" si pides por gramo bastante MAS de lo que el propio cliente ya esperaba pagar
    const isPremiumAsk =
      (pitchTone === 'premium' && askedUnit > baselineExpectedUnit * 1.12) ||
      askedUnit >= Math.max(baseNeutraUnit * 1.45, statedUnitBudget * 1.25);

    // Cantidad parcial: el cliente pidió más gramos de los que le ofreces
    const isPartialGrams = !msg.isOutgoing && grams < reqGramsSafe;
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
    const credibilityCapUnit = Math.max(
      statedUnitBudget,
      baseNeutraUnit + (topRefUnit - baseNeutraUnit) * Math.min(1.18, pitchCredFactor)
    );

    const trustPriceExp = clientTrust >= 75 ? 1.45 : clientTrust >= 55 ? 1.2 : 1.0;
    const expectedUnit = Math.max(baseNeutraUnit, Math.round(baseNeutraUnit * trustPriceExp));
    // Si te ha preguntado qué más llevas, lo que traía para gastar vale también para otra variedad
    const refUnit = sameStrain || msg.askedOther || msg.haggling ? Math.max(expectedUnit, statedUnitBudget) : expectedUnit;
    const fairTotal = refUnit * grams;

    const baseBudget = msg.clientBudget || Math.max(6, reqGramsSafe * refUnit);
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
      if (msg.isOutgoing) reasons.push('Le escribes tú primero');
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
          reasons.push(`Poca confianza (${clientTrust}) para ${Math.round(askedUnit)}€/g`);
        }

        if (pitchTone === 'premium') {
          const pitchBoost = clientTrust >= 45 || knowledge.id === 'entendido' ? 10 : 4;
          score += pitchBoost;
          reasons.push(`Vendes calidad top (+${pitchBoost}%)`);
        }

        if (credRatio > 1.0) {
          score -= (credRatio - 1.0) * 95;
          reasons.push(`Duda que valga ${Math.round(askedUnit)}€/g`);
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
      if (msg.askedOther) {
        score += 16;
        reasons.unshift('Te ha preguntado qué más llevas (+16%)');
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
          const shortPen = knowledge.id === 'entendido' && urgencyInfo.id === 'patient' ? 12 : 4;
          score -= shortPen;
          reasons.push(`Menos de la mitad de lo que pidió (-${shortPen}%)`);
        }
      } else if (gramsRatio < 0.5) {
        score -= 8;
        reasons.push(`Poca cantidad frente a ${reqG}g`);
      }
    }

    // Seguir la conversación: ceder ayuda, marear cansa
    const last = IC.Chat.lastOffer(msg);
    if (last && !msg.counterOffer && last.strainId === strainId && last.qualityId === qualityId && grams >= last.grams && price < last.price) {
      // Si el regateo lo ha pedido él, una rebaja de verdad casi siempre le vale
      const begged = msg.ask && msg.ask.kind === 'price';
      const eased = Math.min(begged ? 40 : 24, Math.round((1 - price / last.price) * (begged ? 200 : 90)));
      score += eased;
      reasons.unshift(`Le has bajado el precio (+${eased}%)`);
    }
    if ((msg.rounds || 0) >= 2) {
      score -= (msg.rounds - 1) * 8;
      reasons.push('Se está cansando de darle vueltas');
    }

    // Con foto delante la calidad se juzga sola
    if (photo || IC.Chat.hasSeen(msg, { strainId, qualityId })) {
      const seen = IC.Chat.photoOdds({ strainId, qualityId }, clientTrust, isPremiumAsk);
      if (seen) {
        score += seen.score;
        reasons.push(seen.reason);
      }
    }

    score += (eff.labia - 3) * 3;
    let maxCap = sameStrain ? (isPremiumAsk ? 92 : 97) : msg.askedOther ? 90 : 82;
    // La confianza convence, pero no pone dinero en el bolsillo ni gasta lo que tiene en casa
    const life = IC.People.judge(state, msg, grams, price);
    if (life) {
      score += life.score;
      reasons.unshift(...life.reasons);
    }
    // Sobre la mesa hay una contraoferta suya: cuenta lo cerca que te quedes de ella
    const odds = IC.Chat.haggleOdds(state, msg, { strainId, qualityId, grams, price }, score);
    if (odds) {
      score = odds.score;
      maxCap = 97;
      reasons.unshift(odds.reason);
    }
    const chance = life && life.block ? 0 : IC.State.clamp(Math.round(score), 5, maxCap);

    return {
      chance,
      qualityId,
      life,
      sameStrain,
      isNewClient,
      dealsWithClient,
      clientTrust,
      knowledge,
      isPremiumAsk,
      isPartialGrams,
      isActuallyShort,
      isHoldingBack,
      effectiveShortMode,
      reqGramsSafe,
      statedUnitBudget,
      credibilityCapUnit: Math.round(credibilityCapUnit),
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
    const st = IC.Catalog.WEED_STRAINS[strainId].name;
    const hora = IC.State.formatVirtualHM(IC.Chat.meetAt(msg, vCurr));
    const top = details.isPremiumAsk;
    const reserved = details.effectiveShortMode === 'reserved';
    if (msg.isOutgoing) {
      const who = msg.sender.split(' ')[0];
      return top
        ? `Ey ${who}, me ha llegado una ${st} de locos (${g}g por ${p}€). Confía en mí, esto es calidad top. ¿Quedamos a las ${hora}?`
        : `Ey ${who}, tengo ${g}g de ${st} por ${p}€ por si te interesa pillar hoy a las ${hora}.`;
    }
    if (!details.sameStrain) {
      const req = IC.Catalog.WEED_STRAINS[msg.requestedStrainId || 'og_kush'].name;
      if (details.isPartialGrams) {
        if (top) return `No tengo ${req} y solo me quedan ${g}g de ${st} top (${p}€). Merece mucho la pena, ¿te animas?`;
        return reserved
          ? `No tengo ${req} y de ${st} solo puedo soltarte ${g}g ahora por ${p}€. ¿Te vale?`
          : `No tengo ${req} y solo me quedan ${g}g de ${st}, te los dejo en ${p}€. ¿Te apañas?`;
      }
      return top
        ? `No tengo ${req}, pero traigo una ${st} top (${g}g por ${p}€). Te aseguro que merece la pena, ¿te animas?`
        : `No tengo ${req}, pero te ofrezco ${g}g de ${st} por ${p}€. ¿Te vale?`;
    }
    if (details.isPartialGrams) {
      if (top) {
        return reserved
          ? `El resto lo tengo reservado, pero te puedo pasar ${g}g de ${st} crema top por ${p}€. ¿Cerramos a las ${hora}?`
          : `Ahora mismo solo me quedan ${g}g de ${st}, pero es calidad top (${p}€). ¿Te apañas a las ${hora}?`;
      }
      return reserved
        ? `El resto lo tengo ya comprometido, ahora solo puedo pasarte ${g}g de ${st} por ${p}€. ¿Te sirve a las ${hora}?`
        : `Ahora mismo solo me quedan ${g}g de ${st}, te los dejo en ${p}€ al mismo precio. ¿Te apañas para las ${hora}?`;
    }
    return top
      ? `Tengo ${g}g de ${st} por ${p}€. Confía en mí, vale cada euro porque es crema de la buena. ¿Cerramos a las ${hora}?`
      : `Tengo ${g}g de ${st} por ${p}€. ¿Cerramos a las ${hora}?`;
  }
  function submitChatOffer(state, msgId, strainId, qualityId, grams, price, now, pitchTone, shortMode, photo) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.kind !== 'client_order' || msg.status !== 'unread') return fail('Este chat ya está cerrado.');

    const g = Math.max(1, Math.floor(Number(grams) || 1));
    const p = Math.max(1, Math.round(Number(price) || 1));
    const lot = state.street.inventory.find((l) => l.strainId === strainId && l.qualityId === qualityId);
    if (!lot || lot.grams < g) return fail(`No tienes ${g}g de esa variedad/calidad en la mochila.`);

    const stDef = IC.Catalog.WEED_STRAINS[strainId];
    const qDef = IC.Catalog.WEED_QUALITIES[qualityId];
    const reqStrainId = msg.requestedStrainId || 'og_kush';
    const wantsAny = reqStrainId === 'any' || !!msg.isOutgoing;
    const reqDef = wantsAny ? null : IC.Catalog.WEED_STRAINS[reqStrainId];
    if (msg.promised) {
      msg.meetAtV = IC.Chat.meetAt(msg, vCurr);
      msg.expiresAtV = msg.meetAtV + 75;
    }
    const horaStr = IC.State.formatVirtualHM(msg.meetAtV || vCurr + 30);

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
    const myLine = buildOfferLine(msg, strainId, g, p, details, vCurr);
    msg.lastOfferedQualityId = qualityId;
    const line = { from: 'me', text: myLine, vMin: vCurr, qualityId };
    if (photo && !IC.Chat.hasSeen(msg, { strainId, qualityId })) {
      line.pic = IC.Chat.budPic({ strainId, qualityId, grams: g });
      IC.Chat.markSeen(msg, { strainId, qualityId });
    }
    msg.chatLog.push(line);
    // Si la ha visto y la quiere igual, luego no puede decir que le vendiste humo
    msg.pitchedAsPremium = isPremium && !(qDef.tier < 2 && IC.Chat.hasSeen(msg, { strainId, qualityId }));

    const chance = details.chance;
    const offer = { strainId, qualityId, grams: g, price: p, pitchedAsPremium: msg.pitchedAsPremium, shortMode: sMode === 'reserved' ? 'reserved' : 'white_lie' };
    const prevCo = msg.counterOffer;
    const prevOffer = IC.Chat.lastOffer(msg);
    msg.counterOffer = null;
    msg.rounds = (msg.rounds || 0) + 1;
    msg.lastOffer = offer;
    msg.offered = (msg.offered || []).concat(strainId);
    msg.ask = null;

    const pickLine = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const kId = (details.knowledge && details.knowledge.id) || 'habitual';
    const isNovato = kId === 'novato';
    const isEntendido = kId === 'entendido';

    if (msg.isTrap || (chance > 0 && Math.random() * 100 <= chance)) {
      const owes = IC.Chat.seal(msg, offer, details.life);
      const locName = IC.Catalog.STREET_LOCATIONS[msg.locationId]?.name || '';
      let acceptLine = `Trato hecho: ${g}g de ${stDef.name} por ${p}€. Nos vemos a las ${horaStr} en ${locName}.`;
      if (isPremium && isNovato) {
        acceptLine =
          details.clientTrust >= 60
            ? pickLine([
                `Yo no entiendo nada de variedades, pero como tú sabes del tema y confío en ti me fío: ${g}g por ${p}€ a las ${horaStr} en ${locName}.`,
                `Me suena carísimo porque soy novata en esto, pero si tú dices que merece tanto la pena venga, nos vemos a las ${horaStr} en ${locName}.`,
              ])
            : pickLine([
                `¿${p}€?! Pica bastante eh, pero venga, me doy el capricho por probar. Nos vemos a las ${horaStr} en ${locName}.`,
                `Madre mía ${p}€... más te vale que se note la diferencia. A las ${horaStr} en ${locName}.`,
              ]);
      } else if (isPremium && isEntendido) {
        acceptLine =
          details.clientTrust >= 60
            ? pickLine([
                `Si de verdad es ${stDef.name} de interior buena vale esos ${p}€ de sobra. Confío en tu ojo, nos vemos a las ${horaStr} en ${locName}.`,
                `La crema buena se paga, y contigo nunca he fallado. Hecho: ${g}g de ${stDef.name} por ${p}€ a las ${horaStr} en ${locName}.`,
              ])
            : pickLine([
                `Sé lo que cuesta una buena ${stDef.name} top, así que me la juego por ${p}€... pero como sea prensado te la lío. A las ${horaStr} en ${locName}.`,
                `Vale, pago los ${p}€ si de verdad trae buena resina. Nos vemos a las ${horaStr} en ${locName}.`,
              ]);
      } else if (isPremium && details.clientTrust >= 60) {
        acceptLine = pickLine([
          `Si me dices tú que es crema, me fío al 100%. Venga, ${g}g de ${stDef.name} por ${p}€ a las ${horaStr} en ${locName}.`,
          `Contigo nunca he fallado, así que dale: ${g}g de ${stDef.name} por ${p}€ a las ${horaStr} en ${locName}.`,
        ]);
      } else if (isPremium) {
        acceptLine = pickLine([
          `Uf, ${p}€ pica bastante... pero venga, confío en tu palabra. Más te vale que esté buena. Nos vemos a las ${horaStr} en ${locName}.`,
          `Me la juego contigo por ${p}€, pero como no pegue fuerte me vas a oír. A las ${horaStr} en ${locName}.`,
        ]);
      } else if (msg.isOutgoing) {
        acceptLine = `¡Justo me viene de lujo! Guárdame esos ${g}g de ${stDef.name} por ${p}€, nos vemos a las ${horaStr} en ${locName}.`;
      } else if (isPartial && sameStrain) {
        acceptLine =
          sMode === 'reserved'
            ? pickLine([
                `Bueno, con ${g}g por ${p}€ me apaño de sobra hoy. Nos vemos a las ${horaStr} en ${locName}.`,
                `Vale, pásame esos ${g}g por ${p}€ y ya pillaremos más otro día. A las ${horaStr} en ${locName}.`,
              ])
            : pickLine([
                `Sin problema, si solo te quedan ${g}g me apaño de sobra por ${p}€. Nos vemos a las ${horaStr} en ${locName}.`,
                `Tranqui, no pasa nada, me quedo esos ${g}g por ${p}€ y listo. A las ${horaStr} en ${locName}.`,
                `Perfecto, mejor ${g}g por ${p}€ que nada y encima me entra de sobra. Nos vemos a las ${horaStr} en ${locName}.`,
              ]);
      } else if (!sameStrain) {
        if (details.urgencyInfo.id === 'urgent') {
          acceptLine = `Uf, necesito pillar algo ya... venga, me quedo esos ${g}g de ${stDef.name} por ${p}€. Nos vemos a las ${horaStr} en ${locName}.`;
        } else if (!details.isNewClient) {
          acceptLine = `Bueno, como ya te conozco y siempre traes buen género... venga, pásame esos ${g}g de ${stDef.name} (${p}€) a las ${horaStr} en ${locName}.`;
        } else {
          acceptLine = `No es ${reqDef.name}, pero por probar... vale, ${g}g de ${stDef.name} por ${p}€ a las ${horaStr} en ${locName}.`;
        }
      }
      // Si ya llevabais un rato hablando, cierra contestando a lo último
      if (msg.rounds > 1) acceptLine = IC.Chat.dealLine(prevCo, prevOffer, offer, `Nos vemos a las ${horaStr} en ${locName}.`);
      if (owes) {
        acceptLine = pickLine([
          `Vale, pero solo llevo ${msg.shortOffer}€. Los otros ${p - msg.shortOffer}€ te los doy cuando cobre, ¿te fías? A las ${horaStr} en ${locName}.`,
          `Me interesa, lo que pasa es que voy con ${msg.shortOffer}€. Te debo ${p - msg.shortOffer}€ y te los paso en cuanto cobre. Nos vemos a las ${horaStr} en ${locName}.`,
        ]);
      }
      msg.chatLog.push({ from: 'client', text: acceptLine, vMin: vCurr });
      IC.Skills.practice(state, 'labia', msg.haggling || msg.held || prevCo ? 0.14 : 0.07); // Regatear enseña más
      IC.Chat.planFollowUp(state, msg, vCurr);
      IC.State.addLog(state, `📱 Acuerdo con ${msg.sender}: ${g}g ${stDef.name} (${qDef.name}) por ${p}€ a las ${horaStr}.`, 'success', ts);
      IC.State.saveState(state);
      return ok(`¡Trato cerrado! ${g}g por ${p}€ a las ${horaStr}.`, { accepted: true });
    }

    const life = details.life;
    if (life && life.block) {
      if (IC.Chat.askCredit(state, msg, life, offer, vCurr)) {
        IC.State.saveState(state);
        return ok(`A ${msg.sender} no le llega y te pide que le fíes.`, { countered: true });
      }
      const fits = Math.min(g - 1, life.maxGrams);
      if (life.block === 'dinero' && fits >= 1 && msg.rounds <= 2 && (life.who.trust || 0) >= 30) {
        const fitPrice = Math.max(1, Math.min(life.wallet, Math.round((p / g) * fits)));
        msg.counterOffer = { strainId, qualityId, grams: fits, price: fitPrice, pitchedAsPremium: isPremium };
        msg.chatLog.push({
          from: 'client',
          text: prevCo ? `Que no me llega, de verdad. ${fits}g por ${fitPrice}€ es lo que hay.` : pickLine([
            `Uf, ${p}€ no los tengo, voy con ${life.wallet}€. ¿Me pasas ${fits}g por ${fitPrice}€ y listo?`,
            `No me da para tanto. Con lo que llevo me llega para ${fits}g (${fitPrice}€). ¿Te vale?`,
          ]),
          vMin: vCurr,
        });
        IC.State.saveState(state);
        return ok(`A ${msg.sender} no le llega: te pide ${fits}g por ${fitPrice}€.`, { countered: true });
      }
      msg.chatLog.push({ from: 'client', text: IC.People.refusal(life, p), vMin: vCurr });
      IC.Chat.drop(state, msg, vCurr, 180);
      IC.State.addLog(state, `📱 ${msg.sender} no te compra: ${life.reasons[0].toLowerCase()}.`, 'info', ts);
      IC.State.saveState(state);
      return ok(`${msg.sender}: ${life.reasons[0].toLowerCase()}.`);
    }

    // Le pides mucho más de lo que suele pagar: si os conocéis, te dice lo que sí pagaría
    if (life && life.stretch > 0 && msg.rounds === 1 && details.clientTrust >= 40 && sameStrain) {
      const top = Math.max(1, Math.min(p - 1, life.wallet, Math.round(life.fairUnit * g)));
      msg.counterOffer = { strainId, qualityId, grams: g, price: top, pitchedAsPremium: isPremium };
      msg.chatLog.push({
        from: 'client',
        text: pickLine([
          `¿${p}€ por ${g}g? Que nos conocemos... yo a ${Math.round(p / g)}€ el gramo no pillo nunca. Te doy ${top}€.`,
          `Te has flipado un poco con el precio. Por mucho que me fíe de ti, de ${top}€ no paso.`,
        ]),
        vMin: vCurr,
      });
      IC.State.saveState(state);
      return ok(`A ${msg.sender} le parece carísimo: te ofrece ${top}€.`, { countered: true });
    }

    if (prevCo && IC.Chat.holdFirm(msg, prevCo, offer, vCurr)) {
      IC.State.saveState(state);
      return ok(`${msg.sender} no pasa de ${prevCo.price}€. ¿Aceptas?`, { countered: true });
    }

    const willingRefTotal = isPremium
      ? Math.max(g * 3, Math.round(details.credibilityCapUnit * g))
      : IC.Catalog.getStreetPricePerGram(strainId, 'neutra') * g;
    const canCounter = sameStrain
      ? msg.rounds === 1 && chance >= 26
      : msg.rounds === 1 && chance >= 38 && (details.urgencyInfo.id === 'urgent' || !details.isNewClient) && Math.random() < 0.45;

    if (canCounter) {
      const targetPrice = Math.max(
        g * 2,
        Math.round((p + Math.min(p - 1, willingRefTotal)) / 2)
      );
      const finalCounter = targetPrice >= p ? Math.max(g * 2, p - 2) : targetPrice;
      msg.counterOffer = { strainId, qualityId, grams: g, price: finalCounter, pitchedAsPremium: isPremium };
      const counterLine =
        isPremium && isNovato
          ? pickLine([
              `¿${p}€?! ¿Por qué es tan caro, está bañado en oro o qué? Mira, yo no entiendo mucho, pero si me lo dejas en ${finalCounter}€ lo pruebo.`,
              `¡Buah ${p}€ qué burrada! Yo solo quiero fumar un rato... si me lo bajas a ${finalCounter}€ igual me estiro.`,
            ])
          : isPremium && isEntendido
          ? pickLine([
              `Sé que una buena ${stDef.name} se paga, pero ${p}€ está un pelín inflado. Si me la dejas en ${finalCounter}€ te la quito de las manos ya.`,
              `Me mola que traigas calidad, pero ajústamelo a ${finalCounter}€ por esos ${g}g y cerramos al momento.`,
            ])
          : isPremium
          ? `Me fío de ti, pero ${p}€ se me sube un poco... si de verdad es crema te doy ${finalCounter}€ por esos ${g}g y lo cerramos ya.`
          : sameStrain
          ? `Uf, ${p}€ se me sube un poco... Si me dejas esos ${g}g de ${stDef.name} en ${finalCounter}€ lo cerramos ya.`
          : `No era lo que buscaba... pero si me rebajas esos ${g}g de ${stDef.name} a ${finalCounter}€ igual me lo quedo.`;
      msg.chatLog.push({ from: 'client', text: counterLine, vMin: vCurr });
      IC.State.saveState(state);
      return ok(`${msg.sender} contraoferta ${finalCounter}€. ¿Aceptas?`, { countered: true });
    }

    if (IC.Chat.afterReject(state, msg, details, offer, vCurr, prevCo)) {
      IC.State.saveState(state);
      return ok(`A ${msg.sender} no le convence, pero sigue hablando.`, { countered: true });
    }
    IC.Chat.drop(state, msg, vCurr);
    let rejectLine = 'Qué va tío, se me va de precio. Otro día hablamos.';
    if (isPremium && isNovato) {
      rejectLine =
        details.clientTrust >= 60
          ? pickLine([
              `Sé que eres de fiar, pero ${p}€ por ${g}g me parece una locura... yo con algo baratito para echar un rato me conformo.`,
              `Ay tío, me fío de ti pero yo no noto tanto la diferencia como para pagar ${p}€. Mejor otro día algo normalito.`,
            ])
          : pickLine([
              `¿${p}€?! Pero por qué es tan caro, ¿está bañado en oro o qué? Yo solo quiero fumar algo normal tío, paso.`,
              `¿${p}€ por ${g}g?! Ni que lo cultivaran en la NASA... yo no entiendo tanto de porros como para soltar esa pasta.`,
              `Madre mía ${p}€... ¿viene con mechero de diamantes o qué? Qué va, búscate a otro con más cartera.`,
              `¿Por qué cuesta ${p}€ eso? A mí me da igual lo "crema" que sea, solo quería echarme un porro sin arruinarme.`,
            ]);
    } else if (isPremium && isEntendido) {
      rejectLine =
        details.clientTrust < 55
          ? pickLine([
              `A ver, sé lo que vale una buena ${stDef.name} de interior, pero soltar ${p}€ sin conocerte casi... como me cueles prensado me arruinas la noche.`,
              `Por ${p}€ tiene que ser cultivo de club top, y aún no hemos hecho suficientes tratos para jugármela. Otro día.`,
            ])
          : pickLine([
              `Ya sé que mueves crema buena, pero hoy ${p}€ me pilla tieso tío. Guárdame algo así para cuando cobre.`,
              `Sé que la calidad se paga, pero ${p}€ ahora mismo se me escapa del presupuesto. Para la próxima.`,
            ]);
    } else if (isPremium && details.clientTrust < 55) {
      rejectLine = pickLine([
        `¿${p}€?! Tampoco te pases tío, sin conocerte casi ni loco te suelto esa pasta por ${g}g.`,
        `${p}€ por ${g}g es una clavada tío. Si algún día confío más en ti ya veremos.`,
      ]);
    } else if (isPremium) {
      rejectLine = pickLine([
        `Sé que sueles traer cosas buenas, pero ${p}€ ahora mismo se me va de bolsillo. Para la próxima.`,
        `Aunque sea crema, ${p}€ hoy me deja tieso tío. Otro día que vaya más suelto.`,
      ]);
    } else if (msg.isOutgoing) {
      rejectLine = `Gracias por avisar tío, pero ahora mismo voy servido. Otro día te digo.`;
    } else if (isPartial && sameStrain && g / Math.max(1, details.reqGramsSafe) < 0.5) {
      rejectLine = `Uf, con ${g}g no me llega ni para empezar tío, necesitaba los ${details.reqGramsSafe}g para hoy. Ya pillo en otro lado.`;
    } else if (!sameStrain) {
      if (details.isNewClient) {
        rejectLine = `Qué va tío, yo buscaba ${reqDef.name} en concreto. Si no tienes, ya le preguntaré a otro.`;
      } else if (details.urgencyInfo.id === 'patient') {
        rejectLine = `Sin prisa, prefiero esperar a que tengas ${reqDef.name}. Ya me avisas otro día.`;
      } else {
        rejectLine = `Ya sé que lo tuyo suele estar bien, pero hoy me apetece justo ${reqDef.name}. Para la próxima.`;
      }
    }
    if (prevCo) rejectLine = pickLine([`Por ${p}€ no, lo siento. Otro día hablamos.`, 'Nada, pues lo dejamos. Otro día será.', 'Pues miro por ahí, a ver. Ya te digo algo otro día.']);
    msg.chatLog.push({ from: 'client', text: rejectLine, vMin: vCurr });
    IC.State.addLog(state, `📱 ${msg.sender} rechazó tu oferta (${g}g ${stDef.name} por ${p}€).`, 'info', ts);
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
    if (!lot || lot.grams < co.grams) return fail('Ya no tienes esos gramos en la mochila.');

    IC.Chat.seal(msg, Object.assign({}, co, { pitchedAsPremium: !!co.pitchedAsPremium || !!msg.pitchedAsPremium }));
    IC.Chat.planFollowUp(state, msg, vCurr);
    const horaStr = IC.State.formatVirtualHM(msg.meetAtV || vCurr + 30);
    const locName = IC.Catalog.STREET_LOCATIONS[msg.locationId]?.name || '';
    msg.chatLog = msg.chatLog || [];
    msg.chatLog.push({ from: 'me', text: `Venga va, hecho en ${co.price}€.`, vMin: vCurr });
    msg.chatLog.push({ from: 'client', text: `Perfecto, nos vemos a las ${horaStr} en ${locName}.`, vMin: vCurr });
    IC.State.addLog(state, `📱 Contraoferta aceptada con ${msg.sender}: ${co.grams}g por ${co.price}€ a las ${horaStr}.`, 'success', ts);
    IC.State.saveState(state);
    return ok(`Cerrado en ${co.price}€ a las ${horaStr}.`);
  }

  function startOutgoingPitch(state, contactId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    if (IC.State.getTotalGrams(state) <= 0) {
      return fail('No llevas hierba en la mochila para ofrecer.');
    }
    const contact = (state.phone.contacts || []).find((c) => c.id === contactId);
    if (!contact) return fail('Contacto no encontrado.');
    if (contact.ghosted || contact.blockedByPlayer) {
      return fail(`${contact.name} ya no quiere tratos contigo.`);
    }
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
    const meetAtV = vCurr + 30;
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
      requestedGrams: Math.max(1, Math.min(plan.grams, IC.State.getTotalGrams(state))),
      clientBudget: plan.budget,
      urgency: inPreferred ? 'neutral' : 'patient',
      grams: 1,
      payout: 6,
      heat: contact.heat || 2,
      isReferral: false,
      isTrap: false,
      meetAtV,
      expiresAtV: meetAtV + 90,
      text: `Inicias conversación con ${contact.name} para ofrecerle mercancía de tu mochila.`,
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
    const wasRealScam = !!msg.wasRealScam;
    const refundAmt = msg.refundAmt || Math.max(2, Math.round((msg.paidNow || 10) * 0.25));
    const stName = IC.Catalog.WEED_STRAINS[msg.strainId]?.name || 'hierba';

    msg.chatLog = msg.chatLog || [{ from: 'client', text: msg.text, vMin: msg.vMin || vCurr }];

    if (choice === 'calm') {
      const myLine = msg.missing
        ? `¿En serio? Se me iría la mano con la báscula, perdona. En la próxima te lo echo de más.`
        : wasRealScam
        ? `Tranqui tío, no era mi intención. Ese lote me vino así del proveedor y te lo dejé al precio que me costó, en la próxima te lo compenso.`
        : `Eh, tranquilo tío, no te rayes. Esa ${stName} es de primera, pruébala bien antes de hacer caso a tu colega. Sabes que yo nunca te la jugaría.`;
      msg.chatLog.push({ from: 'me', text: myLine, vMin: vCurr });

      const baseSuccess = wasRealScam ? 22 : 66;
      const successChance = IC.State.clamp(
        baseSuccess + eff.labia * 4 + (contact ? Math.round((contact.trust || 40) * 0.25) : 0),
        12,
        95
      );
      if (Math.random() * 100 <= successChance) {
        const tGain = wasRealScam ? 2 : 6;
        if (contact) contact.trust = IC.State.clamp((contact.trust || 40) + tGain, 0, 100);
        state.moral = IC.State.clamp(state.moral + 2, -100, 100);
        const reply = wasRealScam
          ? `Bueno... me fío de ti esta vez porque ya nos conocemos, pero la próxima reviso la bolsa delante tuya.`
          : `Joder, perdona tío... me calenté escuchando al tonto de mi colega. Ahora que la probé bien sí que pega increíble. Todo bien entre nosotros.`;
        msg.chatLog.push({ from: 'client', text: reply, vMin: vCurr });
        msg.status = 'done';
        IC.State.addLog(state, `😌 Tranquilizaste a ${msg.sender} (+${tGain} Confianza, +2 Moral).`, 'success', ts);
        IC.State.saveState(state);
        return ok(`Tranquilizaste a ${msg.sender} (+${tGain} Confianza).`);
      } else {
        const tLoss = wasRealScam ? -14 : -5;
        if (contact) contact.trust = IC.State.clamp((contact.trust || 40) + tLoss, 0, 100);
        const reply = wasRealScam
          ? `Sí claro, excusas... no me cuela. Te has cargado la confianza que tenía contigo.`
          : `Bueno, no sé qué pensar tío... esta vez me quedo con la mosca detrás de la oreja.`;
        msg.chatLog.push({ from: 'client', text: reply, vMin: vCurr });
        msg.status = 'done';
        IC.State.addLog(state, `😬 ${msg.sender} no quedó del todo convencido (${tLoss} Confianza).`, 'warning', ts);
        IC.State.saveState(state);
        return ok(`${msg.sender} sigue algo mosqueado (${tLoss} Confianza).`);
      }
    }

    if (choice === 'compensate') {
      if (state.cash < refundAmt) {
        return fail(`Necesitas ${refundAmt}€ en efectivo para devolverle esa parte.`);
      }
      state.cash -= refundAmt;
      const tGain = wasRealScam ? 4 : 10;
      const mGain = wasRealScam ? 2 : 4;
      if (contact) contact.trust = IC.State.clamp((contact.trust || 40) + tGain, 0, 100);
      state.moral = IC.State.clamp(state.moral + mGain, -100, 100);

      msg.chatLog.push({
        from: 'me',
        text: `Mira, no quiero malos rollos contigo. Te devuelvo ${refundAmt}€ para que veas que voy de cara.`,
        vMin: vCurr,
      });
      const reply = wasRealScam
        ? `Al menos das la cara devolviendo ${refundAmt}€. Lo dejamos pasar, pero que no vuelva a pasar.`
        : `Ostras tío, qué detalle... perdóname a mí por desconfiar. Eres un tío legal de verdad, cuenta conmigo siempre.`;
      msg.chatLog.push({ from: 'client', text: reply, vMin: vCurr });
      msg.status = 'done';
      IC.State.addLog(state, `🎁 Compensaste a ${msg.sender} (-${refundAmt}€, +${tGain} Confianza, +${mGain} Moral).`, 'success', ts);
      IC.State.saveState(state);
      return ok(`Compensaste a ${msg.sender} (-${refundAmt}€, +${tGain} Confianza).`);
    }

    if (choice === 'tough') {
      msg.chatLog.push({
        from: 'me',
        text: `A mí no me vengas con mierdas. Sabes de sobra lo que cuesta mi género, si no te gusta búscate otro camello.`,
        vMin: vCurr,
      });
      state.moral = IC.State.clamp(state.moral - 5, -100, 100);
      state.respect += 1;

      const tLoss = wasRealScam ? -24 : -15;
      if (contact) {
        contact.trust = IC.State.clamp((contact.trust || 40) + tLoss, 0, 100);
        if (contact.trust <= 12) {
          contact.ghosted = true;
          contact.cooldownUntilV = vCurr + 999999;
          msg.chatLog.push({
            from: 'client',
            text: `Pues que te den por culo, sobrado. No me vuelvas a escribir en la vida.`,
            vMin: vCurr,
          });
          msg.status = 'done';
          IC.State.addLog(state, `💥 Te pusiste chulo con ${msg.sender} y rompió todo trato contigo (${tLoss} Confianza, -5 Moral).`, 'danger', ts);
          IC.State.saveState(state);
          return ok(`${msg.sender} se ha enfadado y corta el trato contigo.`);
        }
      }
      const reply =
        eff.fuerza >= 5 && !wasRealScam
          ? `Oye tranquilo tío, tampoco era para ponerse así... déjalo, no he dicho nada.`
          : `Vaya humos gastas... tú sabrás cómo tratas a tus clientes. Me lo apunto.`;
      msg.chatLog.push({ from: 'client', text: reply, vMin: vCurr });
      msg.status = 'done';
      IC.State.addLog(state, `🔥 Cortaste en seco a ${msg.sender} (${tLoss} Confianza, -5 Moral, +1 Respeto).`, 'warning', ts);
      IC.State.saveState(state);
      return ok(`Cortaste en seco a ${msg.sender} (${tLoss} Confianza, +1 Respeto).`);
    }

    return fail('Opción no válida.');
  }

  function getDealerState(state, empId) {
    const id = empId || state.street.activeEmployer || 'tuerto';
    const def = IC.Catalog.STREET_EMPLOYERS[id] || IC.Catalog.STREET_EMPLOYERS.tuerto;
    const rel = state.street.employers[id] || state.street.employers.tuerto;
    return { def, rel };
  }

  function buyFromDealer(state, empId, slotId, grams, now) {
    const ts = now || IC.State.nowSec();
    const { def, rel } = getDealerState(state, empId);
    if (state.respect < def.minRespect) {
      return fail(`Necesitas ${def.minRespect} de Respeto para tratar con ${def.dealerName}.`);
    }
    if (state.era === 0 && state.street.location !== 'trastero') {
      return fail('Ve a 📦 Proveedores / Almacén para hablar con los proveedores.');
    }
    const slot = (rel.stock || []).find((s) => s.slotId === slotId);
    if (!slot || slot.stockGrams <= 0) return fail('Ese lote se ha agotado.');
    const g = Math.max(1, Math.floor(Number(grams) || 5));
    if (slot.stockGrams < g) return fail(`Solo le quedan ${IC.State.formatWeight(slot.stockGrams)} de este lote.`);
    if (!IC.State.canFitInventoryLot(state, slot.strainId, slot.qualityId)) {
      return fail('Tus 9 slots de la mochila están llenos con otras variedades. Abre 🎒 Mochila para hacer hueco.');
    }

    const cost = IC.Catalog.getDealerOfferPrice(slot.strainId, slot.qualityId, g, rel.trust);
    if (state.cash < cost) return fail(`Necesitas ${cost}€ en efectivo (tienes ${Math.floor(state.cash)}€).`);

    state.cash -= cost;
    slot.stockGrams -= g;
    IC.State.addInventoryLot(state, slot.strainId, slot.qualityId, g);
    state.street.activeEmployer = def.id;

    const trustGain = Math.min(8, Math.max(2, Math.round(g / 4) + 2));
    rel.trust = IC.State.clamp((rel.trust || 0) + trustGain, 0, 100);
    rel.deals = (rel.deals || 0) + 1;

    const tierInfo = IC.Catalog.getTrustTierInfo(rel.trust);
    const stName = IC.Catalog.WEED_STRAINS[slot.strainId]?.name;
    const qName = IC.Catalog.WEED_QUALITIES[slot.qualityId]?.name;
    rel.lastMood = 'happy';
    rel.lastDialogue =
      tierInfo.tier >= 2
        ? `Trato hecho, ${g}g de ${stName} por ${cost}€. Contigo da gusto hacer negocios, te mantengo precio de socio.`
        : `Toma tus ${g}g de ${stName} (${cost}€). Sigue comprando al contado y pronto te bajaré el precio.`;

    const remainingTotal = rel.stock.reduce((sum, s) => sum + s.stockGrams, 0);
    if (remainingTotal <= 0) {
      rel.nextRestockV = Math.min(rel.nextRestockV || 999999, Math.floor(state.worldMinutes) + 360);
    }

    IC.State.addLog(state, `🤝 Compras ${g}g de ${stName} (${qName}) a ${def.dealerName} por ${cost}€ (+${trustGain} Confianza).`, 'success', ts);
    IC.State.saveState(state);
    return ok(`+${g}g ${stName} (${qName}) por ${cost}€ (+${trustGain} Confianza).`, { dealerId: def.id, mood: 'happy' });
  }

  function requestDealerCredit(state, empId, slotId, grams, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const { def, rel } = getDealerState(state, empId);
    if (state.respect < def.minRespect) {
      return fail(`Necesitas ${def.minRespect} de Respeto para pedirle fiado a ${def.dealerName}.`);
    }
    if (state.era === 0 && state.street.location !== 'trastero') {
      return fail('Ve a 📦 Proveedores / Almacén para pedir fiado cara a cara.');
    }

    const slot =
      (rel.stock || []).find((s) => s.slotId === slotId && s.stockGrams > 0) ||
      (rel.stock || []).find((s) => s.stockGrams >= 5) ||
      (rel.stock || [])[0];
    if (!slot || slot.stockGrams <= 0) return fail(`${def.dealerName} no tiene stock disponible para fiarte.`);

    const isFirstTutorial = state.tutorialStep === 0 && def.id === 'tuerto';
    const g = isFirstTutorial ? 5 : Math.max(1, Math.min(slot.stockGrams, Math.floor(Number(grams) || 5)));
    if (!IC.State.canFitInventoryLot(state, slot.strainId, slot.qualityId)) {
      return fail('Tus 9 slots de la mochila están ocupados por otras variedades.');
    }

    // Si ya tiene una deuda vencida sin pagar, rechaza en seco
    if (!isFirstTutorial && rel.debt > 0 && rel.debtDueAtV > 0 && vCurr >= rel.debtDueAtV) {
      rel.trust = IC.State.clamp((rel.trust || 0) - 4, 0, 100);
      rel.lastMood = 'angry';
      rel.lastDialogue = `¿Otra vez pidiendo fiado cuando ya me debes ${rel.debt}€ fuera de plazo? Págame primero antes de volver a abrir la boca.`;
      IC.State.saveState(state);
      return fail(`${def.dealerName} se niega: tienes ${rel.debt}€ vencidos (-4 Confianza).`);
    }

    const tierInfo = IC.Catalog.getTrustTierInfo(rel.trust);
    const eff = IC.State.getEffectiveStats(state);
    const baseOffer = IC.Catalog.getDealerOfferPrice(slot.strainId, slot.qualityId, g, rel.trust);
    const creditFee = tierInfo.tier >= 2 ? 1.06 : 1.15;
    const debtAdd = isFirstTutorial ? 12 : Math.max(g * 2, Math.round(baseOffer * creditFee));
    const maxLimit = tierInfo.maxCreditValue + Math.max(0, eff.labia - 3) * 8;

    if (!isFirstTutorial && rel.debt + debtAdd > maxLimit) {
      const overRatio = (rel.debt + debtAdd) / Math.max(1, maxLimit);
      const trustLoss = overRatio > 1.45 ? 6 : 3;
      rel.trust = IC.State.clamp((rel.trust || 0) - trustLoss, 0, 100);
      rel.lastMood = overRatio > 1.45 ? 'angry' : 'suspicious';
      rel.lastDialogue =
        overRatio > 1.45
          ? `¿Tú te crees que nací ayer? Pedirme ${g}g (${debtAdd}€) fiados con esta confianza es echarle mucha cara. Límite actual: ${maxLimit}€.`
          : `Demasiado riesgo, chaval. Con tu confianza actual (${rel.trust}/100) solo te fío hasta ${maxLimit}€ en total. Pide menos o paga al contado.`;
      IC.State.addLog(state, `🗣 ${def.dealerName} rechaza fiarte ${g}g (${debtAdd}€) — confianza insuficiente (-${trustLoss} Confianza).`, 'warning', ts);
      IC.State.saveState(state);
      return fail(`${def.dealerName} rechaza el fiado (-${trustLoss} Confianza). Límite: ${maxLimit}€.`);
    }

    // Acepta fiártelo con plazo virtual realista!
    const deadlineHours = isFirstTutorial ? 24 : tierInfo.creditHours;
    const dueV = vCurr + deadlineHours * 60;
    slot.stockGrams -= g;
    IC.State.addInventoryLot(state, slot.strainId, slot.qualityId, g);
    rel.debt = (rel.debt || 0) + debtAdd;
    rel.debtDueAtV = rel.debtDueAtV > vCurr ? Math.min(rel.debtDueAtV, dueV) : dueV;
    rel.debtOverdueNotified = false;
    state.street.activeEmployer = def.id;

    const stName = IC.Catalog.WEED_STRAINS[slot.strainId]?.name;
    const qName = IC.Catalog.WEED_QUALITIES[slot.qualityId]?.name;
    const dueDay = IC.State.getVirtualDay(rel.debtDueAtV);
    const dueHM = IC.State.formatVirtualHM(rel.debtDueAtV);

    rel.lastMood = 'suspicious';
    rel.lastDialogue = isFirstTutorial
      ? `Venga, por ser el primer día te fío estos 5g de ${stName} por 12€. Tráeme la pasta antes del Día ${dueDay} a las ${dueHM} y nos llevaremos bien.`
      : `Vale, te fío ${g}g de ${stName} (${debtAdd}€ deuda). Quiero el dinero antes del Día ${dueDay} a las ${dueHM} (${deadlineHours}h). No me falles.`;

    IC.State.addLog(
      state,
      `🤝 ${def.dealerName} te fía ${g}g de ${stName} (${qName}) por ${debtAdd}€ — Plazo: Día ${dueDay} ${dueHM}.`,
      'info',
      ts
    );

    if (isFirstTutorial) {
      state.tutorialStep = 1;
      state.phone.nextMsgAtV = state.worldMinutes + 3;
      state.phone.messages.forEach((m) => { if (m.kind === 'boss_note') m.status = 'read'; });
    }

    IC.State.saveState(state);
    return ok(`+${g}g ${stName} fiados (+${debtAdd}€ deuda · plazo ${deadlineHours}h).`, { dealerId: def.id, mood: 'suspicious' });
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
      rel.lastMood = onTime ? 'happy' : 'neutral';
      rel.lastDialogue = onTime
        ? `¡Así me gusta! Puntual hasta el último euro (+${trustBonus} Confianza). Sigue así y te daré precios de socio.`
        : `Ya era hora de ver mi dinero. Queda saldado, pero la próxima vez no te retrases.`;
      IC.State.addLog(
        state,
        `💶 Deuda saldada con ${def.dealerName} (${pay}€ · ${onTime ? `A TIEMPO +${trustBonus} Confianza` : 'con retraso'}).`,
        'success',
        ts
      );
      completeTutorialIfDebtCleared(state, rel, ts);
    } else {
      rel.trust = IC.State.clamp((rel.trust || 0) + 3, 0, 100);
      rel.lastMood = 'neutral';
      rel.lastDialogue = `Me quedo estos ${pay}€, pero todavía me debes ${rel.debt}€. Trae el resto antes de que venza el plazo.`;
      IC.State.addLog(state, `Pagas ${pay}€ a cuenta a ${def.dealerName}. Pendiente: ${rel.debt}€.`, 'info', ts);
    }

    IC.State.saveState(state);
    return ok(
      rel.debt === 0 ? `¡Deuda saldada con ${def.dealerName}!` : `Pagados ${pay}€ (restan ${rel.debt}€).`,
      { dealerId: def.id, mood: rel.lastMood }
    );
  }

  function askDealerForStrain(state, empId, strainId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    const today = IC.State.getVirtualDay(vCurr);
    const { def, rel } = getDealerState(state, empId);
    const stDef = IC.Catalog.WEED_STRAINS[strainId];
    if (!stDef) return fail('Variedad inválida.');
    if (state.respect < def.minRespect) return fail(`Necesitas ${def.minRespect} de Respeto para hablar con ${def.dealerName}.`);

    const onTable = (rel.stock || []).find((s) => s.strainId === strainId && s.stockGrams > 0);
    if (onTable) {
      rel.lastMood = 'neutral';
      rel.lastDialogue = `¿${stDef.name}? Pero si la tienes delante de tus narices en el mostrador (${IC.State.formatWeight(onTable.stockGrams)} disponibles).`;
      IC.State.saveState(state);
      return ok(`${def.dealerName} ya tiene ${stDef.name} en el mostrador.`, { dealerId: def.id, mood: 'neutral' });
    }

    rel.backroomAskedDay = rel.backroomAskedDay || {};
    if (rel.backroomAskedDay[strainId] === today) {
      rel.lastMood = 'suspicious';
      rel.lastDialogue = `Ya te dije hoy que no me queda más ${stDef.name} atrás. Vuelve mañana o pregunta a otro grupo.`;
      IC.State.saveState(state);
      return fail(`Ya le preguntaste hoy por ${stDef.name}.`);
    }
    rel.backroomAskedDay[strainId] = today;

    const trustBoost = (rel.trust || 0) / 220;
    const chance = Math.min(0.88, (def.backroomChance || 0.5) + trustBoost);

    if (Math.random() < chance) {
      // Saca un alijo realista de la trastienda!
      const qWeights = Object.assign({}, def.qualityWeights);
      if ((rel.trust || 0) >= 55) {
        qWeights.buena = (qWeights.buena || 0.2) + 0.15;
        qWeights.excelente = (qWeights.excelente || 0.05) + 0.08;
      }
      const qualityId = IC.State.rollWeightedQuality(qWeights);
      const qDef = IC.Catalog.WEED_QUALITIES[qualityId];
      const gramsFound = Math.min(
        def.maxStockPerSlot || 45,
        (def.restockAddMin || 8) + Math.floor(Math.random() * ((def.restockAddMax || 16) - (def.restockAddMin || 8) + 1))
      );

      rel.stock.push({
        slotId: `${def.id}_${strainId}_${qualityId}_back_${ts}`,
        strainId,
        qualityId,
        stockGrams: gramsFound,
      });
      rel.lastMood = 'happy';
      rel.lastDialogue =
        rel.trust >= 45
          ? `Solo porque me fío de ti... mira lo que tengo atrás: ${gramsFound}g de ${stDef.name} (${qDef.name}). Te la pongo en el mostrador.`
          : `Algo queda en la trastienda: ${gramsFound}g de ${stDef.name} (${qDef.name}). Pero no es barata hasta que nos conozcamos mejor.`;
      IC.State.addLog(state, `🔍 ${def.dealerName} saca de la trastienda ${gramsFound}g de ${stDef.name} (${qDef.name}).`, 'success', ts);
      IC.State.saveState(state);
      return ok(`¡Encontrado! ${def.dealerName} sacó ${gramsFound}g de ${stDef.name} (${qDef.name}).`, { dealerId: def.id, mood: 'happy' });
    }

    rel.lastMood = 'neutral';
    rel.lastDialogue = `Hoy estoy seco de ${stDef.name}. Si te corre prisa llévate algo de lo que hay en la mesa o pásate a preguntar a otro proveedor.`;
    IC.State.saveState(state);
    return ok(`${def.dealerName} no tiene ${stDef.name} hoy.`, { dealerId: def.id, mood: 'neutral' });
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

  function getGrowEquipTier(state, equipId) {
    const g = ensureGrowState(state);
    const def = IC.Catalog.GROW_EQUIPMENT && IC.Catalog.GROW_EQUIPMENT[equipId];
    if (!def) return { def: null, lvl: 0, current: {}, next: null };
    const lvl = IC.State.clamp(g.upgrades[equipId] || 0, 0, def.tiers.length - 1);
    return { def, lvl, current: def.tiers[lvl], next: def.tiers[lvl + 1] || null };
  }

  // --- HUECOS DE CULTIVO ('indoor', 'indoor2'...): cada uno guarda su planta en state.grow[plotId] ---
  const isPlot = (plotId) => Object.values(IC.Catalog.GROW_PLOTS).some((ids) => ids.includes(plotId));
  const getPlotEnv = (plotId) => (String(plotId).startsWith('outdoor') ? 'outdoor' : 'indoor');
  const getPlant = (state, plotId) => (isPlot(plotId) && state.grow && state.grow[plotId]) || null;

  function getPlotLabel(plotId) {
    const env = getPlotEnv(plotId);
    const n = IC.Catalog.GROW_PLOTS[env].indexOf(plotId);
    return `${IC.Catalog.GROW_ENVIRONMENTS[env].short}${n > 0 ? ` ${n + 1}` : ''}`;
  }

  function getGrowPlots(state, envId) {
    const lvl = getGrowEquipTier(state, envId === 'indoor' ? 'lights' : 'soil').lvl;
    return IC.Catalog.GROW_PLOTS[envId].map((id, i) => ({
      id,
      number: i + 1,
      unlocked: i < Math.max(1, lvl) || !!state.grow[id],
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

  function getGrowDryingUpgrade(state, envId) {
    const g = ensureGrowState(state);
    const key = envId === 'indoor' ? 'indoorDryer' : 'outdoorRopes';
    const lvl = g.upgrades[key] || 0;
    const list = (IC.Catalog.GROW_DRYING_UPGRADES && IC.Catalog.GROW_DRYING_UPGRADES[envId]) || [];
    const current = list[lvl] || list[0];
    const next = list[lvl + 1] || null;
    return { key, lvl, current, next };
  }

  function computeGrowExpectedQuality(state, batch, skipDrying) {
    const eff = IC.State.getEffectiveStats(state);
    const care = IC.State.clamp(Math.round(batch.careScore || 70), 0, 100);
    const carePts = Math.round((care / 100) * 50);
    const envPts =
      batch.rating === 'optimal' ? 16 : batch.rating === 'good' ? 9 : batch.rating === 'bad' ? -22 : 0;
    const pots = getGrowEquipTier(state, 'pots').current;
    const envEq = getGrowEquipTier(state, batch.envId === 'indoor' ? 'lights' : 'soil').current;
    const equipPts = (pots.qualityPts || 0) + (envEq.qualityPts || 0);
    const fertDef = batch.fertilizerId ? IC.Catalog.GROW_FERTILIZERS[batch.fertilizerId] : null;
    const fertPts = fertDef ? fertDef.qualityPts || 0 : 0;
    const diseasePts = batch.diseaseId ? -16 : 0;
    const dryInfo = getGrowDryingUpgrade(state, batch.envId);
    const dryLvlUsed =
      typeof batch.dryUpgradeLvl === 'number' && (batch.status === 'drying' || batch.status === 'ready_bag')
        ? batch.dryUpgradeLvl
        : dryInfo.lvl;
    const dryDef = (IC.Catalog.GROW_DRYING_UPGRADES[batch.envId] || [])[dryLvlUsed] || dryInfo.current;
    const dryPts = skipDrying ? -18 : dryDef ? dryDef.qualityPts : 4;
    const astuciaPts = Math.min(8, Math.max(0, eff.astucia - 3) * 2);
    const trainPts = getTraining(batch).qualityPts;
    const ripePts = batch.status === 'growing' ? IC.Catalog.GROW_RIPENESS.peak.qualityPts : getRipeness(batch).qualityPts;
    const total = carePts + envPts + equipPts + fertPts + diseasePts + dryPts + astuciaPts + trainPts + ripePts;
    const qualityId = total >= 82 ? 'excelente' : total >= 60 ? 'buena' : total >= 35 ? 'neutra' : 'mala';
    return { total, carePts, envPts, equipPts, fertPts, diseasePts, dryPts, astuciaPts, trainPts, ripePts, qualityId, dryDef };
  }

  function computeGrowPreview(state, envId, strainId, fertId) {
    const g = ensureGrowState(state);
    const env = IC.Catalog.GROW_ENVIRONMENTS[envId] || IC.Catalog.GROW_ENVIRONMENTS.indoor;
    const st = IC.Catalog.WEED_STRAINS[strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const match = IC.Catalog.evaluateGrowMatch(st.id, env.id);
    const pots = getGrowEquipTier(state, 'pots').current;
    const lights = getGrowEquipTier(state, 'lights').current;
    const soil = getGrowEquipTier(state, 'soil').current;
    const fert = fertId && IC.Catalog.GROW_FERTILIZERS[fertId] ? IC.Catalog.GROW_FERTILIZERS[fertId] : null;

    const labLvl = state.era === 0 ? 0 : Math.max(1, state.buildings.enfermeria || 1);
    const baseGrams = state.era === 0 ? 12 : 24 + labLvl * 14;
    const envYieldMult = envId === 'outdoor' ? soil.yieldMult || 1.0 : 1.0;
    const grams = Math.max(
      5,
      Math.round(baseGrams * match.yieldMult * (pots.yieldMult || 1.0) * envYieldMult * (fert ? fert.yieldMult : 1.0))
    );

    const baseVirtualMins = 3 * 1440;
    const envTimeMult = envId === 'indoor' ? lights.timeMult || 1.0 : 1.0;
    const durationVMins = Math.max(
      18 * 60,
      Math.round(baseVirtualMins * match.timeMult * envTimeMult * (fert ? fert.timeMult : 1.0))
    );

    const heatMod = envId === 'indoor' ? lights.heatMod || 0 : soil.heatMod || 0;
    const heatGain = Math.max(1, env.heatGain + heatMod);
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
    };
  }

  function getMissingGrowGear(state, envId) {
    const reqs =
      envId === 'indoor'
        ? ['lights', 'pots', 'wateringCan']
        : ['soil', 'wateringCan'];
    const missing = [];
    reqs.forEach((eqId) => {
      const info = getGrowEquipTier(state, eqId);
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
    const unitPrice = IC.Catalog.getSeedPrice(st.id);
    const totalCost = count >= 3 ? Math.round(unitPrice * count * 0.9) : unitPrice * count;
    if (state.cash < totalCost) return fail(`Necesitas ${totalCost}€ para comprar ${count} semilla(s) de ${st.name}.`);

    state.cash -= totalCost;
    g.seeds[st.id] = (g.seeds[st.id] || 0) + count;
    IC.State.addLog(state, `🏪 Grow Shop: compras ${count} semilla(s) de ${st.name} (-${totalCost}€).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`🌱 +${count} semilla(s) de ${st.name} (tienes ${g.seeds[st.id]}).`);
  }

  function buyGrowSupply(state, itemId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar fertilizantes o remedios.');
    }
    const g = ensureGrowState(state);
    const item = IC.Catalog.GROW_FERTILIZERS[itemId] || IC.Catalog.GROW_REMEDIES[itemId];
    if (!item) return fail('Producto no encontrado en el Grow Shop.');
    if (state.cash < item.cost) return fail(`Necesitas ${item.cost}€ para comprar ${item.name}.`);

    state.cash -= item.cost;
    g.supplies[item.id] = (g.supplies[item.id] || 0) + 1;
    IC.State.addLog(state, `🏪 Grow Shop: compras ${item.icon} ${item.name} (-${item.cost}€).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`${item.icon} +1 ${item.name} (tienes ${g.supplies[item.id]}).`);
  }

  function upgradeGrowEquipment(state, equipId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar equipo de cultivo.');
    }
    const g = ensureGrowState(state);
    const info = getGrowEquipTier(state, equipId);
    if (!info.def || !info.next) return fail('Ya tienes este equipo al máximo nivel.');
    if (state.cash < info.next.cost) return fail(`Necesitas ${info.next.cost}€ para comprar ${info.next.name}.`);

    state.cash -= info.next.cost;
    g.upgrades[equipId] = info.next.level;
    IC.State.addLog(state, `🏪 Grow Shop: instalas ${info.def.icon} ${info.next.name} (-${info.next.cost}€).`, 'success', ts);
    IC.State.saveState(state);
    return ok(`${info.def.icon} ¡Instalado ${info.next.name}!`);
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
    if (state.era === 0 && state.respect < (env.minRespect || 0)) {
      return fail(`Necesitas ${env.minRespect} de Respeto para montar un cultivo en ${env.name}.`);
    }
    if (g[plotId]) {
      return fail(`Ya tienes una planta activa en ${getPlotLabel(plotId)}. Termínala antes de plantar otra.`);
    }
    if (!getGrowPlots(state, envId).find((p) => p.id === plotId).unlocked) {
      return fail(`Mejora ${envId === 'indoor' ? 'las luces' : 'el sustrato'} en el 🏪 Grow Shop para tener otra planta aquí.`);
    }
    const missingGear = getMissingGrowGear(state, envId);
    if (missingGear.length > 0) {
      const listTxt = missingGear.map((m) => `${m.icon} ${m.name}`).join(', ');
      return fail(`No puedes plantar sin equipo básico. Ve al 🏪 Grow Shop y compra: ${listTxt}.`);
    }
    if ((g.seeds[st.id] || 0) < 1) {
      return fail(`No tienes semillas de ${st.name}. Cómpralas en el 🏪 Grow Shop.`);
    }

    const useFert = fertId && IC.Catalog.GROW_FERTILIZERS[fertId] ? fertId : null;
    if (useFert && (g.supplies[useFert] || 0) < 1) {
      return fail(`No tienes botes de ${IC.Catalog.GROW_FERTILIZERS[useFert].name}. Cómpralo en el Grow Shop.`);
    }

    const prev = computeGrowPreview(state, envId, strainId, useFert);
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
      careScore: 72,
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
      `🌱 Plantas 1 semilla de ${st.name} (${linDef.short}) en ${getPlotLabel(plotId)}${fertNote}: ~${prev.grams}g en ${daysLabel} (+${prev.heatGain}% Calor).`,
      prev.match.rating === 'bad' ? 'warning' : 'info',
      ts
    );
    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(`🌱 Semilla de ${st.name} plantada en ${getPlotLabel(plotId)}${fertNote}.`, { raid });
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
      return fail(`Necesitas ${rem.icon} ${rem.name} (${rem.cost}€ en el 🏪 Grow Shop) para curar ${dis.name}.`);
    }

    g.supplies[rem.id] -= 1;
    b.diseaseId = null;
    b.diseaseNotified = false;
    b.careScore = IC.State.clamp((b.careScore || 60) + 6, 0, 100);
    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    IC.State.addLog(state, `🩺 Curas la ${dis.name} de tu ${st.name} con ${rem.icon} ${rem.name} (+6% Cuidado).`, 'success', ts);
    IC.State.saveState(state);
    return ok(`🩺 ¡${dis.name} curada con ${rem.icon} ${rem.name}!`);
  }

  function waterPlant(state, envId, now) {
    const ts = now || IC.State.nowSec();
    const b = getPlant(state, envId);
    if (!b || b.status !== 'growing') return fail('No hay ninguna planta creciendo aquí para regar.');
    if ((b.hydration || 0) >= 82) {
      return fail(`La tierra sigue húmeda (${Math.round(b.hydration)}%). Espera a que baje para no ahogar las raíces.`);
    }

    const canBonus = getGrowEquipTier(state, 'wateringCan').current.careBonus || 0;
    const prevHyd = Math.round(b.hydration || 0);
    let careGain = 3 + canBonus;
    let note = 'Regada a tiempo';
    if (prevHyd >= 18 && prevHyd <= 58) {
      careGain = 6 + canBonus;
      note = '¡Riego en el punto exacto!';
    } else if (prevHyd < 18) {
      careGain = 2 + Math.ceil(canBonus / 2);
      note = 'Salvada por los pelos de secarse';
    }

    b.hydration = 100;
    b.careScore = IC.State.clamp((b.careScore || 70) + careGain, 0, 100);
    b.waterings = (b.waterings || 0) + 1;
    b.waterNotified = false;

    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    IC.State.addLog(
      state,
      `💧 Riegas tu ${st.name} (${getPlotLabel(envId)}): ${note} (+${careGain}% Cuidado → ${Math.round(b.careScore)}%).`,
      'success',
      ts
    );
    IC.State.saveState(state);
    return ok(`💧 ${note} (+${careGain}% Cuidado · Humedad 100%).`);
  }

  function waterAllPlants(state, envId, now) {
    if (getGrowEquipTier(state, 'wateringCan').lvl < 2) return fail('Necesitas la Regadera de Ducha Fina para regar todas a la vez.');
    const dry = (IC.Catalog.GROW_PLOTS[envId] || []).filter((id) => {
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
    b.careScore = IC.State.clamp((b.careScore || 70) - tr.careCost, 5, 100);
    const st = IC.Catalog.WEED_STRAINS[b.strainId];
    IC.State.addLog(state, `${tr.icon} ${st.name} (${getPlotLabel(plotId)}): ${tr.name}. ${tr.desc}.`, 'info', now || IC.State.nowSec());
    IC.State.saveState(state);
    return ok(`${tr.icon} ${tr.name}: hecho.`);
  }

  function pluckDeadLeaf(state, plotId, leafId) {
    const b = getPlant(state, plotId);
    const idx = b && Array.isArray(b.deadLeaves) ? b.deadLeaves.indexOf(Number(leafId)) : -1;
    if (idx < 0) return fail('Esa hoja ya no está.');
    b.deadLeaves.splice(idx, 1);
    b.careScore = IC.State.clamp((b.careScore || 70) + 2, 0, 100);
    IC.State.saveState(state);
    return ok('');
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
      b.careScore = IC.State.clamp((b.careScore || 70) + 5, 0, 100);
      const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
      IC.State.addLog(state, `✂️ ¡Manicura perfecta! Cortaste todos los cogollos de ${st.name} (+5% Cuidado). Ya puedes ponerla a secar.`, 'success', ts);
    }
    IC.State.saveState(state);
    return ok(
      done ? '✂️ ¡Todos los cogollos cortados (+5% Cuidado)! Ponlos a secar.' : '',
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

    const dryInfo = getGrowDryingUpgrade(state, envId);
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
      `✂️ Cortas ${st.name} y ${verb} ${dryDef.icon} ${dryDef.name} (${hrs}h virtuales · +${dryDef.qualityPts} pts calidad).`,
      'info',
      ts
    );
    IC.State.saveState(state);
    return ok(`✂️ Cortada y secando en ${dryDef.icon} ${dryDef.name} (${hrs}h virtuales).`);
  }

  function collectDriedPlant(state, envId, now, forcedWetSkip) {
    const ts = now || IC.State.nowSec();
    const b = getPlant(state, envId);
    if (!b) return fail('No hay cosecha aquí.');
    if (!forcedWetSkip && b.status !== 'ready_bag') return fail('Todavía se está secando y curando.');

    const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const evalQ = computeGrowExpectedQuality(state, b, !!forcedWetSkip);
    const jitter = Math.round((Math.random() - 0.5) * 6);
    const finalPts = evalQ.total + jitter;
    const qualityId = finalPts >= 82 ? 'excelente' : finalPts >= 60 ? 'buena' : finalPts >= 35 ? 'neutra' : 'mala';
    const qDef = IC.Catalog.WEED_QUALITIES[qualityId] || IC.Catalog.WEED_QUALITIES.neutra;

    if (!IC.State.canFitInventoryLot(state, st.id, qualityId)) {
      return fail('Tus 9 slots de la mochila están llenos. Haz hueco en 🎒 Mochila antes de recoger la cosecha.');
    }

    const dryYieldMult = forcedWetSkip ? 0.9 : (evalQ.dryDef && evalQ.dryDef.yieldMult) || 1.0;
    const careYieldMult = 0.72 + (IC.State.clamp(b.careScore || 70, 0, 100) / 100) * 0.34;
    const finalGrams = Math.max(3, Math.round(b.grams * dryYieldMult * careYieldMult));

    IC.State.addInventoryLot(state, st.id, qualityId, finalGrams);
    if (qDef.tier >= 2) IC.Skills.practice(state, 'astucia', 0.2);
    state.grow[envId] = null;
    state.respect += qDef.tier >= 3 ? 4 : qDef.tier >= 2 ? 2 : 1;

    IC.State.addLog(
      state,
      `📦 ¡Cosecha ${getPlotLabel(envId)} recogida! +${IC.State.formatWeight(finalGrams)} de ${st.name} (${qDef.stars} ${qDef.name}) · ${getRipeness(b).name} · Cuidado ${Math.round(b.careScore || 0)}%${forcedWetSkip ? ' (sin secar)' : ` + ${evalQ.dryDef.icon} ${evalQ.dryDef.name}`}.`,
      qDef.tier === 0 ? 'warning' : 'success',
      ts
    );
    IC.State.saveState(state);
    return ok(`📦 +${IC.State.formatWeight(finalGrams)} de ${st.name} (${qDef.stars} ${qDef.name}) en tu mochila.`);
  }

  function upgradeGrowDrying(state, envId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0 && state.street.location !== 'growshop') {
      return fail('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar mejoras de secado.');
    }
    state.grow = state.grow || { indoor: null, outdoor: null, upgrades: { indoorDryer: 0, outdoorRopes: 0 } };
    state.grow.upgrades = state.grow.upgrades || { indoorDryer: 0, outdoorRopes: 0 };
    const info = getGrowDryingUpgrade(state, envId);
    if (!info.next) return fail('Ya tienes el mejor sistema de secado en este entorno.');
    if (state.cash < info.next.cost) {
      return fail(`Necesitas ${info.next.cost}€ para instalar ${info.next.name}.`);
    }

    state.cash -= info.next.cost;
    state.grow.upgrades[info.key] = info.next.level;
    IC.State.addLog(
      state,
      `🛠 Instalado ${info.next.icon} ${info.next.name} (${envId === 'indoor' ? 'Interior' : 'Exterior'}): -${info.next.cost}€ · +${info.next.qualityPts} pts calidad al secar.`,
      'success',
      ts
    );
    IC.State.saveState(state);
    return ok(`🛠 ¡Instalado ${info.next.icon} ${info.next.name}!`);
  }

  function startLabProcessing(state, strainId, targetQualityId, now) {
    const ts = now || IC.State.nowSec();
    if (state.buildings.enfermeria < 1) return fail('Necesitas construir Enfermería / Laboratorio Nv.1.');
    if (state.lab && state.lab.activeBatch) return fail('Ya hay un lote procesándose en el Laboratorio.');

    const st = IC.Catalog.WEED_STRAINS[strainId];
    const q = IC.Catalog.WEED_QUALITIES[targetQualityId];
    if (!st || !q) return fail('Variedad o calidad inválida.');

    const reqLabLevel = q.tier >= 3 ? 3 : q.tier >= 2 ? 2 : 1;
    if (state.buildings.enfermeria < reqLabLevel) {
      return fail(`Necesitas Laboratorio Nv.${reqLabLevel} para forzar calidad ${q.name}.`);
    }

    const grams = 10 + state.buildings.enfermeria * 5;
    const cost = Math.round(IC.Catalog.getWholesaleCost(strainId, targetQualityId, grams) * 0.55);
    if (state.cash < cost) return fail(`Necesitas ${cost}€ en insumos para procesar ${grams}g de ${st.name} (${q.name}).`);

    state.cash -= cost;
    const duration = 45 + q.tier * 35;
    state.lab = state.lab || {};
    state.lab.activeBatch = {
      strainId,
      qualityId: targetQualityId,
      grams,
      startedAt: ts,
      endsAt: ts + duration,
    };
    IC.State.addLog(state, `🧪 Laboratorio procesando ${grams}g de ${st.name} (${q.name}) — ${duration}s.`, 'info', ts);
    IC.State.saveState(state);
    return ok(`Procesando ${grams}g de ${st.name} (${q.name}).`);
  }

  function vetReferralMessage(state, msgId, now) {
    const ts = now || IC.State.nowSec();
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || !msg.isReferral) return fail('No hay referencia que contrastar.');
    if (msg.vetResult) return fail('Ya has consultado a tu contacto sobre esta persona.');

    const refName = msg.referredByName || 'tu contacto';

    if (msg.isTrap) {
      msg.vetResult = 'trap';
      IC.Skills.practice(state, 'astucia', 0.2);
      pushPhoneMessage(state, {
        id: `msg_vet_${ts}`,
        contactId: msg.referredById, // Sin esto el móvil lo trataba como otra persona con el mismo nombre
        sender: refName,
        roleTag: 'Confirmación',
        kind: 'boss_note',
        text: `¡NI DE COÑA! Yo no le di tu número a "${msg.sender}". Huele a poli de secreta o a palo. Bloquéalo YA.`,
        status: 'read',
        ts,
        expiresAt: 0,
      });
      state.respect += 1;
      IC.State.addLog(state, `🔍 ${refName} confirma que "${msg.sender}" es una TRAMPA. ¡Esquivada!`, 'warning', ts);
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
        text: `Sí tío, "${msg.sender}" es de fiar, le di yo tu número. Puedes bajar tranquilo.`,
        status: 'read',
        ts,
        expiresAt: 0,
      });
      IC.State.addLog(state, `🔍 ${refName} verifica que ${msg.sender} es de fiar.`, 'success', ts);
      IC.State.saveState(state);
      return ok(`✓ Verificado por ${refName}: cliente de fiar.`);
    }
  }

  // Lo que dice el cliente al abrir la bolsa
  const HANDOVER_LINES = {
    missing: ['Oye, aquí falta. Te pago lo que hay y da gracias.', '¿Te crees que no sé pesar? Esto no llega. Te pago lo justo.'],
    swapped: ['Esto no es lo que me vendiste por el móvil. Te doy lo que vale y punto.', '¿Crema? Esto lo dejo yo secando en el balcón. Toma lo que vale.'],
    extra: ['Hostia, si aquí hay de más. ¡Qué grande eres!', '¿Me has echado un poco de propina? Contigo da gusto.'],
    0: ['Buf... ¿seguro que esto es lo bueno?', 'Huele a orégano, tío. En fin...'],
    1: ['Correcto. Nos vemos.', 'Va bien, gracias por bajar.'],
    2: ['Qué buena pinta tiene esto.', 'Mira qué cogollo. Así sí.'],
    3: ['Madre mía, cómo brilla. Esto no lo tiene nadie.', 'Esto es otra liga. Guárdame siempre a mí.'],
    owe: ['Te lo pago en cuanto cobre, palabra.', 'No te arrepentirás de fiarme. Te escribo.'],
  };

  // give*: lo que metes de verdad en la bolsa (otra calidad, de menos o de más). secs: lo que has tardado en dársela
  function completePhoneMeetup(state, msgId, allowCredit, now, giveQualityId, giveGrams, secs) {
    const ts = now || IC.State.nowSec();
    if (state.injuredUntil > ts) return fail('Estás herido. Espera a recuperarte.');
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
      IC.State.saveState(state);
      return ok('¡ERA UNA TRAMPA! Decide cómo salir de esta.', { betrayalTriggered: true, netCash: 0 });
    }

    const agreed = msg.agreed || {
      strainId: msg.requestedStrainId || 'og_kush',
      qualityId: 'neutra',
      grams: msg.grams || 2,
      price: msg.payout || (msg.grams || 2) * 3,
    };
    const qualityId = IC.Catalog.WEED_QUALITIES[giveQualityId] ? giveQualityId : agreed.qualityId;
    const grams = IC.State.clamp(Math.floor(Number(giveGrams) || agreed.grams), 1, agreed.grams * 2 + 5);
    let fullPrice = agreed.price;
    const isShort = msg.shortOffer && msg.shortOffer < fullPrice;
    const ownedLot = state.street.inventory.find((l) => l.strainId === agreed.strainId && l.qualityId === qualityId);

    if (isShort && !allowCredit) {
      const eff = IC.State.getEffectiveStats(state);
      // A quien de verdad no lo tiene no hay labia que se lo saque
      const persuadeChance = msg.brokeForReal ? 0 : Math.min(0.8, Math.max(0.3, 0.3 + (eff.labia - 2) * 0.12));
      if (Math.random() < persuadeChance && ownedLot && ownedLot.grams >= grams) {
        msg.shortOffer = 0;
        IC.Skills.practice(state, 'labia', 0.15);
        IC.State.addLog(state, `🗣 Convences a ${msg.sender} de que saque el resto: paga los ${fullPrice}€ completos.`, 'success', ts);
      } else {
        msg.status = 'declined';
        const cRef = state.phone.contacts.find((c) => c.id === msg.contactId);
        if (cRef) {
          cRef.trust = IC.State.clamp((cRef.trust || 40) - 4, 0, 100);
          IC.People.onMissed(cRef, state.worldMinutes);
        }
        IC.State.addLog(state, `✋ No le fías a ${msg.sender}. Se va y conservas tu mercancía.`, 'info', ts);
        IC.State.saveState(state);
        return ok(`No le fiaste a ${msg.sender}. Conservas tus gramos.`, {
          netCash: 0,
          outcome: { left: true, line: msg.brokeForReal ? 'Es que no los tengo, tío. Pues nada, ya me apañaré.' : 'Pues nada, tú te lo pierdes. Ya pillo en otro lado.' },
        });
      }
    }

    if (!ownedLot || ownedLot.grams < grams) {
      const stN = IC.Catalog.WEED_STRAINS[agreed.strainId]?.name || 'hierba';
      const qN = IC.Catalog.WEED_QUALITIES[qualityId]?.name || '';
      return fail(`Te faltan ${grams}g de ${stN} (${qN}) en la mochila.`);
    }
    if (IC.Police.carriedOf(state, agreed.strainId, qualityId) < grams) return fail('Eso lo has dejado en casa.');

    // ¿Se da cuenta de que le das de menos, o peor hierba de la que le prometiste?
    const baseNeutraUnit = IC.Catalog.getStreetPricePerGram(agreed.strainId, 'neutra');
    const askedUnit = agreed.price / Math.max(1, agreed.grams);
    const wasPremiumPitch = !!agreed.pitchedAsPremium || !!msg.pitchedAsPremium || askedUnit >= baseNeutraUnit * 1.45;
    const eye = { novato: 0.3, habitual: 0.55, entendido: 0.85 }[getContactKnowledge(state, msg.contactId, msg).id] || 0.55;
    const missing = Math.max(0, agreed.grams - grams);
    const extra = Math.max(0, grams - agreed.grams);
    const givenTier = IC.Catalog.WEED_QUALITIES[qualityId].tier;
    const isWorse = givenTier < (IC.Catalog.WEED_QUALITIES[agreed.qualityId] || { tier: 1 }).tier;
    const sawMissing = missing > 0 && Math.random() < eye + (missing / agreed.grams) * 0.5;
    const sawSwap = !sawMissing && isWorse && wasPremiumPitch && Math.random() < eye * 0.7;
    if (sawMissing) fullPrice = Math.max(1, Math.floor((agreed.price * grams) / agreed.grams));
    if (sawSwap) fullPrice = Math.max(1, Math.min(fullPrice, Math.round(IC.Catalog.getStreetPricePerGram(agreed.strainId, qualityId) * grams)));

    // Ya gastaste la energía al desplazarte hasta aquí: entregar el paquete no gasta energía
    IC.State.removeInventoryLot(state, agreed.strainId, qualityId, grams);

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
    const fairDelivered = IC.Catalog.getStreetPricePerGram(agreed.strainId, qualityId) * grams;
    const badQuality =
      (qualDef.tier === 0 && (wasPremiumPitch || fullPrice > fairDelivered * 1.15)) ||
      (qualDef.tier === 1 && wasPremiumPitch && fullPrice > fairDelivered * 1.65);
    // Si no ve que falta, se va contento: ya lo pesará en casa
    const hiddenMissing = sawMissing ? 0 : missing;
    const wasRealScam = badQuality || hiddenMissing > 0;

    if (qualDef.tier === 0) {
      satisfactionTrust = wasPremiumPitch ? -22 : fullPrice > fairDelivered * 1.15 ? -14 : -8;
      satisfactionNote = `${qualDef.stars} ${wasPremiumPitch ? '¡se siente estafado!' : 'decepcionado'} (${satisfactionTrust} Confianza)`;
    } else if (qualDef.tier === 1) {
      if (badQuality) {
        satisfactionTrust = -12;
        satisfactionNote = `${qualDef.stars} esperaba calidad top (-12 Confianza)`;
      } else {
        satisfactionTrust = 4;
        satisfactionNote = `${qualDef.stars} contento (+4 Confianza)`;
      }
    } else if (qualDef.tier === 2) {
      satisfactionTrust = wasPremiumPitch ? 13 : 10;
      respectExtra = 1;
      satisfactionNote = `${qualDef.stars} muy contento (+${satisfactionTrust} Confianza)`;
    } else if (qualDef.tier >= 3) {
      satisfactionTrust = wasPremiumPitch ? 22 : 18;
      respectExtra = 2;
      satisfactionNote = `${qualDef.stars} ¡alucinado! (+${satisfactionTrust} Confianza)`;
    }
    if (sawMissing) {
      satisfactionTrust = -8 - Math.round((missing / agreed.grams) * 14);
      satisfactionNote = `pilla que faltan ${missing}g (${satisfactionTrust} Confianza)`;
    } else if (sawSwap) {
      satisfactionTrust = -12;
      satisfactionNote = `nota que no es lo prometido (-12 Confianza)`;
    } else if (extra > 0 && satisfactionTrust > 0) {
      satisfactionTrust += Math.min(8, extra * 3);
      satisfactionNote = `${qualDef.stars} encantado con ${extra}g de regalo (+${satisfactionTrust} Confianza)`;
    }

    state.cash += paidNow;
    state.respect += Math.max(1, Math.floor(grams / 2) + respectExtra);
    state.heat = IC.State.clamp(state.heat + finalHeat, 0, 100);
    state.worldMinutes += 10;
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
        state.phone.contacts.push(contact);
        addedNewContact = true;
      }
    }

    if (contact) {
      contact.handledBy = IC.Coop ? IC.Coop.getActorId() : 'host';
      contact.deals = (contact.deals || 0) + 1;
      // Recuerda lo que le gustó: volverá a por lo mismo y se lo recomendará a sus amigos
      if (satisfactionTrust > 0) {
        contact.liked = { strainId: agreed.strainId, qualityId, unitPrice: fullPrice / Math.max(1, grams) };
      } else if (contact.liked && contact.liked.strainId === agreed.strainId) {
        contact.liked = null;
      }
      contact.trust = IC.State.clamp((contact.trust || 40) + satisfactionTrust + (owedNow > 0 ? 5 : 0), 0, 100);
      // Volverá cuando se le acabe: cuanto más se lleva, más tarda
      IC.People.onSale(contact, grams, paidNow, state.worldMinutes);
      contact.cooldownUntilV = state.worldMinutes + 60;
      if (owedNow > 0) {
        contact.owedToYou = (contact.owedToYou || 0) + owedNow;
        contact.debtDueAtV = IC.People.debtDueAt(contact, state.worldMinutes);
      }
      // Programar reacción diferida realista cuando pruebe el material (20-45 min virtuales después)
      if ((state.tutorialStep || 0) >= 3) {
        let fbType = null;
        if (sawMissing || sawSwap) {
          fbType = null; // Ya te lo ha dicho a la cara
        } else if (wasRealScam) {
          fbType = !badQuality && Math.random() > eye * 0.8 ? null : 'real_scam';
        } else if (extra === 0 && Math.random() < 0.08) {
          // Muy de vez en cuando un cliente se raya y cree que le has estafado aunque haya sido buen negocio!
          fbType = 'paranoid_scam';
        } else if (qualDef.tier >= 3 || (qualDef.tier === 2 && (wasPremiumPitch || Math.random() < 0.55))) {
          fbType = 'praise';
        }
        if (fbType) {
          contact.pendingFeedback = {
            type: fbType,
            dueAtV: state.worldMinutes + 20 + Math.floor(Math.random() * 25),
            strainId: agreed.strainId,
            qualityId,
            grams,
            paidNow: fullPrice,
            wasPremiumPitch,
            wasRealScam,
            missing: badQuality ? 0 : hiddenMissing,
          };
        }
      }
    }

    msg.status = 'done';

    if (state.tutorialStep === 1) {
      state.tutorialStep = 2;
      state.phone.nextMsgAtV = state.worldMinutes + 5;
    }

    const stName = IC.Catalog.WEED_STRAINS[agreed.strainId]?.name || 'hierba';
    const lines = HANDOVER_LINES[sawMissing ? 'missing' : sawSwap ? 'swapped' : owedNow > 0 ? 'owe' : extra > 0 ? 'extra' : Math.min(3, qualDef.tier)];
    const outcome = {
      paid: paidNow,
      owed: owedNow,
      trust: contact ? satisfactionTrust + (owedNow > 0 ? 5 : 0) : 0,
      heat: finalHeat,
      bad: satisfactionTrust < 0,
      isNew: addedNewContact,
      lasts: contact ? IC.People.lastsText(contact, state.worldMinutes) : '',
      line: lines[Math.floor(Math.random() * lines.length)],
    };
    IC.State.addLog(
      state,
      owedNow > 0
        ? `🤝 Pase de ${grams}g ${stName} (${qualDef.name}) con ${msg.sender}: cobras ${paidNow}€, debe ${owedNow}€ · ${satisfactionNote}.`
        : `🤝 Pase de ${grams}g ${stName} (${qualDef.name}) con ${msg.sender}: +${paidNow}€ · ${satisfactionNote}${addedNewContact ? ' (★ ¡Añadido a tu agenda!)' : ''}.`,
      qualDef.tier === 0 ? 'warning' : 'success',
      ts
    );

    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(
      owedNow > 0
        ? `Cobras ${paidNow}€ (debe ${owedNow}€) · ${msg.sender}: ${satisfactionNote}.`
        : addedNewContact
        ? `+${paidNow}€ · ${satisfactionNote} · ★ ¡Añadido a tu agenda!`
        : `+${paidNow}€ · ${msg.sender}: ${satisfactionNote}.`,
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
    IC.State.addLog(state, `💶 ${msg.sender} te devuelve los ${amt}€ que te debía. ¡Es de palabra!`, 'success', ts);
    IC.State.saveState(state);
    return ok(`Cobrados +${amt}€ de ${msg.sender}.`, { netCash: amt });
  }

  function askEmployerStock(state, now) {
    const ts = now || IC.State.nowSec();
    if (state.era !== 0) return fail('Ya produces tu propia mercancía en el cártel.');
    const { def, rel } = getActiveEmployer(state);
    const stockSummary = (rel.stock || [])
      .map((s) => {
        const stN = IC.Catalog.WEED_STRAINS[s.strainId]?.name;
        const qN = IC.Catalog.WEED_QUALITIES[s.qualityId]?.name;
        const c5 = IC.Catalog.getWholesaleCost(s.strainId, s.qualityId, 5);
        return `${stN} [${qN}] (${s.stockGrams}g disp. · 5g=${c5}€)`;
      })
      .join(' y ');
    pushPhoneMessage(state, {
      id: `msg_ask_${ts}_${Math.floor(Math.random() * 999)}`,
      sender: def.name.split(' (')[0],
      roleTag: 'Proveedor',
      kind: 'boss_note',
      text: `Hoy tengo en el Almacén: ${stockSummary || 'Sin stock, reponemos pronto'}.${rel.debt > 0 ? ` Recuerda que me debes ${rel.debt}€.` : ''}`,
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
        text: 'Bien hecho chaval, eres de palabra y ya no me debes nada. A partir de ahora, siempre que quieras puedes preguntarme por aquí si tengo algo y pasarte a reponer (5g por 20€, 10g por 35€).',
        status: 'read',
        ts,
        expiresAtV: 0,
      });
      IC.State.addLog(state, '★ ¡Tutorial completado! Ya operas libremente en la calle.', 'success', ts);
    }
  }

  function takeBagsFromBoss(state, now) {
    return requestDealerCredit(state, state.street.activeEmployer, null, 5, now);
  }

  function payBossDebt(state, now) {
    return payDealerDebt(state, state.street.activeEmployer, now);
  }

  // =========================================================================
  // MOCHILA DE 9 SLOTS (STACKEABLE INFINITO, g -> kg, DIVIDIR Y JUNTAR)
  // =========================================================================

  function splitInventorySlot(state, slotIdx, amountGrams) {
    const slots = IC.State.getSlots(state);
    const idx = Number(slotIdx);
    const slot = slots[idx];
    if (!slot || slot.grams <= 1) return fail('Este slot no se puede dividir (necesita al menos 2g).');

    const amt = Math.floor(Number(amountGrams) || 0);
    if (amt <= 0 || amt >= slot.grams) {
      return fail(`Introduce una cantidad entre 1 y ${IC.State.formatSlotAmount({ ...slot, grams: slot.grams - 1 })}.`);
    }
    const emptyIdx = IC.State.getFirstEmptySlotIndex(state);
    if (emptyIdx === -1) {
      return fail('No hay ningún slot libre en tu mochila (9/9 ocupados). Junta algún stack repetido primero.');
    }

    slot.grams -= amt;
    if (IC.State.isContrabandSlot(slot)) {
      slots[emptyIdx] = { kind: 'contraband', itemId: slot.itemId, grams: amt };
    } else {
      slots[emptyIdx] = { kind: 'weed', strainId: slot.strainId, qualityId: slot.qualityId, grams: amt };
    }
    IC.State.syncLegacyInventory(state);
    IC.State.saveState(state);
    return ok(`Separado: ${IC.State.formatSlotAmount(slot)} y ${IC.State.formatSlotAmount(slots[emptyIdx])} (Slot #${emptyIdx + 1}).`);
  }

  function splitSlotHalf(state, slotIdx) {
    const slots = IC.State.getSlots(state);
    const slot = slots[Number(slotIdx)];
    if (!slot || slot.grams < 2) return fail('Necesitas al menos 2g para dividir por la mitad.');
    const half = Math.floor(slot.grams / 2);
    return splitInventorySlot(state, slotIdx, half);
  }

  function splitSlotKilosAndGrams(state, slotIdx) {
    const slots = IC.State.getSlots(state);
    const slot = slots[Number(slotIdx)];
    if (!slot || slot.grams <= 1000) return fail('Este stack no supera 1 kg.');
    const remGrams = slot.grams % 1000;
    const splitAmt = remGrams > 0 ? remGrams : 1000;
    return splitInventorySlot(state, slotIdx, splitAmt);
  }

  function mergeInventorySlot(state, slotIdx) {
    const slots = IC.State.getSlots(state);
    const idx = Number(slotIdx);
    const target = slots[idx];
    if (!target || target.grams <= 0) return fail('Slot vacío.');

    let mergedCount = 0;
    const isContra = IC.State.isContrabandSlot(target);
    for (let i = 0; i < slots.length; i++) {
      if (i === idx) continue;
      const other = slots[i];
      if (!other) continue;
      const match = isContra
        ? IC.State.isContrabandSlot(other) && other.itemId === target.itemId
        : !IC.State.isContrabandSlot(other) && other.strainId === target.strainId && other.qualityId === target.qualityId;
      if (match) {
        target.grams += other.grams;
        slots[i] = null;
        mergedCount += 1;
      }
    }
    if (mergedCount === 0) return fail('No hay otros slots del mismo producto para juntar.');
    IC.State.syncLegacyInventory(state);
    IC.State.saveState(state);
    return ok(`Juntados ${mergedCount + 1} slots en ${IC.State.formatSlotAmount(target)}.`);
  }

  // --- RECADOS PELIGROSOS DEL SUBMUNDO (CON TEMPORIZADOR REAL, ENFRIAMIENTO Y RIESGO DE COMPLICACIÓN) ---
  function computeErrandDanger(state, baseDanger) {
    const eff = IC.State.getEffectiveStats(state);
    const heatPen = (state.heat || 0) * 0.004;
    const statRelief = Math.max(0, eff.astucia + eff.conduccion - 6) * 0.025;
    return IC.State.clamp((baseDanger || 0.34) + heatPen - statRelief, 0.14, 0.78);
  }

  function doSideErrand(state, msgId, now) {
    const ts = now || IC.State.nowSec();
    const vCurr = Math.floor(state.worldMinutes || 570);
    if (state.injuredUntil > ts) return fail('Estás herido. Recupera fuerzas primero.');
    if (state.street.activeErrand) return fail('Ya estás ejecutando un golpe del submundo ahora mismo.');
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.kind !== 'side_errand' || msg.status !== 'unread') return fail('Este recado ya no está activo.');

    const itemDef = IC.Catalog.CONTRABAND_CATALOG[msg.itemId];
    if (!itemDef) return fail('Mercancía desconocida.');
    if (state.energy < msg.energyCost) return fail(`Necesitas ${msg.energyCost} de Energía para este golpe.`);
    if (!IC.State.canFitContraband(state, msg.itemId)) {
      return fail('Tus 9 slots de la mochila están llenos. Libera o junta un slot primero.');
    }

    const dur = Math.max(30, msg.durationSecs || 55);
    const danger = computeErrandDanger(state, msg.baseDanger || 0.34);

    state.energy = IC.State.clamp(state.energy - msg.energyCost, 0, 100);
    state.street.activeErrand = {
      msgId: msg.id,
      fixerId: msg.contactId,
      sender: msg.sender,
      title: msg.title,
      itemId: msg.itemId,
      amount: msg.amount,
      heatGain: msg.heatGain || 12,
      danger,
      startedAt: ts,
      endsAt: ts + dur,
    };

    // Enfriamiento duro global (3-4 días virtuales) + por contacto del submundo (4-5 días virtuales)
    state.phone.nextErrandAtV = vCurr + 3 * 1440 + Math.floor(Math.random() * 1440);
    const uw = (state.phone.underworldContacts || []).find((x) => x.id === msg.contactId);
    if (uw) uw.cooldownUntilV = vCurr + 4 * 1440 + Math.floor(Math.random() * 1440);

    msg.chatLog = msg.chatLog || [{ from: 'client', text: msg.text, vMin: msg.vMin || vCurr }];
    msg.chatLog.push({
      from: 'me',
      text: `Voy para allá ahora mismo (${dur}s · peligro ${Math.round(danger * 100)}%). Si se tuerce, no nos conocemos.`,
      vMin: vCurr,
    });
    msg.status = 'accepted';

    IC.State.addLog(
      state,
      `🕶 Golpe en curso: "${msg.title}" para ${msg.sender} (${dur}s · riesgo ${Math.round(danger * 100)}%).`,
      'warning',
      ts
    );
    IC.State.saveState(state);
    return ok(`🕶 Golpe iniciado (${dur}s · ${Math.round(danger * 100)}% riesgo). ¡Suerte!`);
  }

  // --- ENTREGAR OTRAS DROGAS / JOYAS A UN CÁRTEL PARA QUE ELLOS LAS DISTRIBUYAN ---
  function getCartelContrabandOffer(empId, itemId, amount, trust) {
    const itemDef = IC.Catalog.CONTRABAND_CATALOG[itemId];
    if (!itemDef) return 0;
    // El cártel se queda su comisión de intermediario por distribuirla (0.52x -> 0.72x según confianza, +15% si es su especialidad)
    const trustMult = 0.52 + (Math.max(0, Math.min(100, trust || 0)) / 100) * 0.2;
    const prefMult = itemDef.preferredCartel === empId ? 1.15 : 1.0;
    return Math.max(8, Math.round(amount * itemDef.baseValue * trustMult * prefMult));
  }

  function deliverContrabandToCartel(state, empId, slotIdx, now) {
    const ts = now || IC.State.nowSec();
    const { def, rel } = getDealerState(state, empId);
    if (state.respect < def.minRespect) return fail(`Necesitas ${def.minRespect} de Respeto para tratar con ${def.dealerName}.`);
    const slots = IC.State.getSlots(state);
    const idx = Number(slotIdx);
    const sl = slots[idx];
    if (!sl || !IC.State.isContrabandSlot(sl) || sl.grams <= 0) return fail('Ese slot no contiene mercancía especial.');

    const itemDef = IC.Catalog.CONTRABAND_CATALOG[sl.itemId];
    if (!itemDef) return fail('Producto inválido.');
    const payout = getCartelContrabandOffer(def.id, sl.itemId, sl.grams, rel.trust);
    const amtTxt = IC.State.formatSlotAmount(sl);
    const isPref = itemDef.preferredCartel === def.id;

    slots[idx] = null;
    state.cash += payout;
    const trustGain = Math.min(18, 6 + itemDef.tier * 3 + (isPref ? 4 : 0));
    rel.trust = IC.State.clamp((rel.trust || 0) + trustGain, 0, 100);
    rel.deals = (rel.deals || 0) + 1;
    state.respect += itemDef.tier + (isPref ? 2 : 1);

    rel.lastMood = 'happy';
    rel.lastDialogue = isPref
      ? `¡Justo lo que nuestra red mueve mejor! ${amtTxt} de ${itemDef.name}... nosotros lo distribuimos hoy mismo. Toma ${payout.toLocaleString('es-ES')}€ (+${trustGain} Confianza).`
      : `Buen golpe, chaval. Tú aún no tienes contactos para mover ${itemDef.name}, así que nuestra gente se encarga. Aquí tienes ${payout.toLocaleString('es-ES')}€ (+${trustGain} Confianza).`;

    IC.State.addLog(
      state,
      `📤 Entregas ${amtTxt} de ${itemDef.icon} ${itemDef.name} a ${def.dealerName} para su distribución: +${payout.toLocaleString('es-ES')}€ (+${trustGain} Confianza).`,
      'success',
      ts
    );
    IC.State.saveState(state);
    return ok(`Entregado ${amtTxt} de ${itemDef.name}: +${payout.toLocaleString('es-ES')}€ (+${trustGain} Confianza).`, { netCash: payout, dealerId: def.id, mood: 'happy' });
  }

  // --- ERA II+: FABRICACIÓN DE DROGAS DE TIER SUPERIOR EN EL LABORATORIO ---
  function startContrabandLab(state, itemId, now) {
    const ts = now || IC.State.nowSec();
    const itemDef = IC.Catalog.CONTRABAND_CATALOG[itemId];
    if (!itemDef || itemDef.labLevelReq > 6) return fail('Este producto no se fabrica en laboratorio.');
    if (state.buildings.enfermeria < itemDef.labLevelReq) {
      return fail(`Necesitas Laboratorio Nv.${itemDef.labLevelReq} para fabricar ${itemDef.name}.`);
    }
    if (state.lab && state.lab.activeBatch) return fail('Ya hay un lote procesándose en el Laboratorio.');
    if (!IC.State.canFitContraband(state, itemId)) return fail('Tus 9 slots de la mochila están llenos.');

    const grams = 15 + state.buildings.enfermeria * 10;
    const cost = Math.round(grams * itemDef.baseValue * 0.42);
    if (state.cash < cost) return fail(`Necesitas ${cost.toLocaleString('es-ES')}€ en precursores químicos.`);

    state.cash -= cost;
    const duration = 50 + itemDef.tier * 35;
    state.lab = state.lab || {};
    state.lab.activeBatch = {
      kind: 'contraband',
      itemId,
      grams,
      startedAt: ts,
      endsAt: ts + duration,
    };
    IC.State.addLog(state, `🧪 Laboratorio sintetizando ${IC.State.formatWeight(grams)} de ${itemDef.icon} ${itemDef.name} (${duration}s).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`Fabricando ${IC.State.formatWeight(grams)} de ${itemDef.name}.`);
  }

  // --- ERA II+: TRANSPORTE CAMUFLADO DE GRANDES CANTIDADES DENTRO DE LA CIUDAD ---
  function computeCityDeliveryPreview(state, slotIdx, amountGrams, methodId, districtId, now) {
    const ts = now || IC.State.nowSec();
    const slots = IC.State.getSlots(state);
    const sl = slots[Number(slotIdx)];
    const method = IC.Catalog.CAMOUFLAGE_METHODS.find((m) => m.id === methodId) || IC.Catalog.CAMOUFLAGE_METHODS[0];
    const dist = IC.Catalog.DISTRICTS.find((d) => d.id === districtId) || IC.Catalog.DISTRICTS[0];
    if (!sl || sl.grams <= 0 || !method || !dist) {
      return { valid: false, reason: 'Selecciona mercancía de tu mochila.' };
    }

    const amt = Math.min(sl.grams, method.maxGrams, Math.max(1, Math.floor(Number(amountGrams) || sl.grams)));
    const unitVal = IC.State.getSlotUnitValue(sl);
    const isIdealDistrict = method.bestDistricts.includes(dist.id);
    const distBonus = isIdealDistrict ? 1.12 : 1.0;
    const ctrlBonus = 1 + ((state.districtControl[dist.id] || 0) / 100) * 0.15;
    const payout = Math.round(amt * unitVal * method.payoutMult * distBonus * ctrlBonus);

    const eff = IC.State.getEffectiveStats(state);
    let risk = method.baseRisk;
    if (isIdealDistrict) risk -= 0.06;
    risk -= Math.max(0, eff.astucia - 4) * 0.015;
    risk -= Math.max(0, eff.conduccion - 4) * 0.01;
    if (state.police.patrulleroUntil > ts) risk -= 0.06;
    if (state.police.sargentoUntil > ts) risk -= 0.05;
    risk = IC.State.clamp(Number(risk.toFixed(2)), 0.03, 0.55);

    const speedMult = Math.max(0.5, 1 - state.buildings.garaje * 0.05 - Math.max(0, eff.conduccion - 4) * 0.02);
    const duration = Math.max(15, Math.round(method.durationSecs * speedMult));

    const isContra = IC.State.isContrabandSlot(sl);
    const itemName = isContra
      ? IC.Catalog.CONTRABAND_CATALOG[sl.itemId]?.name || 'Contrabando'
      : `${IC.Catalog.WEED_STRAINS[sl.strainId]?.name || 'Hierba'} [${IC.Catalog.WEED_QUALITIES[sl.qualityId]?.short || ''}]`;

    return {
      valid: true,
      amount: amt,
      amountText: IC.State.formatSlotAmount({ ...sl, grams: amt }),
      itemName,
      method,
      dist,
      cost: method.cost,
      payout,
      risk,
      duration,
      isIdealDistrict,
    };
  }

  function launchCityDelivery(state, slotIdx, amountGrams, methodId, districtId, now) {
    const ts = now || IC.State.nowSec();
    if (state.era < 1) return fail('Requiere Era II (tu propio cártel) para transportes camuflados.');
    if (state.injuredUntil > ts) return fail('Estás herido.');
    state.cityDeliveries = state.cityDeliveries || [];
    if (state.cityDeliveries.length >= 3) return fail('Máximo 3 transportes camuflados simultáneos.');

    const prev = computeCityDeliveryPreview(state, slotIdx, amountGrams, methodId, districtId, ts);
    if (!prev.valid) return fail(prev.reason || 'Datos de transporte inválidos.');
    if (state.cash < prev.cost) return fail(`Necesitas ${prev.cost}€ para preparar el camuflaje (${prev.method.name}).`);

    const slots = IC.State.getSlots(state);
    const sl = slots[Number(slotIdx)];
    if (!sl || sl.grams < prev.amount) return fail('No tienes esa cantidad en el slot.');

    state.cash -= prev.cost;
    sl.grams -= prev.amount;
    if (sl.grams <= 0) slots[Number(slotIdx)] = null;
    IC.State.syncLegacyInventory(state);

    state.cityDeliveries.push({
      id: `cdel_${ts}_${Math.floor(Math.random() * 9999)}`,
      itemName: prev.itemName,
      amountText: prev.amountText,
      methodId: prev.method.id,
      methodIcon: prev.method.icon,
      methodName: prev.method.name,
      districtId: prev.dist.id,
      districtName: prev.dist.name,
      startedAt: ts,
      endsAt: ts + prev.duration,
      payout: prev.payout,
      risk: prev.risk,
    });

    IC.State.addLog(
      state,
      `${prev.method.icon} Transporte camuflado: ${prev.amountText} de ${prev.itemName} hacia ${prev.dist.name} (${prev.duration}s · est. ${prev.payout.toLocaleString('es-ES')}€ · riesgo ${Math.round(prev.risk * 100)}%).`,
      'info',
      ts
    );
    IC.State.saveState(state);
    return ok(`${prev.method.icon} En marcha hacia ${prev.dist.name} (${prev.amountText}).`);
  }

  function buyBulkWholesaleDrug(state, strainId, qualityId, grams) {
    if (state.era < 1) return fail('Desbloquea la Era II (tu propio cártel) para comprar al por mayor en grandes kilos.');
    const st = IC.Catalog.WEED_STRAINS[strainId];
    const q = IC.Catalog.WEED_QUALITIES[qualityId];
    const g = Math.floor(Number(grams) || 0);
    if (!st || !q || g <= 0) return fail('Pedido inválido.');
    if (!IC.State.canFitInventoryLot(state, strainId, qualityId)) {
      return fail('Tus 9 slots de la mochila están llenos con otras variedades. Libera o junta un slot.');
    }

    const baseCost = IC.Catalog.getWholesaleCost(strainId, qualityId, g);
    const bulkMult = g >= 1000 ? 0.72 : g >= 500 ? 0.78 : 0.85;
    const cost = Math.max(20, Math.round(baseCost * bulkMult));
    if (state.cash < cost) return fail(`Necesitas ${cost.toLocaleString('es-ES')}€ (tienes ${Math.floor(state.cash).toLocaleString('es-ES')}€).`);

    state.cash -= cost;
    IC.State.addInventoryLot(state, strainId, qualityId, g);
    IC.State.addLog(state, `📦 Compra mayorista: +${IC.State.formatWeight(g)} de ${st.name} (${q.name}) por ${cost.toLocaleString('es-ES')}€.`, 'success');
    IC.State.saveState(state);
    return ok(`+${IC.State.formatWeight(g)} ${st.name} (${q.name}) en tu mochila.`);
  }

  function computeStreetHustlePayout(state, hustle, lotKey) {
    const mult = hustle.payoutMult || 1;
    const inv = state.street.inventory || [];
    if (lotKey && lotKey !== 'auto' && lotKey.includes('|')) {
      const [strainId, qualityId] = lotKey.split('|');
      const lot = inv.find((l) => l.strainId === strainId && l.qualityId === qualityId);
      if (lot && lot.grams >= hustle.gramsNeeded) {
        const ppg = IC.Catalog.getStreetPricePerGram(strainId, qualityId);
        const q = IC.Catalog.WEED_QUALITIES[qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
        const st = IC.Catalog.WEED_STRAINS[strainId] || IC.Catalog.WEED_STRAINS.og_kush;
        const gross = Math.max(hustle.gramsNeeded, Math.round(hustle.gramsNeeded * ppg * mult));
        return {
          valid: true,
          mode: 'single',
          strainId,
          qualityId,
          label: `${st.name} [${q.short}]`,
          color: q.color,
          gross,
          respect: hustle.respectGain || 1,
        };
      }
    }

    // Modo mezcla automática (si no hay un solo lote con suficientes gramos)
    const totalG = IC.State.getTotalGrams(state);
    if (totalG < hustle.gramsNeeded) {
      return {
        valid: false,
        mode: 'none',
        label: 'Sin stock suficiente',
        color: '#94a3b8',
        gross: 0,
        respect: hustle.respectGain || 1,
      };
    }

    let left = hustle.gramsNeeded;
    let totalValue = 0;
    const sortedCheap = inv
      .slice()
      .sort(
        (a, b) =>
          IC.Catalog.getStreetPricePerGram(a.strainId, a.qualityId) -
          IC.Catalog.getStreetPricePerGram(b.strainId, b.qualityId)
      );
    for (const lot of sortedCheap) {
      if (left <= 0) break;
      const take = Math.min(left, lot.grams);
      totalValue += take * IC.Catalog.getStreetPricePerGram(lot.strainId, lot.qualityId);
      left -= take;
    }
    const gross = Math.max(hustle.gramsNeeded * 2, Math.round(totalValue * mult));
    return {
      valid: true,
      mode: 'mix',
      label: 'Mezcla de mochila',
      color: '#f59e0b',
      gross,
      respect: hustle.respectGain || 1,
    };
  }

  function startStreetHustle(state, hustleId, lotKey, now) {
    const ts = typeof lotKey === 'number' ? lotKey : now || IC.State.nowSec();
    const chosenKey = typeof lotKey === 'string' ? lotKey : 'auto';
    if (state.era !== 0) return fail('Ya estás por encima del menudeo.');
    if (state.injuredUntil > ts) return fail('Estás herido.');
    if (state.pendingEvent) return fail('Resuelve primero el encuentro pendiente.');
    if (state.activeJob) return fail('Ya estás moviendo mercancía.');

    const h = IC.Catalog.STREET_HUSTLES.find((x) => x.id === hustleId);
    if (!h) return fail('Encargo inválido.');
    if (IC.State.getTotalGrams(state) < h.gramsNeeded) {
      return fail(`Necesitas ${h.gramsNeeded}g en la mochila (tienes ${IC.State.formatWeight(IC.State.getTotalGrams(state))}).`);
    }
    if (state.energy < h.energyCost) return fail(`Necesitas ${h.energyCost} de Energía.`);

    const calc = computeStreetHustlePayout(state, h, chosenKey);
    if (!calc.valid) return fail(`No tienes ${h.gramsNeeded}g disponibles de esa hierba.`);

    if (calc.mode === 'single') {
      IC.State.removeInventoryLot(state, calc.strainId, calc.qualityId, h.gramsNeeded);
    } else {
      let left = h.gramsNeeded;
      const sortedCheap = state.street.inventory
        .slice()
        .sort(
          (a, b) =>
            IC.Catalog.getStreetPricePerGram(a.strainId, a.qualityId) -
            IC.Catalog.getStreetPricePerGram(b.strainId, b.qualityId)
        );
      for (const lot of sortedCheap) {
        if (left <= 0) break;
        const take = Math.min(left, lot.grams);
        IC.State.removeInventoryLot(state, lot.strainId, lot.qualityId, take);
        left -= take;
      }
    }

    state.energy = IC.State.clamp(state.energy - h.energyCost, 0, 100);

    const { def } = getActiveEmployer(state);
    const gross = calc.gross;

    state.activeJob = {
      isStreetHustle: true,
      employerId: def.id,
      job: {
        uid: `street_${ts}`,
        title: `${h.title} (${h.gramsNeeded}g · ${calc.label})`,
        category: 'esquina',
        categoryLabel: h.categoryLabel,
        effectiveReward: gross,
        baseReward: gross,
        baseHeat: h.baseHeat,
        respectGain: calc.respect,
      },
      startedAt: ts,
      endsAt: ts + h.durationSecs,
    };

    IC.State.addLog(state, `Sales a mover ${h.gramsNeeded}g de ${calc.label} (${gross}€): "${h.title}" (${h.durationSecs}s).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`En marcha: ${h.gramsNeeded}g de ${calc.label} (+${gross}€)`);
  }

  function unlockCartelEra(state, customName, viaBetrayal, now) {
    const ts = now || IC.State.nowSec();
    state.era = 1;
    state.street.location = 'piso';
    state.street.travelingTo = null;
    state.street.betrayed = !!viaBetrayal;
    state.cartelName = customName && customName.trim() ? customName.trim().slice(0, 28) : 'Cártel del Sur';
    state.buildings.garito = 1;
    state.boardJobs = IC.State.generateBoardJobs(IC.Catalog);
    IC.State.addLog(
      state,
      `🔥 ¡NACE "${state.cartelName.toUpperCase()}"! Has salido de la esquina. Controlas El Garito Nv.1 y ya puedes reclutar a tu propia gente.`,
      'success',
      ts
    );
  }

  function foundOwnCartel(state, customName, now) {
    const ts = now || IC.State.nowSec();
    if (state.era !== 0) return fail('Ya fundaste tu cártel.');
    if (state.cash < 1800) return fail('Necesitas ahorrar al menos 1.800€ en mano para dar el salto y montar tu cártel.');
    if (state.respect < 45) return fail('Necesitas al menos 45 de Respeto en la calle para que la gente trabaje para ti.');

    state.cash -= 900; // Alquiler y montaje del primer Garito
    state.respect += 10;
    state.moral = IC.State.clamp(state.moral + 6, -100, 100);
    state.exports.tonsStock = Number((state.exports.tonsStock + 0.15).toFixed(2));
    unlockCartelEra(state, customName, false, ts);
    IC.State.saveState(state);
    return ok(`¡Has fundado "${state.cartelName}" por tu cuenta!`, { eraUp: true });
  }

  function debugAdvanceEra(state, now) {
    const ts = now || IC.State.nowSec();
    if (state.era === 0) {
      state.cash += 1800;
      state.respect = Math.max(state.respect, 45);
      IC.State.addInventoryLot(state, 'og_kush', 'neutra', 1000);
      IC.State.addInventoryLot(state, 'white_widow', 'buena', 250);
      unlockCartelEra(state, 'Cártel del Sur', false, ts);
    } else if (state.era === 1) {
      state.buildings.garito = Math.max(state.buildings.garito, 2);
      state.buildings.garaje = Math.max(state.buildings.garaje, 1);
      state.buildings.tapadera = Math.max(state.buildings.tapadera, 1);
      state.buildings.enfermeria = Math.max(state.buildings.enfermeria, 1);
      state.cash += 4500;
      state.respect = Math.max(state.respect, 95);
      checkEraAdvancement(state, ts);
    } else if (state.era === 2) {
      state.buildings.garito = Math.max(state.buildings.garito, 3);
      state.cash += 25000;
      state.respect = Math.max(state.respect, 220);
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
    if (state.buildings.upgrading) return fail('Ya hay una obra en marcha en La Sede.');

    const currentLevel = state.buildings[buildingId];
    if (currentLevel >= def.maxLevel) return fail(`${def.name} ya está al nivel máximo.`);

    // Compra inicial (Nv.0 -> Nv.1) instantánea para el edificio bloqueado
    if (currentLevel === 0) {
      if (state.buildings.garito < 1) return fail('Primero necesitas fundar El Garito.');
      if (state.cash < def.unlockCost) return fail(`Necesitas ${def.unlockCost.toLocaleString('es-ES')}€ para comprar ${def.name}.`);
      state.cash -= def.unlockCost;
      state.buildings[buildingId] = 1;
      state.respect += 4;
      IC.State.addLog(state, `¡Instalación adquirida! Has comprado ${def.name} (Nv.1).`, 'success', ts);
      checkEraAdvancement(state, ts);
      IC.State.saveState(state);
      return ok(`Has comprado ${def.name} Nv.1.`);
    }

    if (buildingId !== 'garito' && currentLevel >= state.buildings.garito) {
      return fail(`Sube primero El Garito (Nv.${state.buildings.garito}) para mejorar ${def.name}.`);
    }

    const cost = def.upgradeCost(currentLevel);
    const duration = def.upgradeDuration(currentLevel);
    if (state.cash < cost) return fail(`Necesitas ${cost.toLocaleString('es-ES')}€.`);

    state.cash -= cost;
    state.buildings.upgrading = {
      buildingId,
      targetLevel: currentLevel + 1,
      startedAt: ts,
      endsAt: ts + duration,
    };
    IC.State.addLog(state, `Obra iniciada: ${def.name} -> Nv.${currentLevel + 1} (${cost.toLocaleString('es-ES')}€).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`Mejorando ${def.name} a Nv.${currentLevel + 1}.`);
  }

  function collectTapaderaVault(state) {
    const amount = Math.floor(state.buildings.tapaderaVault);
    if (amount <= 0) return fail('La caja fuerte está vacía.');
    state.cash += amount;
    state.buildings.tapaderaVault = 0;
    IC.State.addLog(state, `Caja fuerte del Negocio Tapadera vaciada: +${amount.toLocaleString('es-ES')}€.`, 'success');
    IC.State.saveState(state);
    return ok(`Recogidos ${amount.toLocaleString('es-ES')}€ de la Tapadera.`);
  }

  function computeEffectiveJobDuration(state, job) {
    const eff = IC.State.getEffectiveStats(state);
    let mult = 1;
    if (job.category === 'ruta') {
      const garajeRed = state.buildings.garaje * 0.05;
      const driveRed = Math.max(0, eff.conduccion - 5) * 0.02;
      mult = Math.max(0.35, 1 - garajeRed - driveRed - eff.routeSpeedBonus);
    }
    return Math.max(12, Math.round(job.durationSecs * mult));
  }

  function computeEffectiveJobReward(state, job, now) {
    const eff = IC.State.getEffectiveStats(state);
    let mult = 1 + Math.max(0, eff.astucia - 4) * 0.04;
    if (job.category === 'ruta') mult += state.buildings.garaje * 0.08;
    if (state.police.inspectorUntil > (now || IC.State.nowSec())) mult += 0.15;
    return Math.round(job.baseReward * mult);
  }

  function startJob(state, jobUid, now) {
    const ts = now || IC.State.nowSec();
    if (state.injuredUntil > ts) return fail('Estás herido. Recupera fuerzas primero.');
    if (state.pendingEvent) return fail('Tienes un Evento Narrativo pendiente.');
    if (state.activeJob) return fail('Ya estás ejecutando un encargo.');

    const job = state.boardJobs.find((j) => j.uid === jobUid);
    if (!job) return fail('Encargo no disponible.');
    if (state.energy < job.energyCost) return fail(`Necesitas ${job.energyCost} de Energía.`);

    const duration = computeEffectiveJobDuration(state, job);
    const reward = computeEffectiveJobReward(state, job, ts);

    state.energy = IC.State.clamp(state.energy - job.energyCost, 0, 100);
    state.activeJob = {
      isStreetHustle: false,
      job: Object.assign({}, job, { effectiveReward: reward, effectiveDuration: duration }),
      startedAt: ts,
      endsAt: ts + duration,
    };
    IC.State.addLog(state, `Contrato aceptado: "${job.title}" (${duration}s).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`Encargo en marcha: ${job.title}`);
  }

  function refreshBoard(state) {
    const cost = 75;
    if (state.cash < cost) return fail(`Necesitas ${cost}€.`);
    state.cash -= cost;
    state.boardJobs = IC.State.generateBoardJobs(IC.Catalog);
    IC.State.saveState(state);
    return ok('Contratos renovados.');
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
        let toLose = pending.trapGrams;
        while (toLose > 0 && state.street.inventory.length > 0) {
          const lot = state.street.inventory[0];
          const take = Math.min(toLose, lot.grams);
          IC.State.removeInventoryLot(state, lot.strainId, lot.qualityId, take);
          toLose -= take;
        }
      }

      // Resultado especial: Complicación en un Golpe del Submundo
      if (fx.errandOutcome && pending.errand) {
        const err = pending.errand;
        const itemDef = IC.Catalog.CONTRABAND_CATALOG[err.itemId];
        const amtTxt = itemDef && itemDef.unit === 'u' ? `${err.amount} uds` : IC.State.formatWeight(err.amount);
        const origMsg = (state.phone.messages || []).find((m) => m.id === err.msgId);
        const uw = (state.phone.underworldContacts || []).find((x) => x.id === err.fixerId);
        const vCurr = Math.floor(state.worldMinutes || 570);
        if (fx.errandOutcome === 'keep') {
          if (itemDef) IC.State.addContrabandLot(state, err.itemId, err.amount);
          if (uw) {
            uw.trust = IC.State.clamp((uw.trust || 40) + 8, 0, 100);
            uw.jobsDone = (uw.jobsDone || 0) + 1;
          }
          if (origMsg) {
            origMsg.status = 'done';
            origMsg.chatLog = origMsg.chatLog || [];
            origMsg.chatLog.push({
              from: 'client',
              text: `Vaya sangre fría. Te llevaste ${amtTxt} de ${itemDef ? itemDef.name : 'mercancía'} con la poli encima. Pásaselo a un cártel en Proveedores.`,
              vMin: vCurr,
            });
          }
          IC.State.addLog(state, `🕶 ¡Botín salvado por los pelos! +${amtTxt} de ${itemDef ? `${itemDef.icon} ${itemDef.name}` : 'mercancía'}.`, 'success', ts);
        } else {
          if (uw) uw.trust = IC.State.clamp((uw.trust || 40) - 8, 0, 100);
          if (origMsg) {
            origMsg.status = 'done';
            origMsg.chatLog = origMsg.chatLog || [];
            origMsg.chatLog.push({
              from: 'client',
              text: 'Tiraste el paquete... al menos no te trincaron ni cantaste mi nombre. Tendremos que esperar mucho antes de repetir.',
              vMin: vCurr,
            });
          }
          IC.State.addLog(state, `🚨 Tuviste que soltar el botín de "${err.title}" para escapar de la policía.`, 'warning', ts);
        }
      }

      // Resultado especial: Traición de El Tuerto -> Nace tu cártel!
      if (fx.unlockCartel && state.era === 0) {
        unlockCartelEra(state, 'Cártel del Sur', true, ts);
        eraUp = true;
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

    const hasImpulsive = state.henchmen.some((h) => h.trait === 'impulsivo' && !h.activeRoute);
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
    if (state.era >= 1) state.boardJobs = IC.State.generateBoardJobs(IC.Catalog);

    const summaryParts = [];
    summaryParts.push(cashDelta >= 0 ? `+${cashDelta.toLocaleString('es-ES')}€` : `-${Math.abs(cashDelta).toLocaleString('es-ES')}€`);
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
    if (state.buildings.garito < def.requiredHq) return fail(`Requiere El Garito Nv.${def.requiredHq}.`);
    if (state.cash < def.cost) return fail(`Necesitas ${def.cost.toLocaleString('es-ES')}€.`);

    state.cash -= def.cost;
    const key = `${contactId}Until`;
    state.police[key] = Math.max(ts, state.police[key] || 0) + def.durationSecs;
    state.moral = IC.State.clamp(state.moral - 2, -100, 100);
    adjustFaction(state, 'firma', 3);
    adjustFaction(state, 'puerto', -2);
    IC.State.addLog(state, `Soborno pagado a ${def.name} (${def.cost.toLocaleString('es-ES')}€, ${def.durationLabel}).`, 'info', ts);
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
    if (state.cash < op.cost) return fail(`Necesitas ${op.cost.toLocaleString('es-ES')}€.`);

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
      msg = `Redada contra ${faction.name}: confiscas ${loot.toLocaleString('es-ES')}€ y +0.8 t de mercancía.`;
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

  function expandDistrict(state, districtId, mode, now) {
    const ts = now || IC.State.nowSec();
    const dist = IC.Catalog.DISTRICTS.find((d) => d.id === districtId);
    if (!dist) return fail('Distrito inválido.');
    const currentCtrl = state.districtControl[districtId] || 0;
    if (currentCtrl >= 100) return fail(`${dist.name} ya está al 100%.`);
    if (state.injuredUntil > ts) return fail('Estás herido.');

    const eff = IC.State.getEffectiveStats(state);
    const faction = IC.Catalog.FACTIONS[dist.faction];
    const precintado =
      state.police.activeEffects.precintar &&
      state.police.activeEffects.precintar.factionId === dist.faction &&
      state.police.activeEffects.precintar.endsAt > ts;
    const captura =
      state.police.activeEffects.orden_captura &&
      state.police.activeEffects.orden_captura.factionId === dist.faction &&
      state.police.activeEffects.orden_captura.endsAt > ts;

    let energyCost = 15, cashCost = 0, baseGain = 8, heatAdd = 6, moralDelta = 0, factionDelta = -5;
    if (mode === 'negociar') {
      cashCost = 350; energyCost = 12; baseGain = 7 + Math.floor(eff.labia / 2); heatAdd = 2; moralDelta = 3; factionDelta = 4;
    } else if (mode === 'presionar') {
      cashCost = 150; energyCost = 18; baseGain = 9 + Math.floor(eff.astucia / 2); heatAdd = 8; moralDelta = -3; factionDelta = -6;
    } else if (mode === 'golpe') {
      cashCost = 0; energyCost = 24; baseGain = 12 + Math.floor(eff.fuerza / 2); heatAdd = 16; moralDelta = -6; factionDelta = -12;
    }

    if (state.energy < energyCost) return fail(`Necesitas ${energyCost} de Energía.`);
    if (state.cash < cashCost) return fail(`Necesitas ${cashCost.toLocaleString('es-ES')}€.`);

    if (precintado) { baseGain += 6; heatAdd = Math.max(0, heatAdd - 4); }
    if (captura) baseGain += 15;

    state.energy = IC.State.clamp(state.energy - energyCost, 0, 100);
    state.cash -= cashCost;
    state.districtControl[districtId] = IC.State.clamp(currentCtrl + baseGain, 0, 100);
    state.heat = IC.State.clamp(state.heat + heatAdd, 0, 100);
    state.moral = IC.State.clamp(state.moral + moralDelta, -100, 100);
    state.respect += 7;
    IC.Skills.practice(state, 'fuerza', 0.2);
    adjustFaction(state, dist.faction, factionDelta);

    IC.State.addLog(state, `Territorio [${dist.name}]: +${baseGain}% control (${state.districtControl[districtId]}%) frente a ${faction.name}.`, 'success', ts);
    const eraUp = !!checkEraAdvancement(state, ts);
    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(`Control en ${dist.name}: ${state.districtControl[districtId]}%.`, { raid, eraUp });
  }

  function collectDistrictTax(state) {
    const amount = Math.floor(state.pendingDistrictTax);
    if (amount <= 0) return fail('No hay impuestos pendientes.');
    state.cash += amount;
    state.pendingDistrictTax = 0;
    IC.State.addLog(state, `Impuestos territoriales cobrados: +${amount.toLocaleString('es-ES')}€.`, 'success');
    IC.State.saveState(state);
    return ok(`Recaudados ${amount.toLocaleString('es-ES')}€.`);
  }

  // --- TU BANDA ---

  function recruitHenchman(state, candidateId) {
    const maxSlots = state.buildings.garito;
    if (state.henchmen.length >= maxSlots) return fail(`Cupo lleno (${maxSlots}/${maxSlots}). Mejora El Garito.`);
    const idx = state.recruitPool.findIndex((c) => c.id === candidateId);
    if (idx === -1) return fail('Candidato no disponible.');
    const cand = state.recruitPool[idx];
    if (state.cash < cand.cost) return fail(`Necesitas ${cand.cost.toLocaleString('es-ES')}€.`);

    state.cash -= cand.cost;
    state.henchmen.push({
      id: `hench_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name: cand.name,
      role: cand.role,
      trait: cand.trait,
      iq: typeof cand.iq === 'number' ? cand.iq : IC.State.rollHenchmanIQ(cand.role, cand.trait),
      loyalty: 75,
      completedJobs: 0,
      isLieutenant: false,
      assignedBuilding: null,
      activeRoute: null,
      stash: null, // { strainId, qualityId, grams, initialGrams }
      pendingCash: 0,
      totalSoldGrams: 0,
      totalEarned: 0,
      sellProgress: 0,
    });
    state.recruitPool = IC.State.generateCandidates(IC.Catalog, state.henchmen.map((h) => h.name));
    IC.State.addLog(state, `Reclutado: ${cand.name} (${IC.Catalog.HENCHMAN_ROLES[cand.role].name} · IQ ${cand.iq || 95}).`, 'success');
    IC.State.saveState(state);
    return ok(`${cand.name} se une a tu cártel (IQ ${cand.iq || 95}).`);
  }

  function giveDrugToHenchman(state, henchmanId, slotIdx, amountGrams) {
    const h = state.henchmen.find((x) => x.id === henchmanId);
    if (!h) return fail('Trabajador no encontrado.');
    const slots = IC.State.getSlots(state);
    const idx = Number(slotIdx);
    const slot = slots[idx];
    if (!slot || slot.grams <= 0) return fail('Ese slot de tu mochila está vacío.');

    const amt = Math.min(slot.grams, Math.floor(Number(amountGrams) || slot.grams));
    if (amt <= 0) return fail('Cantidad inválida para entregar.');

    if (h.stash && h.stash.grams > 0) {
      if (h.stash.strainId !== slot.strainId || h.stash.qualityId !== slot.qualityId) {
        const curSt = IC.Catalog.WEED_STRAINS[h.stash.strainId]?.name || 'otro lote';
        return fail(`${h.name} ya está vendiendo ${curSt}. Espera a que acabe o recoge su sobrante primero.`);
      }
      h.stash.grams += amt;
      h.stash.initialGrams = (h.stash.initialGrams || 0) + amt;
    } else {
      h.stash = {
        strainId: slot.strainId,
        qualityId: slot.qualityId,
        grams: amt,
        initialGrams: amt,
      };
      h.sellProgress = 0;
    }

    slot.grams -= amt;
    if (slot.grams <= 0) slots[idx] = null;
    IC.State.syncLegacyInventory(state);

    const stN = IC.Catalog.WEED_STRAINS[h.stash.strainId]?.name || 'hierba';
    const qN = IC.Catalog.WEED_QUALITIES[h.stash.qualityId]?.name || '';
    IC.State.addLog(
      state,
      `📦 Entregas ${IC.State.formatWeight(amt)} de ${stN} (${qN}) a ${h.name} (IQ ${h.iq}). Ya está vendiendo por su cuenta.`,
      'success'
    );
    IC.State.saveState(state);
    return ok(`Entregado ${IC.State.formatWeight(amt)} a ${h.name}. Puedes despreocuparte y cobrar cuando quieras.`);
  }

  function collectHenchmanCash(state, henchmanId) {
    const h = state.henchmen.find((x) => x.id === henchmanId);
    if (!h) return fail('Trabajador no encontrado.');
    const amt = Math.floor(h.pendingCash || 0);
    if (amt <= 0) return fail(`${h.name} aún no ha acumulado efectivo.`);
    state.cash += amt;
    h.pendingCash = Math.max(0, (h.pendingCash || 0) - amt);
    IC.State.addLog(state, `💶 Cobras ${amt.toLocaleString('es-ES')}€ de las ventas de ${h.name}.`, 'success');
    IC.State.saveState(state);
    return ok(`Cobrados +${amt.toLocaleString('es-ES')}€ de ${h.name}.`, { netCash: amt });
  }

  function collectAllHenchmenCash(state) {
    let total = 0;
    state.henchmen.forEach((h) => {
      const amt = Math.floor(h.pendingCash || 0);
      if (amt > 0) {
        total += amt;
        h.pendingCash = Math.max(0, (h.pendingCash || 0) - amt);
      }
    });
    if (total <= 0) return fail('Tus trabajadores aún no tienen efectivo acumulado.');
    state.cash += total;
    IC.State.addLog(state, `💶 Recaudación general de tu banda: +${total.toLocaleString('es-ES')}€ cobrados.`, 'success');
    IC.State.saveState(state);
    return ok(`Cobrados +${total.toLocaleString('es-ES')}€ de toda tu banda.`, { netCash: total });
  }

  function reclaimHenchmanStash(state, henchmanId) {
    const h = state.henchmen.find((x) => x.id === henchmanId);
    if (!h || !h.stash || h.stash.grams <= 0) return fail('Este trabajador no tiene mercancía sin vender.');
    if (!IC.State.canFitInventoryLot(state, h.stash.strainId, h.stash.qualityId)) {
      return fail('Tus 9 slots de la mochila están llenos. Libera un slot antes de recoger la mercancía.');
    }
    const grams = h.stash.grams;
    const stN = IC.Catalog.WEED_STRAINS[h.stash.strainId]?.name || 'hierba';
    IC.State.addInventoryLot(state, h.stash.strainId, h.stash.qualityId, grams);
    h.stash = null;
    h.sellProgress = 0;
    IC.State.addLog(state, `↩ Recoges ${IC.State.formatWeight(grams)} sin vender de ${stN} que llevaba ${h.name}.`, 'info');
    IC.State.saveState(state);
    return ok(`Recuperados ${IC.State.formatWeight(grams)} a tu mochila.`);
  }

  function refreshRecruitPool(state) {
    if (state.cash < 100) return fail('Necesitas 100€.');
    state.cash -= 100;
    state.recruitPool = IC.State.generateCandidates(IC.Catalog, state.henchmen.map((h) => h.name));
    IC.State.saveState(state);
    return ok('Nuevos candidatos disponibles.');
  }

  function assignHenchmanToBuilding(state, henchmanId, buildingId) {
    const h = state.henchmen.find((x) => x.id === henchmanId);
    if (!h) return fail('Sicario no encontrado.');
    if (h.activeRoute) return fail(`${h.name} está en una ruta.`);
    if (buildingId && state.buildings[buildingId] <= 0) return fail('Aún no has comprado ese edificio.');
    h.assignedBuilding = buildingId || null;
    IC.State.saveState(state);
    return ok(`${h.name} reasignado.`);
  }

  function buildSecondaryRouteFor(state, h, now) {
    let duration = 90;
    if (h.role === 'conductor') duration = Math.round(duration * 0.75);
    duration = Math.max(40, Math.round(duration * (1 - state.buildings.garaje * 0.05)));
    let reward = 240 + state.buildings.garito * 90 + (h.isLieutenant ? 140 : 0);
    if (h.trait === 'codicioso') reward = Math.round(reward * 1.15);
    let heat = h.role === 'hacker' || h.trait === 'ex_policia' ? 1 : h.trait === 'impulsivo' ? 6 : 3;
    return {
      title: h.isLieutenant ? 'Ruta Auto-Lugarteniente' : 'Reparto Secundario',
      startedAt: now,
      endsAt: now + duration,
      durationSecs: duration,
      reward,
      tons: 0.15,
      heat,
    };
  }

  function sendHenchmanOnRoute(state, henchmanId, now) {
    const ts = now || IC.State.nowSec();
    const h = state.henchmen.find((x) => x.id === henchmanId);
    if (!h) return fail('Sicario no encontrado.');
    if (h.activeRoute) return fail('Ya está en ruta.');
    h.assignedBuilding = null;
    h.activeRoute = buildSecondaryRouteFor(state, h, ts);
    IC.State.addLog(state, `${h.name} sale en ruta secundaria (${h.activeRoute.durationSecs}s).`, 'info', ts);
    IC.State.saveState(state);
    return ok(`${h.name} en marcha.`);
  }

  function payHenchmanBonus(state, henchmanId) {
    const h = state.henchmen.find((x) => x.id === henchmanId);
    if (!h) return fail('No encontrado.');
    if (state.cash < 200) return fail('Necesitas 200€.');
    state.cash -= 200;
    h.loyalty = IC.State.clamp(h.loyalty + 25, 0, 100);
    IC.State.saveState(state);
    return ok(`Lealtad de ${h.name}: ${h.loyalty}/100.`);
  }

  function dismissHenchman(state, henchmanId) {
    const idx = state.henchmen.findIndex((x) => x.id === henchmanId);
    if (idx === -1) return fail('No encontrado.');
    const removed = state.henchmen.splice(idx, 1)[0];
    const cashLeft = Math.floor(removed.pendingCash || 0);
    if (cashLeft > 0) state.cash += cashLeft;
    if (removed.stash && removed.stash.grams > 0) {
      IC.State.addInventoryLot(state, removed.stash.strainId, removed.stash.qualityId, removed.stash.grams);
    }
    IC.State.addLog(state, `${removed.name} expulsado de la banda.${cashLeft > 0 ? ` (+${cashLeft}€ recuperados)` : ''}`, 'warning');
    IC.State.saveState(state);
    return ok(`${removed.name} fuera.`);
  }

  // =========================================================================
  // ERA 3: EXPORTACIÓN GLOBAL DE TONELADAS (AVIONETAS, LANCHAS, SUBMARINOS)
  // =========================================================================

  function buyWholesaleTons(state, tonsAmount) {
    if (state.era < 3) return fail('Desbloquea la Era IV (El Patrón) para comprar al por mayor.');
    const unitCost = 4200; // 4.200€ por tonelada al productor local
    const cost = Math.round(unitCost * tonsAmount);
    if (state.cash < cost) return fail(`Necesitas ${cost.toLocaleString('es-ES')}€ para comprar ${tonsAmount} t.`);
    state.cash -= cost;
    state.exports.tonsStock = Number((state.exports.tonsStock + tonsAmount).toFixed(2));
    IC.State.addLog(state, `Almacén cargado: compras ${tonsAmount} tonelada(s) al por mayor por ${cost.toLocaleString('es-ES')}€.`, 'info');
    IC.State.saveState(state);
    return ok(`+${tonsAmount} t en el almacén.`);
  }

  function unlockExportVehicle(state, vehicleId) {
    if (state.era < 3) return fail('Requiere Era IV (El Patrón).');
    const v = IC.Catalog.EXPORT_VEHICLES.find((x) => x.id === vehicleId);
    if (!v) return fail('Vehículo inválido.');
    if (state.exports.unlockedVehicles.includes(vehicleId)) return fail('Ya tienes este transporte.');
    if (state.cash < v.unlockCost) return fail(`Necesitas ${v.unlockCost.toLocaleString('es-ES')}€ para adquirir ${v.name}.`);

    state.cash -= v.unlockCost;
    state.exports.unlockedVehicles.push(vehicleId);
    state.respect += 20;
    IC.State.addLog(state, `★ ¡FLOTA AMPLIADA! Has adquirido: ${v.name} (Capacidad ${v.capacityTons} t).`, 'success');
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
    if (state.cash < v.runCost) return fail(`Necesitas ${v.runCost.toLocaleString('es-ES')}€ de costes logísticos.`);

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
      `${v.icon} Envío lanzado: ${v.capacityTons} t rumbo a ${d.name} (${duration}s · est. ${payout.toLocaleString('es-ES')}€ · riesgo ${Math.round(risk * 100)}%).`,
      'info',
      ts
    );
    const raid = checkAndTriggerRaid(state, ts);
    IC.State.saveState(state);
    return ok(`${v.name} rumbo a ${d.name} (${v.capacityTons} t).`, { raid });
  }

  function destPreferredBonus(v, d) {
    return d.preferred.includes(v.id) ? 1.1 : 1.0;
  }

  IC.Actions = {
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
    acceptPhoneMessage,
    declinePhoneMessage,
    showMenu: (state, msgId, now) => IC.Chat.showMenu(state, msgId, now),
    answerClient: (state, msgId, choice, now) => IC.Chat.answer(state, msgId, choice, now),
    blockPhoneContact,
    vetReferralMessage,
    URGENCY_META,
    getContactKnowledge,
    computeNegotiationDetails,
    computeNegotiationChance,
    buildOfferLine,
    submitChatOffer,
    acceptCounterOffer,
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
    askDealerForStrain,
    buyEmployerSlot,
    buyBulkWholesaleDrug,
    splitInventorySlot,
    splitSlotHalf,
    splitSlotKilosAndGrams,
    mergeInventorySlot,
    getGrowEquipTier,
    getMissingGrowGear,
    getGrowDryingUpgrade,
    computeGrowExpectedQuality,
    computeGrowPreview,
    buyGrowSeed,
    buyGrowSupply,
    upgradeGrowEquipment,
    startWeedGrow,
    applyFertilizerToPlant,
    treatPlantDisease,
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
    collectDriedPlant,
    upgradeGrowDrying,
    startLabProcessing,
    startContrabandLab,
    computeErrandDanger,
    doSideErrand,
    getCartelContrabandOffer,
    deliverContrabandToCartel,
    computeCityDeliveryPreview,
    launchCityDelivery,
    askEmployerStock,
    takeBagsFromBoss,
    payBossDebt,
    computeStreetHustlePayout,
    startStreetHustle,
    foundOwnCartel,
    debugAdvanceEra,
    startTraining: (state, actId, now) => IC.Skills.start(state, actId, now),
    stopTraining: (state) => IC.Skills.stop(state),
    skipTraining: (state) => IC.Skills.skip(state),
    startBuildingUpgrade,
    collectTapaderaVault,
    computeEffectiveJobDuration,
    computeEffectiveJobReward,
    startJob,
    refreshBoard,
    resolveNarrativeEvent,
    payPoliceBribe,
    executePoliceOp,
    useFantasmasHeatClear,
    expandDistrict,
    collectDistrictTax,
    recruitHenchman,
    giveDrugToHenchman,
    collectHenchmanCash,
    collectAllHenchmenCash,
    reclaimHenchmanStash,
    refreshRecruitPool,
    assignHenchmanToBuilding,
    buildSecondaryRouteFor,
    sendHenchmanOnRoute,
    payHenchmanBonus,
    dismissHenchman,
    buyWholesaleTons,
    unlockExportVehicle,
    computeExportRisk,
    launchGlobalExport,
  };
})(window);
