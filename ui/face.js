// Imperio Criminal — ui/face.js
// Elegir tu cara pieza a pieza: en el menú, antes de jugar, o desde tus habilidades, a mitad de partida. Es la que sale en la
// barra de arriba y la que ven los demás en cooperativo. Qué caras valen está en core/face.js; los dibujos, en data/faces.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const KEY = 'ic_player_face'; // Tu cara va contigo de una partida a otra
  const TABS = {
    cabeza: 'Cabeza', piel: 'Piel', ojos: 'Ojos', nariz: 'Nariz', boca: 'Boca', pelo: 'Pelo',
    tono: 'Color', barba: 'Barba', gorro: 'Gorro', gafas: 'Gafas', marca: 'Marcas', ropa: 'Ropa',
  };
  const NOTHING = { pelo: 'Sin pelo', barba: 'Sin barba', gorro: 'Sin gorro', gafas: 'Sin gafas', marca: 'Sin marcas' };
  const DICE = '<svg class="hm-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.1M15.5 8.5h.1M12 12h.1M8.5 15.5h.1M15.5 15.5h.1"/></svg>';

  let app = null; // { state, act }
  let cur = ''; // La que estás montando
  let was = ''; // La de antes de empezar a tocarla
  let tab = 'cabeza';

  const $ = (id) => document.getElementById(id);
  const saved = () => IC.Face.clean(localStorage.getItem(KEY));
  const keep = (face) => IC.Face.clean(face) && localStorage.setItem(KEY, face);
  const draw = (face, size, opts) => IC.Portraits.renderFace(face, Object.assign({ size }, opts));

  // Tu cara o, hasta que eliges una, el retrato de siempre
  const mine = (state, size) => draw(state.face, size) || '<img src="assets/portrait_boss.jpg" alt="" />';

  // =========================================================================
  // MONTARLA
  // =========================================================================
  function begin(face) {
    cur = IC.Face.clean(face) || cur || saved() || IC.Face.random();
    was = cur;
  }

  function editor() {
    const face = IC.Face.parse(cur);
    // Para elegir el pelo se enseña sin gorro, que lo tapa
    const base = Object.assign({}, face, /^(pelo|tono)$/.test(tab) && { gorro: IC.Face.NONE });
    const option = (name) => {
      const label = name === IC.Face.NONE ? NOTHING[tab] : `${TABS[tab]}: ${name}`;
      return `<button type="button" data-face="pick" data-id="${name}" aria-pressed="${face[tab] === name}" aria-label="${label}">${draw(IC.Face.write(Object.assign({}, base, { [tab]: name })), 84)}</button>`;
    };
    return `
      <div class="fc-now">
        ${draw(cur, 220)}
        <button type="button" class="btn btn-secondary" data-face="dice">${DICE}Otra al azar</button>
      </div>
      <div class="fc-pick">
        <div class="fc-tabs" role="group" aria-label="Qué quieres cambiar">${Object.keys(TABS)
          .map((id) => `<button type="button" data-face="tab" data-id="${id}" aria-pressed="${id === tab}">${TABS[id]}</button>`)
          .join('')}</div>
        <div class="fc-grid z-${tab}" data-key="${tab}">${IC.Face.offer(tab, face[tab]).map(option).join('')}</div>
      </div>`;
  }
  const host = () => `<div class="fc fc-host">${editor()}</div>`;

  // En los formularios del menú: la que tienes o, la primera vez, una al azar
  const row = () => `
    ${draw(cur, 96)}
    <div>
      <strong>Tu cara</strong>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary btn-sm" data-face="dice">${DICE}Otra al azar</button>
        <button type="button" class="btn btn-secondary btn-sm" data-menu="face">Elegirla</button>
      </div>
    </div>`;
  function field() {
    if (!cur) begin();
    return `<div class="fc-mine">${row()}</div>`;
  }

  const ACTS = {
    tab: (btn) => (tab = btn.dataset.id),
    pick: (btn) => (cur = IC.Face.write(Object.assign(IC.Face.parse(cur), { [tab]: btn.dataset.id }))),
    dice: () => (cur = IC.Face.random()),
    save() {
      keep(cur);
      close();
      app.act(IC.Actions.setFace(app.state(), cur));
    },
  };

  function onClick(e) {
    const btn = e.target.closest('[data-face]');
    if (!btn) return;
    if (IC.FX) IC.FX.playSfx('click');
    ACTS[btn.dataset.face](btn);
    document.querySelectorAll('.fc-host').forEach((el) => IC.Paint.into(el, editor()));
    document.querySelectorAll('.fc-mine').forEach((el) => IC.Paint.into(el, row()));
  }

  // =========================================================================
  // LA VENTANA, A MITAD DE PARTIDA
  // =========================================================================
  function open() {
    begin(app.state().face);
    $('face-body').innerHTML = host();
    $('modal-face').classList.remove('hidden');
  }
  const close = () => $('modal-face').classList.add('hidden');

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', onClick);
    $('btn-close-face').addEventListener('click', close);
  }

  IC.FaceUI = {
    init,
    open,
    close,
    mine,
    saved,
    keep,
    field,
    begin,
    host,
    current: () => cur,
    undo: () => (cur = was),
  };
})(window);
