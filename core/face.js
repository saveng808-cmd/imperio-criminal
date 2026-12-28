// Imperio Criminal — core/face.js
// La cara de quien juega: una pieza de cada tipo de data/faces.js, elegida a mano o al azar (la ventana es ui/face.js).
//
// Se guarda en una línea, con el nombre de cada pieza en el orden de PARTS y un guion donde no lleva nada:
//   «huesuda afilados larga tensa engominado barbita - redondas cuero - claro oscuro»
// state.face es la de quien está jugando: en cooperativo cada uno tiene la suya (core/coop.js). Puede venir de otro
// navegador, así que solo vale si tiene la forma de una cara.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const PARTS = ['cabeza', 'ojos', 'nariz', 'boca', 'pelo', 'barba', 'gorro', 'gafas', 'ropa', 'marca', 'piel', 'tono'];
  const COLORS = { piel: 'SKINS', tono: 'HAIRS' }; // Estas dos no son piezas: son el color de la piel y el del pelo
  const NONE = '-';
  const MAYBE = { pelo: 0.95, barba: 0.5, gorro: 0.2, gafas: 0.25, marca: 0.25 }; // Lo que puede faltar, y cuántas caras al azar lo llevan
  const RARE = ['rosa', 'azul', 'platino']; // Colores de pelo que al azar salen poco

  const names = (part) => (COLORS[part] ? Object.keys(IC.Faces[COLORS[part]]) : IC.Faces.PIECES[part].map((p) => p.name));
  const options = (part) => (MAYBE[part] ? [NONE] : []).concat(names(part));

  // Hombre o mujer lo dice la cabeza: no se guarda aparte. LOOKS: piezas que en data/faces.js valen para cualquiera, pero que
  // al elegir solo pegan con unos o con otras
  const LOOKS = { viejo: 'm', entradas: 'm', cejudos: 'm', rota: 'm' };
  const sexOf = (face) => ((IC.Faces.PIECES.cabeza.find((p) => p.name === face.cabeza) || {}).sex === 'f' ? 'f' : 'm');
  const suits = (part, name, sex) => {
    if (COLORS[part] || name === NONE) return true;
    if (part === 'barba') return sex === 'm';
    const own = LOOKS[name] || IC.Faces.PIECES[part].find((p) => p.name === name).sex;
    return !own || own === sex;
  };

  // Lo que se ofrece al elegir. La sombra de barba estaba en las marcas y ahora es una barba: quien la llevaba así la conserva
  const MOVED = ['demacrado'];
  // Lo que ya lleva puesto se sigue viendo aunque no pegue, para no quitárselo a nadie
  const offer = (part, now, sex) => options(part).filter((n) => n === now || (!MOVED.includes(n) && (!sex || suits(part, n, sex))));

  // En cooperativo puede llegar una cara con piezas de una versión más nueva: la línea se guarda tal cual, para no quitárselas,
  // y mientras se pinta con otra en su lugar
  const WORD = /^[a-zñáéíóú]{2,14}$/;
  const SPARE = { pelo: 'rapado' };
  const spare = (part) => SPARE[part] || (MAYBE[part] ? NONE : names(part)[0]);

  // La línea, por partes: { cabeza: 'huesuda', ojos: 'afilados'... }. null si no es una cara
  function parse(raw) {
    const words = typeof raw === 'string' ? raw.split(' ') : [];
    if (words.length !== PARTS.length || !words.every((word, i) => WORD.test(word) || (word === NONE && MAYBE[PARTS[i]]))) return null;
    const face = {};
    PARTS.forEach((part, i) => (face[part] = options(part).includes(words[i]) ? words[i] : spare(part)));
    return face;
  }
  const write = (face) => PARTS.map((part) => face[part]).join(' ');
  const clean = (raw) => (parse(raw) ? raw : '');

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const wearable = (part, sex) => offer(part, '', sex).filter((n) => n !== NONE);

  // Al azar, de hombre o de mujer, con piezas que pegan entre sí
  function random(which) {
    const sex = which || pick(['f', 'm']);
    const face = {};
    PARTS.forEach((part) => {
      if (part === 'tono') face[part] = pick(names(part).filter((n) => !RARE.includes(n) || Math.random() < 0.3));
      else if (COLORS[part]) face[part] = pick(names(part));
      else if ((MAYBE[part] && !(part === 'pelo' && sex === 'f') && Math.random() > MAYBE[part]) || (part === 'barba' && sex === 'f')) face[part] = NONE;
      else face[part] = pick(wearable(part, sex));
    });
    return write(face);
  }

  // La misma cara, de hombre o de mujer: solo cambian las piezas que no pegan
  function turn(raw, sex) {
    const face = parse(raw);
    if (!face) return random(sex);
    PARTS.forEach((part) => {
      if (!suits(part, face[part], sex)) face[part] = part === 'barba' ? NONE : pick(wearable(part, sex));
    });
    return write(face);
  }

  function set(state, raw) {
    const face = clean(raw);
    if (!face) return { ok: false, message: 'Esa cara no se puede poner.' };
    state.face = face;
    IC.State.saveState(state);
    return { ok: true, message: '' };
  }

  IC.Face = { PARTS, NONE, options, offer, parse, write, clean, random, sexOf, turn };
  Object.assign(IC.Actions, { setFace: set });
})(window);
