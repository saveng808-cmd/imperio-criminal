// Imperio Criminal — core/trade.js
// El oficio de cada jugador desde la Era II. Suma ventajas en lo suyo y no quita nada: todo se sigue pudiendo hacer.
//
// state.trade (cada jugador tiene el suyo):
//   id       el oficio de ahora       xp { oficio: puntos }    lo aprendido no se pierde al cambiar
//   recent   lo que has hecho estos días, que se va olvidando: con bastante de otra cosa, te proponen cambiar
//   day      último día contado       changeDay  último cambio  askV  última vez que te lo propusieron
// La banda no llega a todo: strain(state). Quien más lo nota te escribe, y puedes ayudar tú o contratar.
// Un mensaje { kind: 'trade', ask: oficio, why: 'mucho' | 'falta' | 'pide' }. Las frases están en data/trade.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.TradeData;
  const IDS = Object.keys(D.TRADES);

  const NEED = [0, 0, 20, 70, 160, 320]; // Puntos para cada nivel
  const TOP = 5;
  const FORGET = 0.7; // Lo que queda cada día de lo reciente
  const MUCH = 34; // Lo reciente que hace falta para que se note
  const ASK_EVERY = 3 * 1440;
  const HELP_EVERY = 2.5 * 1440;
  const TIRED = 6; // Horas seguidas sin dar abasto antes de decírtelo
  const PATIENCE = 720;

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - 300) / 1440);
  const fill = (t, d) => t.replace(/\{(\w+)\}/g, (_, k) => d[k]);

  // =========================================================================
  // LO QUE SABES
  // =========================================================================
  // En las partidas de antes cuenta lo que ya habías hecho
  function ensure(state) {
    if (state.trade && state.trade.xp) return state.trade;
    const v = vNow(state);
    const sales = (state.phone.contacts || []).reduce((n, c) => n + (c.by ? 0 : Math.min(8, c.deals || 0)), 0);
    state.trade = {
      id: 'jefe',
      xp: { jefe: 0, jardinero: Math.min(60, (((state.garden || {}).lvl || 1) - 1) * 12), chaval: Math.min(60, sales * 2) },
      recent: {},
      day: dayOf(v),
      changeDay: -1,
      askV: v,
    };
    return state.trade;
  }

  const levelFor = (n) => {
    let l = 1;
    while (l < TOP && n >= NEED[l + 1]) l += 1;
    return l;
  };
  const level = (state, id) => levelFor((state.trade && state.trade.xp[id || state.trade.id]) || 0);
  const is = (state, id) => state.era > 0 && !!state.trade && state.trade.id === id;
  // Lo que falta para el siguiente nivel, de 0 a 1
  function progress(state, id) {
    const n = ensure(state).xp[id] || 0;
    const l = levelFor(n);
    return l >= TOP ? 1 : (n - NEED[l]) / (NEED[l + 1] - NEED[l]);
  }

  // Algo que has hecho tú. Lo que hace tu gente no cuenta
  function did(state, id, n) {
    if (IC.Staff.isWorking()) return;
    const t = ensure(state);
    const was = levelFor(t.xp[id] || 0);
    t.xp[id] = (t.xp[id] || 0) + n;
    t.recent[id] = (t.recent[id] || 0) + n;
    const now = levelFor(t.xp[id]);
    if (now > was && is(state, id)) IC.State.addLog(state, `${D.TRADES[id].name}, nivel ${now}. ${perk(id, now)}.`, 'success');
  }

  // =========================================================================
  // LO QUE TE DA
  // =========================================================================
  const GIVES = {
    jefe: { warm: (l) => (l >= 4 ? 3 : l >= 2 ? 2 : 1), every: (l) => 1 - 0.1 * l },
    jardinero: { crop: (l) => 0.08 + 0.04 * l },
    chaval: { more: (l) => Math.ceil(l / 2), trust: (l) => (l >= 3 ? 2 : 1) },
    conductor: { fast: (l) => 1 - 0.04 * l, luck: (l) => 0.03 + 0.02 * l },
    maton: { luck: (l) => 0.03 + 0.02 * l },
    contable: { finds: (l) => 1.1 + 0.15 * l },
    quimico: { bigger: (l) => 0.04 + 0.04 * l },
  };
  const give = (state, id, what, none) => (is(state, id) ? GIVES[id][what](level(state, id)) : none);
  const warmth = (state) => give(state, 'jefe', 'warm', 0); // Trato de más cuando le dices algo bueno a tu gente
  const watchEvery = (state) => give(state, 'jefe', 'every', 1); // Cada cuánto puedes pasar revista
  const crop = (state) => (IC.Staff.isWorking() ? 1 : 1 + give(state, 'jardinero', 'crop', 0)); // Lo que recoges tú pesa más
  const moreClients = (state) => give(state, 'chaval', 'more', 0);
  const trust = (state) => give(state, 'chaval', 'trust', 0);
  const faster = (state) => give(state, 'conductor', 'fast', 1); // Lo que tardan tus viajes
  const luck = (state, id) => give(state, id, 'luck', 0); // En la carretera o cobrando
  const finds = (state) => give(state, 'contable', 'finds', 1); // Lo que aparece al cuadrar la caja
  const bigger = (state) => give(state, 'quimico', 'bigger', 0); // Lo que sale de más en los lotes que haces tú

  function perk(id, l) {
    if (id === 'jefe') return `Una palabra tuya sube ${GIVES.jefe.warm(l)} más el trato y pasas revista ${10 * l} % más a menudo`;
    if (id === 'jardinero') return `Lo que recoges tú pesa un ${Math.round(GIVES.jardinero.crop(l) * 100)} % más`;
    if (id === 'conductor') return `Tus viajes duran un ${4 * l} % menos y todo te sale un ${Math.round(GIVES.conductor.luck(l) * 100)} % mejor`;
    if (id === 'maton') return `Cobrando deudas todo te sale un ${Math.round(GIVES.maton.luck(l) * 100)} % mejor${l >= 3 ? ' y en la ronda cuentas por dos' : ''}`;
    if (id === 'quimico') return `De los lotes que haces tú sale un ${Math.round(GIVES.quimico.bigger(l) * 100)} % más`;
    if (id === 'contable') return `Encuentras un ${Math.round((GIVES.contable.finds(l) - 1) * 100)} % más al cuadrar la caja`;
    return `Atiendes a ${IC.Petty.MOST + GIVES.chaval.more(l)} clientes y cogen más confianza contigo`;
  }

  // =========================================================================
  // CAMBIAR
  // =========================================================================
  function put(state, id) {
    const t = ensure(state);
    t.id = id;
    t.changeDay = dayOf(vNow(state));
    t.askV = vNow(state);
    t.recent = { [id]: Math.max(MUCH / 2, t.recent[id] || 0) };
    (state.phone.messages || []).forEach((m) => {
      if (m.kind === 'trade' && m.status === 'unread') close(m, 'done');
    });
    IC.Tell.say(state, 'oficio', { item: D.TRADES[id].item });
  }
  const close = (m, status) => {
    m.status = status;
    delete m.live;
  };
  const whyNot = (state) => (!(state.era > 0) ? 'Todavía haces de todo.' : ensure(state).changeDay === dayOf(vNow(state)) ? 'Hoy ya has cambiado. Mañana, si quieres.' : '');

  function set(state, id) {
    if (!D.TRADES[id]) return fail('Ese oficio no existe.');
    if (ensure(state).id === id) return ok('');
    const why = whyNot(state);
    if (why) return fail(why);
    put(state, id);
    return ok(`Desde hoy te encargas de ${D.TRADES[id].item}.`);
  }

  // Pedírselo a quien juega contigo: decide esa persona
  function ask(state, playerId, id) {
    if (!D.TRADES[id] || !(state.era > 0)) return fail('Ahora no se puede.');
    const me = IC.Talk.idOf(IC.Coop.getActorId());
    const mate = IC.Talk.everyone(state).find((p) => p.id === playerId);
    if (!mate || playerId === me) return fail('Esa persona ya no está.');
    if (!IC.Coop.isOn(state, playerId)) return fail(`${mate.name} no está en la partida ahora mismo.`);
    const who = (IC.Talk.everyone(state).find((p) => p.id === me) || { name: 'Alguien' }).name;
    const sent = IC.Coop.as(state, playerId, (s) => {
      if (ensure(s).id === id) return `${mate.name} ya se dedica a eso.`;
      if (s.phone.messages.some((m) => m.kind === 'trade' && m.status === 'unread')) return `${mate.name} aún no ha contestado a lo último.`;
      return post(s, id, 'pide', [fill(pick(D.PIDE[id]), { who })], null) ? '' : 'Ahora no se puede.';
    });
    if (sent) return fail(sent);
    IC.Tell.say(state, 'oficio-pide', { mate: mate.name, item: D.TRADES[id].item });
    return ok(`Se lo has pedido a ${mate.name}.`);
  }

  // =========================================================================
  // LO QUE TE ESCRIBEN
  // =========================================================================
  function post(state, id, why, lines, summary, h) {
    const from = h ? { id: h.face || h.id, name: h.name, tag: IC.Crew.roleName(h) } : undefined;
    return IC.Pirri.post(state, lines, summary, { kind: 'trade', ask: id, why, who: h ? h.id : '', live: 1, expiresAtV: vNow(state) + PATIENCE }, [state.phone], from);
  }

  // ¿Llega la banda a todo? { id: el oficio que falta, h: quien más lo nota, d: los datos de la frase }, o null
  function strain(state) {
    const S = IC.Staff;
    const gardeners = S.crewOf(state, 'jardinero').filter((h) => !h.life.off);
    const grown = IC.Rooms.all().filter((id) => state.grow && state.grow[id] && state.grow[id].strainId);
    if (gardeners.length) {
      const late = grown.filter((id) => {
        const b = state.grow[id];
        return !S.isKept(state, id) || (b.status === 'growing' && (b.hydration || 0) < 25);
      });
      const h = gardeners.sort((a, b) => S.roomsOf(state, b).length - S.roomsOf(state, a).length)[0];
      const full = gardeners.every((g) => S.roomsOf(state, g).length >= S.maxRooms(g));
      if (late.length >= 2 && full) return { id: 'jardinero', h, d: { n: late.length } };
    }
    const kids = S.crewOf(state, 'chaval').filter((h) => !h.life.off);
    if (kids.length) {
      const grams = S.lots(state).reduce((n, l) => n + l.grams, 0);
      const sell = kids.reduce((n, h) => n + S.perDay(h), 0);
      if (grams > 400 && grams > sell * 9) return { id: 'chaval', h: kids.sort((a, b) => b.work.press - a.work.press)[0], d: { g: IC.State.formatWeight(grams) } };
    }
    return null;
  }
  // Alguien se dedica ya a eso: tú o quien juega contigo
  function covered(state, id) {
    const view = IC.Coop.getPresence(state);
    return is(state, id) || (!!view && view.players.some((p) => p.trade && p.trade.id === id));
  }

  function tick(state, isOffline, summary) {
    if (!(state.era > 0) || (state.tutorialStep || 0) < 3) return;
    const t = ensure(state);
    const v = vNow(state);
    if (!t.eraV) t.eraV = v;
    const today = dayOf(v);
    if (today > t.day) {
      const k = Math.pow(FORGET, Math.min(20, today - t.day));
      Object.keys(t.recent).forEach((id) => (t.recent[id] *= k));
      t.day = today;
    }
    state.phone.messages.forEach((m) => {
      if (m.kind === 'trade' && m.status === 'unread' && v > m.expiresAtV) close(m, 'expired');
    });
    const hour = Math.floor(v / 60);
    if (isOffline || t.hour === hour) return;
    t.hour = hour;
    const clock = hour % 24;
    if (clock < 10 || clock > 22 || state.phone.messages.some((m) => m.kind === 'trade' && m.status === 'unread')) return;

    if (IC.Coop.getActorId() === 'host') {
      const s = strain(state);
      const same = s && t.tired && t.tired.id === s.id;
      t.tired = s ? { id: s.id, n: same ? t.tired.n + 1 : 1 } : null;
      if (s && t.tired.n >= TIRED && v - (t.helpV || -1e6) >= HELP_EVERY && !covered(state, s.id)) {
        t.helpV = v;
        post(state, s.id, 'falta', pick(D.FALTA[s.id]).map((l) => fill(l, s.d)), summary, s.h);
        return;
      }
    }
    if (v - t.eraV < 1440 || v - t.askV < ASK_EVERY) return;
    const best = IDS.filter((id) => id !== t.id).sort((a, b) => (t.recent[b] || 0) - (t.recent[a] || 0))[0];
    if ((t.recent[best] || 0) < MUCH || t.recent[best] < 1.6 * (t.recent[t.id] || 0)) return;
    t.askV = v;
    post(state, best, 'mucho', [pick(D.MUCHO[best])], summary);
  }

  function options(state, msg) {
    if (msg.kind !== 'trade' || msg.status !== 'unread') return [];
    const T = D.TRADES[msg.ask];
    const hint = `${T.name}. ${perk(msg.ask, level(state, msg.ask))}`;
    if (msg.why !== 'falta') return [{ id: 'si', label: `Sí, me dedico a ${{ jardinero: 'las plantas', contable: 'las cuentas' }[msg.ask] || T.item}`, hint }, { id: 'no', label: 'Sigo como estoy' }];
    return [
      { id: 'ayudo', label: 'Echar una mano yo', hint },
      { id: 'busco', label: 'Contratar a alguien', hint: IC.Staff.capacity(state) > state.henchmen.length ? 'Vas a ver quién hay' : 'Antes hay que ampliar el local', why: IC.Staff.capacity(state) > state.henchmen.length ? '' : 'No te cabe nadie más' },
      { id: 'aguanta', label: 'Que aguanten', hint: 'No le hará gracia' },
    ];
  }

  function answer(state, msgId, choice) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    const o = msg && options(state, msg).find((x) => x.id === choice);
    if (!o) return fail('Eso ya está contestado.');
    if (o.why) return fail(o.why);
    const v = vNow(state);
    msg.chatLog.push({ from: 'me', text: pick(D.SAY[choice]), vMin: v }, { from: 'client', text: pick(D.BACK[choice]), vMin: v });
    msg.text = msg.chatLog[msg.chatLog.length - 1].text;
    const yes = choice === 'si' || choice === 'ayudo';
    if (yes && ensure(state).id !== msg.ask) {
      put(state, msg.ask);
      msg.chatLog.push({ from: 'note', text: `Desde hoy te encargas de ${D.TRADES[msg.ask].item}`, vMin: v });
    }
    close(msg, 'done');
    const h = msg.who && IC.Crew.byId(state, msg.who);
    if (h) IC.Crew.shift(h, choice === 'aguanta' ? -2 : 2);
    return ok('', { go: choice === 'busco' ? msg.ask : '' });
  }

  // Lo que ven los demás de ti
  const card = (t) => (t && t.xp ? { id: t.id, l: levelFor(t.xp[t.id] || 0) } : { id: 'jefe', l: 1 });
  const signature = (state) => {
    const t = state.trade;
    return t && t.xp ? [t.id, t.changeDay, IDS.map((id) => Math.floor(t.xp[id] || 0)).join('.')].join('|') : '';
  };

  const action = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, { setTrade: action(set), askTrade: action(ask), answerTrade: action(answer) });

  IC.Trade = { IDS, TOP, ensure, level, progress, did, is, perk, warmth, watchEvery, crop, moreClients, trust, faster, luck, finds, bigger, whyNot, strain, tick, options, card, signature };
})(window);
