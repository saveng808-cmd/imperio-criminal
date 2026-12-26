// Imperio Criminal — core/tell.js
// Lo que cada jugador cuenta a los demás sin escribirlo: donde el juego apunta algo en el informe avisa también aquí
// (IC.Tell.say) y sale como un mensaje suyo. Y lo que le sale contestar, según lo último que ha leído y cómo le va.
// Las frases están en data/talk.js y el chat, en core/talk.js. Jugando en solitario no hace nada.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.TalkData;

  const JOIN_MS = 60000; // Lo mismo dos veces en este rato va en un solo mensaje
  const LOW = 10; // Con estos gramos o menos de una variedad se dice cuánto queda
  const RECENT = 6; // Mensajes hacia atrás que aún tiene sentido contestar
  const STALE = 240; // Minutos del juego que un mensaje espera respuesta, o hasta poder repetir un aviso
  const MOST = 4; // Respuestas a la vez

  let last = null; // El último mensaje automático, por si lo siguiente va en el mismo: { who, to, kind, d, at, text, was }
  const used = {}; // Cómo se dijo cada cosa la última vez

  // --- CÓMO SE DICE ---
  const vNow = (state) => Math.floor(state.worldMinutes || 0);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const euros = (n) => `${String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, '.')} €`;
  const weight = (g) => (g > 999 ? IC.State.formatWeight(g) : `${IC.Stash.nice(g)} g`);
  const listing = (x) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} y ${x[x.length - 1]}` : x[0] || '');
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const placeName = (id) => (IC.Catalog.STREET_LOCATIONS[id] || { name: id }).name.split(' /')[0];
  const tons = (n) => `${String(n).replace('.', ',')} ${n === 1 ? 'tonelada' : 'toneladas'}`;
  // En la tienda se llama «Fertilizante Rojo · Engorde Brutal». Al hablar, «fertilizante rojo»
  const plain = (name) =>
    String(name)
      .split(/ · | \(/)[0]
      .replace(' + ', ' con ')
      .replace(/\S+/g, (w) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúüñ]/.test(w) ? w.toLowerCase() : w));
  const title = (text) => (D.PROPER.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));
  // El local lleva el nombre de la banda. Al hablar es «el local»
  const building = (state, id) => (id === 'garito' ? 'el local' : IC.Rooms.buildingName(state, id).toLowerCase().replace(/^(?!el |la )/, 'el '));

  function when(state, v) {
    const day = IC.State.getVirtualDay(v);
    const far = day - IC.State.getVirtualDay(vNow(state));
    return `${far < 1 ? 'hoy' : far === 1 ? 'mañana' : `el día ${day}`} a las ${hm(v)}`;
  }
  // Lo que queda de una variedad entre todos, sin contar las bolsas que ya tienen dueño
  const leftOf = (state, strainId) =>
    IC.State.getSlots(state).reduce((n, s) => n + (s && s.grams > 0 && !IC.State.isContrabandSlot(s) && s.strainId === strainId ? s.grams : 0), 0);

  // Los huecos de una frase, ya escritos. d: { who, mate, dealer, strain, other, list, grams, quality, cash, owe, v, due,
  // place (un sitio del mapa) o room (ya escrito), item, packs, times, n, pick }
  function words(state, d) {
    const left = d.strain ? leftOf(state, d.strain) : 0;
    const item = d.packs ? listing(Object.keys(d.packs).sort((a, b) => a - b).map((p) => `${d.packs[p]} de ${IC.Stash.packName(Number(p))}`)) : d.item;
    return {
      who: d.who ? IC.State.firstName(d.who) : '',
      mate: d.mate,
      dealer: d.dealer,
      strain: d.strain ? strainName(d.strain) : '',
      other: d.other ? strainName(d.other) : '',
      strains: d.list ? listing(d.list.map((id) => `la ${strainName(id)}`)) : '',
      g: d.grams > 0 ? weight(d.grams) : '',
      quality: d.quality ? IC.Catalog.WEED_QUALITIES[d.quality].name.toLowerCase() : '',
      money: d.cash > 0 ? euros(d.cash) : '',
      owe: d.owe > 0 ? euros(d.owe) : '',
      hm: d.v > 0 ? hm(d.v) : '',
      when: d.due > 0 ? when(state, d.due) : '',
      place: d.room || (d.place ? placeName(d.place) : ''),
      item: d.times > 1 ? `${item} (${d.times})` : item,
      n: d.n,
      seeds: d.n ? `${d.n} ${d.n === 1 ? 'semilla' : 'semillas'}` : '',
      pick: d.pick,
      rest: !d.strain || left > LOW ? '' : left > 0 ? `${left === 1 ? 'Nos queda' : 'Nos quedan'} ${weight(left)}.` : 'Ya no nos queda más.',
      now: left > d.grams ? `Ahora tenemos ${weight(left)}.` : '',
    };
  }

  // many: se lo dices a varios
  const fill = (text, w, many) =>
    text
      .replace(/<([^<|>]*)\|([^<|>]*)>/g, (_, all, one) => (many ? all : one))
      .replace(/\[([^\]]*)\]/g, (_, part) => (part.match(/\{\w+\}/g).every((k) => w[k.slice(1, -1)]) ? part : ''))
      .replace(/\{(\w+)\}/g, (_, k) => (w[k] || w[k] === 0 ? w[k] : ''));

  // Dos veces lo mismo (dos riegos, dos compras iguales): los números se suman. null si no van juntas
  const SUM = ['grams', 'cash', 'times', 'n'];
  function join(a, b) {
    const out = Object.assign({}, a, b);
    const same = Object.keys(out).every((k) => {
      if (SUM.includes(k)) out[k] = (a[k] || 0) + (b[k] || 0);
      else if (k === 'list') out.list = a.list.concat(b.list.filter((x) => !a.list.includes(x)));
      else if (k === 'packs') {
        out.packs = Object.assign({}, a.packs);
        Object.keys(b.packs).forEach((p) => (out.packs[p] = (out.packs[p] || 0) + b.packs[p]));
      } else return a[k] === b[k];
      return true;
    });
    return same ? out : null;
  }

  // --- CONTARLO ---
  // Lo cuenta quien está haciendo algo ahora mismo. kind: qué (data/talk.js). r: de qué cita habla
  function say(state, kind, d, r) {
    if (!IC.Coop.onlineCount()) return;
    const who = IC.Coop.getActorId();
    write(state, who, kind, d, r);
    IC.Day.add(state, who, kind, d);
  }
  function write(state, who, kind, d, r) {
    const to = IC.Talk.mainOf(state, who);
    if (!to) return;
    const many = to === IC.Talk.GROUP;
    const at = Date.now();
    const both = last && last.who === who && last.to === to && last.kind === kind && at - last.at < JOIN_MS && D.JOIN.includes(kind) ? join(last.d, d) : null;
    if (both && IC.Talk.amend(state, last.was, fill(last.text, words(state, both), many))) {
      Object.assign(last, { d: both, at });
      return;
    }
    const all = D.SAYS[kind];
    let i = Math.floor(Math.random() * all.length);
    if (i === used[kind]) i = (i + 1) % all.length;
    used[kind] = i;
    const was = IC.Talk.auto(state, who, to, fill(all[i], words(state, d), many), { k: kind, r });
    last = was && { who, to, kind, d, at, text: all[i], was };
  }

  // Una cita cerrada, se haya cerrado como se haya cerrado
  function deal(state, msg) {
    const a = IC.Stash.agreedOf(msg);
    say(state, 'trato', { who: msg.sender, v: msg.meetAtV || vNow(state), place: msg.locationId, grams: a.grams, strain: a.strainId, cash: a.price }, msg.id);
  }

  // =========================================================================
  // LO QUE TE SALE CONTESTAR
  // =========================================================================
  // Cada una es { text, k, r }: lo que dice, de qué va y de qué cita, para que a los demás les salga qué responder
  const isThirsty = (b) => !!b && b.status === 'growing' && (b.hydration || 0) <= 32;
  const plantsOf = (state, ok) => {
    const ids = IC.Rooms.all().map((id) => (state.grow || {})[id]).filter((b) => !!b && ok(b)).map((b) => b.strainId);
    return ids.filter((id, i) => ids.indexOf(id) === i);
  };

  // c: lo que hace falta para decidirlo, mirado una sola vez
  function look(state, t) {
    const c = { state, t, v: vNow(state), home: IC.Stash.atHome(state), mates: IC.Coop.mates(state), grams: IC.State.getTotalGrams(state) };
    // ¿Se ha dicho ya en esta conversación? Lo de una cita vale mientras dure; lo demás, un rato
    c.said = (k, r, who) =>
      t.lines.some((m) => (!who || m.from === who) && m.k === k && (r ? m.r === r : c.v - m.v < STALE)) || t.wait.some((m) => m.k === k && (!r || m.r === r));
    c.dare = IC.Day.offered(state, t);
    c.plan = IC.Duo.offered(state, t);
    c.orderOf = (m) => (m.r ? c.mates.find((o) => o.owner === m.from && o.msg.id === m.r) : null) || null;
    c.line = openLine(c);
    return c;
  }

  // Lo que ha pedido otro jugador y sigue sin hacerse
  function isWanted(c, m) {
    const o = c.orderOf(m);
    if (m.k === 'reto') return !!c.dare && c.dare.n === m.n;
    if (m.k === 'junto') return !!c.plan && c.plan.n === m.n;
    if (m.k === 'pide-bolsa') return !!o && (o.how === 'casa' || o.how === 'nada') && !c.said('voy-bolsa', m.r);
    if (m.k === 'pide-compra') return !!o && o.short > 0 && !c.said('voy-compra', m.r);
    if (m.k === 'pide-genero') return !c.grams && !c.said('voy-compra');
    if (m.k === 'pide-riego') return plantsOf(c.state, isThirsty).length > 0 && !c.said('voy-riego');
    return false;
  }

  // Lo último que te han dicho y aún no has contestado. Lo que cuenta el juego por ti no vale como respuesta
  function openLine(c) {
    const { lines, wait, me } = c.t;
    if (wait.length) return null;
    const mine = lines.map((m) => m.from === me && !m.a).lastIndexOf(true);
    const theirs = lines
      .slice(mine + 1)
      .filter((m) => m.from && m.from !== me && c.v - m.v < STALE && !(m.x && m.x[me])) // Una reacción ya es una respuesta
      .slice(-RECENT)
      .reverse();
    return theirs.find((m) => isWanted(c, m)) || theirs[0] || null;
  }

  function answers(c, put) {
    const m = c.line;
    if (!m) return;
    const A = D.ANSWERS;
    const all = (id) => A[id].forEach((x) => put(x));
    // De cada lista salen unas pocas: no siempre las mismas, pero sin bailar al repintar
    const some = (id, n) => A[id].slice(0, n).forEach((_, i) => put(A[id][(m.n + i) % A[id].length]));
    const o = c.orderOf(m);
    if (isWanted(c, m)) {
      if (m.k === 'reto') {
        put(A.reto[0], 'acepto', m.r);
        return put(A.reto[1], 'otro-dia', m.r);
      }
      if (m.k === 'junto') {
        put(A.junto[0], 'voy-contigo', m.r);
        return put(A.junto[1], 'no-voy', m.r);
      }
      if (m.k === 'pide-bolsa' && o.how === 'nada') return all('sin-bolsa');
      put(A[m.k][0], { 'pide-bolsa': 'voy-bolsa', 'pide-riego': 'voy-riego' }[m.k] || 'voy-compra', m.r);
      return put(A[m.k][1]);
    }
    if (m.k === 'trato' && o && o.how === 'casa' && !c.said('voy-bolsa', m.r)) {
      put(A.trato[0], 'voy-bolsa', m.r);
      return some('good', 1);
    }
    if (m.k === 'para' && (c.state.phone.messages || []).some((x) => x.id === m.r)) {
      if (!c.home) put(A.para[0]);
      return put(A.para[1]);
    }
    if (m.k === 'paso' && m.a) return some('paso', 2);
    if (m.k === 'acepto' || m.k === 'otro-dia') return some(m.k, 2);
    if (m.k === 'voy-contigo' || m.k === 'no-voy') {
      const plan = c.t.lines.filter((x) => x.k === 'junto' && x.r === m.r && x.from && x.from !== m.from && x.n < m.n).pop();
      if (m.k === 'no-voy') return plan && plan.from === c.t.me ? some('otro-dia', 2) : undefined;
      return some(plan && plan.from === c.t.me ? 'acepto' : 'suerte', 1);
    }
    if (/^voy-/.test(m.k || '')) return all('thanks'); // Se ha ofrecido
    if (!m.a) return /\?\s*$/.test(m.text) ? all('ask') : some('talk', 3);
    const mood = Object.keys(D.MOOD).find((id) => D.MOOD[id].includes(m.k)) || 'care';
    return mood === 'sleep' ? all('sleep') : some(mood, 2);
  }

  // Lo que necesitas para tus citas
  function urgent(c, put) {
    if (c.state.era > 0) return;
    IC.Stash.board(c.state).forEach(({ msg, a, how, short }) => {
      const w = (d) => words(c.state, Object.assign({ who: msg.sender, strain: a.strainId }, d));
      if (short > 0 && !c.said('pide-compra', msg.id, c.t.me)) put(fill(D.ASKS['pide-compra'], w({ grams: short }), c.t.group), 'pide-compra', msg.id);
      if (how === 'casa' && !c.said('pide-bolsa', msg.id, c.t.me)) put(fill(D.ASKS['pide-bolsa'], w({ grams: a.grams }), c.t.group), 'pide-bolsa', msg.id);
    });
  }

  // Lo demás que se puede contar. Cada aviso se puede repetir al cabo de un rato
  function others(c, put) {
    const { state, t, v } = c;
    const tell = (id, d, r) => !c.said(id, r, t.me) && put(fill(D.ASKS[id], words(state, d || {}), t.group), id, r);
    const street = !(state.era > 0);
    const again = IC.Day.rematch(state, t);
    if (again) put(D.REMATCH[again.won ? 'won' : 'lost'].replace('{name}', D.DARES[again.k].name), 'reto', again.k);
    if (street) {
      c.mates
        .filter((o) => c.home && o.how === 'casa' && (t.group || o.owner === t.to) && !c.said('voy-bolsa', o.msg.id))
        .slice(0, 1)
        .forEach((o) => tell('voy-bolsa', { mate: o.name, who: o.msg.sender }, o.msg.id));
      if (!c.grams && (state.tutorialStep || 0) >= 3 && !IC.Stash.orders(state).length) tell('pide-genero');
    }
    Object.keys(state.street.employers || {}).forEach((id) => {
      const rel = state.street.employers[id];
      if (rel.debt > 0 && rel.debtDueAtV > v && rel.debtDueAtV - v < 1440) tell('deuda', { owe: rel.debt, dealer: IC.Catalog.STREET_EMPLOYERS[id].dealerName, due: rel.debtDueAtV }, id);
    });
    if (street) {
      const dry = plantsOf(state, isThirsty);
      if (dry.length && !c.home) tell('pide-riego', { list: dry });
      plantsOf(state, (b) => b.status === 'ready_harvest').forEach((id) => tell('corta', { strain: id }, id));
      plantsOf(state, (b) => b.status === 'ready_bag').forEach((id) => tell('seca', { strain: id }, id));
    }
    IC.Police.notebook(state).filter((z) => z.now).forEach((z) => tell('poli', { place: z.zone }, z.zone));
    if (state.heat >= 70) tell('calor');
    if (street && c.grams) {
      const have = {};
      IC.Stash.lots(state, 'mine').forEach((l) => (have[l.strainId] = (have[l.strainId] || 0) + l.grams));
      const top = Object.keys(have).sort((a, b) => have[b] - have[a]).slice(0, 3);
      if (top.length) tell('queda', { item: listing(top.map((id) => `${weight(have[id])} de ${strainName(id)}`)) });
    }
    const at = state.street.location;
    if (!state.street.travelingTo) tell('estoy', { room: at === 'piso' ? (street ? 'el piso' : 'el local') : D.SPOTS[at] || placeName(at) });
    tell('donde');
    if (street) tell('falta');
  }

  // Lo que has dicho en esa conversación que harías y sigue sin hacer, o tu bolsa si ya te la han hecho:
  // { what: 'bolsa' | 'compra' | 'riego' | 'recoger', id, who, mate }, o null
  function promised(state, t) {
    if (state.era > 0) return null;
    const mates = IC.Coop.mates(state);
    const orderOf = (id) => mates.find((o) => o.msg.id === id);
    const who = (msg) => IC.State.firstName(msg.sender);
    const said = t.lines.concat(t.wait).filter((m) => (m.from || t.me) === t.me && m.k && vNow(state) - m.v < STALE).reverse();
    for (const m of said) {
      const o = m.r && orderOf(m.r);
      if (m.k === 'voy-bolsa' && o && o.how === 'casa') return { what: 'bolsa', id: m.r, who: who(o.msg), mate: o.name };
      if (m.k === 'voy-compra' && (m.r ? o && o.short > 0 : !IC.State.getTotalGrams(state))) return { what: 'compra' };
      if (m.k === 'voy-riego' && plantsOf(state, isThirsty).length) return { what: 'riego' };
    }
    const mine = IC.Stash.board(state).find((x) => x.how === 'espera');
    return mine && !IC.Stash.atHome(state) ? { what: 'recoger', who: who(mine.msg) } : null;
  }

  // Las que salen debajo de una conversación (t, de IC.Talk.list). Lo que piden los demás va antes que lo tuyo
  function replies(state, t) {
    const c = look(state, t);
    const out = [];
    const add = (most) => (text, k, r) => {
      if (text && out.length < most && !out.some((o) => o.text === text)) out.push(Object.assign({ text }, k && { k }, r && { r }));
    };
    if (c.line && isWanted(c, c.line)) answers(c, add(2));
    urgent(c, add(out.length + 2));
    answers(c, add(MOST));
    others(c, add(Math.max(3, Math.min(MOST, out.length + 1)))); // Aunque haya mucho que contestar, siempre una de lo que pasa
    return out;
  }

  IC.Tell = { say, deal, replies, promised, plain, title, building, listing, tons, euros, weight, _test: { fill, words, join } };
})(window);
