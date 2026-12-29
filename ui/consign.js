// Imperio Criminal — ui/consign.js
// Encargarle a un chaval del barrio qué vende y cuánto. Se abre desde su ficha, desde el almacén, desde el mercado del móvil
// o desde vuestra conversación. Las reglas están en core/staff.js (giveJob y dropJob) y los estilos en bags.css (enc-*).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const S = IC.Staff;
  const { esc } = IC.View.util;

  const root = document.getElementById('modal-consign');
  const first = (h) => IC.State.firstName(h.name);
  const nameOf = (l) => (l.itemId ? IC.Lab.nameOf(l.itemId) : (IC.Catalog.WEED_STRAINS[l.strainId] || { name: 'Hierba' }).name);
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const icon = (l, size) => (l.itemId ? IC.LabArt.icon(l.itemId, size) : IC.Plants.renderBudIcon(l.strainId, l.qualityId, size));

  let open = null; // { who, key, n, always }
  let app = null;

  const kidsOf = (state) => S.crewOf(state, 'chaval');
  const lotsOf = (state) => S.goods(state, true).filter(S.streetable);

  function html(state) {
    const kids = kidsOf(state);
    const lots = lotsOf(state);
    const head = `<header><h2 id="consign-title">Encargar una venta</h2><button class="btn btn-ghost btn-sm" data-cs="close" aria-label="Cerrar">✕</button></header>`;
    if (!kids.length || !lots.length) {
      return `${head}<div class="enc-body"><p>${kids.length ? 'No queda nada en el almacén que puedan vender.' : 'No tienes a nadie que venda en la calle.'}</p></div>`;
    }
    if (!kids.some((h) => h.id === open.who)) open.who = kids.slice().sort((a, b) => S.jobsOf(a).length - S.jobsOf(b).length)[0].id;
    if (!lots.some((l) => l.key === open.key)) open.key = lots[0].key;
    const h = kids.find((x) => x.id === open.who);
    const lot = lots.find((l) => l.key === open.key);
    const had = S.jobsOf(h).find((j) => j.key === lot.key);
    const max = S.jobMax(state, h, lot.key);
    open.n = Math.max(1, Math.min(max, open.n || (had && !had.always ? Math.floor(had.left) : max)));
    const full = !had && S.jobsOf(h).length >= S.MAX_JOBS;
    const step = max > 1000 ? 25 : max > 200 ? 10 : max > 40 ? 5 : 1;
    const days = open.n / Math.max(1, S.perDay(h));
    const money = Math.round((open.n * S.worth(state, lot) * 0.95 * (100 - S.cutOf(h))) / 100);
    const time = lot.itemId ? 'Solo se vende de noche.' : days < 0.75 ? 'Lo vende en menos de un día.' : days < 1.5 ? 'Tarda un día, más o menos.' : `Tarda unos ${Math.round(days)} días.`;
    const why = full ? `Ya tiene ${S.MAX_JOBS} encargos` : !open.always && max < 1 ? 'Ya está todo encargado' : '';
    return `${head}
      <div class="enc-body">
        <h3>Quién lo vende</h3>
        <div class="enc-who">${kids
          .map((k) => {
            const n = S.jobsOf(k).length;
            return `<button type="button" data-cs="who" data-id="${esc(k.id)}" class="${k === h ? 'on' : ''}" aria-pressed="${k === h}">${IC.Portraits.renderPortrait(k.face || k.id, { size: 46, name: k.name })}<span><strong>${esc(first(k))}</strong><small>${n ? `${n} ${n === 1 ? 'encargo' : 'encargos'}` : 'Sin encargos'}</small></span></button>`;
          })
          .join('')}</div>
        <h3>Qué vende</h3>
        <div class="enc-what">${lots
          .map((l) => `<button type="button" data-cs="key" data-id="${esc(l.key)}" class="${l === lot ? 'on' : ''}" aria-pressed="${l === lot}" style="--q:${quality(l.qualityId).color}">${icon(l, 40)}<span><strong>${esc(nameOf(l))}</strong><small>${esc(quality(l.qualityId).short || quality(l.qualityId).name)}, ${S.lotAmount(l, l.grams)}</small></span></button>`)
          .join('')}</div>
        <h3>Cuánto</h3>
        <div class="enc-mode"><button type="button" data-cs="some" class="${open.always ? '' : 'on'}" aria-pressed="${!open.always}">Una cantidad</button><button type="button" data-cs="always" class="${open.always ? 'on' : ''}" aria-pressed="${!!open.always}">Siempre que haya</button></div>
        ${
          open.always
            ? `<p>Es cosa de ${esc(first(h))} y de nadie más. Cuando entre más, sigue vendiendo.</p>`
            : `<strong class="tb-n">${S.lotAmount(lot, open.n)}</strong>
        ${max > 1 ? `<div class="tb-pick"><button type="button" data-cs="less" data-step="${step}" aria-label="Menos" ${open.n <= 1 ? 'disabled' : ''}>−</button><input type="range" min="1" max="${max}" value="${open.n}" data-cs="range" aria-label="Cantidad" /><button type="button" data-cs="more" data-step="${step}" aria-label="Más" ${open.n >= max ? 'disabled' : ''}>+</button></div>` : ''}
        <p>${time} Son unos <b>${IC.State.dots(money)} €</b> para ti, y te escribe al acabar.</p>`
        }
      </div>
      <footer><button class="btn btn-amber" data-action="job-do" data-id="${esc(h.id)}" ${why ? 'disabled' : ''}>${why || (had ? 'Cambiar el encargo' : `Encargárselo a ${esc(first(h))}`)}</button></footer>`;
  }

  function paint() {
    if (!open) return;
    IC.Paint.into(root.firstElementChild, html(app()));
    const input = root.querySelector('[data-cs="range"]');
    if (input) input.value = open.n;
  }
  function show(getState, who, key) {
    app = getState;
    const h = kidsOf(app()).find((x) => x.id === who);
    const had = h && S.jobsOf(h).find((j) => j.key === key);
    open = { who: who || '', key: key || '', n: 0, always: !!(had && had.always) };
    paint();
    root.classList.remove('hidden');
  }
  function close() {
    open = null;
    root.classList.add('hidden');
  }

  root.addEventListener('click', (e) => {
    if (e.target === root) return close();
    const b = e.target.closest('[data-cs]');
    if (!b || !open || b.disabled || b.dataset.cs === 'range') return;
    if (IC.FX) IC.FX.playSfx('click');
    const k = b.dataset.cs;
    if (k === 'close') return close();
    if (k === 'who' || k === 'key') Object.assign(open, { [k]: b.dataset.id, n: 0 });
    else if (k === 'some' || k === 'always') open.always = k === 'always';
    else open.n = Math.max(1, open.n + (k === 'more' ? 1 : -1) * Number(b.dataset.step));
    paint();
  });
  root.addEventListener('input', (e) => {
    if (!open || !e.target.matches('[data-cs="range"]')) return;
    open.n = Number(e.target.value) || 1;
    paint();
  });

  // Lo que hay elegido, para que main.js lo mande
  const chosen = () => open && { who: open.who, key: open.key, n: open.n, always: !!open.always };

  IC.ConsignUI = { show, close, chosen, refresh: paint, icon, nameOf, isOpen: () => !!open };
})(window);
