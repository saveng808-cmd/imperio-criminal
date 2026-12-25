// Imperio Criminal — core/tick.js
// Bucle de tiempo real (1s) y cálculo offline para las 4 Eras + envíos internacionales.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Las plantas crecen, se secan y enferman. only: solo esos sitios
  function growPlants(state, vCurr, isOffline, summary, now, only) {
    if (!state.grow) return;
    Object.values(IC.Catalog.GROW_PLOTS).flat().forEach((plotId) => {
      const b = state.grow[plotId];
      if (!b || (only && !only(plotId))) return;
      // De lo que lleva un jardinero no hace falta avisarte: ya está él
      const kept = IC.Staff.isKept(state, plotId);
      const sum = kept ? {} : summary;
      const log = kept ? () => {} : IC.State.addLog;
      const envId = IC.Actions.getPlotEnv(plotId);
      const plotLabel = IC.Actions.getPlotLabel(plotId, state);
      const st = IC.Catalog.WEED_STRAINS[b.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
      const prevV = typeof b.lastUpdateV === 'number' ? b.lastUpdateV : vCurr;
      const deltaV = Math.max(0, vCurr - prevV);
      b.lastUpdateV = Math.max(prevV, vCurr);

      if (b.status === 'growing') {
        if (deltaV > 0) {
          const canTier = IC.Actions.getGrowEquipTier(state, 'wateringCan').current;
          // Lo que protege de plagas: dentro, la maceta y el aire; fuera, lo que cubre el bancal
          const shield = (envId === 'outdoor' ? ['cover'] : state.era > 0 ? ['pots', 'fan'] : ['pots'])
            .reduce((m, kind) => m * (IC.Actions.getGrowEquipTier(state, kind, plotId).current.diseaseMult || 1), 1);
          const lvl = b.know || 1;
          const gene = IC.Breed.mods(b.strainId); // Los rasgos que ha heredado, si es una tuya
          const dryRatePerMin = IC.Garden.DRY_RATE[envId] * (canTier.dryRateMult || 1.0) * gene.dry;
          const isBigJump = deltaV > 60;
          const drop = deltaV * dryRatePerMin;
          const floorHyd = Math.max(canTier.minHydFloor || 0, isBigJump ? Math.min(b.hydration, 24) : 0);
          const nextHyd = Math.max(floorHyd, b.hydration - drop);

          const disDef = b.diseaseId ? IC.Catalog.GROW_DISEASES[b.diseaseId] : null;
          const disGrowthMult = disDef ? disDef.growthMult : 1.0;
          const hydGrowthMult = b.hydration < 15 ? 0.35 : b.hydration < 30 ? 0.72 : 1.0;
          const growthMult = hydGrowthMult * disGrowthMult;

          b.progressV = Math.min(b.durationVMins, (b.progressV || 0) + deltaV * growthMult);
          b.endsAtV = vCurr + Math.ceil((b.durationVMins - b.progressV) / Math.max(0.25, growthMult));

          if (!isBigJump) {
            if (disDef) {
              b.careScore = IC.State.clamp((b.careScore || 0) - deltaV * disDef.carePenaltyPerMin, 5, 100);
            } else if (b.hydration >= 35) {
              // Sin que le falte agua va ganando sola: poco, y según la regadera y la mano que tengas
              const steady = ((canTier.steadyCare || 0) * IC.Garden.hand(lvl)) / Math.max(1, b.durationVMins || 1);
              b.careScore = IC.State.clamp((b.careScore || 0) + deltaV * steady, 0, 100);
            } else if (b.hydration < 22) {
              b.careScore = IC.State.clamp((b.careScore || 0) - deltaV * 0.055, 5, 100);
            }

            // Posibilidad realista de plaga o enfermedad durante el cultivo (reducida con macetas/suelo del Grow Shop)
            const progPct = (b.progressV || 0) / Math.max(1, b.durationVMins || 1);

            // Hojas viejas que se secan: si no las quitas, atraen plagas
            b.deadLeaves = b.deadLeaves || [];
            if (progPct >= 0.45 && progPct <= 0.97 && b.deadLeaves.length < 4 && Math.random() < deltaV * 0.002) {
              const free = [0, 1, 2, 3, 4, 5].filter((n) => !b.deadLeaves.includes(n));
              b.deadLeaves.push(free[Math.floor(Math.random() * free.length)]);
            }
            if (!b.diseaseId && progPct >= 0.16 && progPct <= 0.86) {
              const basePerMin = envId === 'outdoor' ? 0.00042 : 0.00028;
              const dryStress = (b.hydration < 28 ? 1.85 : 1.0) * ((b.deadLeaves || []).length >= 2 ? 1.5 : 1.0);
              const chance = Math.min(0.25, deltaV * basePerMin * IC.Garden.sickMult(lvl) * shield * gene.sick * dryStress);
              if (Math.random() < chance) {
                const dIds = Object.keys(IC.Catalog.GROW_DISEASES || {});
                if (dIds.length > 0) {
                  const pickedId = dIds[Math.floor(Math.random() * dIds.length)];
                  const pickedDis = IC.Catalog.GROW_DISEASES[pickedId];
                  const rem = IC.Catalog.GROW_REMEDIES[pickedDis.remedyId];
                  b.diseaseId = pickedId;
                  b.diseaseNotified = true;
                  sum.plantAlert = {
                    icon: pickedDis.icon,
                    title: `¡${pickedDis.name}! (${plotLabel})`,
                    text: `Tu ${st.name} enfermó. Aplica ${rem ? `${rem.icon} ${rem.name}` : 'remedio'} del Grow Shop.`,
                  };
                  log(
                    state,
                    `${pickedDis.icon} ¡Alerta de cultivo! Tu ${st.name} (${plotLabel}) tiene ${pickedDis.name}. Cúrala con ${rem ? rem.name : 'remedio'} del Grow Shop.`,
                    'danger',
                    now
                  );
                }
              }
            }
          }
          b.hydration = nextHyd;
        }

        // Recordatorio del móvil cuando necesita riego (sin llenar WhatsApp de spam)
        if (b.hydration <= 30 && !b.waterNotified && !isOffline) {
          b.waterNotified = true;
          sum.plantAlert = {
            icon: '💧',
            title: `Recordatorio · ${plotLabel}`,
            text: `Tu ${st.name} tiene la tierra seca (${Math.round(b.hydration)}%). ¡Riégala para mantener la calidad!`,
          };
          log(
            state,
            `💧 Recordatorio: tu ${st.name} (${plotLabel}) necesita riego (${Math.round(b.hydration)}% humedad).`,
            'warning',
            now
          );
        }

        // Madura -> lista para CORTAR manualmente (no se embolsa sola!)
        if ((b.progressV || 0) >= (b.durationVMins || 2880)) {
          b.status = 'ready_harvest';
          b.progressV = b.durationVMins;
          if (!b.harvestNotified) {
            b.harvestNotified = true;
            sum.plantAlert = {
              icon: '✂️',
              title: `¡Lista para cortar! (${plotLabel})`,
              text: `Tu ${st.name} está en su punto. No la dejes pasar: córtala y ponla a secar.`,
            };
            log(
              state,
              `✂️ ¡Tu ${st.name} (${plotLabel}) está madura! Ve a cortarla y ponerla a secar.`,
              'success',
              now
            );
          }
        }
      } else if (b.status === 'ready_harvest' && !b.trimmed && !b.early) {
        // Dormir o volver tras horas fuera no la estropea: los saltos largos cuentan como mucho 1 h
        b.ripeV = (b.ripeV || 0) + Math.min(60, deltaV);
      } else if (b.status === 'drying') {
        if (vCurr >= (b.dryEndV || 0)) {
          b.status = 'ready_bag';
          if (!b.dryNotified) {
            b.dryNotified = true;
            sum.plantAlert = {
              icon: '📦',
              title: `¡Secado listo! (${plotLabel})`,
              text: `Tu ${st.name} ya está seca y curada. Recógela y guárdala ${IC.State.inStore(state)}.`,
            };
            log(
              state,
              `📦 ¡Tu ${st.name} (${plotLabel}) terminó de secarse y curarse! Ya puedes recogerla.`,
              'success',
              now
            );
          }
        }
      }
    });
  }

  const ANSWER_IN = 10 * 60; // Lo que espera a que le contestes a una queja
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const VOUCH = { gap: 2 * 1440, same: 5 * 1440, quiet: 150 }; // Minutos entre una presentación y otra
  const talkingTo = (state, c) => (state.phone.messages || []).some((m) => m.contactId === c.id && m.kind === 'client_order' && (m.status === 'unread' || m.status === 'accepted'));

  // Lo que te dice al reclamarte. fb.why: de dónde sacó lo que esperaba (core/people.js)
  function complaint(knows, fb, name) {
    const p = `${fb.paidNow}€`;
    if (fb.missing) {
      return [
        `Acabo de pesar lo tuyo en casa y ${fb.missing === 1 ? 'falta' : 'faltan'} ${IC.Stash.nice(fb.missing)}g. ¿Me ves cara de tonto o qué?`,
        `Oye, que tengo báscula. Pagué por ${IC.Stash.nice(fb.grams + fb.missing)}g y aquí hay ${IC.Stash.nice(fb.grams)}. ¿Dónde está el resto?`,
      ];
    }
    if (fb.why === 'photo') return [`Esta ${name} no es la de la foto que me mandaste. ¿Te crees que no miro?`, 'Me enseñas una cosa y me das otra. Muy bonito.'];
    if (fb.why === 'before') {
      return knows === 'novato'
        ? [`Un amigo que entiende ha probado la ${name} y dice que ni se parece a la que me diste la otra vez.`, `Oye, no sé mucho de esto, pero esta ${name} no me ha hecho nada. La de la otra vez era otra cosa.`]
        : [`Esta ${name} no es la de la otra vez ni de lejos, y me has cobrado como si lo fuera.`, `¿${name}? Se llamará igual, pero la última pegaba el triple. Me has colado otra.`];
    }
    if (fb.why === 'promise') return [`Me juraste que la ${name} era de la buena y es normalita tirando a floja. No me vendas la moto.`, `¿Esto es lo mejor que tenías? He pagado ${p} por una ${name} del montón.`];
    return knows === 'entendido'
      ? [`Llevo años en esto: por ${p} esa ${name} tendría que ser mucho mejor. Me has tomado el pelo.`, `¿${p} por esta ${name}? La he probado y no vale ni la mitad.`]
      : [`Me ha dicho un amigo que entiende que por ${p} me has dado una ${name} muy floja. ¿Es verdad?`, `Oye, por ${p} esperaba bastante más de esa ${name}. No pega casi nada.`];
  }

  // Cuando pesa la bolsa en casa y resulta que le has echado de más
  const GIFT = {
    alone: (g) => [`Acabo de pesar la bolsa y me has puesto ${g}g de más. Eres grande.`, `Oye, que aquí hay ${g}g más de lo hablado. No sé si ha sido sin querer, pero gracias.`, `${g}g de propina, me he dado cuenta al pesarla. Así da gusto pillar.`],
    also: (g) => [`Y encima venía con ${g}g de más. Se agradece.`, `Ah, y he visto los ${g}g de más. Qué detalle.`],
  };

  function processTick(state, nowTs, isOffline) {
    const now = nowTs || IC.State.nowSec();
    const elapsedTotal = Math.max(0, now - (state.lastTickTs || now));

    const summary = {
      elapsedSecs: elapsedTotal,
      energyGained: 0,
      vaultAdded: 0,
      tonsProduced: 0,
      heatReduced: 0,
      buildingCompleted: null,
      jobReady: null,
      streetPayout: 0,
      bribesExpired: [],
      raidTriggered: false,
      routesCompleted: 0,
      routesCash: 0,
      workerSalesGrams: 0,
      workerSalesCash: 0,
      promotions: [],
      betrayals: [],
      taxAccrued: 0,
      exportsCompleted: 0,
      exportsCash: 0,
      cityDeliveriesCompleted: 0,
      cityDeliveriesCash: 0,
      eraUp: false,
      arrivedLocation: null,
      newPhoneMsg: null,
      plantAlert: null,
      trainingDone: null,
      skillUps: null,
      patrol: null,
    };

    // 0. Reloj Virtual del juego: cada 1s real avanza +1 minuto virtual en la ciudad
    const vBefore = state.worldMinutes || 570;
    if (!isOffline && elapsedTotal > 0) {
      state.worldMinutes = (state.worldMinutes || 570) + Math.min(5, elapsedTotal);
    } else if (isOffline && elapsedTotal > 0) {
      // En saltos de tiempo o ausencias avanzamos los minutos virtuales equivalentes
      state.worldMinutes = (state.worldMinutes || 570) + Math.floor(elapsedTotal / 60);
    }
    // En cooperativo el reloj es de todos: solo avanza en tiempo real, no por los viajes de cada uno
    const lockedV = IC.Coop && IC.Coop.isClockShared() ? state.worldMinutes : null;

    // 0a. Llegada de desplazamiento entre localizaciones (2s reales = +15 minutos virtuales!)
    if (state.street && state.street.travelingTo && now >= state.street.travelingTo.endsAt) {
      const destId = state.street.travelingTo.locationId;
      const vCost = state.street.travelingTo.virtualMinutesCost || 15;
      state.street.location = destId;
      state.street.travelingTo = null;
      state.worldMinutes += vCost;
      summary.arrivedLocation = destId;
    }

    const vCurr = Math.floor(state.worldMinutes || 570);
    IC.Skills.tick(state, vBefore, isOffline, summary);
    IC.Police.tick(state, isOffline, summary, now);
    IC.Jobs.ensure(state);
    IC.Barrio.tick(state, isOffline, summary, now);
    IC.Shop.tick(state, summary);
    IC.Road.tick(state, isOffline || !!(IC.Coop && IC.Coop.isActingAsGuest()), summary);

    // 0a-bis. Los proveedores venden a otros y traen género nuevo (core/supplier.js) + vencimiento de deudas
    IC.Supplier.tick(state, summary);
    if (state.street && state.street.employers) {
      IC.Supplier.list(state).forEach((empDef) => {
        const rel = state.street.employers[empDef.id];
        // Vencimiento de plazo de deuda fiada con un proveedor
        if ((rel.debt || 0) > 0 && (rel.debtDueAtV || 0) > 0 && vCurr >= rel.debtDueAtV && !rel.debtOverdueNotified) {
          rel.debtOverdueNotified = true;
          rel.trust = IC.State.clamp((rel.trust || 0) - 22, 0, 100);
          rel.suspicion = IC.State.clamp((rel.suspicion || 0) + 25, 0, 100);
          state.heat = IC.State.clamp(state.heat + 4, 0, 100);
          rel.lastMood = 'angry';
          rel.lastDialogue = `Se te pasó el plazo de los ${rel.debt}€ que me debes. Has perdido mi confianza (-22). Ven a pagar YA si quieres volver a comprar.`;
          const angryMsg = {
            id: `msg_overdue_${empDef.id}_${now}`,
            contactId: empDef.id,
            sender: empDef.dealerName,
            roleTag: '⚠ Deuda vencida',
            kind: 'boss_note',
            text: `Chaval, se acabó el plazo para pagarme los ${rel.debt}€. Me has fallado (-22 Confianza). No te vuelvo a fiar hasta que saldes esto.`,
            status: 'unread',
            ts: now,
            vMin: vCurr,
            expiresAtV: 0,
          };
          IC.Actions.pushPhoneMessage(state, angryMsg);
          IC.State.addLog(state, `🚨 ¡PLAZO VENCIDO con ${empDef.dealerName}! Debes ${rel.debt}€ (-22 Confianza).`, 'danger', now);
          summary.newPhoneMsg = angryMsg;
        }
      });
    }

    // 0a-ter. Lote de Laboratorio / Procesado terminado (Era II+: Hierba o Drogas de Tier 1-3)
    if (state.lab && state.lab.activeBatch && now >= state.lab.activeBatch.endsAt) {
      const b = state.lab.activeBatch;
      state.lab.activeBatch = null;
      if (b.kind === 'contraband' && b.itemId) {
        IC.State.addContrabandLot(state, b.itemId, b.grams, 'neutra', true);
        const itemDef = IC.Catalog.CONTRABAND_CATALOG[b.itemId];
        IC.State.addLog(state, `🧪 ¡Lote listo! Sintetizados ${IC.State.formatWeight(b.grams)} de ${itemDef ? `${itemDef.icon} ${itemDef.name}` : b.itemId}.`, 'success', now);
      } else {
        IC.State.addInventoryLot(state, b.strainId, b.qualityId, b.grams, '', { force: true });
        const stN = IC.Catalog.WEED_STRAINS[b.strainId]?.name;
        const qN = IC.Catalog.WEED_QUALITIES[b.qualityId]?.name;
        IC.State.addLog(state, `🧪 ¡Lote listo! Procesados ${IC.State.formatWeight(b.grams)} de ${stN} (${qN}).`, 'success', now);
      }
      if (state.era >= 2) {
        state.exports.tonsStock = Number((state.exports.tonsStock + 0.35).toFixed(2));
      }
    }

    // 0a-ter-bis. Tu gente hace su trabajo y las plantas crecen. En los saltos largos, las que lleva un jardinero
    // crecen por tramos: si no, pasarían sed de golpe con él delante
    IC.Staff.tick(state, isOffline, summary, (v) => growPlants(state, v, true, summary, now, (id) => IC.Staff.isKept(state, id)));
    growPlants(state, vCurr, isOffline, summary, now);

    // 0b. Mensajes en tiempo real del Móvil Desechable (regidos por el Reloj Virtual!)
    if (state.phone) {
      if (state.phone.flashExportBonus && now >= state.phone.flashExportBonus.endsAt) {
        state.phone.flashExportBonus = null;
      }

      IC.People.ensure(state);
      state.phone.messages.forEach((m) => {
        if (m.kind === 'client_dispute' && m.status === 'unread') {
          if (!m.wasRealScam) {
            // Antes había quien se quejaba de un trato justo. Las que quedaban sin contestar se retiran solas
            m.status = 'done';
            m.chatLog = (m.chatLog || [{ from: 'client', text: m.text, vMin: m.vMin || vCurr }]).concat({ from: 'client', text: 'Olvida lo de antes. La he probado con calma y está de lujo.', vMin: vCurr });
          } else if (!m.expiresAtV) m.expiresAtV = vCurr + ANSWER_IN;
          else if (isOffline) m.expiresAtV = Math.max(m.expiresAtV, vCurr + 180); // Con el juego cerrado no corre el plazo
        }
        if ((m.status === 'unread' || m.status === 'accepted') && (m.expiresAtV || 0) > 0 && vCurr >= m.expiresAtV) {
          const wasMeetup = m.status === 'accepted';
          const letDown = !wasMeetup && m.promised && !m.rounds;
          // Con el juego cerrado no podías ir: eso no te lo tiene en cuenta
          const noShow = wasMeetup && !isOffline && !m.isTrap && state.era === 0 && (state.tutorialStep || 0) >= 3;
          m.status = 'expired';
          m.ask = null;
          if (m.kind === 'client_order') {
            const waiting = (state.phone.contacts || []).find((c) => c.id === m.contactId);
            const lost = waiting && noShow ? IC.People.onStoodUp(waiting, vCurr, m) : 0;
            const times = lost ? waiting.stood.n : 1;
            if (lost) m.ask = { kind: 'stood', n: 1 }; // Puedes contestarle aunque la cita ya no valga
            else if (waiting && (wasMeetup || !m.isOutgoing)) IC.People.onMissed(waiting, vCurr);
            if (waiting && letDown) waiting.trust = IC.State.clamp((waiting.trust || 40) - 5, 0, 100);
            m.chatLog = m.chatLog || [{ from: 'client', text: m.text, vMin: m.vMin || vCurr }];
            if (!m.isOutgoing || wasMeetup) {
              m.chatLog.push({ from: 'client', text: wasMeetup ? (times > 2 ? 'Otra vez igual. Conmigo no cuentes en unos días.' : times > 1 ? 'Otra vez me dejas aquí tirando el tiempo. Me voy a pillar por otro lado.' : noShow ? 'Más de una hora esperándote. Me voy, ya pillo por otro lado.' : 'Al final me he tenido que ir. Otro día hablamos.') : letDown ? 'Me dijiste que me avisabas y aquí sigo esperando. Muy bonito.' : 'Nada, ya me he buscado la vida. Otra vez será.', vMin: vCurr });
            }
            IC.State.addLog(state, letDown ? `📱 No avisaste a ${m.sender} como le dijiste (-5 Confianza).` : lost ? `📱 No fuiste a la cita con ${m.sender} (-${lost} Confianza).` : `📱 ${m.sender} se cansó de esperar tras la hora acordada y se fue.`, 'info', now);
          } else if (m.kind === 'client_dispute') {
            // No contestar también es contestar
            const upset = (state.phone.contacts || []).find((c) => c.id === m.contactId);
            if (upset) upset.trust = IC.State.clamp((upset.trust || 40) - 10, 0, 100);
            m.chatLog = (m.chatLog || [{ from: 'client', text: m.text, vMin: m.vMin || vCurr }]).concat({ from: 'client', text: pick(['Ni contestas. Ya veo de qué vas.', 'O sea, que encima pasas de mí. Tomo nota.']), vMin: vCurr });
            IC.State.addLog(state, `${m.sender} se cansa de esperar una explicación (-10 Confianza).`, 'warning', now);
          }
        }
        // Lleva media hora esperándote: te mete prisa antes de irse
        if (!isOffline && m.kind === 'client_order' && m.status === 'accepted' && !m.nudged && (state.tutorialStep || 0) >= 3 && vCurr >= (m.meetAtV || 0) + 30) {
          m.nudged = true;
          if (![state.street.location, state.street.travelingTo].includes(m.locationId)) {
            const text = pick(['¿Vienes o qué? Llevo aquí media hora.', 'Ya estoy aquí. ¿Te falta mucho?', 'Oye, que sigo esperando. Un rato más y me voy.']);
            m.chatLog = (m.chatLog || [{ from: 'client', text: m.text, vMin: m.vMin || vCurr }]).concat({ from: 'client', text, vMin: vCurr });
            summary.newPhoneMsg = Object.assign({}, m, { text });
          }
        }
        // Con la cita hecha, a veces te escribe otra vez antes de bajar
        if (!isOffline && m.status === 'accepted' && m.followUpAtV > 0 && vCurr >= m.followUpAtV) {
          const text = IC.Chat.followUp(state, m, vCurr);
          if (text) summary.newPhoneMsg = Object.assign({}, m, { text });
        }
      });

      IC.Stash.sweep(state); // Las bolsas de las citas que se han caído

      // Resolución de deudas de clientes (3-6 horas virtuales después)
      (state.phone.contacts || []).forEach((c) => {
        // La respuesta le llega a quien le vendió
        if (IC.Coop && !IC.Coop.handlesContact(state, c)) return;
        if ((c.owedToYou || 0) > 0 && (c.debtDueAtV || 0) > 0 && vCurr >= c.debtDueAtV) {
          const owed = c.owedToYou;
          c.debtDueAtV = 0;
          IC.People.onDebtPaid(c, owed, vCurr);
          // Con banda ya no te escriben a ti: el dinero llega a la caja
          if (state.era > 0) {
            c.owedToYou = 0;
            IC.Books.move(state, 'contactos', owed);
            IC.State.addLog(state, `${c.name} paga los ${owed} € que te debía.`, 'success', now);
            return;
          }
          const trustFactor = (c.trust || 40) / 100;
          const stakesRisk = owed >= 15 ? 0.38 : owed >= 8 ? 0.22 : 0.08;
          const ghostChance = Math.max(0.05, Math.min(0.75, stakesRisk + (1 - trustFactor) * 0.45));

          if (Math.random() < ghostChance) {
            c.owedToYou = 0;
            c.ghosted = true;
            c.cooldownUntilV = vCurr + 999999;
            const ghostMsg = {
              id: `msg_ghost_${now}_${c.id}`,
              contactId: c.id,
              sender: c.name,
              roleTag: '🐀 Desaparecido',
              kind: 'boss_note',
              text: `[Usuario no disponible — te bloqueó y desapareció sin pagarte los ${owed}€ que te debía.]`,
              status: 'read',
              ts: now,
              vMin: vCurr,
              expiresAtV: 0,
            };
            IC.Actions.pushPhoneMessage(state, ghostMsg);
            IC.State.addLog(state, `🐀 ¡Te la jugó! ${c.name} desapareció como un perro sin pagarte los ${owed}€.`, 'danger', now);
            summary.newPhoneMsg = ghostMsg;
          } else {
            const repayMsg = {
              id: `msg_repay_${now}_${c.id}`,
              contactId: c.id,
              sender: c.name,
              roleTag: 'Pago de deuda',
              kind: 'debt_repay',
              payout: owed,
              text: `Ey bro, lo prometido es deuda. Aquí tienes los ${owed}€ que te quedé a deber. Gracias por fiarme.`,
              status: 'unread',
              ts: now,
              vMin: vCurr,
              expiresAtV: 0,
            };
            IC.Actions.pushPhoneMessage(state, repayMsg);
            summary.newPhoneMsg = repayMsg;
          }
        }

        // Al rato de probarla te dice qué tal: encantado, o con una queja si tiene motivos. Nunca a mitad de otra conversación
        if (!c.ghosted && !c.blockedByPlayer && c.pendingFeedback && vCurr >= (c.pendingFeedback.dueAtV || 0) && !talkingTo(state, c)) {
          const fb = c.pendingFeedback;
          c.pendingFeedback = null;
          if (state.era > 0) {
            c.trust = IC.State.clamp((c.trust || 40) + (fb.type === 'praise' ? 4 : fb.type === 'real_scam' ? -10 : 0) + (fb.extra ? fb.weightTrust : 0) + (fb.later ? fb.later.trust : 0), 0, 100);
            return;
          }
          const stName = IC.Catalog.WEED_STRAINS[fb.strainId]?.name || 'hierba';
          const qDef = IC.Catalog.WEED_QUALITIES[fb.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
          const gift = fb.extra > 0 ? IC.Stash.nice(fb.extra) : '';
          if (gift) {
            c.trust = IC.State.clamp((c.trust || 40) + fb.weightTrust, 0, 100);
            IC.People.weighed(c, 1);
          }

          if (fb.type === 'gift') {
            const giftMsg = {
              id: `msg_gift_${now}_${c.id}`,
              contactId: c.id,
              sender: c.name,
              roleTag: 'Agradece el detalle',
              kind: 'boss_note',
              text: pick(GIFT.alone(gift)),
              status: 'unread',
              ts: now,
              vMin: vCurr,
              expiresAtV: 0,
            };
            IC.Actions.pushPhoneMessage(state, giftMsg);
            IC.State.addLog(state, `${c.name} ha visto que le echaste ${gift} g de más (+${fb.weightTrust} Confianza).`, 'success', now);
            summary.newPhoneMsg = giftMsg;
          } else if (fb.type === 'praise') {
            // Quien no entiende se entera ahora de lo buena que era
            const extraTrust = (qDef.tier >= 3 ? (fb.wasPremiumPitch ? 8 : 5) : 4) + (fb.later ? fb.later.trust : 0);
            c.trust = IC.State.clamp((c.trust || 40) + extraTrust, 0, 100);
            state.respect += (qDef.tier >= 3 ? 1 : 0) + (fb.later ? fb.later.respect : 0);
            const kId = c.weedKnowledge || 'habitual';
            let praiseTexts = [];
            if (kId === 'novato') {
              praiseTexts =
                qDef.tier >= 3
                  ? [
                      `Ostras, yo no entiendo de porros pero esa ${stName} me dejó sin moverme del sofá toda la tarde jaja. Al final tenías razón con los ${fb.paidNow}€, qué locura.`,
                      `Madre mía, no sé qué lleva esa ${stName} pero nunca había sentido algo así. Ya me fío de ti a muerte.`,
                    ]
                  : [
                      `Ey, muy suave y buena esa ${stName}, me sentó genial. Gracias por no timarme, que yo de esto no entiendo jaja.`,
                      `Oye, me gustó muchísimo lo que me pasaste. Para la próxima te escribo seguro.`,
                    ];
            } else if (kId === 'entendido') {
              praiseTexts =
                qDef.tier >= 3
                  ? [
                      `Hermano, qué aroma, qué resina y qué pegada tenía esa ${stName}... cultivo top de verdad. Valió cada euro de los ${fb.paidNow}€, avísame antes que a nadie cuando entre otra así.`,
                      `Brutal esa ${stName} tío, calidad de club privado. Se nota que sabes elegir género, me fío de tu palabra al 100%.`,
                    ]
                  : [
                      `Buen punto de curado esa ${stName} tío, pega limpio y sabe genial. Mereció la pena los ${fb.paidNow}€.`,
                      `Muy decente esa ${stName} eh, nada de basura prensada. Seguimos haciendo tratos.`,
                    ];
            } else {
              praiseTexts =
                qDef.tier >= 3
                  ? [
                      `Hermano, acabo de probar esa ${stName}... qué absoluta locura. Tenías toda la razón, valió cada euro de los ${fb.paidNow}€. Si vuelves a traer crema así, avísame antes que a nadie.`,
                      `Tío, brutal la ${stName} que me pasaste. La mejor que he fumado en meses. A partir de ahora me fío de ti con los ojos cerrados.`,
                    ]
                  : [
                      `Ey, muy buena esa ${stName} tío, pega genial. Mereció la pena pagarte los ${fb.paidNow}€, seguimos en contacto.`,
                      `Oye, buen género esa ${stName} eh. Se nota que no metes basura, cuenta conmigo para la próxima.`,
                    ];
            }
            // Si la has creado tú, no la ha visto en ningún otro sitio
            if (IC.Breed.isMade(fb.strainId) && Math.random() < 0.6) {
              praiseTexts =
                kId === 'entendido'
                  ? [
                      `A ver, la ${stName}. Llevo años en esto y no la había visto nunca. ¿La has sacado tú? Porque tiene mérito.`,
                      `Le he dado vueltas a la ${stName} y no caigo en de dónde viene. Está muy bien hecha, eh. Guárdame de esa.`,
                    ]
                  : [
                      `Oye, la ${stName} esa... he buscado y no sale en ningún lado. ¿De dónde la sacas? Está buenísima.`,
                      `Les he pasado la ${stName} a dos del curro y ahora me preguntan todos. Solo la tienes tú, ¿no?`,
                      `¿${stName}? No la había oído en la vida. Pues ya no quiero otra.`,
                    ];
            }
            const praiseMsg = {
              id: `msg_praise_${now}_${c.id}`,
              contactId: c.id,
              sender: c.name,
              roleTag: '⭐ Encantado',
              kind: 'boss_note',
              lastOfferedQualityId: fb.qualityId,
              text: pick(praiseTexts) + (gift ? ` ${pick(GIFT.also(gift))}` : ''),
              status: 'unread',
              ts: now,
              vMin: vCurr,
              expiresAtV: 0,
            };
            if (Math.random() < 0.55) {
              praiseMsg.chatLog = [{ from: 'client', text: praiseMsg.text, vMin: vCurr, qualityId: fb.qualityId, pic: { k: 'joint', s: fb.strainId, q: fb.qualityId, g: 1 } }];
            }
            IC.Actions.pushPhoneMessage(state, praiseMsg);
            IC.State.addLog(state, `⭐ ${c.name} alucinó con tu ${stName} (${qDef.name}) (+${extraTrust} Confianza).`, 'success', now);
            summary.newPhoneMsg = praiseMsg;
          } else if (fb.type === 'weak') {
            const lost = (fb.later || { trust: -5 }).trust;
            c.trust = IC.State.clamp((c.trust || 40) + lost, 0, 100);
            IC.People.forget(c, fb.strainId);
            if (c.liked && c.liked.strainId === fb.strainId) c.liked = null;
            const weakMsg = {
              id: `msg_weak_${now}_${c.id}`,
              contactId: c.id,
              sender: c.name,
              roleTag: 'Le ha sabido a poco',
              kind: 'boss_note',
              text: pick(
                lost < -5
                  ? [`La ${stName} es flojita, eh. Por ${fb.paidNow}€ esperaba un poco más.`, `He probado la ${stName} y ni fu ni fa. Para lo que es, la próxima más barata.`]
                  : [`Flojita la ${stName}, pero por ese precio ya me lo imaginaba.`, `La ${stName} sabe a hierba seca, jaja. Barata era, eso sí.`]
              ) + (gift ? ` ${pick(GIFT.also(gift))}` : ''),
              status: 'unread',
              ts: now,
              vMin: vCurr,
              expiresAtV: 0,
            };
            IC.Actions.pushPhoneMessage(state, weakMsg);
            IC.State.addLog(state, `A ${c.name} tu ${stName} le ha sabido a poco (${lost} Confianza).`, 'info', now);
            summary.newPhoneMsg = weakMsg;
          } else if (fb.type === 'real_scam') {
            // Ya no te vuelve a pagar lo mismo por ella, y la próxima vez mirará más
            const lost = fb.missing ? Math.min(-4, (fb.weightTrust || -8) - 1) : -8;
            if (fb.missing) IC.People.weighed(c, -1);
            else {
              IC.People.forget(c, fb.strainId);
              if (c.liked && c.liked.strainId === fb.strainId) c.liked = null;
              c.burnt = (c.burnt || 0) + 1;
            }
            c.trust = IC.State.clamp((c.trust || 40) + lost, 0, 100);
            const refundAmt = Math.max(2, Math.round((fb.paidNow || 10) * (fb.missing ? (fb.missing / (fb.grams + fb.missing)) * 1.3 : 0.25)));
            const dispText = pick(complaint(c.weedKnowledge || 'habitual', fb, stName));
            const disputeMsg = {
              id: `msg_disp_${now}_${c.id}`,
              contactId: c.id,
              sender: c.name,
              roleTag: '😡 Se siente estafado',
              kind: 'client_dispute',
              strainId: fb.strainId,
              qualityId: fb.qualityId,
              paidNow: fb.paidNow,
              refundAmt,
              wasRealScam: true,
              why: fb.why || 'price',
              missing: fb.missing || 0,
              text: dispText,
              // Te manda la prueba
              chatLog: [{ from: 'client', text: dispText, vMin: vCurr, pic: { k: fb.missing ? 'scale' : 'bud', s: fb.strainId, q: fb.qualityId, g: fb.grams || 1 } }],
              status: 'unread',
              ts: now,
              vMin: vCurr,
              expiresAtV: vCurr + ANSWER_IN,
            };
            IC.Actions.pushPhoneMessage(state, disputeMsg);
            IC.State.addLog(
              state,
              `😡 ${c.name} te reclama en el móvil: ${fb.missing ? 'ha pesado la bolsa en casa' : 'no era la hierba que esperaba'} (${lost} Confianza).`,
              'warning',
              now
            );
            summary.newPhoneMsg = disputeMsg;
          }
        }
      });

      // Desbloqueo orgánico de contactos del Círculo Delincuente: solo cuando un contacto normal alcanza ALTA CONFIANZA (70+) te avala!
      const byPirri = state.era === 1; // Con la banda montada, quien te presenta a esa gente es El Pirri
      if (!isOffline && (state.tutorialStep || 0) >= 3 && state.phone.contacts && !(byPirri && !(state.pirri && state.pirri.metV && state.pirri.rel >= 40))) {
        state.phone.underworldContacts = state.phone.underworldContacts || [];
        const known = state.phone.underworldContacts;
        known.forEach((x) => {
          if (typeof x.metV !== 'number') x.metV = vCurr; // Partidas de antes: cuenta desde hoy
        });
        // Presentar a alguien así no es cosa de todos los días: uno cada par de días, a una hora normal, y no siempre la misma persona
        const hour = Math.floor((vCurr % 1440) / 60);
        const calm = hour >= 10 && hour < 22 && known.every((x) => vCurr - x.metV >= VOUCH.gap);
        // Además de sus avales de siempre, 1 de cada 4 clientes conoce a cada pez gordo (fijo según la seed)
        const worldSeed = (state.world && state.world.seed) || '';
        const canVouch = (uwDef, c) =>
          !c.ghosted &&
          !c.blockedByPlayer &&
          (c.trust || 0) >= uwDef.minVouchTrust &&
          (uwDef.vouchedBy.includes(c.id) || (worldSeed && IC.State.hashString(`${worldSeed}|${uwDef.id}|${c.id}`) % 4 === 0)) &&
          !IC.People.grudge(c, vCurr) &&
          !talkingTo(state, c) &&
          !known.some((x) => x.vouchedByName === c.name && vCurr - x.metV < VOUCH.same) &&
          !state.phone.messages.some((m) => m.contactId === c.id && vCurr - (m.vMin || 0) < VOUCH.quiet);
        const waiting = calm ? (IC.Catalog.UNDERWORLD_CONTACTS || []).filter((d) => state.respect >= d.minRespect && !known.some((x) => x.id === d.id)) : [];
        const candidateUw = byPirri ? waiting[0] : waiting.find((d) => state.phone.contacts.some((c) => canVouch(d, c)));
        if (candidateUw) {
          const could = byPirri ? [] : state.phone.contacts.filter((c) => canVouch(candidateUw, c));
          const voucher = could.find((c) => !known.some((x) => x.vouchedByName === c.name)) || could[0];
          known.push({
            metV: vCurr,
            id: candidateUw.id,
            name: candidateUw.name,
            roleTag: candidateUw.roleTag,
            specialty: candidateUw.specialty,
            vouchedByName: byPirri ? IC.PirriData.NAME : voucher.name,
            trust: 40,
            jobsDone: 0,
            cooldownUntilV: vCurr + 18 * 60, // No te escribe al instante: espera al menos 18h-3d virtuales
          });
          if (byPirri) {
            IC.Pirri.vouch(state, candidateUw, summary);
            IC.State.addLog(state, `El Pirri te presenta a ${candidateUw.name}.`, 'success', now);
          } else {
            const vouchMsg = {
              id: `msg_vouch_${now}_${candidateUw.id}`,
              contactId: voucher.id,
              sender: voucher.name,
              roleTag: '🔑 Nuevo contacto serio',
              kind: 'boss_note',
              text: candidateUw.vouchText,
              status: 'unread',
              ts: now,
              vMin: vCurr,
              expiresAtV: 0,
            };
            IC.Actions.pushPhoneMessage(state, vouchMsg);
            IC.State.addLog(state, `🕶 ¡Círculo Delincuente! ${voucher.name} (Conf. ${voucher.trust}) te avaló ante ${candidateUw.name}.`, 'success', now);
            summary.newPhoneMsg = vouchMsg;
          }
        }
      }

      // El tutorial lo lleva el móvil del anfitrión: los invitados empiezan a recibir clientes al terminarlo
      const waitsTutorial = !!IC.Coop && IC.Coop.isActingAsGuest() && (state.tutorialStep || 0) < 3;
      // Si el trato del tutorial se cae, el cliente vuelve a escribir al rato: si no, la partida se queda muda
      const inTutorialSale = state.era === 0 && (state.tutorialStep === 1 || state.tutorialStep === 2);
      if (!isOffline && !waitsTutorial && inTutorialSale && !(state.phone.nextMsgAtV > 0)) {
        const talking = state.phone.messages.some((m) => m.kind === 'client_order' && (m.status === 'unread' || m.status === 'accepted'));
        if (!talking) state.phone.nextMsgAtV = vCurr + 12;
      }
      if (!isOffline && !waitsTutorial && (state.phone.nextMsgAtV || 0) > 0 && vCurr >= state.phone.nextMsgAtV) {
        if (state.era === 0 && state.tutorialStep === 0) {
          state.phone.nextMsgAtV = 0;
        }
        // Tutorial Paso 1: tu primer conocido pregunta por la variedad que te fiaron -> negociación real
        else if (state.era === 0 && state.tutorialStep === 1) {
          const tutC1 = IC.State.getTutorialContact(state, 0);
          const tutLot = (state.street.inventory || [])[0];
          const tutStrainId = tutLot ? tutLot.strainId : 'og_kush';
          const tutLoc1 = IC.Catalog.STREET_LOCATIONS[tutC1.locationId];
          const alreadyFirst = state.phone.messages.some((m) => m.contactId === tutC1.id && (m.status === 'unread' || m.status === 'accepted'));
          if (!alreadyFirst) {
            state.phone.lastClientId = tutC1.id;
            const meetAtV = vCurr + 30;
            const horaStr = IC.State.formatVirtualHM(meetAtV);
            const tutMsg1 = {
              id: `msg_tut_1_${now}`,
              contactId: tutC1.id,
              sender: tutC1.name,
              roleTag: tutC1.relation,
              kind: 'client_order',
              locationId: tutC1.locationId,
              requestedStrainId: tutStrainId,
              requestedGrams: 2,
              clientBudget: 8,
              urgency: 'neutral',
              grams: 2,
              payout: 6,
              heat: 1,
              isReferral: false,
              isTrap: false,
              meetAtV,
              expiresAtV: meetAtV + 90,
              text: `Hola bro, ¿tienes ${IC.Catalog.WEED_STRAINS[tutStrainId].name}? Quería pillar 2g por unos 6–8€ a las ${horaStr} en ${tutLoc1.name} 🌿`,
              status: 'unread',
              ts: now,
              vMin: vCurr,
            };
            IC.Actions.pushPhoneMessage(state, tutMsg1);
            summary.newPhoneMsg = tutMsg1;
          }
          state.phone.nextMsgAtV = 0;
        }
        // Tutorial Paso 2: tu segundo conocido pide algo que no llevas -> ¡puedes ofrecerle otra variedad!
        else if (state.era === 0 && state.tutorialStep === 2) {
          const tutC2 = IC.State.getTutorialContact(state, 1);
          const ownedIds = new Set((state.street.inventory || []).map((l) => l.strainId));
          const tutWish = ((state.street.employers.tuerto || {}).stock || []).map((s) => s.strainId).find((id) => !ownedIds.has(id)) || 'white_widow';
          const alreadySecond = state.phone.messages.some((m) => m.contactId === tutC2.id && (m.status === 'unread' || m.status === 'accepted'));
          const totalG = IC.State.getTotalGrams(state);
          if (!alreadySecond && totalG > 0) {
            const gNeed = Math.min(3, totalG);
            state.phone.lastClientId = tutC2.id;
            const meetAtV = vCurr + 35;
            const horaStr = IC.State.formatVirtualHM(meetAtV);
            const tutMsg2 = {
              id: `msg_tut_2_${now}`,
              contactId: tutC2.id,
              sender: tutC2.name,
              roleTag: tutC2.relation,
              kind: 'client_order',
              locationId: tutC2.locationId,
              requestedStrainId: tutWish,
              requestedGrams: gNeed,
              clientBudget: gNeed * 4,
              urgency: 'urgent',
              grams: gNeed,
              payout: gNeed * 3,
              heat: 2,
              isReferral: false,
              isTrap: false,
              meetAtV,
              expiresAtV: meetAtV + 90,
              text: `Hola! Vaya día llevo, necesito fumar ya a las ${horaStr}. ¿Tienes ${gNeed}g de ${IC.Catalog.WEED_STRAINS[tutWish].name}? Llevo unos ${gNeed * 4}€.`,
              status: 'unread',
              ts: now,
              vMin: vCurr,
            };
            IC.Actions.pushPhoneMessage(state, tutMsg2);
            summary.newPhoneMsg = tutMsg2;
          }
          state.phone.nextMsgAtV = 0;
        } else {
          // Los clientes escriben cuando les hace falta (core/people.js), dejando siempre un respiro entre uno y otro.
          // Recados, trampas y recomendados llevan su propio ritmo: cada 1.5–2.5 horas virtuales.
          // Desde la Era II a los clientes los atiende tu gente: a ti solo te llegan los recados y los socios
          const ownClients = !(state.era > 0);
          const phase = IC.State.getDayPhase(vCurr);
          state.phone.nextMsgAtV = vCurr + 40 + Math.floor(Math.random() * 35);
          const specialTurn = vCurr >= (state.phone.nextSpecialAtV || 0) && !state.phone.callFirst;
          if (specialTurn) {
            state.phone.nextSpecialAtV = vCurr + (phase.id === 'madrugada' ? 180 : phase.id === 'manana' ? 95 : 75) + Math.floor(Math.random() * 40);
          }

          const activeClientMsgs = state.phone.messages.filter(
            // Quien espera a que le avises no ocupa sitio
            (m) => m.kind === 'client_order' && (m.status === 'accepted' || (m.status === 'unread' && !m.promised))
          ).length;

          // Máximo 2 conversaciones a la vez (3 con una agenda grande); de vez en cuando escriben aunque lleves 0g
          const maxTalks = state.phone.contacts.length >= 14 ? 3 : 2;
          const hasGrams = IC.State.getTotalGrams(state) > 0;
          const canSendWhileDry = !hasGrams && activeClientMsgs === 0 && Math.random() < 0.42;
          // En la Era IV la mitad de los avisos son de brokers internacionales
          const brokerTurn = specialTurn && state.era === 3 && !state.phone.flashExportBonus && Math.random() < 0.5;
          if (!brokerTurn && (ownClients ? (hasGrams && activeClientMsgs < maxTalks) || canSendWhileDry : specialTurn)) {
            // Quien tiene algo a medias contigo, o espera que le contestes a una queja, no pide otra vez
            const activeIds = new Set(
              state.phone.messages
                .filter((m) => (m.kind === 'client_order' || m.kind === 'client_dispute') && (m.status === 'unread' || m.status === 'accepted'))
                .map((m) => m.contactId)
            );
            const knownIds = new Set(state.phone.contacts.map((c) => c.id));
            const isGuestPhone = !!IC.Coop && IC.Coop.isActingAsGuest();
            if (IC.Coop) {
              // Nadie recibe a un cliente que ya está tratando con otro jugador ni que ya es de otro
              IC.Coop.getBusyElsewhereIds(state).forEach((id) => activeIds.add(id));
              IC.Coop.getTakenContactIds(state).forEach((id) => knownIds.add(id));
            }
            // Solo te recomienda quien está contento con lo que le pasaste y se fía de ti
            const referrers = state.phone.contacts.filter(
              (c) => !c.ghosted && !c.blockedByPlayer && c.liked && (c.trust || 0) >= 55
            );

            // Quedadas realistas dentro de 30m, 45m o 60m virtuales
            const leadOptions = [30, 45, 60];
            const leadV = leadOptions[Math.floor(Math.random() * leadOptions.length)];
            const meetAtV = vCurr + leadV;
            const horaStr = IC.State.formatVirtualHM(meetAtV);

            const availableReferrals = IC.Catalog.REFERRAL_POOL.filter(
              (r) =>
                !knownIds.has(r.id) &&
                !activeIds.has(r.id) &&
                referrers.length > 0 &&
                state.respect >= r.minRespect
            );

            const roll = specialTurn ? Math.random() : 1;
            let newMsg = null;

            const hasErrand =
              (state.op && state.op.kind === 'errand') ||
              state.phone.messages.some((m) => m.kind === 'side_errand' && (m.status === 'unread' || m.status === 'accepted'));
            const errandReadyV = state.phone.nextErrandAtV || 0;
            const unlockedUw = state.phone.underworldContacts || [];
            const eligibleErrands = (IC.Catalog.SIDE_ERRAND_TEMPLATES || []).filter((e) => {
              const uw = unlockedUw.find((x) => x.id === e.fixerId);
              return uw && vCurr >= (uw.cooldownUntilV || 0) && state.respect >= e.minRespect;
            });

            if (specialTurn && !hasErrand && vCurr >= errandReadyV && eligibleErrands.length > 0 && Math.random() < 0.08) {
              const tpl = eligibleErrands[Math.floor(Math.random() * eligibleErrands.length)];
              const uw = unlockedUw.find((x) => x.id === tpl.fixerId);
              const amt = tpl.minAmt + Math.floor(Math.random() * (tpl.maxAmt - tpl.minAmt + 1));
              const txt = tpl.text.replace('{amt}', amt);
              // Enfriamiento duro global (3 a 4 días virtuales) + por contacto del submundo (4 a 5 días)
              state.phone.nextErrandAtV = vCurr + 3 * 1440 + Math.floor(Math.random() * 1440);
              uw.cooldownUntilV = vCurr + 4 * 1440 + Math.floor(Math.random() * 1440);
              newMsg = {
                id: `msg_errand_${now}_${Math.floor(Math.random() * 9999)}`,
                contactId: uw.id,
                sender: uw.name,
                roleTag: uw.roleTag || '🕶 Círculo Delincuente',
                kind: 'side_errand',
                errandId: tpl.id,
                title: tpl.title,
                itemId: tpl.itemId,
                amount: amt,
                energyCost: tpl.energyCost,
                heatGain: tpl.heatGain,
                baseDanger: tpl.baseDanger,
                text: txt,
                status: 'unread',
                ts: now,
                vMin: vCurr,
                expiresAtV: vCurr + 240,
              };
            } else if (!ownClients) {
              newMsg = null;
            } else if (state.street.dealsDone >= 3 && roll < 0.12 && referrers.length > 0 && !state.phone.messages.some((m) => m.isTrap && m.status === 'unread')) {
              const trapTpl = IC.Catalog.TRAP_TEMPLATES[Math.floor(Math.random() * IC.Catalog.TRAP_TEMPLATES.length)];
              // La trampa siempre cita a alguien de tu agenda: si no, cantaría demasiado
              const fakeRef = referrers.find((c) => c.id === trapTpl.claimedRefId) || referrers[Math.floor(Math.random() * referrers.length)];
              const trap = fakeRef
                ? Object.assign({}, trapTpl, {
                    claimedRefId: fakeRef.id,
                    claimedRefName: fakeRef.name,
                    text: trapTpl.text.replace(IC.State.firstName(trapTpl.claimedRefName), IC.State.firstName(fakeRef.name)),
                  })
                : trapTpl;
              const allStrainIds = Object.keys(IC.Catalog.WEED_STRAINS);
              const trapStrainId = allStrainIds[Math.floor(Math.random() * allStrainIds.length)];
              newMsg = {
                id: `msg_trap_${now}_${Math.floor(Math.random() * 9999)}`,
                contactId: `trap_${now}`,
                sender: trap.sender,
                roleTag: `¿De parte de ${IC.State.firstName(trap.claimedRefName)}?`,
                kind: 'client_order',
                locationId: trap.locationId,
                requestedStrainId: trapStrainId,
                requestedGrams: trap.grams,
                clientBudget: trap.payout,
                urgency: 'urgent',
                grams: trap.grams,
                payout: trap.payout,
                heat: 8,
                isReferral: true,
                isTrap: true,
                hunch: Math.random() < IC.Skills.hunchChance(state.stats.astucia), // Quien es listo nota que algo no cuadra
                referredById: trap.claimedRefId,
                referredByName: trap.claimedRefName,
                meetAtV: vCurr + 30,
                expiresAtV: vCurr + 100,
                text: trap.text,
                status: 'unread',
                ts: now,
                vMin: vCurr,
              };
            } else if (state.street.dealsDone >= 2 && availableReferrals.length > 0 && roll < (isGuestPhone ? 0.55 : 0.36)) {
              const refDef = availableReferrals[Math.floor(Math.random() * availableReferrals.length)];
              const friend =
                referrers.find((c) => c.id === refDef.referredById) || referrers[Math.floor(Math.random() * referrers.length)];
              const ref = Object.assign({}, refDef, { referredById: friend.id, referredByName: friend.name });
              // Pide justo lo que su amigo le recomendó, y sabe lo que le costó
              const reqStrainId = friend.liked.strainId;
              const reqStrain = IC.Catalog.WEED_STRAINS[reqStrainId];
              const life = IC.People.birth(ref, vCurr);
              const plan = IC.People.planOrder(Object.assign({ life }, ref), vCurr, reqStrain.prices.neutra + 2, friend.liked.unitPrice);
              const g = plan.grams;
              const estBudget = plan.budget;
              const friendName = IC.State.firstName(friend.name);
              const uRoll = Math.random();
              const urgency = uRoll < 0.25 ? 'urgent' : uRoll < 0.7 ? 'neutral' : 'patient';
              const refText =
                urgency === 'urgent'
                  ? `Hola, vengo de parte de ${friendName}. Me ha dado a probar la ${reqStrain.name} que le pasaste y necesito ${g}g ya (~${estBudget}€). ¿A las ${horaStr}?`
                  : urgency === 'patient'
                  ? `Hola, me pasó tu contacto ${friendName}. Dice que tu ${reqStrain.name} es de fiar. Sin prisa, quería ${g}g (~${estBudget}€) para las ${horaStr}.`
                  : ref.weedKnowledge === 'novato'
                  ? `Hola, soy colega de ${friendName}. No entiendo mucho de esto, pero quiero lo mismo que le pasaste: ${g}g de ${reqStrain.name} (~${estBudget}€) a las ${horaStr}.`
                  : `Hola, vengo de parte de ${friendName}. No para de hablar de la ${reqStrain.name} que le vendiste. ¿Me pasas ${g}g? Pensaba gastar unos ${estBudget}€ a las ${horaStr}.`;
              newMsg = {
                id: `msg_ref_${now}_${Math.floor(Math.random() * 9999)}`,
                contactId: ref.id,
                referralDefId: ref.id,
                life,
                sender: ref.name,
                roleTag: `De parte de ${IC.State.firstName(ref.referredByName)}`,
                kind: 'client_order',
                locationId: ref.locationId,
                requestedStrainId: reqStrainId,
                requestedGrams: g,
                clientBudget: estBudget,
                urgency,
                grams: g,
                payout: estBudget,
                heat: ref.heat,
                isReferral: true,
                isTrap: false,
                referredById: ref.referredById,
                referredByName: ref.referredByName,
                meetAtV,
                expiresAtV: meetAtV + 75,
                text: refText,
                status: 'unread',
                ts: now,
                vMin: vCurr,
              };
            } else {
              // Escribe quien lo necesita: se le acaba, tiene dinero y es su hora
              const cli = IC.People.pickBuyer(state, vCurr, (x) => !activeIds.has(x.id));
              if (cli) {
                const cliK = (IC.Catalog.WEED_KNOWLEDGE_META && IC.Catalog.WEED_KNOWLEDGE_META[cli.weedKnowledge]) || { anyChance: 0.45 };
                // Si quedó contento, casi siempre vuelve a por lo mismo
                const liked = cli.liked && IC.Catalog.WEED_STRAINS[cli.liked.strainId] && Math.random() < 0.8 ? cli.liked : null;
                const isCasualAny = !liked && Math.random() < cliK.anyChance;
                const allStrainIds = Object.keys(IC.Catalog.WEED_STRAINS);
                const mSet = new Set((state.street.inventory || []).map((l) => l.strainId));
                IC.Supplier.list(state).forEach((ed) => {
                  if (state.respect >= ed.minRespect) {
                    (state.street.employers[ed.id].stock || []).forEach((s) => {
                      if (s.stockGrams > 0) mSet.add(s.strainId);
                    });
                  }
                });
                // Las que has creado tú solo las pide quien las ha probado o ha oído hablar de ellas. Las famosas, aunque hoy no lleves
                const mPool = Array.from(mSet).filter((id) => IC.Catalog.WEED_STRAINS[id] && !IC.Breed.isMade(id)).concat(IC.Breed.wanted(state, cli, mSet));
                const reqStrainId = liked
                  ? liked.strainId
                  : isCasualAny
                  ? 'any'
                  : mPool.length > 0 && Math.random() < 0.65
                  ? mPool[Math.floor(Math.random() * mPool.length)]
                  : allStrainIds[Math.floor(Math.random() * allStrainIds.length)];
                const reqStrain = isCasualAny ? null : IC.Catalog.WEED_STRAINS[reqStrainId];
                const budgetPerG = isCasualAny
                  ? 4 + (state.respect >= 15 ? 2 : 1)
                  : reqStrain.prices.neutra + (state.respect >= 15 ? 3 : 1);
                const knows = IC.People.paidFor(cli, reqStrainId);
                const plan = IC.People.planOrder(cli, vCurr, budgetPerG, liked && liked.unitPrice, knows && knows.unit);
                // Alguno con dinero de sobra te dirá en persona que no lo lleva todo, a ver si cuela
                const shortOffer = plan.grams >= 2 && !plan.tight && Math.random() < 0.08 ? Math.max(3, Math.round(plan.budget * 0.78)) : 0;
                state.phone.lastClientId = cli.id;
                newMsg = {
                  id: `msg_cli_${now}_${Math.floor(Math.random() * 9999)}`,
                  contactId: cli.id,
                  sender: cli.name,
                  roleTag: cli.relation,
                  kind: 'client_order',
                  locationId: cli.locationId,
                  requestedStrainId: reqStrainId,
                  requestedGrams: plan.grams,
                  clientBudget: plan.budget,
                  urgency: plan.urgent ? 'urgent' : Math.random() < 0.6 ? 'neutral' : 'patient',
                  grams: plan.grams,
                  payout: plan.budget,
                  shortOffer,
                  heat: cli.heat,
                  isReferral: false,
                  isTrap: false,
                  meetAtV,
                  expiresAtV: meetAtV + 75,
                  text: IC.People.orderText(cli, plan, reqStrain && reqStrain.name, !!liked, horaStr, vCurr),
                  status: 'unread',
                  ts: now,
                  vMin: vCurr,
                };
                // Si repite la que le gustó, a veces te manda la foto que le hizo
                if (liked && Math.random() < 0.35) {
                  newMsg.chatLog = [{ from: 'client', text: newMsg.text, vMin: vCurr, pic: { k: 'bud', s: liked.strainId, q: liked.qualityId || 'buena', g: 1 } }];
                }
              } else {
                // Nadie necesita nada ahora mismo: se vuelve a mirar en un rato
                state.phone.nextMsgAtV = vCurr + 15 + Math.floor(Math.random() * 15);
              }
            }
            if (newMsg) {
              IC.Actions.pushPhoneMessage(state, newMsg);
              summary.newPhoneMsg = newMsg;
            }
          } else if (state.era === 3 && specialTurn && !state.phone.flashExportBonus) {
            const activeBroker = state.phone.messages.some(
              (m) => m.kind === 'broker_flash' && m.status === 'unread'
            );
            if (!activeBroker) {
              const dest =
                IC.Catalog.EXPORT_DESTINATIONS[
                  Math.floor(Math.random() * IC.Catalog.EXPORT_DESTINATIONS.length)
                ];
              const newMsg = {
                id: `msg_brk_${now}_${Math.floor(Math.random() * 9999)}`,
                sender: `Socio en ${dest.name.split(' (')[0]}`,
                roleTag: 'Broker Global',
                kind: 'broker_flash',
                destId: dest.id,
                destName: dest.name,
                bonusPct: 25,
                text: `Urgente Patrón: la calle está seca en ${dest.name}. Si mandas un envío en los próximos 10 min pagamos +25% extra.`,
                status: 'unread',
                ts: now,
                vMin: vCurr,
                expiresAtV: vCurr + 120,
              };
              IC.Actions.pushPhoneMessage(state, newMsg);
              summary.newPhoneMsg = newMsg;
            }
          }
        }
      }
    }

    // 1. Regeneración de Energía: +1 cada 3 minutos (180s)
    if (now > state.lastEnergyTs) {
      const ticks = Math.floor((now - state.lastEnergyTs) / 180);
      if (ticks > 0) {
        const before = state.energy;
        state.energy = IC.State.clamp(state.energy + ticks, 0, 100);
        summary.energyGained = state.energy - before;
        state.lastEnergyTs += ticks * 180;
      }
    }

    // 2. Ingresos Tapadera, Producción de Toneladas y bajada pasiva de Calor (cada minuto)
    if (now > state.lastHourlyTs) {
      const minutes = Math.floor((now - state.lastHourlyTs) / 60);
      if (minutes > 0) {
        const hoursFloat = minutes / 60;

        // Caja fuerte Tapadera
        const cap = IC.State.getVaultCap(state);
        if (cap > 0) {
          const perHour = IC.State.getTapaderaHourlyIncome(state, now);
          const room = Math.max(0, cap - state.buildings.tapaderaVault);
          const earned = Math.min(room, perHour * hoursFloat);
          if (earned > 0) {
            state.buildings.tapaderaVault = Math.min(cap, state.buildings.tapaderaVault + earned);
            summary.vaultAdded = earned;
          }
        }

        // Producción pasiva de toneladas en Era 1+
        const tonsPerHour = IC.State.getHourlyTonsProduction(state);
        if (tonsPerHour > 0) {
          const produced = Number((tonsPerHour * hoursFloat).toFixed(3));
          if (produced > 0) {
            state.exports.tonsStock = Number((state.exports.tonsStock + produced).toFixed(2));
            if (state.era > 2) summary.tonsProduced = Number(produced.toFixed(2));
          }
        }

        // Bajada de Calor Policial
        const heatPerHour = IC.State.getHourlyHeatReduction(state, now);
        const heatDrop = heatPerHour * hoursFloat;
        if (heatDrop > 0 && state.heat > 0) {
          const beforeH = state.heat;
          state.heat = IC.State.clamp(Number((state.heat - heatDrop).toFixed(2)), 0, 100);
          summary.heatReduced = Number((beforeH - state.heat).toFixed(1));
        }

        state.lastHourlyTs += minutes * 60;
      }
    }

    // 3. Obras terminadas
    if (state.buildings.upgrading && now >= state.buildings.upgrading.endsAt) {
      const task = state.buildings.upgrading;
      state.buildings[task.buildingId] = task.targetLevel;
      state.buildings.upgrading = null;
      const bName = IC.Rooms.buildingName(state, task.buildingId);
      summary.buildingCompleted = `${bName}, nivel ${task.targetLevel}`;
      IC.State.addLog(state, `Obra terminada: ${bName} ya es de nivel ${task.targetLevel}.`, 'success', now);
      if (IC.Actions.checkEraAdvancement(state, now)) summary.eraUp = true;
    }

    // 5. Llegada de Envíos Internacionales (Avionetas, Lanchas, Contenedores, Narcosubmarinos)
    if (state.exports && state.exports.activeShipments.length > 0) {
      const remaining = [];
      for (const shp of state.exports.activeShipments) {
        if (now < shp.endsAt) {
          remaining.push(shp);
          continue;
        }
        const v = IC.Catalog.EXPORT_VEHICLES.find((x) => x.id === shp.vehicleId);
        const d = IC.Catalog.EXPORT_DESTINATIONS.find((x) => x.id === shp.destId);
        const intercepted = !state.pendingEvent && Math.random() < shp.risk;

        if (intercepted) {
          state.pendingEvent = {
            eventId: 'intercepcion_envio',
            baseReward: 0,
            baseHeat: shp.heatOnArrive,
            jobTitle: `${v ? v.name : 'Envío'} (${shp.tons} t → ${d ? d.name : 'Destino'})`,
            exportShipment: shp,
          };
          summary.jobReady = `¡Alerta Radar: ${d ? d.name : 'Exportación'}!`;
          IC.State.addLog(
            state,
            `🚨 ¡RADAR EN RUTA! Tu envío de ${shp.tons} t hacia ${d ? d.name : ''} ha sido detectado. ¡Toma una decisión!`,
            'danger',
            now
          );
        } else {
          IC.Books.move(state, 'negocios', shp.payout);
          state.respect += Math.max(8, Math.round(shp.tons * 6));
          state.heat = IC.State.clamp(state.heat + shp.heatOnArrive, 0, 100);
          state.exports.totalTonsExported = Number((state.exports.totalTonsExported + shp.tons).toFixed(2));
          state.exports.totalExportRevenue += shp.payout;
          summary.exportsCompleted += 1;
          summary.exportsCash += shp.payout;
          IC.State.addLog(
            state,
            `${v ? v.icon : '✈'} ¡EXPORTACIÓN ENTREGADA en ${d ? d.name : ''}! ${shp.tons} t vendidas por +${shp.payout.toLocaleString('es-ES')}€.`,
            'success',
            now
          );
        }
      }
      state.exports.activeShipments = remaining;
    }

    // 5b. Llegada de Entregas Camufladas por la Ciudad (Era II+)
    if (Array.isArray(state.cityDeliveries) && state.cityDeliveries.length > 0) {
      const remDel = [];
      for (const del of state.cityDeliveries) {
        if (now < del.endsAt) {
          remDel.push(del);
          continue;
        }
        const stopped = Math.random() < (del.risk || 0.15);
        if (stopped) {
          const salvaged = Math.round(del.payout * 0.65);
          IC.Books.move(state, 'repartos', salvaged);
          state.heat = IC.State.clamp(state.heat + 12, 0, 100);
          state.respect += 2;
          summary.cityDeliveriesCompleted += 1;
          summary.cityDeliveriesCash += salvaged;
          IC.State.addLog(
            state,
            `🚨 Control en ${del.districtName} durante "${del.methodName}": sobornas sobre la marcha y salvas ${salvaged.toLocaleString('es-ES')}€ (+12% Calor).`,
            'warning',
            now
          );
        } else {
          IC.Books.move(state, 'repartos', del.payout);
          state.respect += 5;
          state.heat = IC.State.clamp(state.heat + 3, 0, 100);
          summary.cityDeliveriesCompleted += 1;
          summary.cityDeliveriesCash += del.payout;
          IC.State.addLog(
            state,
            `${del.methodIcon} ¡Entrega camuflada limpia en ${del.districtName}! ${del.amountText} de ${del.itemName} colocados por +${del.payout.toLocaleString('es-ES')}€.`,
            'success',
            now
          );
        }
      }
      state.cityDeliveries = remDel;
    }

    // 6. Caducidad de sobornos policiales
    IC.Catalog.POLICE_CONTACTS.forEach((contact) => {
      const key = `${contact.id}Until`;
      if (state.police[key] > 0 && now >= state.police[key]) {
        state.police[key] = 0;
        state.heat = IC.State.clamp(state.heat + 15, 0, 100);
        summary.bribesExpired.push(contact.name);
        IC.State.addLog(state, `¡SOBORNO CADUCADO! ${contact.name} rompe contacto (+15% Calor).`, 'danger', now);
      }
    });

    if (state.police.activeEffects.precintar && now >= state.police.activeEffects.precintar.endsAt) {
      state.police.activeEffects.precintar = null;
    }
    if (state.police.activeEffects.orden_captura && now >= state.police.activeEffects.orden_captura.endsAt) {
      state.police.activeEffects.orden_captura = null;
    }

    // 7. Repartos de partidas antiguas que aún estaban en camino: acaban, se cobran y no vuelven a salir
    state.henchmen.forEach((h) => {
      if (!h.activeRoute || now < h.activeRoute.endsAt) return;
      const done = h.activeRoute;
      h.activeRoute = null;
      IC.Books.move(state, 'repartos', done.reward);
      state.respect += 2;
      if (done.tons) state.exports.tonsStock = Number((state.exports.tonsStock + done.tons).toFixed(2));
      state.heat = IC.State.clamp(state.heat + done.heat, 0, 100);
      summary.routesCompleted += 1;
      summary.routesCash += done.reward;
      IC.State.addLog(state, `${h.name} terminó su reparto: +${done.reward.toLocaleString('es-ES')} €.`, 'success', done.endsAt);
    });

    // 7b. Bolsas de partidas antiguas que no cabían en el almacén: quien las tenía las acaba de vender
    const lastWSV = typeof state.lastWorkerSalesV === 'number' ? state.lastWorkerSalesV : vCurr;
    const deltaVWorkers = Math.max(0, vCurr - lastWSV);
    if (deltaVWorkers > 0 && Array.isArray(state.henchmen) && state.henchmen.length > 0) {
      const streetMins = IC.Crew.workMins(lastWSV, vCurr);
      state.henchmen.forEach((h) => {
        if (!h.stash || h.stash.grams <= 0 || !IC.Crew.isFree(h) || h.guard || streetMins <= 0) return;
        const prof = IC.State.getHenchmanSalesProfile(h);
        const soldFloat = (prof.gramsPerVHour / 60) * streetMins + (h.sellProgress || 0);
        const soldGrams = Math.min(h.stash.grams, Math.floor(soldFloat));
        h.sellProgress = soldFloat - soldGrams;

        if (soldGrams > 0) {
          const basePpg = IC.Catalog.getStreetPricePerGram(h.stash.strainId, h.stash.qualityId);
          const gross = soldGrams * basePpg * prof.priceMult;
          const net = Math.round(gross * (1 - prof.skimRate - ((h.life && h.life.cut) || 0) / 100) * 100) / 100;
          const prevHundreds = Math.floor((h.totalSoldGrams || 0) / 100);

          h.stash.grams -= soldGrams;
          h.pendingCash = (h.pendingCash || 0) + net;
          h.totalSoldGrams = (h.totalSoldGrams || 0) + soldGrams;
          h.totalEarned = (h.totalEarned || 0) + net;
          summary.workerSalesGrams += soldGrams;
          summary.workerSalesCash += net;

          const newHundreds = Math.floor(h.totalSoldGrams / 100);
          if (newHundreds > prevHundreds) state.respect += newHundreds - prevHundreds;

          if (h.stash.grams <= 0) {
            const stN = IC.Catalog.WEED_STRAINS[h.stash.strainId]?.name || 'mercancía';
            h.stash = null;
            h.sellProgress = 0;
            IC.State.addLog(
              state,
              `${h.name} ha vendido todo lo que tenía de ${stN}. Te guarda ${Math.floor(h.pendingCash).toLocaleString('es-ES')} €.`,
              'success',
              now
            );
          }
        }
        IC.Crew.onSales(state, h, streetMins / 60, summary);
      });
    }
    state.lastWorkerSalesV = vCurr;

    // 8. La vida de tu gente: lo que piden, sus líos y sus traiciones
    IC.Books.as(state, 'gente', () => IC.Crew.tick(state, isOffline, summary));

    // 9. La guerra por los barrios: ataques, mensajes de los jefes e impuestos de cada día (Era 2+)
    IC.Books.as(state, 'guerra', () => IC.War.tick(state, isOffline, summary));

    if (IC.Actions.checkEraAdvancement(state, now)) summary.eraUp = true;

    const raid = IC.Books.as(state, 'policia', () => IC.Actions.checkAndTriggerRaid(state, now));
    if (raid) summary.raidTriggered = raid;

    IC.Books.sweep(state);
    if (lockedV !== null) state.worldMinutes = lockedV;
    state.lastTickTs = now;
    return summary;
  }

  IC.Tick = {
    processTick,
  };
})(window);
