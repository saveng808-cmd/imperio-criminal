// Imperio Criminal — ui/cash.js
// El dinero en mano: billetes en abanico y monedas sueltas. Los dibujos los fabrica tools/hornear-dinero.ps1. Estilos en deal.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Cuanto más vale, más grande es el billete
  const WIDE = { 5: 0.88, 10: 0.91, 20: 0.94, 50: 0.97, 100: 1 };
  const MOST = 5; // Más billetes no se distinguen
  const STEP = [0, 0, 12, 10, 8, 7]; // Grados entre uno y otro, según cuántos haya

  const img = (name, style) => `<img draggable="false" alt="" src="assets/dinero/${name}.webp" style="${style}">`;

  function html(amount) {
    const notes = [];
    const coins = [];
    let rest = Math.max(0, Math.round(amount));
    [100, 50, 20, 10, 5].forEach((v) => {
      while (rest >= v && notes.length < MOST) {
        notes.push(v);
        rest -= v;
      }
    });
    while (rest > 0 && coins.length < 3) {
      const v = rest >= 2 ? 2 : 1;
      coins.push(v);
      rest -= v;
    }
    const mid = (notes.length - 1) / 2;
    const fan = notes.map((v, i) => img(`n${v}`, `--r:${((i - mid) * STEP[notes.length]).toFixed(1)}deg;--w:${WIDE[v]}`)).join('');
    const loose = coins.map((v, i) => img(`c${v}`, `--r:${[-9, 7, -4][i]}deg;--y:${[0, 5, -3][i]}px`)).join('');
    return `<span class="deal-bills" aria-hidden="true">${fan ? `<span class="deal-fan">${fan}</span>` : ''}${loose ? `<span class="deal-coins${fan ? '' : ' only'}">${loose}</span>` : ''}</span>`;
  }

  IC.Cash = { html };
})(window);
