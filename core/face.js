// Imperio Criminal — core/face.js
// La cara de quien juega: una pieza de cada tipo de data/faces.js, elegida a mano o al azar (la ventana es ui/face.js).
//
// Se guarda en una línea, con el nombre de cada pieza en el orden de PARTS y un guion donde no lleva nada:
//   «huesuda afilados larga tensa engominado barbita - redondas cuero - claro oscuro»
// state.face es la de quien está jugando: en cooperativo cada uno tiene la suya (core/coop.js). Puede venir de otro
// navegador, así que solo vale si existen todas sus piezas.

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

  // Lo que se ofrece al elegir. La sombra de barba estaba en las marcas y ahora es una barba: quien la llevaba así la conserva
  const MOVED = ['demacrado'];
  const offer = (part, now) => options(part).filter((n) => !MOVED.includes(n) || n === now);

  // La línea, por partes: { cabeza: 'huesuda', ojos: 'afilados'... }. null si alguna pieza no existe
  function parse(raw) {
    const words = typeof raw === 'string' ? raw.split(' ') : [];
    if (words.length !== PARTS.length || !PARTS.every((part, i) => options(part).includes(words[i]))) return null;
    const face = {};
    PARTS.forEach((part, i) => (face[part] = words[i]));
    return face;
  }
  const write = (face) => PARTS.map((part) => face[part]).join(' ');
  const clean = (raw) => (parse(raw) ? raw : '');

  // Al azar, pero con piezas que pegan entre sí. A mano se puede mezclar todo
  function random() {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const sex = pick(['f', 'm']);
    const face = {};
    PARTS.forEach((part) => {
      if (part === 'tono') face[part] = pick(names(part).filter((n) => !RARE.includes(n) || Math.random() < 0.3));
      else if (COLORS[part]) face[part] = pick(names(part));
      else if ((MAYBE[part] && Math.random() > MAYBE[part]) || (part === 'barba' && sex === 'f')) face[part] = NONE;
      else face[part] = pick(IC.Faces.PIECES[part].filter((p) => (!p.sex || p.sex === sex) && !MOVED.includes(p.name))).name;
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

  IC.Face = { PARTS, NONE, options, offer, parse, write, clean, random };
  Object.assign(IC.Actions, { setFace: set });
})(window);
