// Imperio Criminal — ui/hq.js
// El local del cártel por dentro (de la Era II en adelante), como una casa cortada por la mitad: arriba tres armarios,
// en medio el cuarto de atrás, el almacén y el despacho, y abajo los tres bancales del patio.
// Aquí solo se pinta: los sitios son de core/rooms.js, los dibujos del cultivo de ui/growart.js y los estilos de hq.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';
  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const f1 = (n) => Math.round(n * 10) / 10;

  // El dibujo de cada sitio cambia pocas veces y cuesta hacerlo: se guarda el último
  const drawn = {};
  function once(id, parts, make) {
    const key = JSON.stringify(parts);
    if (!drawn[id] || drawn[id].key !== key) drawn[id] = { key, svg: make() };
    return drawn[id].svg;
  }

  // =========================================================================
  // LOS SEIS SITIOS PARA PLANTAR
  // =========================================================================
  function roomArt(state, id, off) {
    const b = state.grow[id];
    const lvl = (kind) => IC.Rooms.level(state, kind, id);
    const v = state.worldMinutes || 570;
    const dry = b && b.status === 'drying' ? Math.round(Math.min(1, Math.max(0, (v - b.dryStartV) / Math.max(1, b.dryEndV - b.dryStartV))) * 8) / 8 : 0;
    const o = {
      indoor: IC.Rooms.envOf(id) === 'indoor',
      off,
      dry,
      phase: IC.State.getDayPhase(v).id,
      lights: lvl('lights'),
      pots: lvl('pots'),
      fan: lvl('fan'),
      cover: lvl('cover'),
      dryer: lvl('dryer'),
    };
    if (o.indoor) o.phase = ''; // Dentro da igual la hora
    const look = b && [b.status, b.strainId, b.startedAtV, b.training, b.diseaseId, b.snippedBuds, b.deadLeaves, Math.round(IC.Actions.getGrowPct(b)), (b.hydration || 0) < 30];
    return once(id, [o, look], () => IC.GrowArt.room(Object.assign({ batch: b }, o)));
  }

  function room(state, id) {
    const b = state.grow[id];
    const s = IC.GardenUI.status(state, id);
    const off = s.tone === 'off';
    const cost = off ? IC.Actions.getMissingGrowGear(state, id).reduce((n, m) => n + m.cost, 0) : 0;
    const note = b ? IC.Catalog.WEED_STRAINS[b.strainId].name : off ? `Por ${euros(cost)}` : 'Planta algo';
    const bar =
      b && b.status === 'growing'
        ? `<i class="hq-bar"><b data-vgrow-fill="${id}" style="width:${Math.round(IC.Actions.getGrowPct(b))}%"></b></i>`
        : b && b.status === 'drying'
        ? `<i class="hq-bar dry"><b data-vprogress-start="${b.dryStartV}" data-vprogress-end="${b.dryEndV}" style="width:${Math.min(100, Math.max(0, Math.round((((state.worldMinutes || 570) - b.dryStartV) / Math.max(1, b.dryEndV - b.dryStartV)) * 100)))}%"></b></i>`
        : '';
    const h = IC.Staff.keeperOf(state, id);
    return `
      <button class="hq-room t-${s.tone} ${s.rank >= 5 && !(h && IC.Staff.isKept(state, id)) ? 'now' : ''}" data-key="${id}" data-action="open-grow-room" data-id="${id}">
        ${roomArt(state, id, off)}
        ${h ? `<span class="hq-faces">${IC.Portraits.renderPortrait(h.face, { size: 38, name: h.name })}</span>` : ''}
        <span class="hq-plate"><strong>${esc(IC.Rooms.label(state, id))}</strong><small>${esc(note)}</small></span>
        <em>${esc(s.text)}</em>
        ${bar}
      </button>`;
  }

  // =========================================================================
  // EL ALMACÉN: cada bolsa es un hueco ocupado. El color es el de su calidad, y el tamaño, lo que hay dentro
  // =========================================================================
  // Una bolsa, un paquete o una caja, con la base en (0, 0). Las bolsas las dibuja ui/bags.js
  function parcel(lot) {
    if (!lot.itemId) return `${lot.many ? `<g transform="translate(-10 -4) scale(0.9)">${IC.Bags.shape(lot)}</g>` : ''}${IC.Bags.shape(lot)}`;
    const bag = lot.itemId === 'extasis' && lot.color ? `extasis_bolsa_${lot.color}` : lot.itemId;
    if (IC.Painted.has(bag)) return `<ellipse cx="0" cy="0" rx="22" ry="4" fill="#000" opacity="0.45"/>${IC.Painted.fit(bag, -27, -56, 54, 57)}`;
    const color = (IC.Catalog.CONTRABAND_CATALOG[lot.itemId] || { color: '#e3d6c3' }).color;
    const line = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;
    return `<ellipse cx="0" cy="0" rx="27" ry="4" fill="#000" opacity="0.45"/><path d="M-19 0V-31H19V0Z" fill="#cfc6b6" ${line}/><path d="M-22 -31H22V-41H-22Z" fill="${color}" ${line}/><path d="M-19 -22H19V-8H-19Z" fill="${color}" stroke="${INK}" stroke-width="2"/><path d="M-13 -27V-5" stroke="#fff" stroke-opacity="0.4" stroke-width="3" stroke-linecap="round"/>`;
  }

  // La estantería pintada, dos veces y en espejo para llenar el ancho, con sus baldas a la altura de las bolsas
  function shelves(name, shelfY) {
    const [a, , c] = IC.Painted.LINES[name];
    const h = (shelfY[2] - shelfY[0]) / (c - a);
    const w = (h * IC.Painted.size(name)[0]) / IC.Painted.size(name)[1];
    const img = `<image href="${IC.Painted.src(name)}" x="${f1(320 - w)}" y="${f1(shelfY[0] - a * h)}" width="${f1(w + 0.5)}" height="${f1(h)}"/>`;
    return `${img}<g transform="translate(640 0) scale(-1 1)">${img}</g>`;
  }

  const WALL = 'assets/scene_piso_empty.jpg';
  function storeArt(state) {
    const slots = IC.State.getSlots(state);
    const lots = slots.map((l) => (l && l.grams > 0 ? { strainId: l.strainId, qualityId: l.qualityId, itemId: IC.State.isContrabandSlot(l) ? l.itemId : '', color: l.itemId === 'extasis' && state.lab && state.lab.stamp ? state.lab.stamp.color : '', pack: l.pack || 0, many: l.pack > 0 && l.pack < 1000 && l.grams >= l.pack * 4, grams: l.pack ? l.pack : l.grams >= 60 ? 60 : 1 } : 0));
    return once('store', [lots, state.buildings.garito >= 4], () => {
      const cols = Math.ceil(slots.length / 3);
      const cell = 600 / cols;
      const k = f1(Math.min(1, cell / 60) * 10) / 10;
      const shelfY = [76, 148, 220];
      const name = state.buildings.garito >= 4 ? IC.Painted.best('almacen_2', 'almacen') : IC.Painted.best('almacen');
      const plank = (y) =>
        `<path d="M8 ${y}H632V${y + 10}H8Z" fill="#6f4a2a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M14 ${y + 3}H626" stroke="#b07f4d" stroke-width="1.800" opacity="0.75"/><path d="M60 ${y + 7}h70M210 ${y + 6}h96M390 ${y + 7}h54M520 ${y + 6}h72" stroke="${INK}" stroke-width="1" opacity="0.5"/>`;
      const post = (x) => `<path d="M${x} 0H${x + 11}V246H${x}Z" fill="#7a4632" stroke="${INK}" stroke-width="3"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${x + 5.5}" cy="${12 + i * 20}" r="1.700" fill="${INK}"/>`).join('')}`;
      return `
        <svg class="hq-art" viewBox="0 0 640 246" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          ${name ? shelves(name, shelfY) : `<image href="${WALL}" x="-170" y="-96" width="1130" height="636" preserveAspectRatio="none"/>
          <rect width="640" height="246" fill="#000" opacity="0.38"/>
          ${post(8)}${post(314)}${post(621)}
          ${shelfY.map(plank).join('')}`}
          ${lots
            .map((l, i) => (l ? `<g transform="translate(${f1(20 + cell * ((i % cols) + 0.5))} ${shelfY[Math.floor(i / cols)]}) scale(${k})">${parcel(l)}</g>` : ''))
            .join('')}
        </svg>`;
    });
  }

  // Trozos de la pintura del piso: el catre y la mesa con la lámpara
  const crop = (x, y, w) => `<svg class="hq-art" viewBox="0 0 300 246" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${WALL}" x="${x}" y="${y}" width="${w}" height="${f1((w * 756) / 1344)}"/></svg>`;
  const BED = crop(-30, -232, 960);
  const DESK = crop(-272, -96, 800);
  // El cuarto y el despacho pintados: se reforman cuando el local llega al nivel 4
  const lookOf = (state, name) => (state.buildings.garito >= 4 ? IC.Painted.best(`${name}_2`, name) : IC.Painted.best(name));
  function painted(state, name, old) {
    const n = lookOf(state, name);
    // En el cuarto, lo que importa (la cama y la lámpara) está a la izquierda
    // Las normas, clavadas en el corcho, o en el plano de la ciudad cuando el despacho está reformado
    const papers = name === 'despacho' && n && state.live ? `<g transform="translate(${n === 'despacho_2' ? -14 : 0} 0)">${IC.BoardUI.papers(state)}</g>` : '';
    return n ? `<svg class="hq-art" viewBox="0 0 300 246" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${IC.Painted.src(n)}" x="${name === 'cuarto' ? -14 : -69}" y="0" width="438" height="246" preserveAspectRatio="xMidYMid slice"/>${papers}</svg>` : old;
  }

  function ground(state) {
    const space = IC.Stash.room(state);
    const full = space.full;
    const crew = state.henchmen || [];
    const faces = crew.slice(0, 3).map((h) => IC.Portraits.renderPortrait(h.face, { size: 38, name: h.name })).join('');
    return `
      <button class="hq-room" data-key="bed" data-action="open-bed">
        ${painted(state, 'cuarto', BED)}
        <span class="hq-plate"><strong>El cuarto</strong><small>Descansar</small></span>
      </button>
      <button class="hq-room ${full ? 't-warn now' : ''}" data-key="store" data-action="open-backpack">
        ${storeArt(state)}
        <span class="hq-plate"><strong>Almacén</strong><small>${space.text}</small></span>
        <em>${full ? 'Lleno' : IC.State.formatWeight(IC.State.getTotalBackpackUnits(state))}</em>
      </button>
      <button class="hq-room" data-key="office" data-action="goto-tab" data-id="banda">
        ${painted(state, 'despacho', DESK)}
        ${faces ? `<span class="hq-faces">${faces}</span>` : ''}
        <span class="hq-plate"><strong>Despacho</strong><small>${crew.length ? 'Tu gente' : 'Contratar'}</small></span>
      </button>`;
  }

  // =========================================================================
  // LA FICHA DEL LOCAL
  // =========================================================================
  // De qué sirve cada nivel, en lo que se nota
  const perks = (lvl) => [
    ['Cada planta da unos', `${IC.Catalog.hqYield(lvl)} g`],
    ['Huecos en el almacén', String(6 + lvl * 6)],
    ['Gente en la banda', String(1 + lvl * 3)],
  ];

  function localCard(state, ts) {
    const def = IC.Catalog.BUILDINGS.garito;
    const lvl = state.buildings.garito;
    const max = lvl >= def.maxLevel;
    const work = state.buildings.upgrading;
    const mine = work && work.buildingId === 'garito';
    const cost = max ? 0 : def.upgradeCost(lvl);
    const now = perks(lvl);
    const next = max ? [] : perks(lvl + 1);
    const time = IC.View.util.formatDuration;
    const foot = max
      ? '<p class="hq-max">Ya no se puede ampliar más.</p>'
      : mine
      ? `<div class="hq-work"><span>Ampliando el local</span><b data-countdown="${work.endsAt}">${time(work.endsAt - ts)}</b>
           <i class="hq-bar"><b data-progress-start="${work.startedAt}" data-progress-end="${work.endsAt}" style="width:${Math.min(100, Math.round(((ts - work.startedAt) / Math.max(1, work.endsAt - work.startedAt)) * 100))}%"></b></i></div>`
      : `<button class="gs-main wide" data-action="upgrade-building" data-id="garito" ${work || state.cash < cost ? 'disabled' : ''}>${
          work ? 'Hay otra obra en marcha' : state.cash < cost ? `Te faltan ${euros(cost - Math.floor(state.cash))}` : `Ampliar por ${euros(cost)}`
        }</button><p class="hq-note">La obra dura ${time(def.upgradeDuration(lvl))}. Mientras, todo sigue funcionando.</p>`;
    return `
      <section class="card hq-local" id="hq-local">
        <h3>El local <span>Nivel ${lvl}</span></h3>
        ${max ? '' : IC.HoodArt.change(state, 'garito')}
        <dl>${now.map(([k, v], i) => `<div><dt>${k}</dt><dd>${v}${next[i] ? `<em>${next[i][1]}</em>` : ''}</dd></div>`).join('')}</dl>
        ${foot}
      </section>`;
  }

  // =========================================================================
  // TODO JUNTO
  // =========================================================================
  function render(state, ts) {
    const dry = IC.Rooms.all().filter((id) => state.grow[id] && state.grow[id].status === 'growing' && (state.grow[id].hydration || 0) < 70).length;
    const all = dry > 1 && IC.Rooms.level(state, 'wateringCan') >= 2;
    const row = (env) => IC.Catalog.GROW_PLOTS[env].map((id) => room(state, id)).join('');
    return `
      <div class="home two hq">
        <div class="hq-main">
          <header class="hq-top">
            <button class="btn btn-secondary" data-action="leave-hq">◀ <span>Volver al barrio</span><b>Barrio</b></button>
            <h2 class="hq-sign">${esc(IC.Rooms.hqName(state))}</h2>
            <button class="btn btn-secondary" data-action="open-growshop" data-tab="seeds">Grow Shop</button>
          </header>
          <div class="hq-house">
            <div class="hq-floor">${row('indoor')}</div>
            <div class="hq-floor hq-ground">${ground(state)}</div>
            <div class="hq-floor">${row('outdoor')}</div>
          </div>
          ${all ? `<button class="btn btn-secondary hq-all" data-action="water-all" data-id="all">Regar las ${dry} que tienen sed</button>` : ''}
          ${IC.SkillsUI.panel(state)}
        </div>
        <aside>
          ${localCard(state, ts)}
          ${IC.GardenUI.panel(state)}
        </aside>
      </div>`;
  }

  // Para saltar de un sitio a otro sin volver a la casa. Con un solo sitio no hace falta
  function tabs(state, plotId) {
    const list = IC.Rooms.seen(state);
    if (list.length < 2) return '';
    return `<nav class="hq-tabs" aria-label="Tus plantas">${list
      .map((id) => {
        const s = IC.GardenUI.status(state, id);
        return `<button class="t-${s.tone} ${id === plotId ? 'on' : ''}" data-action="open-grow-room" data-id="${id}" ${id === plotId ? 'aria-current="page"' : ''}><strong>${esc(IC.Rooms.label(state, id))}</strong><small>${esc(s.text)}</small></button>`;
      })
      .join('')}</nav>`;
  }

  // Quién se ocupa de este sitio. Sin jardineros solo se dice si ya tienes local para contratar a uno
  function keeper(state, plotId) {
    if (!(state.era > 0) || !IC.Rooms.isOpen(state, plotId)) return '';
    const crew = state.henchmen.filter((h) => h.role === 'jardinero');
    if (!crew.length) return `<p class="hq-keeper"><span>Lo llevas tú.</span><button class="btn btn-secondary" data-action="crew-view" data-id="contratar" data-role="jardinero">Buscar un jardinero</button></p>`;
    const now = IC.Staff.keeperOf(state, plotId);
    const off = now && now.life.off;
    return `
      <div class="hq-keeper">
        ${now ? IC.Portraits.renderPortrait(now.face, { size: 44, name: now.name }) : ''}
        <label>Lo lleva<select data-action="room-keeper" data-id="${plotId}">
          <option value="" ${now ? '' : 'selected'}>Tú</option>
          ${crew
            .map((h) => {
              const n = IC.Staff.roomsOf(state, h).length;
              const max = IC.Staff.maxRooms(h);
              return `<option value="${h.id}" ${h === now ? 'selected' : ''} ${h !== now && n >= max ? 'disabled' : ''}>${esc(h.name)} (${n} de ${max})</option>`;
            })
            .join('')}
        </select></label>
        ${now ? `<span>${off ? 'Ahora no está: hoy te toca a ti.' : esc(IC.Crew.nowOf(state, now).text)}</span><button class="btn btn-secondary" data-action="crew-file" data-id="${now.id}">Su ficha</button>` : ''}
      </div>`;
  }

  // =========================================================================
  // EL CUARTO: descansar y dormir
  // =========================================================================
  const bed = () => document.getElementById('modal-bed');
  const isBedOpen = () => !bed().classList.contains('hidden');
  function renderBed(state) {
    const gain = IC.Skills.restGain(state.stats.fuerza);
    const full = state.energy >= 100;
    const look = lookOf(state, 'cuarto');
    IC.Paint.into(document.getElementById('bed-body'), `
      ${look ? `<img class="bed-art" src="${IC.Painted.src(look)}" alt="">` : ''}
      <p>Un catre, una manta y la puerta cerrada. ${full ? 'Ahora tienes toda la energía.' : `Tienes ${state.energy} de energía.`}</p>
      <button class="gs-main wide" data-action="rest-piso" ${full ? 'disabled' : ''}>Descansar${IC.State.sharedClock() ? '' : ' 45 min'}<b>+${gain} de energía</b></button>
      <button class="gs-more wide" data-action="sleep-morning">Dormir hasta las 09:00<b>Toda la energía y menos calor</b></button>`);
  }
  function openBed(state) {
    renderBed(state);
    bed().classList.remove('hidden');
  }
  const closeBed = () => bed().classList.add('hidden');
  function refresh(state) {
    if (!isBedOpen()) return;
    if (state.era > 0 && state.street.location === 'piso') renderBed(state);
    else closeBed();
  }

  IC.HqUI = { render, tabs, keeper, openBed, closeBed, refresh };
})(window);
