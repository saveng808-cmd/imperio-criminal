// Imperio Criminal — ui/cameras.js
// Pasar revista: veinte segundos delante de las cámaras para pillar a quien se escaquea. Cuanta menos disciplina, más se
// distrae. Al tocar a alguien que está en lo suyo te ganas una mala cara. Con un hacker, la cámara te avisa.
// El resultado lo reparte core/staff.js (inspectStaff) y las frases están en data/staff.js. Los estilos, en cameras.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const D = IC.StaffData;
  const TIME = 20; // Segundos
  const MOST = 12; // Cámaras a la vez
  const esc = (s) => IC.View.util.esc(s);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const root = () => document.getElementById('modal-cams');
  const $ = (sel) => root().querySelector(sel);
  const isOpen = () => !root().classList.contains('hidden');
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const note = (...args) => IC.FX && IC.FX.note && IC.FX.note(...args);

  // Lo que hacen en vez de trabajar
  const ICONS = {
    movil: '<rect x="15" y="5" width="18" height="38" rx="4" fill="#2b2f3a"/><rect x="18" y="10" width="12" height="24" fill="#8fd6ff"/><circle cx="24" cy="38.500" r="1.800" fill="#cfd6e2"/>',
    siesta: '<path d="M8 13h13l-13 15h13" fill="none"/><path d="M25 7h10l-10 11h10" fill="none"/><path d="M27 27h13l-13 14h13" fill="none"/>',
    humo: '<rect x="6" y="30" width="25" height="8" rx="2" fill="#f3ead9"/><path d="M31 30h9v8h-9z" fill="#e06a2c"/><path d="M36 24c0-6 6-5 5-11M29 22c0-5 5-5 4-11" fill="none"/>',
    cartas: '<rect x="7" y="11" width="20" height="28" rx="3" fill="#fff" transform="rotate(-13 17 25)"/><rect x="20" y="9" width="20" height="28" rx="3" fill="#fff" transform="rotate(11 30 23)"/><path d="M30 17l4.500 6-4.500 6-4.500-6z" fill="#d03a30" stroke-width="1.500"/>',
  };
  const icon = (id) => `<svg class="cm-ico k-${id}" viewBox="0 0 48 48" aria-hidden="true">${ICONS[id]}</svg>`;
  const ART = { jardinero: 'trastero', chaval: 'esquina', conductor: 'desguace', contable: 'mesa', quimico: 'mesa', maton: 'puerta', hacker: 'mesa' };

  // { hooks, people: [{ id, h, slack, until, textAt, hits, miss, risk }], left, mode, last, raf, next, helper }
  // mode: ready | play | pause | wait | end
  let g = null;

  const covered = () => IC.PoliceUI.isOpen() || IC.JobsUI.isOpen() || !document.getElementById('modal-event').classList.contains('hidden');
  const cell = (p) => root().querySelector(`[data-cam="${p.id}"]`);

  function paint() {
    const n = g.people.length;
    root().innerHTML = `
      <div class="cm-box">
        <header class="cm-head">
          <div><h2 id="cams-title">Pasar revista</h2><p>${g.helper ? `${esc(IC.State.firstName(g.helper.name))} te marca a quien se escaquea` : 'Toca a quien no esté trabajando'}</p></div>
          <b id="cm-time" aria-label="Segundos que quedan">${TIME}</b>
          <button class="tn-quit" data-cm="quit">Dejarlo</button>
        </header>
        <div class="cm-line"><i id="cm-fill"></i></div>
        <div class="cm-wall n${n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 9 ? 9 : 12}" id="cm-wall">${g.people
          .map(
            (p, i) => `
          <button class="cm-cam" data-cam="${p.id}" aria-label="${esc(p.h.name)}">
            <span class="cm-view op-art" data-art="${ART[p.h.role] || 'mesa'}">${IC.Portraits.renderPortrait(p.h.face, { size: 96, name: p.h.name })}<span class="cm-over"></span></span>
            <em>CAM ${i + 1}</em>
            <span class="cm-name"><strong>${esc(IC.State.firstName(p.h.name))}</strong><small>${esc(p.text)}</small></span>
          </button>`
          )
          .join('')}
          <div class="cm-cover" id="cm-cover"></div>
        </div>
      </div>`;
  }

  function cover(title, text) {
    const el = $('#cm-cover');
    el.classList.toggle('hidden', !title);
    el.innerHTML = title ? `<p>${esc(text)}</p><button class="btn btn-amber" data-cm="go">${esc(title)}</button>` : '';
  }

  function show(p) {
    const el = cell(p);
    el.classList.toggle('slack', !!p.slack);
    el.classList.toggle('tip', !!p.tip);
    el.querySelector('small').textContent = p.text;
    el.querySelector('.cm-over').innerHTML = p.slack ? icon(p.slack.id) : '';
  }

  function toWork(p) {
    p.slack = null;
    p.tip = false;
    p.text = pick(D.DOING[p.h.role] || ['Trabajando']);
    p.textAt = g.t + 1.8 + Math.random() * 2.6;
    p.rest = g.t + 1.2;
    show(p);
  }

  // Alguien se relaja: más a menudo quien menos disciplina tiene
  function distract() {
    const free = g.people.filter((p) => !p.slack && g.t >= p.rest);
    const total = free.reduce((n, p) => n + p.risk, 0);
    if (!free.length || total <= 0) return;
    let r = Math.random() * total;
    const p = free.find((x) => (r -= x.risk) <= 0) || free[0];
    p.slack = pick(D.SLACK.filter((s) => s.id !== p.lastSlack));
    p.lastSlack = p.slack.id;
    p.text = p.slack.text;
    p.since = g.t;
    p.until = g.t + 1.7 + Math.random() * 0.9;
    show(p);
  }

  // Cuántos segundos pasan entre un escaqueo y el siguiente
  function gap() {
    const lazy = g.people.reduce((n, p) => n + p.risk, 0);
    return Math.max(0.75, Math.min(3.6, 3.1 / Math.max(0.5, lazy))) * (0.75 + Math.random() * 0.5);
  }

  function loop(ts) {
    if (!g || g.mode !== 'play') return;
    if (covered()) return setMode('pause');
    const dt = g.last ? Math.min(0.1, (ts - g.last) / 1000) : 0;
    g.last = ts;
    g.t += dt;
    g.left = Math.max(0, TIME - g.t);
    $('#cm-time').textContent = Math.ceil(g.left);
    $('#cm-fill').style.transform = `scaleX(${(g.left / TIME).toFixed(3)})`;
    g.people.forEach((p) => {
      if (p.slack && g.t >= p.until) toWork(p);
      else if (p.slack && g.helper && !p.tip && g.t - p.since > 0.45) {
        p.tip = true;
        show(p);
      } else if (!p.slack && g.t >= p.textAt) {
        p.text = pick((D.DOING[p.h.role] || ['Trabajando']).filter((t) => t !== p.text));
        p.textAt = g.t + 1.8 + Math.random() * 2.6;
        show(p);
      }
    });
    if (g.t >= g.next && g.left > 1) {
      distract();
      g.next = g.t + gap();
    }
    if (g.left <= 0) return finish();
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

  function flash(p, kind, text) {
    const el = cell(p);
    const tag = document.createElement('span');
    tag.className = `cm-pop ${kind}`;
    tag.textContent = text;
    el.append(tag);
    el.classList.add(kind);
    setTimeout(() => {
      tag.remove();
      el.classList.remove(kind);
    }, 620);
  }

  function tap(id) {
    const p = g.people.find((x) => x.id === id);
    if (!p || g.t < (p.block || 0)) return;
    p.block = g.t + 0.35; // Un toque doble no cuenta dos veces
    if (p.slack) {
      p.hits += 1;
      g.hits += 1;
      flash(p, 'hit', pick(['¡Pillado!', '¡Te veo!', '¡A trabajar!']).replace('Pillado', IC.Crew.isFemale(p.h.name) ? 'Pillada' : 'Pillado'));
      note(440 * Math.pow(2, Math.min(9, g.hits) / 12), 150, 'triangle', 0.09);
      if (navigator.vibrate && !calm()) navigator.vibrate(18);
      toWork(p);
    } else {
      p.miss += 1;
      flash(p, 'miss', pick(['¿Yo?', '¿Perdona?', '¡Si trabajo!']));
      note(130, 190, 'sawtooth', 0.05);
    }
  }

  function finish() {
    setMode('wait');
    const list = IC.Staff.watchable(g.hooks.state());
    const seen = g.people
      .filter((p) => p.hits || p.miss)
      .map((p) => [list.findIndex((h) => h.id === p.id), p.hits, p.miss])
      .filter((x) => x[0] >= 0)
      .map((x) => x.join('.'))
      .join(',');
    const mine = g;
    g.hooks.whenDone(g.hooks.send(seen), (res) => {
      if (g !== mine) return;
      if (!res || !res.ok) {
        close();
        g = null;
        mine.hooks.done(res);
        return;
      }
      summary(res);
      mine.hooks.done(res);
    });
  }

  // Cómo ha ido con cada uno
  function summary(res) {
    setMode('end');
    const state = g.hooks.state();
    const lines = (res.lines || []).map((l) => {
      const h = IC.Crew.byId(state, l.id);
      if (!h) return '';
      const fx = [l.firm ? `Disciplina +${l.firm}` : '', l.loy ? `Trato ${l.loy}` : ''].filter(Boolean).join(', ');
      return `<li>${IC.Portraits.renderPortrait(h.face, { size: 52, name: h.name })}<div><strong>${esc(IC.State.firstName(h.name))}</strong><p>${esc(l.say)}</p><small>${fx}</small></div></li>`;
    });
    const hits = (res.lines || []).reduce((n, l) => n + l.hits, 0);
    const wrong = (res.lines || []).reduce((n, l) => n + l.wrong, 0);
    $('.cm-box').innerHTML = `
      <div class="cm-end">
        <h2 id="cams-title">${hits ? `${hits} ${hits === 1 ? 'escaqueo pillado' : 'escaqueos pillados'}` : 'Todo el mundo a lo suyo'}</h2>
        <p>${wrong ? `Y ${wrong === 1 ? 'una bronca' : `${wrong} broncas`} sin motivo. Eso no gusta.` : 'Saber que miras hace que todos anden más finos.'}</p>
        ${lines.length ? `<ul>${lines.join('')}</ul>` : ''}
        <button class="btn btn-amber" data-cm="close">Listo</button>
      </div>`;
    if (IC.FX) IC.FX.playSfx(hits ? 'stamp' : 'click');
    $('[data-cm="close"]').focus({ preventScroll: true });
  }

  // hooks: { state(), send(seen), whenDone(res, fn), done(res) }
  function open(hooks) {
    close();
    const state = hooks.state();
    let list = IC.Staff.watchable(state).slice();
    if (list.length > MOST) list = list.sort((a, b) => a.work.firm + Math.random() * 40 - (b.work.firm + Math.random() * 40)).slice(0, MOST);
    if (!list.length) return;
    const helper = IC.Staff.onDuty(state, 'hacker')[0] || null;
    g = {
      hooks,
      helper,
      people: list.map((h) => ({ id: h.id, h, risk: Math.max(0.06, 1.05 - IC.Staff.care(h)), slack: null, tip: false, rest: 0, block: 0, hits: 0, miss: 0, text: pick(D.DOING[h.role] || ['Trabajando']), textAt: 1.5 + Math.random() * 2 })),
      t: 0,
      left: TIME,
      hits: 0,
      next: 0.9,
      last: 0,
      raf: 0,
      mode: 'ready',
    };
    root().classList.remove('hidden');
    root().dataset.mode = 'ready';
    paint();
    cover('Mirar', 'Toca a quien se escaquee. A quien trabaja, ni tocarlo.');
    $('[data-cm="go"]').focus({ preventScroll: true });
  }

  function close() {
    if (g) cancelAnimationFrame(g.raf);
    g = null;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  document.addEventListener('DOMContentLoaded', () => {
    root().addEventListener('pointerdown', (e) => {
      const cam = e.target.closest('[data-cam]');
      if (!g || !cam || e.button > 0 || g.mode !== 'play') return;
      e.preventDefault();
      tap(cam.dataset.cam);
    });
    root().addEventListener('click', (e) => {
      const b = e.target.closest('[data-cm]');
      if (!g) return;
      if (b && b.dataset.cm === 'go') setMode('play');
      else if (b) close();
      // Con el teclado llega un clic sin puntero
      else if (e.detail === 0 && g.mode === 'play' && e.target.closest('[data-cam]')) tap(e.target.closest('[data-cam]').dataset.cam);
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

  IC.CamsUI = { open, close, isOpen, _test: { game: () => g, tap, finish } };
})(window);
