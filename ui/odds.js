// Imperio Criminal — ui/odds.js
// La barra de rojo a verde: la misma en todo el juego para «¿saldrá bien?». La raya marca dónde estás.
// Para los riesgos va al revés: cuanto más llena, más rojo. Estilos en odds.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const whole = (p) => Math.round(Math.max(0, Math.min(1, p)) * 100);
  const tone = (p) => (p >= 0.6 ? 'good' : p >= 0.4 ? 'mid' : 'low');

  // p de 0 a 1. risk: es la posibilidad de que algo vaya mal
  const bar = (p, risk) => `<i class="od-bar${risk ? ' risk' : ''}" style="--p:${whole(p)}%" aria-hidden="true"></i>`;
  // El porcentaje con su barra debajo, para el lado de un botón
  const tag = (p, risk) => `<b class="od ${risk ? tone(1 - p) : tone(p)}"><span>${whole(p)}%</span>${bar(p, risk)}</b>`;
  // Con lo que significa escrito delante, a todo lo ancho
  // value: lo que pone en vez del porcentaje
  const line = (p, text, risk, value) => `<div class="od-line ${risk ? tone(1 - p) : tone(p)}"><span>${text}</span><b>${value || `${whole(p)}%`}</b>${bar(p, risk)}</div>`;

  IC.Odds = { bar, tag, line, tone };
})(window);
