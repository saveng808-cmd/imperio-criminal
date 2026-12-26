// Imperio Criminal — core/cases.js
// Los casos de «¿quién ha sido?»: monta seis caras y tres pistas de manera que solo una encaje con todo.
// Los pasos, el dinero y las horas los lleva core/quests.js; los rasgos y los testigos están en data/cases.js.
//
// Un caso (rec.data.c): { f: seis caras (la línea de core/face.js), n: sus nombres, w: quién ha sido,
//   t: quién lo vio [{ id, name, zone, hours, cost, say, short }], got: a quién has preguntado ya,
//   out: caras tachadas, no: caras acusadas sin razón, ok: resuelto }
// Cada pista descarta a dos caras como mucho y ninguna descarta a la misma que otra: hacen falta las tres.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.CaseData;

  const COST = [[5, 8, 10], [40, 50, 60], [80, 100, 120], [120, 150, 200]]; // Lo que cobra quien solo habla pagando
  const NIGHT = 17; // Quien sale a partir de esta hora. En la calle solo hay uno así por caso
  const NATURAL = ['castaño', 'castaño', 'oscuro', 'oscuro', 'rubio', 'pelirrojo', 'canoso']; // El pelo de quien no da la nota

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  const pieceOf = (part, name) => (IC.Faces.PIECES[part] || []).find((p) => p.name === name);
  // Qué piezas de esa clase le quedan bien
  const fitting = (part, sex) => IC.Faces.PIECES[part].filter((p) => !p.rare && (!p.sex || p.sex === sex)).map((p) => p.name);

  // Con tu cara, los nombres y las pistas van a juego con ella
  const sexOf = (own) => (IC.Face.PARTS.some((part) => (pieceOf(part, own[part]) || {}).sex === 'f') ? 'f' : 'm');

  // =========================================================================
  // LAS SEIS CARAS
  // =========================================================================
  // Dos respuestas que se confunden no salen en el mismo caso
  const near = (key, a, b) => (((D.TRAITS[key].near || {})[a] || []).includes(b) || a === b);

  // Los tres rasgos y cómo los tiene quien ha sido
  function choose(own) {
    const bald = own && ['-', 'rapado', 'entradas'].includes(own.pelo);
    const head = pick(D.HEAD.filter((k) => !(bald && k === 'tono')));
    const rest = D.REST.filter((k) => !(own && k === 'barba' && sexOf(own) === 'f'));
    const keys = [head].concat(shuffle(rest).slice(0, 2));
    const vals = {};
    let blank = false; // «No llevaba nada»: como mucho una pista así
    shuffle(keys).forEach((k) => {
      const all = Object.keys(D.TRAITS[k].is).filter((x) => !(D.TRAITS[k].never || []).includes(x) && !(x === 'no' && blank) && !(x === 'capucha' && keys.includes('ropa')));
      vals[k] = pick(all);
      if (vals[k] === 'no') blank = true;
    });
    return { keys, vals };
  }

  // Las otras cinco: cada una falla en un solo rasgo, y dos que fallan en el mismo no se parecen
  function others(keys, vals) {
    const [a, b, c] = shuffle(keys);
    const said = {};
    keys.forEach((k) => (said[k] = [vals[k]]));
    return [a, a, b, b, c].map((k) => {
      const rest = Object.keys(D.TRAITS[k].is).filter((x) => !said[k].some((y) => near(k, x, y)) && !(x === 'capucha' && keys.includes('ropa')));
      const x = pick(rest);
      said[k].push(x);
      return Object.assign({}, vals, { [k]: x });
    });
  }

  // own: la cara de la que salen todas, si se trata de gente que se parece a ti
  function draw(keys, vals, own) {
    const hairy = vals.barba && vals.barba !== 'no';
    const sex = hairy ? 'm' : pick(['f', 'm']);
    const face = Object.assign({}, own);
    if (!own) {
      IC.Face.PARTS.forEach((part) => {
        if (part === 'piel') face.piel = pick(Object.keys(IC.Faces.SKINS));
        else if (part === 'tono') face.tono = pick(NATURAL);
        else if (part === 'gorro') face.gorro = '-';
        else if (part === 'marca') face.marca = Math.random() < 0.2 ? 'pecas' : '-';
        else if (part === 'gafas') face.gafas = Math.random() < 0.3 ? pick(['pasta', 'redondas']) : '-';
        else if (part === 'barba') face.barba = sex === 'm' && Math.random() < 0.45 ? pick(fitting('barba', 'm')) : '-';
        else face[part] = pick(fitting(part, sex));
      });
    }
    if (!keys.includes('gorro')) face.gorro = '-';
    // Si la pista es el color del pelo, que se le vea a todo el mundo
    if (keys.includes('tono')) while (!own && ['rapado', 'entradas'].includes(face.pelo)) face.pelo = pick(fitting('pelo', sex));
    keys.forEach((k) => {
      const all = D.TRAITS[k].is[vals[k]];
      const nice = own ? all : all.filter((n) => n === '-' || !pieceOf(k, n) || !pieceOf(k, n).sex || pieceOf(k, n).sex === sex);
      face[k] = pick(nice.length ? nice : all);
    });
    return { line: IC.Face.write(face), sex };
  }

  // =========================================================================
  // QUIÉN LO VIO
  // =========================================================================
  function witnesses(state, keys, vals, not) {
    const street = state.era === 0;
    const out = [];
    shuffle(D.WITNESSES.filter((w) => !not.includes(w.id))).forEach((w) => {
      if (out.length === 3) return;
      const zone = street ? shuffle(w.zones).find((z) => !out.some((x) => x.zone === z)) : '';
      if (street && (!zone || (w.hours[0] >= NIGHT && out.some((x) => x.hours[0] >= NIGHT)))) return;
      out.push({ id: w.id, name: w.name, zone, hours: w.hours, cost: 0, say: pick(w.say) });
    });
    // Con local propio, uno por la mañana, otro por la tarde y otro por la noche
    if (!street) out.sort((a, b) => a.hours[0] - b.hours[0] || a.hours[1] - b.hours[1]).forEach((w, i) => (w.hours = D.BANDS[i]));
    pick(out).cost = pick(COST[Math.min(state.era, COST.length - 1)]);
    shuffle(keys).forEach((k, i) => {
      const T = D.TRAITS[k];
      out[i].say = `${out[i].say} ${pick(T.say[vals[k]])}`;
      out[i].short = T.short[vals[k]];
    });
    return out;
  }

  // face: tu cara, si buscas a alguien que se hace pasar por ti. not: gente que ahora no puede ser testigo
  function build(state, { face, not }) {
    const own = face ? IC.Face.parse(face) : null;
    const { keys, vals } = choose(own);
    const all = shuffle([vals].concat(others(keys, vals)));
    const drawn = all.map((v) => draw(keys, v, own));
    // Nadie se llama como la gente que ya conoces
    const known = (state.phone.contacts || []).concat(state.henchmen || []).map((x) => IC.State.firstName(x.name));
    const names = { m: shuffle(D.NAMES.m.filter((n) => !known.includes(n))), f: shuffle(D.NAMES.f.filter((n) => !known.includes(n))) };
    return {
      f: drawn.map((x) => x.line),
      n: drawn.map((x) => names[own ? sexOf(own) : x.sex].pop()),
      w: all.indexOf(vals),
      t: witnesses(state, keys, vals, not || []),
      got: [], out: [], no: [], ok: false,
    };
  }

  // =========================================================================
  // DESCARTAR Y ACUSAR
  // =========================================================================
  const left = (c) => c.f.map((_, i) => i).filter((i) => !c.out.includes(i));

  function cross(c, i) {
    if (!c.f[i] || c.no.includes(i)) return false;
    c.out = c.out.includes(i) ? c.out.filter((x) => x !== i) : c.out.concat(i);
    return true;
  }
  // ¿Ha sido esa persona? Si no, esa cara se queda fuera y las demás vuelven a estar en duda
  function accuse(c, i) {
    if (i === c.w) {
      c.ok = true;
      return true;
    }
    c.no.push(i);
    c.out = c.no.slice();
    return false;
  }

  IC.Cases = { build, left, cross, accuse };
})(window);
