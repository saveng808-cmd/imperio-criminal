// Imperio Criminal — ui/books.js
// Las cuentas de la banda, dentro de la pestaña Banda: lo que entra, en qué se va y cómo ha ido cada día.
// Los números los apunta core/books.js. Hace falta un contable para verlos. Los estilos están en crew.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const num = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const euros = (n) => `${n < 0 ? '-' : ''}${num(Math.abs(n))} €`;

  let days = 7; // 1 | 7 | 14
  let table = false; // ¿Los días en números?

  const RANGES = [[1, 'Hoy'], [7, '7 días'], [14, '14 días']];
  // Lo que se nota al mirar un apartado
  const WEEK = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
  const dayName = (d) => WEEK[((d % 7) + 7) % 7];

  function bars(list, side, title, empty) {
    const max = Math.max(1, ...list.map((x) => x.n));
    return `
      <section class="bk-list ${side}">
        <h3>${title}</h3>
        ${
          list.length
            ? `<ul>${list.map((x) => `<li data-key="${x.id}"><span>${esc(x.label)}</span><i style="--w:${Math.max(1.5, (x.n / max) * 100).toFixed(1)}%"></i><b>${euros(x.n)}</b></li>`).join('')}</ul>`
            : `<p class="cw-none">${empty}</p>`
        }
      </section>`;
  }

  // Un número redondo que quede justo por encima
  function round(n) {
    const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, n))));
    return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= n) || n;
  }

  // Cada día, lo que entra hacia arriba y lo que sale hacia abajo, con la misma escala
  function chart(list) {
    const up = round(Math.max(50, ...list.map((d) => d.gain)));
    const down = round(Math.max(50, ...list.map((d) => d.spend)));
    const zero = (up / (up + down)) * 100;
    const pct = (n) => ((n / (up + down)) * 100).toFixed(2);
    const last = list.length - 1;
    return `
      <div class="bk-plot" style="--zero:${zero.toFixed(2)}%;--n:${list.length}">
        <span class="bk-tick" style="top:0">${num(up)} €</span>
        <span class="bk-tick" style="top:${zero.toFixed(2)}%">0</span>
        <span class="bk-tick" style="top:100%">${num(down)} €</span>
        ${list
          .map((d, i) => {
            const name = i === last ? 'Hoy' : i === last - 1 ? 'Ayer' : `Día ${d.d + 1}`;
            const left = d.gain - d.spend;
            return `<button class="bk-day ${i > list.length / 2 ? 'late' : ''}" data-key="d${d.d}" data-action="bk-day" aria-label="${name}: entran ${euros(d.gain)}, salen ${euros(d.spend)}">
              <i class="in" style="height:${pct(d.gain)}%;bottom:${(100 - zero).toFixed(2)}%"></i>
              <i class="out" style="height:${pct(d.spend)}%;top:${zero.toFixed(2)}%"></i>
              <small>${i === last ? 'hoy' : list.length > 7 && (last - i) % 2 ? '' : dayName(d.d)}</small>
              <span class="bk-tip"><em>${name}</em><b>${euros(left)}</b><u class="in">Entran ${euros(d.gain)}</u><u class="out">Salen ${euros(d.spend)}</u></span>
            </button>`;
          })
          .join('')}
      </div>`;
  }

  const rows = (list) => `
    <table class="bk-table">
      <thead><tr><th>Día</th><th>Entra</th><th>Sale</th><th>Queda</th></tr></thead>
      <tbody>${list
        .slice()
        .reverse()
        .map((d, i) => `<tr><td>${i === 0 ? 'Hoy' : i === 1 ? 'Ayer' : `Día ${d.d + 1}`}</td><td>${euros(d.gain)}</td><td>${euros(d.spend)}</td><td>${euros(d.gain - d.spend)}</td></tr>`)
        .join('')}</tbody>
    </table>`;

  // Lo que toca pagar mañana, y si llega
  function wages(state) {
    const due = state.henchmen.filter((h) => !(h.life.off && h.life.off.why === 'jail')).reduce((n, h) => n + IC.Staff.wageOf(h) * (1 + (h.work.owed || 0)), 0);
    if (!due) return '';
    const left = Math.floor(state.cash / due);
    return `<p class="bk-wages ${left < 1 ? 'bad' : ''}">Mañana a las 8:00 salen ${euros(due)} en sueldos. ${left < 1 ? 'Ahora mismo no te llega.' : left < 30 ? `Con lo que hay en caja, da para ${left} ${left === 1 ? 'día' : 'días'}.` : ''}</p>`;
  }

  function tab(state) {
    const alone = !IC.Staff.count(state, 'contable');
    if (alone && !IC.Own.kept(state)) {
      return `<div class="cw-empty"><p>Sin contable nadie apunta nada, y no hay forma de saber en qué se va el dinero. Contrata a uno o cuadra tú la caja, y verás también lo de estos últimos días.</p><button class="btn btn-green" data-action="own-tab" data-id="caja" data-choice="jug:">Cuadrarla yo</button><button class="btn btn-amber" data-action="crew-view" data-id="contratar" data-role="contable">Buscar contable</button></div>`;
    }
    const s = IC.Books.sum(state, days);
    const list = days > 1 ? IC.Books.perDay(state, days) : [];
    return `
      <div class="bk">
        <div class="bk-range" role="group" aria-label="Cuánto tiempo">${RANGES.map(([n, t]) => `<button class="${n === days ? 'on' : ''}" data-action="bk-range" data-id="${n}" aria-pressed="${n === days}">${t}</button>`).join('')}</div>
        <dl class="bk-sum">
          <div class="big"><dt>${s.left < 0 ? 'Has perdido' : 'Has ganado'}</dt><dd>${euros(Math.abs(s.left))}</dd></div>
          <div><dt>Ha entrado</dt><dd>${euros(s.gain)}</dd></div>
          <div><dt>Ha salido</dt><dd>${euros(s.spend)}</dd></div>
        </dl>
        ${wages(state)}
        ${
          list.length
            ? `<section class="bk-days">
                <header><h3>Día a día</h3><ul class="bk-legend"><li class="in">Entra</li><li class="out">Sale</li></ul><button class="btn btn-ghost" data-action="bk-table" aria-pressed="${table}">${table ? 'Ver dibujo' : 'Ver números'}</button></header>
                ${table ? rows(list) : chart(list)}
              </section>`
            : ''
        }
        <div class="bk-two">
          ${bars(s.in, 'in', 'De dónde viene', 'Todavía no ha entrado nada.')}
          ${bars(s.out, 'out', 'En qué se va', 'Todavía no has gastado nada.')}
        </div>
        <section class="bk-police"><h3>Pagos a la policía</h3><p>${alone ? 'Si contratas a un contable, esto se paga solo.' : 'Marca a quién quieres tener siempre pagado y tu contable se encarga.'}</p>${IC.TradesUI.bribes(state)}</section>
      </div>`;
  }

  IC.BooksUI = {
    tab,
    setDays: (n) => {
      days = n;
    },
    toggleTable: () => {
      table = !table;
    },
  };
})(window);
