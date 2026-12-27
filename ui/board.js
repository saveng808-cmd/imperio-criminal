// Imperio Criminal — ui/board.js
// El corcho del despacho: las normas de la casa, que es lo que tu gente ya no te pregunta, y quién se lleva bien o mal con quién.
// Las normas las lleva core/live.js y sus textos están en data/live.js. Lo de quién con quién lo pinta ui/ties.js. Los estilos, en board.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  let app = null; // { state, act, whenDone }
  let view = 'normas'; // normas | gente
  let editing = ''; // La norma a la que le estás cambiando la respuesta

  const euros = (n) => `${IC.State.dots(Math.abs(Math.round(n)))} €`;
  const glue = (t) => esc(t).replace(/(\d) (€|g|kg|%)/g, '$1&nbsp;$2');
  const box = () => document.getElementById('modal-board');
  const isOpen = () => !box().classList.contains('hidden');
  const TILT = [-1.1, 0.8, -0.5, 1.2, -0.9, 0.4]; // Cada papel, un poco torcido
  const OFTEN = [['mucho', 'A menudo'], ['normal', 'Lo justo'], ['poco', 'Poco']];

  // «4 veces, +56 €»
  function used(r) {
    if (!r.n) return 'Todavía no ha hecho falta';
    return `${r.n === 1 ? '1 vez' : `${IC.State.dots(r.n)} veces`}${r.cash ? `, ${r.cash > 0 ? '+' : '−'}${euros(r.cash)}` : ''}`;
  }

  function note(r, i) {
    const change = editing === r.kind;
    return `
      <article class="ck-note ${change ? 'open' : ''}" data-key="${r.kind}" style="--r:${TILT[i % TILT.length]}deg">
        <p>${esc(r.title)}</p>
        ${change
          ? `<div class="ck-opts">${IC.Live.ruleOpts(r.kind).map((o) => `<button class="${o.id === r.o ? 'on' : ''}" data-key="${o.id}" data-board="set" data-id="${r.kind}" data-choice="${o.id}" aria-pressed="${o.id === r.o}">${esc(o.label)}</button>`).join('')}</div>
            <div class="ck-do"><button data-key="no" data-board="edit" data-id="">Déjalo como estaba</button></div>`
          : `<strong>${esc(r.label)}</strong><small>${glue(used(r))}</small>
            <div class="ck-do"><button data-key="edit" data-board="edit" data-id="${r.kind}">Cambiar</button><button data-key="drop" data-board="drop" data-id="${r.kind}">Quitar</button></div>`}
      </article>`;
  }

  // Lo último que has contestado, para clavarlo desde aquí
  function ideas(state, full) {
    const list = IC.Live.ruleIdeas(state).slice(0, 4);
    if (!list.length) return '';
    return `
      <section class="ck-more" data-key="ideas">
        <h3>Lo último que has contestado</h3>
        <ul class="ck-ideas">${list
          .map((t) => `<li data-key="${t.kind}"><span>${esc(t.title)}<b>${esc(t.label)}</b></span><button class="btn btn-secondary" data-board="set" data-id="${t.kind}" data-choice="${t.o}" ${full ? 'disabled' : ''}>Siempre así</button></li>`)
          .join('')}</ul>
      </section>`;
  }

  function rulesHtml(state) {
    const rules = IC.Live.rulesOf(state);
    const room = IC.Live.ruleRoom(state);
    const full = rules.length >= room;
    const often = (state.live && state.live.often) || 'normal';
    return `
        <p class="ck-lead" data-key="lead">Lo que está aquí clavado ya no te lo preguntan. Eso sí: siguen la norma sin mirar los detalles.</p>
        <div class="ck-cork" data-key="cork">
          ${rules.length ? rules.map(note).join('') : '<p class="ck-empty" data-key="empty">Aquí no hay nada todavía. Cuando le contestes algo a tu gente, pulsa «Que se haga siempre así» y quedará clavado.</p>'}
        </div>
        <p class="ck-room" data-key="room">${full ? 'No cabe nada más. Quita una norma o amplía el local.' : room - rules.length === 1 ? 'Cabe una norma más.' : `Caben ${room - rules.length} más.`}</p>
        ${ideas(state, full)}
        <section class="ck-more" data-key="often">
          <h3>Que te pregunten</h3>
          <div class="ck-often" role="group" aria-label="Cada cuánto te preguntan">${OFTEN.map(([id, t]) => `<button class="${often === id ? 'on' : ''}" data-key="${id}" data-board="often" data-id="${id}" aria-pressed="${often === id}">${t}</button>`).join('')}</div>
        </section>`;
  }

  const TABS = [['normas', 'Normas'], ['gente', 'Tu gente']];
  // Lo que mide el corcho por dentro, sin los márgenes de board.css: hace falta para poner las fotos
  function inside() {
    const wide = window.innerWidth > 640;
    return [box().firstElementChild.clientWidth - (wide ? 70 : 46), wide];
  }
  function html(state) {
    const people = view === 'gente';
    const n = state.henchmen.length;
    return `
      <header class="ck-head">
        <h2 id="ck-title">${people ? `Quién con quién <small>${n === 1 ? '1 persona' : `${n} personas`}</small>` : `Normas de la casa <small>${IC.Live.rulesOf(state).length} de ${IC.Live.ruleRoom(state)}</small>`}</h2>
        <button class="ck-x" data-board="close" aria-label="Cerrar">✕</button>
      </header>
      <nav class="ck-tabs" aria-label="Qué mirar en el corcho">${TABS.map(([id, t]) => `<button class="${view === id ? 'on' : ''}" data-key="${id}" data-board="view" data-id="${id}" aria-pressed="${view === id}">${t}</button>`).join('')}</nav>
      <div class="ck-body" data-key="${view}">${people ? IC.TiesUI.html(state, ...inside()) : rulesHtml(state)}</div>`;
  }

  function refresh(state) {
    if (!isOpen()) return;
    if (state.era > 0 && state.live) IC.Paint.into(box().firstElementChild, html(state), true);
    else close();
  }
  // to: qué enseñar (si no se dice, lo último que miraste). who: con alguien de tu gente ya elegido
  function open(state, to, who) {
    IC.Live.ensure(state);
    if (!state.live) return;
    editing = '';
    if (to) view = to;
    IC.TiesUI.reset(who);
    box().classList.remove('hidden');
    refresh(state);
    box().querySelector('.ck-body').scrollTop = 0;
  }
  const close = () => box().classList.add('hidden');

  // El botón de la pestaña Banda
  function button(state) {
    if (!state.live) return '';
    const n = IC.Live.rulesOf(state).length;
    return `<button class="cw-tool cw-cams ck-btn" data-board="open"><i class="cw-i b-chincheta" aria-hidden="true"></i><span>El corcho<small>${n === 1 ? '1 norma' : `${n} normas`}</small></span></button>`;
  }

  // En el dibujo del despacho, un papel amarillo por norma (ui/hq.js). Sitios medidos sobre el corcho pintado
  const PAPERS = [[72, 74], [100, 70], [128, 76], [86, 92], [114, 94], [138, 96], [70, 108], [98, 108], [126, 112], [84, 76], [112, 78], [140, 80], [76, 94]];
  const papers = (state) =>
    IC.Live.rulesOf(state)
      .slice(0, PAPERS.length)
      .map((r, i) => `<g transform="translate(${PAPERS[i][0]} ${PAPERS[i][1]}) rotate(${TILT[i % TILT.length] * 5})"><path d="M-6 -5H6V7H-6Z" fill="#f7d774" stroke="#0b0806" stroke-width="1"/><path d="M-3.500 0H3.500M-3.500 3H2" stroke="#6b5226" stroke-width="1"/><circle cx="0" cy="-4" r="1.700" fill="#d8412f" stroke="#0b0806" stroke-width="0.700"/></g>`)
      .join('');

  const ACTS = {
    open: () => open(app.state()),
    ties: (id) => open(app.state(), 'gente', id),
    close,
    view(id) {
      view = id;
      editing = '';
      refresh(app.state());
    },
    edit(id) {
      editing = editing === id ? '' : id;
      refresh(app.state());
    },
    set(id, btn) {
      const r = IC.Live.rulesOf(app.state()).find((x) => x.kind === id);
      if (r && r.o === btn.dataset.choice) return ACTS.edit('');
      app.whenDone(IC.Actions.setRule(app.state(), id, btn.dataset.choice), (res) => {
        if (res.ok) editing = '';
        app.act(res, 'stamp');
      });
    },
    drop: (id) => app.whenDone(IC.Actions.dropRule(app.state(), id), (res) => app.act(res)),
    often: (id) => app.whenDone(IC.Actions.setAsking(app.state(), id), (res) => app.act(res)),
  };

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', (e) => {
      if (e.target === box()) return close();
      const btn = e.target.closest('[data-board]');
      if (!btn || btn.disabled) return;
      const { board, id } = btn.dataset;
      if (IC.FX && /^(open|ties|close|view|edit|who|pair)$/.test(board)) IC.FX.playSfx('click');
      if (ACTS[board]) return ACTS[board](id, btn);
      IC.TiesUI.ACTS[board](app, id, btn, () => {
        refresh(app.state());
        const card = box().querySelector('.ck-pair');
        if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });
  }

  IC.BoardUI = { init, open, close, isOpen, refresh, button, papers };
})(window);
