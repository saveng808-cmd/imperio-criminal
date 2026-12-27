// Imperio Criminal — ui/own.js
// En tu ficha de la banda: el viaje que llevas tú, quien debe dinero, la ronda y la caja. Y el juego de cuadrar la caja:
// en una hoja con seis sobres, se tocan los que no suman lo que ponen. Las reglas están en core/own.js y los estilos en own.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const hm = (v) => IC.State.formatVirtualHM(v);

  // =========================================================================
  // TU FICHA
  // =========================================================================
  let tab = 'oficio';
  const TABS = [['oficio', 'Oficio', ''], ['viaje', 'Viaje', 'volante'], ['cobrar', 'Cobrar', 'puno'], ['caja', 'Caja', 'calculadora'], ['mesa', 'Mesa', 'matraz']];
  const shown = (state) => TABS.filter(([id]) => id !== 'mesa' || IC.Brew.open(state));

  function tabs(state, trade) {
    const n = IC.Own.open(state).length;
    if (tab === 'mesa' && !IC.Brew.open(state)) tab = 'oficio';
    return `<nav class="gs-tabs ow-tabs n${shown(state).length}" data-key="ow-tabs">${shown(state).map(
      ([id, name, icon]) => `<button data-action="own-tab" data-id="${id}" aria-pressed="${tab === id}">${icon ? IC.CrewUI.art(icon) : trade}<span>${name}</span>${id === 'cobrar' && n ? `<b class="ow-n">${n}</b>` : ''}${id === 'mesa' && IC.Brew.ready(state) ? '<b class="ow-n">!</b>' : ''}</button>`
    ).join('')}</nav>`;
  }

  function debt(state, d) {
    const h = d.by && IC.Crew.byId(state, d.by);
    const why = IC.Own.debtWhy(state, d);
    const guard = IC.Own.freeGuard(state);
    const face = IC.Portraits.renderPortrait(d.cid, { size: 64, name: d.name, mood: d.kind === 'bravo' ? 'angry' : 'neutral' });
    return `
      <li class="ow-debt" data-key="${d.uid}">
        <span class="ow-face">${face}</span>
        <p><strong>${esc(d.name)}</strong><span>${esc(IC.OwnData.KINDS[d.kind])}</span></p>
        <b>${euros(d.n)}</b>
        ${
          h || d.taken
            ? `<em>${h ? `Ha ido ${esc(IC.State.firstName(h.name))}. Vuelve a las ${hm(d.backV)}` : 'Hay alguien en ello'}</em>`
            : `<div><button class="btn btn-amber" data-action="own-visit" data-id="${d.uid}" ${why ? 'disabled' : ''}>Ir yo</button>
          <button class="btn btn-secondary" data-action="own-send" data-id="${d.uid}" ${guard ? '' : 'disabled'}>${guard ? `Que vaya ${esc(IC.State.firstName(guard.name))}` : 'Sin matón libre'}</button>
          <button class="btn btn-ghost" data-action="own-forgive" data-id="${d.uid}">Perdonar</button></div>${why ? `<em>${esc(why)}</em>` : ''}`
        }
      </li>`;
  }

  function street(state) {
    const list = IC.Own.debts(state);
    const why = IC.Own.roundWhy(state);
    return `
      <section class="cw-job"><h4>Quien os debe</h4>
        ${list.length ? `<ul class="ow-debts">${list.map((d) => debt(state, d)).join('')}</ul>` : '<p class="cw-none">Nadie os debe nada. Cuando alguien se lleve algo sin pagar, te avisan.</p>'}
      </section>
      <section class="cw-job"><h4>La ronda</h4>
        <div class="ow-row">${IC.CrewUI.art('bolsita')}<p>Que te vean con los chavales: durante 8 horas tienen menos sustos.</p>
        <button class="btn btn-amber" data-action="own-round" ${why ? 'disabled' : ''}>${why ? esc(why) : `Salir (${IC.Own.ROUND_ENERGY} de energía)`}</button></div>
      </section>`;
  }

  function till(state) {
    const why = IC.Own.booksWhy(state);
    const n = IC.Own.held(state);
    return `
      <section class="cw-job"><h4>La caja</h4>
        <div class="ow-row">${IC.CrewUI.art('calculadora')}<p>${n ? `Hay <strong>${euros(n)}</strong> en los sobres de tu gente.` : 'Los sobres están recogidos, pero las cuentas hay que mirarlas.'} Encuentra los que no cuadran y aparece lo que falta.</p>
        <button class="btn btn-amber" data-action="own-books" ${why ? 'disabled' : ''}>${why ? esc(why) : `Cuadrarla (${IC.Own.BOOKS_ENERGY} de energía)`}</button></div>
        <button class="btn btn-secondary" data-action="crew-view" data-id="cuentas">Ver las cuentas</button>
      </section>`;
  }

  const panel = (state) => (tab === 'viaje' ? `<section class="cw-job"><h4>Llevar tú la carga <span>Sin comisión</span></h4>${IC.TradesUI.planner(state, IC.Own.me(state))}</section>` : tab === 'cobrar' ? street(state) : tab === 'mesa' ? IC.BrewUI.panel(state) : till(state));

  // =========================================================================
  // CUADRAR LA CAJA
  // =========================================================================
  const TIME = 40; // Segundos
  const ROWS = 6;
  const root = () => document.getElementById('modal-own');
  const $ = (sel) => root().querySelector(sel);
  const isOpen = () => !root().classList.contains('hidden');

  // { hooks, rows: [{ name, id, g, p, n, wrong, on }], left, last, raf, mode: ready | play | wait | end }
  let g = null;

  // Los sobres: lo que ha vendido cada cual y lo que hay dentro. En dos no cuadra
  function sheet(state) {
    const kids = state.henchmen.filter((h) => h.role === 'chaval');
    const bad = shuffle(Array.from({ length: ROWS }, (_, i) => i)).slice(0, 2);
    return Array.from({ length: ROWS }, (_, i) => {
      const h = kids[i % kids.length];
      const grams = int(3, 12);
      const price = int(6, 12);
      const right = grams * price;
      const off = pick([10, price, price, 2, 5].filter((x) => x < right));
      return { name: IC.State.firstName(h.name), face: h.face, g: grams, p: price, n: bad.includes(i) ? right - off : right, wrong: bad.includes(i), on: false };
    });
  }

  function paint() {
    root().innerHTML = `
      <div class="ow-box">
        <header><div><h2 id="ow-title">Cuadrar la caja</h2><p>Toca los sobres que no suman</p></div><b id="ow-time" aria-label="Segundos que quedan">${TIME}</b><button class="tn-quit" data-ow="quit">Dejarlo</button></header>
        <div class="ow-line"><i></i></div>
        <div class="ow-sheet">
          <ol>${g.rows
            .map(
              (r, i) => `<li><button data-ow="row" data-i="${i}" aria-pressed="false">${IC.Portraits.renderPortrait(r.face, { size: 50, name: r.name })}<span><small>${esc(r.name)}</small><strong>${r.g} g × ${r.p} €</strong></span><em>${r.n} €</em></button></li>`
            )
            .join('')}</ol>
          <button class="btn btn-green ow-done" data-ow="done">Cerrar la caja</button>
          <div class="ow-cover"><p>Dos sobres traen menos de lo que ponen. ¿Cuáles?</p><button class="btn btn-amber" data-ow="go">Empezar</button></div>
        </div>
      </div>`;
  }

  function loop(ts) {
    if (!g || g.mode !== 'play') return;
    const dt = g.last ? Math.min(0.1, (ts - g.last) / 1000) : 0;
    g.last = ts;
    g.left = Math.max(0, g.left - dt);
    $('#ow-time').textContent = Math.ceil(g.left);
    $('.ow-line i').style.transform = `scaleX(${g.left / TIME})`;
    if (!g.left) finish();
    else g.raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (!g || g.mode !== 'play') return;
    g.mode = 'wait';
    cancelAnimationFrame(g.raf);
    const right = g.rows.filter((r) => r.wrong && r.on).length;
    const bad = g.rows.filter((r) => !r.wrong && r.on).length;
    const game = g;
    g.hooks.whenDone(g.hooks.send(right, 2, bad), (res) => {
      if (g !== game) return;
      if (!res.ok) {
        const { hooks } = g;
        close();
        hooks.done(res);
        return;
      }
      g.mode = 'end';
      g.res = res;
      show(res);
    });
  }

  function show(res) {
    const all = res.hit === res.all && !res.bad;
    root().querySelectorAll('[data-ow="row"]').forEach((el, i) => {
      const r = g.rows[i];
      el.disabled = true;
      el.classList.toggle('good', r.wrong && r.on);
      el.classList.toggle('missed', r.wrong && !r.on);
      el.classList.toggle('bad', !r.wrong && r.on);
      if (r.wrong) el.querySelector('em').innerHTML = `${r.n} € <small>faltan ${r.g * r.p - r.n}</small>`;
    });
    $('.ow-done').outerHTML = `
      <div class="ow-end"><strong>${all ? 'Cuadra todo' : res.hit ? 'Casi cuadra' : 'Algo no cuadra'}</strong>
        <p>${res.got ? `Recoges ${euros(res.got)}. ` : ''}${res.found ? `Y aparecen ${euros(res.found)} que faltaban.` : 'Lo que falta se queda sin aparecer.'}</p>
        <button class="btn btn-amber" data-ow="close">Seguir</button></div>`;
    $('.ow-end .btn').focus({ preventScroll: true });
    $('.ow-end').scrollIntoView({ block: 'nearest' });
    if (IC.FX) IC.FX.playSfx(res.got || res.found ? 'cash' : 'click');
  }

  function open(hooks) {
    close();
    const state = hooks.state();
    if (IC.Own.booksWhy(state)) return;
    IC.Phone.toggle(false);
    g = { hooks, rows: sheet(state), left: TIME, last: 0, raf: 0, mode: 'ready' };
    root().classList.remove('hidden');
    paint();
    $('[data-ow="go"]').focus({ preventScroll: true });
  }

  function close() {
    if (g) cancelAnimationFrame(g.raf);
    g = null;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  document.addEventListener('DOMContentLoaded', () => {
    root().addEventListener('click', (e) => {
      const b = e.target.closest('[data-ow]');
      if (!g || !b || b.disabled) return;
      const what = b.dataset.ow;
      if (what === 'quit') close();
      else if (what === 'go') {
        $('.ow-cover').remove();
        g.mode = 'play';
        g.raf = requestAnimationFrame(loop);
      } else if (what === 'row' && g.mode === 'play') {
        const r = g.rows[b.dataset.i];
        r.on = !r.on;
        b.setAttribute('aria-pressed', r.on);
        if (IC.FX) IC.FX.playSfx('click');
      } else if (what === 'done') finish();
      else if (what === 'close') {
        const { hooks, res } = g;
        close();
        hooks.done(Object.assign({}, res, { message: '' }));
      }
    });
    root().addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !g) return;
      e.stopPropagation();
      if (g.mode !== 'end') close();
      else $('[data-ow="close"]').click();
    });
  });

  IC.OwnUI = {
    tab: () => tab, setTab: (id) => {
      tab = id;
    },
    tabs, panel, open, close, isOpen, _test: { game: () => g },
  };
})(window);
