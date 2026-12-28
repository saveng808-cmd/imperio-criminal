// Imperio Criminal — core/jobs.js
// Los encargos por momentos: entrada, algo que se tuerce y final. En cada uno eliges, y siempre puedes
// largarte con lo que ya llevas. Los textos están en data/jobs.js y la ventana en ui/jobs.js.
//
//   state.jobs = { day, list: [{ uid, key, pay, taken }], last }   los del día, compartidos en cooperativo
//   state.op   = el encargo que tienes entre manos (de cada jugador)
//     loot  = parte del pago que ya es tuya (1 = todo)     alert = lo que se ha notado (con 100 van a por ti)
//     path  = momentos que tocan, step = por cuál vas      chase = ahora mismo estás huyendo
//     war   = si es un golpe, un trato o una defensa en un barrio (core/war.js): { mode, d, f }
//     boss  = si es el encuentro con quien manda en el barrio (core/road.js): { mode, ally, who }
//     own   = si es algo que haces tú en vez de mandarlo (core/own.js): { kind, ... }
//     team  = si es tu puesto en un golpe en equipo (core/team.js): { uid, i, ... }
//     duo   = si lo hacéis entre dos jugadores (core/duo.js), y over = ya ha acabado y falta que lo veáis

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.JobsData;

  const PER_DAY = 3;
  const REFRESH_COST = 75;
  const DAY_START = 360; // Los encargos cambian a las 6:00
  const STEP_MINS = 12; // Lo que dura cada momento si el encargo no dice otra cosa
  const PATROL_ALERT = 22; // Lo que sube la alerta si te pilla una patrulla pasando
  const TOO_HOT = 70; // Con esta alerta ya no te quedas a por más

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const fail = (message) => ({ ok: false, message });
  const dayOf = (v) => Math.floor((v - DAY_START) / 1440);
  const placeOf = (def) => def.place || IC.Catalog.STREET_LOCATIONS[def.zone].name.split(' /')[0];
  const inTutorial = (state) => (state.tutorialStep || 0) < 3;
  const lotKey = (l) => `${l.strainId}|${l.qualityId}`;
  // En la segunda etapa todo se paga y se cobra más caro, y piden más nivel
  const scaleOf = (state) => (state.era > 0 ? 5 : 1);
  const needOf = (state) => (state.era > 0 ? 5 : 3);
  // Lo que pagan los encargos grandes en cada era: al montar la banda ganan más tus plantas y tu gente
  const ERA_PAY = { 1: 0.25, 2: 0.8, 3: 1.4 };

  // --- LOS ENCARGOS DEL DÍA ---
  function rollBoard(state, day, last) {
    const era = state.era > 0 ? 1 : 0;
    const all = Object.keys(D.JOBS).filter((k) => !D.JOBS[k].quick && !D.JOBS[k].errand && D.JOBS[k].era === era);
    const fresh = all.filter((k) => !last.includes(k));
    const pool = fresh.length >= PER_DAY ? fresh : all;
    const list = [];
    const take = (from) => {
      const key = pick(from.filter((k) => !list.some((j) => j.key === k)));
      if (!key) return;
      const respectBonus = era ? ERA_PAY[state.era] || 1 : 1 + Math.min(0.4, state.respect / 150);
      list.push({ uid: `enc_${day}_${key}_${Math.floor(Math.random() * 9999)}`, key, pay: Math.round((D.JOBS[key].pay * (0.9 + Math.random() * 0.25) * respectBonus) / 5) * 5, taken: false });
    };
    // Que siempre haya algo que hacer antes de que anochezca
    const byDay = pool.filter((k) => D.JOBS[k].hours[0] <= 16);
    if (byDay.length) take(byDay);
    while (list.length < Math.min(PER_DAY, pool.length)) take(pool);
    list.sort((a, b) => D.JOBS[a.key].hours[0] - D.JOBS[b.key].hours[0]);
    state.jobs = { day, era, list, last: list.map((j) => j.key) };
  }

  function ensure(state) {
    if (state.op === undefined) state.op = null;
    const day = dayOf(vNow(state));
    const j = state.jobs;
    if (!j || !Array.isArray(j.list) || j.day !== day || j.era !== (state.era > 0 ? 1 : 0) || j.list.some((x) => !D.JOBS[x.key])) rollBoard(state, day, (j && j.last) || []);
    return state.jobs;
  }

  function refreshBoard(state) {
    if (state.era === 0) return fail('El Tuerto reparte lo que hay. Mañana habrá más.');
    const cost = REFRESH_COST;
    if (state.cash < cost) return fail(`Necesitas ${IC.State.dots(cost)}€.`);
    state.cash -= cost;
    rollBoard(state, dayOf(vNow(state)), ensure(state).last);
    IC.State.saveState(state);
    return { ok: true, message: 'Tu gente trae otros encargos.' };
  }

  function find(state, id) {
    const item = ensure(state).list.find((j) => j.uid === id);
    if (item) return { id, kind: 'board', key: item.key, def: D.JOBS[item.key], item, pay: payFor(state, D.JOBS[item.key], item.pay) };
    if (D.JOBS[id] && D.JOBS[id].quick) return { id, kind: 'quick', key: id, def: D.JOBS[id] };
    const msg = state.phone.messages.find((m) => m.id === id && m.kind === 'side_errand');
    if (msg) {
      const key = D.JOBS[msg.errandId] ? msg.errandId : 'errand_desguace_lean';
      return { id, kind: 'errand', key, msg, def: Object.assign({ energy: msg.energyCost || 18, heat: msg.heatGain || 12, hours: [0, 24], title: msg.title, giver: msg.contactId, giverName: msg.sender }, D.JOBS[key]) };
    }
    return null;
  }

  // El garaje, la Astucia y el inspector suben lo que se cobra en los encargos grandes
  function payFor(state, def, base) {
    if (def.era === 0) return base;
    const eff = IC.State.getEffectiveStats(state);
    let mult = 1 + Math.max(0, eff.astucia - 4) * 0.04;
    if (def.category === 'ruta') mult += state.buildings.garaje * 0.08;
    if (state.police.inspectorUntil > IC.State.nowSec()) mult += 0.15;
    return Math.round((base * mult) / 5) * 5;
  }

  function stepMins(state, def) {
    let mult = 1;
    if (def.category === 'ruta') {
      const eff = IC.State.getEffectiveStats(state);
      mult = Math.max(0.35, 1 - state.buildings.garaje * 0.05 - Math.max(0, eff.conduccion - 5) * 0.02 - eff.routeSpeedBonus);
    }
    return Math.max(4, Math.round((def.mins || STEP_MINS) * mult));
  }

  // --- LA MERCANCÍA DE LA VENTA RÁPIDA ---
  // En casa eliges de todo lo que tienes; en la calle, solo de lo que llevas
  const stockOf = (state) => IC.Stash.lots(state, 'out');
  function saleOf(state, def, key) {
    const stock = stockOf(state).slice().sort((a, b) => IC.Catalog.getStreetPricePerGram(a.strainId, a.qualityId) - IC.Catalog.getStreetPricePerGram(b.strainId, b.qualityId));
    const total = stock.reduce((n, l) => n + l.grams, 0);
    const one = stock.find((l) => lotKey(l) === key && l.grams >= def.grams);
    const lots = [];
    let left = def.grams;
    (one ? [one] : stock).forEach((l) => {
      const grams = Math.min(left, l.grams);
      if (grams > 0) lots.push({ strainId: l.strainId, qualityId: l.qualityId, grams });
      left -= grams;
    });
    const value = lots.reduce((n, l) => n + l.grams * IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId), 0);
    return { ok: left <= 0, total, lots, key: one ? key : 'auto', pay: left <= 0 ? Math.max(def.grams, Math.round(value * def.mult)) : 0 };
  }

  // --- CUÁNDO Y DÓNDE ---
  function isOpen(def, v) {
    const h = (((v % 1440) + 1440) % 1440) / 60;
    return (h >= def.hours[0] && h < def.hours[1]) || h < def.hours[1] - 24;
  }
  // El tablón se renueva a las 6:00: ¿vuelve a abrir antes de eso?
  function opensToday(def, v) {
    const start = Math.floor(v / 1440) * 1440 + def.hours[0] * 60;
    return start >= v && dayOf(start) === dayOf(v);
  }
  const hoursText = (def) => (def.hours[1] - def.hours[0] >= 24 ? 'A cualquier hora' : `De ${hm(def.hours[0] * 60)} a ${hm(def.hours[1] * 60)}`);

  function trip(state, def) {
    const at = state.street.location;
    if (!def.zone || at === def.zone) return { mins: 0, energy: 0 };
    return { mins: IC.Actions.getTravelCostMins(state), energy: IC.Skills.travelEnergy(state.stats.fuerza, at === 'piso') };
  }

  // Todo lo que hace falta saber de un encargo antes de aceptarlo. why = por qué ahora no puedes. pair: haciéndolo entre dos
  function info(state, id, key, pair) {
    const f = find(state, id);
    if (!f) return null;
    const { def } = f;
    const v = vNow(state);
    const go = trip(state, def);
    const arriveV = v + go.mins;
    const energy = Math.round(def.energy * (pair ? IC.Duo.TIRED : 1)) + go.energy;
    const eff = IC.State.getEffectiveStats(state);
    const sale = f.kind === 'quick' ? saleOf(state, def, key) : null;
    const open = isOpen(def, arriveV);
    const mins = stepMins(state, def) * 3;
    const clash = def.zone && open && IC.Police.BEATS[def.zone] ? IC.Police.between(state, def.zone, arriveV, arriveV + mins).find((r) => r.known && r.startV <= arriveV + mins) || null : null;
    let why = '';
    if (state.op) why = 'Ya estás en mitad de un encargo';
    else if (inTutorial(state)) why = 'Primero haz tu primer pase';
    else if (IC.Police.blocked(state)) why = IC.Police.blocked(state);
    else if (state.injuredUntil > IC.State.nowSec()) why = 'Tienes una herida';
    else if (state.pendingEvent) why = 'Acaba antes lo que tienes a medias';
    else if (state.street.travelingTo) why = 'Vas de camino a otro sitio';
    else if (f.item && f.item.taken) why = 'Ya no está disponible';
    else if (f.msg && f.msg.status !== 'unread') why = 'Ya no está disponible';
    else if (!open) why = f.kind === 'board' && !opensToday(def, arriveV) ? 'Hoy ya no llegas' : `Desde las ${hm(def.hours[0] * 60)}`;
    else if (sale && !sale.ok) why = sale.total < def.grams && state.street.location !== 'piso' && IC.State.getTotalGrams(state) >= def.grams ? 'Te has dejado la hierba en casa' : `Necesitas ${def.grams} g`;
    else if (state.energy < energy) why = `Necesitas ${energy} de energía`;
    else if (def.stake && state.cash < def.stake) why = `Necesitas ${IC.State.dots(def.stake)} € para sentarte`;
    else if (f.msg && !IC.State.canFitContraband(state, f.msg.itemId, 'neutra', f.msg.amount)) why = `No te cabe ${IC.State.inStore(state)}`;
    return {
      id, kind: f.kind, key: f.key, def, item: f.item || null, msg: f.msg || null, sale,
      title: def.title, place: placeOf(def), zone: def.zone || '', hours: hoursText(def), open,
      pay: sale ? sale.pay : pair ? IC.Duo.payOf(f.pay || 0) : f.pay || 0, energy, mins: go.mins + mins, travel: go.mins, here: !go.mins,
      stats: def.stats.map((s) => ({ id: s, lvl: eff[s] })), clash, why,
    };
  }

  // Los del día que se pueden hacer donde estás, para enseñarlos en la escena
  function here(state, zone) {
    if (inTutorial(state) || state.op) return [];
    return ensure(state).list.filter((j) => !j.taken && D.JOBS[j.key].zone === zone).map((j) => info(state, j.uid)).filter((i) => i.open);
  }

  // Los imprevistos que pueden tocar. Con el patrullero comprado no hay controles
  function twistsFor(state, kinds) {
    const bribed = state.police.patrulleroUntil > IC.State.nowSec();
    return Object.keys(D.TWISTS).filter((t) => D.TWISTS[t].in.some((k) => (kinds || []).includes(k)) && !(bribed && t === 'control'));
  }

  // --- EMPEZAR ---
  // Ir hasta allí y ponerse a ello. También lo hace quien acompaña (core/duo.js)
  function arrive(state, def, energy) {
    const st = state.street;
    IC.Skills.leave(state);
    state.energy = clamp(state.energy - energy, 0, 100);
    if (def.zone && st.location !== def.zone) {
      IC.Police.onLeave(state);
      st.location = def.zone;
      IC.Skills.practice(state, 'conduccion', 0.04);
    }
    st.watch = null;
    st.hidden = null;
    st.handoff = null;
  }

  function begin(state, id, key, pair) {
    const i = info(state, id, key, pair);
    if (!i) return fail('Ese encargo ya no está.');
    if (i.why) return fail(`${i.why}.`);
    const { def } = i;
    const v0 = vNow(state);

    if (i.sale) i.sale.lots.forEach((l) => {
      IC.State.removeInventoryLot(state, l.strainId, l.qualityId, l.grams);
      IC.Market.sold(state, l.strainId, l.grams);
    });
    if (def.stake) state.cash -= def.stake;
    arrive(state, def, i.energy);
    IC.State.spend(state, i.travel);

    const twists = twistsFor(state, def.kinds);
    const path = [def.start];
    if (twists.length) path.push(pick(twists));
    path.push(def.end);
    if (def.greed) path.push(def.greed);

    state.op = {
      id, key: i.key, kind: i.kind, startV: v0, step: 0, path, chase: false,
      pay: i.pay, loot: 0, tons: 0,
      alert: Math.round(clamp(6 + state.heat * 0.25 + (i.msg ? 8 + ((i.msg.baseDanger || 0.34) - 0.28) * 60 : 0), 0, 45)),
      goods: i.sale ? i.sale.lots : null,
      itemId: i.msg ? i.msg.itemId : '', amount: i.msg ? i.msg.amount : 0,
      seen: [], hurt: false,
    };
    if (i.item) i.item.taken = true;
    if (i.msg) {
      i.msg.chatLog = i.msg.chatLog || [{ from: 'client', text: i.msg.text, vMin: i.msg.vMin || v0 }];
      i.msg.chatLog.push({ from: 'me', text: 'Voy para allá. Si se tuerce, no nos conocemos.', vMin: v0 });
      i.msg.status = 'accepted';
      state.phone.nextErrandAtV = v0 + 3 * 1440 + Math.floor(Math.random() * 1440);
      const uw = (state.phone.underworldContacts || []).find((x) => x.id === i.msg.contactId);
      if (uw) uw.cooldownUntilV = v0 + 4 * 1440 + Math.floor(Math.random() * 1440);
    }
    patrolPass(state, state.op, vNow(state), vNow(state) + stepMins(state, def));
    IC.State.addLog(state, `Empiezas un encargo: ${def.title}.`, 'info');
    if (!pair) IC.Tell.say(state, 'voy', { item: IC.Tell.title(def.title) });
    IC.State.saveState(state);
    return { ok: true, message: '' };
  }

  // --- LA PATRULLA TAMBIÉN PASA MIENTRAS TRABAJAS ---
  function patrolPass(state, op, fromV, toV) {
    const { zone } = defOf(state, op);
    if (!zone || !IC.Police.BEATS[zone] || inTutorial(state) || state.police.patrulleroUntil > IC.State.nowSec()) return null;
    const r = IC.Police.between(state, zone, fromV, toV).find((x) => x.startV <= toV && !op.seen.includes(x.key));
    if (!r) return null;
    op.seen.push(r.key);
    op.patrolUntilV = r.endV;
    op.alert = clamp(op.alert + PATROL_ALERT, 0, 100);
    IC.Police.learn(state, zone, r.idx);
    return { alert: PATROL_ALERT, known: r.known, from: hm(r.startV) };
  }

  // --- EL MOMENTO EN EL QUE ESTÁS ---
  function defOf(state, op) {
    if (ownerOf(op)) return ownerOf(op).opDef(state, op);
    const f = D.JOBS[op.key];
    if (!f.errand) return f;
    const msg = state.phone.messages.find((m) => m.id === op.id);
    return Object.assign({ title: msg ? msg.title : 'Un golpe', heat: msg ? msg.heatGain || 12 : 12, giver: msg ? msg.contactId : '', giverName: msg ? msg.sender : '' }, f);
  }
  // Los que no son encargos llevan sus propias cuentas
  const ownerOf = (op) => (op.war ? IC.War : op.boss ? IC.Road : op.quest ? IC.Quests : op.own ? IC.Own : op.team ? IC.Team : op.foe ? IC.Foe : null);
  const momentOf = (op) => (op.chase ? D.CHASE : D.MOMENTS[op.path[op.step]] || D.TWISTS[op.path[op.step]]);

  function chanceOf(state, op, opt) {
    const eff = IC.State.getEffectiveStats(state);
    const lame = op.hurt && (opt.stat === 'fuerza' || opt.stat === 'conduccion') ? 0.1 : 0;
    return clamp(opt.base + (eff[opt.stat] - needOf(state)) * 0.07 - (op.chase ? 0 : op.alert * 0.003 * IC.Gun.nerves(state)) - lame + (op.chase ? 0 : (op.help || 0) + IC.Gun.help(state, op)), 0.08, 0.95);
  }

  // Cómo se te da de entrada: lo mejor que puedes intentar en cada momento seguro del encargo, sin contar imprevistos
  function outlook(state, key) {
    const def = D.JOBS[key];
    const path = [def.start, def.end].filter((k) => D.MOMENTS[k]);
    const best = path.map((k, step) => Math.max(...D.MOMENTS[k].opts.filter((x) => !x.sure).map((x) => chanceOf(state, { key, kind: 'board', path, step, alert: 0, seen: [] }, x))));
    const real = best.filter(Number.isFinite);
    return real.length ? real.reduce((a, b) => a + b, 0) / real.length : 1;
  }

  // Las posibilidades de quien actúa con cada opción del momento, y su nivel. null si es segura
  function odds(state, op) {
    const eff = IC.State.getEffectiveStats(state);
    return momentOf(op).opts.map((x) => (x.sure ? null : { c: chanceOf(state, op, x), lvl: eff[x.stat] }));
  }

  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const amountText = (itemId, n) => {
    const it = IC.Catalog.CONTRABAND_CATALOG[itemId];
    return it ? `${it.unit === 'u' ? `${n} ${n === 1 ? 'ud' : 'uds'}` : IC.State.formatWeight(n)} de ${it.name}` : '';
  };
  // Lo que te llevarías ahora mismo si te fueras
  function secured(state, op, full) {
    if (ownerOf(op)) return ownerOf(op).secured(state, op);
    const loot = clamp(op.loot, 0, 1.9);
    if (op.kind !== 'errand') return { money: Math.round(op.pay * loot), items: 0, text: `${money(op.pay * loot)} €` };
    const items = loot > 0.05 ? Math.max(1, Math.round(op.amount * Math.min(1.5, loot))) : 0;
    const n = full ? Math.max(1, items) : items;
    return { money: 0, items: n, text: n ? amountText(op.itemId, n) : 'nada' };
  }

  // Lo que puede pasar con una opción, en pocas palabras. tone: good | bad | ''
  function effectsOf(state, op, e) {
    const k = scaleOf(state);
    const out = [];
    const add = (text, tone) => out.push({ text, tone: tone || '' });
    const sign = (n) => (n > 0 ? '+' : '−') + money(Math.abs(n));
    if (e.end) add({ escaped: 'escapas', caught: 'multa y calabozo', surrender: 'pierdes lo del encargo, pero la multa es menor' }[e.end], { escaped: 'good', caught: 'bad' }[e.end]);
    if (e.loot) {
      if (op.boss || op.quest || op.foe) add(ownerOf(op).opView(state, op).gain(e.loot), e.loot > 0 ? 'good' : 'bad');
      else if (op.war) add(op.war.mode === 'defensa' ? (e.loot > 0 ? `aguantáis un ${Math.round(e.loot * 100)} % más` : `cedéis un ${Math.round(-e.loot * 100)} %`) : `${sign(Math.round(op.pay * e.loot))} % de control${op.cash ? ` y ${IC.State.dots(sign(Math.round(op.cash * e.loot)))} €` : ''}`, e.loot > 0 ? 'good' : 'bad');
      else if (op.kind === 'errand') add(`${sign(Math.round(e.loot * 100))}% del botín`, e.loot > 0 ? 'good' : 'bad');
      else add(`${IC.State.dots(sign(Math.round(op.pay * e.loot)))} €`, e.loot > 0 ? 'good' : 'bad');
    }
    if (e.cash) add(`pagas ${money(-e.cash * k)} €`, 'bad');
    if (e.tons) add(`+${e.tons} t`, 'good');
    if (e.alert) add(`${sign(e.alert)} de alerta`, e.alert > 0 ? 'bad' : 'good');
    if (e.hurt) add('acabas con una herida', 'bad');
    if (e.mate && op.war && IC.War.readyGuards(state, op.war.d).length) add('se lleva un golpe uno de los tuyos', 'bad');
    if (e.rival && op.war) add(`${sign(e.rival)} con ${IC.Catalog.FACTIONS[op.war.f].name}`, e.rival > 0 ? 'good' : 'bad');
    if (e.heat) add(`${sign(e.heat)} de calor`, e.heat > 0 ? 'bad' : 'good');
    if (e.respect) add(`${sign(e.respect)} de respeto`, e.respect > 0 ? 'good' : 'bad');
    if (e.moral) add(`${sign(e.moral)} de moral`, e.moral > 0 ? 'good' : 'bad');
    Object.keys(e.factions || {}).forEach((f) => add(`${sign(e.factions[f])} con ${IC.Catalog.FACTIONS[f].name}`, e.factions[f] > 0 ? 'good' : 'bad'));
    if (e.energy) add(`${sign(e.energy)} de energía`);
    if (e.mins) add(`${e.mins} min más`);
    return out;
  }

  function view(state) {
    const op = state.op;
    if (!op || op.over) return null;
    const def = defOf(state, op);
    const m = momentOf(op);
    const eff = IC.State.getEffectiveStats(state);
    const k = scaleOf(state);
    const have = secured(state, op);
    const extra = ownerOf(op) ? ownerOf(op).opView(state, op) : null;
    if (extra) extra.help = [extra.help, IC.Gun.note(state, op)].filter(Boolean).join(' ');
    const carry = def.zone ? IC.Police.carriedGrams(state) : 0;
    const boss = op.war && m.who ? IC.War.personOf(op, m.who) : op.own && m.who === IC.Own.YO ? IC.Own.personOf(op) : op.foe && m.who === 'foe_topo' ? IC.Foe.personOf(state) : null;
    const tale = (t) => (op.war ? IC.War.fill(t, op.war.f, { d: op.war.d }) : t);
    const opts = m.opts.map((x, i) => {
      if (x.sure) {
        const cost = -(x.win.cash || 0) * k;
        return { i, sure: true, label: x.label, good: effectsOf(state, op, x.win), bad: [], why: cost > state.cash ? `Necesitas ${money(cost)} €` : '' };
      }
      return { i, stat: x.stat, lvl: eff[x.stat], label: x.label, chance: chanceOf(state, op, x), good: effectsOf(state, op, x.win), bad: effectsOf(state, op, x.lose), why: '' };
    });
    return {
      id: op.id, kind: op.kind, title: def.title, place: placeOf(def), zone: def.zone || '', art: def.art || def.zone,
      giver: def.giver || '', giverName: def.giverName || '',
      step: op.step, steps: op.path.length, alert: Math.round(op.alert), chase: op.chase, hurt: op.hurt,
      patrol: !!op.patrolUntilV && vNow(state) < op.patrolUntilV,
      have, total: op.kind === 'errand' ? amountText(op.itemId, op.amount) : `${money(op.pay)} €`, share: clamp(op.loot, 0, 1), carry,
      goods: op.goods ? op.goods.reduce((n, l) => n + l.grams, 0) : 0,
      who: boss ? boss.id : m.who || '', whoName: boss ? boss.name : m.who ? D.PEOPLE[m.who] || def.giverName || '' : '', text: tale(m.text), opts,
      war: extra,
      sell: op.kind === 'quick',
    };
  }

  // --- ELEGIR ---
  const keyOf = (op) => (op ? `${op.id}:${op.step}:${op.chase ? 1 : 0}` : '');
  // key = el momento que tenías delante: un toque repetido no cuenta para el siguiente
  function choose(state, index, key) {
    const op = state.op;
    if (!op || op.over) return fail('Ese encargo ya ha terminado.');
    if (key && key !== keyOf(op)) return fail('Espera un momento.');
    if (op.duo) {
      if (IC.Duo.on(state)) return IC.Duo.choose(state, index);
      IC.Duo.alone(state); // La otra persona se ha ido
    }
    const why = cannot(state, op, index);
    if (why) return fail(why);
    const { out, how } = play(state, index);
    const last = how ? finish(state, how) : {};
    if (how) Object.assign(out, { end: last.end, eraUp: last.eraUp });
    IC.State.saveState(state);
    return { ok: true, message: '', raid: last.raid || null, eraUp: out.eraUp, opx: out };
  }

  // Por qué esa opción no se puede elegir, o ''
  function cannot(state, op, index) {
    const opt = momentOf(op).opts[index];
    if (!opt) return 'Eso ahora no puedes hacerlo.';
    return opt.sure && -(opt.win.cash || 0) * scaleOf(state) > state.cash ? 'No te llega el dinero.' : '';
  }

  // Prueba suerte con una opción. boost: lo que aporta quien te cubre (core/duo.js). Devuelve lo mismo que land
  function play(state, index, boost) {
    const op = state.op;
    const opt = momentOf(op).opts[index];
    const b = Object.assign({ plus: 0, hush: 1, calm: 0, more: 0, noise: 0 }, boost);
    const chance = opt.sure ? 1 : clamp(chanceOf(state, op, opt) + b.plus, 0.08, 0.97);
    const roll = Math.random();
    const win = !!opt.sure || roll < chance;
    let e = win ? opt.win : opt.lose;
    if (boost) {
      const noise = e.alert || 0;
      e = Object.assign({}, e, { loot: (e.loot || 0) + (win ? b.more : 0), alert: Math.round(noise * (noise > 0 ? b.hush : 1)) - b.calm + b.noise });
    }
    if (opt.stat) IC.Skills.practice(state, opt.stat, win ? 0.3 : 0.15);
    return land(state, e, { win, sure: !!opt.sure, chance, roll, stat: opt.stat || '' });
  }

  // Lo que pasa (e) y cómo queda el encargo. Devuelve { out, how }: lo que se enseña y, si con esto se acaba, de qué manera
  function land(state, e, about) {
    const op = state.op;
    const k = scaleOf(state);
    const def = defOf(state, op);
    const now = IC.State.nowSec();
    const wasChase = op.chase;
    // Con buen pulso, a veces te apartas a tiempo
    if (e.hurt && IC.Gun.dodge(state)) e = Object.assign({}, e, { hurt: false, text: `${e.text} Pero te apartas a tiempo.` });

    op.loot = clamp(op.loot + (e.loot || 0), 0, 1.9);
    op.alert = clamp(op.alert + (e.alert || 0), 0, 100);
    if (e.cash) state.cash = Math.max(0, state.cash + e.cash * k);
    if (e.energy) state.energy = clamp(state.energy + e.energy, 0, 100);
    if (e.heat) state.heat = clamp(state.heat + e.heat, 0, 100);
    if (e.respect) state.respect = Math.max(0, state.respect + e.respect);
    if (e.moral) state.moral = clamp(state.moral + e.moral, -100, 100);
    if (e.tons) op.tons += e.tons;
    if (e.factions) Object.keys(e.factions).forEach((f) => IC.Actions.adjustFaction(state, f, e.factions[f]));
    if (e.moral <= -10) state.henchmen.forEach((h) => h.trait === 'ex_policia' && (h.loyalty = clamp(h.loyalty - 8, 0, 100)));
    if (e.rival && op.war) IC.Actions.adjustFaction(state, op.war.f, e.rival);
    const fx = effectsOf(state, op, Object.assign({}, e, { end: '' })); // Antes de que caiga nadie
    if (e.mate && op.war) {
      const name = IC.War.hurtMate(state, op.war.d, 1);
      fx.forEach((x) => name && x.text.startsWith('se lleva un golpe') && (x.text = `${name} se lleva un golpe`));
    }
    if (e.hurt) {
      op.hurt = true;
      state.injuredUntil = Math.max(state.injuredUntil, now + IC.Actions.calcInjuryDuration(state, 240, now));
    }
    const v = vNow(state);
    const mins = (wasChase ? 6 : stepMins(state, def)) + (e.mins || 0);
    IC.State.spend(state, mins);

    const out = Object.assign({}, about, { text: e.text, fx, patrol: null, chase: false, end: null });
    if (e.end) return { out, how: e.end };
    if (op.alert >= 100) startChase(op, out);
    else {
      op.step += 1;
      // Con la calle así ya no te tientan: coges lo tuyo y te vas
      const atGreed = def.greed && op.path[op.step] === def.greed;
      if (op.step >= op.path.length || (atGreed && op.alert >= TOO_HOT)) return { out, how: 'done' };
      out.patrol = patrolPass(state, op, v + mins, v + mins + stepMins(state, def));
      if (op.alert >= 100) startChase(op, out);
    }
    return { out, how: '' };
  }

  function startChase(op, out) {
    op.chase = true;
    out.chase = true;
  }

  function leave(state) {
    const op = state.op;
    if (!op) return fail('Ese encargo ya ha terminado.');
    if (op.over) {
      state.op = null; // Ya lo has visto
      IC.State.saveState(state);
      return { ok: true, message: '' };
    }
    if (op.duo) {
      if (IC.Duo.on(state)) return IC.Duo.leave(state);
      IC.Duo.alone(state);
    }
    if (op.chase) return fail('Ya es tarde para irse andando.');
    const done = finish(state, isExtra(state, op) ? 'done' : 'left');
    IC.State.saveState(state);
    return { ok: true, message: '', raid: done.raid, eraUp: done.eraUp, opx: { left: true, end: done.end } };
  }

  // ¿Ya está hecho lo que te pidieron? Lo que queda es por tu cuenta: si te vas, el encargo está cumplido
  function isExtra(state, op) {
    const { greed } = defOf(state, op);
    return !!greed && op.path[op.step] === greed;
  }

  // --- CÓMO ACABA --- how: done | left | escaped | caught | surrender
  function finish(state, how) {
    const op = state.op;
    const def = defOf(state, op);
    const st = state.street;
    const v = vNow(state);
    const caught = how === 'caught' || how === 'surrender';
    const heatBefore = state.heat;
    const respectBefore = state.respect;
    const have = secured(state, op, how === 'done');
    const end = { how, title: def.title, kind: op.kind, money: 0, items: '', back: 0, lost: 0, tons: 0, fine: 0, unpaid: 0, jail: false, until: '', hurt: op.hurt, giver: def.giver || '', giverName: def.giverName || '', share: op.loot };
    state.op = null;

    if (!caught) {
      end.money = have.money;
      state.cash += have.money;
      if (op.kind === 'errand' && have.items) {
        IC.State.addContrabandLot(state, op.itemId, have.items, 'neutra', true);
        end.items = amountText(op.itemId, have.items);
      }
      if (op.goods) {
        // Lo que no se ha vendido vuelve contigo, en chivatos
        let left = Math.max(0, op.goods.reduce((n, l) => n + l.grams, 0) - Math.round(op.goods.reduce((n, l) => n + l.grams, 0) * Math.min(1, op.loot)));
        end.back = left;
        op.goods.forEach((l) => {
          const g = Math.min(left, l.grams);
          if (g > 0) IC.State.addInventoryLot(state, l.strainId, l.qualityId, g, 'bags', { force: true });
          left -= g;
        });
      }
      if (def.tons || op.tons) {
        const tons = Number(((def.tons || 0) * Math.min(1.2, op.loot) + op.tons).toFixed(2));
        state.exports.tonsStock = Number((state.exports.tonsStock + tons).toFixed(2));
        if (state.era > 2) end.tons = tons; // Hasta que exportas no hay nada que hacer con ellas
      }
    }
    if (ownerOf(op)) ownerOf(op).settle(state, op, how, end);
    const tier = op.kind === 'errand' ? ((IC.Catalog.CONTRABAND_CATALOG[op.itemId] || {}).tier || 1) + 2 : def.respect || 1;
    if (how === 'done' && !end.bad) state.respect += tier;
    else if (how === 'escaped') state.respect += Math.floor(tier / 2);
    const noise = 0.4 + (op.alert / 100) * 0.9;
    state.heat = clamp(state.heat + def.heat * noise * ({ done: 1, left: 0.5, escaped: 1.4 }[how] || 0), 0, 100);

    if (caught) {
      const b = IC.Police.arrest(state, { zone: def.zone || '', gave: how === 'surrender' });
      Object.assign(end, b);
      state.respect = Math.max(0, state.respect - (how === 'caught' ? 1 : 2));
    } else if (how === 'escaped' && def.zone) st.location = 'piso';
    st.watch = null;
    st.hidden = null;

    if (!ownerOf(op)) tellGiver(state, op, def, how, end, v);
    if (!ownerOf(op) && how === 'done') IC.Quests.on(state, 'job', {});
    if (op.kind === 'quick' && end.money > 0) {
      st.dealsDone += 1;
      const emp = st.employers[st.activeEmployer] || st.employers.tuerto;
      emp.deals += 1;
    }
    const got = [end.money ? `+${money(end.money)}€` : '', end.items ? `+${end.items}` : '', end.tons ? `+${end.tons} t` : ''].filter(Boolean).join(', ');
    if (!ownerOf(op) || caught) IC.State.addLog(
      state,
      caught
        ? `Te pillan en mitad de un encargo (${def.title}). Multa de ${money(end.fine)}€${end.jail ? ' y calabozo' : ''}.`
        : how === 'done'
        ? `Encargo hecho: ${def.title}${got ? ` (${got})` : ''}.`
        : how === 'escaped'
        ? `Sales por los pelos de un encargo: ${def.title}${got ? ` (${got})` : ''}.`
        : `Dejas un encargo a medias: ${def.title}${got ? ` (${got})` : ''}.`,
      caught ? 'danger' : how === 'done' ? 'success' : 'warning'
    );
    if (op.duo) IC.Duo.tellEnd(state, op, how, end);
    else if (caught) IC.Tell.say(state, 'pillan', { room: 'mitad de un encargo', cash: end.fine, v: end.jail ? state.street.jailUntilV : 0 });
    else if (!ownerOf(op)) IC.Tell.say(state, how === 'left' ? 'dejo' : 'hecho', { item: IC.Tell.title(def.title), cash: end.money });
    end.heat = Math.round(state.heat - heatBefore);
    end.respect = state.respect - respectBefore;
    const ts = IC.State.nowSec();
    return { end, eraUp: IC.Actions.checkEraAdvancement(state, ts) || !!end.eraUp, raid: IC.Actions.checkAndTriggerRaid(state, ts) };
  }

  // Quien te lo encargó se acuerda: tu contacto, El Tuerto o quien te escribió para el golpe
  function tellGiver(state, op, def, how, end, v) {
    const good = how === 'done' || (how === 'escaped' && op.loot > 0.05);
    if (op.kind === 'errand') {
      const uw = (state.phone.underworldContacts || []).find((x) => x.id === def.giver);
      if (uw) {
        uw.trust = clamp((uw.trust || 40) + (good ? 7 : end.items ? 2 : -8), 0, 100);
        if (good) uw.jobsDone = (uw.jobsDone || 0) + 1;
      }
      const msg = state.phone.messages.find((m) => m.id === op.id);
      if (msg) {
        msg.status = 'done';
        msg.chatLog = msg.chatLog || [];
        msg.chatLog.push({
          from: 'client',
          text: good || end.items
            ? `${how === 'done' ? 'Trabajo limpio.' : 'Me han contado cómo ha ido. Vaya sangre fría.'} Ya tienes ${end.items || 'lo tuyo'}. Pásaselo a un cártel en Proveedores, que tú no tienes salida para eso.`
            : how === 'left'
            ? 'Te has ido con las manos vacías. No pasa nada, pero tardaré en volver a llamarte.'
            : 'Me he enterado. Al menos no has dicho mi nombre. Vamos a dejarlo enfriar una temporada.',
          vMin: v,
        });
      }
      return;
    }
    const delta = how === 'done' ? (op.loot >= 0.8 ? 3 : 1) : how === 'left' ? -1 : 0;
    if (!delta || !def.giver) return;
    const c = (state.phone.contacts || []).find((x) => x.id === def.giver);
    if (c) c.trust = clamp((c.trust || 0) + delta, 0, 100);
    else if (state.street.employers[def.giver]) state.street.employers[def.giver].trust = clamp((state.street.employers[def.giver].trust || 0) + delta, 0, 100);
    else return;
    end.trust = delta;
  }

  IC.Jobs = {
    REFRESH_COST, ensure, info, here, saleOf, stockOf, lotKey, begin, view, keyOf, choose, leave, refreshBoard, outlook, chanceOf, defOf, isOpen, hoursText, twistsFor,
    arrive, momentOf, odds, cannot, play, land, isExtra, finish, // Para los que se hacen entre dos (core/duo.js)
  };
})(window);
