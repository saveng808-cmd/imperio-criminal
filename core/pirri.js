// Imperio Criminal — core/pirri.js
// El Pirri: se presenta al montar la banda, te da el parte cada mañana y avisa cuando algo se tuerce.
// Sus frases están en data/pirri.js.
//
// state.pirri = { rel: cómo os lleváis (0-100), metV: cuándo os conocisteis, dayN: último parte dado, tip: último
//   consejo, dryV: el almacén vacío del que ya te avisó, aloneV: desde cuándo no tienes a nadie en la calle, met: a
//   quién más se ha presentado, byeV: cuándo se despidió (al llegar a la Era III) }

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.PirriData;

  const DAY = 1440;
  const REPORT_AT = 550; // 9:10
  const START = 60;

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
  const say = (list, d) => fill(pick(list), d || {});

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

  // from: quién escribe; only: a qué móviles (si no se dice, a todos)
  function post(state, lines, summary, extra, only, from) {
    const who = from || voice(state);
    if (!lines.length || !who) return null;
    const v = vNow(state);
    const mine = state.phone;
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
            text: lines[lines.length - 1],
            status: 'unread',
            ts: IC.State.nowSec(),
            vMin: v,
            expiresAtV: 0,
            chatLog: lines.map((text) => ({ from: 'client', text, vMin: v })),
          },
          extra
        );
        IC.Actions.pushPhoneMessage(state, msg);
        if (!i) sent = msg;
      });
    } finally {
      state.phone = mine;
    }
    if (summary && !summary.newPhoneMsg) summary.newPhoneMsg = sent;
    return sent;
  }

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
    const lines = founded && kid ? D.HELLO.found.slice() : D.HELLO.old.concat(kid ? D.HELLO.kid : [], state.era > 1 ? D.HELLO.bye : D.HELLO.order);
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
    state.pirri.byeV = vNow(state);
    post(state, D.BYE.slice(), summary, null, null, PIRRI);
  }

  // =========================================================================
  // EL PARTE DE CADA MAÑANA
  // =========================================================================
  const moodOf = (state) => (state.pirri.rel >= 70 ? 'bien' : state.pirri.rel < 35 ? 'mal' : 'normal');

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
      ['press', team.some((h) => h.work.press >= S.BURN)],
      ['firm', team.length > 1 && team.reduce((n, h) => n + h.work.firm, 0) / team.length < 42],
      ['jardinero', !has('jardinero') && plants >= 2, { k: plants }],
      ['contable', !has('contable') && pending >= 400, { n: pending }],
      ['conductor', !has('conductor') && store >= 250, { g: store }],
      ['quimico', IC.Lab.isOpen(state) && !has('quimico')],
      ['party', IC.Lab.isParty(vNow(state)) && S.labLots(state).length > 0 && has('chaval')],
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
      else if (st.dryV) add(say(R.dry));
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
      return;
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

  const signature = (state) => (state.pirri ? [state.pirri.metV ? 1 : 0, state.pirri.byeV ? 1 : 0, Math.round(state.pirri.rel)].join() : '');

  IC.Pirri = { ensure, tick, post, onTrip, onBurnt, onLab, signature, _test: { hello, report, advice } };
})(window);
