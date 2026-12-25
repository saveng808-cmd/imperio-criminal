// Imperio Criminal — ui/painted.js
// Qué dibujos pintados de la Era II hay ya (assets/era2). La lista la escribe tools/hornear-era2.ps1 en data/painted.js,
// así que cada lámina nueva se activa sola al recortarla: quien dibuja pregunta aquí y, si aún falta, usa su dibujo de siempre.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const LIST = IC.PaintedList || {}; // nombre: [ancho, alto, extensión]

  const has = (...names) => names.every((n) => !!LIST[n]);
  const src = (n) => `assets/era2/${n}.${LIST[n][2]}`;
  const size = (n) => LIST[n];
  // El primero de la lista que esté pintado, de mejor a peor
  const best = (...names) => names.find((n) => LIST[n]) || '';

  // A qué altura del cuadro cae lo que importa, en tanto por uno: el borde de atrás de la mesa o las tres baldas.
  // Se mide en cada lámina al recortarla
  const LINES = {
    lab_mesa: 0.745,
    lab_mesa_2: 0.745,
    lab_mesa_3: 0.745,
    almacen: [0.343, 0.606, 0.862],
    almacen_2: [0.343, 0.606, 0.862],
  };

  // Dentro de un SVG, metido en una caja y apoyado en su base, o en el centro si se pide
  const fit = (n, x, y, w, h, middle) => `<image href="${src(n)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidY${middle ? 'Mid' : 'Max'} meet"/>`;

  // Los interiores que son fondo de algo los pone la hoja de estilos: html.art-barberia, html.art-naviera…
  Object.keys(LIST).filter((n) => LIST[n][2] === 'jpg').forEach((n) => document.documentElement.classList.add(`art-${n}`));

  IC.Painted = { has, src, size, best, fit, LINES };
})(window);
