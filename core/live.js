// Imperio Criminal — core/live.js
// Tu gente, en directo desde la Era II: en qué sitio de la ciudad vende cada uno, lo que te van preguntando mientras
// trabajan y lo que pasa según lo que contestes. Los textos están en data/live.js y lo que se ve, en ui/live.js.
//
// state.live = {
//   atV, nextV: cuándo toca la siguiente · n: cuántas van
//   cur:   la que espera respuesta { id, kind, who, d, v, untilV, text, ask, told, place, step, asked, wait }
//          ask: lo primero que preguntó; told: lo último que contó antes de «Espera, que voy»
//   last:  cómo acabó la última { id, who, name, face, you, text, chips, by, v }
//   later: lo que traerá cola { v, kind, who, d }
//   seen:  cuándo salió cada una · heard: las últimas frases, para no repetirlas · who: los últimos clientes
//   eyes:  sitios donde alguien os avisa de la policía { sitio: hasta cuándo } · cat: el gato del local, si se quedó
//   rules: las normas de la casa { kind: { o: la respuesta, v, n: veces, cash: lo que ha dejado } }
//   told:  lo último que habéis contestado, para poder hacerlo norma [{ kind, o }] · often: cada cuánto os preguntan
// }
// En h.work: spot { id, untilV, mine } dónde está si no va por libre · rest { untilV, why } · boost { k, untilV } · askV · helpV
//
// Es de todos los jugadores: el reloj solo lo mueve el anfitrión y contesta cualquiera.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.LiveData;

  const DAY = 1440;
  const LONG_AGO = -99999;
  const PLACES = ['esquina', 'callejon', 'parque'];
  const GAP = [130, 220]; // Minutos entre una consulta y la siguiente
  const BREATH = 14; // Lo que se espera si te acaba de llegar otra cosa que pide respuesta
  const STAY = [75, 120]; // Lo que espera tu respuesta
  const WAIT = 90; // Lo que te espera si dices que vas
  const CROWD = 1.3; // Donde hay ambiente se vende más
  const HELP = { mins: 45, energy: 8, every: 240 };

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const chance = (p) => Math.random() < p;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  const mix = (arr) => arr.map((x) => ({ x, r: Math.random() })).sort((a, b) => a.r - b.r).map((o) => o.x);
  const hash01 = (text) => (IC.State.hashString(text) % 10007) / 10007;
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hourOf = (v) => (((v % DAY) + DAY) % DAY) / 60;
  const first = (h) => IC.State.firstName(h.name);
  const euros = (n) => `${IC.State.dots(Math.round(n))} €`;
  const weight = (g) => (g > 999 ? IC.State.formatWeight(g) : `${Math.round(g)} g`);
  const placeName = (id) => IC.Barrio.placeName(id);
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const lineageOf = (id) => (IC.Catalog.WEED_STRAINS[id] || {}).lineage || 'hibrida';
  const qualityOf = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const priceOf = (l) => IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);
  const byId = (state, id) => IC.Crew.byId(state, id);
  const contactOf = (state, id) => IC.Staff.contacts(state).find((c) => c.id === id) || null;

  function ensure(state) {
    if (!(state.era > 0)) return null;
    if (!state.live || typeof state.live !== 'object') {
      const v = vNow(state);
      state.live = { atV: v, nextV: v + rnd(15, 40), n: 0, cur: null, last: null, later: [], seen: {}, heard: [], who: [], eyes: {}, cat: null };
    }
    const L = state.live;
    if (!L.rules) Object.assign(L, { rules: {}, told: [], often: 'normal' });
    return L;
  }

  // =========================================================================
  // EN QUÉ SITIO ESTÁ CADA UNO
  // =========================================================================
  // Se vende de 10:00 a 4:00, en tres turnos. Sale siempre igual con los mismos datos: así todos los jugadores ven lo mismo
  const selling = (v) => hourOf(v) >= 10 || hourOf(v) < 4;
  const streetDay = (v) => Math.floor((v - 600) / DAY);
  const turnOf = (v) => (hourOf(v) >= 10 && hourOf(v) < 15 ? 0 : hourOf(v) >= 15 && hourOf(v) < 21 ? 1 : 2);
  const closing = (v) => (Math.floor((v - 240) / DAY) + 1) * DAY + 240; // Las 4:00: se acaba la noche
  const held = (h, v) => (h.work.spot && h.work.spot.untilV > v && PLACES.includes(h.work.spot.id) ? h.work.spot.id : '');

  function placesAt(state, v) {
    const out = {};
    const load = { esquina: 0, callejon: 0, parque: 0 };
    const kids = IC.Staff.onDuty(state, 'chaval');
    const cur = state.live && state.live.cur;
    const put = (h, id) => {
      out[h.id] = id;
      load[id] += 1;
    };
    // Quien te está esperando no se mueve, y quien tiene un sitio dicho por ti, tampoco
    kids.forEach((h) => {
      const id = cur && cur.who === h.id && cur.place ? cur.place : held(h, v);
      if (id) put(h, id);
    });
    kids.forEach((h) => {
      if (out[h.id]) return;
      // Quien ya tiene algo de oficio se entera de dónde hay ambiente
      const score = (id) => hash01(`${h.id}|${streetDay(v)}|${turnOf(v)}|${id}`) + (h.work.lvl >= 2 && IC.Barrio.crowdAt(state, id, v) ? 0.8 : 0) - load[id] * 0.7;
      const best = PLACES.map((id) => ({ id, n: score(id) })).sort((a, b) => b.n - a.n)[0];
      put(h, best.id);
    });
    // Los matones van con quien está en la calle: primero donde hay más gente
    const busy = PLACES.filter((id) => load[id]).sort((a, b) => load[b] - load[a]);
    IC.Staff.onDuty(state, 'maton').forEach((h, i) => busy.length && (out[h.id] = busy[i % busy.length]));
    return out;
  }
  const spotOf = (state, h, v) => placesAt(state, v === undefined ? vNow(state) : v)[h.id] || '';

  // La patrulla que hay en un sitio. Si el patrullero está pagado, como si no pasara
  const bribed = (state) => state.police.patrulleroUntil > IC.State.nowSec();
  const patrolAt = (state, id, v) => (bribed(state) ? null : IC.Police.current(state, id, v));
  const WARY = [0, 0.6, 0.75, 0.9, 1, 1];
  // ¿La ha visto venir? Las que tienes en la libreta, casi siempre. Si hay alguien vigilando para vosotros, todas
  function dodges(state, h, id, v, patrol) {
    if (((state.live && state.live.eyes) || {})[id] > v) return true;
    return hash01(`${h.id}|${patrol.key}`) < (patrol.known ? WARY[h.work.lvl] : h.work.lvl >= 5 ? 0.4 : 0);
  }

  const resting = (h, v) => (h.work.rest && h.work.rest.untilV > v ? h.work.rest : null);
  // Cómo está en su sitio ahora: { id, off: por qué no vende, crowd, patrol }. at: placesAt, si ya se ha mirado
  function standing(state, h, v, at) {
    const id = selling(v) ? (at || placesAt(state, v))[h.id] : '';
    if (!id) return null;
    const rest = resting(h, v);
    const patrol = patrolAt(state, id, v);
    const aside = !!patrol && dodges(state, h, id, v, patrol);
    return { id, off: rest ? rest.why : aside ? 'Esperando a que pase la patrulla' : '', rest: !!rest, aside, patrol, crowd: IC.Barrio.crowdAt(state, id, v) };
  }

  // Lo que le empuja o le frena el sitio donde está. 0 = ahora no vende (core/staff.js)
  function pace(state, h, v) {
    const at = placesAt(state, v);
    const s = standing(state, h, v, at);
    if (!s || s.off) return 0;
    const kids = IC.Staff.onDuty(state, 'chaval');
    const here = kids.filter((x) => at[x.id] === s.id).length;
    const fair = Math.ceil(kids.length / PLACES.length);
    const boost = h.work.boost && h.work.boost.untilV > v ? h.work.boost.k : 1;
    return (s.crowd ? CROWD : 1) * Math.pow(0.85, Math.max(0, here - fair)) * IC.Ties.pace(state, h, at, s.id) * IC.Foe.pace(state, s.id) * boost * clamp(1 / IC.Fest.mod(state, 'gente', s.id, v), 0.8, 1.2);
  }
  // Lo que se la juega: poco, menos cuando tiene a la policía delante y no la ha visto venir
  function danger(state, h, v) {
    const s = standing(state, h, v);
    return s && s.patrol && !s.aside ? 5 : 0.6;
  }

  // Lo que está haciendo, en una línea. null = lo de siempre
  function doing(state, h, v) {
    const cur = state.live && state.live.cur;
    if (cur && cur.who === h.id) return { text: cur.wait ? `Te espera en ${placeName(cur.place)}` : 'Espera que le contestes', tone: 'ok' };
    const rest = resting(h, v);
    if (rest) return { text: rest.why, tone: 'idle' };
    if (h.role === 'maton') {
      const id = selling(v) && spotOf(state, h, v);
      return id ? { text: `Con tu gente en ${placeName(id)}`, tone: 'ok' } : null;
    }
    if (h.role !== 'chaval') return null;
    const s = standing(state, h, v);
    const w = h.work;
    const busy = w.act && v - (w.actV || 0) < 45 ? w.act : 'Vendiendo'; // «Con Dani en La Esquina»
    return s && { text: s.off || `${busy} en ${placeName(s.id)}`, tone: s.off ? 'idle' : 'ok' };
  }
  // Para decir dónde le han parado (core/crew.js). '' si no estaba en la calle
  const where = (state, h) => (h.work && spotOf(state, h) ? placeName(spotOf(state, h)) : '');

  // Quién hay en un sitio, para dibujarlo. Quien se aparta de una patrulla o está a otra cosa no sale
  function peopleAt(state, id, places) {
    const v = vNow(state);
    if (!(state.era > 0) || !state.staff || !selling(v)) return [];
    const at = places || placesAt(state, v);
    const cur = (state.live || {}).cur;
    const asks = (h) => !!cur && cur.who === h.id;
    return IC.Staff.onDuty(state, 'chaval')
      .concat(IC.Staff.onDuty(state, 'maton'))
      .filter((h) => at[h.id] === id && (asks(h) || (!resting(h, v) && !(h.role === 'chaval' && standing(state, h, v, at).off))))
      .map((h) => ({ h, asks: asks(h) }))
      .sort((a, b) => b.asks - a.asks);
  }

  // Lo que sabes de un sitio para mandar a alguien: el ambiente, la próxima patrulla apuntada y con quién se va a encontrar
  function known(state, id, h) {
    const v = vNow(state);
    const crowd = IC.Barrio.crowdAt(state, id, v);
    const soon = crowd ? null : IC.Barrio.today(state).find((o) => o.zone === id && o.fromV > v && o.fromV - v < 240);
    const now = IC.Police.between(state, id, v, v).find((x) => x.known);
    const next = now ? null : IC.Police.nextKnown(state, id);
    const parts = [];
    if (crowd) parts.push(`${crowd.text} hasta las ${IC.State.formatVirtualHM(crowd.toV)}`);
    else if (soon) parts.push(`${soon.text} desde las ${IC.State.formatVirtualHM(soon.fromV)}`);
    if (now) parts.push('patrulla ahora mismo');
    else if (next && next.startV - v < 360) parts.push(`patrulla a las ${IC.State.formatVirtualHM(next.startV)}`);
    const who = h ? IC.Ties.hint(state, h, id) : '';
    if (who) parts.push(who);
    const text = parts.join(' · ') || 'nada apuntado';
    return { text: text.charAt(0).toUpperCase() + text.slice(1), crowd: !!crowd, patrol: !!now };
  }

  // =========================================================================
  // LO QUE HACE FALTA PARA CADA CONSULTA
  // =========================================================================
  const stock = (state, h) => IC.Staff.lots(state, false, h || 'crew');
  const lotOf = (state, d) => stock(state).find((l) => l.strainId === d.strain && l.qualityId === d.q) || null;
  const bestLot = (state, g, ok) => stock(state).find((l) => l.grams >= g && (!ok || ok(l))) || null;

  // Un cliente suyo que esté despierto y no haya salido hace poco
  function someone(state, h, v, good) {
    const used = state.live.who;
    const list = IC.Staff.clientsOf(state, h).filter((c) => !used.includes(c.id) && IC.People.isAwake(c, v) && !IC.People.isAway(state, c, v) && (!good || good(c, IC.People.peek(c, v))));
    return list.length ? pick(list) : null;
  }
  // Lo que se llevaría: lo que le gusta, si queda, y la cantidad de siempre
  function dealFor(state, c, v, most) {
    const p = IC.People.peek(c, v).p;
    const g = clamp(rnd(p.minG, p.maxG), 1, most || 6);
    const lot = (c.liked && bestLot(state, g, (l) => l.strainId === c.liked.strainId)) || pick(stock(state).filter((l) => l.grams >= g).slice(0, 3));
    if (!lot) return null;
    return { strain: lot.strainId, q: lot.qualityId, g, n: Math.max(3, Math.round(g * priceOf(lot) * 1.1)), client: c.id };
  }
  const nameOf = (c) => IC.State.firstName(c.name);
  // w: los huecos del texto, ya escritos
  function wordsOf(d, c) {
    return Object.assign({ g: weight(d.g || 0), cepa: d.strain ? strainName(d.strain) : '', n: euros(d.n || 0), k: euros(d.k || 0) }, c ? { cliente: nameOf(c) } : {});
  }
  // De las variedades que hay, unas cuantas distintas para elegir. must: una de esta familia tiene que estar (near: o un híbrido)
  function choices(state, must, g, near) {
    const seen = {};
    const all = mix(stock(state).filter((l) => l.grams >= g && !seen[l.strainId] && (seen[l.strainId] = true)));
    const fit = all.find((l) => lineageOf(l.strainId) === must) || (near && all.find((l) => lineageOf(l.strainId) === 'hibrida'));
    const other = all.filter((l) => l !== fit && lineageOf(l.strainId) !== must);
    if (!fit || !other.length) return null;
    return mix([fit].concat(other.slice(0, 2))).map((l) => ({ id: `s:${l.strainId}`, x: strainName(l.strainId), strain: l.strainId, q: l.qualityId }));
  }
  const otherPlaces = (id) => PLACES.filter((p) => p !== id);
  const stranger = (state, male) => {
    const list = IC.Crew.withHostPhone(state, () => IC.Road.strangers(state)).filter((c) => !male || !IC.Voice.isFemale(c));
    return list.length ? pick(list) : null;
  };
  // Las plantas que lleva un jardinero
  const plantsOf = (state, h, good) => IC.Staff.roomsOf(state, h).filter((id) => state.grow[id] && state.grow[id].status === 'growing' && (!good || good(state.grow[id], id)));
  const plantWords = (state, id) => ({ cepa: strainName(state.grow[id].strainId), cuarto: IC.Rooms.place(state, id) });

  // =========================================================================
  // LO QUE HACE CADA RESPUESTA
  // =========================================================================
  // x: con lo que se cambia la partida. Cada cambio deja una ficha con lo que ha pasado
  function kit(state, h, d) {
    const v = vNow(state);
    const L = state.live;
    const chips = [];
    const chip = (t, k) => chips.push({ t, k: k || '' });
    const sign = (n) => (n > 0 ? '+' : '−');
    const x = {
      state, h, d, v, chips, chip, stay: false, words: {},
      sum: 0, // Lo que ha dejado o costado
      hot: false, // Ha subido el Calor
      ruled: false, // Lo ha decidido una norma
      client: d.client ? contactOf(state, d.client) : null,
      other: d.other ? byId(state, d.other) : null, // De quién te está hablando (core/ties.js)
      cash(n) {
        if (!n) return;
        const real = n < 0 ? -Math.min(Math.floor(state.cash), -n) : n;
        IC.Books.move(state, n > 0 ? 'barrio' : 'gente', real);
        x.sum += real;
        chip(`${sign(n)}${euros(Math.abs(real))}`, n > 0 ? 'good' : 'bad');
      },
      // Venta suelta: sale del almacén y el dinero lo guarda hasta que se lo cobres
      sell(g, k, o) {
        const opt = o || {};
        const lot = opt.lot || lotOf(state, opt.d || d) || bestLot(state, 1);
        const n = lot ? Math.min(Math.round(g), Math.floor(lot.grams)) : 0;
        if (n < 1) return 0;
        const paid = Math.max(1, Math.round(opt.paid || n * priceOf(lot) * (k || 1)));
        IC.Staff.take(state, h, lot, n, paid, opt.client ? 'contactos' : 'barrio', v);
        if (!opt.client) state.heat = clamp(state.heat + n * 0.012, 0, 100);
        chip(`${weight(n)} vendidos`, 'good');
        const mine = paid * (1 - IC.Staff.cutOf(h) / 100);
        x.sum += mine;
        chip(`+${euros(mine)}`, 'good');
        return n;
      },
      // A un cliente, con su precio: cuenta como un pase más
      serve(g, k, who, one) {
        const c = who || x.client;
        const o = one || d;
        const lot = lotOf(state, o) || bestLot(state, 1);
        if (!c || !lot) return 0;
        const paid = Math.max(1, Math.round(g * priceOf(lot) * 1.1 * (k || 1)));
        const n = x.sell(g, 1, { lot, paid, client: true });
        if (!n) return 0;
        IC.People.onSale(c, n, paid, v);
        IC.People.remember(c, lot.strainId, lot.qualityId, paid / n);
        c.deals = (c.deals || 0) + 1;
        c.cooldownUntilV = v + 180;
        return n;
      },
      // Se lo lleva sin pagar
      lend(g) {
        const lot = lotOf(state, d) || bestLot(state, 1);
        const n = lot ? Math.min(g, Math.floor(lot.grams)) : 0;
        if (n < 1) return 0;
        IC.State.removeInventoryLot(state, lot.strainId, lot.qualityId, n);
        IC.Market.sold(state, lot.strainId, n); // Sin cobrarla, pero por el barrio anda
        if (x.client) {
          IC.People.onSale(x.client, n, 0, v);
          x.client.deals = (x.client.deals || 0) + 1;
          x.client.cooldownUntilV = v + 180;
        }
        chip(`−${weight(n)} de ${strainName(lot.strainId)}`, 'bad');
        return n;
      },
      drop(g) {
        const lot = lotOf(state, d) || bestLot(state, 1);
        const n = lot ? Math.min(g, Math.floor(lot.grams)) : 0;
        if (n < 1) return;
        IC.State.removeInventoryLot(state, lot.strainId, lot.qualityId, n);
        chip(`−${weight(n)}`, 'bad');
      },
      // Lo que cobra más tarde
      gets(n, from) {
        IC.Staff.take(state, h, null, 0, n, from || 'barrio', v);
        const mine = n * (1 - IC.Staff.cutOf(h) / 100);
        x.sum += mine;
        chip(`+${euros(mine)}`, 'good');
      },
      trust(n, who) {
        const c = who || x.client;
        if (!c) return;
        c.trust = clamp((c.trust || 40) + n, 0, 100);
        chip(`${nameOf(c)} se fía ${n > 0 ? 'más' : 'menos'}`, n > 0 ? 'good' : 'bad');
      },
      loy(n) {
        IC.Crew.shift(h, n);
        chip(n > 0 ? `${first(h)}, más a gusto` : `A ${first(h)} no le ha gustado`, n > 0 ? 'good' : 'bad');
      },
      // A la otra persona, a las dos, y lo que hay entre ellas
      mate(n) {
        IC.Crew.shift(x.other, n);
        chip(n > 0 ? `${first(x.other)}, más a gusto` : `A ${first(x.other)} no le ha gustado`, n > 0 ? 'good' : 'bad');
      },
      both(n) {
        [h, x.other].forEach((p) => IC.Crew.shift(p, n));
        const two = `${first(h)} y ${first(x.other)}`;
        chip(n > 0 ? `${two}, más a gusto` : `A ${two} no les ha gustado`, n > 0 ? 'good' : 'bad');
      },
      tie(n) {
        if (!n) return;
        IC.Ties.move(state, h, x.other, n);
        chip(n > 0 ? 'Se llevan mejor' : 'Se llevan peor', n > 0 ? 'good' : 'bad');
      },
      respect(n) {
        state.respect = Math.max(0, state.respect + n);
        chip(`${sign(n)}${Math.abs(n)} de respeto`, n > 0 ? 'good' : 'bad');
      },
      heat(n) {
        const was = state.heat;
        state.heat = clamp(was + n, 0, 100);
        const real = Math.round(Math.abs(state.heat - was));
        if (real) chip(`${sign(n)}${real} % de Calor`, n > 0 ? 'bad' : 'good');
        if (n > 0 && real) x.hot = true;
      },
      // En la carretera: llega más tarde
      delay(mins) {
        if (!h.work.trip) return;
        h.work.trip.endV += mins;
        chip(`Llega ${mins} min más tarde`, 'bad');
      },
      xp: (n) => IC.Staff.gain(state, h, n, v),
      rest(mins, why) {
        h.work.rest = { untilV: v + mins, why };
      },
      boost(k, mins) {
        h.work.boost = { k, untilV: v + mins };
        chip(k > 1 ? 'Vende más durante un rato' : 'Vende menos durante un rato', k > 1 ? 'good' : 'bad');
      },
      move(id, mins) {
        h.work.spot = { id, untilV: v + mins };
        chip(`Ahora está en ${placeName(id)}`);
      },
      // Alguien nuevo en la agenda, y lo lleva esta persona
      friend(relation, def) {
        const c = IC.Crew.withHostPhone(state, () => {
          const n = def || stranger(state);
          const made = n && IC.Road.addFriend(state, relation, n);
          if (made) made.handledBy = 'host';
          return made;
        });
        if (!c) return false;
        if (h.role === 'chaval' && IC.Staff.clientsOf(state, h).length < IC.Staff.maxContacts(h)) c.by = h.id;
        IC.Staff.shareContacts(state);
        x.words.nuevo = c.name;
        chip(`${c.name}, cliente nuevo`, 'good');
        return true;
      },
      patrol() {
        const text = IC.Police.learnRandom(state);
        if (text) chip(text.replace(/^Apuntas una patrulla: /, 'Patrulla apuntada: ').replace(/\.$/, ''), 'good');
        return !!text;
      },
      eyes(days) {
        const id = spotOf(state, h) || pick(PLACES);
        L.eyes[id] = v + days * DAY;
        chip(`En ${placeName(id)} os avisan de la policía`, 'good');
      },
      plant(id, n) {
        const b = state.grow[id];
        if (!b) return;
        b.careScore = clamp((b.careScore || 0) + n, 5, 100);
        chip(`La planta va ${n > 0 ? 'mejor' : 'peor'}`, n > 0 ? 'good' : 'bad');
      },
      later(mins, data) {
        L.later.push(Object.assign({ v: v + mins, kind: x.kind, who: h.id, d: Object.assign({ client: d.client, w: d.w }, data) }, x.ruled ? { ruled: true } : null));
      },
      cat() {
        if (!L.cat) L.cat = { name: pick(D.CATS), v };
        chip(`${L.cat.name} vive en el local`, 'good');
      },
    };
    return x;
  }

  // Lo probable que es que un cliente pague lo que se le fía: cuánto se fía, cuánto maneja y cuándo cobra
  function paysBack(c, v) {
    const n = IC.People.peek(c, v);
    const wait = n.next.days <= 1 ? 0.2 : n.next.days <= 3 ? 0.05 : -0.12;
    return clamp(0.22 + (c.trust || 40) * 0.0058 + wait + [0, -0.08, 0, 0.08, 0.12][n.p.money], 0.08, 0.96);
  }
  const caught = (x) => {
    x.drop(rnd(5, 10));
    x.heat(3);
    x.rest(60, 'Escondiéndose un rato');
  };

  // role: quién lo pregunta (si no se dice, un chaval). w: lo que sale. make: los datos, o null si ahora no pega
  // run: lo que hace la respuesta; devuelve qué te contesta. best: la buena. later: lo que pasa luego. solo: si lo arregla sin ti
  const K = {
    fiado: {
      w: 3,
      make(state, h, v) {
        const c = someone(state, h, v, (x) => !(x.owedToYou > 0));
        const d = c && dealFor(state, c, v, 5);
        return d && Object.assign(d, { w: wordsOf(d, c) });
      },
      run(x, o) {
        const c = x.client;
        if (o === 'no') {
          if (IC.People.peek(c, x.v).wallet >= x.d.n && chance(0.6)) return x.serve(x.d.g) ? 'habia' : 'nada';
          if ((c.trust || 40) < 50 && chance(0.5)) {
            x.trust(-3);
            return 'dolido';
          }
          return 'nada';
        }
        const g = x.lend(o === 'mitad' ? Math.max(1, Math.round(x.d.g / 2)) : x.d.g);
        const n = Math.max(3, Math.round((x.d.n * g) / x.d.g));
        x.trust(o === 'si' ? 4 : 1);
        const pay = clamp(IC.People.peek(c, x.v).next.atV + rnd(60, 240) - x.v, 180, 3 * DAY);
        x.later(pay, { n, good: chance(paysBack(c, x.v) + (o === 'mitad' ? 0.08 : 0)), w: Object.assign({}, x.d.w, { n: euros(n) }) });
        return o === 'si' ? 'voy' : 'mitad';
      },
      best: (x) => (x.client && paysBack(x.client, x.v) >= 0.6 ? 'si' : 'no'),
      later(x) {
        const c = x.client;
        if (!c) return '';
        if (x.d.good) {
          x.gets(x.d.n, 'contactos');
          IC.People.onDebtPaid(c, x.d.n, x.v);
          c.trust = clamp((c.trust || 40) + 2, 0, 100);
          return 'paga';
        }
        c.owedToYou = (c.owedToYou || 0) + x.d.n;
        c.debtDueAtV = 0;
        c.trust = clamp((c.trust || 40) - 5, 0, 100);
        return 'nopaga';
      },
      solo: (x) => x.serve(x.d.g),
    },

    moroso: {
      w: 5,
      meet: 'gente',
      make(state, h, v) {
        const c = someone(state, h, v, (x) => x.owedToYou >= 1);
        return c && { client: c.id, n: Math.round(c.owedToYou), w: { cliente: nameOf(c), n: euros(c.owedToYou) } };
      },
      run(x, o) {
        const c = x.client;
        const owed = Math.round(c.owedToYou || 0);
        if (o === 'deja') {
          x.trust(3);
          return 'gracias';
        }
        const has = IC.People.peek(c, x.v).wallet >= owed;
        if (has && (o === 'ya' || chance(0.5 + (c.trust || 40) * 0.005))) K.moroso.pay(x, owed);
        else if (o === 'bien') return 'nolleva';
        x.d.w.n = euros(owed);
        if (o === 'bien') return 'paga';
        x.trust(-7);
        return has ? 'duro' : 'peor';
      },
      pay(x, owed) {
        x.client.owedToYou = 0;
        x.client.debtDueAtV = 0;
        IC.People.onDebtPaid(x.client, owed, x.v);
        x.gets(owed, 'contactos');
      },
      face(x, win) {
        if (win) K.moroso.pay(x, Math.round(x.client.owedToYou || 0));
        else x.trust(-4);
      },
      best: () => 'bien',
    },

    regateo: {
      w: 3,
      make(state, h, v) {
        const c = someone(state, h, v, (x, n) => n.wallet >= 15);
        const d = c && dealFor(state, c, v, 6);
        if (!d) return null;
        const unit = d.n / d.g;
        return Object.assign(d, { w: Object.assign(wordsOf(d, c), { p: euros(unit), q: euros(Math.max(2, unit * 0.7)) }) });
      },
      run(x, o) {
        const money = IC.People.peek(x.client, x.v).p.money;
        if (o === 'baja') {
          x.serve(x.d.g, 0.8);
          x.trust(2);
          return 'baja';
        }
        if (chance(o === 'no' ? [0, 0.22, 0.58, 0.92, 0.97][money] : 0.8)) {
          if (o === 'no') x.serve(x.d.g);
          else {
            x.serve(x.d.g + 1, x.d.g / (x.d.g + 1));
            x.trust(3);
          }
          return o === 'no' ? 'paga' : 'regala';
        }
        x.trust(-1);
        return 'seva';
      },
      best: (x) => (x.client && IC.People.peek(x.client, x.v).p.money >= 2 ? 'no' : 'baja'),
      solo: (x) => x.serve(x.d.g),
    },

    agotado: {
      w: 4,
      make(state, h, v) {
        const c = someone(state, h, v, (x) => x.liked && !stock(state).some((l) => l.strainId === x.liked.strainId));
        const p = c && IC.People.peek(c, v).p;
        const g = p && clamp(rnd(p.minG, p.maxG), 1, 6);
        const opts = c && choices(state, lineageOf(c.liked.strainId), g, true);
        return opts && { client: c.id, g, was: c.liked.strainId, opts, w: { cliente: nameOf(c), cepa: strainName(c.liked.strainId) } };
      },
      run(x, o) {
        const one = x.d.opts.find((k) => k.id === o);
        if (!one) {
          x.trust(-1);
          return 'espera';
        }
        const lin = lineageOf(one.strain);
        const good = lin === lineageOf(x.d.was) || (lin === 'hibrida' && chance(0.5));
        x.words.x = one.x;
        x.serve(x.d.g, 1, null, one);
        x.trust(good ? 3 : -4);
        if (good && x.client) x.client.liked = { strainId: one.strain, qualityId: one.q, unitPrice: priceOf({ strainId: one.strain, qualityId: one.q }) * 1.1 };
        return good ? 'ok' : 'mal';
      },
      closest: (x) => x.d.opts.find((k) => lineageOf(k.strain) === lineageOf(x.d.was)) || x.d.opts.find((k) => lineageOf(k.strain) === 'hibrida') || x.d.opts[0],
      best: (x) => K.agotado.closest(x).id,
      solo: (x) => x.serve(x.d.g, 1, null, K.agotado.closest(x)),
    },

    queja: {
      w: 2,
      meet: 'gente',
      make(state, h, v) {
        const c = someone(state, h, v, (x) => (x.deals || 0) >= 1);
        const d = c && dealFor(state, c, v, 4);
        if (!d) return null;
        const tier = qualityOf(d.q).tier;
        return Object.assign(d, { legit: tier === 0 || (tier === 1 && chance(0.5)), w: wordsOf(d, c), facts: [`Lo que vendéis ahora es de calidad ${qualityOf(d.q).name.toLowerCase()}`] });
      },
      run(x, o) {
        const { legit } = x.d;
        if (o === 'paga') {
          x.trust(legit ? 8 : 1);
          return legit ? 'paga' : 'primo';
        }
        if (o === 'cambia') {
          x.drop(Math.min(3, x.d.g));
          x.trust(legit ? 5 : 1);
          return legit ? 'cambia' : 'doble';
        }
        if (legit) x.trust(-9);
        else x.serve(x.d.g);
        return legit ? 'ofende' : 'risa';
      },
      face(x, win) {
        x.trust(win ? 5 : -5);
        if (win) x.serve(x.d.g);
      },
      best: (x) => (x.d.legit ? 'cambia' : 'no'),
      solo: (x) => x.serve(x.d.g),
    },

    dosuna: {
      w: 2,
      make(state, h, v) {
        const list = mix(IC.Staff.clientsOf(state, h).filter((c) => !state.live.who.includes(c.id) && IC.People.isAwake(c, v) && !IC.People.isAway(state, c, v)));
        const left = (c) => IC.People.peek(c, v).daysLeft;
        // Uno que esté seco y otro al que le quede algo
        const a = list.find((c) => left(c) < 0.3);
        const b = a && list.find((c) => left(c) >= 0.55);
        const d = b && dealFor(state, a, v, 5);
        if (!d) return null;
        const opt = (c, o) => ({ id: `c:${c.id}`, x: nameOf(c), y: nameOf(o), who: c.id, hint: left(c) < 0.3 ? 'Se le ha acabado' : `Le queda para ${IC.People.lastsText(c, v)}` });
        return { strain: d.strain, q: d.q, g: d.g, need: a.id, client: a.id, opts: mix([opt(a, b), opt(b, a)]), w: { c1: nameOf(a), c2: nameOf(b) } };
      },
      run(x, o) {
        const [a, b] = x.d.opts.map((k) => contactOf(x.state, k.who));
        if (o === 'mitad') {
          const g = Math.max(1, Math.round(x.d.g / 2));
          x.serve(g, 1, a);
          x.serve(g, 1, b);
          return 'mitad';
        }
        const one = x.d.opts.find((k) => k.id === o);
        const c = one.who === a.id ? a : b;
        const good = one.who === x.d.need;
        Object.assign(x.words, { x: one.x, y: one.y });
        x.serve(x.d.g, good ? 1.2 : 1, c);
        x.trust(good ? 4 : -4, good ? c : c === a ? b : a);
        return good ? 'ok' : 'mal';
      },
      best: (x) => `c:${x.d.need}`,
    },

    cumple: {
      w: 1.5,
      make(state, h, v) {
        const c = someone(state, h, v, (x) => (x.deals || 0) >= 1);
        const d = c && dealFor(state, c, v, 4);
        return d && Object.assign(d, { w: wordsOf(d, c) });
      },
      run(x, o) {
        if (o === 'regala') {
          x.lend(1);
          x.trust(8);
          if (chance(0.5)) x.later(rnd(35, 100), { g: rnd(7, 12), strain: x.d.strain, q: x.d.q });
        } else if (o === 'canta') x.trust(3);
        else {
          x.serve(x.d.g, 1.3);
          x.trust(-6);
        }
        return o;
      },
      best: () => 'regala',
      later(x) {
        return x.sell(x.d.g) ? 'fiesta' : '';
      },
      solo(x) {
        x.sell(rnd(6, 10));
        x.trust(5);
      },
    },

    nuevo: {
      w: 3,
      make(state, h, v) {
        const c = someone(state, h, v, (x) => (x.deals || 0) >= 1);
        const d = c && dealFor(state, c, v, 4);
        if (!d) return null;
        const trap = chance(0.45);
        const def = trap ? null : stranger(state, true);
        return Object.assign(d, { trap, pool: def ? def.id : '', w: Object.assign(wordsOf(d, c), { pista: clue(state, 'nuevo', !trap) }) });
      },
      run(x, o) {
        const { trap } = x.d;
        if (o === 'pregunta') {
          x.stay = true;
          return chance(0.2) ? 'duda' : trap ? 'nosabe' : 'sabe';
        }
        if (o === 'no') {
          if (trap) x.xp(8);
          return trap ? 'menosmal' : 'lastima';
        }
        if (trap) {
          x.drop(x.d.g);
          x.heat(5);
          x.rest(60, 'Escondiéndose un rato');
          return 'poli';
        }
        x.sell(x.d.g);
        const def = x.d.pool && IC.Catalog.REFERRAL_POOL.find((c) => c.id === x.d.pool);
        if (def && !IC.Staff.contacts(x.state).some((c) => c.id === def.id)) x.friend(`De parte de ${x.d.w.cliente}`, def);
        return 'bien';
      },
      best: (x) => (x.d.trap ? 'no' : 'si'),
      solo: (x) => x.xp(8),
      soloIf: (d) => d.trap,
    },

    billete: {
      w: 2,
      make(state, h, v) {
        const c = someone(state, h, v);
        const d = c && dealFor(state, c, v, 5);
        if (!d || d.n > 45) return null;
        const real = chance(0.5);
        return Object.assign(d, { real, w: Object.assign(wordsOf(d, c), { pista: clue(state, 'billete', real) }) });
      },
      run(x, o) {
        const { real } = x.d;
        if (o === 'si') {
          if (real) {
            x.serve(x.d.g);
            return 'bueno';
          }
          x.lend(x.d.g);
          x.cash(-(50 - x.d.n));
          return 'falso';
        }
        if (chance(real ? 0.65 : 0.5)) {
          x.serve(x.d.g);
          if (real) x.trust(-2);
          return real ? 'monedas' : 'otro';
        }
        x.trust(-3);
        return 'seva';
      },
      best: (x) => (x.d.real ? 'si' : 'no'),
      solo: (x) => x.xp(8),
      soloIf: (d) => !d.real,
    },

    trueque: {
      w: 2,
      make(state, h, v) {
        const c = someone(state, h, v);
        const d = c && dealFor(state, c, v, 5);
        if (!d) return null;
        const all = D.KINDS.trueque.cosas;
        const i = Math.floor(Math.random() * all.length);
        return Object.assign(d, { i, w: Object.assign(wordsOf(d, c), { cosa: all[i][0], cosas: all[i][1] }) });
      },
      run(x, o) {
        const worth = D.KINDS.trueque.cosas[x.d.i][2];
        if (o === 'si') {
          x.lend(x.d.g);
          x.trust(2);
          x.later(rnd(60, 220), { i: x.d.i, m: worth ? Math.round(x.d.n * (1.4 + Math.random() * 0.8)) : 0 });
          return 'hecho';
        }
        if (chance(0.45)) {
          x.serve(x.d.g);
          return 'llevaba';
        }
        return 'seva';
      },
      best: (x) => (D.KINDS.trueque.cosas[x.d.i][2] ? 'si' : 'no'),
      later(x) {
        if (x.d.m) x.gets(x.d.m);
        x.words.m = euros(x.d.m || 0);
        return { text: D.KINDS.trueque.cosas[x.d.i][3] };
      },
    },

    pena: {
      w: 2,
      make(state) {
        const g = rnd(12, 20);
        const lot = bestLot(state, g + 5);
        if (!lot) return null;
        const hurry = chance(0.5);
        const d = { strain: lot.strainId, q: lot.qualityId, g, hurry };
        return Object.assign(d, { w: Object.assign(wordsOf(d), { pista: clue(state, 'pena', hurry) }) });
      },
      run(x, o) {
        const { hurry, g } = x.d;
        if (o === 'baja') {
          x.sell(g, 0.82);
          return hurry ? 'barato' : 'trato';
        }
        if (hurry || (o === 'normal' && chance(0.4))) {
          x.sell(g, o === 'sube' ? 1.25 : 1);
          return o === 'sube' ? 'caro' : 'normal';
        }
        return 'sevan';
      },
      best: (x) => (x.d.hurry ? 'sube' : 'baja'),
    },

    turistas: {
      w: 2,
      hours: [11, 21],
      make(state) {
        const g = rnd(2, 4);
        const lot = bestLot(state, g + 3);
        if (!lot) return null;
        const rich = chance(0.5);
        const d = { strain: lot.strainId, q: lot.qualityId, g, rich };
        return Object.assign(d, { w: Object.assign(wordsOf(d), { pista: clue(state, 'turistas', rich) }) });
      },
      run(x, o) {
        if (o === 'nada') return 'nada';
        if (o === 'foto' && !x.d.rich) return 'timo';
        x.sell(x.d.g, o === 'foto' ? 2 : 1);
        return o;
      },
      best: (x) => (x.d.rich ? 'foto' : 'aqui'),
    },

    familia: {
      w: 3,
      make(state) {
        const want = pick(['indica', 'sativa']);
        const g = rnd(3, 6);
        const opts = choices(state, want, g);
        return opts && { want, g, opts, w: {}, text: want };
      },
      run(x, o) {
        const one = x.d.opts.find((k) => k.id === o);
        const lin = lineageOf(one.strain);
        const good = lin === x.d.want;
        x.sell(lin === 'hibrida' ? Math.ceil(x.d.g / 2) : x.d.g, good ? 1.15 : 0.95, { d: one });
        if (good) x.xp(8);
        else if (lin !== 'hibrida') x.respect(-1);
        return good ? `ok_${x.d.want}` : lin === 'hibrida' ? 'tibio' : `mal_${x.d.want}`;
      },
      best: (x) => (x.d.opts.find((k) => lineageOf(k.strain) === x.d.want) || {}).id,
      solo: (x) => x.sell(x.d.g, 1.1, { d: x.d.opts.find((k) => lineageOf(k.strain) === x.d.want) }),
      soloIf: (d) => d.want === 'indica',
    },

    lupa: {
      w: 2,
      make(state) {
        const g = rnd(5, 9);
        const lot = pick(stock(state).filter((l) => l.grams >= g).concat(null));
        if (!lot) return null;
        const d = { strain: lot.strainId, q: lot.qualityId, g };
        return Object.assign(d, { w: wordsOf(d) });
      },
      run(x, o) {
        if (o !== lineageOf(x.d.strain)) return 'mal';
        x.sell(x.d.g, 1.3);
        x.respect(1);
        return 'ok';
      },
      best: (x) => lineageOf(x.d.strain),
      solo: (x) => x.sell(x.d.g, 1.3),
    },

    enfrente: {
      w: 2,
      meet: 'gente',
      make(state) {
        const weak = chance(0.55);
        const lot = bestLot(state, 6);
        return lot && { weak, strain: lot.strainId, q: lot.qualityId, w: { pista: clue(state, 'enfrente', weak) } };
      },
      run(x, o) {
        const { weak } = x.d;
        if (o === 'deja') {
          if (weak) return 'solo';
          x.boost(0.7, 180);
          return 'sigue';
        }
        if (o === 'baja') {
          x.sell(rnd(6, 9), 0.8);
          return 'guerra';
        }
        if (o === 'maton' || chance(0.3 + 0.07 * x.h.work.lvl + (weak ? 0.3 : 0))) {
          x.respect(1);
          return o === 'maton' ? 'maton' : 'fuera';
        }
        x.boost(0.8, 120);
        return 'mal';
      },
      face(x, win) {
        if (win) {
          x.respect(2);
          x.loy(2);
        } else x.boost(0.8, 120);
      },
      best: (x) => (x.d.weak ? 'deja' : 'echa'),
      solo: (x) => x.xp(8),
    },

    // --- LA CALLE ---
    coche: {
      w: 3,
      meet: 'poli',
      make(state, h, v, place) {
        const cop = !!IC.Police.between(state, place, v, v + 30)[0] || chance(0.35);
        const [a, b] = mix(otherPlaces(place));
        const otro = IC.Police.between(state, a, v, v + 60).some((p) => p.known) ? b : a;
        return { cop, otro, w: { otro: placeName(otro), pista: clue(state, 'coche', !cop) } };
      },
      run(x, o) {
        const { cop } = x.d;
        if (o === 'vete') {
          x.move(x.d.otro, 240);
          if (cop) x.xp(8);
          else x.rest(25, 'Cambiando de sitio');
          return cop ? 'librado' : 'lejos';
        }
        if (o === 'para') {
          x.rest(35, 'Esperando a que se vaya un coche');
          return cop ? 'esperado' : 'rato';
        }
        if (!cop) return 'nada';
        if (chance(0.35)) return 'suerte';
        caught(x);
        return 'pillado';
      },
      face(x, win) {
        if (win) {
          x.respect(1);
          x.loy(2);
        } else if (x.d.cop) caught(x);
        else x.drop(3);
      },
      best: (x) => (x.d.cop ? 'para' : 'sigue'),
      solo: (x) => x.rest(20, 'Tomando un café'),
      soloIf: (d) => d.cop,
    },

    adonde: {
      w: 2.5,
      make(state, h, v, place) {
        if (IC.Barrio.crowdAt(state, place, v)) return null;
        const opts = mix(otherPlaces(place)).map((id) => ({ id: `p:${id}`, x: placeName(id), place: id, hint: known(state, id).text }));
        return { opts, w: { pista: clue(state, 'adonde', true) } };
      },
      run(x, o) {
        const one = x.d.opts.find((k) => k.id === o);
        if (!one) {
          x.boost(0.7, 120);
          return 'queda';
        }
        x.move(one.place, 240);
        if (patrolAt(x.state, one.place, x.v)) {
          x.rest(30, 'Esperando a que pase la patrulla');
          return 'poli';
        }
        if (!IC.Barrio.crowdAt(x.state, one.place, x.v)) return 'normal';
        x.sell(rnd(3, 6), 1, { lot: bestLot(x.state, 3) });
        x.boost(1.2, 150);
        return 'lleno';
      },
      best(x) {
        const ok = x.d.opts.filter((k) => !patrolAt(x.state, k.place, x.v));
        return (ok.find((k) => IC.Barrio.crowdAt(x.state, k.place, x.v)) || ok[0] || { id: 'queda' }).id;
      },
    },

    ambiente: {
      w: 2,
      make(state, h, v, place) {
        const at = otherPlaces(place).map((id) => ({ id, o: IC.Barrio.crowdAt(state, id, v) })).find((x) => x.o && x.o.toV - v > 40);
        const real = !!at && chance(0.6);
        const id = real ? at.id : pick(otherPlaces(place).filter((p) => !IC.Barrio.crowdAt(state, p, v)));
        if (!id) return null;
        const slot = ['mediodia', 'tarde', 'noche'][turnOf(v)];
        return { real, place: id, w: { sitio2: placeName(id), ambiente: real ? at.o.text : pick(IC.BarrioData.OCCASIONS[id][slot]) } };
      },
      run(x, o) {
        const { real } = x.d;
        if (o === 'no') return real ? 'oido' : 'mejor';
        x.move(x.d.place, 200);
        if (!real) {
          x.rest(35, 'Volviendo de un viaje para nada');
          return 'vacio';
        }
        x.sell(rnd(3, 6), 1, { lot: bestLot(x.state, 3) });
        x.boost(1.2, 120);
        return 'lleno';
      },
      best: (x) => (x.d.real ? 'si' : 'no'),
    },

    tele: {
      w: 1.5,
      hours: [11, 21],
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'bache') x.respect(2);
        if (o !== 'madre') return o;
        if (chance(0.6)) {
          x.loy(3);
          return 'madre';
        }
        x.heat(3);
        return 'visto';
      },
      best: () => 'bache',
    },

    compra: {
      w: 2,
      hours: [10.5, 20],
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'no') {
          x.respect(-1);
          return 'no';
        }
        x.rest(30, 'Subiendo una compra a un cuarto');
        if (o === 'cobra') {
          x.cash(5);
          return 'cobra';
        }
        if (chance(0.7) && x.patrol()) return 'patrulla';
        x.respect(1);
        return 'caldo';
      },
      best: () => 'si',
      solo: (x) => x.patrol() || x.respect(1),
    },

    perro: {
      w: 2,
      make(state) {
        const pet = chance(0.55);
        return { pet, w: { pista: clue(state, 'perro', pet) } };
      },
      run(x, o) {
        const { pet } = x.d;
        if (o === 'vete') {
          if (!pet) x.xp(6);
          x.rest(20, 'Dando un rodeo');
          return pet ? 'sigue' : 'librado';
        }
        if (pet) {
          if (o === 'come') x.boost(1.2, 200);
          return o === 'come' ? 'socio' : 'pie';
        }
        x.drop(rnd(4, 7));
        x.heat(2);
        return o === 'come' ? 'ladra' : 'huele';
      },
      best: (x) => (x.d.pet ? 'come' : 'vete'),
    },

    bici: {
      w: 1.5,
      make(state, h, v) {
        const c = someone(state, h, v);
        const n = round5(rnd(18, 32));
        return c && { client: c.id, n, w: { cliente: nameOf(c), n: euros(n) } };
      },
      run(x, o) {
        if (o === 'devuelve') {
          x.trust(15);
          x.respect(1);
        } else if (o === 'mia') {
          if (chance(0.5)) {
            x.trust(-12);
            return 'vista';
          }
          x.boost(1.15, DAY);
        }
        return o;
      },
      best: () => 'nada',
    },

    cartera: {
      w: 1.5,
      make() {
        const n = round5(rnd(25, 55));
        return { n, w: { n: euros(n) } };
      },
      run(x, o) {
        if (o === 'busca') {
          if (chance(0.55) && x.friend('Le devolvisteis la cartera')) return 'amigo';
          x.respect(2);
          return 'respeto';
        }
        if (o === 'bar') {
          x.respect(1);
          return 'bar';
        }
        x.cash(x.d.n);
        if (!chance(0.4)) return 'queda';
        x.heat(6);
        return 'cano';
      },
      best: () => 'busca',
    },

    vecina: {
      w: 2,
      make: () => ({ n: 12, w: { n: euros(12) } }),
      run(x, o) {
        if (o === 'dulce') {
          x.eyes(2);
          return 'dulce';
        }
        if (o === 'perdon') return 'perdon';
        if (chance(0.5)) return 'hermana';
        x.heat(4);
        return 'policia';
      },
      best: () => 'perdon',
    },

    ligue: {
      w: 1.5,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'no') {
          x.loy(-4);
          return 'no';
        }
        if (o === 'trae') {
          if (chance(0.5)) {
            x.sell(rnd(4, 8));
            x.loy(4);
            return 'vende';
          }
          x.loy(-1);
          return 'interesante';
        }
        x.loy(6);
        // Quien es de fiar vuelve a su hora
        if (chance((x.h.work.firm - 15) / 70)) {
          x.rest(75, 'Tomando un café con alguien');
          return 'vuelve';
        }
        const back = (Math.floor((x.v - 240) / DAY) + 1) * DAY + 660;
        x.rest(back - x.v, 'Con alguien. Mucho rato');
        x.later(back - x.v + 5, {});
        return 'tarda';
      },
      best: () => 'trae',
      later: () => 'dia',
    },

    lluvia: {
      w: 1.5,
      make() {
        return { n: 10, k: 6, w: { n: euros(10), k: euros(6) } };
      },
      run(x, o) {
        if (o === 'bar') {
          x.sell(rnd(2, 4));
          return 'bar';
        }
        if (o === 'paraguas') {
          if (chance(0.6)) x.later(rnd(25, 70), { m: rnd(17, 26) });
          return 'paraguas';
        }
        x.boost(0.7, 120);
        x.loy(-2);
        return 'aguanta';
      },
      best: () => 'bar',
      later(x) {
        x.gets(x.d.m);
        x.words.m = euros(x.d.m);
        return 'negocio';
      },
    },

    hambre: {
      w: 2,
      make: () => ({ n: 10, w: { n: euros(10) } }),
      run(x, o) {
        if (o === 'si') {
          x.rest(30, 'Comiendo de cuchara');
          x.loy(4);
        } else {
          x.loy(-3);
          x.boost(0.85, 150);
        }
        return o;
      },
      best: () => 'si',
    },

    apuesta: {
      w: 1.5,
      hours: [11, 22],
      make(state) {
        const bad = chance(0.5);
        const n = round5(rnd(10, 25));
        return { bad, n, w: { n: euros(n), pista: clue(state, 'apuesta', bad) } };
      },
      run(x, o) {
        if (o === 'no') return 'no';
        if (o === 'ojos' && chance(0.5)) return 'ojosno';
        const win = chance(o === 'ojos' ? 0.85 : x.d.bad ? 0.88 : 0.12);
        x.cash(win ? x.d.n : -x.d.n);
        return win ? 'gana' : 'pierde';
      },
      best: (x) => (x.d.bad ? 'si' : 'no'),
    },

    video: {
      w: 1.5,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'saluda') {
          x.respect(3);
          x.heat(5);
          return 'famoso';
        }
        if (o === 'vete') return 'vete';
        if (chance(0.75)) return 'borra';
        x.heat(2);
        return 'deja';
      },
      best: () => 'borra',
    },

    borracho: {
      w: 2,
      meet: 'gente',
      hours: [18, 26],
      make: () => ({ n: 20, w: { n: euros(20) } }),
      run(x, o) {
        if (o === 'casa') {
          x.rest(30, 'Acompañando a un señor a su casa');
          x.respect(1);
          return 'casa';
        }
        if (o === 'maton') {
          x.respect(1);
          return 'maton';
        }
        if (chance(0.5)) {
          x.cash(x.d.n);
          x.patrol();
          return 'cuenta';
        }
        x.boost(0.75, 100);
        return 'canta';
      },
      face(x, win) {
        if (win) {
          x.respect(1);
          x.patrol();
        } else x.boost(0.8, 90);
      },
      best: () => 'casa',
      solo: (x) => x.respect(1),
    },

    ex: {
      w: 1.5,
      make: (state, h, v, place) => {
        const otro = pick(otherPlaces(place));
        return { otro, w: { otro: placeName(otro) } };
      },
      run(x, o) {
        const cool = (x.h.work.firm + x.h.work.lvl * 6) / 110; // Los nervios de cada uno
        if (o === 'vete') {
          x.move(x.d.otro, 240);
          if (chance(0.65)) return 'vete';
          x.loy(-1);
          return 'huye';
        }
        if (o === 'sonrie') {
          const good = chance(cool + 0.15);
          x.loy(good ? 4 : -1);
          return good ? 'sonrie' : 'raro';
        }
        if (chance(cool)) {
          x.sell(rnd(4, 6), 1.3);
          x.loy(3);
          return 'vende';
        }
        x.drop(2);
        return 'cae';
      },
      best: () => 'vete',
    },

    kiosco: {
      w: 1.5,
      hours: [10.5, 21],
      make: () => ({ n: 5, w: { n: euros(5) } }),
      run(x, o) {
        if (o === 'compra') x.eyes(2);
        else if (o === 'nada') x.boost(0.85, 180);
        return o;
      },
      best: () => 'corre',
    },

    domino: {
      w: 1.5,
      hours: [11, 21],
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'no') return 'no';
        x.rest(40, 'Jugando al dominó por garbanzos');
        const r = Math.random();
        if (r < 0.55 && x.patrol()) return 'patrulla';
        if (r < 0.8 && x.friend('Sobrino de uno del dominó')) return 'amigo';
        return 'nada';
      },
      best: () => 'si',
    },

    mochila: {
      w: 1.5,
      make(state) {
        const what = pick(['tictac', 'mueve', 'nombre']);
        return { what, w: { pista: newText(state, D.KINDS.mochila.pistas[what], `mochila.${what}`) } };
      },
      run(x, o) {
        const { what } = x.d;
        if (what === 'nombre') {
          if (o === 'bar') {
            x.respect(2);
            x.loy(2);
          } else if (o === 'abre') x.respect(-1);
          return { abre: 'manolomal', bar: 'manolo', deja: 'tarde' }[o];
        }
        if (what === 'mueve') {
          if (o === 'abre' && !x.state.live.cat) {
            x.cat();
            return 'gato';
          }
          return o === 'deja' ? 'gatosolo' : 'gatofuera';
        }
        return { abre: 'reloj', bar: 'barraro', deja: 'corre' }[o];
      },
      best: (x) => (x.d.what === 'nombre' ? 'bar' : x.d.what === 'mueve' ? 'abre' : 'deja'),
    },

    cartel: {
      w: 1.2,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'vuelvo') x.boost(1.15, 180);
        else if (o === 'no') x.loy(-1);
        else {
          x.heat(3);
          x.loy(2);
        }
        return o;
      },
      best: () => 'vuelvo',
    },

    resena: {
      w: 1.2,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'boca') return chance(0.5) && x.friend('Le hablaron bien de vosotros') ? 'amigo' : 'boca';
        if (o === 'si') {
          x.heat(5);
          x.sell(rnd(3, 6));
        }
        return o;
      },
      best: () => 'boca',
    },

    musico: {
      w: 1.5,
      hours: [11, 24],
      make(state) {
        const nice = chance(0.5);
        return { nice, n: 5, k: 10, w: { n: euros(5), k: euros(10), pista: clue(state, 'musico', nice) } };
      },
      run(x, o) {
        const { nice } = x.d;
        if (o === 'sigue') x.boost(nice ? 1.25 : 0.65, 180);
        else if (o === 'fuera') x.boost(nice ? 0.85 : 1.1, 180);
        return { sigue: nice ? 'corro' : 'peor', fuera: nice ? 'pena' : 'paz', nada: 'nada' }[o];
      },
      best: () => 'nada',
    },

    // --- LOS JARDINEROS ---
    agua: {
      role: 'jardinero',
      w: 4,
      make(state, h) {
        const id = pick(plantsOf(state, h, (b) => b.hydration <= 58 || b.hydration >= 76).concat(null));
        if (!id) return null;
        const dry = state.grow[id].hydration <= 58;
        return { id, dry, w: Object.assign(plantWords(state, id), { pista: clue(state, 'agua', dry) }) };
      },
      run(x, o) {
        const b = x.state.grow[x.d.id];
        if (o === 'habla') {
          x.loy(1);
          return 'habla';
        }
        const good = (o === 'agua') === x.d.dry;
        if (b && o === 'agua') b.hydration = 100;
        if (b && o === 'seca' && !x.d.dry) b.hydration = Math.max(60, b.hydration - 22);
        x.plant(x.d.id, good ? 4 : -4);
        return o === 'agua' ? (good ? 'bebe' : 'charco') : good ? 'seca' : 'peor';
      },
      best: (x) => (x.d.dry ? 'agua' : 'seca'),
      solo: (x) => K.agua.run(x, x.d.dry ? 'agua' : 'seca'),
    },

    musica: {
      role: 'jardinero',
      w: 2,
      make(state, h) {
        const id = pick(plantsOf(state, h).concat(null));
        return id && { id, lin: lineageOf(state.grow[id].strainId), w: plantWords(state, id) };
      },
      run(x, o) {
        if (o !== x.d.lin) return 'mal';
        x.plant(x.d.id, 5);
        return 'ok';
      },
      best: (x) => x.d.lin,
    },

    olor: {
      role: 'jardinero',
      w: 2,
      make: (state, h) => (plantsOf(state, h).length ? { n: 25, k: 8, w: { n: euros(25), k: euros(8) } } : null),
      run(x, o) {
        if (o === 'filtro') {
          x.heat(-3);
          return 'filtro';
        }
        if (chance(o === 'romero' ? 0.65 : 0.5)) return o;
        x.heat(o === 'romero' ? 2 : 4);
        return o === 'romero' ? 'lio' : 'pueblo';
      },
      best: () => 'romero',
    },

    semilla: {
      role: 'jardinero',
      w: 1.5,
      make(state) {
        const id = pick(Object.keys(IC.Catalog.WEED_STRAINS).filter((k) => !IC.Breed.isMade(k)));
        return { seed: id, w: { cepa2: strainName(id) } };
      },
      run(x, o) {
        if (o !== 'planta') return o;
        x.later(rnd(1500, 2600), { seed: chance(0.55) ? x.d.seed : '', k: rnd(1, 2) });
        return 'voy';
      },
      best: () => 'planta',
      later(x) {
        if (!x.d.seed) return 'tomate';
        const seeds = x.state.grow.seeds;
        seeds[x.d.seed] = (seeds[x.d.seed] || 0) + x.d.k;
        x.words.k = x.d.k === 1 ? 'una semilla más' : `${x.d.k} semillas más`;
        return 'sale';
      },
    },

    gato: {
      role: ['jardinero', 'contable', 'maton', 'quimico', 'hacker'],
      w: 2,
      hours: [10, 21],
      make: (state) => (state.live.cat ? null : { w: {} }),
      run(x, o) {
        if (o === 'fuera') return 'fuera';
        x.cat();
        if (o === 'queda') x.loy(3);
        return o;
      },
      best: () => 'queda',
    },

    bicho: {
      role: 'jardinero',
      w: 2,
      make(state, h) {
        const sick = (b) => !b.diseaseId && b.progressV > b.durationVMins * 0.16 && b.progressV < b.durationVMins * 0.86;
        const id = pick(plantsOf(state, h, sick).concat(null));
        return id && { id, n: 12, w: Object.assign(plantWords(state, id), { n: euros(12) }) };
      },
      run(x, o) {
        if (o === 'mira') x.plant(x.d.id, 2);
        else if (o === 'remedio') x.plant(x.d.id, 4);
        else {
          const b = x.state.grow[x.d.id];
          if (!b || chance(0.5)) return 'solo';
          b.diseaseId = pick(Object.keys(IC.Catalog.GROW_DISEASES));
          b.diseaseNotified = true;
          x.chip(`La planta tiene ${IC.Catalog.GROW_DISEASES[b.diseaseId].name.toLowerCase()}`, 'bad');
          return 'muchos';
        }
        return o;
      },
      best: () => 'mira',
    },

    nombre: {
      role: 'jardinero',
      w: 1.5,
      make(state, h) {
        const id = pick(plantsOf(state, h).concat(null));
        return id && { w: plantWords(state, id) };
      },
      run(x, o) {
        x.loy(o === 'si' ? 3 : -1);
        return o;
      },
      best: () => 'si',
    },

    tijeras: {
      role: 'jardinero',
      w: 2,
      make(state, h) {
        const id = pick(plantsOf(state, h).concat(null));
        return id && { id, n: 14, w: { n: euros(14) } };
      },
      run(x, o) {
        if (o === 'igual' && chance(0.5)) {
          x.plant(x.d.id, -3);
          return 'jamon';
        }
        if (o !== 'igual') x.plant(x.d.id, o === 'nuevas' ? 4 : 2);
        return o;
      },
      best: () => 'limpia',
    },

    visita: {
      role: 'jardinero',
      w: 1.5,
      hours: [11, 20],
      make(state, h) {
        const id = pick(plantsOf(state, h).concat(null));
        return id && { id, n: 10, w: { n: euros(10) } };
      },
      run(x, o) {
        if (o === 'plantas' && chance(0.4)) {
          x.loy(2);
          return 'sabe';
        }
        if (o === 'plantas') x.plant(x.d.id, 3);
        else x.loy(o === 'ramo' ? 5 : -2);
        return o;
      },
      best: () => 'plantas',
    },

    // --- EL GATO ---
    gatobillete: {
      role: ['jardinero', 'contable', 'maton', 'quimico', 'hacker'],
      w: 2,
      hours: [10, 23],
      make: (state) => {
        const n = pick([5, 10, 20]);
        return state.live.cat ? { n, k: 6, w: { n: euros(n), k: euros(6) } } : null;
      },
      run(x, o) {
        x.cash(x.d.n);
        if (o === 'lata') {
          if (chance(0.6)) x.later(rnd(200, 700), { m: pick([10, 20, 50]) });
          return 'lata';
        }
        if (o !== 'sigue') return o;
        x.rest(30, 'Siguiendo a un gato');
        if (chance(0.5)) return 'siesta';
        const m = rnd(22, 48);
        x.cash(m);
        x.words.m = euros(m);
        return 'sofa';
      },
      best: () => 'lata',
      later(x) {
        x.cash(x.d.m);
        x.words.m = euros(x.d.m);
        return 'otro';
      },
    },
    gatomesa: {
      role: ['jardinero', 'contable', 'quimico', 'hacker'],
      w: 1.5,
      hours: [10, 21],
      make: (state) => (state.live.cat ? { w: {} } : null),
      run(x, o) {
        if (o === 'espera') {
          x.h.work.busyV = Math.max(x.h.work.busyV || 0, x.v + 60);
          x.loy(3);
        }
        return o;
      },
      best: () => 'espera',
    },

    // --- LOS DEMÁS ---
    multa: {
      role: 'conductor',
      w: 2.5,
      hours: [10, 21],
      make: (state, h) => (h.work.trip ? null : { n: 15, k: 30, w: { n: euros(15), k: euros(30) } }),
      run(x, o) {
        if (o === 'paga') return 'paga';
        if (o === 'recurre') {
          if (chance(0.4 + 0.06 * x.h.work.lvl)) {
            x.xp(8);
            return 'quitada';
          }
          x.cash(-x.d.k);
          return 'recargo';
        }
        if (chance(0.45)) return 'perdida';
        x.later(rnd(900, 2400), { m: x.d.k });
        return 'olvida';
      },
      best: () => 'paga',
      later(x) {
        x.cash(-(x.d.m || 30));
        return 'llega';
      },
    },
    lavado: {
      role: 'conductor',
      w: 2.5,
      hours: [10, 21],
      make: (state, h) => (h.work.trip ? null : { n: 8, w: { n: euros(8) } }),
      run(x, o) {
        if (o === 'lava') x.heat(-2);
        if (o === 'contesta') x.loy(2);
        if (o === 'deja' && chance(0.4)) {
          x.heat(2);
          return 'canta';
        }
        return o;
      },
      best: () => 'lava',
    },
    reserva: {
      role: 'conductor',
      w: 2.5,
      make: (state, h) => (h.work.trip ? null : { n: 18, k: 5, w: { n: euros(18), k: euros(5) } }),
      run(x, o) {
        if (o === 'llena') x.loy(2);
        if (o === 'llena' || chance(o === 'echa' ? 0.75 : 0.45)) return o;
        x.cash(-30);
        x.words.m = euros(30);
        return 'tirado';
      },
      best: () => 'echa',
    },
    peaje: {
      role: 'conductor',
      w: 3,
      trip: true,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'pide') x.loy(1);
        if (o === 'vuelta') x.delay(30);
        if (o === 'boton' && chance(0.4)) {
          x.heat(3);
          return 'pillan';
        }
        return o;
      },
      best: () => 'pide',
    },
    cabras: {
      role: 'conductor',
      w: 2.5,
      trip: true,
      hours: [10, 21],
      make: () => ({ w: {} }),
      run(x, o) {
        x.delay({ espera: 10, pita: 25, ayuda: 10 }[o]);
        if (o === 'ayuda') x.loy(4);
        return o;
      },
      best: () => 'ayuda',
    },
    silla: {
      role: 'maton',
      w: 2,
      make: () => ({ n: 15, w: { n: euros(15) } }),
      run(x, o) {
        if (o !== 'si') x.respect(1);
        x.loy(o === 'pie' ? -2 : 3);
        return o;
      },
      best: () => 'si',
    },
    paquete: {
      role: 'maton',
      w: 3,
      hours: [11, 20],
      make(state) {
        const gift = chance(0.5);
        return { gift, w: { pista: clue(state, 'paquete', gift) } };
      },
      run(x, o) {
        const { gift } = x.d;
        if (o === 'no') {
          if (!gift) x.xp(10);
          return gift ? 'pena' : 'menosmal';
        }
        if (gift) {
          x.loy(3);
          return o === 'paco' ? 'pacobien' : 'regalo';
        }
        if (o === 'paco' && chance(0.5)) return 'cuela';
        x.heat(o === 'paco' ? 2 : 4);
        return o === 'paco' ? 'nocuela' : 'trampa';
      },
      best: (x) => (x.d.gift ? 'coge' : 'no'),
    },
    sonrisa: {
      role: 'maton',
      w: 2,
      hours: [11, 23],
      make: () => ({ n: 12, w: { n: euros(12) } }),
      run(x, o) {
        if (o === 'gafas') x.loy(3);
        else if (o === 'cara') x.respect(1);
        else x.heat(-1);
        return o;
      },
      best: () => 'cara',
    },
    banco: {
      role: 'contable',
      w: 3,
      hours: [10, 15],
      make: () => ({ n: 14, w: { n: euros(14) } }),
      run(x, o) {
        if (o === 'dulces') x.heat(-3);
        if (o === 'bien' && chance(0.5)) {
          x.heat(3);
          return 'libreta';
        }
        if (o === 'churros' && chance(0.4)) {
          x.cash(-9);
          x.words.m = euros(9);
          return 'docena';
        }
        if (o === 'churros') x.heat(-1);
        return o;
      },
      best: () => 'churros',
    },
    tecla: {
      role: 'contable',
      w: 2,
      make: () => ({ n: 12, w: { n: euros(12) } }),
      run(x, o) {
        if (o === 'compra') x.loy(3);
        if (o !== 'mano') return o;
        if (chance(0.4 + 0.1 * x.h.work.lvl)) {
          x.xp(10);
          return 'mano';
        }
        const m = rnd(8, 24);
        x.cash(-m);
        x.words.m = euros(m);
        return 'manomal';
      },
      best: () => 'compra',
    },
    bata: {
      role: 'quimico',
      w: 2,
      make: () => ({ n: 18, w: { n: euros(18) } }),
      run(x, o) {
        x.loy({ si: 4, mia: 2, delantal: -1 }[o]);
        return o;
      },
      best: () => 'mia',
    },
    olorraro: {
      role: 'quimico',
      w: 2.5,
      make: () => ({ n: 20, w: { n: euros(20) } }),
      run(x, o) {
        if (o === 'abre') x.heat(2);
        if (o === 'ventila') x.loy(3);
        if (o !== 'busca') return o;
        if (chance(0.35)) return 'nada';
        x.xp(10);
        x.loy(1);
        return 'busca';
      },
      best: () => 'busca',
    },
    clave: {
      role: 'hacker',
      w: 2.5,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'deja' && chance(0.5)) {
          x.heat(3);
          return 'entran';
        }
        x.loy({ dificil: 2, cinco: 1, deja: -1 }[o]);
        return o;
      },
      best: () => 'dificil',
    },
    ruido: {
      role: 'conductor',
      w: 3,
      make: (state, h) => (h.work.trip ? null : { n: 25, k: 40, w: { n: euros(25), k: euros(40) } }),
      run(x, o) {
        if (o === 'taller') return 'taller';
        const good = chance(o === 'tu' ? 0.4 + 0.1 * x.h.work.lvl : 0.5);
        if (good) {
          if (o === 'tu') x.xp(12);
          return o;
        }
        x.cash(-(o === 'tu' ? x.d.k : 55));
        if (o === 'radio') x.words.k = euros(55);
        return o === 'tu' ? 'mal' : 'grua';
      },
      best: (x) => (x.h.work.lvl >= 3 ? 'tu' : 'taller'),
    },
    sirena: {
      role: 'conductor',
      w: 4,
      trip: true,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'canta' && chance(0.4)) {
          x.heat(3);
          return 'mira';
        }
        if (o === 'salida') x.delay(25);
        return o;
      },
      best: () => 'saluda',
    },
    autostop: {
      role: 'conductor',
      w: 3,
      trip: true,
      make(state) {
        const id = pick(Object.keys(IC.Catalog.WEED_STRAINS).filter((k) => !IC.Breed.isMade(k)));
        const k = rnd(1, 3);
        return { seed: id, k, w: { cepa2: strainName(id), k: k === 1 ? 'una semilla' : `${k} semillas` } };
      },
      run(x, o) {
        if (o === 'sigue') return 'sigue';
        if (chance(0.35)) return 'calla';
        const seeds = x.state.grow.seeds;
        seeds[x.d.seed] = (seeds[x.d.seed] || 0) + x.d.k;
        x.chip(`+${x.d.w.k} de ${x.d.w.cepa2}`, 'good');
        return 'para';
      },
      best: () => 'para',
    },
    primo: {
      role: 'maton',
      w: 3,
      make: () => ({ n: 12, w: { n: euros(12) } }),
      run(x, o) {
        if (o === 'tia') {
          x.respect(1);
          return 'tia';
        }
        if (o === 'no') return 'no';
        if (chance(0.5) && x.patrol()) return 'info';
        x.cash(-x.d.n);
        return 'vende';
      },
      best: () => 'tia',
    },
    pulso: {
      role: 'maton',
      w: 3,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'no') {
          x.loy(-1);
          return 'no';
        }
        if (o === 'deja') return chance(0.5) && x.friend('Te ganó un pulso. Más o menos') ? 'deja' : 'dejanada';
        const win = chance(0.5 + 0.08 * x.h.work.lvl);
        x.respect(win ? 3 : -1);
        return win ? 'gana' : 'pierde';
      },
      best: () => 'gana',
    },
    puerta: {
      role: 'maton',
      w: 1.5,
      make: () => ({ n: 4, w: { n: euros(4) } }),
      run(x, o) {
        x.loy(o === 'aceite' ? 1 : 2);
        return o;
      },
      best: () => 'deja',
    },
    factura: {
      role: 'contable',
      w: 3,
      make(state) {
        const real = chance(0.5);
        const n = round5(rnd(20, 45));
        return { real, n, w: { n: euros(n), pista: clue(state, 'factura', real) } };
      },
      run(x, o) {
        const { real, n } = x.d;
        if (o === 'paga') {
          if (!real) return 'tirado';
          const m = Math.round(n * 0.15);
          x.cash(m);
          x.words.m = euros(m);
          return 'paga';
        }
        if (!real) return o === 'pregunta' ? 'timo' : 'bien';
        const k = o === 'rompe' ? Math.round(n * 1.4) : n;
        x.cash(-k);
        x.words.k = euros(k);
        return o === 'rompe' ? 'corte' : 'eran';
      },
      best: () => 'pregunta',
    },
    sobran: {
      role: 'contable',
      w: 2,
      make() {
        const n = round5(rnd(35, 70));
        return { n, w: { n: euros(n) } };
      },
      run(x, o) {
        if (o !== 'cuenta') {
          x.loy(o === 'cafe' ? 3 : 1);
          return o;
        }
        if (!chance(0.45)) return 'nada';
        x.cash(x.d.n);
        return 'halla';
      },
      best: () => 'cuenta',
    },
    wifi: {
      role: 'hacker',
      w: 3,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'nombre') {
          x.respect(1);
          x.loy(2);
        }
        return o;
      },
      best: () => 'nombre',
    },
    cafe: {
      role: 'quimico',
      w: 3,
      make: () => ({ n: 12, w: { n: euros(12) } }),
      run(x, o) {
        x.loy({ compra: 5, te: -1, agua: -3 }[o]);
        return o;
      },
      best: () => 'compra',
    },
    letrero: {
      role: 'quimico',
      w: 2,
      make: () => ({ w: {} }),
      run(x, o) {
        if (o === 'vale') x.heat(2);
        x.loy(o === 'no' ? -1 : 2);
        return o;
      },
      best: () => 'fregona',
    },
  };

  // =========================================================================
  // CÓMO SE DICE
  // =========================================================================
  // De una lista, una frase que no hayas oído hace poco
  function newText(state, list, key) {
    const L = state.live;
    const age = list.map((x, i) => L.heard.lastIndexOf(`${key}.${i}`));
    const left = age.map((a, i) => (a < 0 ? i : -1)).filter((i) => i >= 0);
    const i = left.length ? pick(left) : age.indexOf(Math.min(...age));
    L.heard = L.heard.filter((x) => x !== `${key}.${i}`).concat(`${key}.${i}`).slice(-260);
    return list[i];
  }
  const clue = (state, kind, good) => newText(state, D.KINDS[kind].pistas[good ? 'bien' : 'mal'], `${kind}.${good ? 'b' : 'm'}`);

  function fill(state, h, w, text) {
    const f = IC.Crew.isFemale(h.name);
    const boss = IC.Staff.onDuty(state, 'maton')[0];
    const map = Object.assign(
      { o: f ? 'a' : 'o', a: f ? 'a' : '', nombre: first(h), maton: boss ? first(boss) : '', gato: state.live && state.live.cat ? state.live.cat.name : '' },
      w
    );
    // Las pistas y los textos pueden llevar huecos dentro
    const put = (t) => t.replace(/\{(\w+)\}/g, (all, k) => (map[k] === undefined ? all : map[k]));
    return put(put(String(text)))
      .replace(/ de el /g, ' del ')
      .replace(/ a el /g, ' al ');
  }

  // =========================================================================
  // LA CONSULTA
  // =========================================================================
  const defOf = (kind) => D.KINDS[kind];
  const isKind = (kind) => !!K[kind] && !!defOf(kind);
  const inner = (t) => t.replace(/«/g, '“').replace(/»/g, '”'); // Unas comillas dentro de otras
  // Lo que tarda en volver a salir: más cuantas menos formas tenga de contarse
  function again(kind) {
    const n = [].concat(...Object.values(defOf(kind).text)).length;
    return (n < 2 ? 9 : n < 3 ? 6 : 4) * DAY;
  }
  // Lo de cada día en la calle y en los cuartos. Si ya es norma no molesta a nadie, así que puede pasar más a menudo
  const DAILY = new Set(['fiado', 'moroso', 'regateo', 'nuevo', 'billete', 'trueque', 'pena', 'turistas', 'compra', 'agua']);
  const isRoutine = (state, kind) => DAILY.has(kind) && !!state.live.rules[kind];
  const here = (state, c) => !!c.place && !!state.street && state.street.location === c.place && !state.street.travelingTo;

  function faceChance(state, o) {
    return clamp(o.base + ((IC.State.getEffectiveStats(state)[o.stat] || 0) - 5) * 0.06, 0.12, 0.95);
  }

  // Lo que puedes contestar: [{ id, label, say, cost, why, hint, stat, chance }]
  function options(state, c) {
    const h = byId(state, c.who);
    const def = defOf(c.kind);
    if (!h || !def) return [];
    const w = Object.assign({}, c.d.w);
    const say = (t, x) => fill(state, h, Object.assign({}, w, x), t);
    const out = [];
    const meet = K[c.kind].meet;
    if (meet && here(state, c)) D.FACE[meet].forEach((o) => out.push({ id: `yo-${o.id}`, label: o.label, say: '', cost: 0, why: '', stat: o.stat, chance: faceChance(state, o) }));
    const add = (o, x) => {
      const cost = o.cost ? c.d[o.cost] || 0 : 0;
      out.push({
        id: x ? x.id : o.id, label: say(o.label, x), say: say(o.say, x), cost, hint: x ? x.hint || '' : '',
        why: cost > state.cash ? `Te faltan ${euros(cost - Math.floor(state.cash))}` : '',
      });
    };
    def.opts.forEach((o) => {
      if (o.need === 'maton' && !IC.Staff.onDuty(state, 'maton').length) return;
      if (o.once && (c.asked || []).includes(o.id)) return;
      add(o);
    });
    (c.d.opts || []).forEach((x) => add(def.give, x));
    if (def.last) add(def.last);
    if (meet && c.place && !c.wait && !here(state, c)) out.push({ id: 'voy', label: D.GO.label, say: '', cost: 0, why: '', go: true });
    return out;
  }

  // Lo que sabes de quien compra, para decidir sin salir de la consulta
  function facts(state, c) {
    if (c.d.facts) return c.d.facts;
    const h = byId(state, c.who);
    const mate = c.d.other && byId(state, c.d.other);
    if (h && mate) {
      const id = IC.Ties.level(state, h, mate);
      return id === 'nada' || id === 'pareja' ? [] : [`${first(h)} y ${first(mate)}: ${IC.TiesData.LEVELS[id].label.toLowerCase()}`];
    }
    const who = ['fiado', 'moroso', 'regateo'].includes(c.kind) && contactOf(state, c.d.client);
    if (!who) return [];
    const known = IC.People.describe(state, who).facts;
    const of = (icon) => (known.find((f) => f.icon === icon) || {}).text;
    return [`Confianza: ${Math.round(who.trust || 40)} %`, of('coin') || 'No sabes cómo anda de dinero', of('calendar') || 'No sabes cuándo cobra'];
  }

  // Todos los móviles de la partida, también los de quien no está ahora
  const allPhones = (state) => [IC.Coop ? IC.Coop.hostPhoneOf(state) : state.phone].concat(Object.values((state.coop && state.coop.profiles) || {}).map((p) => p.phone).filter(Boolean));
  const cardOf = (h) => ({ id: h.face || h.id, name: h.name, tag: IC.Crew.roleName(h) });

  function post(state, h, lines, summary, extra) {
    if (h.life) h.life.heard = { v: vNow(state), text: lines[lines.length - 1] };
    return IC.Pirri.post(state, lines, summary, extra, null, cardOf(h));
  }
  function write(state, id, lines, done) {
    const v = vNow(state);
    allPhones(state).forEach((phone) => {
      const msg = (phone.messages || []).find((m) => m.liveId === id);
      if (!msg) return;
      lines.forEach((l) => msg.chatLog.push({ from: l.from, text: l.text, vMin: v }));
      const said = lines.filter((l) => l.from !== 'note').pop();
      if (said) msg.text = said.text;
      if (done) msg.status = 'done';
    });
  }

  function start(state, h, kind, d, summary) {
    const L = ensure(state);
    const v = vNow(state);
    const def = defOf(kind);
    const place = h.role === 'chaval' && spotOf(state, h, v);
    const list = Array.isArray(def.text) ? def.text : def.text[d.text];
    const w = Object.assign({ sitio: place ? placeName(place) : 'el local' }, d.w);
    d.w = w;
    if (K[kind].begin) K[kind].begin(state, h, d, v); // Lo que ya ha pasado cuando te escribe
    const text = fill(state, h, w, newText(state, list, kind + (d.text || '')));
    const c = { id: `lv_${v}_${Math.floor(Math.random() * 1e6)}`, kind, who: h.id, d, v, untilV: Math.min(v + rnd(STAY[0], STAY[1]), closing(v)), text, ask: text, place: place || '', step: 0, asked: [], wait: null };
    L.cur = c;
    L.n += 1;
    L.seen[kind] = v;
    h.work.askV = v;
    if (d.client) L.who = L.who.concat(d.client).slice(-5);
    post(state, h, [c.text], summary, { kind: 'live', liveId: c.id });
    return c;
  }

  // Ya tiene oficio: lo arregla y te lo cuenta
  function alone(state, h, kind, d, summary) {
    const L = ensure(state);
    const v = vNow(state);
    const x = kit(state, h, d);
    x.kind = kind;
    K[kind].solo(x);
    L.seen[kind] = v;
    L.n += 1;
    h.work.askV = v;
    if (d.client) L.who = L.who.concat(d.client).slice(-5);
    IC.Staff.good(h, v, 'lo de apañarse sin ti');
    const got = x.chips.filter((o) => /^\+.*€$/.test(o.t)).pop();
    const text = fill(state, h, Object.assign({}, d.w, x.words), newText(state, defOf(kind).solo, `${kind}.solo`));
    post(state, h, [got ? `${text} (${got.t})` : text], summary);
  }

  // En la conversación queda apuntado lo que ha supuesto
  const notes = (x) => (x.chips.length ? [{ from: 'note', text: x.chips.map((k) => k.t).join(' · ') }] : []);

  // Cierra la consulta y guarda cómo ha acabado, para enseñarlo
  function close(state, h, c, lines, res) {
    const L = state.live;
    const v = vNow(state);
    write(state, c.id, lines, true);
    const last = lines.filter((l) => l.from === 'client').pop();
    if (h && h.life && last) h.life.heard = { v, text: last.text };
    L.cur = null;
    L.last = h ? Object.assign({ id: c.id, kind: c.kind, who: h.id, name: h.name, face: h.face || h.id, v }, res) : null;
    L.nextV = Math.max(L.nextV, v + rnd(35, 70));
  }

  function outcome(state, h, c, o, x) {
    x.kind = c.kind;
    if (o.cost) x.cash(-o.cost);
    const key = K[c.kind].run(x, o.id);
    const list = defOf(c.kind).back[key] || [''];
    return fill(state, h, Object.assign({}, c.d.w, x.words), newText(state, list, `${c.kind}.${key}`));
  }

  function answer(state, id, optId) {
    const L = ensure(state);
    const c = L && L.cur;
    const h = c && byId(state, c.who);
    if (!c || c.id !== id || !h) return fail('Eso ya está resuelto.');
    const o = options(state, c).find((k) => k.id === optId);
    if (!o) return fail('Eso no se lo puedes contestar.');
    if (o.why) return fail(`${o.why}.`);
    if (o.go) return go(state, h, c);
    IC.Trade.did(state, 'jefe', 1);
    const x = kit(state, h, c.d);
    const by = IC.Coop.isClockShared() ? IC.Coop.getActorName(state) || IC.Coop.getHostName(state) : ''; // Quién ha contestado, si jugáis varios
    if (o.stat) return inPerson(state, h, c, o, x, by);
    const text = outcome(state, h, c, o, x);
    const lines = [{ from: 'me', text: o.say }, { from: 'client', text }];
    if (x.stay) {
      c.step += 1;
      c.asked = c.asked.concat(o.id);
      c.text = text;
      write(state, c.id, lines, false);
      return ok('', { live: c.id });
    }
    close(state, h, c, lines.concat(notes(x)), { you: o.label, o: o.id, text, chips: x.chips, by });
    if (canRule(c.kind, o.id)) L.told = [{ kind: c.kind, o: o.id }].concat(L.told.filter((t) => t.kind !== c.kind)).slice(0, 8);
    IC.State.addLog(state, `${first(h)} te pregunta y le dices «${inner(o.label)}».${x.chips.length ? ` ${x.chips.map((k) => k.t).join(' · ')}.` : ''}`, x.chips.some((k) => k.k === 'bad') ? 'warning' : 'info');
    IC.Tell.say(state, 'consulta', { who: h.name, item: inner(o.label) });
    return ok('', { live: c.id });
  }

  // «Espera, que voy»: se queda en su sitio hasta que llegues
  function go(state, h, c) {
    const v = vNow(state);
    c.told = c.text; // Al llegar vuelves a leer lo que pasaba
    c.wait = true;
    c.untilV = Math.min(Math.max(c.untilV, v + WAIT), closing(v));
    c.step += 1;
    const text = fill(state, h, c.d.w, newText(state, D.GO.back, 'voy'));
    c.text = text;
    write(state, c.id, [{ from: 'me', text: pick(D.GO.say) }, { from: 'client', text }], false);
    return ok(`${first(h)} te espera en ${placeName(c.place)} hasta las ${IC.State.formatVirtualHM(c.untilV)}.`, { live: c.id });
  }

  // Cara a cara: hablas tú, impones o montas una distracción
  function inPerson(state, h, c, o, x, by) {
    const win = chance(o.chance);
    const meet = K[c.kind].meet;
    x.kind = c.kind;
    IC.Skills.practice(state, o.stat, win ? 0.3 : 0.15);
    K[c.kind].face(x, win);
    x.xp(win ? 12 : 4); // Verte trabajar también enseña
    const list = D.FACED[meet][o.stat][win ? 'win' : 'lose'];
    const text = fill(state, h, c.d.w, newText(state, list, `cara.${meet}.${o.stat}.${win}`));
    close(state, h, c, notes(x), { you: o.label, text, chips: x.chips, by, tell: true });
    IC.State.addLog(state, `Echas una mano a ${first(h)} en ${placeName(c.place)}: ${win ? 'arreglado' : 'no ha salido bien'}.`, win ? 'success' : 'warning');
    IC.Tell.say(state, win ? 'consulta-voy' : 'consulta-mal', { who: h.name, place: c.place });
    return ok('', { live: c.id });
  }

  // Nadie ha contestado: decide por su cuenta. Con oficio acierta más
  function expire(state, h, c) {
    const x = kit(state, h, c.d);
    const list = options(state, c).filter((o) => !o.go && !o.stat && !o.why && o.cost <= 15 && !(defOf(c.kind).opts.find((k) => k.id === o.id) || {}).once);
    if (!list.length) return close(state, h, c, [], {});
    const best = list.find((o) => o.id === K[c.kind].best(x));
    const o = best && chance(0.35 + 0.12 * h.work.lvl) ? best : pick(list);
    const back = outcome(state, h, c, o, x);
    const late = newText(state, c.wait ? D.GO.late : D.LATE, c.wait ? 'tarde' : 'solo');
    if (c.wait) x.loy(-2);
    close(state, h, c, [{ from: 'client', text: `${late} ${back}` }].concat(notes(x)), { you: '', text: back, chips: x.chips, by: '', auto: true });
  }

  // =========================================================================
  // LAS NORMAS DE LA CASA: lo que está en el corcho no te lo preguntan. Tampoco miran los detalles
  // =========================================================================
  const ASKS = ['client_order', 'petty', 'trade', 'debt', 'team', 'foe', 'quest', 'boss_ask', 'client_dispute', 'side_errand'];
  const ASKING = { mucho: 0.65, normal: 1, poco: 2.2 }; // Lo que pasa entre una consulta y la siguiente
  const ruleRoom = (state) => 1 + 3 * Math.max(1, state.buildings.garito || 1);
  // Lo que se puede dejar de norma: las respuestas de siempre, no las que dependen de lo que haya
  const ruleOpts = (kind) => (isKind(kind) && D.RULES[kind] ? defOf(kind).opts.filter((o) => !o.once).map((o) => ({ id: o.id, label: D.PLAIN[`${kind}.${o.id}`] || o.label })) : []);
  const canRule = (kind, optId) => ruleOpts(kind).some((o) => o.id === optId);
  const ruleTitle = (kind) => D.RULES[kind][0];
  const ruleLabel = (kind, optId) => (ruleOpts(kind).find((o) => o.id === optId) || { label: '' }).label;
  const ruleText = (kind, optId) => `${ruleTitle(kind).charAt(0).toLowerCase()}${ruleTitle(kind).slice(1)}, «${inner(ruleLabel(kind, optId))}»`;
  const rulesOf = (state) =>
    Object.entries((state.live && state.live.rules) || {})
      .filter(([kind, r]) => canRule(kind, r.o))
      .map(([kind, r]) => ({ kind, o: r.o, title: ruleTitle(kind), label: ruleLabel(kind, r.o), n: r.n, cash: r.cash, v: r.v }))
      .sort((a, b) => a.v - b.v);
  // Lo último que habéis contestado y todavía no es norma
  const ruleIdeas = (state) =>
    ((state.live && state.live.told) || [])
      .filter((t) => canRule(t.kind, t.o) && !((state.live.rules || {})[t.kind] || {}).o)
      .map((t) => ({ kind: t.kind, o: t.o, title: ruleTitle(t.kind), label: ruleLabel(t.kind, t.o) }));

  function setRule(state, kind, optId) {
    const L = ensure(state);
    if (!L) return fail('Aún no tienes banda.');
    if (!canRule(kind, optId)) return fail('Eso depende de cada caso: te lo tienen que preguntar.');
    const was = L.rules[kind];
    if (was && was.o === optId) return fail('Eso ya está en el corcho.');
    if (!was && rulesOf(state).length >= ruleRoom(state)) return fail('En el corcho no cabe nada más. Quita una norma o amplía el local.');
    L.rules[kind] = { o: optId, v: was ? was.v : vNow(state), n: 0, cash: 0 };
    if (L.last && L.last.kind === kind) L.last.pin = newText(state, D.PINNED, 'corcho');
    IC.State.addLog(state, `Norma de la casa: ${ruleText(kind, optId)}.`, 'info');
    IC.Tell.say(state, 'norma', { item: ruleText(kind, optId) });
    return ok('');
  }
  function dropRule(state, kind) {
    const L = ensure(state);
    const r = L && L.rules[kind];
    if (!r) return fail('Esa norma ya no está.');
    delete L.rules[kind];
    if (L.last && L.last.kind === kind) L.last.pin = '';
    IC.Tell.say(state, 'sinnorma', { item: ruleText(kind, r.o) });
    return ok('Norma quitada. Te lo volverán a preguntar.');
  }
  function setAsking(state, id) {
    const L = ensure(state);
    if (!L) return fail('Aún no tienes banda.');
    if (!ASKING[id]) return fail('Eso no se puede.');
    if (L.often === id) return ok('');
    const v = vNow(state);
    L.nextV = v + Math.round((Math.max(0, L.nextV - v) * ASKING[id]) / (ASKING[L.often] || 1));
    L.often = id;
    const item = { mucho: 'más a menudo', normal: 'lo justo', poco: 'menos' }[id];
    IC.Tell.say(state, 'preguntan', { item });
    return ok(`Desde ahora te preguntarán ${item}.`);
  }

  // Lo que manda el corcho en este caso, si se puede hacer
  function ruleFor(state, h, kind, d, place) {
    const r = state.live.rules[kind];
    if (!r || !canRule(kind, r.o)) return null;
    d.w = Object.assign({ sitio: place ? placeName(place) : 'el local' }, d.w);
    const o = options(state, { kind, who: h.id, d, place: '', step: 0, asked: [], wait: true }).find((x) => x.id === r.o);
    return o && !o.why ? o : null;
  }
  // Lo hace y lo deja escrito en su conversación. Solo te avisa si se ha enterado la policía
  function byRule(state, h, kind, d, o, summary) {
    const L = state.live;
    const v = vNow(state);
    const r = L.rules[kind];
    const x = kit(state, h, d);
    x.ruled = true;
    const text = outcome(state, h, { kind, d }, o, x);
    const intro = fill(state, h, Object.assign({}, d.w, { paso: D.RULES[kind][1], que: inner(o.label) }), newText(state, D.RULED, 'norma'));
    L.seen[kind] = v;
    L.n += 1;
    h.work.askV = v;
    if (d.client) L.who = L.who.concat(d.client).slice(-5);
    r.n += 1;
    r.cash += Math.round(x.sum);
    state.staff.now.ruled = (state.staff.now.ruled || 0) + 1;
    quietly(state, h, [intro, text], x, summary);
    IC.State.addLog(state, `${first(h)} sigue una norma: ${ruleText(kind, r.o)}.${x.chips.length ? ` ${x.chips.map((k) => k.t).join(' · ')}.` : ''}`, x.hot ? 'warning' : 'info');
  }
  function quietly(state, h, lines, x, summary) {
    if (h.life) h.life.heard = { v: vNow(state), text: lines[lines.length - 1] };
    IC.Pirri.post(state, lines.concat(notes(x)), x.hot ? summary : null, x.hot ? null : { status: 'done' }, null, cardOf(h));
  }

  // --- Cuándo toca ---
  // ¿Está en su puesto, para poder preguntarte algo? trip: solo si va en la carretera
  function atWork(state, h, v) {
    const hour = hourOf(v);
    if (!h.work || !IC.Crew.isFree(h) || h.guard || h.life.mute || IC.Crew.issueOf(state, h) || resting(h, v)) return false;
    if (h.work.trip && h.work.trip.deal) return false;
    if (h.role === 'chaval') return pace(state, h, v) > 0;
    if (h.role === 'jardinero' || h.role === 'contable') return hour >= 9.5 && hour < 21;
    if (h.role === 'conductor') return hour >= 10 && hour < 23;
    return hour >= 11 || hour < 1;
  }
  const inHours = (def, v) => {
    if (!def.hours) return true;
    const hour = hourOf(v) < 4 ? hourOf(v) + 24 : hourOf(v);
    return hour >= def.hours[0] && hour < def.hours[1];
  };
  function fits(state, h, kind, v) {
    const def = K[kind];
    const roles = def.role || 'chaval';
    if (Array.isArray(roles) ? !roles.includes(h.role) : roles !== h.role) return 0;
    if (h.role === 'conductor' && !!def.trip !== !!h.work.trip) return 0;
    if (!inHours(def, v)) return 0;
    const seen = state.live.seen[kind];
    const daily = isRoutine(state, kind);
    if (seen !== undefined && v - seen < (daily ? 1200 : again(kind))) return 0;
    return def.w * (daily ? 2 : 1) * (seen === undefined ? 1.5 : clamp((v - seen) / ((daily ? 2 : 8) * DAY), 0.4, 1.3));
  }
  const draw = (list) => {
    let r = Math.random() * list.reduce((n, x) => n + x.w, 0);
    return list.find((x) => (r -= x.w) <= 0) || list[list.length - 1];
  };

  function spawn(state, v, summary) {
    // Pregunta más quien menos sabe y quien más tiempo lleva sin decirte nada
    // Y a quien ya le queda poco nuevo que contar se le oye menos
    let people = state.henchmen
      .filter((h) => atWork(state, h, v))
      .map((h) => {
        const pool = Object.keys(K).map((kind) => ({ kind, w: isKind(kind) ? fits(state, h, kind, v) : 0 })).filter((x) => x.w > 0);
        const fresh = clamp(pool.reduce((n, x) => n + x.w, 0) / 14, 0.15, 1);
        return { h, pool, w: (h.role === 'chaval' ? 7 - h.work.lvl : 2.2) * fresh * clamp((v - (h.work.askV || LONG_AGO)) / 500, 0.2, 1.6) };
      });
    while (people.length) {
      const one = draw(people);
      const { h } = one;
      let { pool } = one;
      people = people.filter((x) => x !== one);
      const place = h.role === 'chaval' ? spotOf(state, h, v) : '';
      while (pool.length) {
        const { kind } = draw(pool);
        pool = pool.filter((x) => x.kind !== kind);
        const d = K[kind].make(state, h, v, place);
        if (!d) continue;
        const o = ruleFor(state, h, kind, d, place);
        if (o) {
          byRule(state, h, kind, d, o, summary);
          state.live.nextV = v + Math.round((state.live.nextV - v) * 0.6);
          return true;
        }
        // La norma no se puede seguir ahora (falta dinero o quien lo haga): se pregunta, pero no todos los días
        if (isRoutine(state, kind) && v - (state.live.seen[kind] || LONG_AGO) < again(kind)) continue;
        const able = K[kind].solo && defOf(kind).solo && (!K[kind].soloIf || K[kind].soloIf(d));
        if (able && chance([0, 0, 0.05, 0.22, 0.45, 0.6][h.work.lvl])) alone(state, h, kind, d, summary);
        else start(state, h, kind, d, summary);
        return true;
      }
    }
    return false;
  }

  // Te hablaba de alguien que ahora no está
  const away = (state, d) => !!d.other && !(byId(state, d.other) && IC.Crew.isFree(byId(state, d.other)));

  function deliver(state, x, summary) {
    const h = byId(state, x.who);
    const L = state.live;
    if (!h || !isKind(x.kind) || !K[x.kind].later || (x.d.other && !byId(state, x.d.other))) return void (L.later = L.later.filter((o) => o !== x));
    if (!IC.Crew.isFree(h) || away(state, x.d)) return void (x.v += 180);
    L.later = L.later.filter((o) => o !== x);
    const k = kit(state, h, x.d);
    k.kind = x.kind;
    const res = K[x.kind].later(k);
    if (!res) return;
    const text = fill(state, h, Object.assign({}, x.d.w, k.words), typeof res === 'string' ? newText(state, defOf(x.kind).back[res], `${x.kind}.${res}`) : res.text);
    if (!x.ruled) return void post(state, h, [text], summary);
    if (L.rules[x.kind]) L.rules[x.kind].cash += Math.round(k.sum);
    quietly(state, h, [text], k, summary);
  }

  // Una vez por segundo de juego
  function tick(state, isOffline, summary) {
    if (IC.Coop && IC.Coop.isActingAsGuest()) return;
    const L = ensure(state);
    if (!L || !state.staff) return;
    const v = vNow(state);
    const jumped = v - L.atV > 60; // Has dormido
    L.atV = v;
    const c = L.cur;
    if (c) {
      const h = byId(state, c.who);
      // Le han detenido, se ha ido o está de baja: ya no hay nada que contestar
      if (!h || !isKind(c.kind) || !IC.Crew.isFree(h) || away(state, c.d)) close(state, null, c, [], {});
      else if (v >= c.untilV) expire(state, h, c);
    }
    if (isOffline) return;
    const hour = hourOf(v);
    if (jumped && L.nextV < v + 20) L.nextV = v + rnd(20, 55);
    if (hour >= 1.5 && hour < 9.5) return;
    const due = !summary.newPhoneMsg && L.later.find((x) => v >= x.v);
    if (due) return deliver(state, due, summary);
    if (L.cur || v < L.nextV || summary.newPhoneMsg || (hour < 10.5 && hour >= 1.5)) return;
    // Con la policía delante, en un encargo o con otro asunto recién llegado, que espere
    if (IC.Police.blocked(state) || state.pendingEvent || state.street.travelingTo || (state.crew && state.crew.issues.some((i) => v - i.v < 20))) return;
    if ((state.barrio && state.barrio.ev) || (state.phone.messages || []).some((m) => m.status === 'unread' && ASKS.includes(m.kind) && v - (m.vMin || 0) < BREATH)) return;
    const n = state.henchmen.filter((h) => atWork(state, h, v)).length;
    L.nextV = v + Math.round(rnd(GAP[0], GAP[1]) * (n < 2 ? 1.5 : 1) * (state.era > 1 ? 1.5 : 1) * (ASKING[L.often] || 1));
    if (n) spawn(state, v, summary);
  }

  // =========================================================================
  // LO QUE HACES CON ELLOS EN LA CALLE
  // =========================================================================
  function whyNoHelp(state, h) {
    const v = vNow(state);
    if (!h || !h.work || h.role !== 'chaval') return 'Eso es cosa de los chavales';
    const s = standing(state, h, v);
    if (!s || !here(state, { place: s.id })) return `${first(h)} no está aquí`;
    if (s.off) return `${first(h)} no está vendiendo ahora`;
    if (s.patrol) return 'Hay una patrulla cerca';
    if (!stock(state, h).length) return IC.Staff.jobsOf(h).length ? 'No queda hierba de la que le has encargado' : 'No queda hierba en el almacén';
    if (v - (h.work.helpV || LONG_AGO) < HELP.every) return `Ya le has echado una mano. A partir de las ${IC.State.formatVirtualHM(h.work.helpV + HELP.every)}`;
    if (state.energy < HELP.energy) return `Necesitas ${HELP.energy} de energía`;
    return '';
  }

  // Un rato vendiendo a su lado: sale más, coge confianza y tú practicas la labia
  function help(state, id) {
    if (!ensure(state)) return fail('Aún no tienes banda.');
    const h = byId(state, id);
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    const why = whyNoHelp(state, h);
    if (why) return fail(`${why}.`);
    const v = vNow(state);
    const place = state.street.location;
    const lot = stock(state, h)[0];
    const labia = IC.State.getEffectiveStats(state).labia || 0;
    const g = Math.min(Math.floor(lot.grams), clamp(Math.round((IC.Staff.perDay(h) / 18) * 1.3 + labia * 0.5 + rnd(0, 2)), 4, 18));
    const x = kit(state, h, { strain: lot.strainId, q: lot.qualityId });
    state.energy -= HELP.energy;
    x.sell(g, 1.1);
    x.loy(v - (h.work.helpV || LONG_AGO) > DAY ? 4 : 2);
    IC.Skills.practice(state, 'labia', 0.3);
    h.work.helpV = v;
    h.work.helped = { v, text: fill(state, h, { g: weight(g) }, newText(state, D.HELP, 'mano')), back: newText(state, D.HELPED, 'gracias'), chips: x.chips };
    IC.State.spend(state, HELP.mins);
    IC.State.addLog(state, `Vendes un rato con ${first(h)} en ${placeName(place)}: ${weight(g)}.`, 'success');
    IC.Tell.say(state, 'ayudo', { who: h.name, grams: g, strain: lot.strainId, cash: Math.round(g * priceOf(lot) * 1.1), place });
    return ok('', { helped: h.id });
  }

  // Dónde se pone cada uno. Sin sitio: donde vea
  function send(state, id, place) {
    if (!ensure(state)) return fail('Aún no tienes banda.');
    const h = byId(state, id);
    if (!h || h.role !== 'chaval' || !h.work) return fail('Eso es cosa de los chavales del barrio.');
    if (!IC.Crew.isFree(h)) return fail(`${first(h)} no está ahora.`);
    if (state.live.cur && state.live.cur.who === h.id) return fail(`Contesta primero a lo que te ha preguntado ${first(h)}.`);
    if (!place) {
      h.work.spot = null;
      return ok(`${first(h)} se pone donde vea más gente.`);
    }
    if (!PLACES.includes(place)) return fail('Ese sitio no existe.');
    const v = vNow(state);
    h.work.spot = { id: place, untilV: closing(v), mine: true };
    IC.Tell.say(state, 'mando', { who: h.name, place });
    return ok(`${first(h)} se va a ${placeName(place)}. Se queda hasta que acabe la noche.`);
  }

  // Cobrarle ahí mismo lo que te guarda
  const purse = (h) => Math.floor(h.pendingCash || 0);

  // Lo que te dice al acercarte. Dura media hora, para que no cambie mientras le miras
  function hello(state, h) {
    const v = vNow(state);
    const s = standing(state, h, v);
    const next = s && IC.Police.nextKnown(state, s.id);
    const today = h.work.today || 0;
    let key = 'normal';
    const seed = `${h.id}|${Math.floor(v / 30)}`;
    const mate = s && !s.off && IC.State.hashString(`con|${seed}`) % 5 < 3 ? IC.Ties.nearby(state, h, s.id)[0] : null;
    const w = { ambiente: s && s.crowd ? s.crowd.text : '', hoy: weight(today), hora: next ? IC.State.formatVirtualHM(next.startV) : '', otro: mate ? first(mate.h) : '' };
    if (h.role === 'maton') key = 'maton';
    else if (!stock(state, h).length) key = 'seco';
    else if (!s || s.off) key = 'parado';
    else if (next && next.startV - v < 90) key = 'patrulla';
    else if (mate) key = mate.level === 'pareja' ? 'pareja' : IC.Ties.RANK[mate.level] > 0 ? 'amigo' : 'pique';
    else if (s.crowd) key = 'lleno';
    else if (hourOf(v) >= 23 || hourOf(v) < 4) key = 'noche';
    else if (hourOf(v) > 15 && today >= 45) key = 'bien';
    else if (hourOf(v) > 15 && today < 12) key = 'flojo';
    const list = D.HOLA[key];
    return fill(state, h, w, list[IC.State.hashString(seed) % list.length]);
  }

  // Lo que cambia y hay que volver a pintar
  function signature(state) {
    const L = state.live;
    if (!L || !(state.era > 0) || !state.staff) return '';
    const v = vNow(state);
    const c = L.cur;
    const at = placesAt(state, v);
    return [c ? `${c.id}.${c.step}` : '', L.last ? L.last.id + (L.last.pin || '') : '', L.often, rulesOf(state).map((r) => `${r.kind}.${r.o}.${r.n}`).join(), PLACES.map((id) => peopleAt(state, id, at).map((x) => x.h.id + (x.asks ? '?' : '')).join('+')).join('/'), state.henchmen.map((h) => (h.work && h.work.helpV) || 0).join(), selling(v) ? 1 : 0].join('|');
  }

  const action = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, {
    answerLive: action(answer),
    helpSell: action(help),
    sendSpot: action(send),
    setRule: action(setRule),
    dropRule: action(dropRule),
    setAsking: action(setAsking),
  });

  IC.Live = {
    PLACES, HELP,
    ensure, tick, signature, placesAt, spotOf, standing, pace, danger, doing, where, peopleAt, known,
    options, facts, here, hello, purse, whyNoHelp, closing, resting, clue,
    addKinds: (more) => void Object.assign(K, more), // Las que van de otra persona de la banda (core/ties.js)
    rulesOf, ruleIdeas, ruleOpts, ruleRoom, canRule,
    meets: (c) => K[c.kind] && K[c.kind].meet,
    _test: { K, kit, start, alone, spawn, expire, deliver, fits, atWork, answer, paysBack, ruleFor, byRule },
  };
})(window);
