// Imperio Criminal — core/chat.js
// El tira y afloja de las conversaciones: a veces el cliente no se conforma con tu respuesta y pregunta algo.
// Mientras hay una pregunta suya en el aire, msg.ask = { kind, n } y el móvil enseña las respuestas posibles.
//   Antes de cerrar trato: other (¿no tienes otra cosa?), later (¿y más tarde?), price (¿me lo bajas?), credit (¿me fías?),
//                          howmuch (ha elegido en la foto de todo y pregunta a cuánto está)
//                          stood (no fuiste a la última cita: primero te lo echa en cara)
//   Con la cita ya hecha:  hour (¿puede ser más tarde?), extra (¿me echas uno más?), good (¿está buena?), life (¿qué tal?)
// Una línea del chat puede llevar foto: line.pic = { k: bud | scale | joint | menu, ... } (la pinta ui/media.js)

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const MAX_ASKS = 2; // Más de dos preguntas antes de cerrar ya es un interrogatorio
  const AFTER_DEAL = ['hour', 'extra', 'good', 'life'];

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  // Sin repetir algo que ya haya dicho en esta charla
  const pickNew = (msg, arr) => {
    const unsaid = arr.filter((t) => !(msg.chatLog || []).some((l) => l.text === t));
    return pick(unsaid.length ? unsaid : arr);
  };
  const clamp = (n, a, b) => IC.State.clamp(n, a, b);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const strain = (id) => IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' };
  const contactOf = (state, msg) => (state.phone.contacts || []).find((c) => c.id === msg.contactId);
  const inTutorial = (state) => (state.tutorialStep || 0) < 3;
  const lotOf = (state, o) => (state.street.inventory || []).find((l) => l.strainId === o.strainId && l.qualityId === o.qualityId);
  // msg.picked: la que ha elegido él en la foto de todo lo que llevas
  const wantsSpecific = (msg) => !!msg.picked || (!msg.isOutgoing && !!msg.requestedStrainId && msg.requestedStrainId !== 'any');

  function log(msg, v) {
    if (!msg.chatLog) msg.chatLog = msg.isOutgoing ? [] : [{ from: 'client', text: msg.text, vMin: msg.vMin || v }];
    return msg.chatLog;
  }
  function say(msg, from, text, v, pic) {
    const line = Object.assign({ from, text, vMin: v }, pic ? { pic } : null);
    log(msg, v).push(line);
    return line;
  }

  function ask(msg, kind, text, v) {
    msg.asks = (msg.asks || 0) + 1;
    msg.ask = { kind, n: msg.asks };
    say(msg, 'client', text, v);
    return true;
  }

  function addTrust(contact, n) {
    if (contact) contact.trust = clamp((contact.trust || 40) + n, 0, 100);
  }

  // --- CERRAR LA CONVERSACIÓN ---
  function seal(msg, o, life) {
    msg.agreed = { strainId: o.strainId, qualityId: o.qualityId, grams: o.grams, price: o.price, pitchedAsPremium: !!o.pitchedAsPremium };
    msg.grams = o.grams;
    msg.payout = o.price;
    const owes = !!life && life.pays === 'owe';
    if (owes) {
      msg.shortOffer = Math.max(2, life.wallet);
      msg.brokeForReal = true;
    } else if (msg.shortOffer > 0) {
      msg.shortOffer = o.price >= 6 ? Math.max(2, Math.min(o.price - 2, Math.round(o.price * 0.8))) : 0;
    }
    msg.counterOffer = null;
    msg.ask = null;
    msg.status = 'accepted';
    return owes;
  }

  function drop(state, msg, v, coolMins) {
    msg.status = 'declined';
    msg.counterOffer = null;
    msg.ask = null;
    const c = contactOf(state, msg);
    if (!c) return;
    if (msg.isOutgoing) c.cooldownUntilV = Math.max(c.cooldownUntilV || 0, v + (coolMins || 120));
    else IC.People.onMissed(c, v);
  }

  // --- ESPERARTE ---
  // Si te compromete a avisarle, aguanta unas horas: te da tiempo a ir a por género
  function waitUntil(state, msg, v) {
    const who = IC.People.personOf(state, msg);
    if (!who || msg.promised || msg.isOutgoing || inTutorial(state) || (who.trust || 25) < 30) return 0;
    const at = Math.ceil((v + 180) / 15) * 15;
    return IC.People.isAwake(who, at) ? at : 0;
  }

  // Al que te espera le vale en cuanto lo tengas, no hace falta apurar la hora.
  // Y si hablando se os ha pasado la hora que dijisteis, se queda para dentro de un rato
  const five = (v) => Math.ceil(v / 5) * 5;
  function meetAt(msg, v) {
    const at = msg.meetAtV || five(v + 30);
    if (msg.promised) return Math.min(at, five(v + 30));
    return at < v + 10 ? five(v + 20) : at;
  }

  // Deja apuntada la hora a la que quedáis de verdad
  function setMeet(msg, v) {
    const at = meetAt(msg, v);
    if (at === msg.meetAtV && !msg.promised) return;
    msg.meetAtV = at;
    msg.expiresAtV = at + 75;
  }

  // --- LE DEJASTE ESPERANDO: antes de hablar de negocios, te lo echa en cara ---
  function peace(state, c) {
    const labia = IC.State.getEffectiveStats(state).labia;
    const again = (c.stood.n - 1) * 0.2;
    const trust = c.trust || 25;
    return { sorry: clamp(0.5 + trust * 0.004 + (labia - 3) * 0.04 - again, 0.15, 0.95), excuse: clamp(0.2 + trust * 0.002 + (labia - 3) * 0.07 - again, 0.05, 0.85) };
  }

  // Le escribes como si nada. Devuelve true si no entra en lo que le propones hasta que le contestes.
  // then: lo que le habías mandado, para retomarlo después: { kind: 'menu' } o { kind: 'offer', ... }
  function sulk(state, msg, life, v, then) {
    const c = contactOf(state, msg);
    const sore = msg.isOutgoing && !msg.isTrap ? IC.People.grudge(c, v) : null;
    if (!sore || !sore.open) return false;
    const where = (IC.Catalog.STREET_LOCATIONS[sore.loc] || { name: 'la calle' }).name;
    const days = IC.State.getVirtualDay(v) - IC.State.getVirtualDay(sore.at);
    const when = days <= 0 ? `A las ${hm(sore.at)}` : days === 1 ? `Ayer a las ${hm(sore.at)}` : 'El otro día';
    if (life && life.block) {
      say(msg, 'client', life.block === 'servido' ? `${when} te estuve esperando en ${where} y no viniste. Ya pillé por otro lado, voy servido.` : `${when} te estuve esperando en ${where} y no viniste. Y hoy tampoco puedo.`, v);
      drop(state, msg, v, 180);
      return true;
    }
    ask(msg, 'stood', pick([`¿Ahora me escribes? ${when} te estuve esperando en ${where} y no viniste.`, `Anda, si das señales de vida. ${when} estuve en ${where} más de una hora, esperándote.`]), v);
    msg.asks -= 1; // No es de las que cansan
    msg.then = then;
    return true;
  }

  function makeUp(state, msg, c, choice, v) {
    const s = c.stood;
    const won = choice === 'gift' || Math.random() < peace(state, c)[choice];
    const where = (IC.Catalog.STREET_LOCATIONS[s.loc] || { name: 'la calle' }).name;
    say(msg, 'me', { sorry: 'Perdona, de verdad. Se me complicó la cosa y no pude ni avisarte.', gift: 'Tienes razón. En la próxima te pongo un gramo de más y en paz.', excuse: `Pero si fui a ${where} y no te vi. ¿Seguro que estabas?` }[choice], v);
    say(
      msg,
      'client',
      pick(
        {
          sorry: won ? ['Venga, va. Pero la próxima avisa, que me tuviste ahí como una farola.', 'Vale, a cualquiera le pasa. No me lo hagas otra vez.'] : ['Ya. Siempre se complica algo.', 'Con un mensaje me habría valido. En fin.'],
          gift: ['Mira, así sí se piden disculpas. Olvidado.', 'Eso ya me gusta más. Hecho.'],
          excuse: won ? ['¿En serio? Pues no sé cómo no te vi. Bueno, olvidado.', 'Igual estaba en la otra esquina... Va, no pasa nada.'] : ['Más de una hora estuve allí y no apareciste. Encima no me mientas.', `Mentira. No me moví de ${where} en todo el rato.`],
        }[choice]
      ),
      v
    );
    msg.ask = null;
    Object.assign(s, { open: false, ok: won, gift: choice === 'gift' ? 1 : s.gift || 0 });
    addTrust(c, won ? (choice === 'excuse' ? 5 : 3) : choice === 'excuse' ? -5 : 0);
    IC.Skills.practice(state, 'labia', 0.06);
    if (msg.status !== 'unread') return {};
    // Seguís por donde ibais
    const then = msg.then || {};
    msg.then = null;
    if (choice === 'excuse' && !won) {
      drop(state, msg, v, 240);
      return {};
    }
    if (then.kind === 'menu') return answerMenu(state, msg, v, '');
    if (then.kind !== 'offer') return {};
    msg.resume = true; // Lo que le ofreciste ya está escrito
    const res = IC.Actions.submitChatOffer(state, msg.id, then.strainId, then.qualityId, then.grams, then.price, null, then.pitchTone, then.shortMode, then.photo);
    msg.resume = false;
    return res.ok ? res : {};
  }

  // --- LE DICES QUE NO ---
  function myNo(msg, prev) {
    if (prev === 'other') return pick(['Qué va, no llevo nada más ahora mismo.', 'Nada más, de verdad. Me has pillado seco.']);
    if (prev === 'later') return pick(['Hoy ya no creo que me entre nada, no te quiero hacer esperar.', 'No te lo puedo asegurar, mejor no me esperes.']);
    if (prev === 'price') return pick(['No puedo bajártelo más. Lo dejamos para otro día.', 'Menos de eso no puedo, lo siento.']);
    if (prev === 'credit') return pick(['Esta vez no te puedo fiar, lo siento.', 'Ahora no puedo ir fiando, tío. Otro día.']);
    if (prev === 'stood') return 'Ya hablamos en otro momento.';
    if (prev === 'howmuch') return pick(['Ahora que lo miro, esa la tengo apalabrada. Otro día.', 'Esa al final no la puedo soltar. Otro día hablamos.']);
    if (msg.rounds > 0) return pick(['Pues entonces lo dejamos. Otro día será.', 'Nada, así no me sale. Lo dejamos.']);
    if (msg.promised) return 'Al final no me ha entrado nada. Perdona por la espera.';
    return wantsSpecific(msg)
      ? `Lo siento, ahora mismo no tengo ${strain(msg.requestedStrainId).name}. Ya te aviso cuando traiga.`
      : 'Ahora mismo no tengo nada encima, estoy seco. Otro día hablamos.';
  }

  function goodbye(msg, prev) {
    if (prev === 'stood') return pick(['Ya. Pues nada.', 'Vale, tú mismo.']);
    if (prev === 'credit') return pick(['Vale, vale. Lo entiendo.', 'Bueno, tenía que intentarlo. Ya te escribo cuando cobre.']);
    if (prev === 'price' || msg.rounds > 0) return pick(['Vale, como quieras. Otro día.', 'Pues nada, miro por ahí. Hablamos.']);
    if (msg.promised) return pick(['Bueno, al menos avisas.', 'Vaya... vale, gracias por decírmelo.']);
    if (msg.urgency === 'urgent') return pick(['Vaya faena, me urgía... bueno, ya buscaré por otro lado.', 'Pues nada, a buscarme la vida.']);
    return pick(['Sin problema, ya me dices otro día.', 'Bueno, otra vez será. Avísame cuando tengas.', 'Vale, sin rollo. Hablamos.']);
  }

  // ¿Se conforma o insiste? Devuelve true si la conversación sigue
  function insist(state, msg, prev, v) {
    if (msg.isTrap || msg.isOutgoing || msg.rounds > 0 || (msg.asks || 0) >= MAX_ASKS) return false;
    const who = IC.People.personOf(state, msg);
    const trust = (who && who.trust) || 25;
    const tut = inTutorial(state);
    const hasOther = (state.street.inventory || []).some((l) => l.grams > 0 && l.strainId !== msg.requestedStrainId);

    if (!prev && !msg.promised && wantsSpecific(msg)) {
      const p = tut ? (hasOther ? 1 : 0) : 0.6 + (msg.urgency === 'urgent' ? 0.25 : msg.urgency === 'patient' ? -0.2 : 0) + (trust >= 70 ? 0.1 : 0);
      if (Math.random() < p) {
        msg.askedOther = true;
        const lin = (IC.Catalog.WEED_LINEAGES[strain(msg.requestedStrainId).lineage] || {}).short;
        return ask(
          msg,
          'other',
          msg.urgency === 'urgent'
            ? pick(['Uf, que me urge... ¿no llevas nada más? Me vale lo que sea.', 'Pfff, ¿y qué tienes entonces? Lo necesito para hoy.'])
            : trust >= 50
            ? pick([
                'Pfff... ¿¿y no tienes otra cosa??',
                'Jo, qué faena. ¿Y otra variedad que lleves encima?',
                'Buah, me dejas colgado. ¿Qué tienes entonces?',
                lin ? `No me digas eso 😩 ¿Y otra ${lin.toLowerCase()} que se le parezca?` : 'No me digas eso 😩 ¿Y algo parecido?',
              ])
            : pick(['Vaya. ¿Y otra cosa no tienes?', '¿Nada? ¿Ni otra variedad?']),
          v
        );
      }
    }

    const at = prev === 'later' ? 0 : waitUntil(state, msg, v);
    if (at && Math.random() < (prev ? 0.4 : 0.5) - (msg.urgency === 'urgent' ? 0.2 : 0)) {
      return ask(
        msg,
        'later',
        prev
          ? pick([`¿Nada de nada? ¿Y luego, sobre las ${hm(at)}?`, `Bueno... ¿y si me espero hasta las ${hm(at)}?`])
          : pick([`¿Y para más tarde? Puedo esperar hasta las ${hm(at)}.`, `¿Y cuándo te entra algo? Si es antes de las ${hm(at)}, me espero.`]),
        v
      );
    }
    return false;
  }

  // Tu «no»: o insiste, o se despide
  function decline(state, msg, v) {
    const prev = msg.ask ? msg.ask.kind : '';
    say(msg, 'me', myNo(msg, prev), v);
    if (!prev && !msg.rounds && wantsSpecific(msg)) msg.denied = true;
    msg.ask = null;
    msg.counterOffer = null;
    if (insist(state, msg, prev, v)) return { more: true };
    if (!msg.isTrap) say(msg, 'client', goodbye(msg, prev), v);
    drop(state, msg, v);
    return { more: false };
  }

  // --- LO QUE YA TE HA DICHO QUE NO ---
  // msg.no[variedad] = lo más barato (€/g) a lo que te la ha rechazado. Va por el nombre: la calidad solo la sabes tú
  function saidNo(msg, strainId) {
    if (msg.no && Object.prototype.hasOwnProperty.call(msg.no, strainId)) return { unit: msg.no[strainId] };
    // Charlas empezadas antes de apuntarse esto: lo último que le ofreciste sigue sin quererlo
    const last = msg.lastOffer;
    return msg.rounds > 0 && !msg.counterOffer && msg.status === 'unread' && last && last.strainId === strainId ? { unit: last.price / last.grams } : null;
  }
  function noteNo(msg, o) {
    const was = saidNo(Object.assign({}, msg, { lastOffer: null }), o.strainId);
    msg.no = Object.assign({}, msg.no, { [o.strainId]: Math.min(was ? was.unit : Infinity, o.price / o.grams) });
  }

  // Para él es la misma si se llama igual, a no ser que entienda y le enseñes en foto que es otra
  const sameDeal = (msg, was, o) => !!was && !!o && was.strainId === o.strainId && (was.qualityId === o.qualityId || !(o.photo || knowsLot(msg, o)));
  // Te ha pedido que se lo bajes y se lo repites tal cual: es plantarse
  const isFirm = (msg, o) => {
    const last = msg.lastOffer;
    return !!msg.ask && msg.ask.kind === 'price' && sameDeal(msg, last, o) && last.grams === o.grams && last.price === o.price;
  };

  // Insistir con lo que ya te ha rechazado. Con lo mismo no cambia de idea: cuenta lo que se lo mejores
  const REAL_CUT = 0.25; // Con esta rebaja se lo piensa como si fuera la primera vez
  function afterNo(state, msg, o, raw) {
    const no = saidNo(msg, o.strainId);
    if (!no) return null;
    const unit = o.price / o.grams;
    const shows = o.photo && !hasSeen(msg, o) && tierOf(o.qualityId) >= 2 ? 0.35 : 0; // Verla en foto también cuenta
    const better = clamp((1 - unit / no.unit) / REAL_CUT + shows, 0, 1) * (raw / 100);
    if (msg.ask && msg.ask.kind === 'price' && sameDeal(msg, lastOffer(msg), o)) {
      if (unit > no.unit * 1.01) return { score: 0, reason: 'Se lo estás poniendo más caro que antes', again: true };
      const firm = firmChance(state, msg);
      return { score: (firm + (1 - firm) * better) * 100, reason: unit < no.unit * 0.99 ? 'Te ha pedido una rebaja y se la haces' : 'Te plantas en tu precio' };
    }
    return better > 0.02 ? { score: better * 100, reason: 'Le mejoras lo que te rechazó' } : { score: 0, reason: 'A eso ya te ha dicho que no', again: true };
  }

  // Le vuelves a ofrecer lo mismo. Devuelve true si aún quiere ver otra cosa
  function stillNo(state, msg, offer, prev, v) {
    const st = strain(offer.strainId).name;
    if (prev && sameDeal(msg, prev, offer) && offer.price / offer.grams > (prev.price / prev.grams) * 1.01) {
      say(msg, 'client', pick(['¿Y ahora más caro? Así no hay manera. Otro día.', `¿€? Si me parecía caro antes... Lo dejamos.`]), v);
      drop(state, msg, v);
      return false;
    }
    const others = (state.street.inventory || []).some((l) => l.grams > 0 && !(msg.offered || []).includes(l.strainId));
    msg.pushed = (msg.pushed || 0) + 1;
    if (others && msg.pushed < 2) {
      msg.askedOther = true;
      return ask(msg, 'other', pickNew(msg, [`Que la ${st} no, de verdad. ¿No llevas otra cosa?`, `Ya te he dicho que esa no. ¿Qué más tienes?`]), v);
    }
    say(msg, 'client', pickNew(msg, [`Que no, que la ${st} no la quiero. Lo dejamos para otro día.`, 'No insistas, que me estás ofreciendo lo mismo. Otro día hablamos.']), v);
    drop(state, msg, v);
    return false;
  }

  // --- NO LE CONVENCE TU OFERTA ---
  function afterReject(state, msg, details, offer, v, co) {
    if (msg.isTrap || (msg.asks || 0) >= MAX_ASKS || (msg.rounds || 0) > 3) return false;
    const tried = msg.offered || [];
    const others = (state.street.inventory || []).some((l) => l.grams > 0 && !tried.includes(l.strainId));
    const trust = details.clientTrust;
    if (others && !details.known && (!details.sameStrain || (msg.isOutgoing && !msg.picked)) && Math.random() < 0.5) {
      msg.askedOther = true;
      return ask(msg, 'other', co ? pick(['Pues por eso no me sale. ¿No llevas nada más barato?', `Entonces esa no, que se me va. ¿Qué más llevas?`]) : pickNew(msg, [`Uf, ${strain(offer.strainId).name} no me va mucho. ¿Qué más llevas?`, 'Esa no me convence... ¿no tienes otra?']), v);
    }
    const floor = IC.Catalog.getStreetPricePerGram(offer.strainId, 'mala') * offer.grams;
    // Si ya te dijo su precio, no te vuelve a pedir que se lo bajes
    if (!co && offer.price > floor && offer.price >= 4 && Math.random() < 0.3 + trust * 0.003) {
      msg.haggling = true;
      return ask(
        msg,
        'price',
        pick([`Buf, ${offer.price}€... ¿no me lo puedes dejar mejor?`, `A ${offer.price}€ no. ¿En cuánto me lo dejas, venga?`, `Me lo pienso si me bajas esos ${offer.price}€ un poco.`]),
        v
      );
    }
    return false;
  }

  // No le llega el dinero, pero hay confianza para pedírtelo a deber
  function askCredit(state, msg, life, offer, v) {
    const c = contactOf(state, msg);
    if (!c || msg.isTrap || (msg.asks || 0) >= MAX_ASKS || life.block !== 'dinero') return false;
    if ((c.deals || 0) < 1 || (c.trust || 0) < 40 || c.owedToYou > 0 || life.wallet < Math.max(2, offer.price * 0.25)) return false;
    if (Math.random() >= 0.4) return false;
    ask(
      msg,
      'credit',
      pick([
        `Es que voy con ${life.wallet}€. ¿Me fías los otros ${offer.price - life.wallet}€ hasta que cobre?`,
        `No me llega, tengo ${life.wallet}€. ¿Te puedo deber ${offer.price - life.wallet}€? Sabes que cumplo.`,
      ]),
      v
    );
    msg.ask.wallet = life.wallet;
    return true;
  }

  // --- CON LA CITA HECHA: a veces te escribe otra vez antes de bajar ---
  function planFollowUp(state, msg, v) {
    msg.followUpAtV = 0;
    // El gramo que le prometiste por no ir a la última cita
    const s = (contactOf(state, msg) || {}).stood;
    const lot = s && s.gift && msg.agreed ? lotOf(state, msg.agreed) : null;
    if (lot && lot.grams > msg.agreed.grams) {
      s.gift = 0;
      msg.grams = msg.agreed.grams += 1;
      say(msg, 'client', pick(['Y el gramo de regalo, que me acuerdo 😏', `Con el de regalo son ${msg.agreed.grams}g, ¿eh?`]), v);
    }
    if (msg.isTrap || inTutorial(state) || (msg.meetAtV || 0) - v < 24 || Math.random() >= 0.42) return;
    msg.followUpAtV = v + 4 + Math.floor(Math.random() * Math.min(12, msg.meetAtV - v - 18));
  }

  function followUp(state, msg, v) {
    msg.followUpAtV = 0;
    const c = contactOf(state, msg);
    const a = msg.agreed;
    if (!c || !a || msg.ask || (msg.meetAtV || 0) - v < 10) return '';
    const lot = lotOf(state, a);
    const kinds = ['good'];
    if (IC.People.isAwake(c, msg.meetAtV + 30)) kinds.push('hour');
    if (a.grams >= 2 && lot && lot.grams > a.grams && (c.trust || 0) >= 45) kinds.push('extra');
    if ((c.deals || 0) >= 1) kinds.push('life');
    const kind = pick(kinds);
    const text = {
      hour: () => pick([`Oye, se me ha complicado. ¿Puede ser a las ${hm(msg.meetAtV + 30)}?`, `¿Te va bien media hora más tarde? A las ${hm(msg.meetAtV + 30)} seguro que estoy.`]),
      extra: () => pick(['¿Y no me echas un gramito más por el mismo precio? Que soy buen cliente 😏', 'Oye, ¿cae uno de regalo o qué?']),
      good: () => pick([`Por cierto, ¿la ${strain(a.strainId).name} está buena o qué?`, '¿Pega bien eso que me traes? Dime la verdad.']),
      life: () => pick(['¿Qué tal llevas el día?', '¿Todo bien por ahí? Te noto liado.']),
    }[kind]();
    ask(msg, kind, text, v);
    return text;
  }

  // Lo que te cuenta si le das conversación: es verdad y te sirve para saber cuándo escribirle
  function aboutLife(contact, v) {
    const n = IC.People.peek(contact, v);
    const lines = [`Tirando. Yo hasta las ${String(Math.floor(n.p.hour) % 24).padStart(2, '0')}:00 no suelo parar, luego ya es otra cosa.`];
    if (n.p.payEvery > 1) {
      contact.toldPay = true;
      const when = n.next.days <= 0 ? 'hoy' : n.next.days === 1 ? 'mañana' : `en ${n.next.days} días`;
      lines.push(n.wallet < n.p.pay * 0.4 ? `Aquí, contando monedas. Cobro ${when}, así que hasta entonces con calma.` : `Bien, voy apañado. Cobro ${when}, así que sin agobios.`);
      return lines[1];
    }
    return lines[0];
  }

  // --- TUS RESPUESTAS ---
  function firmChance(state, msg) {
    const c = contactOf(state, msg);
    const labia = IC.State.getEffectiveStats(state).labia;
    return clamp(0.2 + ((c && c.trust) || 25) * 0.0035 + (labia - 3) * 0.04, 0.1, 0.75);
  }

  // Botones que enseña el móvil: { id, label, hint, tone }. «no» siempre sigue el camino de decline
  function options(state, msg) {
    if (!msg || !msg.ask) return [];
    const v = vNow(state);
    const kind = msg.ask.kind;
    if (kind === 'stood') {
      const c = contactOf(state, msg);
      const sore = IC.People.grudge(c, v);
      if (state.era > 0 || !sore || !sore.open || !['unread', 'expired'].includes(msg.status)) return [];
      const p = peace(state, c);
      return [
        { id: 'gift', label: 'Te lo compenso', hint: 'Un gramo de regalo en la próxima', tone: 'go' },
        { id: 'sorry', label: 'Perdona, se me complicó', hint: `${Math.round(p.sorry * 100)}% de que te perdone` },
        { id: 'excuse', label: 'Fui y no te vi', hint: `${Math.round(p.excuse * 100)}% de que cuele. Si no, -5 de confianza` },
      ].concat(msg.status === 'unread' ? { id: 'no', label: 'Ya hablamos' } : []);
    }
    if (AFTER_DEAL.includes(kind) !== (msg.status === 'accepted') || (msg.status !== 'accepted' && msg.status !== 'unread')) return [];
    if (msg.status === 'accepted' && v >= (msg.meetAtV || 0)) return [];
    const a = msg.agreed;
    const top = a && (IC.Catalog.WEED_QUALITIES[a.qualityId] || { tier: 1 }).tier >= 2;
    const at = waitUntil(state, msg, v);
    const later = at ? [{ id: 'wait', label: 'Luego te aviso', hint: `Te espera hasta las ${hm(at)}`, tone: 'go' }] : [];
    switch (kind) {
      case 'other':
        return later.concat({ id: 'no', label: 'No llevo nada más' });
      case 'later':
        return later.concat({ id: 'no', label: 'No me esperes' });
      case 'price':
        return [
          { id: 'firm', label: `De ${msg.lastOffer.price}€ no bajo`, hint: `${Math.round(firmChance(state, msg) * 100)}% de que trague` },
          { id: 'no', label: 'Lo dejamos' },
        ];
      case 'credit':
        return [
          { id: 'credit', label: 'Vale, te lo fío', hint: `Te pagará ${msg.ask.wallet}€ y deberá ${msg.lastOffer.price - msg.ask.wallet}€`, tone: 'go' },
          { id: 'no', label: 'Esta vez no' },
        ];
      case 'hour':
        return [
          { id: 'yes', label: `Vale, a las ${hm(msg.meetAtV + 30)}`, hint: '+1 de confianza' },
          { id: 'no', label: 'A la hora que dijimos', hint: 'Puede que no venga' },
        ];
      case 'extra':
        return [
          { id: 'yes', label: 'Venga, uno más', hint: `${a.grams + 1}g por ${a.price}€, +3 de confianza` },
          { id: 'no', label: 'No puedo, voy justo' },
        ];
      case 'good':
        return (top
          ? [
              { id: 'hype', label: 'De lo mejor que hay', hint: '+1 de confianza' },
              { id: 'meh', label: 'Está bien, sin más' },
            ]
          : [
              { id: 'hype', label: 'De lo mejor que hay', hint: 'Si no lo es, se enfadará' },
              { id: 'honest', label: 'Normalita, no te engaño', hint: '+2 de confianza' },
            ]
        ).concat(hasSeen(msg, a) ? [] : { id: 'pic', label: 'Mandarle foto', hint: !sharp(state, msg) ? '+1 de confianza' : top ? '+2 de confianza' : 'Entiende: verá lo que hay' });
      case 'life':
        return [
          { id: 'chat', label: 'Bien, ¿y tú?', hint: '+1 de confianza' },
          { id: 'bye', label: 'Liado. Luego te veo' },
        ];
      default:
        return [];
    }
  }

  function answer(state, msgId, choice, now) {
    const v = vNow(state);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!options(state, msg).some((o) => o.id === choice)) return { ok: false, message: 'Ya no espera respuesta a eso.' };
    const ts = now || IC.State.nowSec();
    const kind = msg.ask.kind;
    const c = contactOf(state, msg);
    const done = (extra) => {
      IC.State.saveState(state);
      return Object.assign({ ok: true, message: '' }, extra);
    };

    if (kind === 'stood' && choice !== 'no') {
      const res = makeUp(state, msg, c, choice, v);
      return done(res.accepted ? { accepted: true, message: res.message } : null);
    }
    if (msg.status === 'unread') {
      if (choice === 'no') {
        decline(state, msg, v);
        return done();
      }
      if (choice === 'wait') {
        const at = waitUntil(state, msg, v);
        say(msg, 'me', `Dame un rato. Antes de las ${hm(at)} te digo algo.`, v);
        say(msg, 'client', pick(['Vale, me espero. Pero no me dejes tirado eh.', `Hecho. Hasta las ${hm(at)} aguanto.`]), v);
        msg.ask = null;
        msg.promised = true;
        msg.meetAtV = at;
        msg.expiresAtV = at;
        return done();
      }
      const o = msg.lastOffer;
      const lot = lotOf(state, o);
      if (!lot || lot.grams < o.grams) return { ok: false, message: 'Ya no tienes esos gramos.' };
      setMeet(msg, v);
      const where = `Nos vemos a las ${hm(msg.meetAtV)} en ${(IC.Catalog.STREET_LOCATIONS[msg.locationId] || { name: '' }).name}.`;
      if (choice === 'credit') {
        const wallet = msg.ask.wallet;
        say(msg, 'me', 'Venga, te lo fío. Pero me lo pagas, ¿eh?', v);
        seal(msg, o, { pays: 'owe', wallet });
        say(msg, 'client', `Eres un crack. Te doy ${wallet}€ y el resto cuando cobre. ${where}`, v);
      } else {
        say(msg, 'me', `De ${o.price}€ no bajo, que ya va ajustado.`, v);
        if (Math.random() >= firmChance(state, msg)) {
          say(msg, 'client', pick(['Pues a ese precio no, lo siento. Otro día.', 'Entonces nada, se me va de las manos.']), v);
          drop(state, msg, v);
          return done();
        }
        const life = IC.People.judge(state, msg, o.grams, o.price);
        const owes = seal(msg, o, life);
        say(msg, 'client', owes ? `Me has liado... pero solo llevo ${msg.shortOffer}€, el resto te lo debo. ${where}` : `Joder, cómo eres... Venga, ${o.price}€. ${where}`, v);
      }
      planFollowUp(state, msg, v);
      IC.State.addLog(state, `📱 Acuerdo con ${msg.sender}: ${o.grams}g ${strain(o.strainId).name} por ${o.price}€ a las ${hm(msg.meetAtV)}.`, 'success', ts);
      return done({ accepted: true });
    }

    // Con la cita ya hecha
    msg.ask = null;
    const a = msg.agreed;
    if (kind === 'hour') {
      if (choice === 'yes') {
        say(msg, 'me', `Sin problema, a las ${hm(msg.meetAtV + 30)}.`, v);
        msg.meetAtV += 30;
        if (msg.expiresAtV) msg.expiresAtV += 30;
        addTrust(c, 1);
        say(msg, 'client', pick(['Eres grande. Ahí estaré.', 'Perfecto, gracias por esperarme.']), v);
      } else {
        say(msg, 'me', 'Imposible, a la hora que dijimos.', v);
        if (Math.random() < 0.25) {
          say(msg, 'client', 'Pues hoy no llego, lo siento. Otro día.', v);
          drop(state, msg, v);
          IC.State.addLog(state, `📱 ${msg.sender} no puede a esa hora y cancela la cita.`, 'info', ts);
        } else say(msg, 'client', `Vale, vale. Ya me apaño, a las ${hm(msg.meetAtV)}.`, v);
      }
    } else if (kind === 'extra') {
      const lot = lotOf(state, a);
      if (choice === 'yes' && lot && lot.grams > a.grams) {
        a.grams += 1;
        msg.grams = a.grams;
        addTrust(c, 3);
        say(msg, 'me', `Venga, te pongo ${a.grams}g por lo mismo.`, v);
        say(msg, 'client', pick(['¡Así da gusto! Por eso te compro a ti.', 'Jajaja, te quiero. Luego nos vemos.']), v);
      } else {
        say(msg, 'me', 'No puedo, voy justo esta vez.', v);
        say(msg, 'client', pick(['Bueno, había que intentarlo 😂', 'Nada, nada. Luego te veo.']), v);
      }
    } else if (kind === 'good') {
      const top = (IC.Catalog.WEED_QUALITIES[a.qualityId] || { tier: 1 }).tier >= 2;
      if (choice === 'hype') {
        say(msg, 'me', 'De lo mejor que he tenido. Ya me contarás.', v);
        say(msg, 'client', pick(['Uff, qué ganas. Ahora nos vemos.', 'Así me gusta. Bajo volando.']), v);
        if (top) addTrust(c, 1);
        else a.pitchedAsPremium = msg.pitchedAsPremium = true;
      } else if (choice === 'pic') {
        say(msg, 'me', 'Mírala tú mismo.', v, budPic(a));
        markSeen(state, msg, a);
        const eye = msg.sharp;
        addTrust(c, eye && top ? 2 : 1);
        if (eye && !top) a.pitchedAsPremium = msg.pitchedAsPremium = false;
        say(msg, 'client', !eye ? pick(['Yo la veo bien, pero de esto no entiendo mucho. Ahora nos vemos.', 'Tiene buena pinta, supongo. Luego me cuentas cuál es.']) : top ? pick(['Buah, qué pinta. Bajo volando.', 'Madre mía 😍 Ahora nos vemos.']) : pick(['Normalita, pero se agradece verla antes.', 'Bueno, me vale. Gracias por enseñármela.']), v);
      } else {
        say(msg, 'me', choice === 'honest' ? 'Es normalita, no te voy a engañar. Cumple.' : 'Está bien, sin más. Te va a gustar.', v);
        if (choice === 'honest') {
          addTrust(c, 2);
          msg.told = a.qualityId;
          a.pitchedAsPremium = msg.pitchedAsPremium = false;
        }
        say(msg, 'client', choice === 'honest' ? 'Se agradece que no me vendas la moto. Con eso me vale.' : 'Vale, con eso me vale.', v);
      }
    } else if (choice === 'chat') {
      say(msg, 'me', 'Bien, aquí currando. ¿Y tú?', v);
      addTrust(c, 1);
      say(msg, 'client', aboutLife(c, v), v);
    } else {
      say(msg, 'me', 'Liado. Luego te veo.', v);
      say(msg, 'client', 'Vale, ahora hablamos.', v);
    }
    return done();
  }

  // --- CAMBIAR LA HORA: a la que habéis quedado pasa la patrulla ---
  // Hora a la que podrías moverla, o 0 si no hace falta. Solo se puede pedir una vez
  function moveTo(state, msg) {
    if (!msg || msg.kind !== 'client_order' || msg.status !== 'accepted' || msg.moved || vNow(state) >= (msg.meetAtV || 0)) return 0;
    const r = IC.Police.clash(state, msg.locationId, msg.meetAtV);
    return r ? r.endV + 5 : 0;
  }

  function moveMeet(state, msgId) {
    const v = vNow(state);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    const at = moveTo(state, msg);
    if (!at) return { ok: false, message: 'Esa cita ya no se puede mover.' };
    const c = contactOf(state, msg);
    msg.moved = true;
    say(msg, 'me', `A esa hora anda por ahí la patrulla. ¿Quedamos a las ${hm(at)}?`, v);
    const agrees = (!c || IC.People.isAwake(c, at)) && Math.random() < 0.6 + ((c && c.trust) || 25) * 0.004;
    if (agrees) {
      msg.expiresAtV = (msg.expiresAtV || at + 60) + at - msg.meetAtV;
      msg.meetAtV = at;
      addTrust(c, 1);
      say(msg, 'client', pick([`Uf, gracias por avisar. A las ${hm(at)} entonces.`, `Vale, a las ${hm(at)}. Con la poli ahí no me acerco.`]), v);
    } else {
      say(msg, 'client', pick(['A esa hora no puedo. O a la que dijimos o nada.', 'Qué va, luego ya no puedo. Vente con cuidado y ya está.']), v);
    }
    IC.State.saveState(state);
    return { ok: true, message: '' };
  }

  // --- EL REGATEO: te ha hecho una contraoferta (msg.counterOffer) ---
  // Lo último que le pediste. Las charlas empezadas antes de guardarse este dato lo sacan del propio texto
  function lastOffer(msg) {
    if (msg.lastOffer || !msg.counterOffer) return msg.lastOffer || null;
    const mine = (msg.chatLog || []).filter((l) => l.from === 'me').pop();
    const price = mine && Number((mine.text.match(/(\d+)\s*€/) || [])[1]);
    return price ? Object.assign({}, msg.counterOffer, { price: Math.max(price, msg.counterOffer.price) }) : null;
  }

  // Qué probabilidad tiene un precio entre lo que él ofrece y lo que tú pedías. null si no se está regateando eso
  // known: es lo que ya te pagó por ella, así que plantarte ahí casi siempre funciona
  function haggleOdds(state, msg, offer, score, known) {
    const co = msg.counterOffer;
    const last = lastOffer(msg);
    if (!sameDeal(msg, co, offer)) return null;
    if (offer.grams >= co.grams && offer.price <= co.price) return { score: 97, reason: 'Es lo que te ha ofrecido' };
    if (!last || last.grams !== co.grams) return null;
    // Por gramo, para que cambiar la cantidad no sea un truco
    const [unit, his, mine] = [offer, co, last].map((o) => o.price / o.grams);
    if (unit <= his) return { score: offer.grams * 2 >= co.grams ? 90 : 65, reason: 'Es el precio que te ha dicho' };
    const firm = Math.min(score, known ? 85 : firmChance(state, msg) * 100);
    if (unit > mine * 1.01) return { score: 0, reason: 'Se lo estás poniendo más caro que antes', again: true };
    const eased = (mine - unit) / Math.max(0.01, mine - his);
    return { score: (firm + eased * (92 - firm)) * (msg.held ? 0.5 : 1), reason: msg.held ? `Ya ha dicho que de ${co.price}€ no pasa` : `Él ofrece ${co.price}€` };
  }

  // Respuestas rápidas a su contraoferta: aceptarla, partir la diferencia o plantarte
  function haggle(state, msg) {
    const co = msg.counterOffer;
    const lot = co && lotOf(state, co);
    if (!lot || lot.grams < co.grams) return null;
    const last = lastOffer(msg);
    const prices = [];
    if (last && last.grams === co.grams) {
      const mid = Math.floor((co.price + last.price) / 2);
      if (mid > co.price && mid < last.price) prices.push({ price: mid, label: `¿Y ${mid}€?` });
      if (last.price > co.price) prices.push({ price: last.price, label: `${last.price}€ o nada` });
    }
    prices.forEach((m) => {
      m.chance = IC.Actions.computeNegotiationDetails(state, msg, co.strainId, co.qualityId, co.grams, m.price, last.pitchedAsPremium ? 'premium' : 'normal', last.shortMode).chance;
    });
    return { co, moves: prices };
  }

  // No acepta tu réplica, pero mantiene su oferta sobre la mesa una vez más
  function holdFirm(msg, co, offer, v) {
    if (!sameDeal(msg, co, offer) || offer.grams !== co.grams || msg.held || Math.random() >= 0.7) return false;
    msg.held = true;
    msg.counterOffer = co;
    say(msg, 'client', pick([`No puedo pasar de ${co.price}€, de verdad. ¿Los quieres así o lo dejamos?`, `Que no, que ${co.price}€ es lo que llevo pensado. Tú dirás.`, `${co.price}€ y no me hagas darle más vueltas.`]), v);
    return true;
  }

  // Cómo cierra el trato cuando ya lleváis un rato hablando
  function dealLine(msg, co, last, o, where) {
    const st = strain(o.strainId).name;
    if (sameDeal(msg, co, o) && co.grams === o.grams) {
      if (o.price <= co.price) return `Hecho, ${o.price}€. ${where}`;
      if (last && o.price < last.price) return pick([`Venga, ${o.price}€ y no se hable más. ${where}`, `Vale, ni para ti ni para mí: ${o.price}€. ${where}`]);
      return pick([`Joder, cómo eres... Venga, ${o.price}€. ${where}`, `No hay quien te baje, eh. Vale, ${o.price}€. ${where}`]);
    }
    if (msg.picked === o.strainId && o.grams < (msg.requestedGrams || 0) && !sameDeal(msg, last, o)) return pick([`¿Solo ${o.grams}g? Bueno, menos da una piedra. ${where}`, `Se me queda corto, pero vale: ${o.grams}g por ${o.price}€. ${where}`]);
    // Le acabas de decir a cuánto está la que eligió
    if (msg.picked === o.strainId && !sameDeal(msg, last, o)) return pick([`Me cuadra: ${o.grams}g por ${o.price}€. ${where}`, `Hecho, guárdame ${o.grams}g por ${o.price}€. ${where}`, `Vale, ${o.price}€ me parece bien. ${where}`]);
    if (sameDeal(msg, last, o) && o.price / o.grams < last.price / last.grams) return pick([`Así sí. ${o.grams}g por ${o.price}€, hecho. ${where}`, `Mucho mejor. Me quedo esos ${o.grams}g por ${o.price}€. ${where}`]);
    return pick([`Vale, eso sí me encaja: ${o.grams}g de ${st} por ${o.price}€. ${where}`, `Venga, me quedo ${o.grams}g de ${st} por ${o.price}€. ${where}`]);
  }

  // --- FOTOS: solo quien entiende mucho sabe qué calidad está viendo ---
  const lotKey = (o) => `${o.strainId}|${o.qualityId}`;
  const tierOf = (qualityId) => (IC.Catalog.WEED_QUALITIES[qualityId] || { tier: 1 }).tier;
  const budPic = (o) => ({ k: 'bud', s: o.strainId, q: o.qualityId, g: o.grams || 1 });
  const sharp = (state, msg) => IC.Actions.getContactKnowledge(state, msg.contactId, msg).id === 'entendido';
  const hasSeen = (msg, o) => (msg.shown || []).includes(lotKey(o)); // Esa foto ya se la has mandado
  const knowsLot = (msg, o) => !!msg.sharp && hasSeen(msg, o); // Y además sabe lo que ha visto
  function markSeen(state, msg, o) {
    msg.sharp = sharp(state, msg);
    if (!hasSeen(msg, o)) msg.shown = (msg.shown || []).concat(lotKey(o));
  }

  function photoOdds(o, trust, asPremium, eye) {
    // A los demás les da confianza que se la enseñes, pero no saben si es buena
    if (!eye) return trust < 50 ? { score: 4, reason: 'Se fía más si se la enseñas (+4%)' } : null;
    const tier = tierOf(o.qualityId);
    if (tier >= 2) return trust < 50 ? { score: 12, reason: 'Entiende, y en la foto ve que es buena (+12%)' } : { score: 7, reason: 'Entiende, y en la foto ve que es buena (+7%)' };
    if (asPremium) return { score: -16, reason: 'Dices que es crema y la foto no lo parece (-16%)' };
    if (tier === 1) return trust < 50 ? { score: 3, reason: 'Al menos ve lo que hay (+3%)' } : null;
    return { score: -8, reason: 'En la foto ve que es floja (-8%)' };
  }

  // --- LO QUE LE PARECE CADA VARIEDAD ---
  // Solo por el nombre: ni la calidad ni lo que vas a pedir los sabe todavía
  function taste(state, msg, strainId) {
    const c = contactOf(state, msg);
    const asked = wantsSpecific(msg) ? msg.requestedStrainId : '';
    if (saidNo(msg, strainId)) return { rank: 0, tone: 'bad', text: 'Te ha dicho que no' };
    if (asked === strainId) return { rank: 6, tone: 'good', text: msg.picked ? 'La que ha elegido' : 'La que pide' };
    if (c && c.liked && c.liked.strainId === strainId) return { rank: 5, tone: 'good', text: 'Le gustó la que probó' };
    if (IC.People.paidFor(c, strainId)) return { rank: 4, tone: 'good', text: 'Ya te la ha comprado' };
    if (!asked) return { rank: 3, tone: 'good', text: 'Le da igual cuál' };
    const [a, b] = [strain(asked).lineage, strain(strainId).lineage];
    if (a === b) return { rank: 3, tone: 'good', text: 'Se parece a la que pide' };
    if (a === 'hibrida' || b === 'hibrida') return { rank: 2, tone: 'mid', text: 'Puede valerle' };
    return { rank: 1, tone: 'low', text: 'No es su estilo' };
  }

  // Lo que llevas, junto por variedad: lo que más le va, primero
  function byStrain(state, msg) {
    const groups = {};
    (state.street.inventory || []).filter((l) => l.grams > 0).forEach((l) => (groups[l.strainId] = groups[l.strainId] || []).push(l));
    return Object.keys(groups)
      .map((strainId) => ({ strainId, taste: taste(state, msg, strainId), lots: groups[strainId].sort((a, b) => tierOf(b.qualityId) - tierOf(a.qualityId)) }))
      .sort((a, b) => b.taste.rank - a.taste.rank || b.lots.reduce((s, l) => s + l.grams, 0) - a.lots.reduce((s, l) => s + l.grams, 0));
  }

  // --- QUÉ LE ENCAJA A CADA UNO ---
  // Tus lotes ordenados de más a menos probable a precio justo, para enseñarlos y para proponer uno de entrada
  function rankLots(state, msg, lots) {
    return (lots || state.street.inventory || [])
      .filter((l) => l.grams > 0)
      .map((l) => {
        const unit = IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);
        const grams = Math.max(1, Math.min(l.grams, msg.requestedGrams || 2));
        const price = Math.max(2, grams * unit);
        const det = IC.Actions.computeNegotiationDetails(state, msg, l.strainId, l.qualityId, grams, price, tierOf(l.qualityId) >= 2 ? 'premium' : 'normal', 'white_lie');
        return { lot: l, unit, grams, price, chance: det.chance, known: !!det.known && !!det.known.same, block: det.life ? det.life.block : null };
      })
      .sort((a, b) => b.chance - a.chance || b.price - a.price);
  }

  // La que más te compensa ofrecer: ni regalar la barata ni soñar con la cara
  function bestLot(state, msg, lots) {
    const ranked = rankLots(state, msg, lots);
    return ranked.length ? ranked.reduce((a, b) => (b.chance * b.price > a.chance * a.price ? b : a)).lot : null;
  }

  // --- LA FOTO DE TODO: le enseñas lo que llevas, sin precios. Elige una y te pregunta a cuánto está ---
  const canShowMenu = (state, msg) =>
    !inTutorial(state) && msg.kind === 'client_order' && msg.status === 'unread' && !msg.menu && !msg.counterOffer && !(msg.ask && msg.ask.kind === 'credit') && new Set((state.street.inventory || []).filter((l) => l.grams > 0).map((l) => l.strainId)).size >= 2;

  // r: la que elige, con su mejor bolsa. asked: la que venía buscando. g: lo que quiere él, que lo que te queda no lo sabe
  function askPrice(state, msg, r, g, asked, denied) {
    const st = strain(r.strainId).name;
    const much = g === 1 ? 'un gramo' : `${g}g`;
    if (denied && asked === r.strainId) return pick([`¿No decías que no te quedaba ${st}? Pues esa. ¿Cuánto por ${much}?`, `Anda, si al final sí tienes ${st}. ¿A cuánto me dejas ${much}?`]);
    if (IC.People.paidFor(contactOf(state, msg), r.strainId)) return pick([`¡Anda, la ${st}! ¿Sigue al precio de la otra vez? Me llevaría ${much}.`, `La ${st}, que ya sé cómo es. ¿A cuánto me dejas ${much}?`]);
    if (asked === r.strainId) return pick([`¡Ahí está la ${st}! ¿Cuánto por ${much}?`, `La ${st}, claro. ¿A cuánto me dejas ${much}?`]);
    if (msg.sharp) {
      return tierOf(r.best.qualityId) >= 2
        ? pick([`Esa ${st} tiene resina, se ve de lejos. ¿Cuánto por ${much}?`, `Buen género, la ${st}. ¿Qué me pides por ${much}?`])
        : pick([`Es todo normalito, pero la ${st} me vale. ¿Cuánto por ${much}?`, `La ${st}, aunque se ve justita. ¿A cuánto me dejas ${much}?`]);
    }
    if (asked) return pick([`Bueno, pues la ${st}. ¿Cuánto por ${much}?`, `¿Y la ${st}? Esa me llama. ¿A cuánto me dejas ${much}?`]);
    return pick([`Uy, la ${st} me llama. ¿Cuánto por ${much}?`, `Qué surtido 😍 ¿A cuánto tienes la ${st}? Quería ${much}.`, `No sé cuál es mejor, pero la ${st} me suena bien. ¿Qué me pides por ${much}?`]);
  }

  function showMenu(state, msgId, now) {
    const v = vNow(state);
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || !canShowMenu(state, msg)) return { ok: false, message: 'Ahora no puedes enseñarle lo que llevas.' };
    // De cada variedad enseñas la mejor bolsa. Si tienes otra que se llama igual, eso solo lo sabes tú
    const rows = byStrain(state, msg).slice(0, 9).map((r) => Object.assign(r, { best: r.lots[0] }));
    const asked = wantsSpecific(msg) ? msg.requestedStrainId : '';
    const first = IC.State.firstName(msg.sender);
    const lacks = asked && !msg.denied && !msg.rounds && !rows.some((r) => r.strainId === asked);
    const text = msg.isOutgoing && !msg.rounds
      ? `Ey ${first}, mira lo que llevo hoy. ¿Te apunto algo?`
      : lacks
      ? `${strain(asked).name} no me queda, pero mira todo lo que llevo. ¿Cuál te mola?`
      : asked && msg.denied && rows.some((r) => r.strainId === asked)
      ? `Espera, que mirando bien sí me queda ${strain(asked).name}. Esto es lo que llevo hoy, ¿cuál te mola?`
      : 'Mira, esto es lo que llevo hoy. ¿Cuál te mola?';
    setMeet(msg, v);
    say(msg, 'me', text, v, { k: 'menu', lots: rows.map((r) => [r.strainId, r.best.qualityId]) });
    rows.forEach((r) => markSeen(state, msg, r.best));
    msg.menu = true;
    msg.ask = null;
    msg.rounds = (msg.rounds || 0) + 1;
    if (sulk(state, msg, IC.People.judge(state, msg, 1, 1), v, { kind: 'menu' })) {
      IC.State.saveState(state);
      return { ok: true, message: `${msg.sender} no se ha olvidado de la última cita.`, countered: msg.status === 'unread' };
    }
    return answerMenu(state, msg, v, asked);
  }

  // Lo que te contesta a la foto de todo
  function answerMenu(state, msg, v, asked) {
    const rows = byStrain(state, msg).slice(0, 9).map((r) => Object.assign(r, { best: r.lots[0] }));
    const done = (message, extra) => {
      IC.State.saveState(state);
      return Object.assign({ ok: true, message }, extra);
    };
    const no = (line) => {
      say(msg, 'client', line, v);
      drop(state, msg, v, 180);
      return done(`${msg.sender} hoy no te compra.`);
    };

    const life = msg.isTrap ? null : IC.People.judge(state, msg, 1, 1);
    if (life && life.block) return no(life.block === 'dinero' ? 'Qué pinta todo, pero estoy a dos velas hasta que cobre. Otro día.' : IC.People.refusal(life, 1));
    // Lo que más le va por el nombre, y le suenan más las que suele poder pagar. Quien entiende mira también la calidad
    const able = rows.filter((r) => !saidNo(msg, r.strainId));
    const liking = (r) =>
      msg.isTrap
        ? IC.Catalog.getStreetPricePerGram(r.strainId, r.best.qualityId)
        : r.taste.rank * 10 + (msg.sharp ? tierOf(r.best.qualityId) * 12 : 0) + rankLots(state, msg, r.lots)[0].chance * 0.2 + Math.random() * 14;
    const fit = able.map((r) => ({ r, n: liking(r) })).sort((a, b) => b.n - a.n).map((x) => x.r)[0];
    if (!fit) return no('Pues de todo eso no me convence nada. Otro día.');
    // Le has escrito tú y no es buen momento: puede que ni pregunte
    if (life && life.soft && msg.isOutgoing && Math.random() * 100 > rankLots(state, msg, [fit.best])[0].chance + 20) {
      return no(life.soft === 'queda' ? 'Qué pinta todo, pero aún me queda algo. Escríbeme cuando se me acabe.' : 'Qué buena pinta... pero a estas horas no bajo. Escríbeme en otro rato.');
    }
    // Pide lo que quiere: si de esa te queda menos, se lo tienes que decir tú
    const g = Math.max(1, msg.requestedGrams || 2);
    const denied = msg.denied;
    msg.picked = msg.requestedStrainId = fit.strainId;
    msg.requestedGrams = g;
    msg.denied = msg.askedOther = false;
    msg.ask = { kind: 'howmuch', n: (msg.asks || 0) + 1 };
    say(msg, 'client', askPrice(state, msg, fit, g, asked, denied), v);
    return done(`${msg.sender} te pregunta a cuánto está la ${strain(fit.strainId).name}.`, { countered: true });
  }

  // --- LO QUE ESCRIBES AL SEGUIR LA CONVERSACIÓN (la primera oferta la redacta actions.buildOfferLine) ---
  function offerLine(msg, strainId, g, p, details, v) {
    const o = { strainId, qualityId: details.qualityId, grams: g, price: p, photo: details.photo };
    const line = nextLine(msg, o, details, v);
    const said = line && !isFirm(msg, o) && (msg.chatLog || []).some((l) => l.from === 'me' && l.text === line);
    return said ? `En serio, ${line.replace(/^([¿¡]?)(.)/, (_, a, b) => a + b.toLowerCase())}` : line;
  }

  function nextLine(msg, o, details, v) {
    const { strainId, grams: g, price: p } = o;
    const st = strain(strainId).name;
    const co = msg.counterOffer;
    const last = lastOffer(msg);
    const top = details.isPremiumAsk;
    // La vista previa y lo que se envía tienen que decir lo mismo: nada de azar aquí
    const vary = (arr) => arr[IC.State.hashString(`${msg.id}:${msg.rounds || 0}`) % arr.length];
    if (co) {
      if (!sameDeal(msg, co, o)) return p <= co.price ? `Si buscas algo más barato, llevo ${st}: ${g}g por ${p}€.` : `Por ${co.price}€ esa no te la puedo dejar. También llevo ${st}: ${g}g por ${p}€, ¿te cuadra?`;
      if (g > co.grams) return `Si te llevas ${g}g te los dejo en ${p}€.`;
      if (g < co.grams) return `Por ${co.price}€ no me sale. Te puedo pasar ${g}g por ${p}€.`;
      if (p <= co.price) return `Venga va, ${p}€ y son tuyos.`;
      if (last && p < last.price) return vary([`¿Y si lo dejamos en ${p}€? Ni para ti ni para mí.`, `${co.price}€ es poco... Dame ${p}€ y cerramos ya.`, `Súbeme un poco: ${p}€ y te lo guardo.`]);
      if (last && p > last.price) return `Pensándolo bien, por menos de ${p}€ no me sale.`;
      return vary([`De ${p}€ no bajo, que ya va ajustado.`, `Por ${co.price}€ no me sale a cuenta. Son ${p}€.`, `Menos de ${p}€ no puedo, que a mí también me cuesta.`]);
    }
    if (msg.ask && msg.ask.kind === 'howmuch') {
      const hour = hm(meetAt(msg, v));
      if (strainId !== msg.picked) return `Mejor llévate la ${st}: ${g}g por ${p}€. ¿A las ${hour}?`;
      if (g < (msg.requestedGrams || g)) return details.isActuallyShort ? `De esa solo me quedan ${g}g. Te los dejo en ${p}€, ¿a las ${hour}?` : `De esa te puedo pasar ${g}g por ${p}€. ¿A las ${hour}?`;
      if (top) return `Es de las buenas: ${g}g de ${st} por ${p}€. ¿A las ${hour}?`;
      return vary([`${g === 1 ? 'El gramo te lo' : `Los ${g}g te los`} dejo en ${p}€. ¿A las ${hour}?`, `${g}g de ${st}, ${p}€. ¿A las ${hour}?`]);
    }
    if (sameDeal(msg, last, o)) {
      if (isFirm(msg, o)) return `De ${p}€ no bajo, que ya va ajustado.`;
      if (g !== last.grams) return `¿Y si te llevas ${g}g por ${p}€?`;
      return p < last.price ? `Venga, te lo dejo en ${p}€ y no se hable más.` : `Son ${g}g de ${st} por ${p}€, es lo que vale.`;
    }
    if (last && (msg.offered || []).includes(strainId)) return `¿Y la ${st} que te decía antes? ${g}g por ${p}€.`;
    if (last) return top ? `También llevo ${st}, y esta es de las buenas: ${g}g por ${p}€.` : `También tengo ${st}. ${g}g por ${p}€, ¿cómo lo ves?`;
    if (details.isPartialGrams || msg.isOutgoing) return '';
    if (details.sameStrain && msg.denied) return `Espera, que mirando bien sí me queda ${st}: ${g}g por ${p}€.`;
    if (details.sameStrain && msg.promised) return `Ya lo tengo. ${g}g de ${st} por ${p}€, ¿a las ${hm(meetAt(msg, v))}?`;
    if (!details.sameStrain && (msg.askedOther || msg.denied)) return top ? `Llevo ${st} de la buena. ${g}g por ${p}€, hazme caso.` : `Me queda ${st}. Te paso ${g}g por ${p}€, ¿te vale?`;
    return '';
  }

  IC.Chat = { seal, drop, decline, saidNo, noteNo, afterNo, stillNo, sameDeal, isFirm, taste, byStrain, afterReject, askCredit, planFollowUp, followUp, options, answer, moveTo, moveMeet, offerLine, meetAt, setMeet, sulk, lastOffer, haggle, haggleOdds, holdFirm, dealLine, budPic, sharp, hasSeen, knowsLot, markSeen, photoOdds, rankLots, bestLot, canShowMenu, showMenu };
})(window);
