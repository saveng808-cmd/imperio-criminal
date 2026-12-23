// Imperio Criminal — core/chat.js
// El tira y afloja de las conversaciones: a veces el cliente no se conforma con tu respuesta y pregunta algo.
// Mientras hay una pregunta suya en el aire, msg.ask = { kind, n } y el móvil enseña las respuestas posibles.
//   Antes de cerrar trato: other (¿no tienes otra cosa?), later (¿y más tarde?), price (¿me lo bajas?), credit (¿me fías?)
//   Con la cita ya hecha:  hour (¿puede ser más tarde?), extra (¿me echas uno más?), good (¿está buena?), life (¿qué tal?)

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
  const wantsSpecific = (msg) => !msg.isOutgoing && !!msg.requestedStrainId && msg.requestedStrainId !== 'any';

  function log(msg, v) {
    if (!msg.chatLog) msg.chatLog = msg.isOutgoing ? [] : [{ from: 'client', text: msg.text, vMin: msg.vMin || v }];
    return msg.chatLog;
  }
  const say = (msg, from, text, v, qualityId) => log(msg, v).push(Object.assign({ from, text, vMin: v }, qualityId ? { qualityId } : null));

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

  // Al que te espera le vale en cuanto lo tengas, no hace falta apurar la hora
  function meetAt(msg, v) {
    const at = msg.meetAtV || v + 30;
    return msg.promised ? Math.min(at, Math.ceil((v + 30) / 5) * 5) : at;
  }

  // --- LE DICES QUE NO ---
  function myNo(msg, prev) {
    if (prev === 'other') return pick(['Qué va, no llevo nada más ahora mismo.', 'Nada más, de verdad. Me has pillado seco.']);
    if (prev === 'later') return pick(['Hoy ya no creo que me entre nada, no te quiero hacer esperar.', 'No te lo puedo asegurar, mejor no me esperes.']);
    if (prev === 'price') return pick(['No puedo bajártelo más. Lo dejamos para otro día.', 'Menos de eso no puedo, lo siento.']);
    if (prev === 'credit') return pick(['Esta vez no te puedo fiar, lo siento.', 'Ahora no puedo ir fiando, tío. Otro día.']);
    if (msg.rounds > 0) return pick(['Pues entonces lo dejamos. Otro día será.', 'Nada, así no me sale. Lo dejamos.']);
    if (msg.promised) return 'Al final no me ha entrado nada. Perdona por la espera.';
    return wantsSpecific(msg)
      ? `Lo siento, ahora mismo no tengo ${strain(msg.requestedStrainId).name}. Ya te aviso cuando traiga.`
      : 'Ahora mismo no tengo nada encima, estoy seco. Otro día hablamos.';
  }

  function goodbye(msg, prev) {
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

  // --- NO LE CONVENCE TU OFERTA ---
  function afterReject(state, msg, details, offer, v, co) {
    if (msg.isTrap || (msg.asks || 0) >= MAX_ASKS || (msg.rounds || 0) > 3) return false;
    const tried = msg.offered || [];
    const others = (state.street.inventory || []).some((l) => l.grams > 0 && !tried.includes(l.strainId));
    const trust = details.clientTrust;
    if (others && (!details.sameStrain || msg.isOutgoing) && Math.random() < 0.5) {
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
        return top
          ? [
              { id: 'hype', label: 'De lo mejor que hay', hint: '+1 de confianza' },
              { id: 'meh', label: 'Está bien, sin más' },
            ]
          : [
              { id: 'hype', label: 'De lo mejor que hay', hint: 'Si no lo es, se enfadará' },
              { id: 'honest', label: 'Normalita, no te engaño', hint: '+2 de confianza' },
            ];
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
      if (!lot || lot.grams < o.grams) return { ok: false, message: 'Ya no tienes esos gramos en la mochila.' };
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
      } else {
        say(msg, 'me', choice === 'honest' ? 'Es normalita, no te voy a engañar. Cumple.' : 'Está bien, sin más. Te va a gustar.', v);
        if (choice === 'honest') {
          addTrust(c, 2);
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

  // --- EL REGATEO: te ha hecho una contraoferta (msg.counterOffer) ---
  // Lo último que le pediste. Las charlas empezadas antes de guardarse este dato lo sacan del propio texto
  function lastOffer(msg) {
    if (msg.lastOffer || !msg.counterOffer) return msg.lastOffer || null;
    const mine = (msg.chatLog || []).filter((l) => l.from === 'me').pop();
    const price = mine && Number((mine.text.match(/(\d+)\s*€/) || [])[1]);
    return price ? Object.assign({}, msg.counterOffer, { price: Math.max(price, msg.counterOffer.price) }) : null;
  }

  const sameLot = (a, b) => !!a && !!b && a.strainId === b.strainId && a.qualityId === b.qualityId;

  // Qué probabilidad tiene un precio entre lo que él ofrece y lo que tú pedías. null si no se está regateando eso
  function haggleOdds(state, msg, offer, score) {
    const co = msg.counterOffer;
    const last = lastOffer(msg);
    if (!sameLot(co, offer)) return null;
    if (offer.grams >= co.grams && offer.price <= co.price) return { score: 97, reason: 'Es lo que te ha ofrecido' };
    if (!last || last.grams !== co.grams) return null;
    // Por gramo, para que cambiar la cantidad no sea un truco
    const [unit, his, mine] = [offer, co, last].map((o) => o.price / o.grams);
    if (unit <= his) return null;
    const firm = Math.min(score, firmChance(state, msg) * 100);
    if (unit > mine * 1.01) return { score: firm * 0.4 * Math.pow(mine / unit, 3), reason: 'Se lo estás poniendo más caro que antes' };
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
    if (!sameLot(co, offer) || offer.grams !== co.grams || msg.held || Math.random() >= 0.7) return false;
    msg.held = true;
    msg.counterOffer = co;
    say(msg, 'client', pick([`No puedo pasar de ${co.price}€, de verdad. ¿Los quieres así o lo dejamos?`, `Que no, que ${co.price}€ es lo que llevo pensado. Tú dirás.`, `${co.price}€ y no me hagas darle más vueltas.`]), v);
    return true;
  }

  // Cómo cierra el trato cuando ya lleváis un rato hablando
  function dealLine(co, last, o, where) {
    const st = strain(o.strainId).name;
    if (sameLot(co, o) && co.grams === o.grams) {
      if (o.price <= co.price) return `Hecho, ${o.price}€. ${where}`;
      if (last && o.price < last.price) return pick([`Venga, ${o.price}€ y no se hable más. ${where}`, `Vale, ni para ti ni para mí: ${o.price}€. ${where}`]);
      return pick([`Joder, cómo eres... Venga, ${o.price}€. ${where}`, `No hay quien te baje, eh. Vale, ${o.price}€. ${where}`]);
    }
    if (sameLot(last, o) && o.price < last.price) return pick([`Así sí. ${o.grams}g por ${o.price}€, hecho. ${where}`, `Mucho mejor. Me quedo esos ${o.grams}g por ${o.price}€. ${where}`]);
    return pick([`Vale, eso sí me encaja: ${o.grams}g de ${st} por ${o.price}€. ${where}`, `Venga, me quedo ${o.grams}g de ${st} por ${o.price}€. ${where}`]);
  }

  // --- LO QUE ESCRIBES AL SEGUIR LA CONVERSACIÓN (la primera oferta la redacta actions.buildOfferLine) ---
  function offerLine(msg, strainId, g, p, details, v) {
    const line = nextLine(msg, { strainId, qualityId: details.qualityId, grams: g, price: p }, details, v);
    const said = line && (msg.chatLog || []).some((l) => l.from === 'me' && l.text === line);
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
      if (!sameLot(co, o)) return p <= co.price ? `Si buscas algo más barato, llevo ${st}: ${g}g por ${p}€.` : `Por ${co.price}€ esa no te la puedo dejar. También llevo ${st}: ${g}g por ${p}€, ¿te cuadra?`;
      if (g > co.grams) return `Si te llevas ${g}g te los dejo en ${p}€.`;
      if (g < co.grams) return `Por ${co.price}€ no me sale. Te puedo pasar ${g}g por ${p}€.`;
      if (p <= co.price) return `Venga va, ${p}€ y son tuyos.`;
      if (last && p < last.price) return vary([`¿Y si lo dejamos en ${p}€? Ni para ti ni para mí.`, `${co.price}€ es poco... Dame ${p}€ y cerramos ya.`, `Súbeme un poco: ${p}€ y te lo guardo.`]);
      if (last && p > last.price) return `Pensándolo bien, por menos de ${p}€ no me sale.`;
      return vary([`De ${p}€ no bajo, que ya va ajustado.`, `Por ${co.price}€ no me sale a cuenta. Son ${p}€.`, `Menos de ${p}€ no puedo, que a mí también me cuesta.`]);
    }
    if (sameLot(last, o)) {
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

  IC.Chat = { seal, drop, decline, afterReject, askCredit, planFollowUp, followUp, options, answer, offerLine, meetAt, lastOffer, haggle, haggleOdds, holdFirm, dealLine };
})(window);
