// Imperio Criminal — ui/trades.js
// Lo que se manda a cada oficio desde la ficha de tu gente: los sitios que cuida un jardinero, los clientes de un chaval,
// los viajes de un repartidor, los pagos del contable, la mesa de un químico... Las reglas están en core/staff.js, los estilos en crew.css y la
// ficha la monta ui/crew.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const S = IC.Staff;
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const weight = (g) => IC.State.formatWeight(g);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const first = (h) => IC.State.firstName(h.name);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const comma = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');
  const strain = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'Hierba' }).name;
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  // Hierba o algo del laboratorio, con su calidad
  const lotName = (l) => `${l.itemId ? IC.Lab.nameOf(l.itemId) : strain(l.strainId)}, ${quality(l.qualityId).short.toLowerCase()}`;

  // Tres datos de un vistazo
  const tiles = (list) => `<dl class="cw-tiles">${list.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const none = (t) => `<p class="cw-none">${esc(t)}</p>`;

  // Lo que te guarda y el botón de cobrárselo
  function cash(h) {
    const n = Math.floor(h.pendingCash || 0);
    const jail = h.life.off && h.life.off.why === 'jail';
    return `<div class="cw-money"><span><strong>${euros(n)}</strong><small>te guarda</small></span><button class="btn btn-green" data-action="collect-worker-cash" data-id="${h.id}" ${n < 1 || jail ? 'disabled' : ''}>Cobrar</button></div>`;
  }

  // =========================================================================
  // JARDINERO: qué sitios lleva y qué se planta en cada uno
  // =========================================================================
  function seedOptions(state, plotId, now) {
    const seeds = state.grow.seeds || {};
    const env = IC.Rooms.envOf(plotId);
    const rank = { optimal: 3, good: 2, ok: 1, bad: 0 };
    const fit = (id) => IC.Catalog.evaluateGrowMatch(id, env).rating;
    const have = Object.keys(seeds)
      .filter((id) => seeds[id] > 0 && IC.Catalog.WEED_STRAINS[id])
      .sort((a, b) => rank[fit(b)] - rank[fit(a)] || seeds[b] - seeds[a]);
    const more = [now].concat(Object.keys((state.garden && state.garden.grown) || {})).filter((id, i, all) => id && all.indexOf(id) === i && !have.includes(id) && IC.Catalog.WEED_STRAINS[id] && fit(id) !== 'bad');
    const opt = (id, note) => `<option value="${id}" ${id === now ? 'selected' : ''}>${esc(strain(id))}${note ? ` (${note})` : ''}</option>`;
    return `
      <option value="" ${now ? '' : 'selected'}>La mejor</option>
      ${have.length ? `<optgroup label="Tienes semillas">${have.map((id) => opt(id, fit(id) === 'bad' ? `${seeds[id]}, aquí sufre` : seeds[id])).join('')}</optgroup>` : ''}
      ${more.length ? `<optgroup label="No te quedan">${more.map((id) => opt(id)).join('')}</optgroup>` : ''}`;
  }

  function fertOptions(state, now) {
    const sup = state.grow.supplies || {};
    return `
      <option value="any" ${now === 'any' ? 'selected' : ''}>El que haya</option>
      <option value="" ${now === '' ? 'selected' : ''}>Ninguno</option>
      ${Object.values(IC.Catalog.GROW_FERTILIZERS)
        .map((f) => `<option value="${f.id}" ${now === f.id ? 'selected' : ''}>${esc(f.name.split(' · ')[0].replace('Fertilizante ', ''))} (${sup[f.id] || 0})</option>`)
        .join('')}`;
  }

  function jardinero(state, h) {
    const mine = S.roomsOf(state, h);
    const max = S.maxRooms(h);
    const rest = IC.Rooms.all().filter((id) => !mine.includes(id));
    const rows = mine.map((id) => {
      const b = state.grow[id];
      const lack = S.lackIn(state, id);
      const st = IC.GardenUI.status(state, id);
      const plan = S.planOf(state, id);
      const bare = lack && lack.kind === 'equipo';
      const now = b ? `${strain(b.strainId)}. ${lack ? lack.text : st.text}` : bare ? 'Está por montar' : lack ? lack.text : 'Va a plantar enseguida';
      const cost = bare ? IC.Actions.getMissingGrowGear(state, id).reduce((n, m) => n + m.cost, 0) : 0;
      return `
        <li data-key="${id}" class="t-${lack ? 'bad' : st.tone}">
          <button class="cw-plot" data-action="open-grow-room" data-id="${id}"><strong>${esc(IC.Rooms.label(state, id))}</strong><small>${esc(now)}</small></button>
          ${
            bare
              ? `<button class="btn btn-secondary wide" data-action="fit-out" data-id="${id}" ${state.cash < cost ? 'disabled' : ''}>Montarlo por ${euros(cost)}</button>`
              : `<label>Semilla<select data-action="room-seed" data-id="${id}">${seedOptions(state, id, plan.strainId)}</select></label>
          <label>Abono<select data-action="room-fert" data-id="${id}">${fertOptions(state, plan.fertId)}</select></label>`
          }
          <button class="cw-x" data-action="room-free" data-id="${id}" aria-label="Quitarle ${esc(IC.Rooms.place(state, id))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
        </li>`;
    });
    const seeds = Object.values(state.grow.seeds || {}).reduce((n, x) => n + x, 0);
    return `
      ${rows.length ? `<ul class="cw-plots">${rows.join('')}</ul>` : none('No lleva ningún sitio. Dale uno para que empiece.')}
      ${
        mine.length < max
          ? `<label class="cw-pick">Darle otro sitio<select data-action="room-give" data-id="${h.id}"><option value="">Elige</option>${rest
              .map((id) => {
                const other = S.keeperOf(state, id);
                return `<option value="${id}">${esc(IC.Rooms.label(state, id))}${other ? ` (lo lleva ${esc(first(other))})` : ''}</option>`;
              })
              .join('')}</select></label>`
          : `<p>${max < 4 ? `Puede con ${max} sitios. Con más oficio llevará otro.` : 'Lleva todo lo que puede llevar.'}</p>`
      }
      ${
        h.work.lvl >= 3
          ? `<label class="cw-check"><input type="checkbox" data-action="keeper-shops" data-id="${h.id}" ${h.work.shops ? 'checked' : ''}><span>Que compre semillas cuando falten<small>Gasta de la caja, y solo lo que tenga Nico</small></span></label>`
          : ''
      }
      <div class="cw-foot"><span>${seeds ? `Tienes ${seeds} ${seeds === 1 ? 'semilla' : 'semillas'}` : 'No te queda ni una semilla'}</span><button class="btn btn-secondary" data-action="open-growshop" data-tab="seeds">Grow Shop</button></div>`;
  }

  // =========================================================================
  // CHAVAL DEL BARRIO: lo que vende y a quién
  // =========================================================================
  function chaval(state, h) {
    const stock = S.goods(state, false, h);
    const jobs = S.jobsOf(h);
    const list = S.clientsOf(state, h);
    const max = S.maxContacts(h);
    const grams = stock.reduce((n, l) => n + (l.itemId ? 0 : l.grams), 0);
    const rows = jobs.map((j) => {
      const l = S.rawLot(state, j.key);
      const [a, b, c] = j.key.split('|');
      const x = l || (a === 'x' ? { itemId: b, qualityId: c } : { strainId: a, qualityId: b });
      const all = j.sold + j.left;
      return `
        <li data-key="${esc(j.key)}">
          <button class="cw-sale" data-action="job-open" data-id="${h.id}" data-lot="${esc(j.key)}">${IC.ConsignUI.icon(x, 40)}<span><strong>${esc(IC.ConsignUI.nameOf(x))}</strong><small>${j.always ? (l ? 'Siempre que haya' : 'Se ha acabado. Espera a que entre más') : `Le quedan ${S.lotAmount(x, Math.max(0, Math.round(j.left)))} de ${S.lotAmount(x, Math.round(all))}`}</small>${j.always ? '' : `<i style="--p:${Math.round((j.sold / Math.max(1, all)) * 100)}%"></i>`}</span></button>
          <button class="cw-x" data-action="job-drop" data-id="${h.id}" data-lot="${esc(j.key)}" aria-label="Quitarle el encargo de ${esc(IC.ConsignUI.nameOf(x))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
        </li>`;
    });
    const spare = state.staff && state.staff.spare;
    const free = grams ? `Sin encargos vende lo que haya: quedan ${weight(grams)}` : stock.length ? 'Sin encargos vende lo que haya. De noche, lo del laboratorio' : spare && S.goods(state, true).length ? 'Espera a que le digas qué vender' : 'No queda nada libre que vender en el almacén';
    return `
      ${tiles([['Vende al día', `${Math.round(S.perDay(h))} g`], ['Hoy lleva', `${Math.round(h.work.today)} g`], ['Se queda', `${S.cutOf(h)} %`]])}
      ${cash(h)}
      <h5>Tus encargos <span>${jobs.length ? 'Solo vende esto' : ''}</span></h5>
      ${rows.length ? `<ul class="cw-sales">${rows.join('')}</ul>` : `<p class="cw-none">${free}</p>`}
      <div class="cw-foot cw-give"><button class="btn btn-amber" data-action="job-open" data-id="${h.id}" ${jobs.length >= S.MAX_JOBS ? 'disabled' : ''}>${jobs.length ? 'Encargarle algo más' : 'Encargarle algo'}</button><button class="btn btn-secondary" data-action="open-backpack">Almacén</button></div>
      ${IC.LiveUI.fileHtml(state, h)}
      <h5>Sus clientes <span>${list.length} de ${max}</span></h5>
      ${
        list.length
          ? `<ul class="cw-clients">${list.map((c) => `<li data-key="${esc(c.id)}">${IC.Portraits.renderPortrait(c.id, { size: 34, name: c.name })}<span>${esc(c.name)}</span></li>`).join('')}</ul>`
          : none('Todavía no lleva a nadie. Mientras tanto vende por el barrio, que paga menos.')
      }`;
  }

  // =========================================================================
  // REPARTIDOR: preparar un viaje
  // =========================================================================
  const plans = {}; // Lo que estás preparando para cada uno: { lot, grams, dest, method, again }
  const short = { barrio_asfalto: 'Asfalto', mercado_viejo: 'Mercado', zona_industrial: 'Industrial', muelles_sur: 'Muelles', suburbio_digital: 'Tecnológico', distrito_financiero: 'Financiero' };

  function planOf(state, h) {
    const lots = S.goods(state, true);
    if (!lots.length) return null;
    const p = (plans[h.id] = Object.assign({ lot: '', grams: 0, dest: 'barrio_asfalto', method: 'mochila', again: false }, plans[h.id]));
    const lot = lots.find((l) => l.key === p.lot) || lots[0];
    p.lot = lot.key;
    if (S.methodLock(state, p.method)) p.method = 'mochila';
    p.max = Math.min(Math.floor(lot.grams), S.maxLoad(state, S.methodOf(p.method), lot));
    p.item = lot.itemId || '';
    p.grams = Math.max(1, Math.min(p.max, p.grams || 200));
    return Object.assign({ lots }, p);
  }

  function onRoad(state, h) {
    const t = h.work.trip;
    const v = vNow(state);
    const pct = Math.max(2, Math.min(100, ((v - t.startV) / Math.max(1, t.endV - t.startV)) * 100));
    const deal = t.deal && IC.Deals.byId(state, t.deal);
    // Lleva un negocio de los de El Pirri: se cuenta en su sección
    if (deal) {
      return `
      <div class="cw-road">
        <p><strong>${esc(IC.Deals.cityOf(deal).name)}</strong><span>Vuelve ${esc(IC.Deals.when(state, t.endV))}</span></p>
        <div class="cw-way" style="--p:${pct.toFixed(1)}%"><i></i></div>
        <p>${esc(IC.Deals.stateOf(state, deal).text)}. <button class="ng-fold" data-action="crew-view" data-id="negocios">Ver el negocio</button></p>
      </div>`;
    }
    return `
      <div class="cw-road">
        <p><strong>${cap(IC.Crew.ZONES[t.dest])}</strong><span>Vuelve a las ${hm(t.endV)}</span></p>
        <div class="cw-way" style="--p:${pct.toFixed(1)}%"><i></i></div>
        <p>Lleva ${S.lotAmount(t, t.grams)} de ${esc(lotName(t))}. Si todo va bien, trae ${euros(t.gross - t.cut)}.</p>
      </div>`;
  }

  function planner(state, h) {
    const p = planOf(state, h);
    const you = h.id === IC.Own.YO; // Lo llevas tú (core/own.js)
    if (!p) return none(you ? 'No tienes nada en el almacén que llevar.' : 'No tienes nada en el almacén que mandar.');
    const go = S.previewTrip(state, h.id, p.lot, p.grams, p.dest, p.method);
    const lab = !!p.item;
    const unit = lab && IC.Lab.unitOf(p.item) === 'u' ? '€/ud' : '€/g';
    const cards = Object.keys(S.DESTS).map((id) => {
      const t = S.previewTrip(state, h.id, p.lot, p.grams, id, p.method);
      const own = S.satOf(state, id, lab) > S.roomOf(state, id, lab) * 0.27;
      return `<button data-action="trip-dest" data-id="${h.id}" data-choice="${id}" class="${id === p.dest ? 'on' : ''}" aria-pressed="${id === p.dest}"><strong>${short[id]}</strong><span>${comma(t.unit)} ${unit}</span><small>${own ? 'Ya van servidos' : `${Math.round(t.hours)} h`}</small></button>`;
    });
    const risk = Math.round(go.risk * 100);
    const why = (you && IC.Own.tripWhy(state)) || (state.cash < go.cost ? `Prepararlo cuesta ${euros(go.cost)}` : '');
    const step = p.max > 1000 ? 25 : p.max > 200 ? 10 : p.max > 40 ? 5 : 1;
    return `
      <div class="cw-form">
        <label>${you ? 'Qué llevas' : 'Qué lleva'}<select data-action="trip-set" data-key="trip-lot" data-id="${h.id}" data-field="lot">${p.lots.map((l) => `<option value="${esc(l.key)}" ${l.key === p.lot ? 'selected' : ''}>${esc(lotName(l))} (${S.lotAmount(l, l.grams)})</option>`).join('')}</select></label>
        <label>${you ? 'Cómo lo llevas' : 'Cómo lo lleva'}<select data-action="trip-set" data-key="trip-how" data-id="${h.id}" data-field="method">${IC.Catalog.CAMOUFLAGE_METHODS.map((m) => {
          const lock = S.methodLock(state, m.id);
          return `<option value="${m.id}" ${m.id === p.method ? 'selected' : ''} ${lock ? 'disabled' : ''}>${esc(m.name.split(' (')[0])} (${lock || `hasta ${S.lotAmount(go.lot, S.maxLoad(state, m, go.lot))}, ${m.cost ? `${IC.State.dots(m.cost)} €` : 'gratis'}`})</option>`;
        }).join('')}</select></label>
        <label class="wide">Cuánto<output>${S.lotAmount(go.lot, p.grams)}</output><input type="range" min="${Math.min(step, p.max)}" max="${p.max}" step="${step}" value="${p.grams}" data-action="trip-set" data-key="trip-g" data-id="${h.id}" data-field="grams"></label>
      </div>
      <div class="cw-dests">${cards.join('')}</div>
      <div class="cw-deal">
        <p><strong>${euros(go.net)}</strong><small>te quedan si sale bien</small></p>
        <ul>
          <li>${you ? 'Vuelves' : 'Vuelve'} a las ${hm(vNow(state) + go.hours * 60)}</li>
          ${you ? `<li>${IC.Own.TRIP_ENERGY} de energía</li>` : ''}
          <li class="${risk >= 25 ? 'bad' : risk >= 15 ? 'mid' : ''}">Riesgo del ${risk} %</li>
          ${go.drop < 0.85 ? '<li class="mid">Es mucha carga para ese barrio: pagan menos</li>' : ''}
          ${go.taste >= 1.1 ? '<li class="good">Es lo que más buscan por allí</li>' : go.taste <= 0.75 ? '<li class="mid">Por allí eso no gusta mucho</li>' : ''}
          ${go.ideal ? '<li class="good">Por allí pasa sin llamar la atención</li>' : ''}
        </ul>
        ${!you && h.work.lvl >= 3 ? `<label class="cw-check"><input type="checkbox" data-action="trip-set" data-id="${h.id}" data-key="trip-again" data-field="again" ${p.again ? 'checked' : ''}><span>Que repita el viaje mientras haya carga</span></label>` : ''}
        <button class="btn btn-amber" data-action="trip-go" data-id="${h.id}" ${why ? 'disabled' : ''}>${why || (you ? 'Salir' : 'Que salga')}</button>
      </div>`;
  }

  function conductor(state, h) {
    const w = h.work;
    const again = w.again ? `<div class="cw-foot"><span>Repite el viaje a ${esc(IC.Crew.ZONES[w.again.dest])} mientras haya carga</span><button class="btn btn-secondary" data-action="trip-stop" data-id="${h.id}">Que pare</button></div>` : '';
    const held = Math.floor(h.pendingCash || 0) ? cash(h) : '';
    return `${held}${w.trip ? onRoad(state, h) + again : again + planner(state, h)}`;
  }

  // =========================================================================
  // QUÍMICO: su especialidad y su mesa. Lo que hace en ella se manda desde el laboratorio (ui/lab.js)
  // =========================================================================
  function quimico(state, h) {
    const L = IC.Lab;
    const d = L.deskOf(state, h.id);
    const i = d ? state.lab.desks.indexOf(d) : -1;
    const s = d ? L.status(state, i) : null;
    const b = d && d.batch;
    const free = L.isOpen(state) && state.lab.desks.slice(0, L.deskCount(state)).some((x) => !L.chemistOf(state, x));
    const seat = d
      ? `<button class="hq-room lb-room t-${s.tone} ${s.now ? 'now' : ''}" data-action="goto-lab" data-id="${i}">${IC.LabUI.scene(state, i, 'ficha', 130)}<span class="hq-plate"><strong>Mesa ${i + 1}</strong><small>${b ? `${L.amount(b.item, L.outOf(b))} de ${esc(L.inText(b.item))}` : 'Sin nada que hacer'}</small></span><em>${esc(s.text)}</em></button>`
      : !L.isOpen(state)
      ? `${none('Sin laboratorio no puede trabajar. Está en venta en tu barrio.')}<button class="btn btn-secondary" data-action="goto-lab">Ver el laboratorio</button>`
      : `${none(free ? 'No tiene mesa, y hay una libre.' : 'No le queda mesa. Con otro nivel del laboratorio habrá una más.')}<button class="btn btn-secondary" data-action="goto-lab">Ir al laboratorio</button>`;
    return `
      ${IC.LabUI.skills(state, h)}
      <p>${esc(IC.LabData.BONDS[S.bondOf(h)])}</p>
      ${seat}`;
  }

  // =========================================================================
  // CONTABLE: el resumen y los pagos a la policía
  // =========================================================================
  function bribes(state) {
    const can = S.canBribe(state);
    const on = (state.staff && state.staff.bribe) || {};
    const now = IC.State.nowSec();
    const hq = state.buildings.garito || 1;
    return `
      <ul class="cw-bribes">${IC.Catalog.POLICE_CONTACTS.map((c) => {
        const until = state.police[`${c.id}Until`] || 0;
        const lock = hq < c.requiredHq ? `Con el local a nivel ${c.requiredHq}` : '';
        const left = until > now ? `Pagado. Le quedan ${IC.View.util.formatDuration(until - now)}` : 'Sin pagar';
        return `<li><label class="cw-check"><input type="checkbox" data-action="auto-bribe" data-id="${c.id}" ${on[c.id] ? 'checked' : ''} ${lock || (!can && !on[c.id]) ? 'disabled' : ''}><span>${esc(c.name)}, ${euros(c.cost)} cada ${c.durationLabel.replace('h', ' h')}<small>${lock || left}</small></span></label></li>`;
      }).join('')}</ul>
      ${can ? '' : `<p>${hq < 2 ? 'Para esto hace falta un local de nivel 2 y un contable con algo de experiencia.' : 'Hace falta un contable que ya se defienda, o que se lleve muy bien contigo.'}</p>`}`;
  }

  function contable(state, h) {
    const b = IC.Books.sum(state, 1);
    return `
      ${tiles([['Ha entrado hoy', euros(b.gain)], ['Ha salido', euros(b.spend)], ['Queda', euros(b.left)]])}
      <div class="cw-foot"><span>Recoge el dinero de todos a las 8:30 y a las 20:30</span><button class="btn btn-secondary" data-action="crew-view" data-id="cuentas">Ver las cuentas</button></div>
      <h5>Pagos a la policía</h5>
      ${bribes(state, h)}`;
  }

  // =========================================================================
  // MATÓN Y HACKER
  // =========================================================================
  function guardPick(state, h) {
    const posts = IC.WarUI.posts(state, h);
    return posts ? `<label class="cw-pick">Dónde está<select data-action="staff-guard" data-id="${h.id}"><option value="" ${h.guard ? '' : 'selected'}>Con los chavales</option>${posts}</select></label>` : '';
  }

  function maton(state, h) {
    const kids = S.onDuty(state, 'chaval').length;
    const men = S.onDuty(state, 'maton').length;
    return `
      <p>${h.guard ? `Vigila ${esc(IC.War.zoneName(h.guard))}. Mientras tanto no cuida de los chavales.` : kids ? `Con ${men === 1 ? 'un matón' : `${men} matones`} cerca, ${men * 3 >= kids ? (kids === 1 ? 'tu chaval tiene' : `tus ${kids} chavales tienen`) : `${men * 3} de tus ${kids} chavales tienen`} casi la mitad de sustos.` : 'Cuando tengas chavales, cuidará de tres a la vez para que no les roben.'}</p>
      <p>Suma 2 de Fuerza en todo lo que hagas.</p>
      ${guardPick(state, h)}`;
  }

  function hacker(state, h) {
    return `
      <ul class="cw-facts"><li>Con alguien mirando las cámaras, todos tienen 6 puntos más de disciplina</li><li>Cuando pasas revista, te señala a quien se escaquea</li><li>Tu Calor baja más rápido</li></ul>
      ${guardPick(state, h)}`;
  }

  const PANELS = { jardinero, chaval, conductor, quimico, contable, maton, hacker };
  const TITLES = { jardinero: 'Sus plantas', chaval: 'Lo que vende', conductor: 'Sus viajes', quimico: 'En el laboratorio', contable: 'Las cuentas', maton: 'Lo que hace', hacker: 'Lo que hace' };
  const AWAY = {
    jardinero: 'Mientras no está, sus plantas son cosa tuya.',
    chaval: 'Mientras no está, sus clientes se quedan sin servir.',
    conductor: 'No puede salir de viaje.',
    quimico: 'Mientras no está, su mesa está parada.',
    contable: 'Mientras no está, el dinero lo recoges tú.',
    maton: 'Los chavales están sin protección.',
    hacker: 'Las cámaras no las mira nadie.',
  };

  function panel(state, h) {
    if (!PANELS[h.role]) return '';
    const off = h.life.off;
    const money = off && Math.floor(h.pendingCash || 0) ? cash(h) : '';
    return `<section class="cw-job"><h4>${TITLES[h.role]}</h4>${off ? `${none(AWAY[h.role])}${money}` : PANELS[h.role](state, h)}</section>`;
  }

  IC.TradesUI = {
    panel,
    bribes,
    // El viaje que estás preparando
    set: (id, field, value) => {
      plans[id] = Object.assign({}, plans[id], { [field]: field === 'grams' ? Number(value) : value });
    },
    trip: (state, id) => planOf(state, id === IC.Own.YO ? IC.Own.me(state) : IC.Crew.byId(state, id)),
    planner,
  };
})(window);
