// Imperio Criminal — core/crew.js
// La vida de tu gente: dónde está cada uno, qué te pide, cuándo se pelean, a quién detienen y quién se está
// torciendo. Los textos están en data/crew.js y lo que se ve en ui/crew.js y ui/phone.js.
//
// state.crew = { atV, day, nextV, issues, later, gone, recent }
//   issues: asuntos que esperan tu respuesta { id, kind, who, data, v, untilV, text }
//   later:  cosas que pasarán a una hora { v, act, who, data }
// h.life = lo que se guarda de cada uno (ver settle). La lealtad sigue siendo un número (h.loyalty), pero al
// jugador se le enseña con palabras y con lo que va notando.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.CrewData;

  const DAY = 1440;
  const LONG_AGO = -99999;
  const WORK_FROM = 10; // Se vende de 10:00 a 4:00
  const WORK_TO = 28;
  const BONUS = { cost: 200, loy: 18, everyV: 2 * DAY };
  const DAY_OFF = { loy: 10, everyV: 4 * DAY };
  const TALK_EVERY = 8 * 60;
  const FACE_EVERY = DAY;
  const ZONES = {
    muelles_sur: 'los Muelles del Sur',
    distrito_financiero: 'el Distrito Financiero',
    barrio_asfalto: 'el Barrio del Asfalto',
    suburbio_digital: 'el Suburbio Tecnológico',
    mercado_viejo: 'el Mercado Viejo',
    zona_industrial: 'la Zona Industrial',
  };
  const ZONE_IDS = Object.keys(ZONES);

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const round10 = (n) => Math.max(10, Math.round(n / 10) * 10);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const minOf = (v) => ((Math.floor(v) % DAY) + DAY) % DAY;
  const dayOf = (v) => Math.floor((v - 360) / DAY); // El día empieza a las 6:00
  const hm = (v) => IC.State.formatVirtualHM(v);
  const first = (name) => IC.State.firstName(name);
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  // Cobran un jornal: lo que piden o traen equivale a unos pocos días de sueldo
  const scaleOf = (state) => 0.25 + 0.2 * Math.max(1, state.buildings.garito || 1);

  // --- QUIÉN ES QUIÉN ---
  const personOf = (name) => D.PEOPLE.find((p) => p.name === name);
  const isFemale = (name) => (personOf(name) ? !!personOf(name).female : /a$/i.test(first(name)));
  // En partidas viejas hay gente que ya no está en la lista: su cara sale del nombre y no cambia
  const faceOf = (name) => (personOf(name) || {}).id || `crew_x${IC.State.hashString(String(name)).toString(36)}`;
  const byId = (state, id) => (state.henchmen || []).find((h) => h.id === id) || null;
  const byFace = (state, face) => (state.henchmen || []).find((h) => h.face === face) || null;
  const roleName = (h) => {
    const r = IC.Catalog.HENCHMAN_ROLES[h.role];
    return isFemale(h.name) && r.nameF ? r.nameF : r.name;
  };
  const traitName = (h) => {
    const t = IC.Catalog.HENCHMAN_TRAITS[h.trait];
    return isFemale(h.name) && t.nameF ? t.nameF : t.name;
  };

  function settle(state, h) {
    if (!h.face) h.face = faceOf(h.name);
    if (h.life) return;
    const used = state.henchmen.map((x) => x.life && x.life.story);
    const free = Object.keys(D.STORIES).filter((k) => !used.includes(k));
    h.life = {
      story: pick(free.length ? free : Object.keys(D.STORIES)),
      known: false, // ¿Sabes ya qué vida lleva?
      off: null, // { why: jail | hurt | libre | casa | viaje, untilV, mode }
      owes: 0,
      dueV: 0,
      cut: (IC.Catalog.HENCHMAN_ROLES[h.role] || {}).cut || 0, // % que se queda de lo que mueve
      partSold: h.totalSoldGrams || 0,
      plot: null, // { kind, stage, nextV, banda }
      sure: '', // Lo que trama, si has llegado a saberlo
      signs: [], // [{ v, text }]
      vs: '', // Con quién se lleva mal
      mute: false, // Ya no te avisa de nada
      riskV: 0, // Hasta cuándo va marcado por la policía
      tired: 0,
      loanV: LONG_AGO,
      saidV: LONG_AGO,
      bonusV: LONG_AGO,
      dayoffV: LONG_AGO,
      talkV: LONG_AGO,
      faceV: LONG_AGO,
    };
  }

  function ensure(state) {
    const v = vNow(state);
    if (!state.crew || typeof state.crew !== 'object') state.crew = { atV: v, day: dayOf(v), nextV: v + rnd(180, 420), issues: [], later: [], gone: [], recent: [] };
    if (!Array.isArray(state.henchmen)) state.henchmen = [];
    state.henchmen.forEach((h) => settle(state, h));
    // Nadie busca trabajo si ya trabaja para ti o se acaba de ir
    const taken = state.henchmen.concat(state.crew.gone).map((x) => x.name);
    if (Array.isArray(state.recruitPool)) state.recruitPool = state.recruitPool.filter((c) => !taken.includes(c.name));
    return state.crew;
  }

  const isFree = (h) => !(h.life && h.life.off);
  const moodOf = (h) => D.MOODS.find((m) => h.loyalty >= m.min) || D.MOODS[D.MOODS.length - 1];
  const issueOf = (state, h) => (state.crew ? state.crew.issues.find((i) => i.who === h.id) : null) || null;
  const takenNames = (state) => state.henchmen.map((h) => h.name).concat(ensure(state).gone.map((g) => g.name));

  function when(state, v) {
    const today = IC.State.getVirtualDay(vNow(state));
    const day = IC.State.getVirtualDay(v);
    if (day === today) return `las ${hm(v)}`;
    return day === today + 1 ? `mañana a las ${hm(v)}` : `el día ${day} a las ${hm(v)}`;
  }

  // Dónde está ahora mismo
  function nowOf(state, h) {
    const v = vNow(state);
    const f = isFemale(h.name) ? 'a' : 'o';
    const off = h.life && h.life.off;
    if (off) {
      const till = when(state, off.untilV);
      if (off.why === 'jail') return { text: off.open ? 'En el calabozo, esperando tu decisión' : `En el calabozo hasta ${till}`, tone: 'bad' };
      if (off.why === 'hurt') return { text: `De baja hasta ${till}`, tone: 'bad' };
      if (off.why === 'golpe') return { text: off.text || 'En un golpe en equipo', tone: 'ok' };
      if (off.why === 'viaje') return { text: `En la carretera, vuelve ${till.startsWith('las') ? 'a ' : ''}${till}`, tone: 'ok' };
      return { text: off.why === 'casa' ? `Escondid${f} en casa hasta ${till}` : `Día libre hasta ${till}`, tone: 'off' };
    }
    if (h.guard) return { text: `Vigilando en ${ZONES[h.guard]}`, tone: 'ok' };
    if (h.activeRoute) return { text: 'Repartiendo con el coche', tone: 'ok' };
    const job = IC.Staff.doing(state, h);
    if (job) return job;
    const hour = Math.floor(minOf(v) / 60);
    if (hour >= 4 && hour < 9) return { text: 'Durmiendo', tone: 'off' };
    const rest = D.STORIES[h.life.story].rest;
    return { text: rest[hour >= 20 || hour < 4 ? 'noche' : hour >= 14 ? 'tarde' : 'manana'], tone: 'off' };
  }
  const zoneOf = (h, v) => ZONE_IDS[IC.State.hashString(`${h.id}|${dayOf(v)}`) % ZONE_IDS.length];

  // --- TEXTOS ---
  function fill(state, h, data, text) {
    const d = data || {};
    const f = h && isFemale(h.name);
    const map = {
      o: f ? 'a' : 'o',
      a: f ? 'a' : '',
      O: d.otherF ? 'a' : 'o',
      nombre: h ? first(h.name) : '',
      otro: first(d.otherName),
      n: money(d.n || 0),
      m: money(d.m || 0),
      k: money(d.k || 0),
      p: d.p,
      q: d.q,
      g: d.g,
      cepa: d.cepa,
      cosa: d.cosa,
      dia: d.dia,
      banda: D.FACTION_SAY[d.banda],
      zona: d.lugar || ZONES[d.zona],
    };
    return text.replace(/\{(\w+)\}/g, (_, k) => (map[k] === undefined ? '' : map[k]));
  }
  const say = (state, h, data, list) => fill(state, h, data, pick(list));

  // Los mensajes de tu gente llegan siempre al móvil del anfitrión, también cuando quien actúa es un invitado
  function withHostPhone(state, fn) {
    const mine = state.phone;
    const host = IC.Coop && IC.Coop.hostPhoneOf ? IC.Coop.hostPhoneOf(state) : mine;
    state.phone = host;
    try {
      return fn(host);
    } finally {
      state.phone = mine;
    }
  }

  // Lo último que ha dicho (o lo último que se ha dicho de él), para su ficha
  const heard = (h, v, text, by) => (h.life.heard = by ? { v, text, by } : { v, text });

  function post(state, from, kind, lines, extra) {
    const v = vNow(state);
    if (from.life) heard(from, v, lines[lines.length - 1].text);
    const last = lines[lines.length - 1];
    const msg = Object.assign(
      {
        id: `crew_${v}_${Math.floor(Math.random() * 1e6)}`,
        contactId: from.face || from.id,
        sender: from.name,
        roleTag: from.role && IC.Catalog.HENCHMAN_ROLES[from.role] ? roleName(from) : from.role || 'Tu banda',
        kind,
        text: last.text,
        status: 'unread',
        ts: IC.State.nowSec(),
        vMin: v,
        expiresAtV: 0,
        chatLog: lines.map((l) => ({ from: l.from || 'client', text: l.text, vMin: v })),
      },
      extra
    );
    // Lo que le preguntas tú se queda en tu móvil
    if (kind === 'crew_talk') IC.Actions.pushPhoneMessage(state, msg);
    else withHostPhone(state, () => IC.Actions.pushPhoneMessage(state, msg));
    return msg;
  }
  function note(state, from, text, summary) {
    const msg = post(state, from, 'crew_note', [{ text }]);
    if (summary && !summary.newPhoneMsg) summary.newPhoneMsg = msg;
    return msg;
  }

  // Cuenta solo las horas despierto: lo que te escriben de noche no caduca mientras duermes
  function deadline(v, mins) {
    let t = v;
    let left = mins;
    while (left > 0) {
      const m = minOf(t);
      if (m < 540) {
        t += 540 - m;
        continue;
      }
      const use = Math.min(DAY - m, left);
      t += use;
      left -= use;
    }
    return t;
  }

  // --- ASUNTOS ---
  function open(state, kind, h, data, summary) {
    const c = ensure(state);
    const v = vNow(state);
    const def = D.ASKS[kind];
    const own = def.text[h.life.story];
    const fromStory = own && (!def.text.any || Math.random() < 0.65);
    const list = (fromStory && own) || def.text[h.trait] || def.text[data.variant] || def.text.any;
    if (fromStory) h.life.known = true;
    const issue = { id: `as_${v}_${Math.floor(Math.random() * 1e6)}`, kind, who: h.id, data, v, untilV: deadline(v, def.mins), text: say(state, h, data, list) };
    c.issues.push(issue);
    h.life.saidV = v;
    const msg = post(state, def.from === 'lawyer' ? D.LAWYER : h, 'crew', [{ text: issue.text }], { issueId: issue.id });
    if (summary) summary.newPhoneMsg = msg;
    return issue;
  }

  function chanceOf(state, h, o) {
    const eff = IC.State.getEffectiveStats(state);
    return clamp(o.base + (eff[o.stat] - 5) * 0.06, 0.1, 0.95);
  }

  // Lo que depende de quien lo hace y no de ti
  const luckOf = (h, o) => clamp(o.luck + ((h.work ? h.work.lvl : 1) - 1) * 0.08, 0.05, 0.95);

  const WHEN = { sargento: (state) => (state.police.sargentoUntil || 0) > IC.State.nowSec() };

  // Lo que puedes contestar a un asunto, con lo que cuesta y lo probable que es
  function options(state, issue) {
    const h = byId(state, issue.who);
    if (!h) return [];
    return D.ASKS[issue.kind].opts
      .filter((o) => !o.when || WHEN[o.when](state))
      .map((o) => {
        const cost = o.cost ? issue.data[o.cost] || 0 : 0;
        let why = cost > state.cash ? `Te faltan ${money(cost - state.cash)} €` : '';
        if (!why && issue.kind === 'negocio' && o.id === 'comprar' && !IC.State.canFitInventoryLot(state, issue.data.strainId, issue.data.qualityId, issue.data.grams)) why = `No te cabe ${IC.State.inStore(state)}`;
        return { id: o.id, label: fill(state, h, issue.data, o.label), hint: o.hint ? fill(state, h, issue.data, o.hint) : '', cost, stat: o.stat || '', luck: o.luck !== undefined, chance: o.stat ? chanceOf(state, h, o) : o.luck !== undefined ? luckOf(h, o) : 0, why };
      });
  }

  function shift(h, n) {
    if (!n) return;
    h.loyalty = clamp(Math.round(h.loyalty + n), 0, 100);
    if (n > 0 && h.life.plot && h.loyalty >= 45) {
      h.life.plot = null;
      h.life.sure = '';
      h.life.signs = [];
    }
  }

  function away(state, h, why, untilV, mode) {
    h.activeRoute = null;
    h.life.off = { why, untilV: Math.round(untilV), mode: mode || why };
  }
  const nextMorning = (v, days) => (Math.floor(v / DAY) + (days || 1)) * DAY + 600;
  function hurt(state, h, days, mode) {
    const ease = 1 - Math.min(0.5, (state.buildings.enfermeria || 0) * 0.1);
    away(state, h, 'hurt', vNow(state) + days * DAY * ease, mode || 'hurt');
    if (h.stash) h.sellProgress = 0;
  }

  function finish(state, issue, lines) {
    const c = state.crew;
    c.issues = c.issues.filter((i) => i.id !== issue.id);
    const v = vNow(state);
    const h = byId(state, issue.who);
    const last = lines.length ? lines[lines.length - 1] : null;
    if (h && last) heard(h, v, last.text, D.ASKS[issue.kind].from);
    withHostPhone(state, (phone) => {
      const msg = phone.messages.find((m) => m.issueId === issue.id);
      if (!msg) return;
      msg.status = 'done';
      lines.forEach((l) => msg.chatLog.push({ from: l.from, text: l.text, vMin: v }));
    });
  }

  function answer(state, issueId, optId) {
    const c = ensure(state);
    const issue = c.issues.find((i) => i.id === issueId);
    const h = issue && byId(state, issue.who);
    if (!h) return fail('Eso ya está arreglado.');
    const def = D.ASKS[issue.kind];
    const o = def.opts.find((x) => x.id === optId);
    const view = o && options(state, issue).find((x) => x.id === optId);
    if (!view) return fail('No puedes contestar eso.');
    if (view.why) return fail(view.why);
    IC.Trade.did(state, 'jefe', 1);
    if (view.cost) IC.Books.move(state, def.lab ? 'lab' : 'gente', -view.cost);
    let win = true;
    if (o.stat || view.luck) win = Math.random() < view.chance;
    if (o.stat) IC.Skills.practice(state, o.stat, win ? 0.3 : 0.15);
    shift(h, win ? o.loy : o.loyLose);
    const run = DO[issue.kind] && DO[issue.kind][o.id];
    const extra = (def.lab ? IC.Lab.onAnswer(state, h, issue, o, win) : run && run(state, h, issue, win, false)) || {};
    const reply = extra.text || say(state, h, issue.data, (!win || extra.lose) && o.lose ? o.lose : o.win);
    finish(state, issue, [{ from: 'me', text: fill(state, h, issue.data, o.say) }, { from: 'client', text: reply }]);
    const who = def.from === 'lawyer' ? D.LAWYER.name : first(h.name);
    IC.State.addLog(state, `${first(h.name)}: contestas "${view.label}"${view.cost ? ` (-${money(view.cost)} €)` : ''}.${o.stat || view.luck ? (win ? ' Ha salido bien.' : ' Ha salido mal.') : ''}`, win && !extra.lose ? 'info' : 'warning');
    return ok(`${who}: ${reply}`, { win: win && !extra.lose, gained: extra.gained || 0, cost: view.cost });
  }

  function expire(state, issue, summary) {
    const h = byId(state, issue.who);
    const def = D.ASKS[issue.kind];
    const late = def.late;
    if (!h) {
      state.crew.issues = state.crew.issues.filter((i) => i !== issue);
      return;
    }
    shift(h, late.loy);
    if (def.lab) {
      // Si no contestas, decide por su cuenta
      const o = def.opts.find((x) => x.id === late.as);
      if (o) IC.Lab.onAnswer(state, h, issue, o, o.luck === undefined || Math.random() < luckOf(h, o));
    } else if (late.as && DO[issue.kind][late.as]) DO[issue.kind][late.as](state, h, issue, true, true, summary);
    const text = say(state, h, issue.data, late.text);
    finish(state, issue, [{ from: 'client', text }]);
    IC.State.addLog(state, `No contestaste a ${def.from === 'lawyer' ? D.LAWYER.name : first(h.name)}: "${text}"`, 'warning');
  }

  // --- LO QUE PASA AL CONTESTAR (además de dinero y lealtad) ---
  const later = (state, v, act, who, data) => state.crew.later.push({ v: Math.round(v), act, who, data: data || {} });
  const heat = (state, n) => (state.heat = clamp(state.heat + n, 0, 100));
  const otherOf = (state, issue) => byId(state, issue.data.other);
  const loan = (state, h, n) => {
    h.life.owes = n;
    h.life.dueV = vNow(state) + 3 * DAY;
    h.life.loanV = vNow(state);
  };

  const DO = {
    adelanto: {
      dar: (state, h, i) => loan(state, h, i.data.n),
      mitad: (state, h, i) => loan(state, h, i.data.m),
      no: (state, h) => void (h.life.loanV = vNow(state)),
    },
    plazo: {
      perdonar: (state, h) => void (h.life.owes = 0),
      esperar: (state, h) => void (h.life.dueV = vNow(state) + 2 * DAY),
      ahora(state, h, i) {
        state.cash += i.data.k;
        h.life.owes = 0;
        return { gained: i.data.k };
      },
    },
    deuda: {
      hablar: (state, h, i, win) => void (win || hurt(state, h, 1)),
      nada: (state, h, i, win, isLate) => void ((isLate || Math.random() < 0.65) && hurt(state, h, 1.5)),
    },
    pelea: {
      uno: (state, h, i) => peace(state, h, i, -12, 0.5),
      otro: (state, h, i) => peace(state, h, i, 7, 0.5),
      juntos: (state, h, i, win) => peace(state, h, i, win ? 7 : -4, win ? 1 : 0),
      golpes(state, h, i) {
        const other = otherOf(state, i);
        if (!other) return;
        shift(other, -5);
        IC.Ties.clash(state, h, other);
        const loser = Math.random() < 0.5 ? h : other;
        if (isFree(loser)) hurt(state, loser, 1);
        heat(state, h.trait === 'impulsivo' || other.trait === 'impulsivo' ? 6 : 3);
        IC.State.addLog(state, `${first(h.name)} y ${first(other.name)} llegan a las manos. ${first(loser.name)} se lleva la peor parte.`, 'danger');
      },
    },
    parte: {
      subir: (state, h, i) => void (h.life.cut = i.data.q),
    },
    libre: {
      si: (state, h) => rest(state, h),
      no(state, h) {
        if (Math.random() > 0.3) return null;
        rest(state, h);
        return { text: 'Lo siento, pero voy a ir igual.' };
      },
    },
    miedo: {
      casa: (state, h) => away(state, h, 'casa', nextMorning(vNow(state), 2)),
      mirar: (state, h, i, win) => void (h.life.riskV = win ? 0 : vNow(state) + 2 * DAY),
      sigue: (state, h) => void (Math.random() < 0.6 && (h.life.riskV = vNow(state) + 2 * DAY)),
    },
    oferta: {
      convencer: (state, h, i, win) => void (!win && h.loyalty < 45 && Math.random() < 0.6 && plot(state, h, 'rival', i.data.banda)),
      fuera: (state, h) => leave(state, h, 'bien'),
    },
    chivatazo: {
      pagar(state) {
        heat(state, -18);
        IC.Police.learnRandom(state);
        IC.Police.learnRandom(state);
      },
      avisar: (state) => void heat(state, -7),
    },
    negocio: {
      comprar(state, h, i) {
        const good = Math.random() < clamp(0.6 + (h.iq - 85) * 0.006, 0.45, 0.92);
        IC.State.addInventoryLot(state, i.data.strainId, good ? i.data.qualityId : 'mala', i.data.grams, '', { force: true });
        return { lose: !good };
      },
    },
    moroso: {
      apretar(state, h, i, win) {
        if (win) {
          state.cash += i.data.n;
          state.respect += 2;
          return { gained: i.data.n };
        }
        heat(state, 6);
        hurt(state, h, 1);
        return null;
      },
      hablar(state, h, i, win) {
        if (win) state.cash += i.data.k;
        return { gained: win ? i.data.k : 0 };
      },
    },
    viaje: {
      ir(state, h, i) {
        const back = vNow(state) + 8 * 60;
        away(state, h, 'viaje', back);
        later(state, back, 'trip', h.id, i.data);
      },
    },
    inversion: {
      meter: (state, h, i) => later(state, vNow(state) + DAY, 'invest', h.id, i.data),
    },
    lista: {
      si(state) {
        heat(state, -12);
        for (let k = 0; k < 3; k++) IC.Police.learnRandom(state);
      },
    },
    aviso: {
      vigilar: (state, h, i) => later(state, vNow(state) + 2 * DAY, 'watch', h.id, i.data),
      cuentos: (state, h) => void (h.life.mute = true),
    },
    detenido: {
      fianza(state, h) {
        jail(state, h, vNow(state) + 180, 'fianza');
        IC.Ties.onBail(state, h, true);
      },
      sargento(state, h) {
        jail(state, h, vNow(state) + 60, 'sargento');
        IC.Ties.onBail(state, h, true);
      },
      oficio: (state, h, i, win) => {
        const luck = Math.random() < 0.5;
        jail(state, h, luck ? nextMorning(vNow(state)) : vNow(state) + 3 * DAY, 'oficio');
        if (!luck) shift(h, -8);
        return { lose: !luck };
      },
      dentro(state, h) {
        jail(state, h, nextMorning(vNow(state), 4), 'dentro');
        IC.Ties.onBail(state, h, false);
        const sings = { leal: 0.08, ex_policia: 0.15, codicioso: 0.5 }[h.trait] || 0.35;
        if (Math.random() < sings) later(state, vNow(state) + rnd(600, 1500), 'sing', h.id);
      },
    },
    confiesa: {
      perdonar(state, h) {
        clean(h, Math.max(56, h.loyalty));
        state.moral = clamp(state.moral + 3, -100, 100);
      },
      escarmiento(state, h) {
        clean(h, 47);
        hurt(state, h, 2, 'escarmiento');
        state.moral = clamp(state.moral - 6, -100, 100);
        state.respect += 2;
        state.henchmen.forEach((x) => x !== h && (x.loyalty = clamp(x.loyalty - 4, 0, 100)));
      },
      echar: (state, h) => leave(state, h, 'bien'),
    },
    encontrado: {
      ir(state, h, i, win) {
        if (win) {
          state.cash += i.data.k;
          state.respect += 2;
          return { gained: i.data.k };
        }
        heat(state, 8);
        return null;
      },
      dejar: (state) => void (state.moral = clamp(state.moral + 2, -100, 100)),
    },
  };

  function jail(state, h, untilV, mode) {
    away(state, h, 'jail', untilV, mode);
  }
  function clean(h, loyalty) {
    h.life.plot = null;
    h.life.sure = '';
    h.life.signs = [];
    h.loyalty = loyalty;
  }
  function rest(state, h) {
    const v = vNow(state);
    h.life.dayoffV = v;
    away(state, h, 'libre', (Math.floor(v / DAY) + 1) * DAY + 22 * 60);
  }
  function peace(state, h, issue, loy, chance) {
    const other = otherOf(state, issue);
    if (!other) return;
    shift(other, loy);
    if (Math.random() < chance) IC.Ties.mend(state, h, other);
  }

  // Deja la banda. how: bien (te devuelve lo tuyo) | robo | chivato | rival (se lleva lo que tenga). fired: lo has echado tú
  function leave(state, h, how, stolen, fired) {
    const c = ensure(state);
    let back = 0;
    if (how === 'bien') {
      back = Math.floor(h.pendingCash || 0);
      IC.Books.move(state, 'barrio', back);
      if (h.stash && h.stash.grams > 0) IC.State.addInventoryLot(state, h.stash.strainId, h.stash.qualityId, h.stash.grams, '', { force: true });
    }
    state.henchmen = state.henchmen.filter((x) => x !== h);
    IC.Staff.onLeave(state, h);
    IC.Ties.onLeave(state, h, fired ? 'echar' : how); // Lo que le parece a quien se llevaba bien o mal con esa persona
    c.gone.push({ name: h.name, face: h.face, how, v: vNow(state), n: stolen || 0 });
    if (c.gone.length > 9) c.gone.shift();
    c.issues.filter((i) => i.who === h.id || i.data.other === h.id).forEach((i) => finish(state, i, []));
    c.later = c.later.filter((l) => l.who !== h.id && l.data.other !== h.id);
    return back;
  }

  // --- DETENCIONES ---
  // where: si le paran fuera de la ciudad, { place, g, text } con el sitio y lo que llevaba
  function arrest(state, h, why, summary, where) {
    const zone = zoneOf(h, vNow(state));
    const spot = where ? where.place : IC.Live.where(state, h); // Si vendía en la calle, donde estuviera
    const got = where || IC.Staff.seize(state, h); // Lo que llevaba encima se pierde
    const n = round10((480 + Math.min(900, got.g * 2.2)) * scaleOf(state));
    h.pendingCash = Math.floor((h.pendingCash || 0) * 0.5);
    state.crew.issues.filter((i) => i.who === h.id).forEach((i) => finish(state, i, []));
    jail(state, h, nextMorning(vNow(state), 4), 'dentro');
    h.life.off.open = true;
    h.life.riskV = 0;
    // Quien mejor se lleva con esa persona te pedirá que le saques
    const pal = IC.Ties.pal(state, h);
    if (pal) later(state, vNow(state) + rnd(12, 30), 'beg', pal.id, otherData(h));
    const issue = open(state, 'detenido', h, { zona: zone, lugar: spot, g: got.text, variant: got.g ? '' : 'nada', n, m: round10(n * 0.35) }, summary);
    IC.State.addLog(state, `Detienen a ${h.name}${got.g ? ` con ${got.text}` : ''}${why === 'raid' ? ' en la redada' : ` en ${spot || ZONES[zone]}`}. Quiroga espera instrucciones.`, 'danger');
    return issue;
  }
  function riskOf(state, h, base) {
    const trait = { impulsivo: 1.7, ex_policia: 0.4 }[h.trait] || 1;
    return base * trait * (h.life.riskV > vNow(state) ? 3 : 1);
  }
  // hours: horas de calle desde la última vez
  function onSales(state, h, hours, summary) {
    if (hours <= 0 || !isFree(h)) return;
    if (Math.random() < riskOf(state, h, (0.001 + state.heat * 0.00008) * hours)) arrest(state, h, 'calle', summary);
  }
  function onRaid(state) {
    ensure(state);
    const list = state.henchmen.filter((h) => isFree(h) && !(h.work && h.work.trip));
    if (list.length && Math.random() < 0.6) arrest(state, pick(list), 'raid');
    IC.Lab.onRaid(state);
  }

  // Minutos de calle entre dos momentos: de 4:00 a 10:00 no vende nadie
  function workMins(from, to) {
    let total = 0;
    for (let d = Math.floor(from / DAY) - 1; d * DAY < to; d++) {
      total += Math.max(0, Math.min(to, d * DAY + WORK_TO * 60) - Math.max(from, d * DAY + WORK_FROM * 60));
    }
    return total;
  }

  // --- CUANDO ALGUIEN SE TUERCE ---
  function plot(state, h, kind, banda) {
    h.life.plot = { kind, stage: 0, nextV: vNow(state) + rnd(120, 480), banda: banda || pick(Object.keys(D.FACTION_SAY)) };
  }
  function addSign(state, h, text) {
    if (h.life.signs.some((s) => s.text === text)) return;
    h.life.signs.unshift({ v: vNow(state), text });
    h.life.signs.length = Math.min(4, h.life.signs.length);
  }
  const otherData = (h) => ({ other: h.id, otherName: h.name, otherF: isFemale(h.name) });

  function movePlot(state, h, summary) {
    const p = h.life.plot;
    const v = vNow(state);
    const hour = minOf(v) / 60;
    if (!p || v < p.nextV || hour < 10 || !isFree(h) || issueOf(state, h) || (h.work && h.work.trip)) return;
    p.stage += 1;
    p.nextV = v + rnd(1080, 1800);
    if (p.stage === 1) {
      const eff = IC.State.getEffectiveStats(state);
      if (Math.random() < 0.45 + eff.astucia * 0.07) addSign(state, h, pick(D.SIGNS.any));
    } else if (p.stage === 2) {
      const missing = p.kind === 'robo' && h.pendingCash >= 80 ? Math.round(h.pendingCash * 0.14) : 0;
      if (missing) h.pendingCash -= missing;
      if (p.kind === 'chivato') heat(state, 4);
      addSign(state, h, fill(state, h, { n: missing, banda: p.banda }, D.SIGNS[p.kind][missing ? 0 : 1]));
    } else {
      deed(state, h, summary);
      return;
    }
    // Sus mejores amigos no te van a decir nada
    const mate = state.henchmen.find((x) => x !== h && isFree(x) && !x.life.mute && x.loyalty >= 55 && x.life.vs !== h.id && IC.Ties.RANK[IC.Ties.level(state, x, h)] < 2);
    const told = state.crew.issues.concat(state.crew.later).some((x) => x.data.other === h.id);
    if (mate && !told && Math.random() < 0.6) later(state, v + rnd(40, 200), 'tip', mate.id, Object.assign(otherData(h), { banda: p.banda }));
  }

  function deed(state, h, summary) {
    const p = h.life.plot;
    const name = h.name;
    const text = say(state, h, { banda: p.banda }, D.SAY.deed[p.kind]);
    let what = '';
    if (p.kind === 'robo') {
      const stolen = Math.round(Math.min(state.cash * 0.25, 900 * scaleOf(state)));
      IC.Books.move(state, 'perdido', -stolen);
      const total = stolen + Math.floor(h.pendingCash || 0);
      what = `${name} se larga con ${money(total)} €${h.stash ? ` y ${IC.State.formatWeight(h.stash.grams)}` : ''}.`;
      const mate = state.henchmen.find((x) => x !== h && isFree(x) && x.loyalty >= 45);
      const data = Object.assign(otherData(h), { n: total, k: round10(total * 0.65) });
      note(state, h, text, summary);
      leave(state, h, 'robo', total);
      if (mate && total >= 60 && Math.random() < 0.65) later(state, vNow(state) + rnd(2, 4) * DAY, 'found', mate.id, Object.assign(data, { other: '' }));
    } else {
      note(state, h, text, summary);
      if (p.kind === 'chivato') {
        heat(state, 20);
        what = `${name} ha pactado con la policía. +20 % de Calor.`;
      } else {
        const d = IC.Catalog.DISTRICTS.find((x) => x.faction === p.banda && (state.districtControl[x.id] || 0) > 0);
        if (d) state.districtControl[d.id] = Math.max(0, state.districtControl[d.id] - 6);
        what = `${name} se va con ${D.FACTION_SAY[p.banda]}${d ? ` y pierdes control en ${ZONES[d.id]}` : ''}.`;
      }
      leave(state, h, p.kind);
    }
    IC.State.addLog(state, `Traición: ${what}`, 'danger');
    if (summary && summary.betrayals) summary.betrayals.push(what);
  }

  // --- LO QUE ESTABA PENDIENTE DE UNA HORA ---
  const LATER = {
    trip(state, h, d, summary) {
      h.life.off = null;
      if (Math.random() < riskOf(state, h, 0.05 + state.heat * 0.001)) {
        arrest(state, h, 'ruta', summary);
        return;
      }
      state.cash += d.n;
      note(state, h, say(state, h, d, D.SAY.tripOk), summary);
      IC.State.addLog(state, `${first(h.name)} vuelve del viaje: +${money(d.n)} €.`, 'success');
    },
    invest(state, h, d, summary) {
      const good = Math.random() < clamp(0.72 + (h.iq - 100) * 0.007, 0.5, 0.93);
      if (good) state.cash += d.k;
      note(state, h, say(state, h, d, good ? D.SAY.investOk : D.SAY.investKo), summary);
      IC.State.addLog(state, good ? `La inversión de ${first(h.name)} devuelve ${money(d.k)} €.` : `La inversión de ${first(h.name)} sale mal: ${money(d.n)} € perdidos.`, good ? 'success' : 'warning');
    },
    watch(state, h, d, summary) {
      const t = byId(state, d.other);
      if (!t) return;
      const p = t.life.plot;
      const data = Object.assign({}, d, { banda: p && p.banda });
      if (p) {
        t.life.sure = p.kind;
        p.nextV = Math.max(p.nextV, vNow(state) + 600); // Te da tiempo a decidir
        addSign(state, t, { robo: 'Piensa coger tu dinero y largarse.', chivato: 'Se está viendo con la policía.', rival: `Se va con ${D.FACTION_SAY[p.banda]}.` }[p.kind]);
      } else {
        t.life.signs = [];
        t.life.known = true;
      }
      note(state, h, say(state, h, data, p ? D.SAY.watchGuilty[p.kind] : D.SAY.watchClean), summary);
    },
    sing(state, h) {
      heat(state, 15);
      note(state, D.LAWYER, say(state, h, {}, D.SAY.sang));
      IC.State.addLog(state, `${h.name} ha hablado en comisaría. +15 % de Calor.`, 'danger');
    },
    beg(state, h, d, summary) {
      const o = byId(state, d.other);
      if (o && o.life.off && o.life.off.open && isFree(h)) note(state, h, IC.Ties.begs(h, o), summary);
    },
    tip: (state, h, d, summary) => void (isFree(h) && !issueOf(state, h) && byId(state, d.other) && open(state, 'aviso', h, d, summary)),
    found: (state, h, d, summary) => void (isFree(h) && !issueOf(state, h) && open(state, 'encontrado', h, d, summary)),
  };

  // Con quién puede acabar discutiendo, empezando por quien peor le cae. Con sus mejores amigos, nunca
  const rivals = (s, h) => s.henchmen.filter((x) => x !== h && isFree(x) && !issueOf(s, x) && IC.Ties.RANK[IC.Ties.level(s, h, x)] < 2).sort((a, b) => IC.Ties.nOf(s, h, a) - IC.Ties.nOf(s, h, b));

  // --- LO QUE PUEDE PASAR UN DÍA CUALQUIERA ---
  // when: si puede pasarle a esta persona. w: cuánto pesa. make: las cantidades del caso
  const EVENTS = {
    nota: { w: 3 },
    adelanto: {
      w: 3,
      when: (s, h, v) => !h.life.owes && v - h.life.loanV > 6 * DAY,
      make(s) {
        const n = round10(rnd(110, 220) * scaleOf(s));
        return { n, m: round10(n / 2), dia: `día ${IC.State.getVirtualDay(vNow(s)) + 3}` };
      },
    },
    deuda: { w: 2.5, when: (s, h) => h.life.story === 'juego', make: (s) => ({ n: round10(rnd(180, 320) * scaleOf(s)) }) },
    pelea: {
      w: 2.4,
      when: (s, h) => rivals(s, h).length > 0,
      make(s, h) {
        const other = rivals(s, h)[0];
        const was = IC.Ties.level(s, h, other);
        IC.Ties.clash(s, h, other);
        return Object.assign(otherData(other), { was });
      },
    },
    parte: {
      w: 3,
      // Los que van a comisión acaban pidiendo más
      when: (s, h) => h.life.cut > 0 && h.life.cut < IC.Catalog.HENCHMAN_ROLES[h.role].cut + 10 && (h.totalSoldGrams || 0) - h.life.partSold >= (h.role === 'conductor' ? 900 : 300),
      make(s, h) {
        h.life.partSold = h.totalSoldGrams;
        return { g: IC.State.formatWeight(h.totalSoldGrams), p: h.life.cut, q: h.life.cut + 5, n: round10(rnd(120, 200) * scaleOf(s)) };
      },
    },
    libre: { w: 2, when: (s, h, v) => v - h.life.dayoffV > 5 * DAY && minOf(v) < 20 * 60 },
    miedo: { w: 1.6, when: (s) => s.heat >= 20 },
    oferta: { w: 1, when: (s, h) => h.loyalty >= 35 && h.loyalty < 88, make: (s) => ({ banda: pick(Object.keys(D.FACTION_SAY)), n: round10(rnd(150, 300) * scaleOf(s)) }) },
    chivatazo: { w: 1.8, when: (s, h) => s.heat >= 30 && h.loyalty >= 45, make: (s) => ({ zona: pick(ZONE_IDS), n: round10(rnd(100, 180) * scaleOf(s)) }) },
    negocio: {
      w: 1.6,
      when: (s, h) => h.loyalty >= 38,
      make() {
        const strainId = pick(Object.keys(IC.Catalog.WEED_STRAINS));
        const qualityId = pick(['neutra', 'buena', 'buena']);
        const grams = pick([60, 100, 150, 200]);
        return { strainId, qualityId, grams, g: IC.State.formatWeight(grams), cepa: IC.Catalog.WEED_STRAINS[strainId].name, n: round10(IC.Catalog.getWholesaleCost(strainId, qualityId, grams) * 0.55) };
      },
    },
    moroso: { w: 2.6, when: (s, h) => h.role === 'maton', make: (s) => withShare(round10(rnd(180, 380) * scaleOf(s)), 0.55) },
    viaje: { w: 2, when: (s, h) => h.role === 'conductor' && !h.activeRoute && !(h.work && h.work.trip), make: (s) => ({ n: round10(rnd(180, 320) * scaleOf(s)) }) },
    inversion: { w: 2.6, when: (s, h) => h.role === 'contable', make: (s) => withShare(round10(rnd(250, 500) * scaleOf(s)), 1.35) },
    lista: { w: 2.6, when: (s, h) => h.role === 'hacker' && s.heat >= 10, make: (s) => ({ n: round10(rnd(150, 260) * scaleOf(s)) }) },
    aviso: {
      w: 0.8,
      when: (s, h) => s.henchmen.length >= 3 && h.loyalty >= 50 && !h.life.mute,
      make(s, h) {
        // Se fija más en quien no le cae bien, tenga o no motivos
        const other = s.henchmen.filter((x) => x !== h).map((x) => ({ x, n: IC.Ties.nOf(s, h, x) + rnd(0, 45) })).sort((a, b) => a.n - b.n)[0].x;
        if (!other.life.signs.length) addSign(s, other, pick(D.SIGNS.any));
        return otherData(other);
      },
    },
  };
  const withShare = (n, k) => ({ n, k: round10(n * k) });

  function somethingHappens(state, summary) {
    const c = state.crew;
    const v = vNow(state);
    const free = state.henchmen.filter((h) => isFree(h) && !issueOf(state, h));
    if (!free.length) return;
    // Habla antes quien lleva más tiempo callado
    free.sort((a, b) => a.life.saidV - b.life.saidV + (Math.random() - 0.5) * DAY);
    const h = free[0];
    const list = Object.keys(EVENTS).filter((k) => !c.recent.includes(k) && (!EVENTS[k].when || EVENTS[k].when(state, h, v)));
    let roll = Math.random() * list.reduce((n, k) => n + EVENTS[k].w, 0);
    const kind = list.find((k) => (roll -= EVENTS[k].w) <= 0) || 'nota';
    c.recent.push(kind);
    if (c.recent.length > 5) c.recent.shift();
    if (kind === 'nota') {
      const own = D.NOTES[h.life.story];
      const mine = own && Math.random() < 0.5;
      if (mine) h.life.known = true;
      h.life.saidV = v;
      note(state, h, say(state, h, {}, mine ? own : D.NOTES.any), summary);
      return;
    }
    const make = EVENTS[kind].make;
    const issue = open(state, kind, h, make ? make(state, h) : {}, summary);
    if (kind === 'pelea') {
      const other = byId(state, issue.data.other);
      note(state, other, fill(state, h, issue.data, pick(D.ASKS.pelea.back)));
    }
  }

  // Al empezar cada día: el ánimo baja si no haces nada por ellos y alguno puede torcerse
  function newDay(state) {
    const v = vNow(state);
    let plotting = state.henchmen.filter((h) => h.life.plot).length;
    state.henchmen.forEach((h) => {
      const L = h.life;
      // Lo bueno se olvida pronto: hay que estar pendiente de ellos
      if (h.loyalty > 55 && v - L.bonusV > 2 * DAY) h.loyalty = Math.max(55, h.loyalty - ({ leal: 1, codicioso: 3 }[h.trait] || 2));
      if (L.vs) h.loyalty = clamp(h.loyalty - 1, 0, 100);
      L.signs = L.signs.filter((s) => v - s.v < 4 * DAY || L.plot);
      if (L.plot || !isFree(h)) return;
      const greedy = h.trait === 'codicioso';
      const p = h.loyalty < 15 ? 0.7 : h.loyalty < 30 ? 0.42 : h.loyalty < 42 ? (greedy ? 0.3 : 0.08) : 0;
      if (plotting < 1 + Math.floor(state.henchmen.length / 4) && Math.random() < p) {
        const kinds = { codicioso: ['robo', 'robo', 'rival'], ex_policia: ['chivato', 'chivato', 'rival'], leal: ['rival'] }[h.trait] || ['robo', 'rival', 'chivato'];
        plot(state, h, pick(kinds));
        plotting += 1;
      } else if (h.loyalty < 78 && !L.signs.length && Math.random() < 0.06) {
        addSign(state, h, pick(D.SIGNS.any)); // Una mala semana la tiene cualquiera
      }
    });
    IC.Ties.newDay(state);
  }

  function back(state, h, summary) {
    const off = h.life.off;
    h.life.off = null;
    if (off.why === 'viaje' || off.why === 'golpe') return; // Lo cuenta su propio aviso
    if (off.why === 'libre' && Math.random() < 0.5) return;
    note(state, h, say(state, h, {}, D.SAY.back[off.mode] || D.SAY.back[off.why]), summary);
  }

  function settleLoan(state, h, summary) {
    const L = h.life;
    const trust = { codicioso: 0.62, leal: 0.95 }[h.trait] || 0.85;
    const p = clamp((L.story === 'juego' ? 0.5 : trust) + (h.loyalty - 60) * 0.004, 0.1, 0.98);
    if (Math.random() < p) {
      const n = L.owes;
      state.cash += n;
      L.owes = 0;
      note(state, h, say(state, h, { n }, D.SAY.repaid), summary);
      IC.State.addLog(state, `${first(h.name)} te devuelve ${money(n)} €.`, 'success');
    } else {
      open(state, 'plazo', h, { n: L.owes, k: round10(L.owes * 0.6) }, summary);
    }
  }

  // Una vez por segundo de juego. La banda es de todos: solo la mueve el anfitrión
  function tick(state, isOffline, summary) {
    if (IC.Coop && IC.Coop.isActingAsGuest()) return;
    if (state.era < 1 && !state.henchmen.length) return;
    const c = ensure(state);
    const v = vNow(state);
    const jumped = v - c.atV > 60; // Has dormido o viajado
    c.atV = v;
    const hour = minOf(v) / 60;

    state.henchmen.slice().forEach((h) => {
      if (h.life.off && v >= h.life.off.untilV && !(h.life.off.open && issueOf(state, h))) back(state, h, summary);
    });
    c.issues.filter((i) => v >= i.untilV).forEach((i) => expire(state, i, summary));
    c.later.filter((l) => v >= l.v).forEach((l) => {
      c.later = c.later.filter((x) => x !== l);
      const h = byId(state, l.who);
      if (h) LATER[l.act](state, h, l.data, summary);
    });
    const today = dayOf(v);
    if (today > c.day) {
      c.day = today;
      newDay(state);
    }
    if (isOffline || !state.henchmen.length) return;
    // Por la mañana no te cae todo de golpe
    if (jumped && c.nextV < v + 15) c.nextV = v + rnd(20, 90);
    if (hour < 9.5) return;
    state.henchmen.slice().forEach((h) => {
      movePlot(state, h, summary);
      if (byId(state, h.id) && h.life.owes > 0 && v >= h.life.dueV && isFree(h) && !issueOf(state, h)) settleLoan(state, h, summary);
    });
    if (v >= c.nextV && !summary.newPhoneMsg) {
      const n = Math.max(1, state.henchmen.length);
      c.nextV = v + Math.round(rnd(900, 1500) / (1 + 0.14 * (n - 1)));
      if (c.issues.filter((i) => i.kind !== 'detenido' && !D.ASKS[i.kind].lab).length < 2) somethingHappens(state, summary);
    }
  }

  // --- LO QUE HACES TÚ ---
  function talk(state, id) {
    ensure(state);
    const h = byId(state, id);
    if (!h) return fail('Ya no está en la banda.');
    const v = vNow(state);
    const L = h.life;
    if (v - L.talkV < TALK_EVERY) return fail(`Ya habéis hablado hace un rato. Dale unas horas a ${first(h.name)}.`);
    L.talkV = v;
    const lines = [];
    if (L.off) lines.push(fill(state, h, {}, D.SAY.askOff[L.off.why]));
    else {
      const mood = L.plot && L.plot.stage > 0 ? D.MOODS[D.MOODS.length - 1] : moodOf(h);
      lines.push(say(state, h, {}, mood.talk));
      const foe = byId(state, L.vs);
      const about = IC.Ties.speaks(state, h);
      if (foe) lines.push(`Con ${first(foe.name)} sigo sin hablarme, por si te lo preguntas.`);
      else if (!L.known && mood.min >= 25) {
        L.known = true;
        shift(h, 2);
        lines.push(fill(state, h, {}, D.STORIES[L.story].tell));
      } else if (about) lines.push(about);
    }
    const msg = post(state, h, 'crew_talk', [{ from: 'me', text: pick(D.SAY.ask) }].concat(lines.map((text) => ({ text }))), { status: 'done' });
    return ok(`${first(h.name)}: ${lines.join(' ')}`, { msgId: msg.id });
  }

  const TONES = {
    calma: { label: 'Preguntarle con calma', stat: 'labia', base: 0.42 },
    apretar: { label: 'Apretarle', stat: 'fuerza', base: 0.48 },
    trampa: { label: 'Tenderle una trampa', stat: 'astucia', base: 0.52 },
  };
  const tones = (state, h) =>
    Object.keys(TONES).map((k) => ({ id: k, label: TONES[k].label, stat: TONES[k].stat, chance: chanceOf(state, h, TONES[k]), hint: { calma: 'Si no pasa nada, no se ofende', apretar: 'Si te equivocas, no te lo perdona', trampa: 'Le cuentas algo falso y miras qué hace' }[k] }));

  // Hablar en serio con alguien que te da mala espina
  function face(state, id, tone) {
    ensure(state);
    const h = byId(state, id);
    const t = TONES[tone];
    if (!h || !t) return fail('Ya no está en la banda.');
    const v = vNow(state);
    const L = h.life;
    if (L.off) return fail(`${first(h.name)} no está ahora.`);
    if (issueOf(state, h)) return fail(`Contesta primero a lo que te ha dicho ${first(h.name)}.`);
    if (v - L.faceV < FACE_EVERY) return fail('Ya se lo has preguntado hoy.');
    L.faceV = v;
    const win = Math.random() < chanceOf(state, h, t);
    const mine = { from: 'me', text: fill(state, h, {}, D.SAY.face[tone]) };
    IC.Skills.practice(state, t.stat, win ? 0.3 : 0.15);
    let text;
    if (L.plot && win) {
      post(state, h, 'crew_talk', [mine], { status: 'done' });
      L.sure = L.plot.kind;
      const issue = open(state, 'confiesa', h, { variant: L.plot.kind, banda: L.plot.banda });
      return ok(`${first(h.name)}: ${issue.text}`, { win: true, caught: true, msgId: '' });
    }
    if (L.plot) {
      text = pick(D.SAY.deny);
      shift(h, -3);
    } else if (tone === 'calma') {
      text = L.known ? pick(D.SAY.calm) : fill(state, h, {}, D.STORIES[L.story].why);
      L.known = true;
      L.signs = [];
      shift(h, 1);
    } else {
      text = say(state, h, {}, D.SAY.clean[tone]);
      L.signs = [];
      if (tone === 'apretar') shift(h, -14);
    }
    const msg = post(state, h, 'crew_talk', [mine, { text }], { status: 'done' });
    return ok(`${first(h.name)}: ${text}`, { win: !L.plot, msgId: msg.id });
  }

  function dayOff(state, id) {
    ensure(state);
    const h = byId(state, id);
    if (!h) return fail('Ya no está en la banda.');
    if (h.life.off || h.activeRoute || (h.work && h.work.trip)) return fail(`${first(h.name)} no está ahora.`);
    if (vNow(state) - h.life.dayoffV < DAY_OFF.everyV) return fail('Ya ha descansado esta semana.');
    if (issueOf(state, h)) return fail(`Contesta primero a lo que te ha dicho ${first(h.name)}.`);
    shift(h, DAY_OFF.loy);
    rest(state, h);
    const text = pick(D.SAY.dayoffBack);
    post(state, h, 'crew_talk', [{ from: 'me', text: D.SAY.dayoff }, { text }], { status: 'done' });
    return ok(`${first(h.name)}: ${text}`);
  }

  function bonus(state, id) {
    ensure(state);
    const h = byId(state, id);
    if (!h) return fail('Ya no está en la banda.');
    if (vNow(state) - h.life.bonusV < BONUS.everyV) return fail(`${first(h.name)} ya tuvo su extra hace poco.`);
    if (state.cash < BONUS.cost) return fail(`Necesitas ${IC.State.dots(BONUS.cost)} €.`);
    state.cash -= BONUS.cost;
    h.life.bonusV = vNow(state);
    IC.Tell.say(state, 'prima', { who: h.name, cash: BONUS.cost });
    shift(h, BONUS.loy);
    const text = pick(D.SAY.bonusBack);
    post(state, h, 'crew_talk', [{ from: 'me', text: D.SAY.bonus }, { text }], { status: 'done' });
    return ok(`${first(h.name)}: ${text}`);
  }

  function dismiss(state, id) {
    ensure(state);
    const h = byId(state, id);
    if (!h) return fail('Ya no está en la banda.');
    if (h.life.off && h.life.off.why === 'jail') return fail(`${first(h.name)} está en el calabozo. Espera a que salga.`);
    if (h.work && h.work.trip) return fail(`${first(h.name)} está en la carretera con tu carga. Espera a que vuelva.`);
    const eff = IC.State.getEffectiveStats(state);
    const angry = h.loyalty < 35 && Math.random() < (eff.fuerza >= 7 ? 0.12 : 0.35);
    const got = leave(state, h, 'bien', 0, true);
    if (angry) heat(state, 8);
    IC.State.addLog(state, `${h.name} deja la banda.${got ? ` Te devuelve ${money(got)} €.` : ''}${angry ? ' Se va de malas maneras y habla de más: +8 % de Calor.' : ''}`, 'warning');
    IC.Tell.say(state, 'echo', { who: h.name });
    return ok(angry ? `${first(h.name)} se va dando un portazo. Y hablando de más.` : `${first(h.name)} recoge sus cosas y se va.`);
  }

  function onRecruit(state, h) {
    const c = ensure(state);
    if (state.henchmen.length === 1) c.nextV = vNow(state) + rnd(200, 420);
    note(state, h, say(state, h, {}, IC.StaffData.HOLA[h.role] || D.SAY.hola));
  }

  // Cambia cuando hay que volver a pintar algo
  function signature(state) {
    if (!state.crew) return '';
    return [
      state.crew.issues.map((i) => i.id).join(),
      state.henchmen.map((h) => (h.life ? [h.life.off ? h.life.off.why + h.life.off.untilV : '', h.life.signs.length, h.life.known ? 1 : 0, h.life.cut, h.life.vs ? 1 : 0, moodOf(h).id, h.life.owes, h.guard || ''].join('.') : '')).join(),
      IC.Ties.signature(state),
      Math.floor(vNow(state) / 30),
    ].join('|');
  }

  IC.Crew = {
    ZONES,
    shift,
    arrest,
    open, // Un asunto nuevo que espera respuesta
    zoneName: (h, v) => ZONES[zoneOf(h, v)],
    tell: note, // Alguien de tu gente te cuenta algo
    sign: addSign, // Algo que no te cuadra de esta persona
    injure: hurt,
    withHostPhone,
    deadline,
    BONUS,
    DAY_OFF,
    ensure,
    tick,
    byId,
    byFace,
    faceOf,
    isFemale,
    isFree,
    roleName,
    traitName,
    moodOf,
    nowOf,
    when,
    issueOf,
    options,
    answer,
    talk,
    tones,
    face,
    dayOff,
    bonus,
    dismiss,
    fill,
    takenNames,
    workMins,
    onSales,
    onRaid,
    onRecruit,
    signature,
    canTalk: (state, h) => vNow(state) - h.life.talkV >= TALK_EVERY,
    canFace: (state, h) => vNow(state) - h.life.faceV >= FACE_EVERY,
    canBonus: (state, h) => vNow(state) - h.life.bonusV >= BONUS.everyV,
    canRest: (state, h) => vNow(state) - h.life.dayoffV >= DAY_OFF.everyV,
    _test: { DO, EVENTS, LATER, open, plot, arrest, deadline, newDay },
  };
})(window);
