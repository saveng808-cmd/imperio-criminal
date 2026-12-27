// Imperio Criminal — core/war.js
// La guerra por los barrios: los jefes rivales te escriben, te cobran, te proponen treguas y vienen a por lo
// que tienes. Tú pones gente a vigilar, vas en persona o pagas. Los textos están en data/war.js, la pantalla
// en ui/war.js, y los golpes y las defensas se juegan por momentos con core/jobs.js.
//
// state.war = { atV, day, nextV, bosses, issues, attack, later, done, favor, last, seen, open }
//   bosses[banda] = { met, truceV, beaten, callV, giftV }     truceV = hasta cuándo hay tregua
//   issues: mensajes de un jefe que esperan respuesta { id, kind, f, data, v, untilV, text }
//   attack: el ataque que viene { id, f, d, v, atV, power, hired, known, who, whoName, phase, issueId }
//   later:  cosas que pasarán a una hora { v, act, f, d, key }
//   done[barrio] = último día en que hiciste algo allí        favor = golpe que te ha encargado un jefe
// h.guard = barrio que vigila alguien de tu banda. Mientras vigila, no vende ni reparte.
// Lo que un jefe piensa de ti es state.factions[banda] (de -100 a 100) y tu parte del barrio, districtControl.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.WarData;

  const DAY = 1440;
  const LONG_AGO = -99999;
  const HOST = 'host';
  const HOLD = 0.6; // Con esto aguantado en una defensa no te quitan nada
  const ENOUGH = 0.3; // Por debajo de esto, un golpe o un trato no sirven de nada
  const WAIT = 25; // Minutos que se te espera si dijiste que irías
  const HIRE = { cost: 250, max: 3, power: 1.9 };
  const TRUCE_DAYS = 4;
  const FACTIONS = Object.keys(D.BOSSES);

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const round10 = (n) => Math.max(10, Math.round(n / 10) * 10);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - 360) / DAY); // El día empieza a las 6:00
  const hm = (v) => IC.State.formatVirtualHM(v);
  const first = (name) => IC.State.firstName(name);
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const actor = () => (IC.Coop && IC.Coop.getActorId ? IC.Coop.getActorId() : HOST);
  const uid = (v) => `gu_${v}_${Math.floor(Math.random() * 1e6)}`;

  const distOf = (d) => IC.Catalog.DISTRICTS.find((x) => x.id === d) || null;
  const ctrlOf = (state, d) => state.districtControl[d] || 0;
  const bossOf = (f) => D.BOSSES[f];
  const byFace = (key) => FACTIONS.find((f) => D.BOSSES[f].id === key) || '';
  const zoneName = (d) => IC.Crew.ZONES[d] || '';
  const total = (state) => IC.Catalog.DISTRICTS.reduce((n, d) => n + ctrlOf(state, d.id), 0);
  const heldBy = (state, f) => IC.Catalog.DISTRICTS.filter((d) => d.faction === f && ctrlOf(state, d.id) > 0);

  function ensure(state) {
    const v = vNow(state);
    let w = state.war;
    if (!w || typeof w !== 'object' || !w.bosses) w = state.war = { atV: v, day: dayOf(v), nextV: v + rnd(500, 900), bosses: {}, issues: [], attack: null, later: [], done: {}, favor: null, last: [], seen: [], open: false };
    FACTIONS.forEach((f) => {
      if (!w.bosses[f]) w.bosses[f] = { met: false, truceV: 0, beaten: 0, callV: LONG_AGO, giftV: LONG_AGO };
    });
    return w;
  }

  // --- LO QUE PIENSA DE TI ---
  const MOODS = [
    { min: 40, id: 'aliado', label: 'De tu lado', tone: 'good' },
    { min: 15, id: 'respeto', label: 'Te respeta', tone: 'good' },
    { min: -14, id: 'neutral', label: 'Te observa', tone: 'mid' },
    { min: -39, id: 'rabia', label: 'Te la tiene jurada', tone: 'low' },
    { min: -101, id: 'guerra', label: 'Te quiere fuera', tone: 'bad' },
  ];
  const moodOf = (state, f) => MOODS.find((m) => (state.factions[f] || 0) >= m.min);
  const truceOf = (state, f) => {
    const until = state.war ? state.war.bosses[f].truceV : 0;
    return until > vNow(state) ? until : 0;
  };
  function policeOn(state, f) {
    const ts = IC.State.nowSec();
    const on = (k) => {
      const x = state.police.activeEffects[k];
      return !!x && x.factionId === f && x.endsAt > ts;
    };
    return { sealed: on('precintar'), hunted: on('orden_captura') };
  }

  // --- TEXTOS ---
  function fill(text, f, data) {
    const d = data || {};
    const map = {
      barrio: zoneName(d.d), jefe: bossOf(f) ? bossOf(f).short : '', hora: d.hora, n: money(d.n || 0), k: money(d.k || 0),
      dias: d.dias, otro: d.g ? IC.Catalog.FACTIONS[d.g].name : '',
    };
    const lower = f === 'fantasmas'; // Cero no usa mayúsculas
    return text
      .replace(/(^|[.?!»] )?\{(\w+)\}/g, (_, start, k) => {
        const val = map[k] === undefined ? '' : String(map[k]);
        return (start || '') + (start !== undefined && !lower && k !== 'n' && k !== 'k' ? val.charAt(0).toUpperCase() + val.slice(1) : val);
      })
      .replace(/\b(de|a) (el|El) (?=[A-ZÁÉÍÓÚ])/g, (_, p) => (p === 'de' ? 'del ' : 'al '))
      .replace(/\b(de|a) Los (?=[A-ZÁÉÍÓÚ])/g, '$1 los ');
  }
  const say = (f, key, data) => fill(pick(bossOf(f).say[key]), f, data);
  const mine = (key) => pick(D.MINE[key]);

  function when(state, v) {
    if (v % 1440 < 360 && dayOf(v) === dayOf(vNow(state))) return `esta madrugada a las ${hm(v)}`;
    const today = IC.State.getVirtualDay(vNow(state));
    const day = IC.State.getVirtualDay(v);
    return day === today ? `hoy a las ${hm(v)}` : day === today + 1 ? `mañana a las ${hm(v)}` : `el día ${day} a las ${hm(v)}`;
  }
  // De madrugada todavía es "esta noche"
  function attackWhen(state, a) {
    if (a.known) return when(state, a.atV);
    const [from, to] = bossOf(a.f).hours;
    return `esta noche, entre las ${hm(from * 60)} y las ${hm(to * 60)}`;
  }

  function post(state, f, kind, text, extra, own) {
    const b = bossOf(f);
    const w = ensure(state);
    const v = vNow(state);
    const lines = [].concat(text);
    if (!w.bosses[f].met) {
      w.bosses[f].met = true;
      lines.unshift({ from: 'client', text: say(f, 'hola') });
    }
    const chatLog = lines.map((l) => (typeof l === 'string' ? { from: 'client', text: l, vMin: v } : { from: l.from, text: l.text, vMin: v }));
    const msg = Object.assign(
      { id: `jefe_${v}_${Math.floor(Math.random() * 1e6)}`, contactId: b.id, sender: b.name, roleTag: IC.Catalog.FACTIONS[f].name, kind, text: chatLog[chatLog.length - 1].text, status: 'unread', ts: IC.State.nowSec(), vMin: v, expiresAtV: 0, chatLog },
      extra
    );
    if (own) IC.Actions.pushPhoneMessage(state, msg);
    else IC.Crew.withHostPhone(state, () => IC.Actions.pushPhoneMessage(state, msg));
    return msg;
  }
  function note(state, f, text, summary) {
    const msg = post(state, f, 'war_note', text);
    if (summary && !summary.newPhoneMsg) summary.newPhoneMsg = msg;
    return msg;
  }
  function remember(state, text, tone) {
    const w = ensure(state);
    w.last.unshift({ v: vNow(state), text, tone: tone || '' });
    w.last.length = Math.min(w.last.length, 6);
  }
  const later = (state, mins, act, f, more) => ensure(state).later.push(Object.assign({ v: vNow(state) + Math.round(mins), act, f }, more));

  // =========================================================================
  // TU GENTE VIGILANDO
  // =========================================================================
  const guardsOf = (state, d) => (state.henchmen || []).filter((h) => h.guard === d);
  const readyGuards = (state, d) => guardsOf(state, d).filter((h) => IC.Crew.isFree(h));
  function strength(h) {
    const base = { maton: 3, chaval: 1.8, conductor: 1.7, hacker: 1.5, jardinero: 1.3, contable: 0.9 }[h.role] || 1.2;
    return base * (0.7 + h.loyalty / 250) * (h.isLieutenant ? 1.3 : 1) + ({ impulsivo: 0.5, leal: 0.4 }[h.trait] || 0);
  }
  const strengthWord = (h) => {
    const n = strength(h);
    return n >= 3.4 ? 'Impone mucho' : n >= 2.5 ? 'Impone' : n >= 1.4 ? 'Echa una mano' : 'Mejor con números';
  };

  function guard(state, hid, d) {
    const h = IC.Crew.byId(state, hid);
    if (!h) return fail('Ya no está en la banda.');
    if (!d) {
      if (!h.guard) return ok('');
      h.guard = null;
      IC.State.saveState(state);
      return ok(`${first(h.name)} deja la guardia.`);
    }
    if (state.era < 2 || !distOf(d)) return fail('Ese barrio no existe.');
    if (!IC.Crew.isFree(h)) return fail(`${first(h.name)} no está ahora.`);
    if (ctrlOf(state, d) <= 0) return fail('Ahí todavía no tienes nada que guardar.');
    if (h.guard === d) return ok('');
    if (h.work && h.work.trip) return fail(`${first(h.name)} está en la carretera.`);
    h.activeRoute = null;
    h.guard = d;
    IC.State.saveState(state);
    return ok(`${first(h.name)}: ${fill(pick(D.CREW.guardia), '', { d })}`);
  }

  function hurtMate(state, d, days) {
    const list = readyGuards(state, d);
    if (!list.length) return '';
    const h = pick(list);
    IC.Crew.injure(state, h, days || 2, 'pelea');
    return first(h.name);
  }

  // =========================================================================
  // LOS ATAQUES
  // =========================================================================
  function defenseOf(state, a) {
    return readyGuards(state, a.d).reduce((n, h) => n + strength(h), 0) + a.hired * HIRE.power + ctrlOf(state, a.d) / 25;
  }
  function powerOf(state, a) {
    const p = policeOn(state, a.f);
    return a.power * (p.hunted ? 0.55 : p.sealed ? 0.75 : 1);
  }
  // Probabilidad de aguantar si no vas tú
  const odds = (state, a) => clamp(0.5 + (defenseOf(state, a) - powerOf(state, a)) * 0.09, 0.05, 0.95);
  const lossOf = (state, d) => clamp(Math.round(7 + ctrlOf(state, d) * 0.2), 5, 28);

  function plan(state, f, d, summary, quiet) {
    const w = ensure(state);
    if (w.attack || truceOf(state, f) || ctrlOf(state, d) <= 0) return null;
    const b = bossOf(f);
    const v = vNow(state);
    const [from, to] = b.hours;
    const lead = 240;
    let atV = Math.floor(v / DAY) * DAY + rnd(from * 60, to * 60 - 20);
    while (atV < v + lead) atV += DAY;
    const eff = IC.State.getEffectiveStats(state);
    const hacker = state.henchmen.find((h) => h.role === 'hacker' && IC.Crew.isFree(h));
    const known = !b.secret || !!hacker || eff.astucia >= 7;
    const a = { id: uid(v), f, d, v, atV: Math.round(atV / 5) * 5, power: Number((b.power * (0.8 + Math.random() * 0.4) + ctrlOf(state, d) / 30 + (state.era >= 3 ? 1.5 : 0)).toFixed(1)), hired: 0, known, who: '', whoName: '', phase: 'plan', issueId: '' };
    w.attack = a;
    const data = { d, hora: hm(a.atV), n: round10((170 + ctrlOf(state, d) * 5) * b.price) };
    // A veces no avisa: se entera antes uno de los tuyos
    const mate = b.secret ? hacker : pick(state.henchmen.filter((h) => IC.Crew.isFree(h)).concat([null]));
    if (mate && known && (b.secret || (quiet !== false && Math.random() < 0.3))) IC.Crew.tell(state, mate, fill(pick(D.CREW.aviso), '', data), summary);
    else a.issueId = open(state, 'amenaza', f, data, summary, a.atV).id;
    IC.State.addLog(state, `${IC.Catalog.FACTIONS[f].name} van a por ${zoneName(d)}: ${attackWhen(state, a)}.`.replace('La Firma van', 'La Firma va'), 'danger');
    return a;
  }

  function callOff(state, a) {
    const w = state.war;
    if (w.attack === a) w.attack = null;
    closeIssue(state, a.issueId, []);
    w.nextV = Math.max(w.nextV, vNow(state) + 600);
  }

  // ¿Puede ponerse a defender ahora mismo?
  function busy(state) {
    if (state.op) return 'Estás en mitad de otra cosa';
    if (state.policeStop) return 'Te tiene parado la policía';
    if (state.injuredUntil > IC.State.nowSec()) return 'Tienes una herida';
    if (IC.Police.blocked(state)) return IC.Police.blocked(state);
    if (state.pendingEvent) return 'Acaba antes lo que tienes a medias';
    if (state.street.travelingTo) return 'Vas de camino a otro sitio';
    return '';
  }

  function join(state, on) {
    const a = state.war && state.war.attack;
    if (!a || a.phase !== 'plan') return fail('Ese ataque ya ha pasado.');
    if (on && state.injuredUntil > IC.State.nowSec()) return fail('Tienes una herida. Espera a recuperarte.');
    if (on && a.who && a.who !== actor()) return fail(`Ya va ${a.whoName || 'otra persona'}.`);
    if (!on && a.who && a.who !== actor()) return fail('No es cosa tuya.');
    a.who = on ? actor() : '';
    a.whoName = on ? nameOf(state) : '';
    IC.State.saveState(state);
    return ok(on ? `Estarás en ${zoneName(a.d)} cuando lleguen. No te acuestes antes.` : 'Se lo dejas a tu gente.');
  }
  const nameOf = (state) => (actor() === HOST ? (state.coop && state.coop.hostName) || '' : IC.Coop.getActorName(state));
  // De invitado, los identificadores están en el otro lado: se compara el nombre
  function isMe(state, a) {
    if (!a || !a.who) return false;
    if (IC.Coop.isGuest && IC.Coop.isGuest()) {
      const view = IC.Coop.getPresence(state);
      const me = view && view.players.find((p) => p.you);
      return !!me && a.who !== HOST && me.name === a.whoName;
    }
    return a.who === actor();
  }

  function hire(state) {
    const a = state.war && state.war.attack;
    if (!a || a.phase !== 'plan') return fail('Ahora no hace falta nadie.');
    if (a.hired >= HIRE.max) return fail('No hay más gente disponible esta noche.');
    if (state.cash < HIRE.cost) return fail(`Necesitas ${IC.State.dots(HIRE.cost)} €.`);
    state.cash -= HIRE.cost;
    a.hired += 1;
    IC.State.saveState(state);
    return ok('Un par de porteros con la noche libre. Se quedan hasta que pase.');
  }

  // Si dijiste que irías y va a llegar mientras duermes, no te deja acostarte
  function keepsAwake(state) {
    const a = state.war && state.war.attack;
    if (!a || a.phase !== 'plan' || !a.who) return '';
    return `${a.who === actor() ? 'Has' : `${a.whoName || 'Tu socio'} ha`} quedado en defender ${zoneName(a.d)} (${attackWhen(state, a)}). Si prefieres dormir, déjaselo a tu gente desde Territorio.`;
  }

  // --- CÓMO ACABA UN ATAQUE --- share = lo que has aguantado (1 = todo)
  function finishAttack(state, a, share, summary, played) {
    const w = ensure(state);
    const v = vNow(state);
    const b = w.bosses[a.f];
    const boss = bossOf(a.f);
    const f = IC.Catalog.FACTIONS[a.f];
    const win = share >= HOLD;
    const list = readyGuards(state, a.d);
    const before = ctrlOf(state, a.d);
    const out = { win, d: a.d, f: a.f, before, lost: 0, tax: 0, hurt: '' };
    w.attack = null;
    closeIssue(state, a.issueId, []);
    if (win) {
      state.districtControl[a.d] = clamp(before + 3, 0, 100);
      b.beaten += 1;
      if (!played) state.respect += 5;
      IC.Actions.adjustFaction(state, a.f, a.f === 'perros' ? 4 : 1);
      list.forEach((h) => (h.loyalty = clamp(h.loyalty + 3, 0, 100)));
      if (!played && Math.random() < 0.18) out.hurt = hurtMate(state, a.d, 1);
      remember(state, `Aguantáis en ${zoneName(a.d)} frente a ${f.name}.`, 'good');
    } else {
      out.lost = Math.min(before, Math.max(3, Math.round(lossOf(state, a.d) * (1 - share))));
      state.districtControl[a.d] = before - out.lost;
      out.tax = Math.floor((state.pendingDistrictTax || 0) * 0.3);
      state.pendingDistrictTax = Math.max(0, (state.pendingDistrictTax || 0) - out.tax);
      b.beaten = 0;
      IC.Actions.adjustFaction(state, a.f, 4);
      list.forEach((h) => (h.loyalty = clamp(h.loyalty - 2, 0, 100)));
      if (!played && Math.random() < 0.55) out.hurt = hurtMate(state, a.d, 2);
      if (state.districtControl[a.d] <= 0) guardsOf(state, a.d).forEach((h) => (h.guard = null));
      remember(state, `${f.name} te quitan un ${out.lost} % en ${zoneName(a.d)}.`.replace('La Firma te quitan', 'La Firma te quita'), 'bad');
    }
    IC.State.addLog(
      state,
      win
        ? `Rechazáis a ${f.name} en ${zoneName(a.d)}. +3 % de control.${out.hurt ? ` ${out.hurt} se lleva un golpe.` : ''}`
        : `Perdéis un ${out.lost} % de ${zoneName(a.d)} contra ${f.name}.${out.tax ? ` Se llevan ${money(out.tax)} € de los impuestos.` : ''}${out.hurt ? ` ${out.hurt} cae herido.` : ''}`,
      win ? 'success' : 'danger'
    );
    w.nextV = v + gap(state);
    if (played) post(state, a.f, 'war_note', say(a.f, win ? 'pierde' : 'gana', { d: a.d }), { status: 'read' });
    else {
      const mate = readyGuards(state, a.d)[0] || list[0];
      if (mate) {
        IC.Crew.tell(state, mate, fill(pick(D.CREW[win ? 'aguanta' : 'cae']), '', { d: a.d }), summary);
        later(state, rnd(30, 120), 'say', a.f, { key: win ? 'pierde' : 'gana', d: a.d });
      } else note(state, a.f, say(a.f, win ? 'pierde' : 'gana', { d: a.d }), summary);
      if (summary) summary.war = { win, text: win ? `Tu gente aguanta en ${zoneName(a.d)}` : `Pierdes un ${out.lost} % de ${zoneName(a.d)}` };
    }
    if (win && b.beaten >= 2 && !w.issues.some((i) => i.f === a.f)) later(state, rnd(200, 500), 'truce', a.f);
    out.boss = boss;
    return out;
  }

  function resolve(state, a, summary) {
    const win = Math.random() < odds(state, a);
    return finishAttack(state, a, win ? 1 : Math.random() * 0.45, summary, false);
  }

  // =========================================================================
  // LO QUE TE ESCRIBEN Y LO QUE CONTESTAS
  // =========================================================================
  function open(state, kind, f, data, summary, untilV) {
    const w = ensure(state);
    const v = vNow(state);
    const issue = { id: uid(v), kind, f, data, v, untilV: untilV || IC.Crew.deadline(v, D.ASKS[kind].mins), text: say(f, kind, data) };
    w.issues.push(issue);
    const msg = post(state, f, 'war', issue.text, { issueId: issue.id });
    if (summary) summary.newPhoneMsg = msg;
    return issue;
  }

  function closeIssue(state, id, lines) {
    const w = state.war;
    const issue = id && w.issues.find((i) => i.id === id);
    if (!issue) return;
    w.issues = w.issues.filter((i) => i !== issue);
    const v = vNow(state);
    IC.Crew.withHostPhone(state, (phone) => {
      const msg = phone.messages.find((m) => m.issueId === id);
      if (!msg) return;
      msg.status = 'done';
      lines.forEach((l) => msg.chatLog.push({ from: l.from, text: l.text, vMin: v }));
    });
  }

  function talkChance(state, f, base) {
    const eff = IC.State.getEffectiveStats(state);
    return clamp(base + (eff.labia - 5) * 0.06 + (state.factions[f] || 0) * 0.003, 0.08, 0.93);
  }

  function options(state, issue) {
    const { f, data } = issue;
    return D.ASKS[issue.kind].opts.map((o) => {
      const cost = o.cost ? data[o.cost] || 0 : 0;
      let why = cost > state.cash ? `Te faltan ${money(cost - state.cash)} €` : '';
      const a = state.war.attack;
      if (issue.kind === 'amenaza' && o.id === 'plantar' && a) {
        if (isMe(state, a)) why = 'Ya se lo has dicho';
        else if (a.who) why = `Va ${a.whoName || 'tu socio'}`;
        else if (state.injuredUntil > IC.State.nowSec()) why = 'Tienes una herida';
      }
      if (o.id === 'regatear' && data.k > state.cash) why = `Te faltan ${money(data.k - state.cash)} €`;
      return { id: o.id, label: fill(o.label, f, data), hint: o.hint ? fill(o.hint, f, data) : '', cost, stat: o.stat || '', chance: o.stat ? talkChance(state, f, o.base) : 0, why };
    });
  }

  function setTruce(state, f, days) {
    const w = ensure(state);
    const v = vNow(state);
    w.bosses[f].truceV = v + Math.round(days * DAY);
    w.bosses[f].beaten = 0;
    w.later = w.later.filter((l) => !(l.f === f && (l.act === 'attack' || l.act === 'truce')));
    if (w.attack && w.attack.f === f && w.attack.phase === 'plan') callOff(state, w.attack);
    w.issues.filter((i) => i.f === f && i.kind !== 'favor').forEach((i) => closeIssue(state, i.id, []));
  }

  // Qué pasa con cada respuesta. Devuelve la frase que contesta el jefe
  const DO = {
    amenaza: {
      plantar(state, i) {
        const a = state.war.attack;
        a.who = actor();
        a.whoName = nameOf(state);
        IC.Actions.adjustFaction(state, i.f, i.f === 'perros' ? 3 : 1);
        return { key: 'esperando', keep: true };
      },
      comprar(state, i) {
        callOff(state, state.war.attack);
        state.war.bosses[i.f].truceV = Math.max(state.war.bosses[i.f].truceV, vNow(state) + DAY);
        state.respect = Math.max(0, state.respect - 3);
        IC.Actions.adjustFaction(state, i.f, 3);
        return { key: 'pagado' };
      },
      hablar(state, i, win) {
        const a = state.war.attack;
        if (win) callOff(state, a);
        else a.power = Number((a.power * 1.2).toFixed(1));
        return { key: win ? 'calma' : 'calmaNo' };
      },
    },
    tributo: {
      pagar(state, i) {
        setTruce(state, i.f, 2);
        IC.Actions.adjustFaction(state, i.f, 5);
        return { key: 'pagado' };
      },
      regatear(state, i, win) {
        if (!win) {
          later(state, rnd(30, 120), 'attack', i.f, { d: i.data.d });
          return { key: 'rebajaNo' };
        }
        state.cash -= i.data.k;
        setTruce(state, i.f, 2);
        IC.Actions.adjustFaction(state, i.f, 3);
        return { key: 'rebaja', paid: i.data.k };
      },
      negarse(state, i) {
        state.respect += 3;
        state.henchmen.forEach((h) => (h.loyalty = clamp(h.loyalty + 2, 0, 100)));
        IC.Actions.adjustFaction(state, i.f, i.f === 'perros' ? -3 : -6);
        later(state, rnd(30, 120), 'attack', i.f, { d: i.data.d });
        return { key: 'negado' };
      },
    },
    tregua: {
      aceptar(state, i) {
        setTruce(state, i.f, i.data.dias);
        IC.Actions.adjustFaction(state, i.f, 6);
        return { key: 'trato' };
      },
      cobrar(state, i, win) {
        if (!win) return { key: 'cobradoNo' };
        state.cash += i.data.n;
        setTruce(state, i.f, i.data.dias);
        return { key: 'cobrado', gained: i.data.n };
      },
      rechazar(state, i) {
        state.respect += 2;
        IC.Actions.adjustFaction(state, i.f, -8);
        return { key: 'rechazo' };
      },
    },
    favor: {
      favorSi(state, i) {
        takeFavor(state, i, i.data.n);
        return { key: 'favorSi' };
      },
      favorMas(state, i, win) {
        if (win) takeFavor(state, i, i.data.k);
        return { key: win ? 'favorSi' : 'favorNo' };
      },
      favorNo: () => ({ key: 'favorNo' }),
    },
  };
  function takeFavor(state, i, n) {
    state.war.favor = { f: i.f, g: i.data.g, d: i.data.d, n, untilV: vNow(state) + 2 * DAY };
    IC.Actions.adjustFaction(state, i.f, 2);
  }

  function answer(state, issueId, optId) {
    const w = ensure(state);
    const issue = w.issues.find((i) => i.id === issueId);
    if (!issue || (issue.kind === 'amenaza' && !w.attack)) return fail('Eso ya está arreglado.');
    const o = D.ASKS[issue.kind].opts.find((x) => x.id === optId);
    const view = o && options(state, issue).find((x) => x.id === optId);
    if (!view) return fail('No puedes contestar eso.');
    if (view.why) return fail(`${view.why}.`);
    state.cash -= view.cost;
    let win = true;
    if (o.stat) {
      win = Math.random() < view.chance;
      IC.Skills.practice(state, o.stat, win ? 0.3 : 0.15);
    }
    // La conversación se guarda antes de mover nada: algunas respuestas cierran el asunto
    const lines = [{ from: 'me', text: mine(optId) }];
    const issues = w.issues;
    w.issues = issues.filter((i) => i !== issue);
    const res = DO[issue.kind][optId](state, issue, win) || {};
    const reply = say(issue.f, res.key, issue.data);
    lines.push({ from: 'client', text: reply });
    w.issues = w.issues.concat([issue]);
    closeIssue(state, issue.id, lines);
    const cost = view.cost || res.paid || 0;
    IC.State.addLog(state, `${bossOf(issue.f).short}: contestas "${view.label}"${cost ? ` (-${money(cost)} €)` : ''}.${o.stat ? (win ? ' Ha salido bien.' : ' Ha salido mal.') : ''}`, win ? 'info' : 'warning');
    IC.State.saveState(state);
    return ok(`${bossOf(issue.f).short}: ${reply}`, { win, gained: res.gained || 0, cost });
  }

  function expire(state, issue, summary) {
    if (issue.kind === 'amenaza') {
      closeIssue(state, issue.id, []);
      return;
    }
    closeIssue(state, issue.id, [{ from: 'client', text: say(issue.f, 'silencio', { hora: hm(vNow(state)) }) }]);
    if (issue.kind === 'tributo') later(state, rnd(30, 120), 'attack', issue.f, { d: issue.data.d });
    IC.State.addLog(state, `No has contestado a ${bossOf(issue.f).short}.`, 'warning');
  }

  // --- CUANDO LE ESCRIBES TÚ ---
  const callCost = (state, f, what) => round10((what === 'tregua' ? 260 + total(state) * 2.2 : 260) * bossOf(f).price);
  function callInfo(state, f, what) {
    const w = ensure(state);
    const b = w.bosses[f];
    const v = vNow(state);
    const cost = callCost(state, f, what);
    let why = '';
    if (what === 'tregua') {
      if (truceOf(state, f)) why = 'Ya hay tregua';
      else if (w.issues.some((i) => i.f === f)) why = 'Contéstale primero';
      else if (v - b.callV < DAY) why = 'Mañana puedes volver a intentarlo';
    } else if (v - b.giftV < 2 * DAY) why = 'Le mandaste algo hace poco';
    else if ((state.factions[f] || 0) >= 60) why = 'No le hace falta';
    if (!why && state.cash < cost) why = `Te faltan ${money(cost - state.cash)} €`;
    return { what, cost, why, chance: what === 'tregua' ? talkChance(state, f, 0.34 + bossOf(f).word + Math.min(0.2, b.beaten * 0.1)) : 1, days: TRUCE_DAYS };
  }

  function call(state, f, what) {
    if (!bossOf(f) || state.era < 2 || !['tregua', 'regalo'].includes(what)) return fail('Ese número no existe.');
    const w = ensure(state);
    const i = callInfo(state, f, what);
    if (i.why) return fail(`${i.why}.`);
    const v = vNow(state);
    const lines = [{ from: 'me', text: mine(what) }];
    let win = true;
    if (what === 'tregua') {
      w.bosses[f].callV = v;
      win = Math.random() < i.chance;
      IC.Skills.practice(state, 'labia', win ? 0.3 : 0.15);
      if (win) {
        state.cash -= i.cost;
        setTruce(state, f, TRUCE_DAYS);
        IC.Actions.adjustFaction(state, f, 4);
        IC.State.addLog(state, `Tregua de ${TRUCE_DAYS} días con ${IC.Catalog.FACTIONS[f].name} (-${money(i.cost)} €).`, 'success');
      }
    } else {
      w.bosses[f].giftV = v;
      state.cash -= i.cost;
      IC.Actions.adjustFaction(state, f, 8);
      IC.State.addLog(state, `Le mandas un detalle a ${bossOf(f).short} (-${money(i.cost)} €).`, 'info');
    }
    const reply = say(f, what === 'regalo' ? 'regalo' : win ? 'siTregua' : 'noTregua', { dias: TRUCE_DAYS });
    w.bosses[f].met = true;
    const msg = post(state, f, 'war_talk', lines.concat([{ from: 'client', text: reply }]), { status: 'done' }, true);
    IC.State.saveState(state);
    return ok(`${bossOf(f).short}: ${reply}`, { win, cost: win ? i.cost : 0, msgId: msg.id });
  }

  // =========================================================================
  // LO QUE HACES TÚ EN UN BARRIO (se juega por momentos, como los encargos)
  // =========================================================================
  const opDef = (state, op) => {
    const m = D.MODES[op.war.mode];
    return {
      title: op.war.mode === 'defensa' ? `Defender ${zoneName(op.war.d)}` : op.war.mode === 'golpe' ? D.PLACES[op.war.d].local : fill(m.name, op.war.f, { d: op.war.d }),
      place: op.war.mode === 'defensa' ? `Vienen ${IC.Catalog.FACTIONS[op.war.f].name.replace(/^Los /, 'los ').replace(/^La /, 'los de La ')}` : distOf(op.war.d).name, art: D.PLACES[op.war.d].art, heat: m.heat, respect: m.respect, giver: '', giverName: '', mins: m.mins, kinds: m.kinds, stats: m.stats, start: op.path[0], end: op.path[2],
    };
  };
  const personOf = (op, who) => (who === 'jefe' ? { id: bossOf(op.war.f).id, name: bossOf(op.war.f).short } : null);

  function hitInfo(state, d, mode) {
    const dist = distOf(d);
    const m = D.MODES[mode];
    if (!dist || !m || mode === 'defensa') return null;
    const w = ensure(state);
    const v = vNow(state);
    const ctrl = ctrlOf(state, d);
    const eff = IC.State.getEffectiveStats(state);
    const p = policeOn(state, dist.faction);
    const skill = clamp(Math.floor((eff[m.stats[0]] + eff[m.stats[1]] - 8) / 2), 0, 6);
    const gain = Math.min(100 - ctrl, Math.max(5, Math.round((m.gain + skill + (p.sealed ? 4 : 0) + (p.hunted ? 8 : 0)) * (1 - ctrl * 0.004))));
    const loot = mode === 'golpe' ? round10(dist.maxDailyTax * (1.1 - ctrl * 0.005)) : 0;
    const truce = truceOf(state, dist.faction);
    let why = '';
    if (state.era < 2) why = 'Llega con la Era III';
    else if (ctrl >= 100) why = 'Ya es tuyo del todo';
    else if (busy(state)) why = busy(state);
    else if (w.attack && w.attack.d === d) why = 'Primero hay que aguantar el ataque';
    else if (w.done[d] === dayOf(v)) why = 'Hoy ya te has movido por aquí';
    else if (!IC.Jobs.isOpen(m, v)) why = `Desde las ${hm(m.hours[0] * 60)}`;
    else if (state.energy < m.energy) why = `Necesitas ${m.energy} de energía`;
    else if (state.cash < m.cash) why = `Necesitas ${money(m.cash)} €`;
    return { d, mode, f: dist.faction, name: fill(m.name, dist.faction, { d }), verb: m.verb, brief: m.brief, energy: m.energy, cash: m.cash, hours: IC.Jobs.hoursText(m), stats: m.stats.map((s) => ({ id: s, lvl: eff[s] })), gain, loot, truce: mode === 'pacto' ? 0 : truce, rival: m.rival, why };
  }

  // Que no te toque lo mismo dos veces seguidas
  function fresh(state, list) {
    const w = ensure(state);
    const unseen = list.filter((x) => !w.seen.includes(x));
    const x = pick(unseen.length ? unseen : list);
    w.seen = [x].concat(w.seen.filter((y) => y !== x)).slice(0, 8);
    return x;
  }
  function pathOf(state, mode, d, f) {
    const twist = fresh(state, IC.Jobs.twistsFor(state, D.MODES[mode].kinds));
    if (mode === 'golpe') return [`golpe_${d}_1`, twist, `golpe_${d}_2`];
    if (mode === 'calle') return [`calle_${d}`, twist, fresh(state, ['calle_fin_1', 'calle_fin_2', 'calle_fin_3'])];
    if (mode === 'pacto') return [`pacto_${f}_1`, twist, fresh(state, ['pacto_fin_1', 'pacto_fin_2'])];
    return [`defensa_${f}_1`, twist, fresh(state, ['defensa_fin_1', 'defensa_fin_2', 'defensa_fin_3'])];
  }
  function startOp(state, mode, d, f, more) {
    const v = vNow(state);
    IC.Skills.leave(state);
    state.street.watch = null;
    state.street.hidden = null;
    state.street.handoff = null;
    state.op = Object.assign(
      {
        id: uid(v), key: mode, kind: 'war', startV: v, step: 0, path: pathOf(state, mode, d, f), chase: false,
        pay: 0, cash: 0, loot: 0, tons: 0, alert: Math.round(clamp(6 + state.heat * 0.25, 0, 40)), goods: null, itemId: '', amount: 0, seen: [], hurt: false, help: 0, war: { mode, d, f },
      },
      more
    );
  }

  function hit(state, d, mode) {
    const i = hitInfo(state, d, mode);
    if (!i) return fail('Ese barrio no existe.');
    if (i.why) return fail(`${i.why}.`);
    const w = ensure(state);
    state.energy = clamp(state.energy - i.energy, 0, 100);
    state.cash -= i.cash;
    w.done[d] = dayOf(vNow(state));
    startOp(state, mode, d, i.f, { pay: i.gain, cash: i.loot });
    if (i.truce) {
      w.bosses[i.f].truceV = 0;
      IC.Actions.adjustFaction(state, i.f, -20);
      state.moral = clamp(state.moral - 6, -100, 100);
      later(state, rnd(20, 60), 'say', i.f, { key: 'rota', d });
      later(state, rnd(90, 240), 'attack', i.f, { d });
      state.op.war.broke = true;
    }
    IC.State.addLog(state, `${i.name} (${distOf(d).name}).${i.truce ? ` Rompes la tregua con ${IC.Catalog.FACTIONS[i.f].name}.` : ''}`, i.truce ? 'warning' : 'info');
    IC.State.saveState(state);
    return ok('');
  }

  function startDefense(state, a) {
    state.energy = clamp(state.energy - D.MODES.defensa.energy, 0, 100);
    a.phase = 'live';
    a.liveV = vNow(state);
    closeIssue(state, a.issueId, []);
    startOp(state, 'defensa', a.d, a.f, { pay: 100, loot: Number((odds(state, a) * 0.5).toFixed(2)), alert: Math.round(clamp(4 + state.heat * 0.15, 0, 25)), help: Number(Math.min(0.16, Math.max(0, (defenseOf(state, a) - powerOf(state, a) * 0.5) * 0.025)).toFixed(3)) });
    state.op.war.attack = a.id;
  }

  // Lo que llevas ganado hasta ahora, y con qué palabras se enseña
  function secured(state, op) {
    const loot = clamp(op.loot, 0, 1.25);
    if (op.war.mode === 'defensa') return { money: 0, items: 0, pct: Math.round(Math.min(1, loot) * 100), text: '' };
    const pct = loot < ENOUGH ? 0 : Math.min(100 - ctrlOf(state, op.war.d), Math.round(op.pay * loot));
    const cash = pct ? Math.round((op.cash || 0) * loot) : 0;
    return { money: cash, items: 0, pct, text: `${pct} % de control${cash ? ` y ${money(cash)} €` : ''}` };
  }
  function opView(state, op) {
    const have = secured(state, op);
    const def = op.war.mode === 'defensa';
    const mates = def ? readyGuards(state, op.war.d).map((h) => first(h.name)) : [];
    return {
      mode: op.war.mode, defense: def, pct: have.pct,
      steps: D.MODES[op.war.mode].steps,
      goal: def ? `Con un ${HOLD * 100} % no te quitan nada` : `Hasta ${op.pay} % de control${op.cash ? ` y ${money(op.cash)} €` : ''}`,
      have: def ? (have.pct >= HOLD * 100 ? `Aguantas: ${have.pct} %` : have.pct > 0 ? `Resistís un ${have.pct} %` : 'Ya están aquí') : have.pct > 0 ? `Llevas un ${have.text}` : op.loot > 0.02 ? 'Todavía no basta' : 'Aún no has ganado nada',
      leave: def ? 'Retirarte con los tuyos' : have.pct > 0 ? `Irte con un ${have.text}` : 'Dejarlo estar',
      help: mates.length ? `${mates.join(', ').replace(/, ([^,]*)$/, ' y $1')} ${mates.length === 1 ? 'está' : 'están'} contigo${op.help ? `: +${Math.round(op.help * 100)} % en todo` : ''}.` : '',
    };
  }

  // El encargo ha terminado: qué pasa con el barrio. Rellena lo que se enseña al final
  function settle(state, op, how, end) {
    const { mode, d, f } = op.war;
    const w = ensure(state);
    const caught = how === 'caught' || how === 'surrender';
    const v = vNow(state);
    const zone = zoneName(d);
    if (mode === 'defensa') {
      const a = w.attack && w.attack.id === op.war.attack ? w.attack : { id: op.war.attack, f, d, power: 6, hired: 0, issueId: '' };
      const share = caught ? 0 : clamp(op.loot, 0, 1) * ({ left: 0.6, escaped: 0.7 }[how] || 1);
      const r = finishAttack(state, a, share, null, true);
      IC.Trade.did(state, 'maton', r.win ? 8 : 5);
      end.money = 0;
      end.heading = r.win ? 'Aguantáis' : caught ? 'Os pillan a todos' : 'Os han ganado';
      end.bad = !r.win;
      end.chips = [r.win ? { text: `+3 % en ${zone}`, tone: 'good' } : { text: `−${r.lost} % en ${zone}`, tone: 'bad' }];
      if (r.tax) end.chips.push({ text: `Se llevan ${money(r.tax)} € de los impuestos`, tone: 'bad' });
      if (r.win && !caught) state.respect += 2;
      end.giver = bossOf(f).id;
      end.giverName = bossOf(f).short;
      end.mood = r.win ? 'angry' : 'happy';
      end.quote = say(f, r.win ? 'pierde' : 'gana', { d });
      return;
    }
    if (!caught) IC.Trade.did(state, 'maton', 6);
    const before = ctrlOf(state, d);
    const pct = caught ? 0 : Math.round(secured(state, op).pct * (how === 'escaped' ? 0.6 : 1));
    state.districtControl[d] = clamp(before + pct, 0, 100);
    const now = state.districtControl[d];
    const m = D.MODES[mode];
    const good = how === 'done' && pct > 0;
    const part = good ? 1 : pct > 0 || caught ? 0.6 : 0.3;
    const rival = m.rival > 0 && !good ? -2 : Math.round(m.rival * part);
    if (rival) IC.Actions.adjustFaction(state, f, rival);
    if (m.moral) state.moral = clamp(state.moral + Math.round(m.moral * part), -100, 100);
    end.heading = { done: good ? { pacto: 'Trato cerrado', calle: 'Ya te conocen', golpe: 'El local es tuyo' }[mode] : { pacto: 'No hay trato', calle: 'No te hacen caso', golpe: 'No sale bien' }[mode], left: 'Te vas a tiempo' }[how];
    end.bad = how === 'done' && !good;
    end.chips = [pct ? { text: `+${pct} % en ${zone}: ya tienes un ${now} %`, tone: 'good' } : { text: `Sin cambios en ${zone}`, tone: '' }];
    if (rival) end.chips.push({ text: `${rival > 0 ? '+' : '−'}${Math.abs(rival)} con ${IC.Catalog.FACTIONS[f].name}`, tone: rival > 0 ? 'good' : 'bad' });
    end.quiet = true;
    if (mode === 'pacto' && !caught) {
      end.giver = bossOf(f).id;
      end.giverName = bossOf(f).short;
      end.mood = good ? 'happy' : 'suspicious';
      end.quote = say(f, good ? 'pacto' : 'rechazo', { d });
      w.bosses[f].met = true;
    }
    if (pct || mode === 'golpe') remember(state, pct ? `+${pct} % en ${zone}.` : `El golpe en ${zone} no sale.`, pct ? 'good' : 'bad');
    IC.State.addLog(state, `${opDef(state, op).title}: ${pct ? `+${pct} % en ${zone} (${now} %)` : 'te vas sin nada'}${end.money ? ` y +${money(end.money)} €` : ''}.`, pct ? 'success' : 'warning');
    if (!caught) IC.Tell.say(state, pct ? 'terreno' : 'nada', { room: zone, n: now, cash: end.money });
    // El jefe se entera
    if (now >= 100 && before < 100) {
      later(state, rnd(20, 60), 'say', f, { key: 'perdido', d });
      state.respect += 15;
      end.chips.push({ text: 'El barrio entero es tuyo: +15 de respeto', tone: 'good' });
    } else if (mode !== 'pacto' && !op.war.broke && (mode === 'golpe' || Math.random() < 0.45)) later(state, rnd(25, 110), 'say', f, { key: mode, d });
    if (mode === 'golpe') w.nextV = Math.min(w.nextV, v + rnd(420, 1100));
    const fav = w.favor;
    if (fav && fav.d === d && mode !== 'pacto' && pct >= 5) {
      state.cash += fav.n;
      w.favor = null;
      IC.Actions.adjustFaction(state, fav.f, 10);
      end.chips.push({ text: `+${money(fav.n)} € de ${bossOf(fav.f).short}`, tone: 'good' });
      later(state, rnd(10, 40), 'say', fav.f, { key: 'favorHecho', d, n: fav.n });
      IC.State.addLog(state, `${bossOf(fav.f).short} te paga ${money(fav.n)} € por lo de ${zone}.`, 'success');
    }
  }

  // =========================================================================
  // EL TIEMPO
  // =========================================================================
  const dailyTax = (state) => IC.Catalog.DISTRICTS.reduce((n, d) => n + Math.round((d.maxDailyTax * ctrlOf(state, d.id)) / 100), 0);
  // Cuanto más tienes, más a menudo vienen
  const gap = (state) => Math.max(420, Math.round(rnd(1300, 2500) / (0.75 + total(state) / 260)));

  function newDays(state, n, summary) {
    const tax = dailyTax(state) * Math.min(3, n);
    if (!tax) return;
    state.pendingDistrictTax = (state.pendingDistrictTax || 0) + tax;
    if (summary) summary.taxAccrued = tax;
    IC.State.addLog(state, `Tus barrios han pagado: ${money(tax)} € por cobrar en Territorio.`, 'success');
  }

  // Un jefe se decide a hacer algo
  function act(state, summary) {
    const w = state.war;
    const can = [];
    const add = (weight, run) => weight > 0 && can.push({ weight, run });
    FACTIONS.forEach((f) => {
      const b = bossOf(f);
      const aff = state.factions[f] || 0;
      const held = heldBy(state, f);
      const mineThere = held.reduce((n, d) => n + ctrlOf(state, d.id), 0);
      const target = () => {
        const tot = held.reduce((n, d) => n + ctrlOf(state, d.id), 0);
        let x = Math.random() * tot;
        return (held.find((d) => (x -= ctrlOf(state, d.id)) <= 0) || held[0]).id;
      };
      if (truceOf(state, f) || w.issues.some((i) => i.f === f)) return;
      if (held.length && aff < 40) {
        add((0.5 + mineThere / 60 + Math.max(0, -aff) / 30) * b.anger, () => plan(state, f, target(), summary));
        if (aff < 25) add((0.4 + mineThere / 120) * b.greedy, () => {
          const d = target();
          const n = round10((120 + ctrlOf(state, d) * 6) * b.price);
          open(state, 'tributo', f, { d, n, k: round10(n * 0.55) }, summary);
        });
      }
      if (!w.favor && aff > -25) {
        const others = IC.Catalog.DISTRICTS.filter((d) => d.faction !== f && ctrlOf(state, d.id) < 90 && !truceOf(state, d.faction));
        if (others.length) add(0.35 + Math.max(0, aff) / 60, () => {
          const d = pick(others);
          const n = round10((320 + Math.max(0, aff) * 5) * b.price);
          open(state, 'favor', f, { d: d.id, g: d.faction, n, k: round10(n * 1.4) }, summary);
        });
      }
    });
    if (!can.length) return;
    let x = Math.random() * can.reduce((n, c) => n + c.weight, 0);
    (can.find((c) => (x -= c.weight) <= 0) || can[can.length - 1]).run();
  }

  const LATER = {
    say: (state, l, summary) => note(state, l.f, say(l.f, l.key, l), summary),
    attack(state, l, summary) {
      if (state.war.attack) {
        l.v = vNow(state) + 300;
        state.war.later.push(l);
      } else plan(state, l.f, ctrlOf(state, l.d) > 0 ? l.d : (heldBy(state, l.f)[0] || {}).id, summary, false);
    },
    truce(state, l, summary) {
      if (truceOf(state, l.f) || state.war.issues.some((i) => i.f === l.f) || (state.war.attack && state.war.attack.f === l.f)) return;
      open(state, 'tregua', l.f, { dias: TRUCE_DAYS, n: round10((180 + total(state)) * bossOf(l.f).price) }, summary);
    },
  };

  // Una vez por segundo de juego. La guerra es de todos: la mueve el anfitrión, pero cada cual acude a lo suyo
  function tick(state, isOffline, summary) {
    if (state.era < 2) return;
    const w = ensure(state);
    const v = vNow(state);
    const a = w.attack;
    if (a && a.phase === 'plan' && a.who === actor() && v >= a.atV && v < a.atV + WAIT && !busy(state)) startDefense(state, a);
    if (IC.Coop && IC.Coop.isActingAsGuest()) return;

    if (!w.open) {
      w.open = true;
      w.day = dayOf(v);
      w.nextV = v + rnd(500, 900);
      if (ctrlOf(state, 'barrio_asfalto') > 0) later(state, 25, 'say', 'perros', { key: 'primera', d: 'barrio_asfalto' });
    }
    const jumped = v - w.atV > 60; // Has dormido o viajado
    w.atV = v;
    const today = dayOf(v);
    if (today > w.day) {
      newDays(state, today - w.day, summary);
      w.day = today;
    }
    if (w.attack) {
      const x = w.attack;
      if (x.phase === 'plan' && v >= x.atV + (x.who ? WAIT : 0)) {
        if (x.who) IC.State.addLog(state, `Dijiste que irías a ${zoneName(x.d)} y no has llegado.`, 'warning');
        resolve(state, x, summary);
      } else if (x.phase === 'live') {
        // Si quien estaba defendiendo ya no está, lo acaba tu gente
        const p = x.who !== HOST && state.coop && state.coop.profiles ? state.coop.profiles[x.who] : null;
        const op = x.who === HOST ? state.op : p && p.op;
        if (!op || !op.war || op.war.attack !== x.id || v > x.liveV + 240) {
          if (p && p.op && p.op.war && p.op.war.attack === x.id) p.op = null;
          resolve(state, x, summary);
        }
      }
    }
    w.issues.filter((i) => v >= i.untilV).forEach((i) => expire(state, i, summary));
    if (w.favor && v >= w.favor.untilV) {
      const { f, d } = w.favor;
      w.favor = null;
      IC.Actions.adjustFaction(state, f, -8);
      note(state, f, say(f, 'favorTarde', { d }), summary);
    }
    if (isOffline) return;
    if (jumped && w.nextV < v + 30) w.nextV = v + rnd(40, 160);
    const hour = (((v % DAY) + DAY) % DAY) / 60;
    if (hour < 9.5) return; // De noche se ataca, pero no se escribe
    const due = w.later.filter((l) => v >= l.v);
    if (due.length && !summary.newPhoneMsg) {
      const l = due[0];
      w.later = w.later.filter((x) => x !== l);
      LATER[l.act](state, l, summary);
    }
    if (v >= w.nextV && !summary.newPhoneMsg) {
      if (w.attack || w.later.some((l) => l.act === 'attack')) w.nextV = v + 240;
      else {
        w.nextV = v + gap(state);
        act(state, summary);
      }
    }
  }

  // Cambia cuando hay que volver a pintar algo
  function signature(state) {
    if (state.era < 2 || !state.war) return '';
    const w = state.war;
    const a = w.attack;
    return JSON.stringify([
      state.districtControl, state.factions, w.issues.map((i) => i.id), a ? [a.id, a.hired, a.who, a.phase, a.power] : 0, w.favor ? w.favor.d : 0,
      FACTIONS.map((f) => [truceOf(state, f), w.bosses[f].met ? 1 : 0]), w.last.length ? w.last[0].v + w.last[0].text : '', w.done,
      state.henchmen.map((h) => h.guard || 0), Math.floor(state.energy), Math.floor(vNow(state) / 15),
    ]);
  }

  // Lo que hay que mirar ya: ataques sin preparar y jefes sin contestar
  const pending = (state) => (state.era < 2 || !state.war ? 0 : state.war.issues.length + (state.war.attack && !state.war.attack.issueId ? 1 : 0));

  IC.War = {
    HOLD, HIRE, FACTIONS,
    ensure, tick, signature, pending,
    bossOf, byFace, moodOf, truceOf, policeOn, zoneName, when, attackWhen,
    guardsOf, readyGuards, strength, strengthWord, guard, hurtMate,
    odds, lossOf, join, isMe, hire, keepsAwake,
    options, answer, callInfo, call,
    hitInfo, hit, opDef, personOf, opView, secured, settle, fill, dailyTax,
    _test: { plan, open, act, later, resolve, finishAttack, startDefense, setTruce, newDays, LATER },
  };
})(window);
