// Imperio Criminal — core/day.js
// El día de quienes jugáis juntos: qué ha hecho cada uno, el parte que sale en el chat por la mañana y los retos («a ver
// quién saca más hoy»). Un día va de nueve a nueve, que es cuando se amanece.
//
// Se apunta solo: lo que cada uno cuenta en el chat (IC.Tell.say) le suma aquí. Y un reto son mensajes del chat: uno lo lanza
// (k: 'reto', r: a qué) y otro contesta (k: 'acepto' u 'otro-dia'). Lo lleva todo quien abre la partida (state.coop.day y
// state.coop.duel); a los demás les llega cómo va con lo que se ve de cada jugador (IC.Coop.getPresence).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { euros, weight } = IC.Tell;
  const D = IC.TalkData;

  const MORNING = 540; // Las nueve, en minutos

  // Qué suma cada cosa que se cuenta: cash (dinero que trae), g y n (gramos vendidos y clientes), jobs (encargos), buy
  // (gramos comprados), crop (gramos cosechados), bags (bolsas preparadas), water (riegos) y fine (veces que le han pillado)
  const sale = (d) => ({ cash: d.cash, g: d.grams, n: 1 });
  const cash = (d) => ({ cash: d.cash });
  const job = (d) => ({ cash: d.cash, jobs: 1 });
  const buy = (d) => ({ buy: d.grams });
  const bag = () => ({ bags: 1 });
  const ADDS = {
    venta: sale,
    cambiazo: sale,
    debe: sale,
    calle: sale,
    ayudo: sale,
    llevo: sale,
    cobro: cash,
    coloco: cash,
    apano: cash,
    viaje: job,
    deuda: job,
    lote: job,
    'golpe-parte': job, // Tu parte de un golpe en equipo (core/team.js)
    'rival-puesto': job,
    'rival-gana': job,
    hecho: job,
    juntos: (d) => ({ cash: d.cash / 2, jobs: 1 }), // Entre dos: la mitad para cada uno
    terreno: job,
    compra: buy,
    medias: buy,
    fiado: buy,
    bolsa: bag,
    para: bag,
    cosecha: (d) => ({ crop: d.grams }),
    riego: () => ({ water: 1 }),
    pillan: () => ({ fine: 1 }),
    'pillan-dos': () => ({ fine: 1 }),
  };

  // A qué se puede retar. key: lo que se mira. pair: cómo se dice un resultado. eras: cuándo tiene sentido
  const each = (unit) => (a, b) => `${unit(a)} a ${unit(b)}`;
  const KINDS = {
    pasta: { key: 'cash', unit: euros, pair: each(euros), eras: [0, 1, 2, 3] },
    gramos: { key: 'g', unit: weight, pair: each(weight), eras: [0] },
    gente: { key: 'n', unit: String, pair: each(String), eras: [0] },
    encargos: { key: 'jobs', unit: String, pair: each(String), eras: [1, 2, 3] },
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  const vNow = (state) => Math.floor(state.worldMinutes || 0);
  const shift = (v) => Math.floor((v - MORNING) / 1440); // En qué día cae
  const nice = (n) => Math.round(n * 10) / 10;
  const kinds = (state) => Object.keys(KINDS).filter((id) => KINDS[id].eras.includes(state.era));

  // --- LO QUE SE GUARDA ---
  function bookOf(state) {
    const coop = IC.Coop.ensureCoop(state);
    if (!coop.day || typeof coop.day !== 'object' || !coop.day.who) coop.day = { d: shift(vNow(state)), who: {} };
    return coop.day;
  }
  // on: el reto en marcha, { n, k, at, who, base, top, chore }, o null: qué mensaje lo lanzó, a qué, en qué conversación, quiénes
  // juegan, lo que ya llevaba cada uno, quién va ganando y qué le toca a quien pierda. wins: cuántos ha ganado cada uno.
  // crown: quién ganó el último
  function duelOf(state) {
    const coop = IC.Coop.ensureCoop(state);
    if (!coop.duel || typeof coop.duel !== 'object' || !coop.duel.wins) coop.duel = { on: null, wins: {}, crown: '' };
    return coop.duel;
  }
  const crownOf = (state) => (state.coop && state.coop.duel ? state.coop.duel.crown || '' : '');
  const nameOf = (state, id) => (IC.Talk.everyone(state).find((p) => p.id === id) || { name: 'Alguien' }).name;

  function scoreOf(state, on) {
    const { who } = bookOf(state);
    const { key } = KINDS[on.k];
    return on.who.map((id) => ({ id, n: Math.max(0, nice(((who[id] || {})[key] || 0) - (on.base[id] || 0))) })).sort((a, b) => b.n - a.n);
  }

  // Lo que le toca a quien pierda: regar, si hay plantas, o pagar las cañas (de palabra: no quita dinero)
  const choreOf = (state) => (IC.Rooms.all().some((id) => ((state.grow || {})[id] || {}).status === 'growing') ? 'riego' : 'bar');

  // --- APUNTAR ---
  // Alguien acaba de contar algo en el chat
  function add(state, who, kind, d) {
    if (!has(ADDS, kind)) return;
    const { who: rows } = bookOf(state);
    const id = IC.Talk.idOf(who);
    const mine = (rows[id] = rows[id] || {});
    const plus = ADDS[kind](d);
    Object.keys(plus).forEach((k) => plus[k] > 0 && (mine[k] = nice((mine[k] || 0) + plus[k])));
    passed(state);
  }

  // ¿Ha cambiado quién va ganando?
  function passed(state) {
    const { on } = duelOf(state);
    if (!on) return;
    const [a, b] = scoreOf(state, on);
    if (a.n <= b.n || a.id === on.top) return;
    on.top = a.id;
    IC.Talk.post(state, on.at, { from: '', k: 'reto', text: `${nameOf(state, a.id)} se pone por delante: ${KINDS[on.k].pair(a.n, b.n)}.` });
  }

  // --- LOS RETOS ---
  // El último que se ha lanzado en una conversación, si es de hoy y a esa persona le queda por contestar
  function pendingIn(state, lines, me) {
    const m = lines.filter((x) => x.k === 'reto' && x.from).pop();
    if (!m || m.from === me || !kinds(state).includes(m.r) || shift(m.v) !== shift(vNow(state))) return null;
    return lines.some((x) => x.n > m.n && x.from === me && /^(acepto|otro-dia)$/.test(x.k || '')) ? null : m;
  }

  // Alguien ha escrito algo en el chat: puede que acepte un reto. key: la conversación
  function heard(state, me, key, msg) {
    if (msg.k !== 'acepto' && (msg.k || !/^\s*acepto\b/i.test(msg.text))) return;
    const lines = IC.Talk.linesAt(state, key).slice(0, -1); // Sin lo que acaba de escribir
    const m = pendingIn(state, lines, me);
    const duel = duelOf(state);
    if (!m) return;
    if (duel.on) {
      if (duel.on.n !== m.n || duel.on.who.includes(me)) return;
      duel.on.who.push(me);
      IC.Talk.post(state, key, { from: '', k: 'reto', text: `${nameOf(state, me)} también entra en el reto.` });
      return;
    }
    const { who } = bookOf(state);
    const base = {};
    IC.Talk.everyone(state).forEach((p) => (base[p.id] = (who[p.id] || {})[KINDS[m.r].key] || 0));
    duel.on = { n: m.n, k: m.r, at: key, who: [m.from, me], base, top: '', chore: choreOf(state) };
    IC.Talk.post(state, key, { from: '', k: 'reto', text: `Reto en marcha: ${D.DARES[m.r].name}. Se cuenta desde ahora hasta las 9:00.` });
  }

  // Cómo va, para cualquiera: { k, n, at, score, wins }. k es '' si no hay ninguno en marcha
  function viewOf(state) {
    const { on, wins } = duelOf(state);
    return { k: on ? on.k : '', n: on ? on.n : 0, at: on ? on.at : '', score: on ? scoreOf(state, on) : [], wins };
  }
  // null: quien abre la partida tiene una versión sin retos
  const view = (state) => (IC.Coop.isGuest() ? (state.coopView || {}).duel || null : viewOf(state));

  // El reto que te han lanzado en una conversación (de IC.Talk.list) y aún no has contestado
  function offered(state, t) {
    const now = view(state);
    const m = now && pendingIn(state, t.lines, t.me);
    if (!m || t.wait.some((x) => /^(acepto|otro-dia)$/.test(x.k || ''))) return null;
    return now.k && (now.n !== m.n || now.score.some((s) => s.id === t.me)) ? null : m;
  }

  // Si ya has lanzado uno hoy y nadie ha contestado
  function waiting(state, t) {
    const now = view(state);
    if (!now || now.k) return false;
    const all = t.lines.concat(t.wait.map((m) => Object.assign({ n: Infinity, from: t.me }, m)));
    const i = all.map((m) => m.k === 'reto' && !!m.from).lastIndexOf(true);
    return i >= 0 && all[i].from === t.me && shift(all[i].v) === shift(vNow(state)) && !all.slice(i).some((m) => m.k === 'otro-dia');
  }

  // Si esta mañana se ha acabado uno en el que estabas: { k, won }, para pedir la revancha
  function rematch(state, t) {
    const now = view(state);
    if (!now || now.k) return null;
    const i = t.lines.map((m) => !!m.p).lastIndexOf(true);
    const m = t.lines[i];
    if (!m || !m.p.duel || shift(m.v) !== shift(vNow(state)) || !kinds(state).includes(m.p.duel.k)) return null;
    if (!m.p.duel.score.some((s) => s.id === t.me) || t.lines.slice(i).concat(t.wait).some((x) => x.k === 'reto')) return null;
    return { k: m.p.duel.k, won: m.p.duel.win === t.me };
  }

  // Cómo se lo dices: la frase entera
  const askText = (state, k) => D.DARES[k].ask.replace('{chore}', D.CHORES[choreOf(state)].ask);

  // --- EL PARTE DE LA MAÑANA ---
  function finish(state, rows) {
    const duel = duelOf(state);
    const { on } = duel;
    duel.on = null;
    if (!on) return null;
    const score = scoreOf(state, on).map((s) => Object.assign(s, { name: (rows.find((r) => r.id === s.id) || { name: nameOf(state, s.id) }).name }));
    const win = score[0].n > score[1].n ? score[0].id : '';
    if (win) {
      duel.wins[win] = (duel.wins[win] || 0) + 1;
      duel.crown = win;
    }
    const last = score[score.length - 1];
    const loser = win && last.n < score[score.length - 2].n; // Si empatan a lo último, nadie
    return {
      k: on.k,
      score,
      win,
      wins: score.map((s) => ({ id: s.id, n: duel.wins[s.id] || 0 })),
      chore: loser && { id: last.id, who: last.name, k: on.chore === 'riego' && choreOf(state) === 'riego' ? 'riego' : 'bar' },
    };
  }

  // El mensaje lleva el parte entero (p, lo pinta ui/day.js) y lo mismo en una frase
  function report(state) {
    const { d, who } = bookOf(state);
    const rows = IC.Talk.everyone(state)
      .filter((p) => p.on || Object.keys(who[p.id] || {}).length)
      .map((p) => Object.assign({ id: p.id, name: p.name }, who[p.id]))
      .sort((a, b) => (b.cash || 0) - (a.cash || 0) || (b.n || 0) - (a.n || 0));
    const duel = finish(state, rows);
    if (!duel && !rows.some((r) => Object.keys(r).length > 2)) return; // Nadie ha hecho nada que contar
    const first = duel && duel.win ? ` El reto lo gana ${duel.score[0].name}.` : '';
    IC.Talk.post(state, IC.Talk.mainKey(state), {
      from: '',
      text: `Parte del día ${d + 1}. ${rows.map((r) => `${r.name}: ${euros(r.cash || 0)}`).join('. ')}.${first}`,
      p: Object.assign({ d: d + 1, rows, g: nice(IC.State.getTotalGrams(state)), cash: Math.floor(state.cash) }, duel && { duel }),
    });
  }

  // Se borra a un invitado de la partida: sus retos se van con él
  function forget(state, id) {
    const duel = duelOf(state);
    delete duel.wins[id];
    if (duel.crown === id) duel.crown = '';
    if (duel.on && duel.on.who.includes(id)) duel.on = null;
  }

  // Solo en el navegador de quien abre la partida
  function tick(state) {
    if (!state.coop) return;
    const day = bookOf(state);
    const d = shift(vNow(state));
    if (day.d === d) return;
    if (IC.Coop.onlineCount()) report(state);
    else duelOf(state).on = null; // Os habéis ido a medias: ni gana ni pierde nadie
    state.coop.day = { d, who: {} };
  }

  IC.Day = { KINDS, kinds, add, heard, forget, tick, view, viewOf, crownOf, offered, waiting, rematch, askText };
})(window);
