// Imperio Criminal — core/breed.js
// Cruzar semillas. De dos variedades sale una hija tuya: con su ADN (qué parte tiene de cada variedad de Nico), los
// rasgos que haya heredado y el nombre que le pongas. Se puede volver a cruzar las veces que quieras.
//
// state.genes = {
//   lvl,                      nivel del semillero (data/genes.js)
//   n,                        cruces hechos
//   made: { x_…: { id, name, by, day, gen, a, b, dna: { og_kush: 52.5, … }, traits: [], tint, sold, fame } },
//   trays: [{ id, kind: 'cross' | 'seeds', endV, n, a, b, child } o { …, strain }],
// }
// Cada variedad creada entra en el catálogo como una más (register), así que plantas, bolsas, chats y ventas la tratan
// igual que a las otras. No sale al recorrer el catálogo: ni Nico ni los proveedores la tienen, solo tú.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const G = IC.Genes;
  const ID = /^x_[a-z0-9]{4,20}$/;
  const TRY_ID = 'x_preview'; // Para echar las cuentas de un cruce que aún no has hecho
  const FROM_LVL = 3; // Jardinería que pide Nico para venderte el semillero
  const EDGE = [20, 80]; // Lo más que puedes inclinar un cruce hacia un lado
  const DAY = 1440;

  const cat = () => IC.Catalog.WEED_STRAINS;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const fail = (message) => ({ ok: false, message });
  const isBase = (id) => has(G.CARRIES, id);
  const isMade = (id) => ID.test(String(id));
  const many = (n, one, more) => (n === 1 ? `1 ${one}` : `${n} ${more}`);

  // =========================================================================
  // DATOS
  // =========================================================================
  // Partes que suman 100, con un decimal. Lo que no llega a tres milésimas se pierde
  function tidy(dna) {
    const list = Object.entries(dna).filter(([id, n]) => isBase(id) && Number.isFinite(n) && n > 0);
    const all = list.reduce((s, [, n]) => s + n, 0);
    if (!all) return null;
    const keep = list.map(([id, n]) => [id, (n / all) * 100]).filter(([, n]) => n >= 0.3).sort((x, y) => y[1] - x[1]);
    const out = {};
    keep.forEach(([id, n]) => (out[id] = Math.round(n * 10) / 10));
    const top = keep[0][0];
    out[top] = Math.round((out[top] + 100 - Object.values(out).reduce((s, n) => s + n, 0)) * 10) / 10;
    return out;
  }

  const cleanName = (raw) => String(raw || '').replace(/[^\p{L}\p{N} '.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20).trim();

  // Una ficha tal y como llega de una partida guardada o del otro jugador
  function cleanRec(r, id) {
    if (!r || typeof r !== 'object' || !ID.test(id)) return null;
    const dna = tidy(r.dna || {});
    if (!dna) return null;
    const num = (n, d) => (Number.isFinite(n) ? n : d);
    return {
      id,
      name: cleanName(r.name) || 'Sin nombre',
      by: IC.Coop ? IC.Coop.cleanName(r.by) : '',
      day: num(r.day, 1),
      gen: Math.max(1, Math.round(num(r.gen, 1))),
      a: String(r.a || ''),
      b: String(r.b || ''),
      dna,
      traits: (Array.isArray(r.traits) ? r.traits : []).filter((t, i, all) => has(G.TRAITS, t) && all.indexOf(t) === i).slice(0, G.MOST),
      tint: has(dna, r.tint) ? r.tint : Object.keys(dna)[0],
      sold: Math.max(0, num(r.sold, 0)),
      fame: clamp(num(r.fame, 0), 0, 100),
    };
  }

  function ensure(state) {
    const g = state.genes;
    if (g && typeof g === 'object' && g.made && Array.isArray(g.trays)) return g;
    return (state.genes = { lvl: 0, n: 0, made: {}, trays: [] });
  }

  // Al cargar una partida: fichas en orden y todas en el catálogo antes de mirar las bolsas y las plantas
  function repair(state) {
    const g = ensure(state);
    g.lvl = clamp(Math.floor(Number(g.lvl) || 0), 0, G.GEAR.length - 1);
    g.n = Math.max(0, Math.floor(Number(g.n) || 0));
    const made = {};
    Object.keys(g.made).forEach((id) => {
      const r = cleanRec(g.made[id], id);
      if (r) made[id] = r;
    });
    g.made = made;
    g.trays = g.trays.filter((t) => t && Number.isFinite(t.endV) && (t.kind === 'seeds' ? has(made, t.strain) : t.child && (t.child = cleanRec(t.child, t.child.id))));
    register(state);
    return g;
  }

  // =========================================================================
  // DE LA FICHA AL CATÁLOGO
  // =========================================================================
  const dnaOf = (state, id) => (isBase(id) ? { [id]: 100 } : has(ensure(state).made, id) ? ensure(state).made[id].dna : null);
  const traitsOf = (state, id) => (isBase(id) ? [G.CARRIES[id]] : has(ensure(state).made, id) ? ensure(state).made[id].traits : []);
  const genOf = (state, id) => (has(ensure(state).made, id) ? ensure(state).made[id].gen : 0);

  const fameLevel = (fame) => G.FAME.reduce((lvl, f, i) => ((fame || 0) >= f.from ? i : lvl), 0);
  // Lo que un porcentaje de más se nota en cada calidad: en una mala, nada
  const SHARE = { mala: 0, neutra: 0.4, buena: 0.7, excelente: 1 };
  const times = (traits, key) => traits.reduce((m, t) => m * (G.TRAITS[t][key] || 1), 1);

  function blendHex(a, b, t) {
    const at = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    return `#${[0, 1, 2].map((i) => Math.round(at(a, i) * (1 - t) + at(b, i) * t).toString(16).padStart(2, '0')).join('')}`;
  }

  // La variedad tal y como la entiende el resto del juego
  function define(r) {
    const parts = Object.entries(r.dna).map(([id, n]) => ({ st: cat()[id], w: n / 100 }));
    const mean = (f) => parts.reduce((s, p) => s + f(p.st) * p.w, 0);
    const indica = mean((s) => ({ indica: 1, hibrida: 0.5, sativa: 0 }[s.lineage]));
    const lineage = indica >= 0.7 ? 'indica' : indica <= 0.3 ? 'sativa' : 'hibrida';
    const more = times(r.traits, 'price') * G.FAME[fameLevel(r.fame)].price - 1;
    const prices = {};
    Object.keys(SHARE).forEach((q) => (prices[q] = Math.max(1, Math.round(mean((s) => s.prices[q]) * (1 + more * SHARE[q])))));
    const second = Object.keys(r.dna).find((id) => id !== r.tint);
    const tint = cat()[r.tint].leafColor;
    return {
      id: r.id,
      name: r.name,
      lineage,
      preferredEnv: { indica: 'indoor', sativa: 'outdoor', hibrida: 'both' }[lineage],
      growTimeMult: Math.round(mean((s) => s.growTimeMult) * times(r.traits, 'time') * 1000) / 1000,
      desc: r.id === TRY_ID ? '' : `Creada por ${r.by || 'ti'}. Hija de ${nameOf(r.a)} y ${nameOf(r.b)}.${r.traits.length ? ` ${r.traits.map((t) => G.TRAITS[t].name).join(', ')}.` : ''}`,
      leafColor: second ? blendHex(tint, cat()[second].leafColor, 0.18) : tint,
      prices,
      made: true,
      traits: r.traits,
      indica: Math.round(indica * 100),
    };
  }

  const nameOf = (id) => (cat()[id] ? cat()[id].name : 'una que ya no existe');

  // Escondida al recorrer el catálogo: los demás solo hablan de ella si te la han comprado
  const put = (def) => Object.defineProperty(cat(), def.id, { value: def, enumerable: false, configurable: true, writable: true });

  let mine = {}; // Las de la partida que se está viendo, para los textos
  function register(state) {
    const made = ensure(state).made;
    // Las hijas antes que las nietas: la descripción nombra a las madres
    Object.values(made).sort((x, y) => x.gen - y.gen).forEach((r) => put(define(r)));
    mine = made;
  }

  // =========================================================================
  // EL CRUCE
  // =========================================================================
  function blend(state, a, b, share) {
    const out = {};
    const add = (dna, w) => Object.entries(dna).forEach(([id, n]) => (out[id] = (out[id] || 0) + n * w));
    add(dnaOf(state, a), share / 100);
    add(dnaOf(state, b), 1 - share / 100);
    return tidy(out);
  }

  // Cuánto se puede desviar de lo que buscas. Con mano, casi nada
  const drift = (state) => Math.round(12 - 1.1 * IC.Garden.ensure(state).lvl);

  // Qué rasgos pueden salir y con qué probabilidad. Los que tienen las dos madres salen casi siempre
  function traitOdds(state, a, b, share, aim) {
    const from = [[a, share / 100], [b, 1 - share / 100]];
    const miss = {};
    from.forEach(([id, s]) => traitsOf(state, id).forEach((t) => (miss[t] = (has(miss, t) ? miss[t] : 1) * (0.8 - 0.6 * s))));
    return Object.keys(miss)
      .map((id) => ({ id, p: clamp(1 - miss[id] + (id === aim ? 0.25 : 0), 0.05, 0.95) }))
      .sort((x, y) => y.p - x.p);
  }

  function rollTraits(state, a, b, share, aim) {
    const odds = traitOdds(state, a, b, share, aim);
    let got = odds.filter((o) => Math.random() < o.p);
    if (!got.length && !ensure(state).n) got = odds.slice(0, 1); // La primera vez, que se vea para qué sirve
    if (Math.random() < 0.05) {
      const other = Object.keys(G.TRAITS).filter((t) => !odds.some((o) => o.id === t));
      if (other.length) got.push({ id: pick(other), p: 1 });
    }
    return got.map((o) => ({ id: o.id, r: Math.random() * o.p })).sort((x, y) => y.r - x.r).slice(0, G.MOST).map((o) => o.id);
  }

  // Todo lo que se sabe antes de cruzar
  function preview(state, a, b, share, aim) {
    const dna = blend(state, a, b, share);
    put(define({ id: TRY_ID, name: '', dna, traits: [], tint: Object.keys(dna)[0], a, b, fame: 0 }));
    return { id: TRY_ID, st: cat()[TRY_ID], dna, drift: drift(state), odds: traitOdds(state, a, b, share, aim) };
  }

  // Lo que hay en una bandeja lista, antes de ponerle nombre
  function newborn(t) {
    put(define(t.child));
    return cat()[t.child.id];
  }

  const gear = (state) => G.GEAR[ensure(state).lvl];
  const nextGear = (state) => G.GEAR[ensure(state).lvl + 1] || null;
  const seedsOf = (state, id) => (state.grow && state.grow.seeds && has(state.grow.seeds, id) ? state.grow.seeds[id] : 0);
  const known = (state, id) => isBase(id) || has(ensure(state).made, id);
  const isReady = (state, t) => vNow(state) >= t.endV;
  const newId = (state) => {
    let id;
    do id = `x_${Date.now().toString(36)}${Math.floor(Math.random() * 1679616).toString(36)}`;
    while (has(ensure(state).made, id));
    return id;
  };

  // Por qué no puedes tener semillero todavía. '' = puedes
  function lock(state) {
    const lvl = IC.Garden.ensure(state).lvl;
    const next = nextGear(state);
    if (lvl < FROM_LVL && !ensure(state).lvl) return `Nico dice que primero cojas mano: hace falta jardinería ${FROM_LVL} y vas por la ${lvl}.`;
    if (next && next.era && (state.era || 0) < next.era) return 'Eso no cabe en un piso. Cuando tengas local.';
    return '';
  }

  function buyGear(state, now) {
    const next = nextGear(state);
    if (!next) return fail('Ya tienes lo mejor que hay.');
    if (state.era === 0 && state.street.location !== 'growshop') return fail('El semillero lo vende Nico: ve primero al Grow Shop.');
    const no = lock(state);
    if (no) return fail(no);
    if (state.cash < next.cost) return fail(`Necesitas ${IC.State.dots(next.cost)} € para comprar ${next.name}.`);
    state.cash -= next.cost;
    ensure(state).lvl = next.level;
    IC.State.addLog(state, `Grow Shop: ${next.name} (-${IC.State.dots(next.cost)} €).`, 'success', now || IC.State.nowSec());
    IC.Tell.say(state, 'grow', { item: IC.Tell.plain(next.name), times: 1, cash: next.cost });
    return { ok: true, message: next.level === 1 ? 'Ya tienes semillero. Elige dos variedades y a cruzar.' : `${next.name}: ya lo tienes.` };
  }

  function takeSeed(state, id) {
    const s = state.grow.seeds;
    s[id] -= 1;
    if (s[id] <= 0) delete s[id];
  }

  function full(state) {
    const g = gear(state);
    if (!g.trays) return 'Te hace falta un semillero. Lo vende Nico.';
    return ensure(state).trays.length >= g.trays ? (g.trays === 1 ? 'El semillero está ocupado.' : 'Todas las bandejas están ocupadas.') : '';
  }

  function cross(state, a, b, share, aim, now) {
    if (!known(state, a) || !known(state, b)) return fail('Variedad inválida.');
    if (a === b) return fail('Elige dos variedades distintas.');
    const no = full(state);
    if (no) return fail(no);
    const lack = [a, b].find((id) => seedsOf(state, id) < 1);
    if (lack) return fail(`No te quedan semillas de ${nameOf(lack)}.`);
    const g = ensure(state);
    const gr = gear(state);
    const v = vNow(state);
    const want = clamp(Math.round(Number(share) || 50), EDGE[0], EDGE[1]);
    const goal = gr.aim && traitOdds(state, a, b, want).some((o) => o.id === aim) ? aim : '';
    const off = drift(state);
    const real = clamp(want + (Math.random() + Math.random() - 1) * off, 8, 92);
    const dna = blend(state, a, b, real);
    // El color le viene de una de las que lleva dentro, más fácil cuanto más tenga de ella
    let r = Math.random() * 100;
    const tint = Object.keys(dna).find((id) => (r -= dna[id]) <= 0) || Object.keys(dna)[0];
    const child = {
      id: newId(state), name: '', by: '', day: 0, gen: Math.max(genOf(state, a), genOf(state, b)) + 1,
      a, b, dna, traits: rollTraits(state, a, b, real, goal), tint, sold: 0, fame: 0,
    };
    takeSeed(state, a);
    takeSeed(state, b);
    g.n += 1;
    g.trays.push({ id: `t_${child.id.slice(2)}`, kind: 'cross', a, b, atV: v, endV: v + gr.hours * 60, n: gr.seeds, child });
    IC.State.addLog(state, `Cruzas ${nameOf(a)} con ${nameOf(b)}. Lo que salga estará en ${gr.hours} horas.`, 'info', now || IC.State.nowSec());
    IC.Tell.say(state, 'cruce', { strain: a, other: b, n: gr.hours });
    return { ok: true, message: `Cruce en marcha. Estará en ${gr.hours} horas.` };
  }

  // Más semillas de una tuya
  const batch = (state, id) => {
    const gr = gear(state);
    const n = gr.seeds + 1;
    return { n, hours: Math.round(gr.hours / 2), cost: Math.round(IC.Catalog.getSeedPrice(id) * 0.5) * n };
  };
  function multiply(state, id, now) {
    if (!has(ensure(state).made, id)) return fail('Solo puedes sacar semillas de las que has creado tú.');
    const no = full(state);
    if (no) return fail(no);
    const b = batch(state, id);
    if (state.cash < b.cost) return fail(`Sacar ${b.n} semillas cuesta ${IC.State.dots(b.cost)} € y no te llega.`);
    state.cash -= b.cost;
    const v = vNow(state);
    ensure(state).trays.push({ id: `t_${newId(state).slice(2)}`, kind: 'seeds', strain: id, atV: v, endV: v + b.hours * 60, n: b.n });
    IC.State.addLog(state, `Pones a sacar ${b.n} semillas de ${nameOf(id)} (-${IC.State.dots(b.cost)} €).`, 'info', now || IC.State.nowSec());
    IC.Tell.say(state, 'copias', { strain: id, n: b.n, cash: b.cost });
    return { ok: true, message: `En ${b.hours} horas tendrás ${b.n} semillas de ${nameOf(id)}.` };
  }

  // Lo que le pasa a un nombre. '' = vale
  function nameTrouble(state, raw, ownId) {
    const name = cleanName(raw);
    const low = name.toLowerCase();
    if ((name.match(/\p{L}/gu) || []).length < 2) return 'Ponle un nombre, aunque sea corto.';
    if (G.TAKEN.includes(low)) return 'Con ese nombre no os ibais a entender en los chats. Prueba otro.';
    const all = Object.values(cat()).concat(Object.values(ensure(state).made));
    return all.some((s) => s.id !== ownId && s.name.toLowerCase() === low) ? 'Ya hay una que se llama así.' : '';
  }

  const giveSeeds = (state, id, n) => (state.grow.seeds[id] = seedsOf(state, id) + n);
  const trayOf = (state, id) => ensure(state).trays.find((t) => t.id === id);
  const drop = (state, t) => (ensure(state).trays = ensure(state).trays.filter((x) => x !== t));

  function collect(state, trayId, rawName, now) {
    const t = trayOf(state, trayId);
    if (!t) return fail('Esa bandeja ya está vacía.');
    if (!isReady(state, t)) return fail('Todavía no ha brotado.');
    const ts = now || IC.State.nowSec();
    if (t.kind === 'seeds') {
      drop(state, t);
      giveSeeds(state, t.strain, t.n);
      return { ok: true, message: `${many(t.n, 'semilla', 'semillas')} de ${nameOf(t.strain)}. Ya tienes ${seedsOf(state, t.strain)}.`, strainId: t.strain };
    }
    const no = nameTrouble(state, rawName, t.child.id);
    if (no) return fail(no);
    const g = ensure(state);
    const first = !Object.keys(g.made).length;
    const who = IC.Coop ? IC.Coop.getActorName(state) || (state.coop && state.coop.hostName) || '' : '';
    g.made[t.child.id] = Object.assign({}, t.child, { name: cleanName(rawName), by: who, day: IC.State.getVirtualDay(state.worldMinutes) });
    drop(state, t);
    register(state);
    giveSeeds(state, t.child.id, t.n);
    state.respect += first ? 5 : 1;
    const up = IC.Garden.learn(state, 0.3);
    IC.State.addLog(state, `Has creado una variedad nueva: ${nameOf(t.child.id)}, hija de ${nameOf(t.a)} y ${nameOf(t.b)}.`, 'success', ts);
    IC.Tell.say(state, 'nueva', { strain: t.child.id, item: nameOf(t.a), other: t.b });
    return { ok: true, message: up || `${nameOf(t.child.id)} ya es tuya. Tienes ${many(t.n, 'semilla', 'semillas')}.`, strainId: t.child.id };
  }

  function toss(state, trayId) {
    const t = trayOf(state, trayId);
    if (!t || t.kind !== 'cross' || !isReady(state, t)) return fail('Ahí no hay nada que tirar.');
    drop(state, t);
    return { ok: true, message: 'A la basura. A la próxima sale mejor.' };
  }

  function rename(state, id, rawName) {
    const g = ensure(state);
    if (!has(g.made, id)) return fail('Solo puedes cambiarle el nombre a las tuyas.');
    const no = nameTrouble(state, rawName, id);
    if (no) return fail(no);
    const was = nameOf(id);
    g.made[id].name = cleanName(rawName);
    register(state);
    IC.Tell.say(state, 'nombre', { item: was, strain: id });
    return { ok: true, message: `Ahora se llama ${g.made[id].name}.` };
  }

  // Nombres con trozos de las madres, por si no se te ocurre ninguno
  function suggest(state, trayId) {
    const t = trayOf(state, trayId);
    if (!t) return [];
    const cut = (id) => nameOf(id).split(' ');
    const [x, y] = [cut(t.a), cut(t.b)];
    const lin = define(t.child).lineage;
    const words = G.WORDS[lin].slice().sort(() => Math.random() - 0.5);
    const list = [`${x[0]} ${y[y.length - 1]}`, `${y[0]} ${x[x.length - 1]}`, words[0], `${words[1]} ${pick([x[0], y[0]])}`, words[2]];
    return list.map(cleanName).filter((n, i, all) => all.indexOf(n) === i && !nameTrouble(state, n, t.child.id)).slice(0, 4);
  }

  // =========================================================================
  // LO QUE HACE EN EL RESTO DEL JUEGO
  // =========================================================================
  const NONE = { grams: 1, sick: 1, dry: 1, heat: 0, quality: 0 };
  function mods(id) {
    const st = isMade(id) && cat()[id];
    if (!st || !st.traits.length) return NONE;
    const sum = (key) => st.traits.reduce((s, t) => s + (G.TRAITS[t][key] || 0), 0);
    return { grams: times(st.traits, 'grams'), sick: times(st.traits, 'sick'), dry: times(st.traits, 'dry'), heat: sum('heat'), quality: sum('quality') };
  }

  // Alguien se ha llevado una tuya. o: { grams, tier, happy: le ha gustado, fresh: es la primera vez que la prueba, half: la ha vendido tu gente }
  function onSale(state, id, o) {
    const g = ensure(state);
    if (!has(g.made, id)) return;
    const r = g.made[id];
    const was = fameLevel(r.fame);
    r.sold = Math.round((r.sold + (o.grams || 0)) * 10) / 10;
    const gain = o.happy ? (o.fresh ? 5 : 1.5) * (o.tier >= 2 ? 1 : 0.4) + (o.tier >= 3 ? 1.5 : 0) : o.tier === 0 ? -3 : 0;
    r.fame = clamp(Math.round((r.fame + gain * (o.half ? 0.5 : 1)) * 100) / 100, 0, 100);
    const now = fameLevel(r.fame);
    if (now === was) return;
    register(state);
    if (now > was) IC.State.addLog(state, `${r.name}: ${G.FAME[now].name.toLowerCase()}. Ya se paga a ${IC.State.dots(cat()[id].prices.excelente)} €/g si sale excelente.`, 'success');
  }

  // Lo que le suena tu variedad a alguien que pidió otra
  function talk(state, id, contact) {
    if (!has(ensure(state).made, id) || (contact && contact.paid && has(contact.paid, id))) return null;
    const r = ensure(state).made[id];
    return [
      { score: -5, reason: 'Esa no le suena de nada (-5%)' },
      { score: 3, reason: `Algo ha oído de la ${r.name} (+3%)` },
      { score: 10, reason: `Le han hablado de tu ${r.name} (+10%)` },
      { score: 16, reason: `Todo el mundo habla de tu ${r.name} (+16%)` },
    ][fameLevel(r.fame)];
  }

  // Lo primero que dice quien se la lleva sin haberla probado nunca
  function says(state, id, asked) {
    if (!has(ensure(state).made, id)) return '';
    if (asked && fameLevel(ensure(state).made[id].fame) < 2) return ''; // Te la ha pedido por su nombre: ya sabe cuál es
    const n = ensure(state).made[id].name;
    return pick([
      [`¿${n}? No me suena de nada. Bueno, por probar.`, `Esa no la he visto en mi vida. Venga, me puede la curiosidad.`, `¿${n}? ¿Y eso de dónde sale? Va, la pruebo.`],
      [`Algo he oído de la ${n}. A ver si es para tanto.`, `¿${n}? Creo que un colega la ha probado. Venga, va.`],
      [`Hombre, la ${n}. Me han hablado de ella, ya tenía ganas.`, `¿Llevas ${n}? Pues justo esa quería probar yo.`],
      [`La ${n}, por fin. Aquí no se habla de otra cosa.`, `¿De la ${n}? Esa no la tiene nadie más. Guárdamela.`],
    ][fameLevel(ensure(state).made[id].fame)]);
  }

  // Las tuyas que alguien puede pedirte por su nombre. carried: las que llevas hoy. Las muy famosas salen más veces
  function wanted(state, contact, carried) {
    const out = [];
    Object.values(ensure(state).made).forEach((r) => {
      const lvl = fameLevel(r.fame);
      const tried = !!(contact && contact.paid && has(contact.paid, r.id));
      const times = lvl >= 2 ? lvl : carried.has(r.id) && (tried || lvl === 1) ? 1 : 0;
      for (let i = 0; i < times; i++) out.push(r.id);
    });
    return out;
  }

  const list = (state) => Object.values(ensure(state).made).sort((x, y) => y.day - x.day || (x.id < y.id ? 1 : -1));
  const readyCount = (state) => ensure(state).trays.filter((t) => isReady(state, t)).length;
  const signature = (state) => {
    const g = ensure(state);
    return [g.lvl, g.trays.map((t) => `${t.id}${Math.max(0, Math.ceil((t.endV - vNow(state)) / 30))}`).join(), Object.values(g.made).map((r) => `${r.id}${r.name}${Math.floor(r.fame)}`).join()].join('|');
  };

  // Las partes en enteros que suman 100. Lo que no llega al 1 % va junto en «trazas»
  function shares(dna) {
    const l = Object.entries(dna).map(([id, n]) => ({ id, name: nameOf(id), n, pct: Math.floor(n), rest: n % 1 }));
    let left = 100 - l.reduce((s, x) => s + x.pct, 0);
    l.slice().sort((x, y) => y.rest - x.rest).forEach((x) => left > 0 && ((x.pct += 1), (left -= 1)));
    return l.sort((x, y) => y.n - x.n);
  }

  const action = (run) => (state, ...args) => {
    if (!IC.Rooms || !state.grow) return fail('Todavía no cultivas.');
    IC.Actions.getGrowEquipTier(state, 'pots'); // Prepara el cultivo en partidas antiguas
    const res = run(state, ...args);
    if (res.ok) IC.State.saveState(state);
    return res;
  };
  Object.assign(IC.Actions, {
    buyBreeder: action(buyGear),
    crossSeeds: action(cross),
    multiplySeeds: action(multiply),
    collectCross: action(collect),
    tossCross: action(toss),
    renameStrain: action(rename),
  });

  IC.Breed = {
    FROM_LVL, EDGE, DAY,
    ensure, repair, register, isMade, isBase, cleanName,
    dnaOf, traitsOf, genOf, nameOf, fameLevel, shares, define,
    gear, nextGear, lock, full, preview, newborn, batch, isReady, readyCount, suggest, nameTrouble, seedsOf,
    mods, onSale, talk, says, wanted, list, signature,
    named: () => Object.values(mine).map((r) => cat()[r.id]).filter(Boolean),
  };
})(window);
