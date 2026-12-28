// Imperio Criminal — ui/deals.js
// Los negocios de El Pirri: lo que le contestas en el móvil, la sección Negocios de Tu banda (lo que hay en marcha, los
// coches, la gente de fuera y cómo os lleváis) y la ventana donde se prepara cada viaje.
// Las reglas están en core/deals.js y core/pirri.js, los dibujos en ui/carart.js y los estilos en deals.css.
// Todos sus botones llevan data-ng y se atienden aquí mismo.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.Deals;
  const DD = IC.DealsData;
  const S = IC.Staff;
  const PIRRI = IC.PirriData.ID;

  // Lo que pone main.js: { state(), whenDone, done(res, sonido), reply(acción, args, sonido, cara), chat(cara), tab(), paint() }
  let hooks = null;
  let asking = null; // Lo que vas a pedir: { id, n: euros, g: gramos, days }
  let focus = ''; // Si hay varias cosas esperando en el mismo chat, la que miras
  let prep = null; // Lo que estás preparando: { id, lots: [clave...], car, driver, guard, other }
  let sent = false; // Ya lo has mandado y no ha vuelto (de invitado tarda un poco)
  let shop = false; // Los coches en venta, a la vista
  let sure = ''; // Lo que has tocado una vez y pide confirmación
  let lastHtml = '';

  const esc = (s) => IC.View.util.esc(s);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const euros = (n) => `${money(n)} €`;
  const pct = (n) => `${Math.round(n * 100)} %`;
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const first = (name) => IC.State.firstName(name);
  const dealsOf = (state) => (state.deals ? state.deals.list : []);
  const liveOnes = (state) => dealsOf(state).filter(D.live);
  const pills = (d) => !!d.want.item && IC.Lab.unitOf(d.want.item) === 'u';
  const face = (id, name, size, mood) => IC.Portraits.renderPortrait(id, { size, mood: mood || 'neutral', name });
  const partner = (d, size, mood) => face(d.who, D.person(d.who).name, size, mood);
  const btn = (verb, id, v) => `data-ng="${verb}" data-id="${esc(id || '')}" data-v="${esc(v === undefined ? '' : v)}" data-key="ng-${verb}-${esc(id || '')}-${esc(v === undefined ? '' : v)}"`;

  const svg = (d) => `<svg class="ng-ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    bag: svg('<path d="M6 9h12l1.500 11h-15zM9 9V7a3 3 0 0 1 6 0v2"/>'),
    coin: svg('<circle cx="12" cy="12" r="8.500"/><path d="M15 9.200a4 4 0 1 0 0 5.600M7.800 11h5M7.800 13h5"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>'),
    pin: svg('<path d="M12 21c-4-4.500-6.500-7.500-6.500-11a6.500 6.500 0 0 1 13 0c0 3.500-2.500 6.500-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>'),
    eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
    alert: svg('<path d="M12 4 2.800 20h18.400zM12 10v5M12 17.500v.2"/>'),
    check: svg('<path d="M5 12.500 10 17.500 19.500 7"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  };

  const TONE = { good: ['#5fcf92', 92], mid: ['#e9bd4e', 62], low: ['#ee9a4d', 36], bad: ['#ef6f60', 12], off: ['#a39888', 50] };
  const VERB = { venta: 'Le vendes', casa: 'Viene a comprarte', compra: 'Le compras', porte: 'Le llevas', vuelo: 'Le envías en avión' };
  const goods = (d) => (d.kind === 'porte' ? 'un paquete cerrado' : `${D.amount(d, d.grams)} de ${D.goodsText(d)}`);
  const perUnit = (d, n, g) => `${(Math.round((n / g) * 10) / 10).toLocaleString('es-ES', { useGrouping: 'always' })} ${pills(d) ? '€ cada una' : '€/g'}`;
  const have = (state, d) => D.goodsFor(state, d).reduce((n, l) => n + l.grams, 0);

  // =========================================================================
  // EN EL MÓVIL: lo que espera tu respuesta en su chat
  // =========================================================================
  const lastV = (log) => (log.length ? log[log.length - 1].vMin || 0 : 0);

  // Todo lo que hay por contestar en una conversación, lo último primero
  function pending(state, key) {
    const list = liveOnes(state).filter((d) => d.face === key && D.waits(d)).map((d) => ({ id: d.id, d, v: lastV(d.log), name: `Lo de ${D.short(d.who)}` }));
    const c = key === PIRRI && state.pirri && state.pirri.conv;
    if (c && c.live) list.push({ id: c.id, c, v: lastV(c.log), name: 'Lo que te cuenta' });
    return list.sort((a, b) => b.v - a.v);
  }

  function foot(state, key) {
    if (!(state.era > 0) || !state.deals) return '';
    const list = pending(state, key);
    const now = list.find((x) => x.id === focus) || list[0];
    if (!now) return idle(state, key);
    const others = list.filter((x) => x !== now);
    const more = others.length ? `<p class="ph-mini ng-more">${others.map((x) => `<button ${btn('focus', x.id)}>También espera: ${esc(x.name.charAt(0).toLowerCase() + x.name.slice(1))}</button>`).join('')}</p>` : '';
    return `<div class="ph-comp ng-foot" data-key="ng-${now.id}">${now.c ? talkCard(state) : now.d.status === 'oferta' ? (asking && asking.id === now.id && !now.d.final ? askCard(state, now.d) : offerCard(state, now.d)) : roadCard(state, now.d)}${more}</div>`;
  }

  const fact = (icon, main, small) => `<li>${ICON[icon]}<span><strong>${esc(main)}</strong>${small ? `<small>${esc(small)}</small>` : ''}</span></li>`;

  function offerCard(state, d) {
    const city = D.cityOf(d);
    const street = d.kind === 'porte' ? 0 : D.streetOf(state, d.want);
    const need = D.needsGoods(d);
    const got = need ? have(state, d) : 0;
    const enough = got >= d.grams;
    const note = need
      ? enough ? 'Tienes de sobra en el almacén' : got ? `En el almacén solo tienes ${D.amount(d, got)} que valgan` : 'En el almacén no tienes nada que valga'
      : d.kind === 'compra' && state.cash < d.money ? `En la caja solo hay ${euros(state.cash)}` : '';
    const left = d.untilV - vNow(state);
    return `
      <ul class="ng-facts">
        ${fact('bag', d.kind === 'porte' ? 'Un paquete' : D.amount(d, d.grams), cap(D.goodsText(d)))}
        ${fact('coin', euros(d.money), d.kind === 'porte' ? 'Por el viaje' : `${perUnit(d, d.money, d.grams)}. En la calle, ${perUnit(d, street, 1).replace(' cada una', '')}`)}
        ${fact('pin', d.kind === 'casa' ? 'En tu local' : city.name, d.kind === 'casa' ? 'Sin coger el coche' : city.fly ? 'En avión' : `${city.hours} h de coche`)}
        ${fact('clock', cap(D.when(state, D.dueIf(state, d)).split(' a ')[0]), `A las ${hm(D.dueIf(state, d))}`)}
      </ul>
      ${note ? `<p class="ng-note ${enough ? 'good' : 'mid'}">${esc(note)}</p>` : ''}
      <div class="ph-replies">
        <button class="go" ${btn('si', d.id)}>Aceptar</button>
        ${d.final ? '' : `<button ${btn('ask', d.id)}>Negociar</button>`}
        <button ${btn('no', d.id)}>Paso</button>
      </div>
      <p class="ng-till">${d.final ? 'Es su última palabra. ' : ''}${left < 360 ? `Contesta antes de las ${hm(d.untilV)}` : `Tienes hasta ${esc(D.when(state, d.untilV))}`}</p>`;
  }

  // --- PEDIR OTRA COSA ---
  const stepG = (g) => (g < 120 ? 5 : g < 400 ? 10 : g < 1000 ? 25 : g < 3000 ? 50 : 100);
  const stepN = (n) => (n < 400 ? 10 : n < 1500 ? 25 : n < 5000 ? 50 : n < 15000 ? 100 : 250);
  const daysLeft = (d) => D.MORE_DAYS - d.more;
  const moneyRange = (d, g) => {
    const L = D.askLimits(d);
    return [Math.ceil(g * L.u0), Math.floor(g * L.u1)];
  };

  function nudge(state, d, what, dir) {
    const L = D.askLimits(d);
    if (what === 'd') asking.days = clamp(asking.days + dir, 0, daysLeft(d));
    else if (what === 'g') {
      const was = asking.g;
      asking.g = clamp(D.niceGrams(was + dir * stepG(dir > 0 ? was : was - 1)), L.g0, L.g1);
      asking.n = D.niceMoney((asking.n * asking.g) / was); // El precio de cada gramo se queda como estaba
    } else asking.n = D.niceMoney(asking.n + dir * stepN(dir > 0 ? asking.n : asking.n - 1));
    const [a, b] = moneyRange(d, asking.g);
    asking.n = clamp(asking.n, a, b);
  }

  function step(verb, id, label, main, minus, plus) {
    return `<div class="ph-step"><button ${btn(`${verb}-`, id)} aria-label="Menos ${label}" ${minus ? '' : 'disabled'}>−</button><span><strong>${esc(main)}</strong><small>${esc(label)}</small></span><button ${btn(`${verb}+`, id)} aria-label="Más ${label}" ${plus ? '' : 'disabled'}>+</button></div>`;
  }

  function askCard(state, d) {
    const L = D.askLimits(d);
    const [n0, n1] = moneyRange(d, asking.g);
    const op = D.opinion(state, d, asking.n, asking.g, asking.days);
    const [color, w] = TONE[op.tone];
    const same = asking.n === d.money && asking.g === d.grams && !asking.days;
    const due = D.dueIf(state, Object.assign({}, d, { more: d.more + asking.days }));
    const days = daysLeft(d) > 0;
    return `
      <div class="ph-steps ng-steps">
        ${d.kind === 'porte' ? '' : step('g', d.id, perUnit(d, asking.n, asking.g), D.amount(d, asking.g).replace(' pastillas', ' past.'), asking.g > L.g0, asking.g < L.g1)}
        ${step('n', d.id, d.kind === 'compra' ? 'pagas' : 'cobras', euros(asking.n), asking.n > n0, asking.n < n1)}
        ${days ? step('d', d.id, asking.days ? `${asking.days} ${asking.days === 1 ? 'día' : 'días'} más para prepararlo` : 'sin pedir más tiempo', cap(D.when(state, due)), asking.days > 0, asking.days < daysLeft(d)) : ''}
      </div>
      <div class="ph-odds ng-odds" style="--c:${color}"><strong>${same ? 'Es lo que ya ofrece' : esc(op.text)}</strong>${IC.Odds.bar(w / 100)}</div>
      <div class="ph-replies">
        <button ${btn('ask', d.id)}>Volver</button>
        <button class="go ng-wide" ${btn('send', d.id)} ${same ? 'disabled' : ''}>Que se lo diga</button>
      </div>
      <p class="ng-till">${esc(D.short(d.who))}: ${esc(DD.STYLES[D.person(d.who).style].label.toLowerCase())}. Tardará unas horas en contestar.</p>`;
  }

  const choice = (verb, id, v, label, sub, side, off) => `<button ${btn(verb, id, v)} ${off ? 'disabled' : ''}><span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${typeof side === 'number' ? IC.Odds.tag(side) : side ? `<b>${side}</b>` : ''}</button>`;

  // Te llaman desde la carretera
  function roadCard(state, d) {
    const opts = D.eventOptions(state, d);
    return `
      <div class="ph-replies ph-crew">
        ${opts.map((o) => choice('opt', d.id, o.id, o.label, o.hint, o.sure ? 'Seguro' : o.chance)).join('')}
        <p>Si no contestas antes de las ${hm(d.ev.untilV)}, decide quien conduce</p>
      </div>`;
  }

  function talkCard(state) {
    const c = state.pirri.conv;
    return `
      <div class="ph-replies ph-crew">
        ${IC.Pirri.options(state).map((o) => choice('reply', c.id, o.id, o.label, o.why || [o.hint, o.stat ? `Depende de tu ${IC.Catalog.STATS_META[o.stat].name.split(' /')[0]}` : ''].filter(Boolean).join('. '), o.cost ? `-${euros(o.cost)}` : o.stat ? pct(o.chance) : '', !!o.why)).join('')}
        ${c.untilV - vNow(state) < 240 ? `<p>Espera tu respuesta hasta las ${hm(c.untilV)}</p>` : ''}
      </div>`;
  }

  const unready = (state, key) => liveOnes(state).filter((d) => d.status === 'hecho' && !d.plan && (!key || d.face === key)).sort((a, b) => a.dueV - b.dueV)[0];

  function idle(state, key) {
    const d = unready(state, key);
    if (key !== PIRRI && !d) return '';
    const go = d ? `<button class="go" ${btn('open', d.id)}>Preparar lo de ${esc(D.short(d.who))}</button>` : '';
    if (key !== PIRRI) return `<div class="ph-replies">${go}</div>`;
    if (state.era !== 1) return `<div class="ph-replies"><button ${btn('tab')}>Negocios</button><button data-action="crew-view" data-id="gente">Ver a tu gente</button></div>`;
    const why = IC.Pirri.talkLock(state);
    return `<div class="ph-replies ${go ? 'two' : ''}">${go}<button ${btn('talk')} ${why ? 'disabled' : ''}>${esc(why || 'Hablar un rato')}</button><button ${btn('tab')}>Negocios</button></div>`;
  }

  // En la pantalla de inicio del móvil, lo que hay en marcha
  const RANK = { hot: 0, mid: 1, ok: 2, off: 3, bad: 4 };
  function widgets(state) {
    if (!(state.era > 0)) return '';
    return liveOnes(state)
      .map((d) => ({ d, s: D.stateOf(state, d) }))
      .sort((a, b) => RANK[a.s.tone] - RANK[b.s.tone])
      .slice(0, 2)
      .map(({ d, s }) => `<button class="ph-widget ng-widget" ${btn(D.waits(d) ? 'chat' : d.status === 'hecho' && !d.plan ? 'open' : 'tab', d.id)}>${partner(d, 40)}<span class="ph-widget-main"><strong>${esc(D.short(d.who))}, ${euros(d.money)}</strong><small class="ng-t-${s.tone}">${esc(s.text)}</small></span></button>`)
      .join('');
  }

  // Para la línea de arriba: lo que no puede esperar
  function urgent(state) {
    const road = liveOnes(state).find((d) => d.status === 'ruta' && d.ev && d.ev.state === 'ask');
    if (road) return { text: `${D.stateOf(state, road).text}`, label: 'Contestar', action: 'rival-chat', id: road.face, hot: true };
    const late = unready(state);
    if (late && D.leaveBy(state, late) - vNow(state) < 360) return { text: `Falta preparar lo de ${D.short(late.who)}`, label: 'Ver', action: 'crew-view', id: 'negocios', hot: true };
    const offer = liveOnes(state).find((d) => d.status === 'oferta');
    return offer ? { text: `${offer.sender} trae un negocio: ${euros(offer.money)}`, label: 'Ver', action: 'rival-chat', id: offer.face } : null;
  }

  // Cómo está El Pirri, para la cabecera de su chat
  function who(state) {
    if (state.era !== 1 || !state.pirri) return null;
    const trip = D.pirriTrip(state);
    const sub = trip ? D.progress(state, trip).text : IC.Pirri.dayOff(state, vNow(state)) ? 'Hoy tiene el día libre' : IC.Pirri.bondOf(state).label;
    return { sub, tone: state.pirri.rel < 35 ? 'bad' : 'ok', rel: Math.round(state.pirri.rel) };
  }

  // =========================================================================
  // LA SECCIÓN NEGOCIOS
  // =========================================================================
  const waiting = (state) => liveOnes(state).filter((d) => D.waits(d) || (d.status === 'hecho' && !d.plan)).length;

  // El coche yendo y viniendo
  function road(state, d) {
    const p = D.progress(state, d);
    const home = 'Tu local';
    const at = p.back ? 1 - (p.p - p.meet) / Math.max(0.01, 1 - p.meet) : Math.min(1, p.p / Math.max(0.01, p.meet));
    const car = d.plan.car === 'avion' ? 'avion' : ((state.deals.cars.find((c) => c.id === d.plan.car) || {}).kind || 'utilitario');
    const fly = car === 'avion';
    return `<div class="ng-road ${fly ? 'fly' : ''}" style="--p:${clamp(at, 0, 1).toFixed(3)}"><i>${fly ? IC.CarArt.flying(p.back) : IC.CarArt.draw(car, 'ng-car', p.back)}</i><p><span>${home}</span><strong>${esc(p.text)}</strong><span>${esc(D.cityOf(d).name)}</span></p></div>`;
  }

  function dealCard(state, d) {
    const s = D.stateOf(state, d);
    const trip = d.status === 'ruta' && d.trip && !d.trip.home;
    const b = D.waits(d)
      ? `<button class="btn btn-amber" ${btn('chat', d.id)}>Contestar</button>`
      : d.status === 'hecho'
      ? `<button class="btn ${d.plan ? 'btn-secondary' : 'btn-amber'}" ${btn('open', d.id)}>${d.plan ? 'Ver o cambiar' : 'Preparar'}</button>`
      : '';
    return `
      <article class="ng-deal" data-tone="${s.tone}" data-key="ng-d-${d.id}">
        ${partner(d, 58)}
        <div class="ng-who"><h3>${esc(D.person(d.who).name)}</h3><p>${VERB[d.kind]} ${esc(goods(d))}</p></div>
        <strong class="ng-price">${euros(d.money)}</strong>
        ${trip ? road(state, d) : ''}
        <footer><p>${esc(s.text)}.</p>${b}</footer>
      </article>`;
  }

  function pirriBox(state) {
    const p = state.pirri;
    const bond = IC.Pirri.bondOf(state);
    const w = who(state);
    const lock = IC.Pirri.talkLock(state);
    const answer = p.conv && p.conv.live;
    const why = (p.why || []).slice(0, 3);
    const share = state.deals.share;
    return `
      <section class="ng-pirri">
        ${face(PIRRI, IC.PirriData.NAME, 92, bond.face)}
        <div class="ng-who">
          <h3>El Pirri</h3><p>${esc(w.sub === bond.label ? bond.label : `${bond.label}. ${w.sub}`)}</p>
          <div class="ng-bar" style="--p:${w.rel}%;--c:${p.rel >= 70 ? '#5fcf92' : p.rel >= 35 ? '#e9bd4e' : '#ef6f60'}" role="img" aria-label="Relación: ${w.rel} de 100"><i></i></div>
        </div>
        ${why.length ? `<ul class="ng-why">${why.map((x) => `<li class="${x.n > 0 ? 'up' : 'down'}"><b>${x.n > 0 ? '+' : ''}${Math.round(x.n)}</b>${esc(x.text)}</li>`).join('')}</ul>` : ''}
        <div class="ng-share" role="group" aria-label="Lo que se lleva de cada negocio">
          <p>De cada negocio se lleva</p>
          <div>${Object.keys(DD.SHARES).map((k) => `<button ${btn('share', '', k)} class="${Number(k) === share ? 'on' : ''}" aria-pressed="${Number(k) === share}">${k} %</button>`).join('')}</div>
        </div>
        <button class="btn btn-secondary" ${answer ? btn('chat', PIRRI) : btn('talk')} ${lock && !answer ? 'disabled' : ''}>${esc(answer ? 'Contestarle' : lock || 'Hablar un rato')}</button>
        <p class="ng-tip">Cuanto mejor os llevéis, más negocios trae y mejor negocia. Por mucho que se enfade, no se va.</p>
      </section>`;
  }

  const discName = (n) => (n >= 75 ? 'Casi invisible' : n >= 55 ? 'Discreto' : n >= 42 ? 'Llama un poco la atención' : 'Canta mucho');
  const discTone = (n) => (n >= 75 ? 'good' : n >= 55 ? 'mid' : n >= 42 ? 'low' : 'bad');
  const loadText = (state, kind) => {
    const n = D.roomOf(state, kind);
    return `Caben ${n > 999 ? IC.State.formatWeight(n) : `${n} g`}`;
  };
  const discOf = (car) => clamp(DD.CARS[car.kind].disc - (car.seen >= 8 ? Math.round(Math.min(26, car.seen * 0.36)) : 0), 5, 97);
  const speedText = (C) => (C.speed >= 1.1 ? 'Muy rápido' : C.speed >= 0.96 ? 'Ritmo normal' : C.speed >= 0.84 ? 'Algo lento' : 'Muy lento');

  function garage(state) {
    const own = D.ownCars(state);
    const places = D.places(state);
    const full = own.length >= places;
    const lv = state.buildings.garaje || 0;
    const mine = D.carsOf(state).map((car) => {
      const C = DD.CARS[car.kind];
      const d = D.inUse(state, car.id);
      const disc = discOf(car);
      const out = car.outV > vNow(state) ? `En el depósito hasta ${D.when(state, car.outV)}` : d ? `Cogido para lo de ${D.short(d.who)}` : car.seen >= 45 ? 'La policía ya lo conoce' : car.seen >= 8 ? 'Empieza a sonarles' : '';
      const sell = sure === `sell-${car.id}`;
      return `
        <article class="ng-garage" data-key="ng-c-${car.id}">
          ${IC.CarArt.parked(car.kind, lv)}
          <h4>${esc(C.name)}</h4>
          <p>${loadText(state, car.kind)}. ${speedText(C)}.</p>
          <p class="ng-disc" data-tone="${discTone(disc)}">${ICON.eye}${discName(disc)}</p>
          ${out ? `<p class="ng-out">${esc(out)}</p>` : ''}
          ${C.own ? '' : `<div class="ng-pair"><button class="btn btn-secondary" ${btn('plates', car.id)} ${car.seen < 8 ? 'disabled' : ''}>Cambiar matrícula<small>${euros(D.PLATES)}</small></button><button class="btn btn-secondary" ${btn('sell', car.id)} ${d ? 'disabled' : ''}>${sell ? '¿Seguro?' : 'Vender'}<small>${euros(C.price * D.RESALE)}</small></button></div>`}
        </article>`;
    });
    const sale = Object.keys(DD.CARS).filter((k) => !DD.CARS[k].own).map((k) => {
      const C = DD.CARS[k];
      const why = full ? 'No tienes dónde aparcarlo' : state.cash < C.price ? 'No llega el dinero' : '';
      return `
        <article class="ng-garage sale" data-key="ng-s-${k}">
          ${IC.CarArt.draw(k)}
          <h4>${esc(C.name)}</h4>
          <p>${esc(C.desc)}</p>
          <p>${loadText(state, k)}. ${speedText(C)}.</p>
          <p class="ng-disc" data-tone="${discTone(C.disc)}">${ICON.eye}${discName(C.disc)}</p>
          <button class="btn btn-amber" ${btn('buy', k)} ${why ? 'disabled' : ''}>${why || 'Comprar'}<small>${euros(C.price)}</small></button>
        </article>`;
    });
    const next = places < 4 ? `Con el garaje a nivel ${(places) * 2} cabe otro.` : '';
    return `
      <section class="ng-sec">
        <header><h3>Coches de la empresa</h3><p>${own.length ? `${own.length} de ${places} ${places === 1 ? 'plaza' : 'plazas'}` : 'Ninguno todavía'}</p></header>
        <div class="ng-cars">${mine.join('')}</div>
        ${full && next ? `<p class="ng-tip">${lv ? '' : 'Aún no tienes garaje y solo puedes aparcar uno. '}${next}</p>` : ''}
        <button class="ng-fold" ${btn('shop')} aria-expanded="${shop}">${shop ? 'Ocultar los coches en venta' : 'Ver coches en venta'}</button>
        ${shop ? `<div class="ng-cars">${sale.join('')}</div>` : ''}
      </section>`;
  }

  function people(state) {
    const ids = Object.keys(state.deals.people).filter((id) => state.deals.people[id].met && DD.PEOPLE[id]);
    if (!ids.length) return '';
    const list = ids.sort((a, b) => D.trustOf(state, b) - D.trustOf(state, a)).map((id) => {
      const p = D.person(id);
      const t = D.trustOf(state, id);
      return `
        <article class="ng-person" data-key="ng-p-${id}">
          ${face(id, p.name, 56)}
          <div class="ng-who"><h4>${esc(p.name)}</h4><p>${esc(p.tag)}</p><div class="ng-bar" style="--p:${t}%;--c:${t >= 65 ? '#5fcf92' : t >= 35 ? '#e9bd4e' : '#ef6f60'}" role="img" aria-label="Se fía de ti: ${t} de 100"><i></i></div></div>
          <p>${esc(p.bio)}</p>
        </article>`;
    });
    return `<section class="ng-sec"><header><h3>Con quién tratáis</h3><p>${ids.length} de ${Object.keys(DD.PEOPLE).length}</p></header><div class="ng-people">${list.join('')}</div></section>`;
  }

  function past(state) {
    const list = dealsOf(state).filter((d) => !D.live(d) && d.endV).slice(0, 5);
    if (!list.length) return '';
    return `<section class="ng-sec"><header><h3>Los últimos</h3></header><ul class="ng-past">${list
      .map((d) => {
        const s = D.stateOf(state, d);
        const n = d.result.n || 0;
        return `<li data-key="ng-l-${d.id}"><span><strong>${esc(D.short(d.who))}</strong><small class="ng-t-${s.tone}">${esc(s.text)}</small></span><b>${d.kind === 'compra' ? (d.result.g ? D.amount(d, d.result.g) : '0 g') : n ? `+${euros(n)}` : '0 €'}</b></li>`;
      })
      .join('')}</ul></section>`;
  }

  // Lo que ha vuelto y no cabe, y lo que os deben
  function loose(state) {
    const n = state.deals;
    const lines = [];
    if (n.trunk.length) lines.push(`En el maletero siguen ${n.trunk.map((l) => D.lotText(l, l.g)).join(' y ')}. No caben en el almacén.`);
    n.owed.forEach((o) => lines.push(`${D.short(o.who)} os debe ${euros(o.n)}. Pagará ${D.when(state, o.v)}.`));
    return lines.map((t) => `<p class="ng-loose">${ICON.alert}${esc(t)}</p>`).join('');
  }

  function tab(state) {
    const n = D.ensure(state);
    if (!n) return '';
    const list = liveOnes(state);
    const pirri = state.era === 1 && state.pirri && state.pirri.metV;
    const none = pirri
      ? state.pirri.rel < 20 ? 'El Pirri está tan harto que no trae nada. Habla con él.' : n.done.n || n.told.todo ? 'Ahora mismo no hay nada. El Pirri suele traer algo cada dos o tres días.' : 'El Pirri conoce a gente de fuera que compra en cantidad. En cuanto tengas unos 60 g en el almacén te traerá el primer negocio.'
      : 'Ahora mismo no hay nada. Quien te lleva las cosas te escribirá cuando salga algo.';
    return `
      <div class="ng">
        ${loose(state)}
        ${list.length ? `<div class="ng-list">${list.map((d) => dealCard(state, d)).join('')}</div>` : `<div class="cw-empty"><p>${none}</p></div>`}
        ${pirri ? pirriBox(state) : ''}
        ${garage(state)}
        ${people(state)}
        ${past(state)}
      </div>`;
  }

  // =========================================================================
  // PREPARAR UN NEGOCIO
  // =========================================================================
  const root = () => document.getElementById('modal-trip');
  const isOpen = () => !!root() && !root().classList.contains('hidden');

  function open(id) {
    const state = hooks.state();
    const d = D.byId(state, id);
    if (!d || d.status !== 'hecho') return;
    const a = D.auto(state, d);
    prep = { id, lots: a.lots.map((l) => l.key), car: a.car, driver: a.driver, guard: a.guard, other: false };
    sent = false;
    sure = '';
    lastHtml = '';
    IC.Phone.toggle(false);
    root().classList.remove('hidden');
    paint(state);
    const card = root().firstElementChild;
    if (card) card.scrollTop = 0;
  }
  function close() {
    prep = null;
    sure = '';
    lastHtml = '';
    if (root()) root().classList.add('hidden');
  }

  // Cuánto va de cada bolsa: se llena por el orden en que las has tocado
  function lotsNow(state, d) {
    const car = D.carsOf(state).find((c) => c.id === prep.car);
    const load = d.kind === 'vuelo' ? DD.PLANE.load : car ? D.roomOf(state, car.kind) : 0;
    const room = d.kind === 'casa' || !load ? Infinity : load * (pills(d) ? 3 : 1);
    let left = Math.min(d.grams, room);
    const pool = S.goods(state, true);
    return prep.lots
      .map((key) => {
        const l = pool.find((x) => x.key === key);
        const g = l ? Math.min(Math.floor(l.grams), left) : 0;
        left -= g;
        return g > 0 ? { key, g } : null;
      })
      .filter(Boolean);
  }
  const selection = (state, d) => ({ lots: D.needsGoods(d) ? lotsNow(state, d) : [], car: prep.car, driver: prep.driver, guard: prep.guard });

  function lotRow(state, d, l, sel) {
    const on = sel.lots.find((x) => x.key === l.key);
    const q = IC.Catalog.WEED_QUALITIES[l.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
    const icon = l.itemId ? IC.LabArt.icon(l.itemId, 34) : IC.Plants.renderBudIcon(l.strainId, l.qualityId, 34);
    return `<button class="ng-lot ${on ? 'on' : ''}" ${btn('lot', l.key)} aria-pressed="${!!on}"><i>${icon}</i><span><strong>${esc(D.lotName(l))}</strong><small>${esc(q.short)}. Tienes ${D.amount(d, Math.floor(l.grams))}</small></span><b>${on ? D.amount(d, on.g) : 'Meter'}</b></button>`;
  }

  function loadPart(state, d, sel, pv) {
    if (!D.needsGoods(d)) return '';
    const good = D.goodsFor(state, d);
    const other = D.goodsOther(state, d);
    const p = D.person(d.who);
    const know = p.eye >= 0.7 ? 'entiende mucho y lo más seguro es que se dé cuenta' : p.eye >= 0.45 ? 'algo entiende' : 'entiende poco';
    return `
      <section>
        <h3>Qué lleva<small>${D.amount(d, pv.total)} de ${D.amount(d, d.grams)}</small></h3>
        <div class="ng-bar big" style="--p:${Math.min(100, (pv.total / d.grams) * 100).toFixed(1)}%;--c:${pv.total >= d.grams ? '#5fcf92' : pv.total >= d.grams * 0.5 ? '#e9bd4e' : '#ef6f60'}"><i></i></div>
        ${good.length ? `<div class="ng-lots">${good.map((l) => lotRow(state, d, l, sel)).join('')}</div>` : `<p class="ng-tip">En el almacén no hay nada de lo que pide: ${esc(D.goodsText(d))}.</p>`}
        ${other.length ? `<button class="ng-fold" ${btn('other')} aria-expanded="${prep.other}">${prep.other ? 'Dejarlo en lo hablado' : 'Meter otra cosa en la bolsa'}</button>` : ''}
        ${prep.other && other.length ? `<p class="ng-tip">No es lo hablado. ${esc(D.short(d.who))} ${know}: si lo nota, paga menos y se fía menos de ti.</p><div class="ng-lots">${other.map((l) => lotRow(state, d, l, sel)).join('')}</div>` : ''}
        ${pv.total >= d.grams * 0.5 && pv.total < d.grams ? `<p class="ng-tip mid">Con menos de lo hablado te paga en proporción, y no le hará gracia.</p>` : ''}
      </section>`;
  }

  function carPart(state, d, sel) {
    if (d.kind === 'casa' || d.kind === 'vuelo') return '';
    const load = d.kind === 'compra' || d.kind === 'porte' ? d.grams : 0;
    const cards = D.carsOf(state).map((car) => {
      const C = DD.CARS[car.kind];
      const why = D.preview(state, d, Object.assign({}, sel, { car: car.id })).why;
      const off = /^(Ese coche|No cabe)/.test(why) ? why.replace(/^Ese coche (está |ya está )?/, '') : '';
      const disc = discOf(car);
      const on = prep.car === car.id;
      return `<button class="ng-pick ${on ? 'on' : ''}" ${btn('car', car.id)} aria-pressed="${on}">${IC.CarArt.draw(car.kind)}<strong>${esc(C.name)}</strong><small>${loadText(state, car.kind)}</small><small class="ng-disc" data-tone="${off ? 'bad' : discTone(disc)}">${off ? esc(cap(off)) : `${ICON.eye}${discName(disc)}`}</small></button>`;
    });
    return `<section><h3>En qué va${load ? `<small>Hay que cargar ${D.amount(d, load)}</small>` : ''}</h3><div class="ng-picks">${cards.join('')}</div></section>`;
  }

  function crewPart(state, d, sel) {
    if (d.kind === 'casa' || d.kind === 'vuelo') return '';
    const man = (verb, id, seed, name, sub, on, off) => `<button class="ng-man ${on ? 'on' : ''}" ${btn(verb, id)} aria-pressed="${on}">${seed ? face(seed, name, 50) : `<i>${ICON.close}</i>`}<strong>${esc(name)}</strong><small class="${off ? 'bad' : ''}">${esc(off || sub)}</small></button>`;
    const whyOf = (extra, name) => {
      const w = D.preview(state, d, Object.assign({}, sel, extra)).why;
      return w.startsWith(name) ? cap(w.slice(name.length).trim()) : '';
    };
    const drivers = (state.era < 2 ? [man('who', PIRRI_ID, PIRRI, 'El Pirri', 'Conduce muy bien', prep.driver === PIRRI_ID, whyOf({ driver: PIRRI_ID, guard: '' }, 'El Pirri'))] : []).concat(
      D.drivers(state).map((h) => man('who', h.id, h.face, first(h.name), `Nivel ${h.work.lvl}`, prep.driver === h.id, whyOf({ driver: h.id, guard: '' }, first(h.name))))
    );
    const guards = D.guards(state).map((h) => man('guard', h.id, h.face, first(h.name), 'Impone respeto', prep.guard === h.id, whyOf({ guard: h.id }, first(h.name))));
    return `
      <section><h3>Quién conduce</h3><div class="ng-men">${drivers.join('') || '<p class="ng-tip">No tienes a nadie que conduzca. Contrata a un repartidor.</p>'}</div></section>
      ${guards.length ? `<section><h3>Escolta<small>Ayuda si allí se tuerce algo</small></h3><div class="ng-men">${man('guard', '', '', 'Nadie', 'Va sin compañía', !prep.guard, '')}${guards.join('')}</div></section>` : ''}`;
  }
  const PIRRI_ID = 'pirri'; // Así se llama en core/deals.js cuando conduce

  const riskTone = (n) => (n < 0.08 ? 'good' : n < 0.16 ? 'mid' : n < 0.26 ? 'low' : 'bad');
  function tripPart(state, d, pv) {
    const times = d.kind === 'casa' ? `<ul class="ng-times"><li><small>Viene</small><strong>${esc(cap(D.when(state, d.dueV)))}</strong></li></ul>` : pv.goV ? `<ul class="ng-times"><li><small>Sale</small><strong>${esc(cap(D.when(state, pv.goV)))}</strong></li><li><small>Cita</small><strong>${esc(cap(D.when(state, pv.meetV)))}</strong></li><li><small>Vuelve</small><strong>${esc(cap(D.when(state, pv.backV)))}</strong></li></ul>` : '';
    const legs = pv.legs.map((l) => [l.name, l.risk]).concat(pv.people ? [[`La cita con ${D.short(d.who)}`, pv.people]] : []);
    return `
      <section>
        <h3>${d.kind === 'casa' ? 'La visita' : 'El viaje'}<small class="ng-risk" data-tone="${riskTone(pv.risk / 2)}">${pct(pv.risk)} de que haya algún lío</small></h3>
        ${IC.Odds.bar(pv.risk, true)}
        ${times}
        ${pv.late > D.GRACE ? `<p class="ng-tip mid">Llega ${Math.round(pv.late / 60)} h tarde: pagará un 10 % menos.</p>` : ''}
        ${legs.length ? `<ul class="ng-legs">${legs.map(([name, r]) => `<li data-tone="${riskTone(r)}"><span>${esc(name)}</span><b>${pct(r)}</b></li>`).join('')}</ul>` : ''}
        ${pv.parts && pv.parts.length > 1 ? `<ul class="ng-parts">${pv.parts.slice(1).map(([t, n]) => `<li class="${n > 0 ? 'up' : 'down'}">${esc(t)}</li>`).join('')}${pv.pals ? '<li class="up">La policía que tienes comprada ayuda en tu ciudad</li>' : ''}</ul>` : ''}
      </section>`;
  }

  function billPart(state, d, pv) {
    const rows = [
      pv.pays ? [`Paga ${D.short(d.who)}`, pv.pays] : null,
      pv.takes ? [`Se lleva ${D.short(d.who)}`, -pv.takes] : null,
      pv.share ? [`El Pirri, ${state.deals.share} %${d.kind === 'compra' ? ' de lo que ahorras' : ''}`, -pv.share] : null,
      pv.tip ? [`${pv.who.name}, por conducir`, -pv.tip] : null,
      pv.cost ? [d.kind === 'vuelo' ? 'Billetes y maletas' : 'Gasolina y peajes', -pv.cost] : null,
    ].filter(Boolean);
    return `<section><h3>Las cuentas</h3><ul class="ng-bill">${rows.map(([t, n]) => `<li><span>${esc(t)}</span><b class="${n > 0 ? 'up' : ''}">${n > 0 ? '+' : '-'}${euros(Math.abs(n))}</b></li>`).join('')}</ul></section>`;
  }

  function head(state, d) {
    const p = D.person(d.who);
    return `
      <header class="ng-head">
        ${partner(d, 72)}
        <div><h2 id="trip-title">${esc(p.name)}</h2><p>${VERB[d.kind]} ${esc(goods(d))} por <b>${euros(d.money)}</b>. ${d.kind === 'casa' ? 'En tu local' : `En ${esc(D.cityOf(d).name)}`}, ${esc(D.when(state, d.dueV))}.</p></div>
        <button class="dl-x" ${btn('close')} aria-label="Cerrar">${ICON.close}</button>
      </header>`;
  }

  const drop = (d) => `<button class="ng-fold bad" ${btn('cancel', d.id)}>${sure === `cancel-${d.id}` ? `¿Seguro? A ${esc(D.short(d.who))} no le va a gustar` : 'Anular el negocio'}</button>`;

  function planned(state, d) {
    const p = d.plan;
    const car = state.deals.cars.find((c) => c.id === p.car);
    const name = p.driver === PIRRI_ID ? 'El Pirri' : p.driver ? first((IC.Crew.byId(state, p.driver) || { name: 'Alguien' }).name) : '';
    const guard = p.guard ? IC.Crew.byId(state, p.guard) : null;
    return `
      ${head(state, d)}
      <section class="ng-ready">
        ${d.kind === 'casa' ? '' : d.kind === 'vuelo' ? IC.CarArt.flying() : IC.CarArt.draw((car || {}).kind)}
        <h3>${ICON.check}Todo listo</h3>
        <ul class="cw-facts">
          ${p.lots.map((l) => `<li>${esc(cap(D.lotText(l, l.g)))}${l.fits ? '' : ', que no es lo hablado'}</li>`).join('')}
          ${d.kind === 'casa' ? '' : d.kind === 'vuelo' ? `<li>Las maletas salen ${esc(D.when(state, p.goV))}</li>` : `<li>Conduce ${esc(name)}${guard ? `, con ${esc(first(guard.name))} al lado` : ''}</li><li>${esc((car ? DD.CARS[car.kind] : { name: 'El coche' }).name)}. Sale ${esc(D.when(state, p.goV))}</li>`}
        </ul>
      </section>
      <footer class="ng-foot-bar"><button class="btn btn-secondary" ${btn('undo', d.id)} ${sent ? 'disabled' : ''}>Cambiar algo</button>${drop(d)}</footer>`;
  }

  function view(state) {
    const d = prep && D.byId(state, prep.id);
    if (!d || d.status !== 'hecho') return '';
    if (d.plan) return planned(state, d);
    const sel = selection(state, d);
    const pv = D.preview(state, d, sel);
    const sum = d.kind === 'compra'
      ? `<strong>-${euros(-pv.net)}</strong><small>En la calle vale unos ${euros(D.streetOf(state, d.want) * d.grams)}</small>`
      : `<strong>${euros(pv.net)}</strong><small>${pv.net >= 0 ? 'te quedan si todo va bien' : 'pierdes dinero'}</small>`;
    return `
      ${head(state, d)}
      <div class="ng-body">
        ${loadPart(state, d, sel, pv)}
        ${carPart(state, d, sel)}
        ${crewPart(state, d, sel)}
        ${tripPart(state, d, pv)}
        ${billPart(state, d, pv)}
        ${drop(d)}
      </div>
      <footer class="ng-foot-bar"><p>${sum}</p><div><button class="btn btn-amber" ${btn('go', d.id)} ${pv.why || sent ? 'disabled' : ''}>Dejarlo listo</button></div>${pv.why ? `<em>${esc(pv.why)}</em>` : ''}</footer>`;
  }

  function paint(state) {
    const html = view(state);
    if (!html) {
      close();
      return;
    }
    if (html === lastHtml) return;
    lastHtml = html;
    IC.Paint.into(root().firstElementChild, html, true);
  }
  function refresh(state) {
    if (isOpen()) paint(state);
  }

  // =========================================================================
  // LOS BOTONES
  // =========================================================================
  const toggleIn = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : list.concat(x));

  const CLICKS = {
    // El móvil
    si: (id) => hooks.reply(IC.Actions.dealAnswer, [id, 'si'], 'stamp', D.byId(hooks.state(), id).face),
    no: (id) => hooks.reply(IC.Actions.dealAnswer, [id, 'no'], 'click', D.byId(hooks.state(), id).face),
    ask(id) {
      const d = D.byId(hooks.state(), id);
      asking = asking && asking.id === id ? null : { id, n: d.money, g: d.grams, days: 0 };
      hooks.paint();
    },
    send(id) {
      const a = asking;
      asking = null;
      if (a && a.id === id) hooks.reply(IC.Actions.dealAsk, [id, a.n, a.g, a.days], 'click', D.byId(hooks.state(), id).face);
    },
    opt: (id, v) => hooks.reply(IC.Actions.dealChoose, [id, v], (res) => (res.win ? 'upgrade' : 'alert'), D.byId(hooks.state(), id).face),
    talk() {
      hooks.chat(PIRRI);
      hooks.reply(IC.Actions.pirriTalk, [], 'click', PIRRI);
    },
    reply: (id, v) => hooks.reply(IC.Actions.pirriReply, [id, v], 'click', PIRRI),
    focus(id) {
      focus = id;
      asking = null;
      hooks.paint();
    },
    chat(id) {
      const d = D.byId(hooks.state(), id);
      if (d) focus = id;
      hooks.chat(d ? d.face : PIRRI);
    },
    tab: () => hooks.tab(),
    // La sección
    share: (_, v) => hooks.done(IC.Actions.dealShare(hooks.state(), Number(v)), 'click'),
    shop() {
      shop = !shop;
      hooks.paint();
    },
    buy: (k) => hooks.done(IC.Actions.carBuy(hooks.state(), k), 'cash'),
    plates: (id) => hooks.done(IC.Actions.carPlates(hooks.state(), id), 'stamp'),
    sell(id) {
      if (sure !== `sell-${id}`) {
        sure = `sell-${id}`;
        hooks.paint();
        return;
      }
      sure = '';
      hooks.done(IC.Actions.carSell(hooks.state(), id), 'cash');
    },
    // La ventana
    open: (id) => open(id),
    close: () => close(),
    lot(key) {
      prep.lots = toggleIn(prep.lots, key);
    },
    other() {
      prep.other = !prep.other;
      const state = hooks.state();
      const d = D.byId(state, prep.id);
      if (!prep.other) prep.lots = prep.lots.filter((k) => D.goodsFor(state, d).some((l) => l.key === k));
    },
    car(id) {
      prep.car = id;
    },
    who(id) {
      prep.driver = id;
    },
    guard(id) {
      prep.guard = id;
    },
    go(id) {
      const state = hooks.state();
      const sel = selection(state, D.byId(state, id));
      sent = true;
      hooks.whenDone(IC.Actions.dealPrep(state, id, sel.car, sel.driver, sel.guard, ...sel.lots.map((l) => `${l.key}:${l.g}`)), (res) => {
        sent = false;
        if (res.ok) close();
        hooks.done(res, 'stamp');
      });
    },
    undo(id) {
      sent = true;
      const plan = D.byId(hooks.state(), id).plan;
      hooks.whenDone(IC.Actions.dealUndo(hooks.state(), id), (res) => {
        sent = false;
        // Se abre como estaba, para tocar solo lo que quieras cambiar
        if (res.ok && prep) {
          const state = hooks.state();
          const pool = S.goods(state, true);
          Object.assign(prep, { car: plan.car, driver: plan.driver, guard: plan.guard, other: plan.lots.some((l) => !l.fits), lots: plan.lots.map((l) => (pool.find((x) => (l.itemId ? x.itemId === l.itemId : x.strainId === l.strainId) && x.qualityId === l.qualityId) || {}).key).filter(Boolean) });
        }
        hooks.done(Object.assign({}, res, { message: res.ok ? '' : res.message }), 'click');
      });
    },
    cancel(id) {
      if (sure !== `cancel-${id}`) {
        sure = `cancel-${id}`;
        return;
      }
      sure = '';
      hooks.whenDone(IC.Actions.dealCancel(hooks.state(), id), (res) => {
        if (res.ok) close();
        hooks.done(res, 'click');
      });
    },
  };

  function click(e) {
    const el = e.target.closest('[data-ng]');
    if (!el) {
      if (e.target === root()) close();
      return;
    }
    if (el.disabled || !hooks) return;
    const verb = el.dataset.ng;
    const id = el.dataset.id;
    const state = hooks.state();
    const m = verb.match(/^([gnd])([+-])$/);
    if (m) {
      const d = D.byId(state, id);
      if (!asking || asking.id !== id || !d) return;
      nudge(state, d, m[1], m[2] === '+' ? 1 : -1);
      hooks.paint();
    } else if (CLICKS[verb]) {
      if (!['sell', 'cancel'].includes(verb)) sure = '';
      CLICKS[verb](id, el.dataset.v);
    }
    if (IC.FX && (m || ['ask', 'focus', 'shop', 'lot', 'other', 'car', 'who', 'guard', 'open', 'close', 'chat', 'cancel'].includes(verb))) IC.FX.playSfx('click');
    if (isOpen()) paint(hooks.state());
  }

  function init(h) {
    hooks = h;
    document.addEventListener('click', click);
    document.addEventListener('keydown', (e) => e.key === 'Escape' && isOpen() && close());
  }

  IC.DealsUI = { init, foot, widgets, urgent, who, tab, waiting, open, close, isOpen, refresh };
})(window);
