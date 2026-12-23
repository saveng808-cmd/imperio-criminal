// Imperio Criminal — ui/growshop.js
// El Grow Shop de Nico (semillas en sobres, abonos y equipo) y la elección de semilla y abono al plantar.
(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';
  const PAPER = '#eadcbf';
  const FEW = 6; // Al plantar, los sobres que se ven antes de «Ver todas»
  const TABS = [
    ['seeds', 'Semillas'],
    ['supplies', 'Abonos'],
    ['equip', 'Equipo'],
  ];
  const HOME = { indica: 'Su sitio es el armario', sativa: 'Su sitio es la parcela, al sol', hibrida: 'Se da bien dentro y fuera' };
  const CURES = { neem: 'Acaba con la araña roja.', fungicida: 'Quita el moho blanco de los cogollos.', calmag: 'Para cuando las hojas se ponen amarillas.' };
  // Cómo le sienta el sitio a cada semilla
  const FIT = {
    optimal: { tag: 'Ideal aquí', tone: 'good', indoor: 'Este es su sitio: crece antes y sale mejor.', outdoor: 'Este es su sitio: da mucha más cosecha.' },
    good: { tag: '', tone: '', indoor: 'Se da bien aquí.', outdoor: 'Se da bien aquí y suelta algo más de cosecha.' },
    ok: { tag: '', tone: 'warn', indoor: 'Aquí aguanta.', outdoor: 'Aquí aguanta, pero en el armario rinde más.' },
    bad: { tag: 'Mal sitio', tone: 'bad', indoor: 'En el armario se queda sin altura: da poco y sale peor.', outdoor: 'No es su sitio.' },
  };

  let tab = 'seeds';
  let picked = null; // El sobre que miras en la tienda
  let showAll = false;
  let painted = '';

  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES')} €`;
  const strains = () => IC.Catalog.WEED_STRAINS;
  const modal = () => document.getElementById('modal-growshop');
  const isOpen = () => !modal().classList.contains('hidden');

  function lasts(vMins) {
    const h = Math.round(vMins / 60);
    const d = Math.floor(h / 24);
    const days = d === 1 ? '1 día' : `${d} días`;
    if (!d) return `${h} h`;
    return h % 24 ? `${days} y ${h % 24} h` : days;
  }

  // --- DIBUJOS ---
  function bottle(id) {
    const def = IC.Catalog.GROW_FERTILIZERS[id] || IC.Catalog.GROW_REMEDIES[id];
    const c = def.color;
    const leaf = `<path d="M30 60V46M30 52l-9 -6M30 52l9 -6M30 56l-7 1M30 56l7 1" stroke="#2f4a2a" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    const shine = '<path d="M15 36v24" stroke="#fff" stroke-opacity="0.35" stroke-width="4" stroke-linecap="round"/>';
    const ART = {
      jug: `<path d="M14 22h13l0 -7h10v7l8 6c4 3 6 7 6 12v26c0 4 -2 6 -6 6H15c-4 0 -6 -2 -6 -6V30c0 -5 1 -8 5 -8z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M36 27l5 4c2 2 3 4 3 7h-8z" fill="${INK}"/><rect x="24" y="5" width="16" height="11" rx="2" fill="#26221e" stroke="${INK}" stroke-width="4"/><rect x="19" y="42" width="24" height="22" rx="2" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>${leaf}`,
      spray: `<path d="M22 24h16v7c7 4 10 9 10 16v19c0 4 -2 6 -6 6H18c-4 0 -6 -2 -6 -6V47c0 -7 3 -12 10 -16z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M20 6h22l7 6 -9 1v11H22V14h-6l-3 7 -4 -2 4 -11z" fill="#e8dfd0" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="18" y="43" width="24" height="20" rx="2" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>${leaf}`,
      jar: `<rect x="10" y="22" width="40" height="50" rx="7" fill="${c}" stroke="${INK}" stroke-width="4"/><rect x="13" y="8" width="34" height="14" rx="3" fill="#e8dfd0" stroke="${INK}" stroke-width="4"/><path d="M21 11v8M28 11v8M35 11v8" stroke="${INK}" stroke-opacity="0.45" stroke-width="2.500"/><rect x="17" y="38" width="26" height="25" rx="2" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>${leaf}`,
    };
    const kind = IC.Catalog.GROW_FERTILIZERS[id] ? 'jug' : id === 'calmag' ? 'jar' : 'spray';
    return `<svg class="gs-bottle" viewBox="0 0 60 77" aria-hidden="true">${ART[kind]}${shine}</svg>`;
  }

  const colorOf = (f) => f.name.match(/Rojo|Azul|Verde/)[0].toLowerCase();
  const effect = (f) => {
    const pct = (m) => Math.round(Math.abs(m - 1) * 100);
    if (f.id === 'fert_red') return `Un ${pct(f.yieldMult)} % más de cosecha, pero de peor calidad.`;
    if (f.id === 'fert_blue') return `Crece un ${pct(f.timeMult)} % más rápido, sin perder nada.`;
    return `Sube la calidad. A cambio tarda un ${pct(f.timeMult)} % más.`;
  };

  // Un sobre de semillas. o: { attrs, on, note, tone, tag, off }
  function packet(st, o) {
    const lin = IC.Catalog.WEED_LINEAGES[st.lineage];
    return `
      <button class="gs-packet lin-${st.lineage} ${o.on ? 'on' : ''} ${o.off ? 'off' : ''}" ${o.attrs} aria-pressed="${!!o.on}">
        <span class="gs-envelope">
          <span class="gs-flap">${esc(lin.short)}</span>
          <span class="gs-window">${IC.Plants.renderBudIcon(st.id, 'buena', 64)}</span>
          <strong>${esc(st.name)}</strong>
          ${o.tag ? `<em class="${o.tagTone || ''}">${o.tag}</em>` : ''}
        </span>
        <small class="${o.tone || ''}">${o.note}</small>
      </button>`;
  }

  const facts = (list) => `<dl class="gs-facts">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

  // =========================================================================
  // LA TIENDA
  // =========================================================================
  function nicoLine(state) {
    const tip = IC.Garden.todaysTip(state);
    if (tip) return tip;
    const shop = IC.Shop.ensure(state);
    const when = IC.Shop.nextText(state);
    const left = Object.values(shop.seeds).filter((n) => n > 0).length;
    if (left <= 3) return `Me pillas casi sin nada. Traigo género ${when}.`;
    if (IC.Shop.cameToday(state)) return `Me acaba de llegar todo esto. Vuelvo a traer ${when}.`;
    return `Es lo que me queda. Traigo más ${when}.`;
  }

  const stockText = (n) => (n <= 0 ? 'Agotada' : n === 1 ? 'Queda 1' : `Quedan ${n}`);

  function seedsTab(state) {
    const shop = IC.Shop.ensure(state);
    const mine = state.grow.seeds;
    const order = { indica: 0, sativa: 1, hibrida: 2 };
    const list = Object.keys(shop.seeds)
      .filter((id) => strains()[id])
      .map((id) => ({ st: strains()[id], left: IC.Shop.seedsLeft(state, id) }))
      .sort((a, b) => (a.left > 0 ? 0 : 1) - (b.left > 0 ? 0 : 1) || order[a.st.lineage] - order[b.st.lineage] || a.st.name.localeCompare(b.st.name));
    if (!list.some((x) => x.st.id === picked)) picked = list.length ? list[0].st.id : null;
    const cards = list
      .map(({ st, left }) =>
        packet(st, {
          attrs: `data-action="gs-look" data-id="${st.id}"`,
          on: st.id === picked,
          off: left <= 0,
          note: stockText(left),
          tone: left === 1 ? 'warn' : '',
          tag: left > 0 && IC.Shop.isFresh(state, st.id) && IC.Shop.cameToday(state) ? 'Nueva' : '',
        })
      )
      .join('');
    if (!picked) return { body: '<p class="gs-empty">Hoy no queda ni una semilla.</p>' };

    const st = strains()[picked];
    const left = IC.Shop.seedsLeft(state, picked);
    const env = st.lineage === 'sativa' ? 'outdoor' : 'indoor';
    const prev = IC.Actions.computeGrowPreview(state, env, picked, '');
    const one = prev.seedPrice;
    const three = Math.round(one * 3 * 0.9);
    const own = mine[picked] || 0;
    const buy = (n, price, cls) =>
      `<button class="${cls}" data-action="buy-grow-seed" data-id="${picked}" data-qty="${n}" ${left < n || state.cash < price ? 'disabled' : ''}>Comprar ${n}<b>${euros(price)}</b></button>`;
    const why = left <= 0 ? `Se ha acabado. Trae género ${IC.Shop.nextText(state)}.` : state.cash < one ? `Te faltan ${euros(one - Math.floor(state.cash))}.` : own ? `Ya tienes ${own}.` : left < 3 ? '' : 'Llevándote 3 te hace un 10 %.';
    return {
      body: `<div class="gs-grid">${cards}</div>`,
      side: `
        <section class="gs-detail" aria-live="polite">
          <h3>${esc(st.name)}</h3>
          <p class="gs-where">${esc(IC.Catalog.WEED_LINEAGES[st.lineage].short)}. ${HOME[st.lineage]}.</p>
          <p class="gs-desc">${esc(st.desc)}</p>
          ${facts([
            ['Se vende a', `${st.prices.neutra}–${st.prices.excelente} €/g`],
            ['Tarda', lasts(prev.durationVMins)],
            ['Da unos', `${prev.grams} g`],
          ])}
          <div class="gs-buy">${buy(1, one, 'gs-main')}${buy(3, three, 'gs-more')}</div>
          <p class="gs-why">${why}</p>
        </section>`,
    };
  }

  function supplyRow(state, def, title, text) {
    const left = IC.Shop.suppliesLeft(state, def.id);
    const own = state.grow.supplies[def.id] || 0;
    const poor = left > 0 && state.cash < def.cost;
    return `
      <li class="gs-row ${left ? '' : 'off'}">
        ${bottle(def.id)}
        <div>
          <strong>${esc(title)}</strong>
          <p>${esc(text)}</p>
          <small><span class="${left === 1 ? 'warn' : ''}">${left <= 0 ? 'Agotado' : left === 1 ? 'Queda 1' : `Quedan ${left}`}</span>${own ? `<span class="own">Tienes ${own}</span>` : ''}${poor ? '<span>No te llega</span>' : ''}</small>
        </div>
        <button class="gs-main" data-action="buy-grow-supply" data-id="${def.id}" ${left <= 0 || poor ? 'disabled' : ''} aria-label="Comprar ${esc(title)} por ${def.cost} euros">Comprar<b>${euros(def.cost)}</b></button>
      </li>`;
  }

  function suppliesTab(state) {
    const ferts = Object.values(IC.Catalog.GROW_FERTILIZERS).map((f) => supplyRow(state, f, `Abono ${colorOf(f)}, ${f.name.split(' · ')[1]}`, effect(f)));
    const rems = Object.values(IC.Catalog.GROW_REMEDIES).map((r) => supplyRow(state, r, r.name, CURES[r.id]));
    return { body: `<h3 class="gs-h">Para que rinda más</h3><ul class="gs-list">${ferts.join('')}</ul><h3 class="gs-h">Si se pone mala</h3><ul class="gs-list">${rems.join('')}</ul>` };
  }

  function equipRow(state, icon, title, cur, next, max, action, id, key) {
    const poor = next && state.cash < next.cost;
    return `
      <li class="gs-row">
        <span class="gs-tile" aria-hidden="true">${icon}</span>
        <div>
          <strong>${esc(title)}</strong>
          <p>${next ? `<b>${esc(next.name)}.</b> ${esc(next.desc)}` : esc(cur.desc)}</p>
          <small><span>Ahora: ${esc(cur.name)}</span>${next ? IC.GardenUI.boost(state, key) : ''}${poor ? '<span>No te llega</span>' : ''}</small>
        </div>
        ${next ? `<button class="gs-main" data-action="${action}" data-id="${id}" ${poor ? 'disabled' : ''} aria-label="Comprar ${esc(next.name)} por ${next.cost} euros">${max === 0 ? 'Comprar' : 'Mejorar'}<b>${euros(next.cost)}</b></button>` : '<span class="gs-done">Lo mejor</span>'}
      </li>`;
  }

  function equipTab(state) {
    const gear = Object.keys(IC.Catalog.GROW_EQUIPMENT).map((id) => {
      const i = IC.Actions.getGrowEquipTier(state, id);
      return equipRow(state, i.def.icon, i.def.category, i.current, i.next, i.lvl, 'buy-grow-equip', id, id);
    });
    const dry = ['indoor', 'outdoor'].map((env) => {
      const i = IC.Actions.getGrowDryingUpgrade(state, env);
      return equipRow(state, i.current.icon, env === 'indoor' ? 'Secado en el armario' : 'Secado en la parcela', i.current, i.next, i.lvl, 'upgrade-grow-drying', env, i.key);
    });
    return { body: `<ul class="gs-list">${gear.concat(dry).join('')}</ul>` };
  }

  function render(state) {
    const root = document.getElementById('growshop-modal-body');
    IC.Actions.getGrowEquipTier(state, 'pots'); // Prepara el cultivo en partidas antiguas
    const view = tab === 'supplies' ? suppliesTab(state) : tab === 'equip' ? equipTab(state) : seedsTab(state);
    const html = `
      <header class="gs-head">
        ${IC.Portraits.renderPortrait('nico_growshop', { size: 62, mood: 'happy', name: 'Nico' })}
        <div><h2 id="gs-title">La Hoja Verde</h2><p class="${IC.Garden.canAsk(state) ? '' : 'gs-tip'}">${nicoLine(state)}</p>${IC.Garden.canAsk(state) ? '<button class="gs-ask" data-action="ask-nico">Pedirle un consejo</button>' : ''}</div>
        <button class="gs-close" data-action="gs-close" aria-label="Salir de la tienda">✕</button>
      </header>
      <nav class="gs-tabs">
        ${TABS.map(([id, label]) => `<button class="${tab === id ? 'on' : ''}" data-action="growshop-tab" data-id="${id}" ${tab === id ? 'aria-current="page"' : ''}>${label}</button>`).join('')}
        <span>${euros(Math.floor(state.cash))}</span>
      </nav>
      <div class="gs-main-area ${view.side ? 'split' : ''}">
        <div class="gs-scroll">${view.body}</div>
        ${view.side || ''}
      </div>`;
    if (html === painted && isOpen()) return;
    const old = root.querySelector('.gs-scroll');
    const y = old && root.dataset.tab === tab && isOpen() ? old.scrollTop : 0;
    root.innerHTML = painted = html;
    root.dataset.tab = tab;
    root.querySelector('.gs-scroll').scrollTop = y;
    modal().classList.remove('hidden');
  }

  function open(state, toTab) {
    if (state.era === 0 && state.street.location !== 'growshop') {
      IC.View.showToast('Para comprar tienes que ir al Grow Shop. Lo tienes en el mapa del móvil.', 'error');
      return;
    }
    if (toTab) tab = toTab;
    render(state);
    if (IC.FX) IC.FX.playVoiceSpeech('nico_growshop', nicoLine(state), 'Nico');
  }

  const close = () => modal().classList.add('hidden');

  // =========================================================================
  // PLANTAR
  // =========================================================================
  // o: { plotId, env, strainId, fertId, getSeeds } — getSeeds: el botón para ir a por semillas
  function planter(state, o) {
    const mine = state.grow.seeds;
    const rank = { optimal: 0, good: 1, ok: 2, bad: 3 };
    const list = Object.keys(mine)
      .filter((id) => mine[id] > 0 && strains()[id])
      .map((id) => ({ st: strains()[id], fit: IC.Catalog.evaluateGrowMatch(id, o.env).rating }))
      .sort((a, b) => rank[a.fit] - rank[b.fit] || b.st.prices.excelente - a.st.prices.excelente);
    if (!list.length) return `<div class="grow-ctrl-block gs-plant"><h3>No te quedan semillas</h3><p>Nico no tiene siempre las mismas: cambia de género cada 2 o 3 días.</p>${o.getSeeds}</div>`;

    const cur = list.find((x) => x.st.id === o.strainId) || list[0];
    const at = list.indexOf(cur);
    const all = showAll || list.length <= FEW || at >= FEW;
    const cards = (all ? list : list.slice(0, FEW))
      .map(({ st, fit }) =>
        packet(st, {
          attrs: `data-action="gs-seed" data-id="${st.id}" data-env="${o.env}"`,
          on: st === cur.st,
          note: mine[st.id] === 1 ? 'Tienes 1' : `Tienes ${mine[st.id]}`,
          tag: FIT[fit].tag,
          tagTone: FIT[fit].tone,
        })
      )
      .join('');

    const sup = state.grow.supplies;
    const fert = IC.Catalog.GROW_FERTILIZERS[o.fertId] && sup[o.fertId] > 0 ? IC.Catalog.GROW_FERTILIZERS[o.fertId] : null;
    const chip = (id, art, label, note, off) =>
      `<button class="${(fert ? fert.id : '') === id ? 'on' : ''}" data-action="gs-fert" data-id="${id}" data-env="${o.env}" aria-pressed="${(fert ? fert.id : '') === id}" ${off ? 'disabled' : ''}>${art}<span>${label}<small>${note}</small></span></button>`;
    const ferts = Object.values(IC.Catalog.GROW_FERTILIZERS)
      .map((f) => chip(f.id, bottle(f.id), `Abono ${colorOf(f)}`, sup[f.id] > 0 ? `Tienes ${sup[f.id]}` : 'No tienes', !(sup[f.id] > 0)))
      .join('');

    const prev = IC.Actions.computeGrowPreview(state, o.env, cur.st.id, fert ? fert.id : '');
    return `
      <div class="grow-ctrl-block gs-plant">
        <h3>¿Qué plantas?</h3>
        <div class="gs-grid">${cards}</div>
        ${list.length > FEW && at < FEW ? `<button class="gs-link" data-action="gs-all">${showAll ? 'Ver menos' : `Ver las ${list.length}`}</button>` : ''}
        <h3>¿Con abono?</h3>
        <div class="gs-ferts">${chip('', '<i class="gs-none" aria-hidden="true"></i>', 'Sin abono', 'Lo normal')}${ferts}</div>
        ${fert ? `<p>${effect(fert)}</p>` : ''}
        ${facts([
          ['Dará unos', `${prev.grams} g`],
          ['Tarda', lasts(prev.durationVMins)],
          ['Calor', `+${prev.heatGain} %`],
        ])}
        <p class="gs-fit ${FIT[cur.fit].tone}">${FIT[cur.fit][o.env]}</p>
        ${IC.GardenUI.odds(state, prev.quality, o.env, 'Si la cuidas bien, puede salir')}
        <button class="gs-main wide" data-action="start-grow" data-id="${o.plotId}" data-strain="${cur.st.id}" data-fert="${fert ? fert.id : ''}">Plantar ${esc(cur.st.name)}</button>
      </div>`;
  }

  IC.GrowShop = {
    render,
    open,
    close,
    isOpen,
    planter,
    refresh: (state) => isOpen() && render(state),
    setTab: (state, id) => {
      tab = TABS.some((t) => t[0] === id) ? id : 'seeds';
      render(state);
    },
    look: (state, id) => {
      picked = id;
      render(state);
    },
    toggleAll: () => (showAll = !showAll),
  };
})(window);
