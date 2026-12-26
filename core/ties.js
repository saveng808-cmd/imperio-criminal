// Imperio Criminal — core/ties.js
// Cómo se lleva tu gente entre ella. Cada dos personas tienen un número, de -100 a 100, que se mueve con las horas que
// pasan juntas (según el carácter de cada una) y con lo que tú decidas. De él sale quién vende mejor al lado de quién, lo
// que te preguntan y cómo se toman que eches a alguien o que lo dejes en el calabozo.
// Los textos están en data/ties.js y lo que se ve, en ui/ties.js (el corcho) y ui/crew.js (la ficha).
//
// state.crew.ties = {
//   map: { 'idA|idB': { n, pair: desde cuándo salen (0 si no), told: el nivel que ya te han contado, sitV: cuándo les sentaste a hablar } }
//   atV: hasta qué hora está contado el roce · newsV: cuándo te contaron lo último · eatV: la última comida que pagaste
// }
// h.life.vs sigue siendo con quién no se habla cada uno: lo pone y lo quita este archivo.
//
// Es de todos los jugadores: el reloj solo lo mueve el anfitrión y sentarles o invitarles puede hacerlo cualquiera.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.TiesData;

  const DAY = 1440;
  const LONG_AGO = -99999;
  const LOCAL = ['jardinero', 'contable', 'quimico', 'hacker']; // Los que pasan el día dentro
  const ANY = LOCAL.concat('chaval', 'maton');
  const SIT = { energy: 5, mins: 20, every: DAY };
  const EAT = { cost: 40, mins: 45, every: 20 * 60 };
  const RANK = { pareja: 3, una: 2, bien: 1, nada: 0, mal: -1, guerra: -2 };

  const ok = (message, extra) => Object.assign({ ok: true, message }, extra);
  const fail = (message) => ({ ok: false, message });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const chance = (p) => Math.random() < p;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hourOf = (v) => (((v % DAY) + DAY) % DAY) / 60;
  const hm = (v) => IC.State.formatVirtualHM(v);
  const first = (h) => IC.State.firstName(h.name);
  const fem = (h) => IC.Crew.isFemale(h.name);
  const byId = (state, id) => IC.Crew.byId(state, id);
  const euros = (n) => `${IC.State.dots(Math.round(n))} €`;
  const weight = (g) => `${Math.round(g)} g`;
  const ageOf = (h) => (IC.CrewData.PEOPLE.find((p) => p.id === h.face) || {}).age || 35;
  const fill = (text, w) => text.replace(/\{(\w+)\}/g, (all, k) => (w[k] === undefined ? all : w[k]));

  // =========================================================================
  // LO QUE HAY ENTRE DOS PERSONAS
  // =========================================================================
  const keyOf = (a, b) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);

  // Si pegan o no, de -1 a 1. Sale de quiénes son: con las mismas dos personas, siempre igual
  const CLASH = { 'impulsivo+impulsivo': -0.35, 'ex_policia+impulsivo': -0.3, 'codicioso+codicioso': -0.25, 'codicioso+leal': -0.1, 'leal+leal': 0.2 };
  function chem(a, b) {
    const [x, y] = [a.face || a.name, b.face || b.name].sort();
    const luck = (IC.State.hashString(`${x}+${y}`) % 10007) / 10007;
    const same = a.life && b.life && a.life.story === b.life.story;
    return clamp((luck * 2 - 1) * 0.8 + 0.15 + (CLASH[[a.trait, b.trait].sort().join('+')] || 0) + (same ? 0.3 : 0), -1, 1);
  }
  const blank = (a, b) => ({ n: Math.round(chem(a, b) * 12), pair: 0, told: 'nada', sitV: LONG_AGO }); // La primera impresión

  function ensure(state) {
    const c = IC.Crew.ensure(state);
    if (!c.ties || typeof c.ties !== 'object' || !c.ties.map) {
      c.ties = { map: {}, atV: vNow(state), newsV: LONG_AGO, eatV: LONG_AGO };
      // Partidas de antes: quien no se hablaba sigue sin hablarse
      state.henchmen.forEach((h) => {
        const o = h.life.vs && byId(state, h.life.vs);
        if (o) Object.assign(rec(state, h, o), { n: -60, told: 'guerra' });
      });
    }
    return c.ties;
  }
  function rec(state, a, b) {
    const { map } = ensure(state);
    const k = keyOf(a, b);
    return (map[k] = map[k] || blank(a, b));
  }
  // Para mirar sin apuntar nada
  const peek = (state, a, b) => ((state.crew && state.crew.ties && state.crew.ties.map) || {})[keyOf(a, b)] || blank(a, b);
  const levelOf = (t) => (t.pair ? 'pareja' : t.n >= 65 ? 'una' : t.n >= 25 ? 'bien' : t.n > -20 ? 'nada' : t.n > -55 ? 'mal' : 'guerra');
  const level = (state, a, b) => levelOf(peek(state, a, b));
  const nOf = (state, a, b) => peek(state, a, b).n;
  const partner = (state, h) => state.henchmen.find((o) => o !== h && peek(state, h, o).pair) || null;

  // Con quién no se habla cada uno: la persona con la que peor se lleva, si es para tanto
  function sync(state) {
    state.henchmen.forEach((h) => {
      const foes = state.henchmen.filter((o) => o !== h && level(state, h, o) === 'guerra').sort((a, b) => nOf(state, h, a) - nOf(state, h, b));
      h.life.vs = foes.length ? foes[0].id : '';
    });
  }
  function move(state, a, b, n) {
    if (!a || !b || a === b || !n) return;
    const t = rec(state, a, b);
    t.n = clamp(Math.round((t.n + n) * 10) / 10, t.pair ? 5 : -100, 100); // Quien sale con alguien no pasa a llevarse mal: antes lo deja
    sync(state);
  }
  // Una bronca (core/crew.js): con la primera se llevan mal; con otra más, dejan de hablarse
  function clash(state, a, b) {
    move(state, a, b, Math.min(-20, -40 - nOf(state, a, b)));
    rec(state, a, b).told = level(state, a, b); // Ya te lo han contado al discutir
  }
  const mend = (state, a, b) => move(state, a, b, Math.max(8, 5 - nOf(state, a, b)));

  // Para enseñarlo: con quién se lleva bien o mal, lo más fuerte primero
  function listOf(state, h) {
    return state.henchmen
      .filter((o) => o !== h)
      .map((o) => ({ h: o, t: peek(state, h, o) }))
      .map((x) => ({ h: x.h, n: x.t.n, level: levelOf(x.t) }))
      .filter((x) => x.level !== 'nada')
      .sort((a, b) => Math.abs(b.n) + (b.level === 'pareja' ? 50 : 0) - Math.abs(a.n) - (a.level === 'pareja' ? 50 : 0));
  }
  function pairs(state) {
    const out = [];
    state.henchmen.forEach((a, i) =>
      state.henchmen.slice(i + 1).forEach((b) => {
        const t = peek(state, a, b);
        const l = levelOf(t);
        if (l !== 'nada') out.push({ a, b, n: t.n, level: l });
      })
    );
    return out.sort((x, y) => Math.abs(y.n) + (y.level === 'pareja' ? 50 : 0) - Math.abs(x.n) - (x.level === 'pareja' ? 50 : 0));
  }
  // Si encajarían, por lo que sabes de cada cual
  function guess(a, b) {
    if (!a.life.known || !b.life.known) return 'Cuando sepas algo más de su vida, sabrás si encajan';
    const c = chem(a, b);
    return c >= 0.45 ? 'Por cómo son, encajan muy bien' : c >= 0.12 ? 'Por cómo son, se pueden entender' : c > -0.2 ? 'Por cómo son, ni fu ni fa' : 'Por cómo son, van a saltar chispas';
  }
  // Lo que cambia en la calle, con palabras
  function sells(id) {
    const k = Math.round(D.LEVELS[id].sell * 100);
    return k ? `Si venden en la misma calle, un ${Math.abs(k)} % ${k > 0 ? 'más' : 'menos'}` : '';
  }

  // =========================================================================
  // LO QUE CAMBIA
  // =========================================================================
  // En la calle: con quien te llevas bien vendes más y con quien no puedes ni ver, menos (core/live.js)
  function pace(state, h, at, id) {
    let k = 1;
    state.henchmen.forEach((o) => {
      if (o !== h && at[o.id] === id && IC.Crew.isFree(o)) k += D.LEVELS[level(state, h, o)].sell;
    });
    return clamp(k, 0.6, 1.3);
  }

  // Quién hay en un sitio que le importe, y decirlo cuando vas a mandarle allí
  function nearby(state, h, id) {
    const at = IC.Live.placesAt(state, vNow(state));
    return listOf(state, h).filter((x) => at[x.h.id] === id && IC.Crew.isFree(x.h));
  }
  function hint(state, h, id) {
    const near = nearby(state, h, id);
    if (!near.length) return '';
    const x = near.find((y) => RANK[y.level] < 0) || near[0];
    return `está ${first(x.h)}: ${D.LEVELS[x.level].label.toLowerCase()}`;
  }

  // Quién está con quién a una hora: en su calle o dentro del local
  function spots(state, v) {
    const hour = hourOf(v);
    const out = hour >= 10 || hour < 4 ? IC.Live.placesAt(state, v) : {};
    if (hour >= 9.5 && hour < 21) state.henchmen.forEach((h) => h.role !== 'chaval' && !out[h.id] && (out[h.id] = 'local'));
    return out;
  }
  // Una hora de roce. Por sí solo no pasa de cierto punto: para más hace falta que pase algo
  function hour(state, v) {
    const at = spots(state, v);
    const list = state.henchmen.filter((h) => h.work && at[h.id] && IC.Crew.isFree(h) && !h.work.trip);
    list.forEach((a, i) =>
      list.slice(i + 1).forEach((b) => {
        const same = at[a.id] === at[b.id];
        const inside = at[a.id] === 'local';
        const c = chem(a, b);
        const t = rec(state, a, b);
        const cap = t.pair ? Math.max(5, c * 75) : c * 75;
        if (c > 0 ? t.n >= cap : t.n <= cap) return;
        // En la misma calle, todo el rato; en el local, a ratos; si no, al pasar a por género y por el móvil
        t.n = Math.round((t.n + c * (same ? (inside ? 1.1 : 2) : 0.5) * (0.7 + Math.random() * 0.6)) * 10) / 10;
      })
    );
  }

  // Te enteras cuando la cosa cambia de verdad, y como mucho de una al día
  function news(state, v, summary) {
    const T = state.crew.ties;
    const list = state.henchmen;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const t = T.map[keyOf(list[i], list[j])];
        const now = t && levelOf(t);
        if (!t || now === t.told) continue;
        const was = RANK[t.told];
        const is = RANK[now];
        // Volver a lo de antes no es noticia, y lo de salir juntos ya te lo contaron
        if (!D.NEWS[now] || (Math.sign(is) === Math.sign(was) && Math.abs(is) <= Math.abs(was))) {
          t.told = now;
          continue;
        }
        const two = [list[i], list[j]].filter((h) => IC.Crew.isFree(h) && !h.life.mute && !(h.work && h.work.trip) && !IC.Crew.issueOf(state, h));
        if (!two.length || summary.newPhoneMsg || v - T.newsV < 14 * 60) continue;
        const h = pick(two);
        const o = h === list[i] ? list[j] : list[i];
        t.told = now;
        T.newsV = v;
        IC.Crew.tell(state, h, fill(pick(D.NEWS[now]), words(h, o)), summary);
        report(state, h, o, now);
        return;
      }
    }
  }
  // Lo que contará El Pirri por la mañana (core/pirri.js)
  function report(state, a, b, id) {
    if (!state.staff || !['una', 'guerra', 'pareja'].includes(id)) return;
    const now = state.staff.now;
    now.ties = (now.ties || []).concat({ a: first(a), b: first(b), l: id }).slice(-2);
  }

  function tick(state, isOffline, summary) {
    if (state.henchmen.length < 2 || !(state.era > 0) || !state.staff) return;
    const T = ensure(state);
    const v = vNow(state);
    if (T.atV > v || v - T.atV > 2 * DAY) T.atV = v;
    const from = T.atV;
    while (T.atV + 60 <= v) {
      T.atV += 60;
      hour(state, T.atV);
    }
    if (T.atV !== from) sync(state);
    const h = hourOf(v);
    if (!isOffline && h >= 10 && h < 23.5) news(state, v, summary);
  }

  // Lo que conviene saber antes de contestar a quien acusa a alguien o ha discutido con alguien (core/crew.js)
  const BEFORE = { bien: 'Hasta hoy se llevaban bien', nada: 'Hasta hoy no habían tenido problemas', mal: 'Ya se llevaban mal de antes', guerra: 'Ya no se hablaban de antes' };
  function fact(state, issue) {
    const a = byId(state, issue.who);
    const b = byId(state, issue.data.other);
    if (!a || !b) return '';
    if (issue.kind === 'aviso') return `${first(a)} y ${first(b)}: ${D.LEVELS[level(state, a, b)].label.toLowerCase()}`;
    return (issue.kind === 'pelea' && BEFORE[issue.data.was]) || '';
  }

  // Al empezar el día (core/crew.js): tener amigos en el trabajo ayuda
  function newDay(state) {
    ensure(state);
    state.henchmen.forEach((h) => {
      if (h.loyalty < 88 && listOf(state, h).some((x) => RANK[x.level] > 0 && IC.Crew.isFree(x.h))) h.loyalty = clamp(h.loyalty + 1, 0, 100);
    });
  }

  // =========================================================================
  // CUANDO LE PASA ALGO A ALGUIEN
  // =========================================================================
  const HIT = {
    echar: { pareja: -20, una: -12, bien: -5, guerra: 4 }, // Lo has echado tú
    bien: { pareja: -8, una: -4 }, // Se ha ido porque ha querido
    mal: { pareja: -6, una: -3 }, // Ha robado o se ha vendido, y daba la cara por esa persona
  };
  function onLeave(state, h, how) {
    const T = ensure(state);
    const hits = HIT[how] || HIT.mal;
    const list = listOf(state, h);
    list.forEach((x) => IC.Crew.shift(x.h, hits[x.level] || 0));
    if (how === 'echar') {
      const sad = list.find((x) => RANK[x.level] >= 2);
      const glad = list.find((x) => x.level === 'guerra');
      const who = sad || glad;
      if (who && IC.Crew.isFree(who.h)) IC.Crew.tell(state, who.h, fill(pick(D.GONE[!sad ? 'rival' : sad.level === 'pareja' ? 'pareja' : 'amigo']), words(who.h, h)));
    }
    Object.keys(T.map).forEach((k) => k.split('|').includes(h.id) && delete T.map[k]);
    sync(state);
  }
  const friendsOf = (state, h) => listOf(state, h).filter((x) => RANK[x.level] > 0 && IC.Crew.isFree(x.h));
  const pal = (state, h) => (friendsOf(state, h)[0] || { h: null }).h;
  const begs = (h, o) => fill(pick(D.JAIL.pide), words(h, o)); // Le han detenido y te pide que le saques
  // out: si haces algo por sacarle
  function onBail(state, h, out) {
    const list = friendsOf(state, h);
    list.forEach((x) => IC.Crew.shift(x.h, out ? 3 : RANK[x.level] > 1 ? -8 : -4));
    if (list.length) IC.Crew.tell(state, list[0].h, fill(pick(D.JAIL[out ? 'gracias' : 'dentro']), words(list[0].h, h)));
  }
  // Lo que te dice de los demás cuando le preguntas qué tal va
  function speaks(state, h) {
    const x = listOf(state, h)[0];
    return x ? fill(pick(D.TALK[x.level]), words(h, x.h)) : '';
  }
  // Lo que pierdes si le echas, para avisarte antes
  function loses(state, h) {
    return listOf(state, h).filter((x) => (HIT.echar[x.level] || 0) < 0).map((x) => x.h);
  }

  // =========================================================================
  // LO QUE HACES TÚ
  // =========================================================================
  function away(state, h) {
    const cur = state.live && state.live.cur;
    if (!IC.Crew.isFree(h) || (h.work && h.work.trip) || h.activeRoute) return `${first(h)} no está ahora`;
    if (cur && cur.who === h.id) return `Contesta primero a ${first(h)}`;
    if (IC.Crew.issueOf(state, h)) return `Contesta primero a ${first(h)}`;
    return '';
  }
  const sitChance = (state, a, b) => clamp(0.55 + ((IC.State.getEffectiveStats(state).labia || 0) - 5) * 0.06 + (nOf(state, a, b) + 55) * 0.004, 0.12, 0.92);
  function whyNoSit(state, a, b) {
    if (RANK[level(state, a, b)] >= 0) return 'No les hace falta';
    if (vNow(state) - peek(state, a, b).sitV < SIT.every) return 'Ya lo has intentado hoy';
    return away(state, a) || away(state, b) || (state.energy < SIT.energy ? `Necesitas ${SIT.energy} de energía` : '');
  }
  function whyNoMeal(state, a, b) {
    const v = vNow(state);
    const T = (state.crew && state.crew.ties) || {};
    if (v - (T.eatV || LONG_AGO) < EAT.every) return `Ya has invitado hoy. A partir de las ${hm(T.eatV + EAT.every)}`;
    if (hourOf(v) < 12 && hourOf(v) >= 3) return 'A partir de las 12:00';
    return away(state, a) || away(state, b) || (state.cash < EAT.cost ? `Te faltan ${euros(EAT.cost - Math.floor(state.cash))}` : '');
  }
  function two(state, idA, idB) {
    const a = byId(state, idA);
    const b = byId(state, idB);
    return a && b && a !== b ? [a, b] : null;
  }
  const both = (a, b) => `${first(a)} y ${first(b)}`;

  // Sentarles a hablar: depende de tu labia y de lo mal que estén
  function sit(state, idA, idB) {
    if (!(state.era > 0)) return fail('Aún no tienes banda.');
    const p = two(state, idA, idB);
    if (!p) return fail('Ya no está en la banda.');
    ensure(state);
    const [a, b] = p;
    const why = whyNoSit(state, a, b);
    if (why) return fail(`${why}.`);
    const v = vNow(state);
    const win = chance(sitChance(state, a, b));
    state.energy -= SIT.energy;
    rec(state, a, b).sitV = v;
    IC.Skills.practice(state, 'labia', win ? 0.3 : 0.15);
    move(state, a, b, win ? Math.max(30, -10 - nOf(state, a, b)) : -7);
    [a, b].forEach((h) => IC.Crew.shift(h, win ? 2 : -1));
    state.worldMinutes = v + SIT.mins; // Con más gente jugando, el reloj no se mueve (core/coop.js)
    const text = fill(pick(D.SIT[win ? 'bien' : 'mal']), { a: first(a), b: first(b) });
    IC.State.addLog(state, `Sientas a hablar a ${both(a, b)}: ${win ? 'han hecho las paces' : 'siguen igual'}.`, win ? 'success' : 'warning');
    IC.Tell.say(state, win ? 'sienta' : 'sientamal', { item: both(a, b) });
    return ok(text, { win });
  }

  // Pagarles una comida: se conocen mejor. A quien no pega, a veces le sienta mal
  function eat(state, idA, idB) {
    if (!(state.era > 0)) return fail('Aún no tienes banda.');
    const p = two(state, idA, idB);
    if (!p) return fail('Ya no está en la banda.');
    const T = ensure(state);
    const [a, b] = p;
    const why = whyNoMeal(state, a, b);
    if (why) return fail(`${why}.`);
    const v = vNow(state);
    const win = !chance(clamp(0.12 - chem(a, b) * 0.35, 0.03, 0.45));
    IC.Books.move(state, 'gente', -EAT.cost);
    T.eatV = v;
    move(state, a, b, win ? rnd(14, 20) : -6);
    [a, b].forEach((h, i) => {
      IC.Crew.shift(h, win ? 2 : 0);
      if (h.role === 'chaval' && h.work) h.work.rest = { untilV: v + EAT.mins, why: `Comiendo con ${first(i ? a : b)}` };
    });
    IC.State.addLog(state, `Pagas una comida a ${both(a, b)} (-${euros(EAT.cost)}).${win ? ' Se llevan mejor.' : ' No ha salido bien.'}`, win ? 'success' : 'warning');
    IC.Tell.say(state, 'comida', { item: both(a, b), cash: EAT.cost });
    return ok(fill(pick(D.DINNER[win ? 'bien' : 'mal']), { a: first(a), b: first(b) }), { win });
  }

  // =========================================================================
  // LO QUE TE PREGUNTAN DE OTRA PERSONA. Se suman a las consultas de core/live.js
  // =========================================================================
  const words = (h, o, more) => Object.assign({ o: fem(h) ? 'a' : 'o', otro: first(o), O: fem(o) ? 'a' : 'o', os: fem(h) && fem(o) ? 'as' : 'os' }, more);
  // Otra persona de la banda que venga al caso
  function mate(state, h, v, good) {
    const list = state.henchmen.filter((o) => o !== h && o.work && IC.Crew.isFree(o) && !o.guard && !o.work.trip && good(o, nOf(state, h, o)));
    return list.length ? pick(list) : null;
  }
  const kid = (o, v) => o.role === 'chaval' && !IC.Live.resting(o, v);
  const factOf = (h) => {
    const t = IC.CrewData.STORIES[h.life.story].fact.replace(/\.$/, '');
    return t.charAt(0).toLowerCase() + t.slice(1);
  };
  // Los dos a la misma calle, o cada uno a la suya, hasta que acabe la noche
  const put = (h, id, untilV) => void (h.work.spot = { id, untilV });
  const suspect = (x, h) => {
    IC.Crew.sign(x.state, h, pick(IC.CrewData.SIGNS.any));
    x.chip(`Algo no cuadra con ${first(h)}`, 'bad');
  };

  const KINDS = {
    juntos: {
      w: 2.6,
      make(state, h, v, place) {
        const spot = (o) => IC.Live.spotOf(state, o, v);
        const o = mate(state, h, v, (x, n) => kid(x, v) && n >= 12 && spot(x) && spot(x) !== place);
        return o && { other: o.id, here: place, w: words(h, o, { d: IC.Barrio.placeName(spot(o)) }) };
      },
      run(x, o) {
        if (o === 'no') {
          x.both(-2);
          return 'no';
        }
        if (o === 'rato') {
          x.tie(5);
          x.loy(1);
          return 'rato';
        }
        [x.h, x.other].forEach((h) => put(h, x.d.here, IC.Live.closing(x.v)));
        x.chip(`${both(x.h, x.other)}, en ${IC.Barrio.placeName(x.d.here)}`);
        x.tie(8);
        x.both(3);
        return 'si';
      },
      best: () => 'si',
    },

    pique: {
      w: 4,
      meet: 'equipo',
      make(state, h, v, place) {
        const o = mate(state, h, v, (x, n) => kid(x, v) && IC.Live.spotOf(state, x, v) === place && (n <= -12 || (n < 10 && chem(h, x) < -0.15)));
        if (!o) return null;
        const at = IC.Live.placesAt(state, v);
        const to = IC.Live.PLACES.filter((id) => id !== place).sort((a, b) => Object.values(at).filter((p) => p === a).length - Object.values(at).filter((p) => p === b).length)[0];
        return { other: o.id, to, w: words(h, o, { d: IC.Barrio.placeName(to) }) };
      },
      run(x, o) {
        if (o === 'vete') {
          x.move(x.d.to, 300);
          x.loy(-2);
          return 'vete';
        }
        if (o === 'fuera') {
          put(x.other, x.d.to, x.v + 300);
          x.chip(`${first(x.other)} se va a ${IC.Barrio.placeName(x.d.to)}`);
          x.loy(2);
          x.mate(-3);
          x.tie(-4);
          return 'fuera';
        }
        if (chance(0.45 + chem(x.h, x.other) * 0.2)) {
          x.tie(Math.max(24, -5 - nOf(x.state, x.h, x.other)));
          return 'bien';
        }
        x.tie(-12);
        x.boost(0.85, 120);
        return 'mal';
      },
      face(x, win) {
        x.tie(win ? Math.max(30, 8 - nOf(x.state, x.h, x.other)) : -6);
        if (win) x.both(2);
      },
      best: () => 'vete',
    },

    cubre: {
      w: 2,
      hours: [11, 19],
      make(state, h, v) {
        const o = mate(state, h, v, (x, n) => kid(x, v) && n > -12);
        return o && { other: o.id, w: words(h, o, { hora: hm(v) }) };
      },
      begin: (state, h, d, v) => void (byId(state, d.other).work.rest = { untilV: v + 150, why: 'No ha llegado todavía' }),
      run(x, o) {
        const m = x.other.work;
        if (o === 'ya') {
          m.rest = null;
          m.firm = clamp(m.firm + 5, 0, 100);
          x.chip(`${first(x.other)}, más pendiente`, 'good');
          x.mate(-2);
          x.tie(-7);
          return 'ya';
        }
        if (o === 'cubre') {
          m.rest = { untilV: x.v + 150, why: 'Se ha dormido' };
          x.boost(1.15, 150);
          x.mate(2);
          x.tie(9);
          return 'cubre';
        }
        m.rest = { untilV: x.v + 75, why: 'Se ha dormido' };
        m.boost = { k: 1.15, untilV: x.v + 420 };
        x.tie(4);
        return 'luego';
      },
      best: () => 'luego',
    },

    reto: {
      w: 2.4,
      hours: [12, 22],
      make(state, h, v) {
        const o = mate(state, h, v, (x, n) => kid(x, v) && n > -40);
        return o && { other: o.id, n: 20, w: words(h, o, { n: euros(20) }) };
      },
      run(x, o) {
        if (o === 'no') {
          x.loy(-1);
          return 'no';
        }
        const k = o === 'bote' ? 1.3 : 1.18;
        x.other.work.boost = { k, untilV: x.v + 240 };
        x.boost(k, 240);
        x.later(240, { other: x.d.other, bote: o === 'bote' });
        return o;
      },
      best: () => 'cena',
      later(x) {
        const mine = IC.Staff.perDay(x.h);
        const win = chance(mine / (mine + IC.Staff.perDay(x.other)));
        x.words.g = weight(rnd(3, 12));
        x.tie(nOf(x.state, x.h, x.other) >= 0 ? 6 : -6);
        if (x.d.bote) (win ? x.loy : x.mate)(4);
        return win ? 'gano' : 'pierdo';
      },
    },

    ensena: {
      w: 2.4,
      make(state, h, v) {
        const o = h.work.lvl >= 3 ? mate(state, h, v, (x, n) => kid(x, v) && x.work.lvl <= 2 && n > -30) : null;
        return o && { other: o.id, w: words(h, o) };
      },
      run(x, o) {
        if (o === 'no') {
          x.tie(-2);
          return 'no';
        }
        const all = o === 'si';
        IC.Staff.gain(x.state, x.other, all ? 40 : 15, x.v);
        x.chip(`${first(x.other)} aprende${all ? ' mucho' : ' algo'}`, 'good');
        if (all) x.boost(0.8, 90);
        x.tie(all ? 9 : 3);
        return o;
      },
      best: () => 'si',
    },

    turno: {
      w: 2.4,
      make(state, h, v, place) {
        const spot = (o) => IC.Live.spotOf(state, o, v);
        const o = mate(state, h, v, (x) => kid(x, v) && spot(x) && spot(x) !== place);
        if (!o) return null;
        const to = spot(o);
        const paid = state.police.patrulleroUntil > IC.State.nowSec();
        const p = paid ? null : IC.Police.between(state, to, v + 20, v + 150).find((r) => r.startV > v + 15);
        // Quien se lleva bien contigo no te manda donde va a pasar la patrulla
        if (p && nOf(state, h, o) >= 25) return null;
        return { other: o.id, here: place, to, trap: !!p, idx: p ? p.idx : 0, w: words(h, o, { d: IC.Barrio.placeName(to), hora: p ? hm(p.startV) : '', pista: IC.Live.clue(state, 'turno', !p) }) };
      },
      run(x, o) {
        const { d } = x;
        if (o === 'porque') {
          x.stay = true;
          if (!d.trap || chance(0.25)) return 'nada';
          d.told = true;
          IC.Police.learn(x.state, d.to, d.idx);
          return 'patrulla';
        }
        if (o === 'no') {
          x.tie(d.trap ? 0 : -3);
          return 'no';
        }
        put(x.h, d.to, IC.Live.closing(x.v));
        put(x.other, d.here, IC.Live.closing(x.v));
        x.chip(`Ahora está en ${IC.Barrio.placeName(d.to)}`);
        if (!d.trap || d.told) {
          x.tie(5);
          return 'bien';
        }
        if (IC.Police.learn(x.state, d.to, d.idx)) x.chip(`Patrulla apuntada: ${IC.Barrio.placeName(d.to)}, a las ${d.w.hora}`, 'good');
        x.loy(-2);
        x.tie(-12);
        return 'lio';
      },
      best: (x) => (x.d.trap ? 'no' : 'si'),
    },

    prestamo: {
      role: ANY,
      w: 1.8,
      make(state, h, v) {
        const o = mate(state, h, v, (x, n) => n > -50);
        const n = pick([10, 15, 20]);
        return o && { other: o.id, n, w: words(h, o, { n: euros(n) }) };
      },
      run(x, o) {
        if (o === 'yo') {
          x.loy(3);
          x.tie(6);
          return 'yo';
        }
        if (o === 'deja') {
          x.loy(-2);
          x.tie(-5);
          return 'deja';
        }
        const paid = chance(0.62 + chem(x.h, x.other) * 0.2);
        if (paid) x.loy(2);
        x.tie(paid ? 3 : -9);
        return paid ? 'paga' : 'nopaga';
      },
      best: () => 'pide',
    },

    nevera: {
      role: LOCAL.concat('maton'),
      w: 1.8,
      make(state, h, v) {
        const o = mate(state, h, v, (x) => ANY.includes(x.role));
        return o && { other: o.id, n: 6, w: words(h, o, { n: euros(6) }) };
      },
      run(x, o) {
        if (o !== 'pregunta') {
          x.loy(o === 'compra' ? 3 : 1);
          return o;
        }
        const did = chance(clamp(0.5 - chem(x.h, x.other) * 0.35, 0.15, 0.85));
        if (!did) x.loy(1);
        x.tie(did ? -8 : 9);
        return did ? 'fue' : 'nofue';
      },
      best: () => 'compra',
    },

    mote: {
      role: ANY,
      w: 1.8,
      make(state, h, v) {
        const o = mate(state, h, v, (x, n) => n > -50);
        const [mote, mote2] = D.MOTES.map((t) => ({ t, r: Math.random() })).sort((a, b) => a.r - b.r).map((t) => t.t);
        return o && { other: o.id, w: words(h, o, { mote, mote2 }) };
      },
      run(x, o) {
        if (o === 'mola') {
          x.loy(-1);
          x.tie(4);
          return 'mola';
        }
        if (o === 'para') {
          x.loy(3);
          x.mate(-2);
          return 'para';
        }
        const fun = chance(clamp(0.55 + chem(x.h, x.other) * 0.35, 0.12, 0.92));
        if (fun) x.both(2);
        x.tie(fun ? 10 : -8);
        return fun ? 'risa' : 'pica';
      },
      best: () => 'vuelve',
    },

    cancion: {
      role: LOCAL,
      w: 1.8,
      make(state, h, v) {
        const o = mate(state, h, v, (x) => LOCAL.includes(x.role));
        return o && { other: o.id, n: 15, w: words(h, o, { n: euros(15) }) };
      },
      run(x, o) {
        if (o === 'cascos') {
          x.both(2);
          x.tie(9);
          return 'cascos';
        }
        if (o === 'turnos') {
          x.loy(1);
          x.tie(5);
          return 'turnos';
        }
        const duo = chance(clamp(0.5 + chem(x.h, x.other) * 0.4, 0.12, 0.92));
        if (duo) x.both(3);
        x.tie(duo ? 12 : -9);
        return duo ? 'dueto' : 'peor';
      },
      best: () => 'turnos',
    },

    colecta: {
      role: ANY,
      w: 1.6,
      make(state, h, v) {
        const o = mate(state, h, v, (x, n) => n > -20 && v - (x.life.partyV === undefined ? LONG_AGO : x.life.partyV) > 60 * DAY);
        return o && { other: o.id, n: 25, k: 10, w: words(h, o, { n: euros(25), k: euros(10) }) };
      },
      begin: (state, h, d, v) => void (byId(state, d.other).life.partyV = v),
      run(x, o) {
        x.other.life.partyV = x.v;
        x.mate({ regalo: 9, tarta: 5, abrazo: -1 }[o]);
        x.tie({ regalo: 8, tarta: 6, abrazo: 2 }[o]);
        return o;
      },
      best: () => 'tarta',
    },

    grupo: {
      role: ANY,
      w: 1.4,
      make(state, h, v) {
        const o = state.henchmen.length >= 3 && mate(state, h, v, () => true);
        return o ? { w: words(h, o) } : null;
      },
      run(x, o) {
        if (o === 'paso') {
          x.loy(3);
          return 'paso';
        }
        if (o === 'entro') {
          x.loy(1);
          return 'entro';
        }
        const rest = x.state.henchmen.filter((h) => h !== x.h && h.life);
        const odd = rest.find((h) => h.life.plot);
        if (odd && chance(0.65)) {
          Object.assign(x.words, words(x.h, odd));
          suspect(x, odd);
          return 'signo';
        }
        const some = rest.filter((h) => !h.life.known);
        if (!some.length || chance(0.3)) return 'nada';
        const who = pick(some);
        who.life.known = true;
        Object.assign(x.words, words(x.h, who), { dato: factOf(who) });
        x.chip(`Conoces mejor a ${first(who)}`, 'good');
        return 'sabe';
      },
      best: () => 'paso',
    },

    secreto: {
      role: ANY,
      w: 1.6,
      make(state, h, v) {
        const o = mate(state, h, v, (x, n) => n >= 0);
        return o && { other: o.id, w: words(h, o) };
      },
      run(x, o) {
        if (o === 'calla') {
          x.loy(3);
          x.tie(4);
          return 'calla';
        }
        const L = x.other.life;
        x.tie(-8);
        if (L.plot) {
          suspect(x, x.other);
          return 'trama';
        }
        if (L.known) return 'tonto';
        L.known = true;
        x.words.dato = factOf(x.other);
        x.chip(`Conoces mejor a ${first(x.other)}`, 'good');
        return 'vida';
      },
      best: () => 'calla',
    },

    gusta: {
      role: ANY,
      w: 3,
      make(state, h, v) {
        const single = (p) => p.life.story !== 'pareja' && !partner(state, p);
        const o = single(h) ? mate(state, h, v, (x, n) => n >= 42 && single(x) && Math.abs(ageOf(h) - ageOf(x)) <= 12) : null;
        return o && { other: o.id, w: words(h, o) };
      },
      run(x, o) {
        if (o === 'espera') {
          x.tie(3);
          return 'espera';
        }
        if (o === 'no') {
          x.loy(-5);
          return 'corta';
        }
        if (chance(clamp(0.4 + (nOf(x.state, x.h, x.other) - 42) / 80 + chem(x.h, x.other) * 0.15, 0.25, 0.9))) {
          Object.assign(rec(x.state, x.h, x.other), { pair: x.v, told: 'pareja' });
          move(x.state, x.h, x.other, 18);
          x.chip(`${both(x.h, x.other)} están saliendo`, 'good');
          [x.h, x.other].forEach((p) => IC.Crew.shift(p, 8));
          report(x.state, x.h, x.other, 'pareja');
          return 'si';
        }
        x.loy(-3);
        x.tie(-22);
        return 'nones';
      },
      best: () => 'dile',
    },

    cita: {
      role: ANY,
      w: 3,
      hours: [18, 24],
      make(state, h) {
        const o = partner(state, h);
        return o && IC.Crew.isFree(o) && !(o.work && o.work.trip) ? { other: o.id, w: words(h, o) } : null;
      },
      run(x, o) {
        if (o === 'no') {
          x.both(-4);
          x.tie(-4);
          return 'no';
        }
        const mins = o === 'si' ? IC.Live.closing(x.v) - x.v : 60;
        [x.h, x.other].forEach((h, i) => (h.work.rest = { untilV: x.v + mins, why: `Con ${first(i ? x.h : x.other)}, de cena` }));
        x.both(o === 'si' ? 6 : 2);
        x.tie(o === 'si' ? 7 : 2);
        return o;
      },
      best: () => 'hora',
    },

    ruptura: {
      role: ANY,
      w: 1.2,
      make(state, h, v) {
        const o = partner(state, h);
        const t = o && peek(state, h, o);
        // Quien está de maravilla no lo deja de un día para otro
        return t && v - t.pair > 3 * DAY && chance(t.n < 45 ? 1 : 0.3) ? { other: o.id, w: words(h, o) } : null;
      },
      begin: (state, h, d) => void Object.assign(rec(state, h, byId(state, d.other)), { pair: 0, n: 5, told: 'nada' }),
      run(x, o) {
        Object.assign(rec(x.state, x.h, x.other), { pair: 0, n: 5, told: 'nada' });
        if (o === 'calle') {
          x.loy(-4);
          x.tie(-40);
          return 'calle';
        }
        if (o === 'habla') {
          x.loy(6);
          x.tie(-12);
          return 'habla';
        }
        const [p, q] = [x.h, x.other].map((h) => h.role === 'chaval');
        if (p && q) {
          const here = IC.Live.spotOf(x.state, x.h, x.v) || IC.Live.PLACES[0];
          put(x.h, here, IC.Live.closing(x.v));
          put(x.other, pick(IC.Live.PLACES.filter((id) => id !== here)), IC.Live.closing(x.v));
          x.chip('Cada cual en una calle');
        }
        x.both(2);
        return 'lejos';
      },
      best: () => 'lejos',
    },
  };
  IC.Live.addKinds(KINDS);

  // Lo que cambia y hay que volver a pintar
  function signature(state) {
    const T = state.crew && state.crew.ties;
    if (!T) return '';
    return Object.entries(T.map).filter(([, t]) => levelOf(t) !== 'nada').map(([k, t]) => k + levelOf(t) + (t.sitV > 0 ? t.sitV : '')).join() + (T.eatV > 0 ? T.eatV : '');
  }

  const action = (run) => (state, ...args) => {
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, { sitPair: action(sit), feedPair: action(eat) });

  IC.Ties = {
    SIT, EAT, RANK,
    ensure, tick, newDay, signature, level, nOf, chem, partner, listOf, pairs, guess, nearby, sells, hint, fact, pace, move, clash, mend,
    onLeave, onBail, pal, begs, speaks, loses, whyNoSit, whyNoMeal, sitChance,
    _test: { KINDS, rec, peek, hour, news, sit, eat },
  };
})(window);
