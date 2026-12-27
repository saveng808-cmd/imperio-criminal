// Imperio Criminal — ui/belt.js
// Repasar un lote con quien lo ha hecho: pasa todo por dos cintas y hay que quitar lo que haya salido mal. Lo bueno que
// quites de más va a la basura. El resultado lo reparte core/lab.js (labCheck); las taras las dibuja ui/labart.js y los
// comentarios están en data/lab.js (CHECKED). Los estilos, en lab.css, sobre los de cameras.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const PIECES = 30; // Entre las dos cintas
  const BAD = 10;
  const GAP = 0.37; // Lo que hay entre dos piezas, en anchos de cinta
  const SLOW = 0.27; // Anchos de cinta por segundo, al empezar y al acabar
  const FAST = 0.42;
  const esc = (s) => IC.View.util.esc(s);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const root = () => document.getElementById('modal-belt');
  const $ = (sel) => root().querySelector(sel);
  const isOpen = () => !root().classList.contains('hidden');
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const note = (...args) => IC.FX && IC.FX.note && IC.FX.note(...args);

  // desk: el número de la mesa, o «yo» si es la tuya (core/brew.js): entonces opina El Profesor y no hay h
  // { hooks, desk, h, item, stamp, pieces: [{ id, lane, at, flaw, gone, el }], pos, hits, wrong, lost, mode, last, raf }
  // mode: ready | play | pause | wait | end
  let g = null;

  const covered = () => IC.PoliceUI.isOpen() || IC.JobsUI.isOpen() || !document.getElementById('modal-event').classList.contains('hidden');

  // Qué pasa por cada cinta. Las tres primeras siempre están bien y nunca salen más de tres malas seguidas
  function deal() {
    const flaws = IC.LabArt.FLAWS[g.item];
    let bad = [];
    do {
      const spots = Array.from({ length: PIECES - 3 }, (_, i) => i + 3).sort(() => Math.random() - 0.5);
      bad = spots.slice(0, BAD);
    } while (bad.some((n) => [1, 2, 3].every((k) => bad.includes(n + k))));
    // Quien repasa todo tres veces ya te ha marcado alguna
    const marks = g.h && IC.Staff.temperOf(g.h).fine ? 4 : 0;
    return Array.from({ length: PIECES }, (_, i) => {
      const flaw = bad.includes(i) ? flaws[bad.indexOf(i) % flaws.length] : '';
      return { id: String(i), lane: i % 2, at: Math.floor(i / 2) * GAP + (i % 2 ? GAP / 2 : 0) + Math.random() * 0.05, flaw, tip: !!flaw && bad.indexOf(i) < marks, gone: false, el: null };
    });
  }

  function paint() {
    const flaws = IC.LabArt.FLAWS[g.item];
    root().innerHTML = `
      <div class="cm-box bt-box">
        <header class="cm-head">
          <div><h2 id="belt-title">Repasar el lote</h2><p>Quita de la cinta lo que haya salido mal</p></div>
          <b id="bt-left" aria-label="Piezas que quedan">${PIECES}</b>
          <button class="tn-quit" data-bt="quit">Dejarlo</button>
        </header>
        <div class="cm-line"><i id="bt-fill"></i></div>
        <div class="bt-show">
          <figure>${IC.LabArt.piece(g.item, g.stamp, '')}<figcaption>Bien</figcaption></figure>
          <figure class="bad">${flaws.map((f) => IC.LabArt.piece(g.item, g.stamp, f)).join('')}<figcaption>Mal</figcaption></figure>
        </div>
        <div class="bt-floor" id="bt-floor">
          ${[0, 1].map((lane) => `<div class="bt-belt ${lane ? 'back' : ''}" data-lane="${lane}"><i class="bt-tape"></i></div>`).join('')}
          <div class="cm-cover" id="bt-cover"></div>
        </div>
      </div>`;
    g.pieces.forEach((p) => {
      const b = document.createElement('button');
      b.className = `bt-piece ${p.tip ? 'tip' : ''}`;
      b.dataset.piece = p.id;
      b.setAttribute('aria-label', p.flaw ? 'Pieza con una tara' : 'Pieza');
      b.innerHTML = IC.LabArt.piece(g.item, g.stamp, p.flaw);
      b.style.visibility = 'hidden';
      p.el = b;
      $(`[data-lane="${p.lane}"]`).append(b);
    });
  }

  function cover(title, text) {
    const el = $('#bt-cover');
    el.classList.toggle('hidden', !title);
    el.innerHTML = title ? `<p>${esc(text)}</p><button class="btn btn-amber" data-bt="go">${esc(title)}</button>` : '';
  }

  function loop(ts) {
    if (!g || g.mode !== 'play') return;
    if (covered()) return setMode('pause');
    const dt = g.last ? Math.min(0.1, (ts - g.last) / 1000) : 0;
    g.last = ts;
    const end = (PIECES / 2) * GAP + 1.3;
    g.pos += dt * (SLOW + (FAST - SLOW) * Math.min(1, g.pos / (end * 0.8)));
    const W = $('.bt-belt').clientWidth;
    const size = g.pieces[0].el.offsetWidth || 80;
    let left = 0;
    g.pieces.forEach((p) => {
      if (p.gone) return;
      left += 1;
      const x = g.pos - p.at; // 0 = asoma, 1 = llega al final
      if (x < 0) return;
      if (x * W > W + size) return pass(p);
      const px = p.lane ? W - x * W : x * W - size;
      p.el.style.visibility = 'visible';
      p.el.style.transform = `translate3d(${px.toFixed(1)}px, 0, 0)`;
    });
    root().querySelectorAll('.bt-tape').forEach((t, i) => (t.style.backgroundPositionX = `${((i ? -1 : 1) * g.pos * W).toFixed(1)}px`));
    $('#bt-left').textContent = left;
    $('#bt-fill').style.transform = `scaleX(${(left / PIECES).toFixed(3)})`;
    if (!left) return finish();
    g.raf = requestAnimationFrame(loop);
  }

  function setMode(mode) {
    g.mode = mode;
    root().dataset.mode = mode;
    if (mode === 'play') {
      cover('');
      g.last = 0;
      cancelAnimationFrame(g.raf);
      g.raf = requestAnimationFrame(loop);
    } else if (mode === 'pause') cover('Seguir', 'En pausa');
  }

  function say(lane, kind, text) {
    const belt = $(`[data-lane="${lane}"]`);
    const old = belt.querySelector('.bt-pop');
    if (old) old.remove();
    const tag = document.createElement('span');
    tag.className = `cm-pop bt-pop ${kind}`;
    tag.textContent = text;
    belt.append(tag);
    setTimeout(() => tag.remove(), 620);
  }

  // Una pieza llega al final sin que la hayas tocado
  function pass(p) {
    p.gone = true;
    p.el.remove();
    if (!p.flaw) return;
    g.lost += 1;
    say(p.lane, 'miss', 'Se ha colado');
  }

  function tap(id) {
    const p = g.pieces.find((x) => x.id === id);
    if (!p || p.gone) return;
    p.gone = true;
    p.el.style.setProperty('--x', p.el.style.transform);
    p.el.classList.add('drop');
    setTimeout(() => p.el.remove(), 320);
    if (p.flaw) {
      g.hits += 1;
      say(p.lane, 'hit', pick(['¡Fuera!', '¡Esa!', '¡Vista!']));
      note(440 * Math.pow(2, Math.min(10, g.hits) / 12), 140, 'triangle', 0.09);
      if (navigator.vibrate && !calm()) navigator.vibrate(16);
    } else {
      g.wrong += 1;
      say(p.lane, 'miss', pick(['Estaba bien', '¡Esa no!']));
      note(130, 190, 'sawtooth', 0.05);
    }
  }

  function finish() {
    setMode('wait');
    const mine = g;
    g.hooks.whenDone(g.hooks.send(g.desk, BAD, g.hits, g.wrong), (res) => {
      if (g !== mine) return;
      if (!res || !res.ok) {
        close();
        mine.hooks.done(res);
        return;
      }
      summary(res);
      mine.hooks.done(res);
    });
  }

  // Lo que opina quien ha hecho el lote. Si te tiene miedo, siempre le parece bien
  function opinion() {
    if (!g.h) {
      const P = IC.BrewData.SAID.check;
      return pick(g.wrong >= 3 ? P.waste : g.hits >= BAD - 1 ? P.bien : g.hits >= BAD * 0.6 ? P.medio : P.mal);
    }
    const C = IC.LabData.CHECKED;
    if (IC.Staff.bondOf(g.h) === 'miedo') return pick(C.miedo);
    return pick(g.wrong >= 3 ? C.waste : g.hits >= BAD - 1 ? C.clean : g.hits >= BAD * 0.6 ? C.fine : C.poor);
  }

  function summary(res) {
    setMode('end');
    const b = res.bonus;
    const who = g.h || { face: 'ms_profe', name: 'El Profesor' };
    const out = g.h ? '' : `<p class="bt-out">Al almacén: ${IC.Lab.amount(g.item, res.units)}, calidad ${esc(IC.Catalog.WEED_QUALITIES[res.qualityId].name.toLowerCase().replace('+', ''))}</p>`;
    const facts = [
      g.lost ? `Se ${g.lost === 1 ? 'ha colado una' : `han colado ${g.lost}`}` : 'No se ha colado ninguna',
      g.wrong ? `Has tirado ${g.wrong} que ${g.wrong === 1 ? 'estaba' : 'estaban'} bien${res.lost ? `: ${IC.Lab.amount(g.item, res.lost)} menos` : ''}` : 'No has tirado ninguna buena',
    ];
    $('.cm-box').innerHTML = `
      <div class="cm-end bt-end">
        <h2 id="belt-title">${g.hits} de ${BAD} fuera</h2>
        <p class="bt-score ${b > 0 ? 'good' : b < 0 ? 'bad' : ''}">${b > 0 ? `+${b} de calidad` : b < 0 ? `-${-b} de calidad` : 'La calidad se queda como estaba'}</p>${out}
        <ul><li>${IC.Portraits.renderPortrait(who.face, { size: 62, name: who.name })}<div><strong>${esc(g.h ? IC.State.firstName(who.name) : who.name)}</strong><p>${esc(opinion())}</p><small>${facts.join('. ')}.</small></div></li></ul>
        <button class="btn btn-amber" data-bt="close">Listo</button>
      </div>`;
    if (IC.FX) IC.FX.playSfx(b > 5 ? 'stamp' : 'click');
    $('[data-bt="close"]').focus({ preventScroll: true });
  }

  // hooks: { state(), send(mesa, malas, quitadas, buenas), whenDone(res, fn), done(res) }
  function open(hooks, desk) {
    close();
    const state = hooks.state();
    const mine = desk === 'yo';
    const d = mine ? IC.Brew.read(state) : IC.Lab.getDesk(state, desk);
    const h = !mine && d ? IC.Lab.chemistOf(state, d) : null;
    if (!d || !d.batch || (!mine && !h)) return;
    g = { hooks, desk, h, item: d.batch.item, stamp: Object.assign({}, state.lab.stamp), pieces: [], pos: 0, hits: 0, wrong: 0, lost: 0, last: 0, raf: 0, mode: 'ready' };
    g.pieces = deal();
    root().classList.remove('hidden');
    root().dataset.mode = 'ready';
    paint();
    cover('Poner en marcha', g.pieces.some((p) => p.tip) ? `Toca lo que esté mal. ${IC.State.firstName(h.name)} ya te ha marcado alguna.` : 'Toca lo que esté mal y deja pasar lo que esté bien.');
    $('[data-bt="go"]').focus({ preventScroll: true });
  }

  function close() {
    if (g) cancelAnimationFrame(g.raf);
    g = null;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  document.addEventListener('DOMContentLoaded', () => {
    root().addEventListener('pointerdown', (e) => {
      const p = e.target.closest('[data-piece]');
      if (!g || !p || e.button > 0 || g.mode !== 'play') return;
      e.preventDefault();
      tap(p.dataset.piece);
    });
    root().addEventListener('click', (e) => {
      const b = e.target.closest('[data-bt]');
      if (!g) return;
      if (b && b.dataset.bt === 'go') setMode('play');
      else if (b) close();
      // Con el teclado llega un clic sin puntero
      else if (e.detail === 0 && g.mode === 'play' && e.target.closest('[data-piece]')) tap(e.target.closest('[data-piece]').dataset.piece);
    });
    document.addEventListener(
      'keydown',
      (e) => {
        if (!g || !isOpen() || covered() || e.code !== 'Escape') return;
        e.stopPropagation();
        close();
      },
      true
    );
  });

  IC.BeltUI = { open, close, isOpen, _test: { game: () => g, tap, finish, BAD, PIECES } };
})(window);
