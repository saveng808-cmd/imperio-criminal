// Imperio Criminal — core/pirri.js
// El Pirri: se presenta al montar la banda, te da el parte cada mañana y avisa cuando algo se tuerce. También se habla con
// él: te cuenta su vida, te pide cosas y se enfada, pero no se va. Los negocios que trae están en core/deals.js.
// Sus frases están en data/pirri.js.
//
// state.pirri = { rel: cómo os lleváis (0-100), metV: cuándo os conocisteis, dayN: último parte dado, tip: último
//   consejo, dryV: el almacén vacío del que ya te avisó, aloneV: desde cuándo no tienes a nadie en la calle, met: a
//   quién más se ha presentado, byeV: cuándo se despidió (al llegar a la Era III), why: lo último que ha cambiado cómo
//   os lleváis, conv: lo que tenéis a medias, talkN: día de la última charla, chap: lo que ya te ha contado de su vida,
//   askV: cuándo te pedirá algo, off: su día libre, debt: lo que te debe, later: cómo acabó lo que te pidió }

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.PirriData;

  const DAY = 1440;
  const REPORT_AT = 550; // 9:10
  const START = 60;

  const SAD = 35; // Por debajo no está para bromas: antes hay que hacer las paces
  const FED_UP = 20; // Y por debajo de esto, ni negocios trae
  const GIFT = 60; // Los gramos con los que arranca el almacén el día que fundas tu cártel
  const GIFT_STRAINS = ['og_kush', 'white_widow', 'amnesia_haze'];
  const SCALE = [1, 1, 1.5, 2.2, 3, 4, 5]; // Lo que pide, según tu local

  const ok = (message, extra) => Object.assign({ ok: true, message: message || '' }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const between = (a, b) => a + Math.random() * (b - a);
  const dayOf = (v) => Math.floor(v / DAY);
  const hourOf = (v) => (v % DAY) / 60;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const weight = (g) => IC.State.formatWeight(Math.round(g));
  const strain = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const first = (h) => IC.State.firstName(h.name);
  const reportOf = (v) => Math.floor((v - REPORT_AT) / DAY);

  function ensure(state) {
    if (!(state.era > 0)) return null;
    if (!state.pirri || typeof state.pirri !== 'object') state.pirri = { rel: START, metV: 0, dayN: reportOf(vNow(state)), tip: '', dryV: 0 };
    return state.pirri;
  }

  function fill(text, d) {
    const map = Object.assign({}, d, { o: d.nombre && IC.Crew.isFemale(d.nombre) ? 'a' : 'o' });
    if (d.n !== undefined) map.n = money(d.n);
    if (typeof d.g === 'number') map.g = weight(d.g);
    return text
      .replace(/\{(\w+)\}/g, (_, k) => (map[k] === undefined ? '' : map[k]))
      .replace(/ de el /g, ' del ')
      .replace(/\bA el /g, 'Al ')
      .replace(/ a el /g, ' al ');
  }
  // Nunca lo mismo dos veces seguidas
  const lastSaid = new WeakMap();
  function say(list, d) {
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === lastSaid.get(list)) i = (i + 1) % list.length;
    lastSaid.set(list, i);
    return fill(list[i], d || {});
  }

  // Os escribe a todos los que estéis jugando
  function phones(state) {
    const guests = Object.entries((state.coop && state.coop.profiles) || {})
      .filter(([pid, p]) => IC.Coop.isOnline(pid) && p.phone)
      .map(([, p]) => p.phone);
    return [IC.Coop ? IC.Coop.hostPhoneOf(state) : state.phone].concat(guests);
  }

  // Quién te cuenta las cosas: El Pirri y, cuando se va a lo suyo, tu contable o la persona que más te aprecia
  const PIRRI = { id: D.ID, name: D.NAME, tag: D.TAG };
  function voice(state, not) {
    if (state.era < 2) return PIRRI;
    const here = state.henchmen.filter((h) => h.id !== not && h.life && !h.life.off);
    const h = here.find((x) => x.role === 'contable') || here.sort((a, b) => b.loyalty - a.loyalty)[0];
    return h ? { id: h.face || h.id, name: h.name, tag: IC.Crew.roleName(h) } : null;
  }

  // from: quién escribe; only: a qué móviles (si no se dice, a todos). Las líneas son texto, o { from: 'note', text } para una nota
  function post(state, lines, summary, extra, only, from) {
    const who = from || voice(state);
    if (!lines.length || !who) return null;
    const v = vNow(state);
    const mine = state.phone;
    const log = lines.map((l) => (typeof l === 'string' ? { from: 'client', text: l } : l));
    let sent = null;
    try {
      (only || phones(state)).forEach((phone, i) => {
        state.phone = phone;
        const msg = Object.assign(
          {
            id: `pirri_${v}_${i}_${Math.floor(Math.random() * 1e6)}`,
            contactId: who.id,
            sender: who.name,
            roleTag: who.tag,
            kind: 'crew_note',
            text: log.filter((l) => l.from !== 'note').pop().text,
            status: 'unread',
            ts: IC.State.nowSec(),
            vMin: v,
            expiresAtV: 0,
            chatLog: log.map((l) => Object.assign({ vMin: v }, l)),
          },
          extra
        );
        IC.Actions.pushPhoneMessage(state, msg);
        if (!i) sent = msg;
      });
    } finally {
      state.phone = mine;
    }
    if (summary) {
      if (!summary.newPhoneMsg) summary.newPhoneMsg = sent;
      if (!only) summary.forGuests = sent; // A los invitados también les tiene que sonar
    }
    return sent;
  }

  // Una conversación que se contesta: la misma en todos los móviles, la conteste quien la conteste.
  // o: { key: el campo que la identifica, id, kind, who: quién escribe, log, wait: te toca a ti, live: sigue abierta }
  // fresh: hay algo nuevo que leer. Si no, solo se ponen al día las que ya están en cada móvil
  function thread(state, o, summary, fresh) {
    const v = vNow(state);
    const last = o.log[o.log.length - 1];
    const news = fresh && last.from !== 'me';
    const mine = state.phone;
    const online = phones(state);
    const away = Object.values((state.coop && state.coop.profiles) || {}).map((p) => p.phone).filter((p) => p && !online.includes(p));
    let sent = null;
    try {
      online.concat(away).forEach((phone, i) => {
        const old = phone.messages.find((m) => m[o.key] === o.id);
        if (!old && (away.includes(phone) || !o.live)) return;
        const msg = Object.assign(old || { id: `hilo_${o.id}_${i}`, contactId: o.who.id, sender: o.who.name, roleTag: o.who.tag, kind: o.kind, [o.key]: o.id, expiresAtV: 0 }, {
          text: last.text,
          status: o.wait || news || (old && !fresh && old.status === 'unread' && !old.wait) ? 'unread' : 'read',
          wait: o.wait,
          live: o.live,
          ts: IC.State.nowSec(),
          vMin: fresh || !old ? v : old.vMin,
          chatLog: o.log.map((l) => Object.assign({}, l)),
        });
        if (!old || fresh) {
          if (old) phone.messages.splice(phone.messages.indexOf(old), 1);
          state.phone = phone;
          IC.Actions.pushPhoneMessage(state, msg);
        }
        if (!i) sent = msg;
      });
    } finally {
      state.phone = mine;
    }
    if (summary && news && sent) {
      if (!summary.newPhoneMsg) summary.newPhoneMsg = sent;
      summary.forGuests = sent;
    }
  }

  // =========================================================================
  // CÓMO OS LLEVÁIS
  // =========================================================================
  // Todo lo que le haces se le queda: lo último, para poder enseñártelo
  function shift(state, n, why) {
    const p = state.pirri;
    if (!p || state.era !== 1 || !n) return;
    // Caerle bien es fácil; que te aprecie de verdad, no tanto
    const real = n > 0 && p.rel > 60 ? Math.max(1, n * (1 - (p.rel - 60) / 48)) : n;
    p.rel = clamp(Math.round(p.rel + real), 0, 100);
    if (why) p.why = [{ v: vNow(state), n: Math.round(n), text: why }].concat(p.why || []).slice(0, 6);
  }
  const bondOf = (state) => D.BOND.find((b) => state.pirri.rel >= b.from) || D.BOND[D.BOND.length - 1];

  // --- LAS CHARLAS: te cuenta su vida a trozos, una cosa al día ---
  const setOf = (c) => ({ cap: () => D.STORY.find((x) => x.id === c.ref), charla: () => D.CHAT.find((x) => x.id === c.ref), paz: () => D.PEACE, pide: () => D.ASKS[c.ref] }[c.type]());
  const costOf = (c, o) => (o.cost === 'n' ? c.data.n : o.cost || 0);
  const chanceOf = (state, o) => (o.stat ? clamp(o.base + (IC.State.getEffectiveStats(state)[o.stat] - 4) * 0.035, 0.1, 0.95) : 1);
  const scaled = (state, n) => Math.round((n * SCALE[clamp(state.buildings.garito || 1, 1, 6)]) / 10) * 10;

  const show = (state, summary, fresh) => {
    const c = state.pirri.conv;
    thread(state, { key: 'talkId', id: c.id, kind: 'pirri_ask', who: PIRRI, log: c.log, wait: c.live, live: c.live }, summary, fresh);
  };
  function open(state, type, ref, lines, data, mins, summary, me) {
    const v = vNow(state);
    const line = (from) => (text) => ({ from, text: fill(text, data), vMin: v });
    state.pirri.conv = { id: `${type}${v.toString(36)}`, type, ref, data, untilV: IC.Crew.deadline(v, mins), live: true, log: (me ? [line('me')(me)] : []).concat(lines.map(line('client'))) };
    show(state, summary, true);
  }

  // Por qué no puedes hablar ahora con él, o nada si puedes
  function talkLock(state) {
    const p = state.pirri;
    const v = vNow(state);
    if (!p || !p.metV || state.era !== 1) return 'El Pirri va ya por su cuenta';
    if (p.conv && p.conv.live) return 'Te toca contestarle';
    if (hourOf(v) >= 1 && hourOf(v) < 8) return 'A estas horas duerme';
    if (IC.Deals.pirriTrip(state)) return 'Está conduciendo';
    if (dayOff(state, v)) return 'Hoy tiene el día libre';
    return p.talkN === dayOf(v) ? 'Hoy ya habéis hablado' : '';
  }
  const dayOff = (state, v) => !!(state.pirri && state.pirri.off && v >= state.pirri.off.from && v < state.pirri.off.to);

  function talk(state) {
    const why = talkLock(state);
    if (why) return fail(`${why}.`);
    const p = state.pirri;
    const today = dayOf(vNow(state));
    p.talkN = today;
    p.chap = p.chap || [];
    if (p.rel < SAD) {
      open(state, 'paz', '', pick(D.PEACE.text), { n: scaled(state, D.PEACE.n) }, 720, null, D.PEACE.me);
      return ok();
    }
    const next = D.STORY.find((x) => !p.chap.includes(x.id));
    if (next && p.rel >= next.rel && !(today - p.chapN < 2)) {
      p.chap.push(next.id);
      p.chapN = today;
      open(state, 'cap', next.id, next.text, {}, 720, null, next.me);
      return ok();
    }
    const list = D.CHAT.filter((x) => !x.after || p.chap.includes(x.after));
    const fresh = list.filter((x) => !(p.small || []).includes(x.id));
    const c = pick(fresh.length ? fresh : list);
    p.small = [c.id].concat(p.small || []).slice(0, 6);
    open(state, 'charla', c.id, c.text, {}, 720, null, c.me);
    return ok();
  }

  // Lo que puedes contestarle ahora
  function options(state) {
    const c = state.pirri && state.pirri.conv;
    const set = c && c.live && setOf(c);
    if (!set) return [];
    return set.opts.map((o) => {
      const cost = costOf(c, o);
      return { id: o.id, label: fill(o.label, c.data), hint: o.hint || '', cost, stat: o.stat || '', chance: chanceOf(state, o), why: cost > state.cash ? 'No hay bastante en la caja' : '' };
    });
  }

  const WHY = { cap: ['Te interesas por su vida', 'Una contestación que le sentó mal'], charla: ['Un rato de charla', 'Una contestación seca'], paz: ['Hablasteis las cosas', 'Le enseñaste la puerta'], pide: ['Le hiciste un favor', 'Le dijiste que no a un favor'] };

  function reply(state, convId, optId) {
    const p = ensure(state);
    const c = p && p.conv;
    if (!c || !c.live || c.id !== convId) return fail('Eso ya está contestado.');
    const o = ((setOf(c) || {}).opts || []).find((x) => x.id === optId);
    if (!o) return fail('No puedes contestar eso.');
    const cost = costOf(c, o);
    if (cost > state.cash) return fail(`Hacen falta ${money(cost)} €.`);
    const v = vNow(state);
    const win = Math.random() < chanceOf(state, o);
    const add = (from, text) => c.log.push({ from, text: fill(text, c.data), vMin: v });
    c.live = false;
    const said = fill(o.label, c.data);
    add('me', /[.?!»]$/.test(said) ? said : `${said}.`);
    if (cost) IC.Books.move(state, 'gente', -cost);
    const n = win ? o.rel : o.less;
    shift(state, n, WHY[c.type][n < 0 ? 1 : 0]);
    // Lo que cambia para los demás
    const h = c.data.id && IC.Crew.byId(state, c.data.id);
    if (h && o.loy) IC.Crew.shift(h, o.loy);
    if (h && h.work && o.firm) h.work.firm = clamp(h.work.firm + o.firm, 0, 100);
    if (o.crew) state.henchmen.forEach((x) => IC.Crew.shift(x, o.crew));
    if (o.energy) state.energy = clamp((state.energy || 0) + o.energy, 0, 100);
    if (o.off) p.off = { from: (dayOf(v) + 1) * DAY + 360, to: (dayOf(v) + 2) * DAY + 360 };
    if (o.back) p.debt = { n: cost, v: v + o.back * DAY };
    if (o.stat) IC.Skills.practice(state, o.stat, 0.15);
    if (o.say) {
      // Se sabrá más tarde
      const bad = Math.random() < (o.risk || 0);
      add('client', o.say);
      p.later = { v: o.wait ? v + o.wait * 60 : (dayOf(v) + 1) * DAY + 630, text: fill(bad ? o.lose : o.win, c.data), n: Math.round((c.data.n || 0) * (o.gain || 0)), heat: bad ? o.heat || 0 : 0 };
    } else {
      add('client', win ? o.win : o.lose);
      if (o.heat) state.heat = clamp(state.heat + o.heat, 0, 100);
    }
    show(state, null, true);
    return ok('');
  }

  // --- LO QUE TE PIDE ÉL ---
  function askFor(state, ctx) {
    const p = state.pirri;
    const v = vNow(state);
    if (!p.askV) p.askV = v + Math.round(between(2.5, 4) * DAY);
    const hour = hourOf(v);
    if (v < p.askV || hour < 10 || hour >= 20 || p.rel < FED_UP || (p.conv && p.conv.live) || p.later || IC.Deals.pirriTrip(state) || dayOff(state, v)) return;
    if (state.deals && state.deals.list.some(IC.Deals.waits)) return; // De una cosa en una
    const people = state.henchmen.filter((h) => h.work && IC.Crew.isFree(h) && !h.work.trip);
    const list = Object.keys(D.ASKS).filter((id) => {
      const a = D.ASKS[id];
      if ((p.asked || []).includes(id) || (a.after && !(p.chap || []).includes(a.after)) || (a.crew && !people.length)) return false;
      if (id === 'adelanto' && (p.debt || state.cash < scaled(state, a.n) * 2)) return false;
      return id !== 'cumple' || IC.Deals.bookedV(state, 'pirri') > v + 2.5 * DAY;
    });
    p.askV = v + Math.round(between(3.5, 6) * DAY);
    if (!list.length) return;
    const id = pick(list);
    const a = D.ASKS[id];
    const h = a.crew ? pick(people) : null;
    p.asked = [id].concat(p.asked || []).slice(0, 4);
    open(state, 'pide', id, a.text, Object.assign({}, a.n ? { n: a.flat ? a.n : scaled(state, a.n) } : {}, h ? { nombre: first(h), id: h.id } : {}), 600, ctx.summary);
  }

  // Lo que quedaba pendiente entre los dos
  function settle(state, ctx) {
    const p = state.pirri;
    const v = vNow(state);
    const c = p.conv;
    if (c && c.live && v >= c.untilV) {
      c.live = false;
      const asked = c.type === 'pide';
      if (asked) {
        c.log.push({ from: 'client', text: pick(D.LATE), vMin: v });
        shift(state, -2, 'No le contestaste');
      }
      show(state, ctx.summary, asked);
    }
    if (p.off && v >= p.off.to) p.off = null;
    if (p.debt && v >= p.debt.v) {
      IC.Books.move(state, 'gente', p.debt.n);
      post(state, [say(D.PAYBACK, { n: p.debt.n })], ctx.summary);
      p.debt = null;
    }
    if (p.later && v >= p.later.v) {
      if (p.later.n) IC.Books.move(state, 'otros', p.later.n);
      if (p.later.heat) state.heat = clamp(state.heat + p.later.heat, 0, 100);
      post(state, [p.later.text], ctx.summary);
      p.later = null;
    }
    // Ha tocado fondo: te lo dice una vez, y ni así se va
    if (p.rel < FED_UP && !p.cross) {
      p.cross = 1;
      post(state, [say(D.CROSS)], ctx.summary);
    } else if (p.rel >= SAD) p.cross = 0;
  }

  // Te presenta a la gente con la que se hacen los encargos raros
  const vouch = (state, uw, summary) => post(state, [fill(D.VOUCH[uw.id] || D.VOUCH.otro, { nombre: IC.State.firstName(uw.name) })], summary);

  // =========================================================================
  // EL DÍA QUE LE CONOCES
  // =========================================================================
  function hello(state, summary) {
    const p = state.pirri;
    const v = vNow(state);
    const end = state.road && state.road.end;
    if (end && !end.seen) return; // Todavía estás eligiendo el nombre
    const founded = !!end && !state.henchmen.length && state.era === 1 && v - end.v < DAY;
    p.metV = v;
    p.dayN = reportOf(v);
    let kid = null;
    if (!IC.Staff.count(state, 'chaval') && state.henchmen.length < IC.Staff.capacity(state)) {
      kid = IC.Staff.bring(state, 'chaval', { lvl: 1, temper: pick(['currante', 'pelota', 'nervioso']) });
    }
    const d = { nombre: kid ? first(kid) : '' };
    // Quien empieza de cero se encuentra algo en el almacén: lo justo para el primer día y medio
    const bare = founded && kid && IC.Staff.lots(state, true).reduce((n, l) => n + l.grams, 0) < GIFT;
    if (bare) {
      const strainId = pick(GIFT_STRAINS.filter((id) => IC.Catalog.WEED_STRAINS[id]));
      IC.State.addInventoryLot(state, strainId, 'neutra', GIFT, 'bags', { force: true });
      if (state.staff) state.staff.dryV = 0;
      Object.assign(d, { g: GIFT, cepa: strain(strainId) });
    }
    const lines = founded && kid ? D.HELLO.found.concat(bare ? D.HELLO.gift : [], D.HELLO.start) : D.HELLO.old.concat(kid ? D.HELLO.kid : [], state.era > 1 ? D.HELLO.bye : D.HELLO.order);
    if (state.era > 1) p.byeV = v;
    post(state, lines.map((t) => fill(t, d)), summary, null, null, PIRRI);
  }

  // Quien se une a la partida después también tiene que saber quién es
  function meet(state) {
    const p = state.pirri;
    p.met = p.met || {};
    Object.entries((state.coop && state.coop.profiles) || {}).forEach(([pid, guest]) => {
      if (p.met[pid] || !guest.phone || !IC.Coop.isOnline(pid)) return;
      p.met[pid] = 1;
      if (guest.phone.messages.some((m) => m.contactId === D.ID)) return;
      post(state, D.HELLO.mate, null, null, [guest.phone], PIRRI);
    });
  }

  // Has llegado a la Era III: ya no te hace falta nadie que te lleve de la mano
  function bye(state, summary) {
    const p = state.pirri;
    p.byeV = vNow(state);
    if (p.conv && p.conv.live) {
      p.conv.live = false;
      show(state, null, false);
    }
    if (p.debt) IC.Books.move(state, 'gente', p.debt.n); // Se va sin deberte nada
    p.debt = p.later = null;
    post(state, D.BYE.concat(D.BYE_END[moodOf(state)]), summary, null, null, PIRRI);
    IC.Deals.handOver(state);
  }

  // =========================================================================
  // EL PARTE DE CADA MAÑANA
  // =========================================================================
  const moodOf = (state) => (state.pirri.rel >= 70 ? 'bien' : state.pirri.rel < SAD ? 'mal' : 'normal');

  // El consejo del día: lo primero que falle y que no te dijera ayer
  function advice(state) {
    const S = IC.Staff;
    const team = state.henchmen.filter((h) => h.work);
    const has = (role) => S.count(state, role) > 0;
    const plants = IC.Rooms.all().filter((id) => state.grow && state.grow[id]).length;
    const pending = team.reduce((n, h) => n + (h.pendingCash || 0), 0);
    const store = S.lots(state).reduce((n, l) => n + l.grams, 0);
    const bare = IC.Rooms.all().filter((id) => !(state.grow && state.grow[id]) && IC.Actions.getMissingGrowGear(state, id).length).length;
    const list = [
      ['chaval', !has('chaval')],
      ['maceta', !plants && state.era === 1],
      ['genero', store < 10 && !!state.staff.dryV && state.cash >= 100 && has('chaval')],
      ['press', team.some((h) => h.work.press >= S.BURN)],
      ['firm', team.length > 1 && team.reduce((n, h) => n + h.work.firm, 0) / team.length < 42],
      ['jardinero', !has('jardinero') && plants >= 2, { k: plants }],
      ['primero', !has('jardinero') && plants < 2 && state.era === 1 && state.cash >= 300],
      ['contable', !has('contable') && pending >= 400, { n: pending }],
      ['conductor', !has('conductor') && store >= 250, { g: store }],
      ['quimico', IC.Lab.isOpen(state) && !has('quimico')],
      ['party', IC.Lab.isParty(vNow(state)) && S.labLots(state).length > 0 && has('chaval')],
      ['coche', state.era === 1 && state.deals && state.deals.done.n >= 1 && state.cash >= 1100 && !IC.Deals.ownCars(state).length],
      ['maton', S.count(state, 'chaval') >= 3 && !has('maton')],
      ['rooms', bare >= 2 && state.cash > 800, { k: bare }],
      ['lab', !IC.Lab.isOpen(state) && state.cash >= IC.Catalog.BUILDINGS.enfermeria.unlockCost && state.era < 3],
      ['local', team.length >= S.capacity(state)],
    ].filter(([id, on]) => on && id !== state.pirri.tip);
    const best = list[0];
    state.pirri.tip = best ? best[0] : '';
    return best ? fill(D.TIPS[best[0]], best[2] || {}) : '';
  }

  // Lo que le falta a cada jardinero para seguir
  function lacks(state) {
    return IC.Rooms.all()
      .filter((id) => IC.Staff.keeperOf(state, id))
      .map((id) => ({ id, lack: IC.Staff.lackIn(state, id) }))
      .filter((x) => x.lack)
      .slice(0, 2)
      .map(({ id, lack }) => {
        const d = { sitio: IC.Rooms.place(state, id) };
        if (lack.kind === 'semillas') return say(D.REPORT.seeds, d);
        if (lack.kind === 'equipo') return say(D.REPORT.gear, d);
        if (lack.kind === 'lleno') return say(D.REPORT.full, d);
        return `${lack.text}.`;
      });
  }

  // Lo que más se ha vendido de lo que sale del laboratorio
  function best(units) {
    const list = Object.entries(units || {}).sort((a, b) => b[1] * IC.State.getSlotUnitValue({ kind: 'contraband', itemId: b[0] }) - a[1] * IC.State.getSlotUnitValue({ kind: 'contraband', itemId: a[0] }));
    return list.length > 1 ? say(D.REPORT.best, { cosa: IC.Lab.inText(list[0][0]) }) : '';
  }

  // Los lotes de ayer y las mesas que están paradas
  function labLines(state, t) {
    const R = D.REPORT;
    const done = t.batches || [];
    const q = (x) => IC.Catalog.WEED_QUALITIES[x.q].name.toLowerCase().replace('+', '');
    const out = [];
    if (done.length) out.push(done.slice(-2).map((x) => say(R.batch, { nombre: x.who, g: IC.Lab.amount(x.item, x.n), cosa: IC.Lab.inText(x.item), nivel: q(x) })).join(' '));
    if (!IC.Lab.isOpen(state)) return out;
    const L = state.lab;
    const idle = L.desks.slice(0, IC.Lab.deskCount(state)).map((d) => (d.batch ? null : IC.Lab.chemistOf(state, d))).filter((h) => h && !h.life.off);
    if (idle.length) out.push(say(L.mat.base + L.mat.fine < 2 && !L.order ? R.boxes : R.idle, { nombre: first(idle[0]) }));
    return out;
  }

  function report(state, days) {
    const R = D.REPORT;
    const st = state.staff;
    const t = st.now;
    const list = [];
    const add = (...parts) => {
      const text = parts.filter(Boolean).join(' ');
      if (text) list.push(text);
    };
    // Lo vendido por los chavales
    if (IC.Staff.count(state, 'chaval')) {
      const net = t.contactos + t.barrio;
      // De noche, lo del laboratorio
      if (t.lab > 0) list.push([say(R.night, { n: t.lab }), best(t.units)].filter(Boolean).join(' '));
      if (t.grams > 0) add(say(R.sold, { g: t.grams, n: net }), t.grams > 25 && t.contactos > t.barrio * 1.6 ? say(R.clients) : t.grams > 25 && t.barrio > t.contactos * 1.6 ? say(R.street) : '');
      else if (st.dryV) {
        const k = Math.round((vNow(state) - st.dryV) / DAY);
        add(k >= 2 ? say(R.dryMore, { k }) : say(R.dry));
      }
      else if (IC.Staff.onDuty(state, 'chaval').length && !t.lab) add(say(R.slow));
    }
    // Cosechas y viajes
    const grams = t.harvest.reduce((n, x) => n + x.g, 0);
    const good = t.trips.filter((x) => x.kind === 'bien');
    add(
      t.harvest.length === 1 ? say(R.harvest, { g: grams, cepa: strain(t.harvest[0].strainId) }) : t.harvest.length ? say(R.harvests, { k: t.harvest.length, g: grams }) : '',
      good.length === 1 ? say(R.trip, { nombre: good[0].who, zona: IC.Crew.ZONES[good[0].dest], n: good[0].n }) : good.length ? say(R.trips, { k: good.length, n: good.reduce((n, x) => n + x.n, 0) }) : ''
    );
    labLines(state, t).forEach((text) => add(text));
    // La gente
    const late = t.unpaid;
    add(
      late.length === 1 ? say(R.unpaid, { nombre: late[0].who }) : late.length ? say(R.unpaids, { k: late.length }) : '',
      t.wages > 0 ? say(R.wages, { n: t.wages }) : '',
      t.short > 0 ? say(R.short, { n: t.short }) : ''
    );
    (t.ties || []).forEach((x) => add(say(R.ties[x.l], x)));
    if (t.ruled) add(say(t.ruled > 1 ? R.ruled : R.ruledOne, { k: t.ruled }));
    const seen = new Set();
    const slips = t.slips.filter((x) => !seen.has(x.who) && seen.add(x.who)).slice(-2);
    slips.forEach((x) => add(say(R.slip, { nombre: x.who, que: x.what })));
    add(...t.ups.slice(-2).map((x) => {
      const h = IC.Crew.byId(state, x.id);
      return h ? say(R.up, { nombre: x.who, nivel: IC.Staff.levelName(h).toLowerCase() }) : '';
    }));
    add(...t.burnt.slice(-1).map((x) => say(R.burnt, { nombre: x.who })));
    add(...t.friends.slice(-2).map((x) => say(R.friend, { nombre: x.who, otro: x.name })));
    add(...lacks(state));
    if (!list.length) list.push(say(R.none));
    IC.Deals.agenda(state).forEach((text) => add(text));
    const tip = advice(state);
    if (tip) list.push(tip);
    list.unshift(days > 1 ? say(R.open.fuera, { k: days }) : say(R.open[moodOf(state)]));
    st.was = t;
    st.now = IC.Staff.fresh();
    return list;
  }

  // =========================================================================
  // LO QUE NO PUEDE ESPERAR
  // =========================================================================
  function onTrip(state, h, res, summary) {
    if (!D.ALERT[res.kind]) return;
    post(state, [say(D.ALERT[res.kind], { nombre: res.who, zona: IC.Crew.ZONES[res.dest], g: res.lostText || res.lost, n: res.n })], summary);
  }
  // Acabas de comprar el laboratorio
  const onLab = (state) => post(state, D.LAB.map((t) => fill(t, {})), null);
  const onBurnt = (state, h, summary) => post(state, [say(D.ALERT.burnt, { nombre: first(h) })], summary, null, null, voice(state, h.id));

  // Va con el reloj de tu gente (core/staff.js)
  function tick(state, ctx) {
    const p = ensure(state);
    if (!p) return;
    const v = vNow(state);
    if (!p.metV) {
      hello(state, ctx.summary);
      return;
    }
    if (state.era > 1 && !p.byeV) {
      bye(state, ctx.summary);
      return;
    }
    if (state.era < 2) meet(state);
    const n = reportOf(v);
    if (n > p.dayN) {
      const days = n - p.dayN;
      p.dayN = n;
      post(state, report(state, days), ctx.summary);
      // Con el tiempo, lo que piensa de ti depende sobre todo de lo que se lleva
      if (state.era === 1) p.rel += Math.sign(IC.DealsData.SHARES[state.deals ? state.deals.share : 10].goal - p.rel);
      return;
    }
    if (state.era === 1) {
      settle(state, ctx);
      askFor(state, ctx);
    }
    // Sin nadie en la calle y sin dinero para fichar no hay forma de levantarse: esta vez paga él
    if (IC.Staff.count(state, 'chaval')) p.aloneV = 0;
    else if (!p.aloneV) p.aloneV = v;
    else if (state.era < 2 && v - p.aloneV > DAY && state.cash < 150 && state.henchmen.length < IC.Staff.capacity(state)) {
      const kid = IC.Staff.bring(state, 'chaval', { lvl: 1, temper: pick(['currante', 'pelota', 'nervioso']) });
      p.aloneV = 0;
      if (kid) post(state, [say(D.ALERT.kid, { nombre: first(kid) })], ctx.summary);
      return;
    }
    // Una vez por cada vez que se vacía, y con los chavales esperando
    const dry = state.staff.dryV;
    if (dry && dry !== p.dryV && v - dry >= 150 && IC.Staff.onDuty(state, 'chaval').length) {
      p.dryV = dry;
      post(state, [say(D.ALERT.dry)], ctx.summary);
    }
  }

  function signature(state) {
    const p = state.pirri;
    return p ? [p.metV ? 1 : 0, p.byeV ? 1 : 0, Math.round(p.rel), p.conv ? p.conv.id + p.conv.log.length : '', p.talkN, (p.why || []).length ? p.why[0].v : 0].join() : '';
  }

  IC.Pirri = {
    ensure, tick, post, thread, phones, voice, fill, shift, bondOf, talk, talkLock, options, reply, dayOff, vouch, onTrip, onBurnt, onLab, signature,
    _test: { hello, report, advice, askFor, open },
  };
})(window);
