// Imperio Criminal — ui/train.js
// La ventana donde se entrena: el marco, la barra de progreso, los toques (dedo, ratón o teclado) y el resumen del final.
// Cada minijuego está en ui/traingames.js, sus textos en data/training.js, las reglas en core/skills.js y los estilos en train.css.
// El reloj del juego sigue corriendo mientras juegas: aquí no se espera a nada, avanzas tú con cada acierto.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const root = () => document.getElementById('modal-train');
  const $ = (sel) => root().querySelector(sel);
  const isOpen = () => !root().classList.contains('hidden');
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const note = (...args) => IC.FX && IC.FX.note && IC.FX.note(...args);
  const buzz = (ms) => {
    if (navigator.vibrate && !calm()) navigator.vibrate(ms);
  };

  // Lo que está abierto: { hooks, id, def, play, game, mode, reps, perfect, run, best, seen, t, last, raf, pressed }
  // mode: ready (falta empezar) | play | pause | wait (última repetición mandada) | end
  let g = null;

  // Algo más importante delante: un control, un encargo o una carta que decidir
  const covered = () => IC.PoliceUI.isOpen() || IC.JobsUI.isOpen() || !document.getElementById('modal-event').classList.contains('hidden');
  const act = () => (g.hooks.state().skills || {}).act;

  // =========================================================================
  // EL MARCO
  // =========================================================================
  function lineOf(done) {
    const a = act();
    const lines = a && a.mate ? [g.def.mateLine.replace('{n}', IC.State.firstName(a.mateName))].concat(g.def.lines) : g.def.lines;
    return lines[Math.min(lines.length - 1, Math.floor(done * lines.length))];
  }

  // Lo que llevas hecho. En la charla manda el reloj; en lo demás, los aciertos
  const doneNow = () => (g.def.mins ? (act() ? IC.Skills.doneOf(g.hooks.state()) : 1) : clamp(g.reps / g.def.reps, 0, 1));

  function countText() {
    if (g.def.mins) {
      const a = act();
      const left = a ? Math.max(0, Math.ceil(a.endV - g.hooks.state().worldMinutes)) : 0;
      return left > 0 ? `Quedan ${left} min` : 'Ya está';
    }
    return `${g.reps} de ${g.def.reps}`;
  }

  function paint() {
    const a = act();
    const { play, def } = g;
    const face = a && a.mate ? IC.Portraits.renderPortrait(a.mate, { size: 54, mood: 'happy', name: a.mateName }) : `<span class="tr-ico">${IC.SkillsUI.icon(def.stat)}</span>`;
    const pads = Array.isArray(play.pad) ? play.pad : play.pad ? [play.pad] : [];
    root().innerHTML = `
      <div class="tn-box act-${g.id}">
        <header class="tn-head">
          ${face}
          <div><h2 id="tn-title">${esc(def.doing)}</h2><p id="tn-line">${esc(lineOf(doneNow()))}</p></div>
          <button class="tn-quit" data-tn="quit">${def.mins ? 'Cerrar' : 'Dejarlo'}</button>
        </header>
        <div class="tn-bar"><i id="tn-fill"></i><span id="tn-count"></span><b id="tn-run"></b></div>
        <div class="tn-stage" id="tn-stage">
          <div class="tn-art" id="tn-art"></div>
          <div class="tn-pops" id="tn-pops" aria-hidden="true"></div>
          <div class="tn-cover" id="tn-cover"></div>
        </div>
        ${pads.length ? `<footer class="tn-pads">${pads.map((p, i) => `<button data-pad="${pads.length > 1 ? (i ? 1 : -1) : 0}"><span>${esc(p)}</span></button>`).join('')}</footer>` : ''}
      </div>`;
    progress();
  }

  function cover(title, text, small) {
    const el = $('#tn-cover');
    el.classList.toggle('hidden', !title);
    el.innerHTML = title ? `<p>${esc(text)}</p><button class="btn btn-amber" data-tn="go">${esc(title)}</button>${small ? `<small>${esc(small)}</small>` : ''}` : '';
  }

  function progress() {
    const done = doneNow();
    $('#tn-fill').style.width = `${done * 100}%`;
    $('#tn-count').textContent = countText();
    $('#tn-run').textContent = g.run >= 3 ? `${g.run} seguidos` : '';
    const line = $('#tn-line');
    const text = lineOf(done);
    if (line.textContent !== text) line.textContent = text;
  }

  // Un letrero que sube y se va. x, y: dónde, en tanto por uno del dibujo
  function pop(text, kind, x, y) {
    const el = document.createElement('span');
    el.className = kind;
    el.textContent = text;
    el.style.left = `${clamp(x === undefined ? 0.5 : x, 0.16, 0.84) * 100}%`;
    el.style.top = `${clamp(y === undefined ? 0.4 : y, 0.1, 0.9) * 100}%`;
    $('#tn-pops').append(el);
    setTimeout(() => el.remove(), 850);
  }

  // =========================================================================
  // LO QUE LE CUENTAN LOS MINIJUEGOS
  // =========================================================================
  function hit(kind, o) {
    if (!g || g.mode !== 'play') return;
    const { text, x, y } = o || {};
    g.reps += 1;
    g.run += 1;
    g.best = Math.max(g.best, g.run);
    if (kind === 'perfect') g.perfect += 1;
    pop(text || pick(IC.TrainData.SHOUTS[kind]), kind, x, y);
    // Cada acierto seguido suena un poco más agudo
    const f = 392 * Math.pow(2, Math.min(12, [0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, g.run - 1)]) / 12);
    note(f, 170, 'triangle', 0.09);
    if (kind === 'perfect') note(f * 1.5, 220, 'sine', 0.06);
    buzz(kind === 'perfect' ? 22 : 12);
    if (!g.def.mins && g.reps >= g.def.reps) setMode('wait');
    const mine = g;
    g.hooks.whenDone(g.hooks.rep(kind), (res) => {
      if (g !== mine) return;
      if (res && res.over) finish(res);
      else if (g.mode === 'wait') close(); // El anfitrión no ha contestado
      else progress();
    });
    if (g === mine && g.mode !== 'end') progress();
  }

  function miss(text, o) {
    if (!g || g.mode !== 'play') return;
    g.run = 0;
    pop(text, 'miss', (o || {}).x, (o || {}).y);
    note(120, 190, 'sawtooth', 0.05);
    buzz(40);
    if (!calm()) {
      const el = $('#tn-stage');
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
    }
    progress();
  }

  // =========================================================================
  // EL BUCLE
  // =========================================================================
  function setMode(mode) {
    g.mode = mode;
    root().dataset.mode = mode;
    $('#tn-art').inert = mode !== 'play';
    if (mode === 'play') {
      cover('');
      g.last = 0;
      cancelAnimationFrame(g.raf);
      g.raf = requestAnimationFrame(loop);
    } else {
      release();
      if (mode === 'pause') cover('Seguir', 'En pausa', '');
    }
  }

  function loop(ts) {
    if (!g || g.mode !== 'play') return;
    if (covered()) return setMode('pause');
    const dt = g.last ? Math.min(0.05, (ts - g.last) / 1000) : 0;
    g.last = ts;
    g.t += dt;
    g.game.frame(dt, g.t);
    if (g && g.mode === 'play') g.raf = requestAnimationFrame(loop);
  }

  function press(p) {
    if (!g || g.mode !== 'play') return;
    g.pressed = p.side || 1;
    root().querySelectorAll('[data-pad]').forEach((b) => b.classList.toggle('on', Number(b.dataset.pad) === 0 || Number(b.dataset.pad) === p.side));
    if (g.game.down) g.game.down(p);
  }

  function release() {
    if (!g || !g.pressed) return;
    g.pressed = 0;
    root().querySelectorAll('[data-pad]').forEach((b) => b.classList.remove('on'));
    if (g.game.up) g.game.up();
  }

  // El toque, en tanto por uno del dibujo
  function pointOf(e, pad) {
    const box = $('#tn-stage').getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    return { x, y, side: pad ? Number(pad.dataset.pad) || (x < 0.5 ? -1 : 1) : x < 0.5 ? -1 : 1, onPad: !!pad, target: e.target };
  }

  function onDown(e) {
    if (!g || e.button > 0 || g.mode === 'end') return;
    if (e.target.closest('[data-tn]')) return;
    const pad = e.target.closest('[data-pad]');
    if (!pad && !e.target.closest('#tn-stage')) return;
    e.preventDefault();
    if (g.mode === 'ready') return start();
    if (g.mode === 'pause') return setMode('play');
    press(pointOf(e, pad));
  }

  function onClick(e) {
    const b = e.target.closest('[data-tn]');
    if (!b || !g) return;
    if (b.dataset.tn === 'go') g.mode === 'pause' ? setMode('play') : start();
    else if (b.dataset.tn === 'close') close();
    else quit();
  }

  const KEYS = { Space: 0, Enter: 0, ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: 0 };
  function onKey(e) {
    if (!g || !isOpen() || covered()) return;
    if (e.code === 'Escape') {
      e.stopPropagation();
      if (g.mode === 'end') close();
      else quit();
      return;
    }
    if (KEYS[e.code] === undefined) return;
    // Quien va con el tabulador pulsa el botón que tiene señalado
    if (e.target.closest('#modal-train button:not([data-pad])')) {
      e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (g.mode === 'ready') start();
    else if (g.mode === 'pause') setMode('play');
    else if (g.mode === 'end') close();
    else press({ x: 0.5, y: 0.5, side: KEYS[e.code], onPad: true, key: true });
  }

  function onKeyUp(e) {
    if (g && isOpen() && KEYS[e.code] !== undefined) release();
  }

  function start() {
    if (IC.FX) IC.FX.playSfx('click');
    setMode('play');
  }

  // =========================================================================
  // ABRIR, CERRAR Y EL FINAL
  // =========================================================================
  // hooks: { state(), rep(kind), stop(), whenDone(res, fn), done(res) }
  function open(id, hooks) {
    close();
    const def = IC.Skills.ACTS[id];
    const make = IC.TrainGames[id];
    if (!def || !make) return;
    const st = hooks.state();
    const a = (st.skills || {}).act;
    g = { id, hooks, def, play: IC.TrainData.PLAY[id], reps: a && a.id === id ? a.reps : 0, perfect: a && a.id === id ? a.perfect : 0, run: 0, best: 0, seen: !!a, t: 0, last: 0, raf: 0, pressed: 0 };
    root().classList.remove('hidden');
    paint();
    const level = clamp(((st.stats || {})[def.stat] - IC.Skills.START) / (IC.Skills.MAX - IC.Skills.START), 0, 1) || 0;
    g.game = make({ el: $('#tn-art'), state: st, level, hit, miss, pop, note, calm: calm(), rep: () => g.reps, total: def.reps || 10 });
    g.game.frame(0, 0);
    setMode('ready');
    const hover = window.matchMedia('(hover: hover)').matches;
    cover(g.reps && !def.mins ? 'Seguir' : 'Empezar', g.play.how, hover ? g.play.key : '');
    $('[data-tn="go"]').focus({ preventScroll: true });
  }

  function close() {
    if (g) cancelAnimationFrame(g.raf);
    g = null;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  // Salir antes de tiempo: la charla sigue sola; lo demás se queda en lo que llevas hecho
  function quit() {
    if (!g) return;
    const { def, hooks } = g;
    const over = g.mode === 'end';
    close();
    if (!def.mins && !over) hooks.stop();
  }

  function finish(res) {
    setMode('end');
    const { def, id } = g;
    const fine = res.flair >= 15;
    const name = IC.Catalog.STATS_META[res.stat].name.split(' /')[0];
    const [ok, great] = IC.TrainData.ENDINGS[id];
    const unit = g.play.unit;
    const facts = [];
    if (unit && !res.early) facts.push(`${def.reps} ${unit[1]}${g.perfect ? `, ${g.perfect} ${g.perfect === 1 ? 'clavada' : 'clavadas'}` : ''}`);
    if (!unit && g.reps) facts.push(`${g.reps} ${g.reps === 1 ? 'vecino contento' : 'vecinos contentos'}`);
    if (res.flair) facts.push(`Un ${res.flair}% más por hacerlo fino`);
    if (res.streak > 1) facts.push(`Llevas ${res.streak} días de racha`);
    if (res.note) facts.push(res.note);
    const levels = (res.levels || []).map((u) => `<p class="tn-level">¡${esc(IC.Catalog.STATS_META[u.stat].name.split(' /')[0])} nivel ${u.level}! ${esc(IC.Skills.title(u.stat, u.level))}.</p>`).join('');
    const pads = $('.tn-pads');
    if (pads) pads.remove();
    $('#tn-pops').innerHTML = '';
    $('#tn-fill').style.width = '100%';
    $('#tn-count').textContent = 'Hecho';
    $('#tn-run').textContent = '';
    $('.tn-quit').remove();
    $('#tn-cover').className = 'tn-cover end';
    $('#tn-cover').innerHTML = `
      <strong>${res.pct ? `${esc(name)} <b>+${res.pct}%</b>` : esc(name)}</strong>
      ${res.pct ? '<small>del nivel</small>' : '<small>Ya no puedes mejorar más, pero te mantienes</small>'}
      ${levels}
      <p>${esc(fine ? great : ok)}</p>
      <ul>${facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <button class="btn btn-amber" data-tn="close">Listo</button>`;
    if (IC.FX) IC.FX.playSfx(levels ? 'stamp' : 'upgrade');
    $('[data-tn="close"]').focus({ preventScroll: true });
    g.hooks.done(res);
  }

  // Con cada paso del reloj: la charla avanza sola y puede acabar (o cortarse) mientras juegas
  function refresh(state) {
    if (!g || !isOpen() || g.mode === 'end' || g.mode === 'wait') return;
    const a = (state.skills || {}).act;
    if (a && a.id === g.id) {
      g.seen = true;
      progress();
    } else if (g.seen) close();
  }

  // La charla ha llegado sola al final con la ventana abierta
  function complete(res, levels) {
    if (!g || !isOpen() || g.mode === 'end' || res.actId !== g.id) return false;
    finish(Object.assign({ levels }, res));
    return true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    root().addEventListener('pointerdown', onDown);
    root().addEventListener('click', onClick);
    root().addEventListener('contextmenu', (e) => e.preventDefault());
    ['pointerup', 'pointercancel', 'blur'].forEach((n) => window.addEventListener(n, release));
    document.addEventListener('visibilitychange', () => document.hidden && g && g.mode === 'play' && setMode('pause'));
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('keyup', onKeyUp, true);
  });

  IC.TrainUI = { open, close, isOpen, refresh, complete, peek: () => g };
})(window);
