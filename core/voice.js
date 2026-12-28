// Imperio Criminal — core/voice.js
// Elige qué dice cada cliente en el móvil. Las frases están en data/voices.js: aquí se busca su voz, se rellenan
// los huecos, se pone el género de quien habla y se evita repetir lo último que se ha oído.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.VoiceData;

  const HIS_WAY = 0.72; // Cuántas veces habla con su voz si tiene frases propias para ese momento
  const OWN_WORDS = 0.38; // Cuántas veces añade una coletilla suya al pedirte algo
  const MEMORY = 26; // Las últimas frases de cada momento que no se repiten mientras queden otras

  const heard = {}; // momento -> frases ya oídas, de la más antigua a la más reciente. No hace falta guardarlo
  const all = Object.keys(D.VOICES).map((id) => D.VOICES[id]);

  function voiceOf(who) {
    if (!who || !who.id) return '';
    return D.VOICES[who.id] || all[IC.State.hashString(`voz:${who.id}`) % all.length];
  }
  function isFemale(who) {
    if (!who) return false;
    if (typeof who.female === 'boolean') return who.female;
    const def = IC.Catalog.getClientDef(who.id);
    return !!(def && def.female);
  }

  // Lo que suele hacer falta para hablar de una bolsa: g gramos de st por p euros
  function goods(o) {
    const g = o.g;
    const st = o.st || null;
    return Object.assign(
      {
        ug: g === 1 ? 'un gramo' : `${g}g`,
        lg: g === 1 ? 'el gramo' : `los ${g}g`,
        eg: g === 1 ? 'ese gramo' : `esos ${g}g`,
        de: st ? ` de ${st}` : '',
        deq: st ? ` de ${st}` : ' de lo que tengas',
      },
      o,
      { g: `${g}g`, p: o.p === undefined ? null : `${IC.State.dots(o.p)}€`, st }
    );
  }

  // Lo que se puede decir de una variedad sin equivocarse. Una frase con un hueco que no le toca no sale nunca:
  // {cultivo} interior o exterior (las híbridas valen para las dos cosas)   {rasgo} a qué huele o a qué sabe
  // {calma} y {viva} no escriben nada: marcan las frases de sofá y siesta (nunca de una sativa) y las de no parar (nunca de una índica)
  function truths(st) {
    const id = st && Object.keys(IC.Catalog.WEED_STRAINS).find((k) => IC.Catalog.WEED_STRAINS[k].name === st);
    if (!id) return {};
    const lineage = IC.Catalog.WEED_STRAINS[id].lineage || 'hibrida';
    return {
      cultivo: { indica: 'interior', sativa: 'exterior' }[lineage],
      rasgo: D.TRAITS[id],
      calma: lineage === 'sativa' ? undefined : '',
      viva: lineage === 'indica' ? undefined : '',
    };
  }

  const TOKEN = /\{(\w+)\}/g;
  const fits = (line, vars) => (line.match(TOKEN) || []).every((t) => t === '{o}' || (vars[t.slice(1, -1)] !== undefined && vars[t.slice(1, -1)] !== null));
  function fill(line, who, vars) {
    const text = line.replace(TOKEN, (_, k) => (k === 'o' ? (isFemale(who) ? 'a' : 'o') : vars[k]));
    // Un hueco puede haber dejado una frase empezando en minúscula («mañana cobro»)
    return text.replace(/(^|[^.][.!?]\s+)([¿¡«]*)([a-záéíóúñ])/g, (_, a, b, c) => a + b + c.toUpperCase());
  }

  function lines(key, voice, vars) {
    const def = D.LINES[key];
    if (!def) return { own: [], any: [] };
    const ok = (arr) => (arr || []).filter((l) => fits(l, vars));
    return Array.isArray(def) ? { own: [], any: ok(def) } : { own: ok(def[voice]), any: ok(def.all) };
  }

  // De una lista, una que no se haya oído hace poco. Si ya han salido todas, la que hace más que no sale
  function draw(key, pool) {
    const past = (heard[key] = heard[key] || []);
    const fresh = pool.filter((l) => !past.includes(l));
    const line = fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : pool.reduce((a, b) => (past.indexOf(b) < past.indexOf(a) ? b : a));
    const at = past.indexOf(line);
    if (at >= 0) past.splice(at, 1);
    past.push(line);
    if (past.length > MEMORY) past.shift();
    return line;
  }

  // who: el contacto que habla (o { id, name }). vars: los huecos
  function say(who, key, vars) {
    const v = Object.assign({ n: who && who.name ? IC.State.firstName(who.name) : null }, truths(vars && vars.st), vars);
    const { own, any } = lines(key, voiceOf(who), v);
    const past = heard[key] || [];
    const mine = own.length && (!any.length || (Math.random() < HIS_WAY && own.some((l) => !past.includes(l))));
    const pool = mine ? own : own.concat(any);
    return pool.length ? fill(draw(key, pool), who, v) : '';
  }

  // Lo mismo, pero siempre la misma para la misma semilla: para lo que se enseña antes de enviarse
  function fixed(seed, who, key, vars) {
    const v = Object.assign(truths(vars && vars.st), vars);
    const { own, any } = lines(key, voiceOf(who), v);
    const pool = own.concat(any);
    return pool.length ? fill(pool[IC.State.hashString(`${seed}:${key}`) % pool.length], who, v) : '';
  }

  // Una coletilla de las suyas, o nada
  function own(who) {
    const list = who && D.OWN[who.id];
    return list && Math.random() < OWN_WORDS ? ` ${fill(draw(`own:${who.id}`, list), who, {})}` : '';
  }

  // Para listas sueltas que no están en data/voices.js
  const pick = (key, arr) => draw(key, arr);

  // «3g» y «24€» se escriben con su espacio al enseñarlos, también en los mensajes de antes
  const tidy = (text) => String(text || '').replace(/(\d)\s?(€|g\b)/g, '$1\u00a0$2');

  IC.Voice = { voiceOf, isFemale, goods, say, fixed, own, pick, tidy };
})(window);
