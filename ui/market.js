// Imperio Criminal — ui/market.js
// La pantalla de Precios del móvil (lo que se dice, a cuánto está hoy lo tuyo y la lista entera) y la flecha que sale al lado
// de un precio en las demás pantallas. Por qué sube y baja cada una lo lleva core/market.js; los estilos están en market.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;
  const M = IC.Market;

  const QUALS = ['mala', 'neutra', 'buena', 'excelente'];
  const LINES = ['indica', 'sativa', 'hibrida'];
  const LOUD = 8; // A partir de aquí se avisa en la pantalla de inicio de que algo tuyo se ha movido
  let seen = ''; // La mañana que ya has mirado

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const money = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const priceOf = (strainId, qualityId) => IC.Catalog.getStreetPricePerGram(strainId, qualityId);
  const today = (state) => (state.market ? `${state.world && state.world.seed}:${state.market.day}` : '');

  // «▲ 12 %», o nada si está como siempre. En verde, lo que se paga mejor
  function tag(id) {
    const p = M.pct(id);
    if (Math.abs(p) < M.NOTE) return '';
    const n = Math.abs(p);
    return `<em class="mk-tag ${p > 0 ? 'up' : 'down'}" title="En la calle se paga hoy un ${n} % ${p > 0 ? 'más' : 'menos'} que de costumbre">${p > 0 ? '▲' : '▼'}&nbsp;${n}&nbsp;%</em>`;
  }

  // La marca del icono: lo tuyo que más se ha movido y aún no has mirado
  function badge(state) {
    if (!state.market || seen === today(state)) return '';
    const top = Object.keys(M.goods(state)).map((id) => M.pct(id)).sort((a, b) => Math.abs(b) - Math.abs(a))[0] || 0;
    return Math.abs(top) < LOUD ? '' : `<i class="mk-dot ${top > 0 ? 'up' : 'down'}" aria-label="Hay precios que se han movido">${top > 0 ? '▲' : '▼'}</i>`;
  }

  // =========================================================================
  // LO QUE SE DICE
  // =========================================================================
  function trackOf(rec) {
    if (!rec || !rec[1]) return 'No sabes si suele acertar';
    return rec[1] === 1 ? (rec[0] ? 'La otra vez acertó' : 'La otra vez no acertó') : `Ha acertado ${rec[0]} de ${rec[1]}`;
  }

  function rumour(state, r) {
    const who = IC.Patio.person(state, r.who);
    const by = r.sure && IC.Catalog.STREET_EMPLOYERS[r.sure.by];
    const day = IC.State.getVirtualDay;
    const when = day(r.at) === day(vNow(state)) ? 'a las 6:00' : 'mañana';
    const move = r.up ? 'sube' : 'baja';
    const how =
      r.when === 'on'
        ? { cls: r.up ? 'up' : 'down', text: `Era verdad: ${r.first ? 'hoy ya' : 'aún'} se nota` }
        : r.when === 'no'
        ? { cls: '', text: 'Era mentira: no se ha movido' }
        : r.sure
        ? r.sure.ok
          ? { cls: r.up ? 'up' : 'down', text: `Es verdad: ${when} ${move}` }
          : { cls: '', text: 'Es mentira: se queda como está' }
        : { cls: `${r.up ? 'up' : 'down'} maybe`, text: `Si es verdad, ${when} ${move}` };
    return `
      <li class="mk-say ${r.when === 'no' ? 'off' : ''}" data-key="r${r.id}">
        <span class="mk-face">${IC.Portraits.renderPortrait(r.who, { size: 44, name: who.name })}</span>
        <div>
          <p class="mk-who"><strong>${esc(who.name)}</strong><small>${trackOf(r.rec)}</small></p>
          <p class="mk-text">«${esc(r.text)}»</p>
          <p class="mk-will ${how.cls}"><b>${how.cls ? `${r.up ? '▲' : '▼'} ` : ''}${esc(r.name)}</b> ${how.text}${by && r.when === 'soon' ? `<small>Te lo ha dicho ${esc(by.dealerName)}</small>` : ''}</p>
        </div>
      </li>`;
  }

  // =========================================================================
  // LO TUYO
  // =========================================================================
  // Los últimos días en una línea fina. La raya de detrás es el precio de siempre
  function spark(state, id) {
    const h = ((state.market && state.market.hist) || {})[id] || [];
    if (h.length < 3) return '<span class="mk-line"></span>';
    const [W, H, P] = [56, 26, 4];
    const lo = Math.min(0.88, ...h);
    const hi = Math.max(1.12, ...h);
    const x = (i) => (P + (i * (W - P * 2)) / (h.length - 1)).toFixed(1);
    const y = (f) => (H - P - ((f - lo) / (hi - lo)) * (H - P * 2)).toFixed(1);
    const last = h[h.length - 1];
    const cls = Math.abs(last - 1) * 100 < M.NOTE ? '' : last > 1 ? 'up' : 'down';
    return `<svg class="mk-line ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Los últimos ${h.length} días"><path class="usual" d="M0 ${y(1)}H${W}"/><path d="${h.map((f, i) => `${i ? 'L' : 'M'}${x(i)} ${y(f)}`).join('')}"/><circle cx="${x(h.length - 1)}" cy="${y(last)}" r="3"/></svg>`;
  }

  function mine(state) {
    const lots = (state.street.inventory || []).filter((l) => l.grams > 0);
    const total = lots.reduce((n, l) => n + l.grams * priceOf(l.strainId, l.qualityId), 0);
    const store = state.era > 0 && state.staff && state.staff.hold;
    const tier = (l) => (IC.Catalog.WEED_QUALITIES[l.qualityId] || { tier: 1 }).tier;
    const best = {};
    lots.forEach((l) => (best[l.strainId] = Math.max(best[l.strainId] || 0, l.grams * priceOf(l.strainId, l.qualityId))));
    // Arriba, lo que hoy se paga mejor
    lots.sort((a, b) => M.pct(b.strainId) - M.pct(a.strainId) || best[b.strainId] - best[a.strainId] || (a.strainId < b.strainId ? -1 : a.strainId > b.strainId ? 1 : 0) || tier(b) - tier(a));
    const row = (l, i) => {
      const q = IC.Catalog.WEED_QUALITIES[l.qualityId];
      const first = !i || lots[i - 1].strainId !== l.strainId;
      const why = first ? M.whyOf(state, l.strainId) : '';
      // Con almacén, lo que está barato se puede guardar para otro día sin que lo venda tu gente
      const key = store ? IC.Staff.lotKey(l) : '';
      const by = store ? state.henchmen.filter((h) => IC.Staff.jobsOf(h).some((j) => j.key === key)) : [];
      const kids = store && IC.Staff.crewOf(state, 'chaval').length;
      return `
        <li style="--q:${q.color}" data-key="${l.strainId}:${l.qualityId}">
          ${IC.Plants.renderBudIcon(l.strainId, l.qualityId, 34)}
          <span class="mk-name"><strong>${esc(M.nameOf(l.strainId))}</strong>${first ? tag(l.strainId) : ''}<small><i>${esc(q.name)}</i>, ${IC.State.formatWeight(l.grams)}</small>${why ? `<small>${why}</small>` : ''}${kids ? `<button class="mk-hold ${by.length ? 'on' : ''}" data-action="job-open" data-id="${by.length === 1 ? by[0].id : ''}" data-lot="${esc(key)}">${by.length ? `Lo vende ${esc(by.map((h) => IC.State.firstName(h.name)).join(' y '))}` : 'Encargar'}</button>` : ''}</span>
          ${first ? spark(state, l.strainId) : '<span class="mk-line"></span>'}
          <span class="mk-cost"><b>${IC.State.dots(priceOf(l.strainId, l.qualityId))}&nbsp;€/g</b><small>${money(l.grams * priceOf(l.strainId, l.qualityId))}</small></span>
        </li>`;
    };
    return `
      <h3 class="ph-group">${state.era > 0 ? 'Lo del almacén vale' : 'Llevas encima'} <b>${money(total)}</b></h3>
      ${lots.length ? `<ul class="mk-mine">${lots.map(row).join('')}</ul>` : '<p class="ph-empty small">Ahora mismo, nada.</p>'}
      ${store && lots.length ? '<p class="mk-how">Encarga a tu gente lo que quieras vender ya. Lo que esté barato puedes guardarlo desde el almacén.</p>' : ''}`;
  }

  // =========================================================================
  // LA LISTA ENTERA
  // =========================================================================
  function movers() {
    const all = Object.keys(IC.Catalog.WEED_STRAINS).map((id) => ({ id, p: M.pct(id) })).filter((x) => Math.abs(x.p) >= M.NOTE);
    const list = (name, items) => (items.length ? `<div><h4>${name}</h4>${items.slice(0, 4).map((x) => `<span>${esc(M.nameOf(x.id))}${tag(x.id)}</span>`).join('')}</div>` : '');
    const up = all.filter((x) => x.p > 0).sort((a, b) => b.p - a.p);
    const down = all.filter((x) => x.p < 0).sort((a, b) => a.p - b.p);
    return up.length || down.length ? `<div class="mk-moves">${list('Más caras', up)}${list('Más baratas', down)}</div>` : '';
  }

  function table(state) {
    const row = (id) => `<tr data-key="${id}"><th>${esc(M.nameOf(id))}${tag(id)}</th>${QUALS.map((q) => `<td>${IC.State.dots(priceOf(id, q))}</td>`).join('')}</tr>`;
    const group = (name, color, ids) => (ids.length ? `<tbody><tr class="lin"><th colspan="5" style="color:${color}">${esc(name)}</th></tr>${ids.map(row).join('')}</tbody>` : '');
    const strains = IC.Catalog.WEED_STRAINS;
    return `
      <h3 class="ph-group">En la calle hoy (€/g)</h3>
      ${movers()}
      <table class="ph-prices"><thead><tr><th></th>${QUALS.map((q) => `<td style="color:${IC.Catalog.WEED_QUALITIES[q].color}">${esc(IC.Catalog.WEED_QUALITIES[q].name)}</td>`).join('')}</tr></thead>
      ${group('Las que has creado tú', '#f0b440', IC.Breed.list(state).map((r) => r.id).filter((id) => strains[id]))}
      ${LINES.map((lin) => group(IC.Catalog.WEED_LINEAGES[lin].name, IC.Catalog.WEED_LINEAGES[lin].color, Object.keys(strains).filter((id) => strains[id].lineage === lin))).join('')}</table>`;
  }

  function screen(state) {
    seen = today(state);
    const said = M.talk(state);
    return `
      ${state.market ? '<p class="mk-how">Los precios cambian cada mañana, a las 6:00. Si vendes mucho de la misma, baja. Si la dejas unos días, se recupera.</p>' : ''}
      ${said.length ? `<h3 class="ph-group">Se dice por ahí</h3><ul class="mk-says">${said.map((r) => rumour(state, r)).join('')}</ul>` : ''}
      ${mine(state)}
      ${table(state)}`;
  }

  IC.MarketUI = { tag, badge, screen };
})(window);
