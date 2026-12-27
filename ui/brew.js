// Imperio Criminal — ui/brew.js
// Tu mesa del laboratorio, en tu ficha de la banda, y el juego de las capas: se copia el frasco de El Profesor echando
// colores uno encima de otro. Sirve para la clase de los domingos y para mezclar tus lotes. El repaso es ui/belt.js.
// Las reglas están en core/brew.js, los colores y las frases en data/brew.js y los estilos en brew.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const B = IC.Brew;
  const L = IC.Lab;
  const D = IC.BrewData;
  const LD = IC.LabData;
  const A = IC.LabArt;
  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const hm = (v) => IC.State.formatVirtualHM(v);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id];

  // =========================================================================
  // TU MESA
  // =========================================================================
  const choice = { item: '', size: 'small', mat: 'base' };
  let sure = false; // Has tocado «Tirarlo»

  function chosen(state) {
    const list = B.knows(state);
    if (!list.includes(choice.item)) choice.item = list[list.length - 1] || '';
    if (B.sizeLock(state, choice.size)) choice.size = 'small';
    return choice;
  }

  let art = { key: '', back: '', front: '' };
  function scene(state) {
    const b = B.read(state).batch;
    const p = B.progress(state);
    const o = { i: 4, gear: 0, hood: state.lab.hood, item: b ? b.item : '', phase: !b ? 0 : p < 1 ? 1 : 3, p: 1, on: !!b, stamp: { shape: state.lab.stamp.shape, color: state.lab.stamp.color } };
    const key = JSON.stringify(o);
    if (art.key !== key) art = { key, back: A.back(o), front: A.front(o) };
    return `<div class="hq-room lb-room pf-room">${art.back}${state.face ? `<span class="lb-who">${IC.FaceUI.mine(state, 130)}</span>` : ''}${art.front}${b ? `<em>${p < 1 ? `Reposa hasta las ${hm(b.readyV)}` : 'Listo para repasar'}</em><i class="hq-bar"><b style="width:${Math.round(p * 100)}%"></b></i>` : ''}</div>`;
  }

  function lesson(state) {
    const { why } = B.classLock(state);
    const id = B.nextOf(state);
    return `
      <section class="cw-job"><h4>La clase del domingo</h4>
        <div class="ow-row pf-class">${IC.Portraits.renderPortrait('ms_profe', { size: 64, name: 'El Profesor' })}
          <p>${id ? `Toca aprender a hacer <strong>${esc(L.inText(id))}</strong>.` : 'Ya te ha enseñado todo lo que se puede hacer aquí. Ir a repasar también cuenta para tu oficio.'}</p>
          <button class="btn btn-amber" data-action="brew-class" ${why ? 'disabled' : ''}>${why ? esc(why) : `Ir a clase (${B.CLASS_ENERGY} de energía)`}</button></div>
      </section>`;
  }

  function resting(state, b) {
    const f = B.forecast(state, b);
    const why = B.checkWhy(state);
    return `
      <p class="pf-now"><strong>${L.amount(b.item, b.units)} de ${esc(L.inText(b.item))}</strong>${B.ready(state) ? 'Quita lo que haya salido mal y al almacén.' : 'Reposa sin ayuda. Puedes irte a otra cosa.'}</p>
      ${IC.LabUI.qualityBar(f, 'Sin repasar saldría de calidad')}
      <button class="btn btn-amber pf-go" data-action="brew-check" ${why ? 'disabled' : ''}>${esc(why || 'Repasarlo y guardarlo')}</button>
      ${sure ? '<div class="cw-sure"><p>¿Tirar este lote? Pierdes el material y no se puede recuperar.</p><button class="btn btn-danger" data-action="brew-toss">Tirarlo</button><button class="btn btn-secondary" data-action="brew-sure">Dejarlo</button></div>' : '<button class="btn btn-ghost pf-drop" data-action="brew-sure">Tirar este lote</button>'}`;
  }

  function making(state) {
    const c = chosen(state);
    const know = B.knows(state);
    if (!know.length) return '<p class="cw-none">Todavía no sabes hacer nada. Empieza por ir a clase.</p>';
    const f = B.preview(state, c.item, c.size, c.mat);
    const why = B.mixWhy(state, c.item, c.size, c.mat);
    const mat = state.lab.mat;
    const short = mat[c.mat] < f.boxes;
    const sizes = Object.entries(LD.SIZES).filter(([id]) => !B.sizeLock(state, id));
    const last = B.read(state).last;
    return `
      <div class="lb-goods pf-goods" role="group" aria-label="Qué haces">${know.map((id) => `<button data-action="brew-pick" data-id="item" data-choice="${id}" class="${id === c.item ? 'on' : ''}" aria-pressed="${id === c.item}">${A.icon(id, 44, state.lab.stamp)}<strong>${esc(L.nameOf(id))}</strong></button>`).join('')}</div>
      ${sizes.length > 1 ? IC.LabUI.seg('Lote', 'brew-pick', 'size', c.size, sizes.map(([id, z]) => [id, z.label])) : ''}
      ${IC.LabUI.seg('Material', 'brew-pick', 'mat', c.mat, Object.entries(LD.BOXES).map(([id, x]) => [id, x.label, mat[id] ? `${mat[id]} ${mat[id] === 1 ? 'caja' : 'cajas'}` : 'no queda']))}
      ${IC.LabUI.qualityBar(f, 'Saldría de calidad')}
      <dl class="cw-tiles"><div><dt>Saldrían</dt><dd>${L.amount(c.item, f.units)}</dd></div><div><dt>Vale unos</dt><dd>${euros(f.value)}</dd></div><div><dt>Reposa</dt><dd>${IC.State.dots((Math.round((f.rest / 60) * 10) / 10).toString().replace('.', ','))} h</dd></div></dl>
      <button class="btn btn-amber pf-go" data-action="brew-mix" ${why ? 'disabled' : ''}>${why ? esc(why) : `Mezclar (${B.MIX_ENERGY} de energía)`}</button>
      ${short ? '<button class="btn btn-secondary pf-go" data-action="goto-lab">Pedir material en el laboratorio</button>' : ''}
      ${last ? `<p class="cw-small">Lo último: ${L.amount(last.item, last.units)} de ${esc(L.inText(last.item))}, calidad ${esc(quality(last.q).name.toLowerCase().replace('+', ''))}.</p>` : sizes.length < 2 ? '<p class="cw-small">Con más oficio podrás hacer lotes más grandes.</p>' : ''}`;
  }

  const panel = (state) => {
    const b = B.read(state).batch;
    return `<section class="cw-job pf-desk"><h4>Tu mesa <span>Solo tuya</span></h4>${scene(state)}${b ? resting(state, b) : making(state)}</section>${lesson(state)}`;
  };

  // La tarjeta del laboratorio que lleva a tu mesa
  function card(state) {
    if (!B.open(state)) return '';
    const b = B.read(state).batch;
    const text = b ? (B.ready(state) ? 'Tu lote está listo para repasar' : `Tu lote reposa hasta las ${hm(b.readyV)}`) : B.knows(state).length ? 'Está libre' : 'Antes, ve a clase el domingo';
    return `
      <section class="pf-card" id="lb-mine">${b ? A.icon(b.item, 46, state.lab.stamp) : IC.CrewUI.art('matraz')}<p><strong>Tu mesa</strong>${esc(text)}</p>
        <button class="btn ${b && B.ready(state) ? 'btn-amber' : 'btn-secondary'}" data-action="brew-desk">Ir</button></section>`;
  }

  // =========================================================================
  // EL JUEGO DE LAS CAPAS
  // =========================================================================
  const TIME = 45;
  const TOP = 62; // El frasco, en un lienzo de 400 x 400
  const FLOOR = 366;
  const TALL = FLOOR - TOP;
  const SLOW = 0.13; // Lo que cae por segundo al abrir la botella, y con ella ya volcada
  const FAST = 0.3;
  const DRIP = 0.011; // Lo que gotea al soltar
  const INK = '#14100d';
  const root = () => document.getElementById('modal-brew');
  const $ = (sel) => root().querySelector(sel);
  const isOpen = () => !root().classList.contains('hidden');
  const covered = () => IC.PoliceUI.isOpen() || IC.JobsUI.isOpen() || !document.getElementById('modal-event').classList.contains('hidden');

  // { hooks, kind: class | batch, goal: [{ c, h }], mine: [{ c, h }], hold, drip, dripC, since, wrong, notes, left, last, raf, mode: ready | play | wait | end }
  let g = null;
  const sum = (list) => list.reduce((n, x) => n + x.h, 0);

  function pattern(n) {
    const ids = Object.keys(D.COLORS);
    const list = [];
    const total = rand(0.78, 0.92);
    const parts = Array.from({ length: n }, () => rand(0.75, 1.35));
    const all = parts.reduce((a, b) => a + b, 0);
    parts.forEach((p) => {
      const prev = list.length ? list[list.length - 1].c : '';
      list.push({ c: pick(ids.filter((x) => x !== prev)), h: (total * p) / all });
    });
    return list;
  }

  const DEFS = `<defs>
    <pattern id="pf-puntos" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.6" fill="#fff" opacity=".5"/><circle cx="13" cy="12" r="1.7" fill="#fff" opacity=".4"/></pattern>
    <pattern id="pf-rayas" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M-3 9L9-3M3 15L15 3" stroke="#fff" stroke-width="2.4" opacity=".34"/></pattern>
    <pattern id="pf-olas" width="22" height="12" patternUnits="userSpaceOnUse"><path d="M0 6c4-5 7-5 11 0s7 5 11 0" fill="none" stroke="#fff" stroke-width="2.2" opacity=".42"/></pattern>
    <pattern id="pf-cruces" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M4 8h8M8 4v8" stroke="#fff" stroke-width="2.2" opacity=".42"/></pattern>
    <clipPath id="pf-in"><path d="M-46 ${TOP}H46V${FLOOR - 24}Q46 ${FLOOR} 22 ${FLOOR}H-22Q-46 ${FLOOR} -46 ${FLOOR - 24}z"/></clipPath></defs>`;

  function fill(list) {
    let y = FLOOR;
    const rows = list.map((x) => {
      const h = x.h * TALL;
      y -= h;
      return `<rect x="-46" y="${y.toFixed(1)}" width="92" height="${(h + 0.6).toFixed(1)}" fill="${D.COLORS[x.c].hex}"/><rect x="-46" y="${y.toFixed(1)}" width="92" height="${h.toFixed(1)}" fill="url(#pf-${D.COLORS[x.c].mark})"/><path d="M-46 ${y.toFixed(1)}H46" stroke="${INK}" stroke-width="2.4" opacity=".55"/>`;
    });
    return `<g clip-path="url(#pf-in)">${rows.join('')}</g>`;
  }
  const glass = `<path d="M-60 ${TOP - 8}q0-8 9-8H51q9 0 9 8t-9 8h-3V${FLOOR - 24}Q48 ${FLOOR + 2} 22 ${FLOOR + 2}H-22Q-48 ${FLOOR + 2} -48 ${FLOOR - 24}V${TOP}h-3q-9 0-9-8z" fill="#dff0ea" fill-opacity=".1" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-35 ${TOP + 16}V${FLOOR - 46}" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".3"/>`;
  const stand = `<path d="M-74 ${FLOOR + 4}H74v13H-74z" fill="#8a5a30" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  const bottle = (id) => {
    const c = D.COLORS[id];
    return `<svg viewBox="0 0 60 78" aria-hidden="true"><path d="M22 4h16v15l12 14v36q0 6-6 6H16q-6 0-6-6V33l12-14z" fill="${c.hex}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M12 39h36v23H12z" fill="#f9ecce" stroke="${INK}" stroke-width="3"/><path d="M15 42h30v17H15z" fill="${c.hex}"/><path d="M15 42h30v17H15z" fill="url(#pf-${c.mark})"/><path d="M20 2h20v9H20z" fill="#5d4a3a" stroke="${INK}" stroke-width="3.500"/></svg>`;
  };

  function paint() {
    const lesson2 = g.kind === 'class';
    root().innerHTML = `
      <div class="ow-box pf-box">
        <header>${IC.Portraits.renderPortrait('ms_profe', { size: 54, name: 'El Profesor' })}<div><h2 id="pf-title">${lesson2 ? 'Clase con El Profesor' : `Mezclar ${esc(L.inText(g.item))}`}</h2><p>Que tu frasco quede como el suyo</p></div><b id="pf-time" aria-label="Segundos que quedan">${TIME}</b><button class="tn-quit" data-pf="quit">Dejarlo</button></header>
        <div class="ow-line"><i></i></div>
        <div class="pf-play">
          <svg class="pf-svg" viewBox="28 8 344 384" role="img" aria-label="El frasco de El Profesor y el tuyo">${DEFS}
            <g transform="translate(112 0)">${stand}${fill(g.goal)}${glass}<text y="34">El suyo</text></g>
            <g transform="translate(288 0)">${stand}<path class="pf-jet" d="M0 0V0" stroke-width="11" stroke-linecap="round"/><g class="pf-mine"></g>${glass}<text y="34">El tuyo</text></g>
          </svg>
          <div class="pf-pops" aria-live="polite"></div>
          <div class="ow-cover"><p>${lesson2 && !B.read(g.hooks.state()).know.length ? 'Mantén pulsada una botella para echar y suelta a la altura del suyo. De abajo arriba.' : `${g.goal.length} capas, de abajo arriba.`}</p><button class="btn btn-amber" data-pf="go">Empezar</button></div>
        </div>
        <div class="pf-pads">${Object.keys(D.COLORS).map((id) => `<button data-pour="${id}">${bottle(id)}<span>${D.COLORS[id].name}</span></button>`).join('')}</div>
        <button class="btn btn-green pf-done" data-pf="done" disabled>Ya está</button>
      </div>`;
  }

  function draw() {
    $('.pf-mine').innerHTML = fill(g.mine);
    const jet = $('.pf-jet');
    const c = g.hold || (g.drip > 0 && g.dripC);
    jet.setAttribute('d', c ? `M0 ${TOP - 40}V${(FLOOR - sum(g.mine) * TALL).toFixed(1)}` : 'M0 0');
    if (c) jet.setAttribute('stroke', D.COLORS[c].hex);
    jet.style.opacity = c ? 1 : 0;
    $('[data-pf="done"]').disabled = g.mine.length < g.goal.length || !!g.hold;
  }

  function pop(kind, text) {
    const el = $('.pf-pops');
    if (!el) return;
    const tag = document.createElement('span');
    tag.className = kind;
    tag.textContent = text;
    el.replaceChildren(tag);
  }
  const beep = (...a) => IC.FX && IC.FX.note && IC.FX.note(...a);

  // Lo cerca que ha quedado una capa de la suya: 1 es clavada
  const near = (i) => (g.mine[i] ? clamp(1 - (Math.abs(sum(g.mine.slice(0, i + 1)) - sum(g.goal.slice(0, i + 1))) - 0.014) / 0.1, 0, 1) : 0);
  function judge(i) {
    const n = near(i);
    const over = sum(g.mine.slice(0, i + 1)) > sum(g.goal.slice(0, i + 1));
    if (n >= 0.95) pop('perfect', '¡Clavada!');
    else if (n >= 0.55) pop('good', 'Bien');
    else pop('miss', over ? 'Demasiado' : 'Poco');
    beep(n >= 0.55 ? 420 + i * 70 : 150, 140, n >= 0.55 ? 'triangle' : 'sawtooth', 0.07);
  }

  function down(id) {
    if (!g || g.mode !== 'play' || g.hold || covered()) return;
    const at = g.mine.length;
    const last = at && g.mine[at - 1];
    if (last && last.c === id) g.mine.length = at;
    else if (g.goal[at] && g.goal[at].c === id) {
      g.mine.push({ c: id, h: 0 });
    } else {
      g.wrong += 1;
      pop('miss', at >= g.goal.length ? 'Ya están todas' : 'Esa no toca');
      beep(130, 180, 'sawtooth', 0.05);
      return;
    }
    g.drip = 0;
    g.hold = id;
    g.since = 0;
    const b = $(`[data-pour="${id}"]`);
    if (b) b.classList.add('on');
  }
  function up() {
    if (!g || !g.hold) return;
    g.dripC = g.hold;
    g.drip = DRIP;
    g.hold = '';
    root().querySelectorAll('[data-pour].on').forEach((b) => b.classList.remove('on'));
  }
  function pour(n) {
    const room = 0.985 - sum(g.mine);
    g.mine[g.mine.length - 1].h += Math.min(n, Math.max(0, room));
  }

  function loop(ts) {
    if (!g || g.mode !== 'play') return;
    const dt = g.last ? Math.min(0.05, (ts - g.last) / 1000) : 0;
    g.last = ts;
    if (covered()) up();
    else {
      g.left = Math.max(0, g.left - dt);
      if (g.hold) {
        g.since += dt;
        pour(dt * (SLOW + (FAST - SLOW) * clamp(g.since / 0.8, 0, 1)));
      } else if (g.drip > 0) {
        const n = Math.min(g.drip, dt * 0.06);
        pour(n);
        g.drip -= n;
        if (g.drip <= 0.0001) {
          g.drip = 0;
          judge(g.mine.length - 1);
        }
      }
      $('#pf-time').textContent = Math.ceil(g.left);
      $('.ow-line i').style.transform = `scaleX(${g.left / TIME})`;
      draw();
      if (!g.left) return finish();
    }
    g.raf = requestAnimationFrame(loop);
  }

  const score = () => clamp(g.goal.reduce((n, _, i) => n + near(i), 0) / g.goal.length - g.wrong * 0.05, 0, 1);

  function finish() {
    if (!g || g.mode !== 'play') return;
    up();
    g.mode = 'wait';
    cancelAnimationFrame(g.raf);
    const game = g;
    g.hooks.whenDone(g.hooks.send(score()), (res) => {
      if (g !== game) return;
      if (!res || !res.ok) {
        close();
        game.hooks.done(res);
        return;
      }
      g.mode = 'end';
      show(res);
      game.hooks.done(Object.assign({}, res, { message: '' }));
    });
  }

  function show(res) {
    const lesson2 = g.kind === 'class';
    const tone = res.hand >= 0.8 ? 'bien' : res.hand >= 0.45 ? 'medio' : 'mal';
    const end = document.createElement('div');
    end.className = 'pf-end';
    const fact = lesson2
      ? res.item ? `${A.icon(res.item, 58, g.hooks.state().lab.stamp)}<strong>Ya sabes hacer ${esc(L.inText(res.item))}</strong>` : '<strong>Buen repaso</strong>'
      : `${A.icon(g.item, 58, g.hooks.state().lab.stamp)}<strong>Reposa hasta las ${hm(res.readyV)}</strong>`;
    end.innerHTML = `
      <p class="pf-mark ${tone}">${{ bien: 'Muy bien', medio: 'Bastante bien', mal: 'Regular' }[tone]}</p>
      <blockquote>${IC.Portraits.renderPortrait('ms_profe', { size: 74, name: 'El Profesor', mood: tone === 'mal' ? 'neutral' : 'happy' })}<span>${esc(pick(D.SAID[g.kind][tone]))}</span></blockquote>
      <div class="pf-fact">${fact}</div>
      <button class="btn btn-amber" data-pf="close">Seguir</button>`;
    $('.pf-box').append(end);
    end.querySelector('.btn').focus({ preventScroll: true });
    if (IC.FX) IC.FX.playSfx(tone === 'mal' ? 'click' : 'stamp');
  }

  // hooks: { state(), send(nota), whenDone(res, fn), done(res) }
  function open(hooks, kind) {
    close();
    const state = hooks.state();
    const c = chosen(state);
    if (kind === 'class' ? B.classLock(state).why : B.mixWhy(state, c.item, c.size, c.mat)) return;
    const n = kind === 'class' ? 3 + Math.min(2, Math.floor(B.read(state).know.length / 2)) : { small: 3, normal: 4, big: 5 }[c.size];
    IC.Phone.toggle(false);
    g = { hooks, kind, item: c.item, goal: pattern(n), mine: [], hold: '', drip: 0, dripC: '', since: 0, wrong: 0, left: TIME, last: 0, raf: 0, mode: 'ready' };
    root().classList.remove('hidden');
    paint();
    draw();
    $('[data-pf="go"]').focus({ preventScroll: true });
  }

  function close() {
    if (g) cancelAnimationFrame(g.raf);
    g = null;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  document.addEventListener('DOMContentLoaded', () => {
    const el = root();
    const KEYS = Object.keys(D.COLORS);
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-pour]');
      if (!b || e.button > 0) return;
      e.preventDefault();
      down(b.dataset.pour);
    });
    ['pointerup', 'pointercancel', 'blur'].forEach((t) => window.addEventListener(t, up));
    el.addEventListener('contextmenu', (e) => e.target.closest('[data-pour]') && e.preventDefault());
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pf]');
      if (!g || !b || b.disabled) return;
      const what = b.dataset.pf;
      if (what === 'quit' || what === 'close') close();
      else if (what === 'done') finish();
      else if (what === 'go') {
        $('.ow-cover').remove();
        g.mode = 'play';
        g.raf = requestAnimationFrame(loop);
      }
    });
    // Con el teclado: del 1 al 4, o la barra espaciadora sobre una botella
    document.addEventListener('keydown', (e) => {
      if (!g || !isOpen() || covered()) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
        return;
      }
      const on = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.pour : '';
      const id = KEYS[Number(e.key) - 1] || ((e.key === ' ' || e.key === 'Enter') && on);
      if (!id || g.mode !== 'play') return;
      e.preventDefault();
      if (!e.repeat) down(id);
    }, true);
    document.addEventListener('keyup', () => g && up());
  });

  // =========================================================================
  // LOS BOTONES
  // =========================================================================
  // Devuelve true si hay que volver a pintar
  function click(action, btn) {
    if (action === 'brew-sure') sure = !sure;
    else {
      sure = false;
      choice[btn.dataset.id] = btn.dataset.choice;
    }
    return true;
  }

  IC.BrewUI = { panel, card, open, close, isOpen, click, chosen, reset: () => (sure = false), _test: { game: () => g, down, up, score, near } };
})(window);
