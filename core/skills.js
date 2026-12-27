// Imperio Criminal — core/skills.js
// Las habilidades: cuatro desde el principio y las armas, que se aprenden en una misión (core/gun.js). No se compran: se entrenan yendo a los sitios, con maña y energía.
// Entrenar es jugar (la ventana está en ui/train.js): cada acierto es una repetición y al llegar a "reps" has terminado.
// La charla con los vecinos va sola en 40 minutos, pero si te metes en ella cada acierto la acorta.
// state.stats guarda el nivel (3 al empezar, 10 el máximo) y state.skills lo que llevas hecho:
//   t[habilidad] = { xp, streak, lastDay, raw, free, hist }   act = lo que estás haciendo ahora mismo, con sus aciertos
// Una "sesión" es la unidad de todo: xp y NEED se miden en sesiones completas.
//   Constancia: cada día seguido suma un 10% más, hasta +50%. Puedes descansar un día sin perder la racha.
//   Machacarse no sirve: la segunda sesión del día vale la mitad y desde la tercera casi nada.
//   Si lo dejas más de 3 días se oxida: baja lo que llevabas del siguiente nivel, nunca un nivel ya ganado.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const STATS = ['fuerza', 'labia', 'conduccion', 'astucia', 'armas'];
  const START = 3;
  const MAX = 10;
  const NEED = { 3: 2.5, 4: 4, 5: 5.5, 6: 7.5, 7: 10, 8: 13, 9: 17 };
  const FREE_PER_DAY = 0.5; // Lo que se aprende al día por el camino, sin entrenar
  const SKILL_BONUS = 0.25; // Lo que suma clavarlo todo
  const CUT = { good: 3, perfect: 4 }; // Minutos que quita cada acierto a lo que va solo
  const LEFT_OPEN = 360; // Lo que aguanta un entrenamiento a medias antes de darlo por dejado
  const DAY_START = 5 * 60; // El día acaba a las 5:00: salir de noche cuenta para el día que empezó

  // open: [abre, cierra] en horas; pasar de 24 es seguir de madrugada. mates: quien te ayuda si es contacto tuyo
  // reps: los aciertos que pide. mins: lo que tarda si va solo
  const ACTS = {
    pesas: {
      stat: 'fuerza', place: 'gimnasio', main: true, name: 'Hacer pesas', doing: 'Haciendo pesas', open: [7, 23], reps: 10, energy: 22, gain: 1, mates: ['oscar_gym'],
      mateLine: '{n} te corrige la postura y te cuenta las repeticiones.',
      lines: ['Calientas con la barra vacía.', 'Press de banca. La última cuesta.', 'Sentadillas. Mañana no podrás ni bajar escaleras.', 'Cinco minutos al saco, soltando los nervios.', 'Estiras un poco y te secas el sudor.'],
    },
    flexiones: {
      stat: 'fuerza', place: 'piso', name: 'Hacer flexiones', doing: 'Haciendo flexiones', reps: 8, energy: 10, gain: 0.4, mates: [],
      lines: ['Veinte flexiones entre la cama y la mesa.', 'Abdominales. El suelo está helado.', 'Otra serie y paras.'],
    },
    canas: {
      stat: 'labia', place: 'callejon', main: true, name: 'Irte de cañas', doing: 'De cañas en el bar', open: [17, 26], reps: 20, energy: 8, gain: 1, mates: ['carla_bar', 'vane_bingo', 'charly_dj'],
      mateLine: '{n} te presenta a media barra.',
      lines: ['Pides una y escuchas a los de al lado.', 'Cuentas una historia. Se ríen más de lo que esperabas.', 'Discutes de fútbol sin tener ni idea y ganas.', 'Convences al camarero de que invite a la siguiente.', 'Te vas sabiendo el nombre de todos.'],
    },
    vecinos: {
      stat: 'labia', place: 'esquina', name: 'Charlar con los vecinos', doing: 'De charla en la esquina', open: [9, 21], mins: 40, energy: 5, gain: 0.5, mates: ['pili_kiosco', 'toni_panadero', 'bea_vecina'],
      mateLine: '{n} se para contigo y se va soltando el barrio.',
      lines: ['Preguntas por la familia. Funciona siempre.', 'Te enteras de quién se muda y quién no paga.', 'Te despides de tres personas a la vez.'],
    },
    volante: {
      stat: 'conduccion', place: 'parque', main: true, name: 'Practicar al volante', doing: 'Dando vueltas con el coche', open: [21, 29], reps: 12, energy: 12, gain: 1, mates: ['ruben_taller', 'tito_moto', 'pablo_taxi'],
      mateLine: '{n} va de copiloto y te dice cuándo frenar.',
      lines: ['Sacas un coche viejo debajo del puente.', 'Marcha atrás entre los pilares, sin tocar ninguno.', 'Frenas tarde a propósito. El asfalto mojado enseña.', 'Una curva con el freno de mano. Otra vez.', 'Lo dejas donde estaba y limpias el volante.'],
    },
    motor: {
      stat: 'conduccion', place: 'trastero', name: 'Trastear con un motor', doing: 'Con las manos en un motor', open: [9, 21], reps: 10, energy: 9, gain: 0.5, mates: ['ruben_taller', 'tito_moto'],
      mateLine: '{n} te explica por qué no arranca.',
      lines: ['Una furgoneta con el capó abierto detrás del almacén.', 'Desmontas algo. Esperas recordar cómo iba.', 'Arranca a la tercera. Ya sabes cómo suena cuando va mal.'],
    },
    ajedrez: {
      stat: 'astucia', place: 'esquina', main: true, name: 'Jugar al ajedrez', doing: 'Jugando al ajedrez', open: [10, 20], reps: 5, energy: 6, gain: 1, mates: ['abuelo_paco'],
      mateLine: '{n} te gana, pero te enseña por qué.',
      lines: ['Mesa de piedra, tablero gastado y un jubilado que no habla.', 'Regala un peón. Es una trampa.', 'Piensas tres jugadas por delante. Él, seis.', 'Le comes la dama. Se le escapa media sonrisa.', 'Pierdes, pero esta vez has visto venir el final.'],
    },
    latas: {
      stat: 'armas', place: 'parque', main: true, name: 'Tirar a las latas', doing: 'Tirando a las latas', open: [9, 21], reps: 10, energy: 10, gain: 1, mates: [],
      lines: ['Colocas las latas en la valla, debajo del puente.', 'La primera cae. La segunda se ríe.', 'Pasa el tren y no se oye nada más.', 'Sueltas el aire y las manos hacen caso.', 'Recoges las latas. Salud cuenta las que faltan.'],
    },
    pulso: {
      stat: 'armas', place: 'piso', name: 'Practicar el pulso', doing: 'Practicando el pulso', reps: 6, energy: 5, gain: 0.5, mates: [],
      lines: ['Una moneda en el dorso de la mano y el brazo estirado.', 'Coges aire. La moneda no se entera.', 'Lo sueltas despacio.'],
    },
    libreta: {
      stat: 'astucia', place: 'piso', name: 'Repasar la libreta', doing: 'Repasando la libreta', reps: 7, energy: 5, gain: 0.5, mates: [],
      lines: ['Quién debe, quién paga y quién pregunta demasiado.', 'Cuadras las cuentas de la semana.', 'Apuntas a qué hora pasa la patrulla.'],
    },
  };

  const TITLES = {
    fuerza: ['Flojo', 'En forma', 'Fuerte', 'Un toro', 'Una bestia'],
    labia: ['Callado', 'Suelto', 'Con pico', 'Encantador', 'Pico de oro'],
    conduccion: ['Novato', 'Con soltura', 'Buen volante', 'Piloto', 'Un as'],
    astucia: ['Ingenuo', 'Despierto', 'Zorro', 'Calculador', 'Un cerebro'],
    armas: ['Con temblores', 'Con cuidado', 'Mano firme', 'Sangre fría', 'Pulso de piedra'],
  };

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - DAY_START) / 1440);
  const need = (lvl) => NEED[lvl] || NEED[START];
  const over = (lvl) => Math.max(0, Math.min(MAX, lvl) - START);
  const fail = (message) => ({ ok: false, message });
  const fresh = () => ({ xp: 0, streak: 0, lastDay: null, raw: 0, free: 0, hist: [] });

  // --- LO QUE TE DA CADA NIVEL (lo usa el resto del juego y lo enseña la ficha) ---
  const restGain = (lvl) => 25 + over(lvl) * 3;
  const injuryCut = (lvl) => over(lvl) * 0.05;
  const travelEnergy = (lvl, fromHome) => (fromHome ? (lvl >= 9 ? 2 : lvl >= 5 ? 3 : 4) : lvl >= 7 ? 1 : 2);
  const travelMins = (lvl, fromHome) => (fromHome ? 15 - over(lvl) : lvl >= 8 ? 3 : lvl >= 5 ? 4 : 5);
  const hunchChance = (lvl) => over(lvl) * 0.12;
  const cropBonus = (lvl) => Math.min(3, over(lvl) * 0.5); // Lo gordo de las plantas es la jardinería (core/garden.js)

  const escape = (way, lvl) => `${Math.round(IC.Police.baseChance(way, lvl) * 100)}%`;

  const PERKS = {
    fuerza: [
      ['Energía al descansar', (l) => `+${restGain(l)}`],
      ['Energía que gastas al salir', (l) => String(travelEnergy(l, true))],
      ['Curarte de una herida', (l) => (over(l) ? `${Math.round(injuryCut(l) * 100)}% antes` : 'Lo normal')],
      ['Escapar corriendo', (l) => escape('run', l)],
    ],
    labia: [
      ['Que acepten tu oferta', (l) => (over(l) ? `+${over(l) * 3}%` : 'Lo normal')],
      ['Te pagan de más hasta un', (l) => `${22 + over(l) * 6}%`],
      ['Convencer a la policía', (l) => escape('talk', l)],
    ],
    conduccion: [
      ['Salir de casa', (l) => `${travelMins(l, true)} min`],
      ['De un sitio a otro', (l) => `${travelMins(l, false)} min`],
      ['Escapar en coche', (l) => escape('car', l)],
    ],
    astucia: [
      ['Ojo con las plantas', (l) => (cropBonus(l) ? `+${String(cropBonus(l)).replace('.', ',')} de calidad` : 'Lo normal')],
      ['Oler una encerrona', (l) => (over(l) ? `${Math.round(hunchChance(l) * 100)}%` : 'Ni idea')],
      ['Tirar la bolsa sin que te vean', (l) => escape('toss', l)],
    ],
    armas: [
      ['La alerta te estorba', (l) => (over(l) ? `${Math.round(IC.Gun.calmAt(l) * 100)}% menos` : 'Lo normal')],
      ['Librarte de una herida', (l) => (over(l) ? `${Math.round(IC.Gun.dodgeAt(l) * 100)}%` : 'Suerte')],
      ['Tu ronda dura', (l) => `${String(8 + IC.Gun.roundAt(l) / 60).replace('.', ',')} h`],
      ['Si la llevas encima', (l) => `+${Math.round(IC.Gun.helpAt(l) * 100)}%`],
    ],
  };
  const perks = (stat, lvl) => PERKS[stat].map(([label, f]) => ({ label, now: f(lvl), next: lvl < MAX ? f(lvl + 1) : '' }));
  const title = (stat, lvl) => TITLES[stat][lvl >= 10 ? 4 : lvl >= 8 ? 3 : lvl >= 6 ? 2 : lvl >= 4 ? 1 : 0];

  // --- DATOS ---
  const freshSkills = (v) => ({ day: dayOf(v), act: null, ups: [], t: STATS.reduce((o, id) => Object.assign(o, { [id]: fresh() }), {}) });

  function ensure(state) {
    if (!state.stats || typeof state.stats !== 'object') state.stats = {};
    STATS.forEach((id) => {
      if (!Number.isFinite(state.stats[id])) state.stats[id] = START;
    });
    if (!state.skills || typeof state.skills !== 'object' || !state.skills.t) state.skills = freshSkills(vNow(state));
    fillIn(state.skills);
    const act = state.skills.act;
    if (act && !ACTS[act.id]) state.skills.act = null;
    else if (act && act.reps === undefined) Object.assign(act, { reps: 0, perfect: 0 }); // De cuando entrenar era esperar
    return state.skills;
  }

  // Las partidas de antes no tenían las armas
  const fillIn = (sk) => STATS.forEach((id) => sk.t[id] || (sk.t[id] = fresh()));
  // Las que se enseñan: las armas, cuando alguien te ha enseñado
  const known = (state) => STATS.filter((id) => id !== 'armas' || IC.Gun.open(state));

  // Cada invitado entrena lo suyo. Los de antes heredan los niveles que compartían con el anfitrión
  function ensureProfiles(state) {
    Object.values((state.coop && state.coop.profiles) || {}).forEach((p) => {
      if (!p.stats) p.stats = Object.assign({}, state.stats);
      if (!p.skills || !p.skills.t) p.skills = freshSkills(vNow(state));
      if (!Number.isFinite(p.stats.armas)) p.stats.armas = START;
      fillIn(p.skills);
    });
  }

  // El tiempo que no estás jugando no te hace perder la racha
  function shiftDays(skills, days) {
    if (days <= 0) return;
    skills.day += days;
    STATS.forEach((id) => {
      const t = skills.t[id];
      if (t.lastDay !== null) t.lastDay += days;
      t.hist = t.hist.map((d) => d + days);
    });
  }

  // --- CONSTANCIA ---
  const streakOf = (t, today) => (t.lastDay !== null && today - t.lastDay <= 2 ? t.streak : 0);
  const bonusOf = (streak) => Math.min(5, Math.max(0, streak - 1)) * 0.1;
  const worth = (raw) => (raw <= 1 ? raw : raw <= 2 ? 1 + (raw - 1) * 0.5 : 1.5 + (raw - 2) * 0.15);

  function gainXp(state, stat, amount) {
    const t = state.skills.t[stat];
    if (state.stats[stat] >= MAX) {
      t.xp = 0;
      return;
    }
    t.xp += amount;
    while (state.stats[stat] < MAX && t.xp >= need(state.stats[stat])) {
      t.xp -= need(state.stats[stat]);
      state.stats[stat] += 1;
      state.skills.ups.push({ stat, level: state.stats[stat] });
      IC.State.addLog(state, `${IC.Catalog.STATS_META[stat].name.split(' /')[0]} sube a nivel ${state.stats[stat]}: ${title(stat, state.stats[stat]).toLowerCase()}.`, 'success');
    }
    if (state.stats[stat] >= MAX) t.xp = 0;
  }

  // Aprender por el camino: cerrar tratos, moverte, cosechar... Suma poco y tiene tope diario
  function practice(state, stat, amount) {
    if (IC.Staff.isWorking()) return; // Lo ha hecho tu gente, no tú
    const t = ensure(state).t[stat];
    const add = Math.min(amount, FREE_PER_DAY - t.free);
    if (add <= 0) return;
    t.free += add;
    gainXp(state, stat, add);
  }

  function newDay(state, today) {
    const sk = state.skills;
    const days = Math.min(30, today - sk.day);
    if (days <= 0) return;
    STATS.forEach((id) => {
      const t = sk.t[id];
      t.raw = 0;
      t.free = 0;
      t.hist = t.hist.filter((d) => today - d < 7);
      if (t.lastDay === null) return;
      const rusty = Math.min(days, Math.max(0, today - t.lastDay - 3));
      t.xp = Math.max(0, t.xp - need(state.stats[id]) * 0.12 * rusty);
    });
    sk.day = today;
  }

  // Cuántos días de constancia faltan para subir, yendo una vez al día
  function daysLeft(state, stat) {
    const t = ensure(state).t[stat];
    if (state.stats[stat] >= MAX) return 0;
    let left = need(state.stats[stat]) - t.xp;
    let streak = streakOf(t, dayOf(vNow(state)));
    let days = 0;
    while (left > 0.001 && days < 60) {
      days++;
      streak++;
      left -= 1 + bonusOf(streak);
    }
    return days;
  }

  // --- ENTRENAR ---
  function isOpen(def, v) {
    if (!def.open) return true;
    const h = (((v % 1440) + 1440) % 1440) / 60;
    return (h >= def.open[0] && h < def.open[1]) || h < def.open[1] - 24;
  }

  function mateOf(state, def) {
    return (state.phone.contacts || []).find((c) => def.mates.includes(c.id) && (c.trust || 0) >= 30 && !c.ghosted && !c.blockedByPlayer) || null;
  }

  // Con el saco de Lola te cansas la mitad (core/quests.js)
  const energyOf = (state, def) => (IC.Quests.perk(state, 'saco') ? Math.ceil(def.energy / 2) : def.energy);

  function start(state, actId, now) {
    const sk = ensure(state);
    const def = ACTS[actId];
    if (!def || (def.stat === 'armas' && !IC.Gun.open(state))) return fail('Eso no se puede entrenar.');
    if (sk.act) return fail(`Ya estás a lo tuyo: ${ACTS[sk.act.id].doing.toLowerCase()}.`);
    const stuck = IC.Police.blocked(state);
    if (stuck) return fail(stuck);
    if ((state.tutorialStep || 0) < 3) return fail('Primero cumple con El Tuerto. Esto puede esperar.');
    const place = IC.Catalog.STREET_LOCATIONS[def.place];
    if (state.street.travelingTo || state.street.location !== def.place) return fail(`Eso se hace en ${place.name.split(' /')[0]}.`);
    const v = vNow(state);
    if (!isOpen(def, v)) return fail(`A estas horas no hay nadie. Ven a partir de las ${def.open[0]}:00.`);
    if (state.injuredUntil > (now || IC.State.nowSec()) && ['fuerza', 'conduccion', 'armas'].includes(def.stat)) return fail('Tienes una herida. Espera a recuperarte.');
    const cost = energyOf(state, def);
    if (state.energy < cost) return fail(`No te quedan fuerzas: necesitas ${cost} de energía.`);
    state.energy = IC.State.clamp(state.energy - cost, 0, 100);
    const mate = mateOf(state, def);
    sk.act = { id: actId, startV: v, endV: v + (def.mins || LEFT_OPEN), reps: 0, perfect: 0, mate: mate ? mate.id : '', mateName: mate ? mate.name : '' };
    IC.State.saveState(state);
    return { ok: true, message: '', needsTime: !!def.mins };
  }

  // Qué parte llevas hecha: los aciertos o, si va solo, el tiempo
  function doneOf(state) {
    const act = state.skills.act;
    const def = ACTS[act.id];
    return IC.State.clamp(def.mins ? (vNow(state) - act.startV) / Math.max(1, act.endV - act.startV) : act.reps / def.reps, 0, 1);
  }

  // Termina lo que estás haciendo. done: qué parte has completado (1 = entera)
  function finish(state, done) {
    const sk = state.skills;
    const act = sk.act;
    const def = ACTS[act.id];
    const t = sk.t[def.stat];
    sk.act = null;
    if (done < 1) state.energy = IC.State.clamp(state.energy + Math.round(energyOf(state, def) * (1 - done)), 0, 100);
    if (done < 0.25) return { stat: def.stat, actId: act.id, pct: 0, early: true };
    const today = dayOf(act.startV);
    if (t.lastDay !== today) {
      t.streak = streakOf(t, today) + 1;
      t.lastDay = today;
      t.hist = t.hist.concat(today).slice(-7);
    }
    const raw = def.gain * done;
    const flair = SKILL_BONUS * Math.min(1, act.perfect / Math.max(act.reps, def.reps || 7));
    const gain = (worth(t.raw + raw) - worth(t.raw)) * (1 + bonusOf(t.streak)) * (act.mate ? 1.15 : 1) * (1 + flair);
    t.raw += raw;
    const pct = state.stats[def.stat] >= MAX ? 0 : Math.max(1, Math.round((gain / need(state.stats[def.stat])) * 100));
    gainXp(state, def.stat, gain);
    if (act.mate && done >= 1) {
      const c = (state.phone.contacts || []).find((x) => x.id === act.mate);
      if (c && c.trust < 100) c.trust = IC.State.clamp(c.trust + 1, 0, 100);
    }
    return { stat: def.stat, actId: act.id, pct, streak: t.streak, flair: Math.round(flair * 100), mateName: act.mateName, early: done < 1 };
  }

  const describe = (r) =>
    !r.pct
      ? r.early
        ? 'Lo dejas nada más empezar. No cuenta.'
        : 'Ya no puedes mejorar más, pero te mantienes.'
      : `${IC.Catalog.STATS_META[r.stat].name.split(' /')[0]}: +${r.pct}% del nivel.${r.streak > 1 ? ` Llevas ${r.streak} días de racha.` : ''}`;

  function leave(state) {
    const sk = ensure(state);
    return sk.act ? finish(state, doneOf(state)) : null;
  }

  function stop(state) {
    const r = leave(state);
    if (!r) return fail('No estás entrenando.');
    IC.State.saveState(state);
    return { ok: true, message: describe(r) };
  }

  // Hasta el final: lo que aprendes y, si has estado atento, la patrulla de la que te enteras
  function complete(state) {
    const r = finish(state, 1);
    if (r.stat === 'armas') {
      IC.Quests.on(state, 'train', {});
      if (state.era > 0) IC.Trade.did(state, 'maton', 2);
    }
    r.note = IC.Police.onTraining(state, r.actId);
    r.message = `${describe(r)}${r.note ? ` ${r.note}` : ''}`;
    return r;
  }

  // Un acierto en el minijuego. kind: good o perfect
  function rep(state, kind) {
    const sk = ensure(state);
    const act = sk.act;
    if (!act || (kind !== 'good' && kind !== 'perfect')) return fail('No estás entrenando.');
    act.reps += 1;
    if (kind === 'perfect') act.perfect += 1;
    if (ACTS[act.id].mins) {
      act.startV -= CUT[kind];
      act.endV -= CUT[kind];
    }
    if (doneOf(state) < 1) return { ok: true, message: '' };
    const res = Object.assign({ ok: true, over: true }, complete(state), { levels: sk.ups });
    sk.ups = [];
    IC.State.saveState(state);
    return res;
  }

  // Una vez por segundo de juego. vBefore: el reloj antes de este paso
  function tick(state, vBefore, isOffline, summary) {
    const sk = ensure(state);
    const v = vNow(state);
    if (isOffline) shiftDays(sk, dayOf(v) - dayOf(vBefore));
    newDay(state, dayOf(v));
    if (sk.act && v >= sk.act.endV) {
      if (ACTS[sk.act.id].mins) summary.trainingDone = complete(state);
      else {
        const r = leave(state);
        summary.trainingDone = Object.assign(r, { message: describe(r) });
      }
    }
    if (sk.ups.length) {
      summary.skillUps = sk.ups;
      sk.ups = [];
    }
  }

  // Todo lo que necesita la pantalla de una habilidad
  function view(state, stat) {
    const sk = ensure(state);
    const t = sk.t[stat];
    const v = vNow(state);
    const today = dayOf(v);
    const lvl = state.stats[stat];
    const streak = streakOf(t, today);
    const idle = t.lastDay === null ? 0 : today - t.lastDay;
    return {
      stat,
      lvl,
      max: lvl >= MAX,
      title: title(stat, lvl),
      pct: lvl >= MAX ? 100 : Math.min(99, Math.floor((t.xp / need(lvl)) * 100)),
      days: daysLeft(state, stat),
      streak,
      bonus: Math.round(bonusOf(streak) * 100),
      week: Array.from({ length: 7 }, (_, i) => t.hist.includes(today - 6 + i)),
      doneToday: t.raw >= 0.99,
      lastChance: streak > 1 && idle === 2,
      rusting: idle > 3 && t.xp > 0,
      perks: perks(stat, lvl),
      acts: Object.keys(ACTS)
        .filter((id) => ACTS[id].stat === stat)
        .map((id) => Object.assign({ id, isOpen: isOpen(ACTS[id], v), mate: mateOf(state, ACTS[id]) }, ACTS[id], { energy: energyOf(state, ACTS[id]) })),
    };
  }

  IC.Skills = { known, energyOf, STATS, MAX, ACTS, START, ensure, ensureProfiles, freshSkills, shiftDays, dayOf, practice, start, stop, rep, leave, tick, view, describe, title, restGain, injuryCut, travelEnergy, travelMins, hunchChance, cropBonus, doneOf, CUT };
})(window);
