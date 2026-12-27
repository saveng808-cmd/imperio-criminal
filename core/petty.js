// Imperio Criminal — core/petty.js
// Lo de siempre cuando ya tienes banda (Era II en adelante): los clientes que te quedas tú y los apaños que te proponen.
//
// contact.mine  la seña (core/talk.js) del jugador que lo atiende en persona. Le escribe, queda y se queja como en la Era I
// phone.ownV    cuándo se te quedaron los primeros (solo pasa una vez: luego los eliges tú en Contactos)
// phone.pettyV  cuándo puede llegar el siguiente apaño          phone.pettyLast  los últimos, para no repetir
// Un apaño es un mensaje { kind: 'petty', deal, d: lo acordado, due: { v, win } si el resultado llega más tarde }.
// Cada jugador tiene los suyos. Las frases están en data/petty.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.PettyData;
  const S = IC.Staff;

  const MOST = 5; // Clientes que puede llevar en persona cada jugador. Con oficio en la calle, alguno más
  const most = (state) => MOST + IC.Trade.moreClients(state);
  const FIRST = 3; // Los que se te quedan al montar la banda
  const GAP = [230, 400]; // Minutos entre un apaño y el siguiente
  const PATIENCE = 240; // Lo que esperan tu respuesta
  const HOURS = [10, 23]; // A qué horas te los proponen
  const SCALE = [1, 1, 1.6, 2.4]; // Lo que crece el dinero con cada era

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const street = (l) => IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);
  const labia = (state) => (IC.State.getEffectiveStats(state).labia || 0);

  // =========================================================================
  // TUS CLIENTES
  // =========================================================================
  const alive = (c) => !c.ghosted && !c.blockedByPlayer;
  const me = (state) => (IC.Coop.isGuest() ? (state.talk && state.talk.me) || '' : IC.Talk.idOf(IC.Coop.getActorId()));
  // En la Era I son todos tuyos
  const isOwn = (state, c) => !!c && (!(state.era > 0) || c.mine === me(state));
  const own = (state) => (state.phone.contacts || []).filter((c) => c.mine === me(state) && alive(c));
  // Quien entra en una partida ve también los contactos del anfitrión: si lo atiende otro jugador, cómo se llama
  const other = (state, c) => (!c.mine || c.mine === me(state) ? '' : ((IC.Coop.isGuest() ? (state.talk && state.talk.people) || [] : IC.Talk.everyone(state)).find((p) => p.id === c.mine) || { name: 'Otro jugador' }).name);
  function take(state, c) {
    c.mine = me(state);
    c.by = '';
    c.handledBy = IC.Coop.getActorId(); // Lo que tenga que decir se lo dice a quien le atiende
  }
  const room = (state) => most(state) - own(state).length;

  function keep(state, contactId) {
    const c = (state.phone.contacts || []).find((x) => x.id === contactId);
    if (!(state.era > 0)) return fail('Todavía los llevas tú a todos.');
    if (!c || !alive(c)) return fail('Ese contacto ya no está en tu móvil.');
    if (c.mine === me(state)) return ok('');
    if (room(state) < 1) return fail(`Tú puedes llevar a ${most(state)}. Deja antes alguno a tu gente.`);
    take(state, c);
    return ok(`A ${IC.State.firstName(c.name)} le vendes tú.`);
  }

  // Los que mejor se llevan contigo no quieren tratar con nadie más
  function settle(state, v, summary) {
    if (state.phone.ownV) return;
    state.phone.ownV = v;
    const best = (state.phone.contacts || [])
      .filter((c) => alive(c) && !c.mine && IC.Coop.handlesContact(state, c) && (c.deals || 0) > 0 && (c.trust || 0) >= 40)
      .sort((a, b) => (b.trust || 0) - (a.trust || 0) || b.deals - a.deals)
      .slice(0, Math.min(FIRST, room(state)));
    if (!best.length) return;
    best.forEach((c) => take(state, c));
    const names = best.map((c) => IC.State.firstName(c.name));
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0];
    const text = pick(D.STAY);
    note(state, best[0], text, v, summary, [
      { from: 'client', text, vMin: v },
      { from: 'note', text: `${names.length > 1 ? `${list} siguen` : `${list} sigue`} siendo cosa tuya. En Contactos eliges a quién atiendes tú`, vMin: v },
    ]);
  }

  // =========================================================================
  // LOS APAÑOS
  // =========================================================================
  // make: lo que propone, o null si ahora no pega     opts: lo que puedes contestar     run: qué pasa
  // En run, x trae: state, c (quien escribe), d, v y las manos: cash, trust, say, wait, chance
  const free = (state, g) => S.lots(state).filter((l) => l.grams >= g);
  const haggle = (state, c, base) => clamp(base + (labia(state) - 5) * 0.05 + ((c.trust || 40) - 50) * 0.004, 0.1, 0.92);
  const poor = (state, n) => (state.cash < n ? 'No te llega' : '');
  const stockWhy = (state, d) => (S.lots(state).some((l) => l.strainId === d.strainId && l.qualityId === d.qualityId && l.grams >= d.g) ? '' : 'Ya no te queda');
  // Lo que daría por un gramo, sin pasarse nunca de lo que pagaría en persona
  const fair = (c, l, k) => Math.min(street(l) * k, IC.People.topUnit(c, l.strainId, { q: l.qualityId, seen: true }));
  const withLot = (l, g, more) => Object.assign({ strainId: l.strainId, qualityId: l.qualityId, g, st: strainName(l.strainId) }, more);

  // Sale del almacén y se cobra: cuenta como cualquier otra venta
  function sell(x, cash) {
    const { state, d } = x;
    IC.State.removeInventoryLot(state, d.strainId, d.qualityId, d.g);
    IC.Market.sold(state, d.strainId, d.g);
    IC.Climb.count(state, 'sold', d.g);
    IC.Quests.on(state, 'sale', { g: d.g });
    if (cash) x.cash(cash);
  }

  const DEALS = {
    prestamo: {
      w: 3,
      make(state, c, k) {
        const n = round5(rnd(30, 90) * k);
        return { n, m: round5(n * (1.2 + Math.random() * 0.15)) };
      },
      odds: (c, half) => clamp(0.42 + (c.trust || 40) * 0.005 + (half ? 0.08 : 0), 0.3, 0.94),
      opts(state, c, d) {
        const h = Math.round(d.n / 2);
        return [
          { id: 'si', label: `Dejarle ${d.n} €`, hint: `Te devuelve ${d.m}`, cost: d.n, chance: DEALS.prestamo.odds(c), why: poor(state, d.n) },
          { id: 'mitad', label: `Dejarle ${h} €`, hint: `Te devuelve ${Math.round(d.m / 2)}`, cost: h, chance: DEALS.prestamo.odds(c, true), why: poor(state, h) },
          { id: 'no', label: 'No le dejas nada', hint: 'Le sentará regular' },
        ];
      },
      run(x, o) {
        if (o === 'no') return x.trust(-2), 'no';
        if (o === 'mitad') Object.assign(x.d, { n: Math.round(x.d.n / 2), m: Math.round(x.d.m / 2) });
        x.d.k = Math.round(x.d.n * 0.5);
        x.cash(-x.d.n);
        x.trust(3);
        x.tell(`le presto ${x.d.n} €`);
        x.wait(rnd(900, 1500), x.chance);
        return o;
      },
      later: (x, win) => (x.cash(win ? x.d.m : x.d.k), x.trust(win ? 3 : -4)),
    },
    reventa: {
      w: 3,
      make(state, c, k) {
        const n = round5(rnd(40, 120) * k);
        return { n, m: round5(n * (1.35 + Math.random() * 0.3)), k: round5(n * 0.75) };
      },
      opts: (state, c, d) => [
        { id: 'si', label: `Comprar por ${d.n} €`, hint: `Si va bien, mañana ${d.m} €`, cost: d.n, chance: 0.75, why: poor(state, d.n) },
        { id: 'regatea', label: `Ofrecer ${d.k} €`, hint: 'Que te lo acepte depende de tu Labia', cost: d.k, chance: haggle(state, c, 0.5), why: poor(state, d.k) },
        { id: 'no', label: 'Pasar' },
      ],
      run(x, o) {
        if (o === 'no') return 'no';
        if (o === 'regatea') {
          if (!x.roll()) return 'regateaMal';
          x.d.n = x.d.k;
        }
        x.cash(-x.d.n);
        x.tell(`compro algo por ${x.d.n} € para revenderlo mañana`);
        const paid = x.d.n;
        x.d.back = round5(paid * 0.65);
        x.wait(rnd(600, 1200), 0.75);
        return o === 'si' ? 'si' : 'regateaBien';
      },
      later(x, win) {
        x.d.k = x.d.back;
        x.cash(win ? x.d.m : x.d.back);
      },
    },
    caja: {
      w: 2,
      when: (state) => state.heat < 70,
      make(state, c, k) {
        const n = round5(rnd(30, 60) * k);
        return { n, k: round5(n * 1.8) };
      },
      opts: (state, c, d) => [
        { id: 'si', label: `Guardarla por ${d.n} €`, hint: 'Una de cada cinco trae problemas' },
        { id: 'doble', label: `Pedirle ${d.k} €`, hint: 'Depende de tu Labia', chance: haggle(state, c, 0.42) },
        { id: 'no', label: 'No quieres cajas' },
      ],
      run(x, o) {
        if (o === 'no') return 'no';
        if (o === 'doble') {
          if (!x.roll()) return 'dobleMal';
          x.d.n = x.d.k;
        }
        x.tell('le guardo una caja hasta mañana');
        x.wait(rnd(700, 1000), 0.8);
        return o === 'si' ? 'si' : 'dobleBien';
      },
      later(x, win) {
        x.cash(x.d.n);
        if (!win) x.state.heat = clamp(x.state.heat + 7, 0, 100);
      },
    },
    muestra: {
      w: 2.5,
      make(state, c) {
        const l = pick(free(state, 12));
        const g = rnd(2, 3);
        return l ? withLot(l, g, { n: Math.max(1, Math.floor(fair(c, l, 0.95) * g)) }) : null;
      },
      opts: (state, c, d) => [
        { id: 'si', label: `Invitar tú a ${d.g} g`, hint: 'Más fácil que se quede', chance: 0.7, why: stockWhy(state, d) },
        { id: 'paga', label: `Que pague ${d.n} €`, hint: 'Cobras, pero convence menos', chance: 0.4, why: stockWhy(state, d) },
        { id: 'no', label: 'Nada de muestras' },
      ],
      run(x, o) {
        if (o === 'no') return 'no';
        sell(x, 0);
        if (o === 'paga') x.cash(x.d.n);
        x.tell(`${x.d.g} g de ${x.d.st} para alguien que quiere probarla`);
        x.wait(rnd(150, 320), o === 'si' ? 0.7 : 0.4);
        return o;
      },
      later(x, win) {
        const f = win && IC.Road.addFriend(x.state, `De parte de ${IC.State.firstName(x.c.name)}`);
        if (!f) return false;
        if (room(x.state) > 0) take(x.state, f);
        x.d.name = f.name;
        if (!f.mine) S.shareContacts(x.state);
        return true;
      },
    },
    fiesta: {
      w: 4,
      make(state, c) {
        const g = rnd(8, 18);
        const l = pick(free(state, g + 5));
        if (!l) return null;
        const unit = fair(c, l, 0.8 + Math.random() * 0.12);
        const top = fair(c, l, 1.02);
        return withLot(l, g, { n: Math.max(5, Math.floor(unit * g)), k: Math.max(6, Math.floor(top * g)) });
      },
      opts: (state, c, d) => [
        { id: 'si', label: `Vendérselo por ${d.n} €`, why: stockWhy(state, d) },
        d.k > d.n ? { id: 'sube', label: `Pedirle ${d.k} €`, hint: 'Depende de tu Labia', chance: haggle(state, c, 0.48), why: stockWhy(state, d) } : null,
        { id: 'no', label: 'Hoy no' },
      ],
      run(x, o) {
        if (o === 'no') return 'no';
        if (o === 'sube' && !x.roll()) return 'subeMal';
        const n = o === 'sube' ? x.d.k : x.d.n;
        sell(x, n);
        x.trust(o === 'si' ? 3 : 1);
        x.tell(`${x.d.g} g de ${x.d.st} para una fiesta`, n);
        return o === 'si' ? 'si' : 'subeBien';
      },
    },
    soplo: {
      w: 1.5,
      make: (state, c, k) => ({ n: round5(rnd(10, 25) * k) }),
      opts: (state, c, d) => [
        { id: 'si', label: `Pagarle ${d.n} €`, cost: d.n, why: poor(state, d.n) },
        { id: 'gratis', label: 'Que te lo cuente gratis', hint: 'Depende de tu Labia', chance: haggle(state, c, 0.4) },
        { id: 'no', label: 'No te hace falta' },
      ],
      run(x, o) {
        if (o === 'no') return 'no';
        if (o === 'gratis' && !x.roll()) return x.trust(-2), 'gratisMal';
        const text = IC.Police.learnRandom(x.state);
        // Si ya las tenías todas apuntadas, no te cobra
        x.d.soplo = text ? text.replace(/^Apuntas una patrulla: /, 'Patrulla en ') : 'Lo que yo sé ya lo tienes tú apuntado. Guárdate el dinero.';
        if (text && o === 'si') x.cash(-x.d.n);
        if (text) x.tell('me ha contado por dónde pasa una patrulla');
        return o === 'si' ? 'si' : 'gratisBien';
      },
    },
    sobrante: {
      w: 2,
      make(state, c) {
        const strainId = pick(Object.keys(IC.Catalog.WEED_STRAINS).filter((id) => !IC.Breed.isMade(id)));
        const l = { strainId, qualityId: Math.random() < 0.6 ? 'neutra' : 'buena' };
        const g = round5(rnd(10, 30));
        const n = Math.round(street(l) * g * (0.62 + Math.random() * 0.1));
        return IC.State.canFitInventoryLot(state, strainId, l.qualityId, g) ? withLot(l, g, { n, k: Math.round(n * 0.85) }) : null;
      },
      opts(state, c, d) {
        const full = IC.State.canFitInventoryLot(state, d.strainId, d.qualityId, d.g) ? '' : 'No cabe en el almacén';
        return [
          { id: 'si', label: `Comprarla por ${d.n} €`, hint: `En la calle vale ${IC.State.dots(Math.round(street(d) * d.g))}`, cost: d.n, why: full || poor(state, d.n) },
          { id: 'regatea', label: `Ofrecer ${d.k} €`, hint: 'Depende de tu Labia', cost: d.k, chance: haggle(state, c, 0.5), why: full || poor(state, d.k) },
          { id: 'no', label: 'No la quieres' },
        ];
      },
      run(x, o) {
        if (o === 'no') return 'no';
        if (o === 'regatea' && !x.roll()) return 'regateaMal';
        const n = o === 'si' ? x.d.n : x.d.k;
        IC.State.addInventoryLot(x.state, x.d.strainId, x.d.qualityId, x.d.g, 'loose');
        x.cash(-n);
        x.tell(`le compro ${x.d.g} g de ${x.d.st} por ${n} €`);
        return o === 'si' ? 'si' : 'regateaBien';
      },
    },
    mudanza: {
      w: 2,
      make: (state, c, k) => {
        const n = round5(rnd(30, 55) * k);
        return { n, k: Math.round(n / 2) };
      },
      opts(state, c, d) {
        const mate = helper(state);
        return [
          { id: 'si', label: `Ir tú por ${d.n} €`, hint: 'Una hora y 20 de energía', why: state.energy < 20 ? 'Necesitas 20 de energía' : '' },
          { id: 'manda', label: `Mandar a ${mate ? IC.State.firstName(mate.name) : 'alguien'}`, hint: `Te quedas ${d.k} €. No le hará gracia`, why: mate ? '' : 'No hay nadie libre' },
          { id: 'no', label: 'No puedes' },
        ];
      },
      run(x, o) {
        if (o === 'no') return 'no';
        if (o === 'manda') {
          IC.Crew.shift(helper(x.state), -2);
          x.cash(x.d.k);
          x.tell('mando a alguien a cargar muebles', x.d.k);
          return 'manda';
        }
        x.state.energy = clamp(x.state.energy - 20, 0, 100);
        IC.State.spend(x.state, 60);
        IC.Skills.practice(x.state, 'fuerza', 0.15);
        x.cash(x.d.n);
        x.trust(4);
        x.tell('le ayudo con una mudanza', x.d.n);
        return 'si';
      },
    },
    trueque: {
      w: 1.5,
      make(state) {
        const g = rnd(3, 6);
        const l = pick(free(state, g + 5));
        const seed = pick(Object.keys(IC.Catalog.WEED_STRAINS).filter((id) => !IC.Breed.isMade(id)));
        return l && state.grow && state.grow.seeds ? withLot(l, g, { seedId: seed, seed: strainName(seed), k: 2 }) : null;
      },
      opts: (state, c, d) => [
        { id: 'si', label: `Cambiar ${d.g} g por ${d.k} semillas`, hint: `Tu hierba vale ${Math.round(street(d) * d.g)} €`, why: stockWhy(state, d) },
        { id: 'no', label: 'No te interesa' },
      ],
      run(x, o) {
        if (o === 'no') return 'no';
        sell(x, 0);
        const seeds = x.state.grow.seeds;
        seeds[x.d.seedId] = (seeds[x.d.seedId] || 0) + x.d.k;
        x.trust(2);
        x.tell(`${x.d.g} g de ${x.d.st} por ${x.d.k} semillas de ${x.d.seed}`);
        return 'si';
      },
    },
  };
  const helper = (state) => state.henchmen.filter((h) => h.life && h.work && IC.Crew.isFree(h) && !h.work.trip && !h.activeRoute).sort((a, b) => b.loyalty - a.loyalty)[0] || null;

  // =========================================================================
  // CUÁNDO LLEGAN Y QUÉ PASA
  // =========================================================================
  const fill = (text, d) => text.replace(/\{(\w+)\}/g, (_, k) => (typeof d[k] === 'number' ? IC.State.dots(d[k]) : d[k] || ''));
  let count = 0;
  const newId = (kind) => `msg_${kind}_${Date.now()}_${(count += 1)}_${rnd(100, 999)}`;

  function note(state, c, text, v, summary, log) {
    const msg = { id: newId('petty_note'), contactId: c.id, sender: c.name, roleTag: c.relation, kind: 'boss_note', text, status: 'unread', ts: IC.State.nowSec(), vMin: v, expiresAtV: 0 };
    if (log) msg.chatLog = log;
    IC.Actions.pushPhoneMessage(state, msg);
    if (summary) summary.newPhoneMsg = msg;
  }

  const busy = (state, c) => state.phone.messages.some((m) => m.contactId === c.id && (['unread', 'accepted'].includes(m.status) || m.due));

  function offer(state, v, summary) {
    const people = (state.phone.contacts || []).filter(
      (c) => alive(c) && !other(state, c) && (c.deals || 0) > 0 && (c.trust || 0) >= 35 && !busy(state, c) && IC.People.isAwake(c, v) && !IC.People.isAway(state, c, v) && !(IC.People.grudge(c, v) || {}).open
    );
    if (!people.length) return false;
    // Los tuyos te lo cuentan antes a ti que los que lleva tu gente
    const c = pick(people.concat(...people.filter((x) => isOwn(state, x)).map((x) => [x, x, x])));
    const last = state.phone.pettyLast || [];
    const all = Object.keys(DEALS)
      .filter((id) => !last.includes(id) && (!DEALS[id].when || DEALS[id].when(state)))
      .map((id) => ({ id, r: Math.random() ** (1 / DEALS[id].w) }))
      .sort((a, b) => b.r - a.r);
    for (const { id } of all) {
      const d = DEALS[id].make(state, c, SCALE[state.era] || 1);
      if (!d) continue;
      state.phone.pettyLast = [id].concat(last).slice(0, 4);
      const text = fill(pick(D[id].ask), d);
      const msg = {
        id: newId('petty'), contactId: c.id, sender: c.name, roleTag: D[id].name, kind: 'petty', deal: id, d, text,
        chatLog: [{ from: 'client', text, vMin: v }], status: 'unread', ts: IC.State.nowSec(), vMin: v, expiresAtV: v + PATIENCE,
      };
      IC.Actions.pushPhoneMessage(state, msg);
      summary.newPhoneMsg = msg;
      return true;
    }
    return false;
  }

  // Lo mueve el reloj de cada jugador
  function tick(state, isOffline, summary) {
    if (!(state.era > 0) || !state.phone) return;
    const v = vNow(state);
    const P = state.phone;
    P.messages.filter((m) => m.kind === 'petty').forEach((m) => {
      if (m.due && v >= m.due.v) finish(state, m, v, summary);
      else if (m.status === 'expired' && !m.late) {
        m.late = 1;
        m.chatLog.push({ from: 'client', text: pick(D.LATE), vMin: v });
      }
    });
    if (isOffline) return;
    settle(state, v, summary);
    if (!P.pettyV) P.pettyV = v + rnd(60, 140);
    if (v < P.pettyV) return;
    const hour = (v % 1440) / 60;
    const open = P.messages.some((m) => m.kind === 'petty' && m.status === 'unread');
    const sent = hour >= HOURS[0] && hour < HOURS[1] && !open && !IC.Police.blocked(state) && offer(state, v, summary);
    P.pettyV = v + (sent ? rnd(GAP[0], GAP[1]) : 30);
  }

  const contactOf = (state, msg) => (state.phone.contacts || []).find((c) => c.id === msg.contactId) || null;
  function hands(state, msg, c, v) {
    return {
      state, c, d: msg.d, v,
      cash: (n) => IC.Books.move(state, 'apanos', n),
      trust: (n) => (c.trust = clamp((c.trust || 40) + n, 0, 100)),
      // live: mientras quede algo pendiente, esta conversación no se olvida
      wait: (mins, p) => ((msg.due = { v: v + mins, win: Math.random() < p }), (msg.live = 1)),
      tell: (item, cash) => IC.Tell.say(state, 'apano', { who: c.name, item, cash: cash || 0 }, msg.id),
    };
  }

  // Lo que puedes contestar: { id, label, hint, cost, chance, why }
  function options(state, msg) {
    const c = msg && contactOf(state, msg);
    if (!c || msg.kind !== 'petty' || msg.status !== 'unread' || !DEALS[msg.deal]) return [];
    return DEALS[msg.deal].opts(state, c, msg.d).filter(Boolean);
  }

  function answer(state, msgId, choice) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    const o = options(state, msg).find((x) => x.id === choice);
    if (!o) return fail('Eso ya está hablado.');
    if (o.why) return fail(`${o.why}.`);
    const v = vNow(state);
    const c = contactOf(state, msg);
    const x = hands(state, msg, c, v);
    const T = D[msg.deal];
    const before = state.cash;
    // Con dos cosas en juego (que acepte y que luego salga bien) el porcentaje es el de lo primero
    x.chance = o.chance;
    x.roll = () => {
      const win = Math.random() < o.chance;
      IC.Skills.practice(state, 'labia', win ? 0.12 : 0.06);
      IC.Trade.did(state, 'chaval', 1);
      return win;
    };
    const said = fill(pick(T.say[choice]), msg.d);
    const how = DEALS[msg.deal].run(x, choice);
    msg.status = 'done';
    msg.how = how;
    msg.chatLog.push({ from: 'me', text: said, vMin: v }, { from: 'client', text: fill(pick(T.back[how]), msg.d), vMin: v });
    const moved = Math.round(state.cash - before);
    if (moved) msg.chatLog.push({ from: 'note', text: `${moved > 0 ? '+' : '-'}${IC.State.dots(Math.abs(moved))} €`, vMin: v });
    if (moved || msg.due) IC.State.addLog(state, `${T.name}, con ${c.name}${moved ? `: ${moved > 0 ? '+' : '-'}${IC.State.dots(Math.abs(moved))} €` : ''}.`, 'info');
    return ok('', { gained: Math.max(0, moved) });
  }

  function finish(state, msg, v, summary) {
    const { win } = msg.due;
    const def = DEALS[msg.deal];
    delete msg.due;
    delete msg.live;
    // Aunque ya no esté en tu móvil, lo hablado se paga
    const c = contactOf(state, msg) || { id: msg.contactId, name: msg.sender, relation: '', trust: 40 };
    const before = state.cash;
    const x = hands(state, msg, c, v);
    const well = def.later(x, win) === false ? false : win;
    const moved = Math.round(state.cash - before);
    const text = fill(pick(D[msg.deal].later[well ? 'bien' : 'mal']), msg.d);
    const log = [{ from: 'client', text, vMin: v }];
    if (moved) log.push({ from: 'note', text: `+${IC.State.dots(moved)} €`, vMin: v });
    note(state, c, text, v, summary, log);
    IC.State.addLog(state, `${D[msg.deal].name}, con ${c.name}${moved ? `: +${IC.State.dots(moved)} €` : ''}.`, well ? 'success' : 'warning');
    if (moved) x.tell(`${D[msg.deal].name.toLowerCase()}, terminado`, moved);
  }

  IC.Actions.answerPetty = (state, msgId, choice) => {
    const res = answer(state, msgId, choice);
    if (res.ok) IC.State.saveState(state);
    return res;
  };

  IC.Petty = { MOST, most, DEALS, isOwn, own, other, room, keep, take, tick, options, offer };
})(window);
