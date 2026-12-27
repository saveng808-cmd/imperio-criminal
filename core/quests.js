// Imperio Criminal — core/quests.js
// Las misiones que te llegan al móvil: cuándo escribe cada uno, cómo avanza cada paso y qué te llevas al final.
// Las historias están en data/quests.js y la pantalla en ui/quests.js.
//
// state.quests (de todos los jugadores de la partida):
//   nextV, favV   cuándo puede escribir el siguiente (historia y favor)
//   list          las abiertas: { uid, id, fav, st, step, path, n, v, untilV, dueV, waitV, retryV, busyV, who, data, log, wait, used, mark, end }
//                 st: offer (te lo han propuesto) | on (en ello) | later (aparcada, sin perder nada) | ready (hecha: falta recoger)
//   done          las acabadas: { id, end, v }          perks   lo que se te queda para siempre: { id: { v, day } }
//   marks         lo que se recuerda de una historia en las siguientes (pulso: ya se puede practicar tiro, core/gun.js)
// Los casos de «¿quién ha sido?» guardan sus caras y sus testigos en data.c (core/cases.js).
// A la vez solo hay una historia y un favor. Las historias no caducan: lo que no contestas se queda guardado.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.QuestData;

  const DAY = 1440;
  const GAP = [540, 900]; // Entre que acabas una historia y te llega otra
  const FAVOR_GAP = [1560, 2300];
  const AWAKE = [9, 22]; // A qué horas escribe la gente
  const KEEP_LOG = 46;
  const RETRY = 480; // Si una escena sale mal, cuándo se puede volver a intentar
  const PASS = 0.65; // Con esto la escena sale bien: hace falta acertar al menos una vez
  const FORRO = 10;
  const TRIES = 2; // Veces que puedes acusar en un caso antes de perderlo

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = IC.State.clamp;
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const rnd = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
  const ok = (message, more) => Object.assign({ ok: true, message: message || '' }, more);
  const fail = (message) => ({ ok: false, message });
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const tenth = (n) => Math.round(n * 10) / 10;
  const strainOf = (id) => IC.Catalog.WEED_STRAINS[id];
  const strainName = (id) => (strainOf(id) || { name: 'hierba' }).name;
  const tierOf = (q) => (IC.Catalog.WEED_QUALITIES[q] || { tier: 0 }).tier;
  const zoneName = (id) => ((IC.Catalog.STREET_LOCATIONS[id] || {}).name || '').split(' /')[0];
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const inTutorial = (state) => state.era === 0 && (state.tutorialStep || 0) < 3;
  const lines = (x, q) => [].concat(typeof x === 'function' ? x(q) : x || []);
  const isNight = (v) => v % DAY >= 21 * 60 || v % DAY < 6 * 60;

  const storyOf = (id) => D.STORIES.find((s) => s.id === id);
  const favorOf = (id) => D.FAVORS.find((f) => f.id === id);
  const defOf = (rec) => (rec.fav ? favorOf(rec.id) : storyOf(rec.id));
  const stepDef = (rec) => (rec.fav ? favorOf(rec.id).step : storyOf(rec.id).steps[rec.step]);

  // =========================================================================
  // LO GUARDADO
  // =========================================================================
  function ensure(state) {
    const q = state.quests && typeof state.quests === 'object' ? state.quests : (state.quests = {});
    ['nextV', 'favV', 'n'].forEach((k) => (q[k] = Number(q[k]) || 0));
    ['perks', 'marks'].forEach((k) => (q[k] = q[k] && typeof q[k] === 'object' && !Array.isArray(q[k]) ? q[k] : {}));
    ['list', 'done', 'last'].forEach((k) => (q[k] = Array.isArray(q[k]) ? q[k] : []));
    if (q.list.some((r) => !valid(r))) q.list = q.list.filter(valid);
    return q;
  }
  function valid(r) {
    if (!r || !r.uid || !r.who || !Array.isArray(r.log) || !(r.fav ? favorOf(r.id) : storyOf(r.id))) return false;
    if (r.fav || !r.step) return true;
    const def = storyOf(r.id);
    return r.st === 'ready' ? !!def.ends[r.end] : !!def.steps[r.step];
  }
  const recOf = (state, uid) => ensure(state).list.find((r) => r.uid === uid);
  const perk = (state, id) => !!(state.quests && state.quests.perks && state.quests.perks[id]);
  const current = (state) => ensure(state).list.find((r) => !r.fav && r.st !== 'later');
  // Una historia que lleva días parada no tapa a las demás: puede llegar otra, pero nunca más de dos a la vez
  const STUCK = 2160;
  function waiting(state, v) {
    const live = ensure(state).list.filter((r) => !r.fav && r.st !== 'later');
    return live.length > 1 || live.some((r) => r.st !== 'on' || v - r.v < STUCK);
  }
  const favor = (state) => ensure(state).list.find((r) => r.fav);
  const isDone = (state, id) => ensure(state).done.some((d) => d.id === id);

  // =========================================================================
  // LO QUE PIDE CADA PASO, con los números de esta vez
  // =========================================================================
  // La zona solo importa mientras vendes en la calle: con local propio, tu gente lleva las cosas
  const zoneOf = (state, rec, step) => (state.era > 0 && step.do !== 'train' ? '' : step.zone === 'cliente' ? rec.data.zone : step.zone || '');
  const needOf = (rec, step) => (step.do === 'bring' || step.do === 'sell' ? rec.data.n || step.g : ['clients', 'crop', 'jobs', 'lab', 'tons', 'train', 'class', 'brew'].includes(step.do) ? rec.data.n || step.n || 1 : 0);
  const maxHeat = (rec, step) => rec.data.max || step.max || 0;

  function fill(text, rec) {
    const d = rec.data || {};
    return String(text)
      .replace(/\{g\}/g, IC.State.formatWeight(d.n || 0).replace(/^(\d+)g$/, '$1 g'))
      .replace(/\{n\}/g, d.n || '')
      .replace(/\{max\}/g, d.max || '')
      .replace(/\{sitio\}/g, zoneName(d.zone) || 'el barrio')
      .replace(/\{robo\}/g, d.robo || 'poca cosa')
      .replace(/\{quien\}/g, d.quien || '')
      .replace(/\{mal\}/g, d.mal || '');
  }

  // [21, 29] = de las 21:00 a las 5:00
  const openAt = (hours, v) => {
    if (!hours) return true;
    const h = (v % DAY) / 60;
    return (h >= hours[0] && h < hours[1]) || (h + 24 >= hours[0] && h + 24 < hours[1]);
  };
  // La primera hora en la que está abierto, desde ese momento
  function nextOpen(hours, v) {
    for (let t = v; t < v + DAY; t = (Math.floor(t / 60) + 1) * 60) if (openAt(hours, t)) return t;
    return v;
  }
  const hoursText = (hours) => (hours ? `de ${hours[0] % 24}:00 a ${hours[1] % 24}:00` : '');

  // Lo que llevas (o tienes en el almacén) que le sirve. Cada opción es una variedad y una calidad
  function fits(state, step, l) {
    const st = strainOf(l.strainId);
    if (!st || tierOf(l.qualityId) < (step.tier || 0)) return false;
    if (step.lineage && st.lineage !== step.lineage) return false;
    if (step.not && st.lineage === step.not) return false;
    if (step.strain && l.strainId !== step.strain) return false;
    return !step.own || IC.Breed.isMade(l.strainId);
  }
  const placeOf = (state) => (state.era > 0 ? 'home' : 'out');
  function goodsFor(state, rec, step) {
    const g = needOf(rec, step);
    const mine = IC.Stash.lots(state, placeOf(state)).filter((l) => fits(state, step, l));
    const cheap = mine.slice().reverse(); // Primero lo que menos vale
    const pay = (parts) => (step.unit ? Math.max(1, Math.round(parts.reduce((n, p) => n + p.g * IC.Catalog.getStreetPricePerGram(p.strainId, p.qualityId), 0) * step.unit)) : 0);
    const one = cheap
      .filter((l) => Math.floor(l.grams) >= g)
      .map((l) => ({ strainId: l.strainId, qualityId: l.qualityId, g }))
      .map((p) => ({ k: `${p.strainId}|${p.qualityId}`, label: strainName(p.strainId), quality: p.qualityId, parts: [p], pay: pay([p]) }));
    if (one.length) return one.slice(0, 4);
    // Ninguna llega sola: se juntan varias. Si tiene que ser una variedad tuya, no valen mezclas
    if (step.own) return [];
    let left = g;
    const parts = [];
    cheap.forEach((l) => {
      const n = Math.min(left, Math.floor(l.grams));
      if (n > 0) parts.push({ strainId: l.strainId, qualityId: l.qualityId, g: n });
      left -= n;
    });
    return left > 0 ? [] : [{ k: 'mix', label: parts.map((p) => strainName(p.strainId)).filter((x, i, a) => a.indexOf(x) === i).join(' y '), quality: '', parts, pay: pay(parts) }];
  }
  const haveFor = (state, rec, step) => IC.Stash.lots(state, placeOf(state)).filter((l) => fits(state, step, l)).reduce((n, l) => n + Math.floor(l.grams), 0);

  // Por qué no puedes hacerlo ahora mismo ('' si puedes). away: solo te falta estar allí
  function lockOf(state, rec, step) {
    const v = vNow(state);
    const zone = zoneOf(state, rec, step);
    if (state.op) return { why: 'Primero acaba lo que tienes entre manos' };
    if (state.policeStop) return { why: 'Ahora mismo no puedes' };
    if ((state.street.jailUntilV || 0) > v) return { why: 'Estás en el calabozo' };
    if (rec.busyV > v) return { why: 'Ya se está encargando tu compañía' };
    if (rec.retryV > v) return { why: `Podrás repetir ${whenText(state, rec.retryV)}`, hour: true };
    if (!openAt(step.hours, v)) return { why: `Solo ${hoursText(step.hours)}`, hour: true };
    if (zone && state.street.location !== zone) return { why: `Tienes que estar en ${zoneName(zone)}`, away: zone };
    if (step.do === 'scene') {
      if (state.street.travelingTo) return { why: 'Espera a llegar' };
      if (state.energy < (step.energy || 0)) return { why: `Necesitas ${step.energy} de energía` };
      if (state.injuredUntil > IC.State.nowSec()) return { why: 'Tienes una herida: recupérate antes' };
    }
    if (step.do === 'train') {
      if (state.skills.act) return { why: 'Ya estás practicando' };
      const cost = IC.Skills.energyOf(state, IC.Skills.ACTS.latas);
      if (state.energy < cost) return { why: `Necesitas ${cost} de energía` };
    }
    if (step.do === 'class') return IC.Brew.classLock(state);
    if (step.do === 'bring' && !goodsFor(state, rec, step).length) return { why: 'No tienes bastante de lo que pide', goods: true };
    return { why: '' };
  }
  // Lo mismo, para preguntar a alguien que vio algo
  function lockWith(state, rec, w) {
    const lock = lockOf(state, rec, { do: 'caso', zone: w.zone, hours: w.hours });
    return !lock.why && state.cash < w.cost ? { why: `Necesitas ${IC.State.dots(w.cost)} €` } : lock;
  }
  function whenText(state, v) {
    const today = Math.floor(vNow(state) / DAY);
    const day = Math.floor(v / DAY);
    return `${day === today ? 'hoy' : 'mañana'} a partir de las ${IC.State.formatVirtualHM(v)}`;
  }

  // =========================================================================
  // LA CONVERSACIÓN: la misma en el móvil de todos los que juegan
  // =========================================================================
  function write(state, rec, from, text) {
    [].concat(text || []).filter(Boolean).forEach((t) => rec.log.push({ from, text: fill(t, rec), vMin: vNow(state) }));
    if (rec.log.length > KEEP_LOG) rec.log.splice(0, rec.log.length - KEEP_LOG);
  }
  // mark: desde dónde está lo último que te ha dicho, para enseñártelo en su ventana
  const tell = (state, rec, text) => {
    write(state, rec, 'client', text);
    rec.mark = Math.max(0, rec.log.length - [].concat(text || []).filter(Boolean).length);
  };
  function send(state, rec, summary, fresh) {
    if (!rec.log.length) return;
    const step = rec.st === 'on' ? stepDef(rec) : null;
    rec.wait = rec.st === 'offer' || (!!step && step.do === 'ask');
    IC.Pirri.thread(state, { key: 'quest', id: rec.uid, kind: 'quest', who: rec.who, log: rec.log, wait: rec.wait, live: rec.st !== 'later' && rec.st !== 'gone' }, summary, fresh);
  }

  // =========================================================================
  // AVANZAR
  // =========================================================================
  // Lo que hay que preparar al llegar a un paso. Un caso reparte sus caras y sus testigos
  function prepare(state, rec, step) {
    if (step.do !== 'caso') return;
    const not = ensure(state).list.map((r) => r.who.id); // Quien te está contando algo no hace además de testigo
    rec.data.c = IC.Cases.build(state, { face: step.yours ? state.face || IC.Face.random() : '', not });
  }

  function enter(state, rec, id, summary) {
    const q = ensure(state);
    if (rec.step) rec.path.push(rec.step);
    Object.assign(rec, { n: 0, dueV: 0, waitV: 0, retryV: 0, busyV: 0, v: vNow(state), used: [] });
    if (String(id).startsWith('fin:')) {
      rec.st = 'ready';
      rec.end = id.slice(4);
      const end = storyOf(rec.id).ends[rec.end];
      tell(state, rec, lines(end.say, q));
      IC.State.addLog(state, `Misión cumplida: ${storyOf(rec.id).title}. Tienes algo por recoger.`, 'success');
    } else {
      rec.st = 'on';
      rec.step = id;
      const step = stepDef(rec);
      if (step.mark) q.marks[step.mark] = true;
      (step.give || []).forEach((p) => prize(state, rec, p));
      if (step.do === 'wait') rec.waitV = vNow(state) + step.mins;
      prepare(state, rec, step);
      tell(state, rec, lines(step.say, q));
    }
    send(state, rec, summary, true);
  }

  // El favor ya está hecho: falta recoger lo prometido
  function favorDone(state, rec, summary) {
    rec.st = 'ready';
    rec.untilV = 0;
    tell(state, rec, favorOf(rec.id).fin);
    send(state, rec, summary, true);
  }
  function passStep(state, rec, summary) {
    if (rec.fav) favorDone(state, rec, summary);
    else enter(state, rec, stepDef(rec).next, summary);
  }

  // ¿Se ha cumplido ya lo que pide el paso sin que tengas que ir a ningún sitio?
  function reached(state, rec, step) {
    const v = vNow(state);
    if (step.do === 'heat') return state.heat <= maxHeat(rec, step);
    if (step.do === 'own') return IC.Breed.list(state).length > 0;
    if (step.do === 'tons') return (state.exports.tonsStock || 0) >= needOf(rec, step);
    if (step.do === 'wait') return v >= rec.waitV;
    return ['clients', 'sell', 'crop', 'jobs', 'lab', 'train', 'class', 'brew'].includes(step.do) && rec.n >= needOf(rec, step) - 0.001;
  }

  // Lo que pasa en el resto del juego: ventas, cosechas, encargos y lotes
  // sale { g, night } · crop { strainId, tier } · job {} · lab {}
  function on(state, type, d) {
    if (!state.quests || !Array.isArray(state.quests.list)) return;
    const v = vNow(state);
    state.quests.list.forEach((rec) => {
      if (rec.st !== 'on' || !valid(rec)) return;
      const step = stepDef(rec);
      let add = 0;
      if (type === 'sale' && step.do === 'clients') add = 1;
      else if (type === 'sale' && step.do === 'sell' && (!step.night || isNight(v))) add = d.g || 0;
      else if (type === 'job' && step.do === 'jobs') add = 1;
      else if (['lab', 'train', 'class', 'brew'].includes(type) && step.do === type) add = 1;
      else if (type === 'crop' && step.do === 'crop' && (!step.strain || d.strainId === step.strain)) {
        if (d.tier >= (step.tier || 0)) add = 1;
        else if (step.miss) {
          tell(state, rec, step.miss);
          prize(state, rec, ['seed', step.strain, 1]);
          send(state, rec, null, true);
        }
      }
      if (add) rec.n = Math.min(needOf(rec, step), tenth(rec.n + add));
    });
  }

  // =========================================================================
  // LO QUE TE LLEVAS
  // =========================================================================
  const byEra = (state, x) => (Array.isArray(x) ? x[Math.min(state.era, x.length - 1)] : x);
  function dearSeed() {
    const all = Object.keys(IC.Catalog.WEED_STRAINS).filter((id) => !IC.Breed.isMade(id));
    return pick(all.sort((a, b) => IC.Catalog.getSeedPrice(b) - IC.Catalog.getSeedPrice(a)).slice(0, 8));
  }
  const cashIn = (state, n) => (state.era > 0 ? IC.Books.move(state, 'otros', n) : void (state.cash += n));

  // Da un premio y devuelve cómo contarlo: { text, tone }
  function prize(state, rec, [kind, a, b]) {
    const good = (text) => ({ text, tone: 'good' });
    const contacts = state.phone.contacts || [];
    switch (kind) {
      case 'cash': {
        const n = byEra(state, a);
        if (!n) return null;
        cashIn(state, n);
        return good(`+${money(n)} €`);
      }
      case 'respect':
        state.respect += a;
        return good(`+${a} de respeto`);
      case 'heat': {
        const was = state.heat;
        state.heat = clamp(state.heat + a, 0, 100);
        const n = Math.round(state.heat - was);
        return n ? { text: `${n > 0 ? '+' : '−'}${Math.abs(n)} % de calor`, tone: n > 0 ? 'bad' : 'good' } : null;
      }
      case 'contact': {
        const names = [];
        for (let i = 0; i < a; i++) {
          const c = IC.Road.addFriend(state, `De parte de ${rec.who.name}`);
          if (c) names.push(c.name);
        }
        return names.length ? good(`Te presenta a ${names.join(' y a ')}`) : null;
      }
      case 'clients':
        contacts.forEach((c) => (c.trust = clamp((c.trust || 0) + a, 0, 100)));
        return good('Tus clientes se fían más de ti');
      case 'giver': {
        const c = contacts.find((x) => x.id === rec.who.id);
        if (c) c.trust = clamp((c.trust || 0) + a, 0, 100);
        return c ? good(`${IC.State.firstName(rec.who.name)} se fía más de ti`) : null;
      }
      case 'dealer': {
        const rel = state.street.employers[rec.who.id];
        if (!rel) return null;
        rel.trust = clamp((rel.trust || 0) + a, 0, 100);
        return good(`${rec.who.name} se fía más de ti`);
      }
      case 'perk':
        ensure(state).perks[a] = { v: vNow(state), day: Math.floor(vNow(state) / DAY) };
        return null; // Se enseña aparte, con su nombre
      case 'seed': {
        const id = a === 'cara' ? dearSeed() : a;
        state.grow.seeds[id] = (state.grow.seeds[id] || 0) + b;
        return good(`${plural(b, 'semilla', 'semillas')} de ${strainName(id)}`);
      }
      case 'robo': {
        const x = IC.Gun.rob(state, rec.data.saved, ensure(state).marks.seguro_mitad);
        rec.data.robo = x.text;
        if (x.cash) cashIn(state, -x.cash);
        IC.State.addLog(state, `Era una trampa: te roban ${x.text || 'poca cosa'}.`, 'danger');
        IC.Tell.say(state, 'atraco', { item: x.text || 'poca cosa' });
        return null;
      }
      case 'gun':
        IC.Gun.give(state);
        return good('Una pistola vieja, en el cajón');
      case 'fert':
        state.grow.supplies.fert_green = (state.grow.supplies.fert_green || 0) + a;
        return good(plural(a, 'abono completo', 'abonos completos'));
      case 'gift': {
        const stock = ((state.street.employers[rec.who.id] || {}).stock || []).map((s) => s.strainId).filter((id) => strainOf(id));
        const id = pick(stock.length ? stock : ['og_kush', 'white_widow', 'amnesia_haze'].filter(strainOf));
        IC.State.addInventoryLot(state, id, a, b, 'bags', { force: true });
        return good(`${b} g de ${strainName(id)}, de la buena`);
      }
      case 'rounds': {
        let n = 0;
        for (let i = 0; i < a; i++) if (IC.Police.learnRandom(state)) n++;
        return good(n ? `Sabes a qué hora ${n === 1 ? 'pasa otra patrulla' : `pasan otras ${n} patrullas`}` : 'Ya sabías todas las rondas');
      }
      case 'faction':
        IC.Actions.adjustFaction(state, a, b);
        return { text: `${b > 0 ? '+' : '−'}${Math.abs(b)} con ${IC.Catalog.FACTIONS[a].name}`, tone: b > 0 ? 'good' : 'bad' };
      case 'crew':
        if (!(state.henchmen || []).length) return null;
        state.henchmen.forEach((h) => (h.loyalty = clamp((h.loyalty || 0) + a, 0, 100)));
        return a > 0 ? good('Tu gente está más contenta') : { text: 'Tu gente está menos contenta', tone: 'bad' };
      case 'fame': {
        const r = state.genes && state.genes.made && state.genes.made[rec.data.strainId];
        if (!r) return null;
        r.fame = clamp((r.fame || 0) + a, 0, 100);
        IC.Breed.register(state);
        return good(`Se habla más de ${r.name}`);
      }
      case 'mat':
        IC.Lab.ensure(state).mat.base += a;
        return good(plural(a, 'caja de material', 'cajas de material'));
      case 'tons':
        state.exports.tonsStock = Number(((state.exports.tonsStock || 0) + a).toFixed(2));
        return good(`${a} t para exportar`);
      default:
        return null;
    }
  }

  // Cómo se anuncia un premio antes de tenerlo (los favores lo dicen de entrada)
  function promise(state, rec, [kind, a, b]) {
    const text = {
      cash: () => (byEra(state, a) ? `${money(byEra(state, a))} €` : ''), respect: () => `+${a} de respeto`, contact: () => plural(a, 'contacto nuevo', 'contactos nuevos'),
      giver: () => 'más confianza', dealer: () => 'más confianza', seed: () => (a === 'cara' ? `${b === 1 ? 'una semilla' : `${b} semillas`} de las caras` : ''),
      fert: () => plural(a, 'abono', 'abonos'), gift: () => `${b} g de la buena`, rounds: () => 'las horas de la patrulla', faction: () => `${IC.Catalog.FACTIONS[a].name} contentos`,
      crew: () => 'tu gente, más contenta', heat: () => (a < 0 ? 'menos calor' : ''), clients: () => 'más confianza de tus clientes', mat: () => plural(a, 'caja de material', 'cajas de material'),
    }[kind];
    return text ? text() : '';
  }

  function claim(state, uid) {
    const q = ensure(state);
    const rec = recOf(state, uid);
    if (!rec || rec.st !== 'ready') return fail('Eso ya lo has recogido.');
    const def = defOf(rec);
    const end = rec.fav ? { say: def.fin, note: '', prize: def.prize, mood: 'happy' } : def.ends[rec.end];
    const got = end.prize.map((p) => prize(state, rec, p)).filter(Boolean);
    if (rec.data.pay) got.unshift({ text: `${money(rec.data.pay)} € por lo que le llevaste`, tone: '' });
    const perkId = (end.prize.find((p) => p[0] === 'perk') || [])[1] || '';
    const cash = end.prize.reduce((n, p) => n + (p[0] === 'cash' ? byEra(state, p[1]) : 0), 0);
    IC.Tell.say(state, 'mision', { item: def.title, cash });
    const v = vNow(state);
    rec.st = 'gone';
    send(state, rec, null, false);
    q.list = q.list.filter((r) => r !== rec);
    if (rec.fav) {
      q.favs = (q.favs || 0) + 1;
      q.favV = v + rnd(FAVOR_GAP);
    } else {
      q.done.push({ id: rec.id, end: rec.end, v });
      q.nextV = v + rnd(GAP);
    }
    IC.State.addLog(state, `${def.title}: ${got.map((g) => g.text).join(', ') || 'hecho'}${perkId ? `. ${D.PERKS[perkId].title}` : ''}.`, 'success');
    const eraUp = IC.Actions.checkEraAdvancement ? IC.Actions.checkEraAdvancement(state, IC.State.nowSec()) : null;
    IC.State.saveState(state);
    return ok('', { eraUp, quest: { mode: 'end', title: def.title, fav: rec.fav, who: rec.who, mood: end.mood || 'happy', lines: saidIn(rec), got, perk: perkId ? perkView(state, perkId) : null, seen: seenIn(rec) } });
  }
  // Lo último que te ha dicho, y la cara de quien ha sido si había que averiguarlo
  const saidIn = (rec) => rec.log.slice(rec.mark).filter((l) => l.from === 'client').map((l) => l.text);
  const seenIn = (rec) => (rec.data.c && rec.data.c.ok ? { name: rec.data.quien, face: rec.data.c.f[rec.data.c.w] } : null);

  function perkView(state, id) {
    const p = D.PERKS[id];
    const n = p.daily ? byEra(state, p.daily) : 0;
    return { id, title: p.title, text: p.text, who: { id: p.who, name: D.PEOPLE[p.who].name }, daily: n };
  }

  // =========================================================================
  // CUÁNDO ESCRIBEN
  // =========================================================================
  function whoFor(state, f) {
    const people = (id) => ({ id, name: D.PEOPLE[id].name, tag: D.PEOPLE[id].tag });
    if (f.giver === 'proveedor') {
      const all = IC.Supplier.list(state).filter((e) => {
        const rel = state.street.employers[e.id];
        return rel && IC.Supplier.known(state, e.id) && !rel.meet && (rel.deals || 0) > 0 && !IC.Road.closed(state, e.id) && !rel.debtOverdueNotified && state.respect >= e.minRespect;
      });
      const e = all.length ? pick(all) : null;
      return e ? { who: { id: e.id, name: e.dealerName, tag: 'Proveedor' } } : null;
    }
    if (f.giver === 'cliente') {
      const v = vNow(state);
      const all = (state.phone.contacts || []).filter(
        (c) => (c.deals || 0) >= 1 && (c.trust || 0) >= 30 && !c.ghosted && !c.blockedByPlayer && !(c.owedToYou > 0) && !(c.stood && c.stood.n) && c.locationId !== 'piso' && IC.Catalog.STREET_LOCATIONS[c.locationId] && IC.People.isAwake(c, v) && !IC.People.isAway(state, c, v) && !state.phone.messages.some((m) => m.contactId === c.id && ['unread', 'accepted'].includes(m.status))
      );
      const c = all.length ? pick(all) : null;
      return c ? { who: { id: c.id, name: c.name, tag: c.relation }, zone: c.locationId } : null;
    }
    // Quien da trabajos del submundo solo te pide favores si ya os conocéis
    if (['beto_desguace', 'vero_quimica', 'sandro_guante'].includes(f.giver) && !(state.phone.underworldContacts || []).some((u) => u.id === f.giver)) return null;
    return { who: people(f.giver) };
  }

  function open(state, def, fav, more, summary) {
    const q = ensure(state);
    const v = vNow(state);
    const p = D.PEOPLE[def.who];
    const rec = Object.assign(
      { uid: `q${++q.n}_${v}`, id: def.id, fav, st: 'offer', step: '', path: [], n: 0, v, untilV: v + DAY, dueV: 0, waitV: 0, retryV: 0, busyV: 0, who: p ? { id: def.who, name: p.name, tag: p.tag } : null, data: {}, log: [], wait: true, used: [], mark: 0, end: '' },
      more
    );
    q.list.push(rec);
    tell(state, rec, lines(def.hola, q));
    send(state, rec, summary, true);
    return rec;
  }

  const fitsState = (state, q, d) => d.era.includes(state.era) && (!d.when || d.when(state, q));
  function nextStory(state) {
    const q = ensure(state);
    return D.STORIES.find((s) => fitsState(state, q, s) && state.respect >= s.respect && !isDone(state, s.id) && !q.list.some((r) => !r.fav && r.id === s.id) && (!s.after || isDone(state, s.after)));
  }
  function nextFavor(state) {
    const q = ensure(state);
    const fresh = D.FAVORS.filter((f) => fitsState(state, q, f) && !q.last.includes(f.id));
    const found = [];
    fresh.forEach((f) => {
      const g = whoFor(state, f);
      // Quien ya te está contando una historia no te pide además un favor
      if (g && !q.list.some((r) => r.who.id === g.who.id)) found.push(Object.assign({ f }, g));
    });
    return found.length ? pick(found) : null;
  }
  const SCALE = [1, 1, 2, 4];
  function startFavor(state, x, summary) {
    const q = ensure(state);
    const { f } = x;
    const data = {};
    if (f.n) data.n = f.big ? Math.round((pick(f.n) * SCALE[state.era]) / 10) * 10 : pick(f.n);
    if (f.max) data.max = f.max(state);
    if (x.zone) data.zone = x.zone;
    q.last = q.last.concat(f.id).slice(-3);
    return open(state, Object.assign({}, f, { who: '' }), true, { who: x.who, data }, summary);
  }

  // Mientras alguien importante espera respuesta no se junta otra cosa
  function busyDay(state, summary) {
    if (summary && summary.newPhoneMsg) return true;
    const b = state.era === 0 && state.road && state.road.boss;
    if (b && (b.issue || b.meetV)) return true;
    return !!state.op || !!state.policeStop || (state.street.jailUntilV || 0) > vNow(state);
  }

  function tick(state, quiet, summary) {
    const q = ensure(state);
    if (inTutorial(state) || !state.phone) return;
    const v = vNow(state);
    if (!q.nextV) q.nextV = v + rnd([35, 80]);
    if (!q.favV) q.favV = v + rnd([1300, 1900]);
    daily(state, q, v);
    if (quiet) return;

    // Lo que se ha cumplido solo: contesta al ratito, no en el mismo segundo
    q.list.slice().forEach((rec) => {
      if (rec.st === 'on') {
        const step = stepDef(rec);
        if (reached(state, rec, step)) {
          if (!rec.dueV) rec.dueV = Math.max(v + 4 + Math.floor(Math.random() * 8), rec.v + 15);
          else if (v >= rec.dueV) passStep(state, rec, summary);
        } else if (rec.dueV) rec.dueV = 0;
      }
      if (rec.untilV && v >= rec.untilV && (rec.st === 'offer' || (rec.fav && rec.st === 'on' && !rec.dueV))) lapse(state, rec, summary);
    });

    const hour = (v % DAY) / 60;
    if (hour < AWAKE[0] || hour >= AWAKE[1]) {
      // Si le tocaba de madrugada, que no escriban todos a las nueve en punto
      const nine = Math.floor(v / DAY + (hour < AWAKE[0] ? 0 : 1)) * DAY + AWAKE[0] * 60;
      ['nextV', 'favV'].forEach((k) => {
        if (q[k] <= v) q[k] = nine + rnd([10, 210]);
      });
      return;
    }
    if (busyDay(state, summary)) return;
    if (v >= q.nextV && !waiting(state, v)) {
      const def = nextStory(state);
      if (def) {
        open(state, def, false, null, summary);
        if (q.favV < v + 180) q.favV = v + rnd([180, 400]); // Que no escriban los dos a la vez
        return;
      }
      q.nextV = v + 60;
    }
    if (v >= q.favV && !favor(state)) {
      const x = nextFavor(state);
      if (x) {
        startFavor(state, x, summary);
        if (q.nextV < v + 120) q.nextV = v + rnd([120, 240]);
      } else q.favV = v + 90;
    }
  }

  // Se acabó el plazo. Las historias se guardan; un favor se pierde
  function lapse(state, rec, summary) {
    const q = ensure(state);
    const v = vNow(state);
    if (!rec.fav) {
      rec.st = 'later';
      rec.untilV = 0;
      send(state, rec, null, false);
      q.nextV = v + rnd(GAP);
      return;
    }
    const f = favorOf(rec.id);
    if (rec.st === 'on') return void drop(state, rec, f.tarde, `Se te ha pasado el plazo: ${f.title}.`, summary);
    rec.st = 'gone';
    send(state, rec, null, false);
    q.list = q.list.filter((r) => r !== rec);
    q.favV = v + rnd(FAVOR_GAP);
  }
  // Un favor que ya no tiene arreglo
  function drop(state, rec, text, log, summary) {
    const q = ensure(state);
    rec.st = 'gone';
    tell(state, rec, text);
    cool(state, rec, -4);
    IC.State.addLog(state, log, 'warning');
    send(state, rec, summary, true);
    q.list = q.list.filter((r) => r !== rec);
    q.favV = vNow(state) + rnd(FAVOR_GAP);
  }
  function cool(state, rec, n) {
    const c = (state.phone.contacts || []).find((x) => x.id === rec.who.id) || state.street.employers[rec.who.id];
    if (c) c.trust = clamp((c.trust || 0) + n, 0, 100);
  }

  // Lo que cae cada mañana por lo que ya has hecho
  function daily(state, q, v) {
    const day = Math.floor((v - 9 * 60) / DAY);
    let sum = 0;
    Object.keys(q.perks).forEach((id) => {
      const p = D.PERKS[id];
      const mine = q.perks[id];
      if (!p) return void delete q.perks[id];
      const from = typeof mine.day === 'number' ? mine.day : day;
      if (day <= from) return;
      if (p.daily) {
        sum += byEra(state, p.daily) * Math.min(3, day - from);
        mine.day = day;
      } else if (id === 'semillas' && day >= from + 7) {
        mine.day = day;
        const seed = Math.random() < 0.4 ? 'afghan' : dearSeed();
        state.grow.seeds[seed] = (state.grow.seeds[seed] || 0) + 1;
        IC.State.addLog(state, `Ramiro te ha dejado en el buzón una semilla de ${strainName(seed)}.`, 'success');
      } else if (id === 'campo' && day >= from + 7) {
        mine.day = day;
        const g = byEra(state, p.weekly);
        const strain = pick(['afghan', 'thai', 'mexican_sativa', 'colombian_gold', 'northern_lights'].filter(strainOf));
        if (g && strain) {
          IC.State.addInventoryLot(state, strain, 'buena', g, 'packed', { force: true, home: true });
          IC.State.addLog(state, `Llega el saco de Villaseca: ${g} g de ${strainName(strain)}. Y dos pepinos.`, 'success');
        }
      } else if (id === 'buzon' && day >= from + 5) {
        mine.day = day;
        const c = IC.Road.addFriend(state, 'De parte de Dolores, la cartera');
        if (c) IC.State.addLog(state, `Dolores le ha dado tu número a ${c.name}.`, 'success');
      } else if (id === 'cenas') {
        mine.day = day;
        (state.henchmen || []).forEach((h) => (h.loyalty = Math.max(h.loyalty || 0, Math.min(85, (h.loyalty || 0) + 1))));
      } else if (id === 'mostrador') {
        mine.day = day;
        const seen = state.era === 0 ? IC.Police.learnRandom(state) : '';
        if (seen) IC.State.addLog(state, `Desde el estanco. ${seen}`, 'info');
      }
    });
    if (!sum) return;
    cashIn(state, sum);
    IC.State.addLog(state, `Te llega tu parte de ${Object.keys(q.perks).filter((id) => D.PERKS[id].daily).map((id) => ({ billar: 'el billar', cuentas: 'lo que cobra Don Ginés', perfume: 'el perfume', helados: 'los helados' }[id])).join(', ')}: +${money(sum)} €.`, 'success');
  }

  // =========================================================================
  // LO QUE HACES TÚ
  // =========================================================================
  function optionsOf(state, rec) {
    const q = ensure(state);
    if (rec.st === 'offer') {
      if (rec.fav) {
        const f = favorOf(rec.id);
        return [{ id: 'si', label: f.si }, { id: 'no', label: f.no }];
      }
      return storyOf(rec.id).opts.filter((x) => !rec.used.includes(x.id));
    }
    const step = rec.st === 'on' ? stepDef(rec) : null;
    if (!step || step.do !== 'ask') return [];
    return step.opts.filter((x) => !rec.used.includes(x.id) && (!x.if || x.if.some((m) => q.marks[m])));
  }
  const chanceOf = (state, x) => clamp(x.base + (IC.State.getEffectiveStats(state)[x.stat] - (state.era > 0 ? 5 : 3)) * 0.07, 0.08, 0.95);

  function answer(state, uid, choice) {
    const q = ensure(state);
    const rec = recOf(state, uid);
    if (!rec || !['offer', 'on'].includes(rec.st)) return fail('Esa conversación ya está cerrada.');
    const x = optionsOf(state, rec).find((o) => o.id === choice);
    if (!x) return fail('Eso ya no se lo puedes contestar.');
    if (x.cost && state.cash < x.cost) return fail(`Necesitas ${money(x.cost)} €.`);
    const v = vNow(state);
    write(state, rec, 'me', x.label);

    if (rec.st === 'offer') {
      if (choice === 'mas') {
        rec.used.push('mas');
        tell(state, rec, x.say);
        send(state, rec, null, true);
        IC.State.saveState(state);
        return ok('', { cost: 0 });
      }
      if (choice === 'no') {
        tell(state, rec, rec.fav ? favorOf(rec.id).pasa : x.say);
        if (rec.fav) {
          rec.st = 'gone';
          send(state, rec, null, true);
          q.list = q.list.filter((r) => r !== rec);
          q.favV = v + rnd(FAVOR_GAP);
        } else {
          rec.st = 'later';
          rec.untilV = 0;
          send(state, rec, null, true);
          q.nextV = v + rnd(GAP);
        }
        IC.State.saveState(state);
        return ok('', { cost: 0 });
      }
      if (rec.fav) {
        const f = favorOf(rec.id);
        rec.st = 'on';
        rec.v = v;
        rec.n = 0;
        rec.untilV = v + Math.round(f.days * DAY);
        prepare(state, rec, f.step);
        tell(state, rec, f.vale);
        send(state, rec, null, true);
      } else {
        rec.untilV = 0;
        enter(state, rec, 'start', null);
      }
      IC.State.saveState(state);
      return ok('', { cost: 0, started: true });
    }

    // Una pregunta en mitad de la historia: contesta y sigue esperando
    if (!x.go) {
      rec.used.push(x.id);
      tell(state, rec, x.say);
      send(state, rec, null, true);
      IC.State.saveState(state);
      return ok('', { cost: 0 });
    }

    // Una decisión
    if (x.cost) {
      cashIn(state, -x.cost);
      IC.Tell.say(state, 'pongo', { item: defOf(rec).title, cash: x.cost });
    }
    if (x.stat) {
      const won = Math.random() < chanceOf(state, x);
      IC.Skills.practice(state, x.stat, won ? 0.3 : 0.15);
      if (!won) {
        rec.used.push(x.id);
        tell(state, rec, x.bad);
        send(state, rec, null, true);
        IC.State.saveState(state);
        return ok('', { cost: 0, missed: true });
      }
    }
    if (x.mark) q.marks[x.mark] = true;
    if (x.moral) state.moral = clamp((state.moral || 0) + x.moral, -100, 100);
    enter(state, rec, x.go, null);
    IC.State.saveState(state);
    return ok('', { cost: x.cost || 0 });
  }

  // Un caso: preguntar a quien vio algo (ask:n), descartar una cara (out:n) o decir quién ha sido (ha:n)
  function inquire(state, rec, step, k) {
    const c = rec.data.c;
    const [what, raw] = k.split(':');
    const i = Number(raw);
    const talk = { quest: { mode: 'talk', uid: rec.uid } };
    if (!c) return fail('Eso ya no está pendiente.');
    if (what === 'out') {
      if (!IC.Cases.cross(c, i)) return fail('A esa persona ya la has descartado.');
      IC.State.saveState(state);
      return ok('');
    }
    if (what === 'ask') {
      const w = c.t[i];
      if (!w || c.got.includes(i)) return fail('Eso ya te lo han contado.');
      const lock = lockWith(state, rec, w);
      if (lock.why) return fail(`${lock.why}.`);
      if (w.cost) cashIn(state, -w.cost);
      c.got.push(i);
      IC.State.spend(state, 5);
      IC.State.addLog(state, `${w.name}, sobre quien buscas: ${w.short}.`, 'info');
      // «con el camarero», pero «con El Pipas»
      IC.Tell.say(state, 'pista', { item: w.name.replace(/^(?:El|La) (?=[a-zñáéíóú])/, (t) => t.toLowerCase()), room: w.short });
      IC.State.saveState(state);
      return ok('', talk);
    }
    if (what !== 'ha') return fail('Eso no se hace así.');
    const left = IC.Cases.left(c);
    if (!c.got.length) return fail('Primero, pregunta a quien vio algo.');
    if (left.length !== 1 || left[0] !== i) return fail('Primero, descarta a los demás.');
    if (IC.Cases.accuse(c, i)) {
      rec.data.quien = c.n[i];
      IC.Tell.say(state, 'quienfue', { item: c.n[i] });
      passStep(state, rec, null);
      IC.State.spend(state, 10);
      IC.State.saveState(state);
      return ok('', talk);
    }
    // No era. A la segunda, se acabó
    rec.data.mal = c.n[i];
    const over = c.no.length >= TRIES;
    IC.Tell.say(state, over ? 'sinsaber' : 'noera', { item: c.n[i] });
    if (!over) {
      tell(state, rec, step.mal);
      send(state, rec, null, true);
    } else if (rec.fav) {
      const f = favorOf(rec.id);
      drop(state, rec, f.falla, `No has dado con quien era: ${f.title}.`, null);
      IC.State.saveState(state);
      return ok('', { quest: { mode: 'end', title: f.title, fav: true, who: rec.who, mood: 'angry', lines: saidIn(rec), got: [], perk: null, seen: null } });
    } else enter(state, rec, step.miss, null);
    IC.State.saveState(state);
    return ok('', talk);
  }

  // Hacer lo que toca: hablar, entregar o empezar la escena. k = qué le das, si puedes elegir
  function act(state, uid, k) {
    const rec = recOf(state, uid);
    if (!rec || rec.st !== 'on') return fail('Eso ya no está pendiente.');
    const step = stepDef(rec);
    if (step.do === 'caso') return inquire(state, rec, step, String(k || ''));
    if (!['go', 'bring', 'scene'].includes(step.do)) return fail('Eso no se hace así.');
    const lock = lockOf(state, rec, step);
    if (lock.why) return fail(`${lock.why}.`);
    if (step.do === 'scene') return startScene(state, rec, step);
    if (step.do === 'bring') {
      const all = goodsFor(state, rec, step);
      const g = all.find((x) => x.k === k) || (all.length === 1 ? all[0] : null);
      if (!g) return fail('Elige cuál le das.');
      if (!g.parts.every((p) => IC.Stash.lots(state, placeOf(state)).some((l) => l.strainId === p.strainId && l.qualityId === p.qualityId && l.grams >= p.g))) return fail('Ya no te queda bastante.');
      g.parts.forEach((p) => IC.Stash.take(state, p.strainId, p.qualityId, p.g, placeOf(state)));
      if (step.own) rec.data.strainId = g.parts[0].strainId;
      if (g.pay) {
        cashIn(state, g.pay);
        if (rec.fav) rec.data.pay = g.pay;
        IC.State.addLog(state, `${rec.who.name} te paga ${money(g.pay)} € por ${needOf(rec, step)} g.`, 'success');
        IC.Tell.say(state, 'llevo', { who: rec.who.name, grams: needOf(rec, step), cash: g.pay });
      }
      passStep(state, rec, null);
      IC.State.spend(state, 5);
      IC.State.saveState(state);
      return ok('', { gained: g.pay, quest: { mode: 'talk', uid } });
    }
    passStep(state, rec, null);
    IC.State.spend(state, 15);
    IC.State.saveState(state);
    return ok('', { quest: { mode: 'talk', uid } });
  }

  // Dejarla para luego sin perder nada, y volver a ella cuando quieras
  function shelve(state, uid) {
    const q = ensure(state);
    const rec = recOf(state, uid);
    if (!rec || rec.fav || !['offer', 'on'].includes(rec.st)) return fail('Eso no se puede dejar para luego.');
    if (rec.busyV > vNow(state)) return fail('Primero acaba lo que has empezado.');
    rec.st = 'later';
    rec.untilV = 0;
    send(state, rec, null, false);
    q.nextV = Math.max(q.nextV, vNow(state) + rnd([240, 480]));
    IC.State.saveState(state);
    return ok('Guardada. Puedes retomarla cuando quieras.');
  }
  function resume(state, uid) {
    const rec = recOf(state, uid);
    if (!rec || rec.st !== 'later') return fail('Esa ya no está guardada.');
    const cur = current(state);
    if (cur) return fail(cur.st === 'ready' ? `Antes recoge lo de ${cur.who.name}.` : `Ya estás con «${defOf(cur).title}». Déjala para luego y podrás retomar esta.`);
    rec.st = rec.step ? 'on' : 'offer';
    rec.untilV = rec.step ? 0 : vNow(state) + DAY;
    rec.v = vNow(state);
    if (!rec.step) rec.used = rec.used.filter((x) => x === 'mas');
    write(state, rec, 'me', rec.step ? 'Sigo con lo nuestro.' : 'Hola. Me lo he pensado mejor.');
    tell(state, rec, rec.step ? 'Sabía que volverías.' : pick(['¡Hombre! Pues sigue todo igual. ¿Entonces?', 'Aquí sigo. Dime que sí.']));
    send(state, rec, null, true);
    IC.State.saveState(state);
    return ok('', { quest: { mode: 'talk', uid } });
  }

  // =========================================================================
  // LAS ESCENAS (se juegan en core/jobs.js, que pregunta aquí lo que cambia)
  // =========================================================================
  function startScene(state, rec, step) {
    const st = state.street;
    const v = vNow(state);
    const M = IC.JobsData.MOMENTS;
    const path = step.path.map((x) => (M[`ms_${x}`] ? `ms_${x}` : pick(IC.Jobs.twistsFor(state, [x])))).filter(Boolean);
    IC.Skills.leave(state);
    state.energy = clamp(state.energy - (step.energy || 0), 0, 100);
    st.watch = null;
    st.hidden = null;
    st.handoff = null;
    rec.busyV = v + 120; // Que no entren dos a la vez en la misma historia
    state.op = {
      id: `${rec.uid}_${v}`, key: rec.id, kind: 'quest', startV: v, step: 0, path, chase: false,
      pay: 0, loot: 0, tons: 0, alert: Math.round(clamp(4 + state.heat * 0.2, 0, 30)), goods: null, itemId: '', amount: 0, seen: [], hurt: false, help: step.help || 0,
      quest: { uid: rec.uid, id: rec.id, step: rec.step },
    };
    IC.State.addLog(state, `${storyOf(rec.id).title}: ${step.place}.`, 'info');
    IC.State.saveState(state);
    return ok('');
  }
  const sceneOf = (op) => ((storyOf(op.quest.id) || { steps: {} }).steps[op.quest.step]) || {};
  const passOf = (step) => (step.grades ? step.grades[0][0] : step.pass || PASS);
  function opDef(state, op) {
    const s = storyOf(op.quest.id);
    const step = sceneOf(op);
    return { title: s.title, place: step.place, zone: state.era > 0 ? '' : step.zone || '', art: step.art, heat: 4, respect: 0, giver: s.who, giverName: D.PEOPLE[s.who].name };
  }
  const secured = () => ({ money: 0, items: 0, text: '' });
  function opView(state, op) {
    const step = sceneOf(op);
    const pass = passOf(step);
    const pct = Math.round(clamp(op.loot, 0, 1) * 100);
    const won = op.loot >= pass - 0.005;
    // Un robo: no se gana nada, se salva
    if (step.saves) {
      return {
        steps: D.SCENE_STEPS[op.path.length], mark: pass, defense: true, goal: 'Lo que salves', have: pct ? `Salvas un ${pct} %` : 'De momento, nada',
        leave: 'Irte de aquí', help: '', risk: '', gain: (n) => `salvas un ${Math.round(n * 100)} % más`,
      };
    }
    return {
      steps: D.SCENE_STEPS[op.path.length] || D.SCENE_STEPS[3], mark: pass, defense: true,
      goal: step.grades ? `Con un ${Math.round(pass * 100)} % es tuyo` : `Con un ${Math.round(pass * 100)} % sale bien`,
      have: won ? `Lo tienes: ${pct} %` : pct > 0 ? `Llevas un ${pct} %` : 'Aún no has empezado',
      leave: 'Dejarlo por hoy',
      help: step.helpText ? `${step.helpText}: +${Math.round((step.help || 0) * 100)} % en todo.` : '',
      risk: 'Si te pillan, tendrás que volver otro día.',
      gain: (n) => (n > 0 ? `avanzas un ${Math.round(n * 100)} %` : `retrocedes un ${Math.round(-n * 100)} %`),
    };
  }
  function settle(state, op, how, end) {
    const s = storyOf(op.quest.id);
    const step = sceneOf(op);
    const rec = recOf(state, op.quest.uid);
    const v = vNow(state);
    const caught = how === 'caught' || how === 'surrender';
    const played = !caught && how !== 'left';
    // De un robo se sale siempre por el mismo sitio, aunque te vayas a mitad
    if (step.saves && rec) rec.data.saved = clamp(op.loot, 0, 1);
    const grade = step.grades && played ? step.grades.find(([n]) => op.loot >= n - 0.005) : null;
    const next = grade ? grade[1] : step.after ? step.after : played && !step.grades && op.loot >= passOf(step) - 0.005 ? step.next : '';
    end.giver = s.who;
    end.giverName = D.PEOPLE[s.who].name;
    end.quest = true;
    end.chips = [];
    end.bad = !next;
    if (!rec || rec.st !== 'on' || rec.step !== op.quest.step) {
      // Mientras tanto la ha acabado otra persona de la partida
      Object.assign(end, { heading: 'Ya estaba hecho', quote: 'Se te han adelantado, pero ha salido bien.', mood: 'neutral', bad: false });
      return;
    }
    rec.busyV = 0;
    if (next) {
      end.questUid = rec.uid;
      enter(state, rec, next, null);
      const said = rec.log.slice(rec.mark).map((l) => l.text);
      Object.assign(end, { heading: step.heading || (rec.st === 'ready' ? 'Hecho' : 'Ha salido bien'), quote: said[0] || '', mood: step.mood || 'happy' });
      if (step.saves) {
        end.bad = true;
        end.chips.push({ text: rec.data.robo ? `Se llevan ${rec.data.robo}` : 'Se van casi de vacío', tone: 'bad' });
      }
      if (rec.st === 'ready') end.chips.push({ text: 'Tienes algo por recoger', tone: 'good' });
      return;
    }
    rec.retryV = nextOpen(step.hours, v + (how === 'left' ? 120 : RETRY));
    end.heading = caught ? 'Te han pillado' : how === 'left' ? 'Lo dejas por hoy' : 'No ha salido';
    end.mood = caught ? 'angry' : 'neutral';
    if (how !== 'left') {
      tell(state, rec, step.lose);
      send(state, rec, null, true);
    }
    end.quote = how === 'left' ? 'Sin prisa. Cuando lo veas claro, aquí estoy.' : lines(step.lose)[0] || 'Otro día será.';
    if (step.fine && how === 'done') {
      const n = Math.min(Math.floor(state.cash), step.fine);
      if (n) cashIn(state, -n);
      if (n) end.chips.push({ text: `Pagas ${money(n)} €`, tone: 'bad' });
    }
    end.chips.push({ text: `Puedes repetir ${whenText(state, rec.retryV)}`, tone: '' });
  }

  // =========================================================================
  // LO QUE ENSEÑA LA PANTALLA
  // =========================================================================
  const ACT = { train: 'Practicar', class: 'Ir a clase', brew: 'Ir a tu mesa', go: 'Hablar', bring: 'Entregarlo', scene: 'Empezar' };
  function stepView(state, rec) {
    const step = rec.st === 'on' ? stepDef(rec) : null;
    if (!step) return null;
    const v = vNow(state);
    const need = needOf(rec, step);
    const zone = zoneOf(state, rec, step);
    const out = { do: step.do, task: fill(step.task, rec), zone, zoneName: zone ? zoneName(zone) : '', hours: hoursText(step.hours), open: openAt(step.hours, v), n: rec.n, need, unit: '', bar: null, note: '', act: null, goods: [] };
    if (['clients', 'sell', 'crop', 'jobs', 'lab', 'train', 'class', 'brew'].includes(step.do)) {
      const g = step.do === 'sell';
      out.bar = { p: clamp(rec.n / need, 0, 1), text: g ? `${String(rec.n).replace('.', ',')} de ${need} g` : `${rec.n} de ${need}` };
      if (step.night && !isNight(v)) out.note = 'Solo cuenta de noche, de 21:00 a 6:00.';
    } else if (step.do === 'heat') {
      const max = maxHeat(rec, step);
      out.bar = { p: state.heat <= max ? 1 : clamp(max / Math.max(1, state.heat), 0, 1), text: `Calor: ${Math.round(state.heat)} % (hace falta ${max} %)` };
    } else if (step.do === 'tons') {
      out.bar = { p: clamp((state.exports.tonsStock || 0) / need, 0, 1), text: `${String(Number((state.exports.tonsStock || 0).toFixed(1))).replace('.', ',')} de ${need} t` };
    } else if (step.do === 'wait') {
      const left = Math.max(0, rec.waitV - v);
      out.bar = { p: clamp(1 - left / step.mins, 0, 1), text: left ? `Estará a las ${IC.State.formatVirtualHM(rec.waitV)}` : 'Ya casi está' };
    } else if (step.do === 'own') out.note = 'Se hace en el Grow Shop: necesitas dos variedades distintas en semilla.';
    if (step.do === 'bring') {
      const have = Math.min(need, haveFor(state, rec, step));
      out.bar = { p: clamp(have / need, 0, 1), text: `${state.era > 0 ? 'Tienes' : 'Llevas'} ${have} de ${need} g` };
      out.goods = goodsFor(state, rec, step).map((x) => ({ k: x.k, label: x.label, quality: x.quality, pay: x.pay }));
    }
    if (step.do === 'caso' && rec.data.c) {
      const c = rec.data.c;
      const left = IC.Cases.left(c);
      out.bar = { p: c.got.length / c.t.length, text: `${c.got.length} de ${plural(c.t.length, 'pista', 'pistas')}` };
      out.caso = {
        faces: c.f.map((face, i) => ({ i, face, name: c.n[i], out: c.out.includes(i), no: c.no.includes(i) })),
        seen: c.t.map((w, i) => {
          const got = c.got.includes(i);
          const lock = got ? { why: '' } : lockWith(state, rec, w);
          const at = state.era > 0 ? '' : w.zone;
          return { i, who: { id: w.id, name: w.name }, got, say: got ? w.say : '', zone: at, zoneName: zoneName(at), hours: hoursText(w.hours), cost: w.cost, why: lock.why, away: lock.away || '', hour: !!lock.hour };
        }),
        one: left.length === 1 ? left[0] : -1,
        all: c.got.length === c.t.length,
        miss: c.no.length,
      };
    }
    if (ACT[step.do]) {
      const lock = lockOf(state, rec, step);
      out.act = { label: step.label || ACT[step.do], why: lock.why || '', away: lock.away || '', hour: !!lock.hour, energy: step.do === 'scene' ? step.energy || 0 : step.do === 'train' ? IC.Skills.energyOf(state, IC.Skills.ACTS.latas) : step.do === 'class' ? IC.Brew.CLASS_ENERGY : 0 };
    }
    if (reached(state, rec, step)) out.done = true;
    return out;
  }

  function view(state, uid) {
    const rec = recOf(state, uid);
    if (!rec) return null;
    const def = defOf(rec);
    const v = vNow(state);
    return {
      uid: rec.uid, id: rec.id, fav: rec.fav, st: rec.st, title: def.title, who: rec.who, wait: rec.wait,
      lines: saidIn(rec),
      seen: seenIn(rec),
      step: stepView(state, rec),
      opts: ['offer', 'on'].includes(rec.st)
        ? optionsOf(state, rec).map((x) => ({ id: x.id, label: x.label, hint: x.hint || '', cost: x.cost || 0, chance: x.stat ? chanceOf(state, x) : 0, stat: x.stat || '', why: x.cost && state.cash < x.cost ? `Necesitas ${money(x.cost)} €` : '' }))
        : [],
      left: rec.untilV && rec.st !== 'ready' ? Math.max(0, rec.untilV - v) : 0,
      prize: rec.fav ? def.prize.map((p) => promise(state, rec, p)).filter(Boolean) : [],
      parts: rec.step ? rec.path.length + 1 : 0,
    };
  }
  const all = (state) => ensure(state).list.map((r) => view(state, r.uid));

  // Las que ya has cerrado, de la más reciente a la más antigua
  const past = (state) =>
    ensure(state).done.slice().reverse().filter((d) => storyOf(d.id) && storyOf(d.id).ends[d.end]).map((d) => {
      const s = storyOf(d.id);
      return { id: d.id, title: s.title, who: { id: s.who, name: D.PEOPLE[s.who].name }, note: s.ends[d.end].note, day: IC.State.getVirtualDay(d.v) };
    });
  const perks = (state) => Object.keys(ensure(state).perks).filter((id) => D.PERKS[id]).map((id) => perkView(state, id));

  // Cambia cuando hay que volver a pintar
  function caseSign(state, rec) {
    const c = rec.data.c;
    return c ? [c.got.join(''), c.out.join(''), c.no.length, c.t.map((w, i) => (c.got.includes(i) ? '' : lockWith(state, rec, w).why)).join('/')].join('-') : '';
  }
  function signature(state) {
    const q = ensure(state);
    const v = vNow(state);
    return [
      q.list.map((r) => {
        const step = r.st === 'on' ? stepDef(r) : null;
        const lock = step && ACT[step.do] ? lockOf(state, r, step) : null;
        return [r.uid, r.st, r.step, r.n, r.log.length, r.used.length, lock ? lock.why : '', step && step.do === 'heat' ? Math.round(state.heat) : '', step && step.do === 'bring' ? haveFor(state, r, step) : '', step && step.do === 'caso' ? caseSign(state, r) : '', r.untilV ? Math.ceil((r.untilV - v) / 60) : ''].join(',');
      }).join(';'),
      q.done.length, Object.keys(q.perks).join(),
    ].join('|');
  }

  IC.Quests = {
    FORRO, ensure, tick, on, view, all, past, perks, perk, current, favor, answer, act, shelve, resume, claim, signature,
    opDef, secured, opView, settle, hoursText,
    _test: { open, startFavor, whoFor, nextStory, nextFavor, enter, storyOf, favorOf, recOf, passStep },
  };
})(window);
