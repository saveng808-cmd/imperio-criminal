// Imperio Criminal — ui/bin.js
// La basura: en la mochila y en el almacén, para tirar lo que ya no quieres. Tocas el cubo (o arrastras algo hasta él con el
// ratón), eliges cuánto y lo tiras. Lo que se pierde lo decide IC.Stash.toss. Aquí solo se dibuja y se elige la cantidad.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  let open = null; // { key, n }: lo que vas a tirar y cuántas (bolsas, gramos o unidades)
  const root = document.getElementById('modal-backpack');

  const CAN = `<svg viewBox="0 0 80 92" aria-hidden="true"><g stroke="#14100d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M13 30h54l-5 52c-.4 4-3 6-7 6H25c-4 0-6.600-2-7-6z" fill="#77858c"/><path d="M13 30h54l-1.500 13h-51z" fill="#55626a" stroke="none"/><path d="M13 30h54"/>
    <path d="M29 47l2 30M40 47v30M51 47l-2 30" fill="none" stroke="#3d484e" stroke-width="5"/><path d="M21 48l3 29" fill="none" stroke="#b4c0c5" stroke-width="3"/>
    <g class="lid"><path d="M31 15c0-9 18-9 18 0" fill="none" stroke-width="5"/><path d="M9 21c0-4 3-6 7-6h48c4 0 7 2 7 6v7H9z" fill="#93a2a9"/><path d="M17 20h24" stroke="#d5dee1" stroke-width="3"/></g></g></svg>`;

  const button = (sel) => `<button type="button" class="tb-can ${open ? 'open' : ''}" data-bin="open" aria-label="Basura" aria-pressed="${!!open}" ${sel ? '' : 'disabled'}>${CAN}<span>Basura</span></button>`;

  const countOf = (sl, n) => {
    const g = n * (sl.pack || 1);
    if (!sl.pack) return IC.State.formatSlotAmount(Object.assign({}, sl, { grams: g }));
    return `${n} ${n === 1 ? 'bolsa' : 'bolsas'} de ${IC.Stash.packName(sl.pack)}`;
  };

  // La ficha, mientras tienes el cubo abierto. x: lo que enseña la mochila de ese hueco { name, worth }
  function panel(state, sl, x) {
    const key = IC.Stash.tossKey(sl);
    if (!open || open.key !== key) return '';
    const unit = sl.pack || 1;
    const max = Math.floor(IC.Stash.tossMax(state, sl) / unit);
    if (!max) return `<div class="bp-inspector tb-panel"><h3>Eso no lo tienes a mano</h3><p>Lo lleva encima otra persona o está en casa.</p><div class="bp-acts"><button class="btn btn-secondary" data-bin="close">Dejarlo</button></div></div>`;
    open.n = Math.min(max, Math.max(1, open.n));
    const worth = Math.round((x.worth * open.n * unit) / sl.grams);
    const who = IC.Stash.tossNeeds(state, sl);
    return `
      <div class="bp-inspector tb-panel">
        <h3>¿Cuánto tiras?</h3>
        <p class="tb-what">${esc(x.name)}</p>
        <strong class="tb-n">${countOf(sl, open.n)}</strong>
        ${max > 1 ? `<div class="tb-pick"><button type="button" data-bin="less" aria-label="Menos" ${open.n <= 1 ? 'disabled' : ''}>−</button><input type="range" min="1" max="${max}" value="${open.n}" data-bin="range" aria-label="Cantidad" /><button type="button" data-bin="more" aria-label="Más" ${open.n >= max ? 'disabled' : ''}>+</button></div>` : ''}
        <p>${worth > 0 ? `En la calle vale <b>${IC.State.dots(worth)} €</b>. ` : ''}No se puede recuperar.</p>
        ${who ? `<p class="tb-warn">Has quedado en darle de esta a ${esc(who)}.</p>` : ''}
        <div class="bp-acts"><button class="btn btn-danger" data-action="toss-do" data-id="${esc(key)}" data-n="${open.n * unit}">${open.n === max && max > 1 ? 'Tirarlo todo' : 'Tirarlo'}</button><button class="btn btn-secondary" data-bin="close">Dejarlo</button></div>
      </div>`;
  }

  let paint = () => {};
  let pick = () => null;
  // La mochila dice cómo se repinta y qué hay en cada hueco
  function bind(repaint, slotNow) {
    paint = repaint;
    pick = slotNow;
  }
  function start(idx) {
    const sl = pick(idx);
    if (!sl) return;
    const same = open && open.key === IC.Stash.tossKey(sl);
    open = idx === undefined && same ? null : { key: IC.Stash.tossKey(sl), n: 1 };
    if (IC.FX) IC.FX.playSfx('click');
    paint();
    const box = root.querySelector('.tb-panel');
    if (box && global.matchMedia('(max-width: 720px)').matches) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function close() {
    open = null;
  }
  // Ya está dentro: el cubo se cierra de golpe
  function shut() {
    close();
    paint();
    const can = root.querySelector('.tb-can');
    if (!can) return;
    can.classList.add('bang');
    setTimeout(() => can.classList.remove('bang'), 500);
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bin]');
    if (!b || b.disabled || b.dataset.bin === 'range') return;
    if (b.dataset.bin === 'open') return start();
    if (b.dataset.bin === 'close') close();
    else if (open) open.n += b.dataset.bin === 'more' ? 1 : -1;
    paint();
  });
  root.addEventListener('input', (e) => {
    if (!open || !e.target.matches('[data-bin="range"]')) return;
    open.n = Number(e.target.value) || 1;
    paint();
  });

  // Con el ratón también se puede arrastrar. Con el dedo no: ahí deslizar mueve la bandeja
  IC.Bags.dragger(root, {
    pick(e) {
      const slot = e.pointerType === 'mouse' && e.target.closest('.bp-slot.occupied');
      return slot ? { idx: Number(slot.dataset.id), src: slot.querySelector('.bp-slot-art').firstElementChild || slot, into: () => root.querySelector('.tb-can') } : null;
    },
    lift: () => root.querySelector('.tb-can').classList.add('wait'),
    over: (g) => root.querySelector('.tb-can').classList.toggle('open', g.over),
    drop(g, broken) {
      const can = root.querySelector('.tb-can');
      if (can) can.classList.remove('wait');
      if (g.ghost && g.over && !broken) start(g.idx);
    },
  });

  IC.BinUI = { button, panel, bind, close, shut, isOpen: () => !!open };
})(window);
