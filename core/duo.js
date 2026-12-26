// Imperio Criminal — core/duo.js
// Los encargos a dos manos: uno va delante y elige, el otro le cubre, y en cada momento se cambian. Se propone por el chat
// (k: 'junto', r: qué encargo) y empieza en cuanto alguien contesta que va (k: 'voy-contigo').
//
// Los dos llevan una copia del mismo encargo en state.op (core/jobs.js). Solo la toca el navegador de quien abre la partida:
//   op.duo = { id, who, i, n, pick, aid, at, odds, helps, look, looked, hurt, last, lost }
//     who    las señas de los dos: quien lo propuso y quien se apuntó. Delante va who[i]
//     pick   lo que ha elegido quien va delante (-1: nada aún)     aid    cómo le cubre el otro ('': nada aún; '-': no se le ha esperado)
//     odds   las posibilidades de quien va delante                 helps  lo que aporta cada forma de cubrirle
//     look   la prueba de este momento, si es una en la que cada uno ve una parte      at  desde cuándo se espera a alguien
//     hurt   quién va con una herida                               last   cómo ha ido lo anterior, para enseñárselo a los dos
//   op.over = true cuando ha acabado y falta que cada uno lo cierre

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.DuoData;

  const PAY = 1.35; // Entre dos se cobra más...
  const TIRED = 0.75; // ...y cada uno se cansa menos
  const WAIT = 12000; // Lo que hay que esperar a la otra persona antes de seguir sin ella
  const FRESH = 240; // Minutos del juego que vale una propuesta
  const HINT = 5; // Alerta que cuesta cada pista a partir de la segunda
  const TRIES = 2; // Veces que se puede probar el candado
  const COPS = 7; // Patrullas en el plano
  const MOVES = 14; // Pasos que se pueden dar por él

  const vNow = (state) => Math.floor(state.worldMinutes || 0);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rnd = (n) => Math.floor(Math.random() * n);
  const fail = (message) => ({ ok: false, message });
  const done = () => ({ ok: true, message: '' });
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  let fresh = false; // Ha cambiado algo que los dos tienen que ver ya

  // --- QUIÉN ES QUIÉN ---
  // Quien está haciendo algo ahora mismo o, en el navegador de un invitado, quien está delante de la pantalla
  function meOf(state) {
    if (!IC.Coop.isGuest()) return IC.Talk.idOf(IC.Coop.getActorId());
    const p = ((state.coopView || {}).players || []).find((x) => x.you);
    return p ? p.id : '';
  }
  const mateOf = (state, op) => op.duo.who.find((id) => id !== meOf(state));
  const frontOf = (op) => op.duo.who[op.duo.i];
  const coverOf = (op) => op.duo.who[1 - op.duo.i];
  const nameOf = (state, id) => (IC.Talk.everyone(state).find((p) => p.id === id) || { name: 'Alguien' }).name;

  // ¿Siguen los dos en él? Si alguien se va, el otro lo acaba por su cuenta
  function on(state) {
    const { op } = state;
    if (!op || !op.duo || op.over) return false;
    const mate = mateOf(state, op);
    if (IC.Coop.isGuest()) return ((state.coopView || {}).players || []).some((p) => p.id === mate);
    const theirs = IC.Coop.isOn(state, mate) && IC.Coop.opOf(state, mate);
    return !!theirs && !!theirs.duo && theirs.duo.id === op.duo.id;
  }

  function share(state, op) {
    const raw = JSON.stringify(op);
    op.duo.who.forEach((id) => IC.Coop.setOp(state, id, JSON.parse(raw)));
    fresh = true;
    IC.State.saveState(state);
  }

  // La otra persona se ha ido: lo que queda es de quien sigue
  function alone(state) {
    const mate = mateOf(state, state.op);
    const theirs = IC.Coop.opOf(state, mate);
    if (theirs && theirs.duo && theirs.duo.id === state.op.duo.id) IC.Coop.setOp(state, mate, null);
    delete state.op.duo;
  }
  // Alguien vuelve a entrar con uno a medias que la otra persona ya ha acabado
  function back(state, id) {
    const op = IC.Coop.opOf(state, id);
    if (!op || !op.duo || op.over) return;
    const theirs = IC.Coop.opOf(state, op.duo.who.find((x) => x !== id));
    if (!theirs || !theirs.duo || theirs.duo.id !== op.duo.id) IC.Coop.setOp(state, id, null);
  }

  // =========================================================================
  // PROPONERLO Y APUNTARSE
  // =========================================================================
  // Con quién se puede hacer uno. Nadie si quien abre la partida tiene una versión sin esto
  function mates(state) {
    const view = IC.Coop.getPresence(state);
    return view && view.pairs ? view.players.filter((p) => !p.you) : [];
  }
  const payOf = (pay) => Math.round((pay * PAY) / 5) * 5;
  const itemOf = (state, uid) => ((state.jobs || {}).list || []).find((j) => j.uid === uid && !j.taken) || null;
  const isAnswer = (m) => m.k === 'voy-contigo' || m.k === 'no-voy';
  const isFresh = (state, m) => vNow(state) - m.v < FRESH;

  function askText(state, info, many) {
    const slots = { title: info.title, place: info.place.replace(/^(El|La|Los|Las|Un|Una) /, (x) => x.toLowerCase()), money: IC.Tell.euros(info.pay) };
    return D.ASK[many ? 'many' : 'one'].replace(/\{(\w+)\}/g, (_, k) => slots[k]);
  }

  // La última propuesta que te han hecho en una conversación (de IC.Talk.list), si aún no has contestado
  function offered(state, t) {
    const m = t.lines.filter((x) => x.k === 'junto' && x.from).pop();
    if (!m || m.from === t.me || !isFresh(state, m) || !itemOf(state, m.r) || !mates(state).some((p) => p.id === m.from)) return null;
    return t.lines.some((x) => x.n > m.n && x.from === t.me && isAnswer(x)) || t.wait.some(isAnswer) ? null : m;
  }
  // Quién te ha propuesto ese encargo: { t: la conversación, id }, o null
  function askedBy(state, uid) {
    for (const t of IC.Talk.list(state)) {
      const m = offered(state, t);
      if (m && m.r === uid) return { t, id: m.from };
    }
    return null;
  }
  // Lo último que has propuesto tú en una conversación y nadie ha contestado aún, o null
  function asking(state, t) {
    const all = t.lines.concat(t.wait.map((m) => Object.assign({ n: Infinity, from: t.me }, m)));
    const m = all.filter((x) => x.k === 'junto' && x.from === t.me).pop();
    return m && t.on > 0 && isFresh(state, m) && itemOf(state, m.r) && !all.some((x) => x.n > m.n && (isAnswer(x) || (x.k === 'junto' && !x.from))) ? m : null;
  }
  const waiting = (state, uid) =>
    IC.Talk.list(state).some((t) => {
      const m = asking(state, t);
      return !!m && m.r === uid;
    });

  // Por qué alguien no puede ir ahora mismo, contado a los demás
  function stuckOf(state, energy) {
    if (state.op) return 'está con otra cosa';
    if (state.policeStop) return 'tiene a la policía delante';
    if (state.street.jailUntilV) return 'está en el calabozo';
    if (state.injuredUntil > IC.State.nowSec()) return 'tiene una herida';
    if (state.pendingEvent) return 'tiene algo a medias';
    if (state.street.travelingTo) return 'va de camino a otro sitio';
    return state.energy < energy ? `necesita ${energy} de energía` : '';
  }

  // Alguien ha escrito algo en el chat: puede que se apunte a un encargo. key: la conversación
  function heard(state, me, key, what) {
    if (what.k !== 'voy-contigo') return;
    const m = IC.Talk.linesAt(state, key).filter((x) => x.k === 'junto' && x.r === what.r && x.from && x.from !== me).pop();
    if (!m || !isFresh(state, m)) return;
    const why = start(state, m.from, me, m.r);
    if (why) IC.Talk.post(state, key, { from: '', k: 'junto', text: why });
    else if (key === IC.Talk.GROUP) IC.Talk.post(state, key, { from: '', k: 'junto', text: `${nameOf(state, m.from)} y ${nameOf(state, me)} se van a hacer un encargo.` });
  }

  // Empieza entre los dos. Devuelve por qué no se puede, o ''
  function start(state, lead, mate, uid) {
    if (!itemOf(state, uid)) return 'Ese encargo ya no está disponible.';
    if (!IC.Coop.isOn(state, lead)) return `${nameOf(state, lead)} ya no está en la partida.`;
    const info = [lead, mate].map((id) => IC.Coop.as(state, id, (s) => IC.Jobs.info(s, uid, null, true)));
    if (!info[0].open) return `Ese encargo se hace ${info[0].hours.replace(/^De/, 'de')}.`;
    const stuck = [lead, mate].map((id, i) => IC.Coop.as(state, id, (s) => stuckOf(s, info[i].energy)));
    const who = stuck[0] ? 0 : 1;
    if (stuck[who]) return `${nameOf(state, [lead, mate][who])} no puede ahora: ${stuck[who]}.`;
    if (info[0].why) return `${info[0].why}.`;

    const v = state.worldMinutes; // El reloj es de todos: ir hasta allí no lo adelanta
    [lead, mate].forEach(IC.Coop.wake);
    const op = IC.Coop.as(state, lead, (s) => (IC.Jobs.begin(s, uid, null, true).ok ? s.op : null));
    if (!op) return 'Ese encargo ya no está disponible.';
    IC.Coop.as(state, mate, (s) => IC.Jobs.arrive(s, info[1].def, info[1].energy));
    state.worldMinutes = v;
    op.duo = { id: `${uid}_${v}`, who: [lead, mate], i: 0, n: 0, look: null, looked: false, hurt: [], last: null, lost: 0 };
    ready(state, op);
    share(state, op);
    return '';
  }

  // =========================================================================
  // CADA MOMENTO
  // =========================================================================
  const aidsOf = (op) => Object.keys(D.AIDS).filter((id) => !!D.AIDS[id].run === !!op.chase);

  // Deja preparado el momento que toca: qué prueba sale, qué posibilidades tiene uno y qué aporta el otro
  function ready(state, op) {
    const d = op.duo;
    d.pick = -1;
    d.aid = '';
    d.at = Date.now();
    d.look = null;
    if (!op.chase && op.step === 1 && !d.looked) {
      d.look = newLook(state, op);
      d.looked = true;
    }
    op.hurt = d.hurt.includes(frontOf(op));
    d.odds = IC.Coop.as(state, frontOf(op), (s) => IC.Jobs.odds(s, op));
    d.helps = IC.Coop.as(state, coverOf(op), (s) => {
      const eff = IC.State.getEffectiveStats(s);
      const out = {};
      aidsOf(op).forEach((id) => {
        const lvl = D.AIDS[id].stat ? eff[D.AIDS[id].stat] : 0;
        out[id] = Object.assign({ lvl }, D.AIDS[id].gives(lvl));
      });
      return out;
    });
  }

  // El encargo de quien actúa, si puede hacer algo en él. key: el momento que tenía delante
  function mine(state, key) {
    if (!on(state)) return { why: 'Ese encargo ya ha terminado.' };
    if (key && key !== IC.Jobs.keyOf(state.op)) return { why: 'Espera un momento.' };
    return { op: state.op, front: frontOf(state.op) === meOf(state) };
  }

  // Quien va delante elige. Se decide cuando el otro ya le cubre
  function choose(state, index) {
    const { why, op, front } = mine(state);
    if (why) return fail(why);
    if (!front || op.duo.look) return fail('Ahora no te toca a ti.');
    const no = IC.Jobs.cannot(state, op, index);
    if (no) return fail(no);
    op.duo.pick = index;
    return go(state, op);
  }
  function aid(state, id, key) {
    const { why, op, front } = mine(state, key);
    if (why) return fail(why);
    if (front || op.duo.look || !aidsOf(op).includes(id)) return fail('Ahora no te toca a ti.');
    op.duo.aid = id;
    return go(state, op);
  }
  function go(state, op) {
    const d = op.duo;
    if (d.pick < 0 || !d.aid) {
      d.at = Date.now();
      share(state, op);
      return done();
    }
    const front = frontOf(op);
    const { label } = IC.Jobs.momentOf(op).opts[d.pick];
    share(state, op);
    const res = IC.Coop.as(state, front, (s) => IC.Jobs.play(s, d.pick, d.helps[d.aid] || {}));
    return after(state, front, res, { label, aid: d.aid });
  }

  // Lo que deja cada momento: a los dos les sale lo mismo y se cambian los papeles
  function after(state, front, { out, how }, more) {
    const op = IC.Coop.opOf(state, front);
    const d = op.duo;
    if (op.hurt && !d.hurt.includes(front)) d.hurt.push(front);
    const help = D.AIDS[more.aid];
    if (help && help.stat) IC.Coop.as(state, coverOf(op), (s) => IC.Skills.practice(s, help.stat, 0.2));
    d.n += 1;
    d.last = Object.assign({ n: d.n, by: front, say: rnd(12), out }, more);
    if (how) finish(state, op, how);
    else {
      d.i = 1 - d.i;
      ready(state, op);
    }
    share(state, op);
    return done();
  }

  // La otra persona no contesta: se sigue sin ella
  function skip(state, key) {
    const { why, op, front } = mine(state, key);
    if (why) return fail(why);
    const d = op.duo;
    if (Date.now() - d.at < WAIT) return fail(`Dale un momento a ${nameOf(state, mateOf(state, op))}.`);
    if (front && !d.look) {
      if (d.pick < 0) return fail('Te toca elegir a ti.');
      d.aid = '-';
      return go(state, op);
    }
    if (!front) d.i = 1 - d.i;
    ready(state, op); // Sin la prueba: queda un momento normal
    share(state, op);
    return done();
  }

  function leave(state) {
    const { op } = state;
    if (op.chase) return fail('Ya es tarde para irse andando.');
    op.duo.n += 1;
    op.duo.last = { n: op.duo.n, by: meOf(state), left: true, out: {} };
    finish(state, op, IC.Jobs.isExtra(state, op) ? 'done' : 'left');
    share(state, op);
    return done();
  }

  // Las cuentas las lleva quien lo propuso. Al otro le toca lo que le pase por estar allí
  function finish(state, op, how) {
    const d = op.duo;
    const [lead, mate] = d.who;
    const caught = how === 'caught' || how === 'surrender';
    IC.Coop.setOp(state, lead, op);
    const end = IC.Coop.as(state, lead, (s) => IC.Jobs.finish(s, how));
    IC.Coop.as(state, mate, (s) => {
      const { zone } = IC.Jobs.defOf(s, op);
      const st = s.street;
      if (caught) d.lost = IC.Police.alsoCaught(s, { zone: zone || '', jail: end.end.jail });
      else if (how === 'escaped' && zone) st.location = 'piso';
      st.watch = null;
      st.hidden = null;
      if (how !== 'left') IC.Day.add(s, IC.Coop.getActorId(), caught ? 'pillan' : 'juntos', { cash: end.end.money });
    });
    d.last.out.end = end.end;
    d.last.out.eraUp = !!end.eraUp;
    d.last.out.raid = end.raid ? { lostCash: end.raid.lostCash } : null;
    d.look = null;
    op.over = true;
  }
  // Lo que cuenta en el chat quien lo propuso
  function tellEnd(state, op, how, end) {
    const d = { mate: nameOf(state, op.duo.who[1]), item: IC.Tell.title(end.title), cash: end.money };
    if (how === 'caught' || how === 'surrender') IC.Tell.say(state, 'pillan-dos', { mate: d.mate, cash: end.fine, v: end.jail ? state.street.jailUntilV : 0 });
    else IC.Tell.say(state, how === 'left' ? 'dejamos' : 'juntos', d);
  }

  // =========================================================================
  // LAS PRUEBAS: cada uno ve una parte y se lo tienen que decir
  // =========================================================================
  const STEP = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const has = (list, c) => list.some((x) => same(x, c));
  const next = ([x, y], dir) => [x + STEP[dir][0], y + STEP[dir][1]];
  const inside = (m, [x, y]) => x >= 0 && y >= 0 && x < m.w && y < m.h;

  // Los pasos hasta la salida sin cruzarse con nadie. 0 si no se puede
  function wayOut(m) {
    let edge = [m.at];
    const seen = [m.at];
    for (let n = 1; edge.length; n++) {
      const out = [];
      edge.forEach((c) =>
        Object.keys(STEP).forEach((dir) => {
          const to = next(c, dir);
          if (!inside(m, to) || has(seen, to) || has(m.cops, to)) return;
          seen.push(to);
          out.push(to);
        })
      );
      if (has(out, m.to)) return n;
      edge = out;
    }
    return 0;
  }

  const WIN = { loot: 0.2, alert: -4 };
  // make: la prueba nueva. tell: uno le dice algo al otro; devuelve la alerta que cuesta, o null si no vale. move: lo que hace quien
  // va delante; devuelve null si no vale, la alerta que cuesta si sigue, o { win, e } si con eso se acaba
  const LOOKS = {
    cual: {
      make(theme) {
        const vals = D.CUAL[theme].traits.map((t) => shuffle(Object.keys(t)));
        const good = vals.map((v) => v[0]);
        const other = (i) => vals[i][1 + rnd(vals[i].length - 1)];
        // Tres se diferencian en una sola cosa y la quinta, en dos: con una pista no basta
        const items = [good].concat(good.map((_, i) => good.map((g, j) => (i === j ? other(i) : g))));
        const k = rnd(3);
        items.push(good.map((g, j) => (j === k ? g : other(j))));
        const mixed = shuffle(items);
        return { t: 'cual', theme, items: mixed, good: mixed.indexOf(good), said: [] };
      },
      tell(look, what, front) {
        const i = Number(what);
        if (front || !(i >= 0 && i < 3) || look.said.includes(i)) return null;
        look.said.push(i);
        return look.said.length > 1 ? HINT : 0;
      },
      move(look, what) {
        const i = Number(what);
        if (!look.items[i]) return null;
        const win = i === look.good;
        const { win: yes, lose: no } = D.CUAL[look.theme];
        return { win, e: win ? Object.assign({ text: yes }, WIN) : { text: no, alert: 26 } };
      },
    },
    clave: {
      make() {
        const signs = Object.keys(D.CLAVE.signs);
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        return { t: 'clave', table: shuffle(signs).map((s, i) => [s, nums[i]]), seq: shuffle(signs).slice(0, 3), shown: false, code: '', bad: [] };
      },
      tell(look, what, front) {
        if (front) look.shown = true;
        else if (/^\d{3}$/.test(what)) look.code = what;
        else return null;
        return 0;
      },
      move(look, what) {
        if (!/^\d{3}$/.test(what) || look.bad.includes(what)) return null;
        const code = look.seq.map((s) => look.table.find((x) => x[0] === s)[1]).join('');
        if (what === code) return { win: true, e: Object.assign({ text: D.CLAVE.win[look.bad.length ? 1 : 0] }, WIN) };
        look.bad.push(what);
        return look.bad.length < TRIES ? 12 : { win: false, e: { text: D.CLAVE.lose, alert: 18 } };
      },
    },
    mapa: {
      make() {
        const m = { t: 'mapa', w: 5, h: 4, at: [0, 0], to: [4, 0], cops: [], met: [], seen: [], tips: [], moves: 0 };
        for (let i = 0; i < 400; i++) {
          m.at = [0, rnd(m.h)];
          m.to = [m.w - 1, rnd(m.h)];
          const free = [];
          for (let x = 0; x < m.w; x++) for (let y = 0; y < m.h; y++) if (!same([x, y], m.at) && !same([x, y], m.to)) free.push([x, y]);
          m.cops = shuffle(free).slice(0, COPS);
          const n = wayOut(m);
          if (n && (n > 5 || i > 250)) break; // Que haya que dar algún rodeo
          m.cops = [];
        }
        m.seen = [m.at];
        return m;
      },
      tell(look, what, front) {
        if (front) return null;
        if (what === 'x') look.tips = [];
        else if (STEP[what] && look.tips.length < 8) look.tips.push(what);
        else return null;
        return 0;
      },
      move(look, what) {
        const to = STEP[what] && next(look.at, what);
        if (!to || !inside(look, to)) return null;
        look.moves += 1;
        if (look.tips[0] === what) look.tips.shift();
        else look.tips = [];
        const cop = has(look.cops, to);
        if (cop) {
          look.tips = [];
          if (!has(look.met, to)) look.met.push(to);
        } else {
          look.at = to;
          if (!has(look.seen, to)) look.seen.push(to);
          if (same(to, look.to)) return { win: true, e: Object.assign({ text: D.MAPA.win[Math.min(2, look.met.length)] }, WIN) };
        }
        return look.moves >= MOVES ? { win: false, e: { text: D.MAPA.lose, alert: 16 } } : cop ? 13 : 0;
      },
    },
  };

  // No repite el tipo de la última
  function newLook(state, op) {
    const { kinds } = IC.Jobs.defOf(state, op);
    const fits = (x) => x.in.some((k) => kinds.includes(k));
    const themes = Object.keys(D.CUAL).filter((id) => fits(D.CUAL[id]));
    const all = ['cual', 'clave', 'mapa'].filter((t) => (t === 'cual' ? themes.length : fits(t === 'clave' ? D.CLAVE : D.MAPA)));
    const coop = IC.Coop.ensureCoop(state);
    const pool = all.filter((t) => t !== coop.look);
    const t = pool[rnd(pool.length)] || all[0];
    if (!t) return null;
    coop.look = t;
    return LOOKS[t].make(themes[rnd(themes.length)]);
  }

  // Decirle algo a la otra persona
  function tell(state, what, key) {
    const { why, op, front } = mine(state, key);
    if (why) return fail(why);
    const { look } = op.duo;
    const cost = look ? LOOKS[look.t].tell(look, String(what), front) : null;
    if (cost === null) return fail('Eso ya no hace falta.');
    op.alert = clamp(op.alert + cost, 0, 99);
    op.duo.at = Date.now();
    share(state, op);
    return done();
  }
  // Lo que hace quien va delante
  function move(state, what, key) {
    const { why, op, front } = mine(state, key);
    if (why) return fail(why);
    const { look } = op.duo;
    if (!front || !look) return fail('Ahora no te toca a ti.');
    const r = LOOKS[look.t].move(look, String(what));
    if (r === null) return fail(look.t === 'mapa' ? 'Por ahí no hay calle.' : 'Eso ya lo has probado.');
    if (typeof r === 'number') {
      op.alert = clamp(op.alert + r, 0, 99);
      op.duo.at = Date.now();
      share(state, op);
      return done();
    }
    const me = meOf(state);
    share(state, op);
    return after(state, me, IC.Jobs.land(state, r.e, { win: r.win, look: look.t }), { aid: '' });
  }

  // =========================================================================
  // LO QUE ENSEÑA LA PANTALLA
  // =========================================================================
  function view(state) {
    const { op } = state;
    const d = op.duo;
    const me = meOf(state);
    const id = mateOf(state, op);
    const p = ((IC.Coop.getPresence(state) || {}).players || []).find((x) => x.id === id) || { name: 'Alguien', face: '' };
    const v = op.over ? null : IC.Jobs.view(state);
    if (v) {
      v.pair = true;
      if (v.chase) v.text = D.CHASE.text;
      const plus = (d.helps[d.aid] || {}).plus || 0;
      v.opts.forEach((o, i) => d.odds[i] && Object.assign(o, { chance: clamp(d.odds[i].c + plus, 0.08, 0.97), lvl: d.odds[i].lvl }));
    }
    return {
      v, me, mate: { id, name: p.name, face: p.face }, front: frontOf(op) === me, lead: d.who[0] === me,
      pick: d.pick, aid: d.aid, aids: aidsOf(op).map((x) => Object.assign({ id: x }, D.AIDS[x], d.helps[x])),
      look: d.look, last: d.last, hurt: d.hurt.includes(me), lost: d.lost, over: !!op.over, key: IC.Jobs.keyOf(op),
    };
  }

  IC.Duo = {
    TIRED, HINT, MOVES, TRIES,
    me: meOf, payOf, mates, askText, offered, askedBy, asking, waiting, heard, on, alone, back, choose, aid, tell, move, skip, leave, tellEnd, view,
    // ¿Ha cambiado algo desde la última vez que se preguntó? (net/coopnet.js, para mandarlo sin esperar)
    changed() {
      const was = fresh;
      fresh = false;
      return was;
    },
    _test: { start, LOOKS, wayOut, ready, share },
  };
})(window);
