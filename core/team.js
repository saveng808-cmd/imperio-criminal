// Imperio Criminal — core/team.js
// Los golpes en equipo, desde la Era II: tres puestos (preparar, conducir y dar la cara) y tres personas. Quien juega coge
// el que quiera y los demás los cubre tu gente. Van en orden, y cómo le salga a cada uno ayuda o estorba al siguiente.
// Los textos están en data/team.js y la ventana en ui/team.js. Los puestos de quien juega son escenas de core/jobs.js.
//
//   state.team = {
//     nextV: cuándo puede llegar el siguiente, last: los últimos que han tocado,
//     job: { uid, id, v, untilV, base, st: 'busca' | 'marcha' | 'fin', turn: por qué puesto vais, told,
//       posts: [{ who, n, v, readyV, called }]   who: { p: la seña de un jugador } o { h: alguien de tu gente }, con name
//                                                n: cómo ha salido, de 0 a 1; readyV: cuándo acaba alguien de tu gente
//       end: { how, cash, v } } }
//   state.op.team = { uid, i }   mientras juegas tu puesto

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.TeamData;

  const SIZE = 3;
  const ENERGY = 18;
  const MINS = 14; // Cada momento de tu puesto
  const FIRST = [1300, 2000]; // De montar la banda al primero
  const EVERY = [3000, 4600];
  const LASTS = 2160; // Lo que esperan a que montes el equipo
  const PATIENCE = 720; // Lo que esperan a que hagas tu puesto
  const COVER = 60; // Desde cuándo puedes pedir que cubran a otro jugador
  const SHOWN = 1440; // Lo que se queda a la vista cómo acabó
  const SCALE = [0, 1, 2.6, 4.2];
  const MATE = 0.2; // Lo que pagan de más por cada jugador, a partir del segundo
  const KEEP = 0.62; // Cómo suele salir un puesto: por encima ayuda al siguiente y por debajo le estorba

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const fill = (t, d) => t.replace(/\{(\w+)\}/g, (_, k) => d[k]);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const first = (name) => IC.State.firstName(name);

  function ensure(state) {
    if (!state.team || typeof state.team !== 'object') state.team = { nextV: vNow(state) + Math.round(rnd(FIRST[0], FIRST[1])), last: [], job: null };
    if (state.team.job && !D.JOBS[state.team.job.id]) state.team.job = null;
    return state.team;
  }
  const jobOf = (state) => (state.team && state.team.job && D.JOBS[state.team.job.id] ? state.team.job : null);
  const defFor = (job) => D.JOBS[job.id];
  const openOf = (state) => {
    const job = jobOf(state);
    return job && job.st !== 'fin' ? job : null;
  };

  // --- QUIÉN ES QUIÉN ---
  // La seña de quien actúa, o de quien está delante de esta pantalla
  function meOf(state) {
    if (!IC.Coop.isGuest()) return IC.Talk.idOf(IC.Coop.getActorId());
    const view = IC.Coop.getPresence(state);
    const you = view && view.players.find((p) => p.you);
    return you ? you.id : '';
  }
  function nameOf(state, id) {
    const view = IC.Coop.getPresence(state);
    const p = view && view.players.find((x) => x.id === id);
    return p ? p.name : '';
  }
  const mineAt = (state, job) => {
    const me = meOf(state);
    return job.posts.findIndex((p) => p.who && p.who.p === me);
  };
  const fits = (job, i, role) => defFor(job).posts[i].roles.includes(role);
  // Quien puede ir ahora: ni de guardia, ni de viaje, ni esperando que le contestes
  const free = (state) => {
    const job = openOf(state);
    const busy = job ? job.posts.map((p) => p.who && p.who.h) : [];
    return state.henchmen.filter((h) => h.life && h.work && IC.Crew.isFree(h) && !h.guard && !h.activeRoute && !h.work.trip && !busy.includes(h.id) && !(state.crew && state.crew.issues.some((x) => x.who === h.id)));
  };
  // Cómo se espera que le salga a alguien de tu gente
  const skillOf = (job, i, h) => clamp(0.36 + 0.07 * h.work.lvl + (fits(job, i, h.role) ? 0.12 : -0.1) + (h.loyalty - 60) * 0.002, 0.1, 0.95);
  // Cómo de listo te lo ha dejado quien iba antes
  const push = (job, i) => (i > 0 && job.posts[i - 1].n !== null ? (job.posts[i - 1].n - KEEP) * 0.3 : 0);
  // Lo tuyo, si te dedicas a eso
  const yours = (state, job, i) => {
    const t = defFor(job).posts[i].roles.find((id) => IC.Trade.is(state, id));
    return t ? 0.04 + 0.015 * IC.Trade.level(state, t) : 0;
  };
  const candidates = (state, i) => {
    const job = openOf(state);
    return job ? free(state).map((h) => ({ h, n: skillOf(job, i, h), fit: fits(job, i, h.role) })).sort((a, b) => b.n - a.n) : [];
  };
  const gradeOf = (n) => (n >= 0.85 ? 'bien' : n >= 0.5 ? 'medio' : 'mal');

  // --- LO QUE PAGAN ---
  const playersIn = (job) => new Set(job.posts.map((p) => p.who && p.who.p).filter(Boolean)).size;
  const topOf = (job) => Math.round((job.base * (1 + MATE * Math.max(0, playersIn(job) - 1))) / 10) * 10;

  // =========================================================================
  // MONTAR EL EQUIPO
  // =========================================================================
  function slot(state, i, uid) {
    const job = openOf(state);
    if (!job || (uid && job.uid !== uid)) return { why: 'Ese golpe ya no está' };
    if (job.st !== 'busca') return { why: 'Ya habéis empezado' };
    return job.posts[i] ? { job, post: job.posts[i] } : { why: 'Ese puesto no existe' };
  }

  function take(state, uid, i) {
    const { job, post, why } = slot(state, i, uid);
    if (why) return fail(`${why}.`);
    const me = meOf(state);
    if (post.who && post.who.p && post.who.p !== me) return fail(`Ese puesto ya es de ${post.who.name}.`);
    job.posts.forEach((p) => p.who && p.who.p === me && (p.who = null));
    post.who = { p: me, name: nameOf(state, me) };
    IC.Tell.say(state, 'equipo-voy', { item: defFor(job).posts[i].que });
    return ok('');
  }

  function send(state, uid, i, hid) {
    const { job, post, why } = slot(state, i, uid);
    if (why) return fail(`${why}.`);
    if (post.who && post.who.p && post.who.p !== meOf(state)) return fail(`Ese puesto ya es de ${post.who.name}.`);
    const h = free(state).find((x) => x.id === hid);
    if (!h) return fail('Ahora no puede ir.');
    post.who = { h: h.id, name: first(h.name) };
    return ok('');
  }

  function clear(state, uid, i) {
    const { post, why } = slot(state, i, uid);
    if (why) return fail(`${why}.`);
    if (post.who && post.who.p && post.who.p !== meOf(state)) return fail(`Ese puesto ya es de ${post.who.name}.`);
    post.who = null;
    return ok('');
  }

  // Quien ya no puede ir deja su sitio libre
  function tidy(state, job) {
    job.posts.forEach((p) => {
      if (!p.who) return;
      const h = p.who.h && IC.Crew.byId(state, p.who.h);
      if (p.who.h ? !h || !IC.Crew.isFree(h) || h.guard || h.activeRoute || h.work.trip : !IC.Coop.isOn(state, p.who.p)) p.who = null;
    });
  }

  function go(state, uid) {
    const { job, why } = slot(state, 0, uid);
    if (why) return fail(`${why}.`);
    tidy(state, job);
    if (job.posts.some((p) => !p.who)) return fail('Falta gente. Hacen falta tres personas.');
    const v = vNow(state);
    job.st = 'marcha';
    job.turn = 0;
    job.base = topOf(job);
    // Los de tu gente dejan lo suyo hasta que acabe
    job.posts.forEach((p) => {
      const h = p.who.h && IC.Crew.byId(state, p.who.h);
      if (h) h.life.off = { why: 'golpe', untilV: v + SIZE * PATIENCE + 200, mode: 'golpe' };
    });
    closeNotes(state);
    IC.State.addLog(state, `Empieza el golpe en equipo: ${defFor(job).title}.`, 'info');
    IC.Tell.say(state, 'equipo-va', { item: IC.Tell.title(defFor(job).title) });
    begin(state, job);
    return ok('');
  }

  function pass(state, uid) {
    const { job, why } = slot(state, 0, uid);
    if (why) return fail(`${why}.`);
    drop(state, job, D.PASS, null);
    return ok('');
  }

  // =========================================================================
  // UN PUESTO DETRÁS DE OTRO
  // =========================================================================
  function begin(state, job) {
    const p = job.posts[job.turn];
    p.v = vNow(state);
    p.called = false;
    p.readyV = p.who.h ? p.v + Math.round(rnd(18, 32)) : 0;
  }

  // Alguien ha acabado su puesto
  function score(state, job, n) {
    job.posts[job.turn].n = clamp(n, 0, 1);
    job.turn += 1;
    if (job.turn < SIZE) begin(state, job);
    else finish(state, job);
  }

  function crewDone(state, job) {
    const p = job.posts[job.turn];
    const h = p.who.h && IC.Crew.byId(state, p.who.h);
    const n = (h ? skillOf(job, job.turn, h) : 0.35) + push(job, job.turn) + rnd(-0.14, 0.14);
    IC.State.addLog(state, `${p.who.name || 'Alguien'} acaba de ${defFor(job).posts[job.turn].que}. ${D.WORD[gradeOf(n)]}.`, n >= 0.5 ? 'success' : 'warning');
    score(state, job, n);
  }

  // Un jugador no está, o no llega: lo cubre quien mejor pueda
  function cover(state, job) {
    const p = job.posts[job.turn];
    const best = candidates(state, job.turn)[0];
    p.who = best ? { h: best.h.id, name: first(best.h.name) } : { h: '', name: first(defFor(job).name) };
    if (best) best.h.life.off = { why: 'golpe', untilV: vNow(state) + SIZE * PATIENCE, mode: 'golpe' };
    p.v = vNow(state);
    p.readyV = p.v + Math.round(rnd(18, 32));
  }

  const playing = (state, job) => {
    const p = job.posts[job.turn];
    if (!p || !p.who || !p.who.p) return false;
    const op = IC.Coop.opOf(state, p.who.p);
    return !!op && !!op.team && op.team.uid === job.uid;
  };

  function playWhy(state) {
    const job = openOf(state);
    if (!job || job.st !== 'marcha') return 'Todavía no habéis empezado';
    const p = job.posts[job.turn];
    if (!p.who.p || p.who.p !== meOf(state)) return 'Ahora no te toca';
    return IC.Own.busy(state, ENERGY);
  }

  function play(state, uid) {
    const job = openOf(state);
    if (!job || job.uid !== uid) return fail('Ese golpe ya no está.');
    const why = playWhy(state);
    if (why) return fail(`${why}.`);
    const i = job.turn;
    const post = defFor(job).posts[i];
    const v = vNow(state);
    const more = post.kind === 'conduce' ? IC.Jobs.twistsFor(state, ['carretera']) : D.MORE[post.kind];
    // En la carretera primero pasa algo y luego se llega
    const path = post.kind === 'conduce' ? [pick(more), post.moment] : [post.moment, pick(more)];
    IC.Skills.leave(state);
    Object.assign(state.street, { watch: null, hidden: null, handoff: null });
    state.energy = clamp(state.energy - ENERGY, 0, 100);
    state.op = {
      id: `team_${v}_${Math.floor(Math.random() * 1e5)}`, key: 'team', kind: 'team', startV: v, step: 0, path, chase: false,
      pay: job.base / SIZE, loot: 0, tons: 0, alert: Math.round(clamp(4 + state.heat * 0.2, 0, 30)), goods: null, itemId: '', amount: 0, seen: [], hurt: false,
      help: Math.round((yours(state, job, i) + push(job, i)) * 100) / 100,
      team: { uid, i, id: job.id, yours: yours(state, job, i), push: push(job, i) },
    };
    return ok('');
  }

  // Que lo haga otra persona: si es lo tuyo, cuando quieras; si es de otro jugador, si lleva un rato sin ponerse
  function coverWhy(state) {
    const job = openOf(state);
    if (!job || job.st !== 'marcha') return 'Todavía no habéis empezado';
    const p = job.posts[job.turn];
    if (!p.who.p) return 'Ya hay alguien en ello';
    if (p.who.p !== meOf(state) && vNow(state) - p.v < COVER) return 'Dale un rato';
    return '';
  }
  function swap(state, uid) {
    const job = openOf(state);
    if (!job || job.uid !== uid) return fail('Ese golpe ya no está.');
    const why = coverWhy(state);
    if (why) return fail(`${why}.`);
    if (playing(state, job)) return fail('Está en ello ahora mismo.');
    cover(state, job);
    return ok('');
  }

  // =========================================================================
  // CÓMO ACABA
  // =========================================================================
  function finish(state, job, busted) {
    const share = job.posts.reduce((n, p) => n + (p.n || 0), 0) / SIZE;
    const how = busted ? 'pillado' : gradeOf(share);
    const cash = busted ? 0 : Math.round((job.base * Math.max(0.1, share)) / 5) * 5;
    const v = vNow(state);
    job.st = 'fin';
    job.end = { how, cash, v };
    job.untilV = v + SHOWN;
    job.told = false;
    home(state, job);
    if (cash) IC.Books.move(state, 'encargos', cash);
    if (!busted) {
      state.respect += how === 'bien' ? 4 : how === 'medio' ? 2 : 1;
      state.heat = clamp(state.heat + 2, 0, 100);
      job.posts.forEach((p) => {
        const h = p.who.h && IC.Crew.byId(state, p.who.h);
        if (h) IC.Crew.shift(h, p.n >= 0.5 ? 2 : 1);
      });
      IC.Quests.on(state, 'job', {});
    }
    IC.State.addLog(state, busted ? `El golpe en equipo se ha ido al traste: ${defFor(job).title}.` : `Golpe en equipo acabado: ${defFor(job).title} (+${euros(cash)}).`, busted ? 'danger' : 'success');
    next(state, job);
  }
  function home(state, job) {
    job.posts.forEach((p) => {
      const h = p.who && p.who.h && IC.Crew.byId(state, p.who.h);
      if (h && h.life.off && h.life.off.why === 'golpe') h.life.off = null;
    });
  }
  function next(state, job) {
    const t = ensure(state);
    t.nextV = vNow(state) + Math.round(rnd(EVERY[0], EVERY[1]));
    t.last = [job.id].concat(t.last || []).slice(0, 3);
  }
  function drop(state, job, lines, summary) {
    closeNotes(state);
    home(state, job);
    next(state, job);
    state.team.job = null;
    write(state, job, [pick(lines)], summary);
  }

  // =========================================================================
  // LO QUE TE ESCRIBEN
  // =========================================================================
  const write = (state, job, lines, summary, extra, only) => IC.Pirri.post(state, lines, summary, extra || null, only || null, { id: defFor(job).who, name: defFor(job).name, tag: defFor(job).tag });
  // Las que ya no hay que contestar
  function closeNotes(state) {
    IC.Pirri.phones(state).forEach((p) =>
      (p.messages || []).forEach((m) => {
        if (m.kind !== 'team' || m.status !== 'unread') return;
        m.status = 'done';
        delete m.live;
      })
    );
  }

  function offer(state, summary) {
    const t = ensure(state);
    const all = Object.keys(D.JOBS);
    const fresh = all.filter((id) => !(t.last || []).includes(id));
    const id = pick(fresh.length ? fresh : all);
    const v = vNow(state);
    const uid = `eq_${v}_${Math.floor(Math.random() * 1e5)}`;
    const job = { uid, id, v, untilV: v + LASTS, base: Math.round((D.JOBS[id].pay * (SCALE[state.era] || 1) * rnd(0.95, 1.1)) / 10) * 10, st: 'busca', turn: 0, told: true, posts: Array.from({ length: SIZE }, () => ({ who: null, n: null, v: 0, readyV: 0, called: false })) };
    t.job = job;
    write(state, job, D.JOBS[id].hola.concat(pick(D.ASK)), summary, { kind: 'team', team: uid, live: 1, expiresAtV: job.untilV });
    return job;
  }

  // Lo que se contesta desde el móvil: abre la ventana
  const options = (state, msg) => {
    const job = openOf(state);
    if (msg.kind !== 'team' || msg.status !== 'unread' || !job || job.uid !== msg.team) return [];
    if (job.st === 'marcha') return [{ id: 'ver', label: 'Ponerte a ello', hint: `${ENERGY} de energía` }];
    return [{ id: 'ver', label: 'Montar el equipo', hint: `Hasta ${euros(topOf(job))}` }, { id: 'paso', label: 'Esta vez no' }];
  };

  // =========================================================================
  // EL RELOJ
  // =========================================================================
  // Cada jugador, lo suyo: avisarle de que le toca
  function call(state, job, summary) {
    const p = job.posts[job.turn];
    if (!p || p.called || !p.who.p || p.who.p !== meOf(state) || playing(state, job)) return;
    p.called = true;
    const d = { que: defFor(job).posts[job.turn].que };
    const lines = [];
    const was = job.posts[job.turn - 1];
    if (was) lines.push(fill(pick(D.AFTER[gradeOf(was.n)]), { quien: was.who.name || first(defFor(job).name) }));
    // Si has empezado tú y te toca lo primero, ya lo sabes
    if (!was && IC.Coop.onlineCount() === 0) return;
    lines.push(fill(pick(D.TURN), d));
    write(state, job, lines, summary, { kind: 'team', team: job.uid, live: 1, expiresAtV: p.v + PATIENCE }, [state.phone]);
  }

  function tellEnd(state, job, summary) {
    job.told = true;
    closeNotes(state);
    const { how, cash } = job.end;
    write(state, job, [fill(pick(D.END[how]), { n: euros(cash) })], summary);
    if (!IC.Coop.onlineCount()) return;
    // En el informe cuenta para quienes habéis puesto las manos, a partes iguales. Lo cuenta quien ha ido más tarde
    const who = job.posts.map((p) => p.who.p).filter((id) => id && IC.Coop.isOn(state, id));
    who.forEach((id) => IC.Coop.as(state, id, (s) => how !== 'pillado' && IC.Day.add(s, IC.Coop.getActorId(), 'golpe-parte', { cash: cash / who.length })));
    const item = IC.Tell.title(defFor(job).title);
    if (who.length) IC.Coop.as(state, who[who.length - 1], (s) => IC.Tell.say(s, how === 'pillado' ? 'equipo-mal' : 'golpe-fin', { item, cash }));
  }

  const enough = (state) => 1 + IC.Coop.onlineCount() + free(state).length >= SIZE;

  function tick(state, isOffline, summary) {
    if (!(state.era > 0) || (state.tutorialStep || 0) < 3) return;
    const t = ensure(state);
    let job = jobOf(state);
    if (job && job.st === 'marcha') call(state, job, summary);
    if (IC.Coop.getActorId() !== 'host') return;
    const v = vNow(state);
    if (job && job.st === 'busca') {
      if (v > job.untilV) drop(state, job, D.LATE, summary);
      else tidy(state, job);
    } else if (job && job.st === 'marcha') {
      const p = job.posts[job.turn];
      if (!p.who.p) {
        if (v >= p.readyV) crewDone(state, job);
      } else if (!playing(state, job) && (!IC.Coop.isOn(state, p.who.p) || v - p.v > PATIENCE)) cover(state, job);
    }
    job = jobOf(state);
    if (job && job.st === 'fin') {
      if (!job.told) tellEnd(state, job, summary);
      if (v > job.untilV) t.job = null;
    }
    const hour = (v % 1440) / 60;
    if (isOffline || v < t.nextV || hour < 11 || hour >= 20 || (job && job.st !== 'fin') || !enough(state)) return;
    offer(state, summary);
  }

  // =========================================================================
  // LO QUE PIDE core/jobs.js
  // =========================================================================
  const postOf = (op) => D.JOBS[op.team.id].posts[op.team.i];
  function opDef(state, op) {
    const p = postOf(op);
    return { title: cap(p.que), place: p.place, zone: '', art: p.art, heat: 2, respect: 1, giver: D.JOBS[op.team.id].who, giverName: D.JOBS[op.team.id].name, mins: MINS };
  }
  const worth = (op) => Math.round(op.pay * clamp(op.loot, 0, 1));
  const secured = (state, op) => ({ money: 0, items: 0, text: euros(worth(op)) });
  const pts = (n) => `${n > 0 ? '+' : '−'}${Math.abs(Math.round(n * 100))} %`;
  function opView(state, op) {
    const { yours: skill, push: gift, i } = op.team;
    return {
      steps: postOf(op).kind === 'conduce' ? ['El camino', 'Llegar'] : ['Ponerte a ello', 'Rematar'], mark: 1, defense: false,
      goal: `${euros(op.pay)} por tu parte`,
      have: op.loot > 0.02 ? `Vas por ${euros(worth(op))}` : 'Acabas de empezar',
      leave: 'Dejarlo como está',
      help: [Math.abs(gift) >= 0.01 ? `Por cómo te lo han dejado: ${pts(gift)}.` : '', skill ? `Es tu oficio: ${pts(skill)}.` : ''].filter(Boolean).join(' ') || (i < SIZE - 1 ? 'Si te sale bien, quien va detrás lo tendrá más fácil.' : 'Eres quien cierra el golpe.'),
      risk: 'Si te pillan, se acaba el golpe para todo el equipo.',
      gain: (k) => `${k > 0 ? '+' : '−'}${euros(Math.abs(op.pay * k))}`,
    };
  }

  function settle(state, op, how, end) {
    const job = openOf(state);
    const { uid, i } = op.team;
    const caught = how === 'caught' || how === 'surrender';
    const n = clamp(op.loot, 0, 1);
    end.money = 0;
    end.chips = [];
    end.team = true;
    end.share = n;
    end.mood = caught ? 'angry' : n >= 0.5 ? 'happy' : 'suspicious';
    end.heading = caught ? 'Os han pillado' : n >= 0.85 ? 'Sin un fallo' : n >= 0.5 ? 'Hecho' : 'Ha quedado regular';
    end.bad = caught || n < 0.5;
    if (!job || job.uid !== uid || job.st !== 'marcha' || job.turn !== i || job.posts[i].who.p !== meOf(state)) {
      end.heading = 'Llegas tarde';
      end.bad = true;
      end.quote = 'Ya lo ha acabado otra persona.';
      end.chips.push({ text: 'Este puesto ya estaba cubierto', tone: '' });
      return;
    }
    const post = defFor(job).posts[i];
    if (caught) {
      job.posts[i].n = 0;
      end.quote = pick(D.END.pillado);
      end.chips.push({ text: 'El golpe se cancela', tone: 'bad' });
      finish(state, job, true);
      return;
    }
    // Aprendes del oficio que toca: el tuyo si vale para esto y, si no, el primero
    IC.Trade.did(state, post.roles.find((id) => IC.Trade.is(state, id)) || post.roles[0], 8 + Math.round(n * 5));
    if (i < SIZE - 1) IC.Tell.say(state, 'equipo-hecho', { item: post.que, mate: job.posts[i + 1].who.p ? nameOf(state, job.posts[i + 1].who.p) : '' });
    score(state, job, n);
    if (job.st === 'fin') {
      end.chips.push({ text: `+${euros(job.end.cash)} entre todo el equipo`, tone: 'good' });
      end.quote = fill(pick(D.END[job.end.how]), { n: euros(job.end.cash) });
    } else {
      const then = job.posts[i + 1].who.name;
      end.quote = `${n >= 0.85 ? 'Perfecto.' : n >= 0.5 ? 'Vale, sirve.' : 'Bueno, ya lo arreglaremos.'} Ahora, ${defFor(job).posts[i + 1].que}.`;
      end.chips.push({ text: `${pts(clamp(push(job, i + 1), -0.3, 0.3))} para ${then || 'quien va detrás'}`, tone: push(job, i + 1) >= 0 ? 'good' : 'bad' });
    }
  }

  // =========================================================================
  const signature = (state) => {
    const job = jobOf(state);
    return job ? [job.uid, job.st, job.turn, job.posts.map((p) => `${p.who ? p.who.p || p.who.h : ''}:${p.n === null ? '' : p.n.toFixed(2)}`).join(), job.st === 'busca' ? free(state).map((h) => h.id).join() : '', playWhy(state), coverWhy(state)].join('|') : '';
  };

  const action = (run) => (state, uid, ...args) => {
    const res = run(state, String(uid || ''), ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, {
    teamTake: action((state, uid, i) => take(state, uid, Number(i))),
    teamSend: action((state, uid, i, hid) => send(state, uid, Number(i), hid)),
    teamClear: action((state, uid, i) => clear(state, uid, Number(i))),
    teamGo: action(go), teamPlay: action(play), teamSwap: action(swap), teamPass: action(pass),
  });

  IC.Team = {
    SIZE, ENERGY, jobOf, openOf, defFor, meOf, nameOf, mineAt, free, candidates, gradeOf, topOf, playWhy, coverWhy, options, tick, signature,
    opDef, opView, secured, settle,
    _test: { ensure, offer },
  };
})(window);
