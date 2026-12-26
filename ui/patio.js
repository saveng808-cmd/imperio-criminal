// Imperio Criminal — ui/patio.js
// El Patio en el móvil: el muro, las fotos, contestar y subir cosas. También el cartel de los días señalados y el tiempo que hace
// en la escena. Quién publica y para qué sirve cada cosa lo lleva core/patio.js; los estilos están en patio.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  const PAGE = 9; // Publicaciones de cada vez
  const COMS = 3; // Comentarios a la vista
  const STAT = { fuerza: 'Fuerza', labia: 'Labia', conduccion: 'Conducción', astucia: 'Astucia' };

  let app = null; // { state, act, whenDone }
  let view = ''; // '' = el muro, 'subir' = elegir qué, y si no, lo que estás subiendo
  let draft = { n: 0, text: '', start: '', s: '' }; // s: la variedad, si vas a correr la voz
  let shown = PAGE;
  let markN = 0; // Hasta dónde habías leído al entrar
  let lastN = null; // Para avisar de lo que va saliendo
  let game = null;
  let asked = '';
  let greeted = false;
  let sending = false;
  const wide = new Set(); // Publicaciones con todos los comentarios abiertos

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hm = (v) => IC.State.formatVirtualHM(v);
  // Qué jugador eres. Un invitado solo lo sabe por lo que le manda quien ha abierto la partida
  function meOf(state) {
    const p = IC.Coop.getPresence(state);
    const me = p && p.players.find((x) => x.you);
    return me ? me.id : IC.Talk.HOST;
  }
  const glue = (t) => esc(t).replace(/(\d) (%|min|h)(?![a-z])/g, '$1&nbsp;$2');
  const ico = (path) => `<svg class="ph-ico" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
  const HEART = ico('<path d="M12 20C6 15.500 3.500 12.500 3.500 9A4.300 4.300 0 0 1 12 7.500 4.300 4.300 0 0 1 20.500 9c0 3.500-2.500 6.500-8.500 11z"/>');

  function ago(v, now) {
    const m = now - v;
    if (m < 4) return 'ahora';
    if (m < 60) return `hace ${Math.max(5, Math.floor(m / 5) * 5)} min`;
    if (m < 20 * 60) return `hace ${Math.floor(m / 60)} h`;
    return IC.Phone.whenLabel(v, now);
  }

  // =========================================================================
  // LOS CARTELES
  // =========================================================================
  const ART = {
    balon: '<circle cx="12" cy="12" r="9" fill="#fff"/><path d="m12 8.200 3.600 2.600-1.400 4.200H9.800l-1.400-4.200z" fill="#1a1310"/><path d="M12 8.200V3.200M15.600 10.800l4.900-1.600M14.200 15l3 4.100M9.800 15l-3 4.100M8.400 10.800 3.500 9.200"/>',
    farolillos: '<path d="M1.500 4.500c7 4 14 4 21 0M5.500 6.200v2.300M12 7.500v2.300M18.500 6.200v2.300"/><path d="M3.300 8.500h4.400l.900 3.300-.900 3.300H3.300l-.900-3.300z" fill="#e4572e"/><path d="M9.600 9.800h4.800l1 3.900-1 3.900H9.600l-1-3.900z" fill="#fff"/><path d="M16.300 8.500h4.400l.900 3.300-.900 3.300h-4.400l-.900-3.300z" fill="#3f8f6b"/><path d="M5.500 15.100v2.400M12 17.600v2.900M18.500 15.100v2.400"/>',
    lluvia: '<path d="M6.500 14a4 4 0 0 1 .300-8 5.500 5.500 0 0 1 10.500 1.300A3.400 3.400 0 0 1 17.500 14z" fill="#fff"/><path d="m8 17-1.200 3.700M12.500 17l-1.200 3.700M17 17l-1.200 3.700"/>',
    sol: '<circle cx="12" cy="12" r="4.900" fill="#e4572e"/><path d="M12 2v2.600M12 19.400V22M2 12h2.600M19.400 12H22M5 5l1.800 1.800M17.200 17.200 19 19M19 5l-1.800 1.800M6.800 17.200 5 19"/>',
    bombilla: '<path d="M8.500 15.500c-2-1.300-3-3.200-3-5.500a6.500 6.500 0 0 1 13 0c0 2.300-1 4.200-3 5.500v2h-7z" fill="#e7e2f3"/><path d="M9 20h6M10.500 22.300h3M12 15.500V11l-2-1.500M12 11l2-1.500"/><path d="m3.500 3.500 17 17" stroke="#e4572e" stroke-width="2.800"/>',
    megafono: '<path d="M3 10v4.500h3.500L17 20V4.500L6.500 10z" fill="#e4572e"/><path d="m7 14.800 1.500 5.700h3l-1.500-4.200M20 9.500v5.500"/>',
    escoba: '<path d="M20.800 3.200 12 12" stroke-width="2.800"/><path d="m9 9.500 5.500 5.500c-1.500 4-5 6.500-11 6.500 1-2 1-3.500.500-5.500 2 .200 3.500-1.500 5-6.500z" fill="#f0b53b"/><path d="M6.500 20.500 9 17M9.700 19.500l2-3"/>',
    claqueta: '<path d="M3.500 10h17v10.500h-17z" fill="#fff"/><path d="m3.500 10-1-4L19 2l1.200 4z" fill="#1a1310"/><path d="m7 5.200 2.300 3.300M12 4l2.300 3.300M17 2.700l2 3.100" stroke="#fff"/><path d="M7 15.300h10"/>',
    zapatilla: '<path d="M2.500 17.500v-8c2 1.500 4 1.200 5.500-1l6 5.500c2 1.500 7.500.800 7.500 4.500v1h-19z" fill="#e4572e"/><path d="M2.500 17h19M10 10.500l-1.800 1.800M12 12.300l-1.800 1.800"/>',
    altavoz: '<path d="M5.500 2.500h13v19h-13z" fill="#fff"/><circle cx="12" cy="15" r="4" fill="#57286b"/><circle cx="12" cy="6.700" r="1.900" fill="#57286b"/><path d="M2.300 9v6M21.700 9v6"/>',
    puesto: '<path d="M3 9.500 5 4h14l2 5.500z" fill="#e4572e"/><path d="M3 9.500c0 2.600 3.600 2.600 3.600 0 0 2.600 3.600 2.600 3.600 0 0 2.600 3.600 2.600 3.600 0 0 2.600 3.600 2.600 3.600 0 0 2.600 3.600 2.600 3.600 0M4.500 12v9M19.500 12v9M4.500 15.500h15"/>',
    maleta: '<path d="M4 8h16v12H4z" fill="#c9743b"/><path d="M9 8V5c0-.800.500-1.300 1.300-1.300h3.400c.800 0 1.300.500 1.300 1.300v3M8 8v12M16 8v12"/>',
  };
  function poster(id, bare) {
    const F = IC.Fest.def(id);
    return F ? `<span class="pa-poster" data-fest="${id}" ${bare ? 'aria-hidden="true"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ART[F.art]}</svg>${bare ? '' : `<b>${esc(F.name)}</b>`}</span>` : '';
  }

  // Lo de hoy o lo de mañana, encima del muro
  function festCard(state) {
    const f = IC.Fest.next(state);
    if (!f) return '';
    return `
      <section class="pa-fest ${f.on ? 'on' : ''}" data-key="fest">
        ${poster(f.id, true)}
        <div><strong>${esc(f.name)}</strong><em>${esc(IC.Fest.when(state, f))}</em><p>${esc(IC.Fest.def(f.id).say)}</p></div>
      </section>`;
  }
  // En la pantalla de inicio del móvil
  function widget(state) {
    const f = IC.Fest.next(state);
    if (!f) return '';
    return `
      <button class="ph-widget pa-wid" data-action="phone-tab" data-id="patio">
        ${poster(f.id, true)}
        <span class="ph-widget-main"><strong>${esc(f.name)}</strong><small>${esc(IC.Fest.when(state, f))}</small></span>
      </button>`;
  }

  // El tiempo que hace en la calle: la lluvia de siempre, el diluvio, el calor, el apagón o las luces de la fiesta
  const SKIES = ['lluvia', 'calor', 'apagon'];
  function weather(state, zone) {
    const f = IC.Fest.on(state, vNow(state));
    const id = f ? f.id : '';
    const party = ['verbena', 'festival'].includes(id) && IC.Fest.def(id).crowd.zone === zone;
    const rain = id === 'calor' ? '' : id === 'lluvia' ? '<canvas class="rain-canvas" data-key="fuerte" data-rain="fuerte"></canvas>' : '<canvas class="rain-canvas" data-rain="1"></canvas>';
    return `${SKIES.includes(id) || party ? `<div class="fs-sky" data-key="${id}" data-fest="${id}"></div>` : ''}${rain}`;
  }

  // =========================================================================
  // LAS FOTOS
  // =========================================================================
  const portrait = (who, name, size, mood) => IC.Portraits.renderPortrait(who, { size, name, mood });
  // La cara de un jugador. Si aún no se ha hecho ninguna: tú, como en la barra de arriba; los demás, en sombra
  function player(face, size, mine, mood) {
    return IC.Portraits.renderFace(face, { size, mood }) || (mine ? '<img class="pa-boss" src="assets/portrait_boss.jpg" alt="" />' : IC.MatesUI.portrait(null, size));
  }
  const faceOf = (p, size, me) => `<span class="pa-face">${p.me ? player(p.face, size, p.me === me) : portrait(p.who, p.name, size)}</span>`;

  const FRUIT = `
    <svg viewBox="0 0 200 142" aria-hidden="true"><g stroke="#1a0f08" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
      <path d="M58 66C44 30 66 8 104 12c-6 6-8 10-7 14C74 28 68 44 76 68z" fill="#f5cf3f"/>
      <circle cx="74" cy="66" r="23" fill="#d8402f"/><path d="M74 45c1-8 5-12 11-13" fill="none"/><path d="M66 56c3-4 7-5 11-5" fill="none" stroke="#fff" stroke-width="3"/>
      <circle cx="122" cy="63" r="25" fill="#ee8a25"/><path d="M118 40c6-5 12-5 17-1-5 5-11 6-17 1z" fill="#4f8f3a"/>
      <g fill="#7b3f94"><circle cx="154" cy="58" r="9"/><circle cx="148" cy="71" r="9"/><circle cx="162" cy="71" r="9"/><circle cx="155" cy="82" r="9"/></g>
      <path d="M26 80h148c-3 34-28 52-74 52S29 114 26 80z" fill="#e9e1cf"/><path d="M34 96h132" stroke="#1d5f8a" stroke-width="6"/><path d="M70 134h60" stroke-width="7"/>
    </g></svg>`;
  const CAKE = `
    <svg viewBox="0 0 200 142" aria-hidden="true"><g stroke="#1a0f08" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
      <path d="M70 52V30M100 50V26M130 52V30" stroke="#1a0f08" stroke-width="11"/><path d="M70 52V31M100 50V27M130 52V31" stroke="#8fd0e8" stroke-width="5"/>
      <path d="M70 24c-5-6 0-10 0-14 4 4 6 9 0 14zM100 20c-5-6 0-10 0-14 4 4 6 9 0 14zM130 24c-5-6 0-10 0-14 4 4 6 9 0 14z" fill="#ffc23d" stroke-width="3"/>
      <path d="M38 62c0-8 28-14 62-14s62 6 62 14v56c0 8-28 14-62 14s-62-6-62-14z" fill="#f2dcb3"/>
      <path d="M38 62c0-8 28-14 62-14s62 6 62 14v14c-6 12-14 12-20 2-6 14-16 14-22 2-6 14-16 14-22 1-6 12-16 11-21-1-6 9-14 7-19-3z" fill="#e4728a"/>
      <path d="M40 104c20 10 100 10 120 0" fill="none" stroke="#e4728a" stroke-width="6"/>
    </g></svg>`;

  // Cada sitio, por donde mejor se ve
  const SPOT = { parque: 'background-size:170%;background-position:0 20%', esquina: 'background-position:50% 60%', callejon: 'background-position:40% 55%', piso: 'background-position:50% 60%' };
  const placeArt = (at) => (IC.Catalog.STREET_LOCATIONS[at] || IC.Catalog.STREET_LOCATIONS.esquina).art;

  // pic: { k, ... }. Se compone con los dibujos del juego. p = quien la sube
  function photo(pic, p, me) {
    let art = '';
    if (pic.k === 'sitio' || pic.k === 'cara') {
      const near = pic.k === 'cara';
      const who = (pic.who || []).slice(0, 3);
      const n = who.length + (pic.me ? 1 : 0);
      const size = near ? 186 : n > 3 ? 104 : 132;
      const people = (pic.me ? [player(p.face, size, !p.me || p.me === me, 'happy')] : []).concat(who.map((w) => portrait(w, '', size, p.k === 'rival' ? 'angry' : 'happy')));
      if (people.length === 4) people.splice(2, 0, people.shift()); // Tú, hacia el centro
      art = `<span class="pa-shot ${near ? 'near' : ''}" data-n="${n}" style="background-image:url('${placeArt(pic.at)}');${SPOT[pic.at] || ''}">${people.map((h) => `<span class="pa-who">${h}</span>`).join('')}</span>`;
    } else if (pic.k === 'planta' && IC.Catalog.WEED_STRAINS[pic.s]) {
      const batch = { strainId: pic.s, startedAtV: pic.v || 0, plotId: pic.id || '', training: pic.t || 'natural' };
      art = `<span class="pa-grow"><svg viewBox="60 20 260 260" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M150 252h80l-9 34h-62z" fill="#a8532c" stroke="#1a0f08" stroke-width="3"/><path d="M145 246h90v10h-90z" fill="#c4683a" stroke="#1a0f08" stroke-width="3"/>${IC.Plants.renderPlant(batch, Math.max(8, (pic.p || 0) * 100), 190, 247, { detail: 1, still: true }).svg}</svg></span>`;
    } else if (pic.k === 'bud') art = IC.Media.photo({ k: 'bud', s: pic.s, q: pic.q, g: 1 });
    else if (pic.k === 'coche') art = `<span class="pa-road">${IC.CarArt.draw(pic.c, 'pa-car')}</span>`;
    else if (pic.k === 'fruta') art = `<span class="pa-fruit">${FRUIT}</span>`;
    else if (pic.k === 'tarta') art = `<span class="pa-cake">${CAKE}</span>`;
    else if (pic.k === 'fest') art = poster(pic.id);
    return art ? `<div class="pa-photo is-${pic.k}">${art}</div>` : '';
  }

  // =========================================================================
  // EL MURO
  // =========================================================================
  const chip = (c) => `<span class="${c.good ? '' : 'bad'}">${glue(c.text)}</span>`;

  // Lo que se puede hacer con ella
  function doHtml(state, p) {
    const a = p.act;
    if (!a) return '';
    const btn = (label, attrs, off) => `<div class="pa-does"><button ${attrs} ${off ? 'disabled' : ''}>${label}</button></div>`;
    if (a.t === 'chat') {
      if (!state.phone.contacts.some((c) => c.id === a.id && !c.ghosted && !c.blockedByPlayer)) return '';
      const open = state.phone.messages.some((m) => m.contactId === a.id && ['unread', 'accepted'].includes(m.status));
      return btn(open ? 'Abrir el chat' : 'Escribirle', `data-action="${open ? 'open-chat' : 'start-outgoing-pitch'}" data-id="${esc(a.id)}"`);
    }
    if (a.t === 'ronda' || a.t === 'rondas') {
      const known = a.t === 'ronda' && ((state.patrol && state.patrol.known && state.patrol.known[a.zone]) || []).includes(a.idx);
      return btn(a.done || known ? 'Apuntado en el mapa' : a.t === 'rondas' ? 'Apuntarlas todas' : 'Apuntarlo en el mapa', `data-pa="note" data-id="${p.id}"`, a.done || known);
    }
    if (a.t === 'mapa') return btn('Ver el mapa', 'data-action="phone-tab" data-id="maps"');
    if (a.t === 'precios') return btn('Ver los precios', 'data-action="phone-tab" data-id="market"');
    if (a.t === 'prov') return btn('Ver qué trae', 'data-action="phone-tab" data-id="dealers"');
    if (a.t === 'sitio' && state.street.location !== a.id) return btn('Ir al Grow Shop', `data-action="travel-loc" data-id="${esc(a.id)}"`);
    return '';
  }

  function comHtml(c, i, me) {
    const mine = c.me && c.me === me;
    return `<li class="${c.me ? 'you' : ''}" data-key="${i}">${faceOf(c, 30, me)}<span><strong>${esc(mine ? 'Tú' : c.name || 'Alguien')}</strong>${esc(c.text)}</span></li>`;
  }

  function postHtml(state, p, me) {
    const v = vNow(state);
    const coms = IC.Patio.comsOf(p, v);
    const all = wide.has(p.id) || coms.length <= COMS;
    const seen = all ? coms : coms.slice(-COMS + 1);
    const from = coms.length - seen.length;
    const mine = p.me && p.me === me;
    const opts = IC.Patio.options(state, p);
    const likes = IC.Patio.likesOf(p, v);
    const on = !!(p.by && p.by[me]);
    const chips = (p.ans && p.ans.chips) || [];
    return `
      <article class="pa-post ${p.imp && !p.ans ? 'imp' : ''} ${p.n > markN && markN ? 'fresh' : ''}" data-key="${p.id}">
        <div class="pa-top">${faceOf(p, 44, me)}<div><strong>${esc(mine ? 'Tú' : p.name || 'Alguien')}</strong><small>${esc(p.me ? (mine ? 'Tu cuenta' : 'Juega contigo') : p.tag || 'Del barrio')}</small></div><time>${ago(p.v, v)}</time></div>
        <p class="pa-text ${!p.pic && p.text.length < 60 ? 'big' : ''}">${esc(p.text)}</p>
        ${p.pic ? photo(p.pic, p, me) : ''}
        ${doHtml(state, p)}
        ${mine && p.chips ? `<div class="pa-chips mine">${p.chips.map(chip).join('')}</div>` : ''}
        <div class="pa-line">
          <button class="pa-like ${on ? 'on' : ''}" data-pa="like" data-id="${p.id}" aria-pressed="${on}" aria-label="Me gusta">${HEART}<span>${IC.State.dots(likes)}</span></button>
          ${coms.length ? `<span>${coms.length === 1 ? '1 comentario' : `${coms.length} comentarios`}</span>` : ''}
        </div>
        ${coms.length ? `<ul class="pa-coms">${all ? '' : `<li class="more" data-key="more"><button data-pa="more" data-id="${p.id}">Ver los ${coms.length} comentarios</button></li>`}${seen.map((c, i) => comHtml(c, from + i, me)).join('')}</ul>` : ''}
        ${opts.length ? `<div class="pa-asks"><span>Contestar</span>${opts.map((o) => `<button data-pa="reply" data-key="${o.id}" data-id="${p.id}" data-choice="${o.id}"><span>${esc(o.say)}</span>${o.stat ? `<em>${STAT[o.stat]} ${Math.round(IC.Patio.chanceOf(state, o) * 100)}&nbsp;%</em>` : ''}</button>`).join('')}</div>` : ''}
        ${chips.length ? `<div class="pa-chips">${chips.map(chip).join('')}</div>` : ''}
      </article>`;
  }

  const back = (attrs, label) => `<button class="ph-back" ${attrs} aria-label="${label}">${ico('<path d="M14.500 5 8 12l6.500 7"/>')}</button>`;
  const head = (title, small, backBtn, right) => `<header class="ph-head pa-head pa-tiles">${backBtn}<h2>${title}<small>${small}</small></h2>${right || ''}</header>`;
  const home = back('data-action="phone-tab" data-id="home"', 'Volver al inicio');

  function feed(state) {
    const me = meOf(state);
    const list = IC.Patio.shown(state);
    const st = IC.Patio.studio(state, me);
    const old = markN ? list.findIndex((p) => p.n <= markN) : -1;
    const rows = list.slice(0, shown).map((p, i) => (i && i === old ? '<p class="pa-end cut" data-key="cut">Lo de abajo ya lo habías visto</p>' : '') + postHtml(state, p, me));
    return {
      cls: 'is-patio',
      view: 'muro',
      head: head('El Patio', 'Cómo está el patio', home),
      body: `
        <div class="pa-feed">
          ${festCard(state)}
          <button class="pa-write" data-pa="studio" data-key="write"><span class="pa-face">${player(state.face, 40, true)}</span><span>Sube algo<small>${st.left ? `${st.fame.name}. ${st.fans ? `Te siguen ${IC.State.dots(st.fans)}` : 'Aún no te sigue nadie'}` : 'Por hoy ya has subido bastante'}</small></span></button>
          ${rows.join('')}
          ${list.length > shown ? '<button class="ph-ghost" data-pa="older" data-key="older">Ver más antiguas</button>' : `<p class="pa-end" data-key="end">${list.length ? 'No hay nada más antiguo. Sal a la calle un rato.' : 'Aquí no ha publicado nadie todavía.'}</p>`}
        </div>`,
    };
  }

  // =========================================================================
  // SUBIR ALGO
  // =========================================================================
  const SHOT_ICO = {
    sitio: '<path d="M12 21c4.500-4.800 6.500-8.200 6.500-11a6.500 6.500 0 0 0-13 0c0 2.800 2 6.200 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
    planta: '<path d="M12 21v-7M12 14c-4-1-6-4-6.500-8C9 6.500 11 9 12 14zM12 14c4-1 6-4 6.500-8C15 6.500 13 9 12 14z"/>',
    cara: '<path d="M3.500 8h4L9 5.500h6L16.500 8h4v11h-17z"/><circle cx="12" cy="13" r="3.500"/>',
    fruta: '<path d="M12 8c-6-3-8.500 1-7.500 6 .800 4 3.500 7 7.500 5.500 4 1.500 6.700-1.500 7.500-5.500 1-5-1.500-9-7.500-6zM12 8c0-2.500 1-4.500 3-5.500"/>',
    gente: '<circle cx="9" cy="8" r="3.400"/><path d="M2.800 19.500c.400-3.600 2.800-5.500 6.200-5.500s5.800 1.900 6.200 5.500M15.600 5a3.200 3.200 0 0 1 0 6.100M17.800 14.400c2 .800 3.200 2.500 3.500 5.100"/>',
    coche: '<path d="M3 16v-3.500l2.500-1L8 7.500h7.500l3 4 2.500 1V16zM3 16h18"/><circle cx="7.500" cy="16.500" r="1.900"/><circle cx="16.500" cy="16.500" r="1.900"/>',
    voz: '<path d="M3.500 10v4.500h3.500L16 20V4.500L7 10zM19 9.500c1.300 1.500 1.300 4 0 5.500M7 14.500 8.500 20h3l-1.500-4"/>',
    frase: '<path d="M4 5h16v11H10l-4 4v-4H4zM8 9h8M8 12h5"/>',
  };

  function studio(state) {
    const st = IC.Patio.studio(state, meOf(state));
    const note = !st.left ? 'Por hoy ya has subido bastante. Mañana, más.' : st.used ? 'Lo primero que subes cada día es lo que sirve de algo. Lo de ahora ya es solo por gusto.' : '';
    return {
      cls: 'is-patio',
      view: 'subir',
      head: head('Subir algo', 'Lo primero de cada día es lo que cuenta', back('data-pa="back" data-id=""', 'Volver al muro')),
      body: `
        <div class="pa-studio">
          <div class="pa-fame"><span class="pa-face">${player(state.face, 52, true)}</span><div><strong>${esc(st.fame.name)}</strong><small>${st.fans ? `Te siguen ${IC.State.dots(st.fans)}. Cuantos más, más efecto` : 'Cuanto más subas, más gente te sigue'}</small></div></div>
          ${note ? `<p class="pa-note">${note}</p>` : ''}
          ${st.list
            .map((s) => {
              const plain = s.id === 'frase';
              const sub = s.why ? `<small class="bad">${esc(s.why)}</small>` : `<small>${esc(st.used && !plain ? 'Solo por gusto' : s.does)}${s.heat && !st.used ? `. Sube el Calor ${s.heat}&nbsp;%` : ''}</small>`;
              return `<button class="pa-pick" data-pa="pick" data-key="${s.id}" data-id="${s.id}" ${s.why || !st.left ? 'disabled' : ''}><span>${ico(SHOT_ICO[s.id])}</span><span><strong>${esc(s.name)}</strong>${sub}</span></button>`;
            })
            .join('')}
        </div>`,
    };
  }

  function writing(state) {
    const st = IC.Patio.studio(state, meOf(state));
    const s = st.list.find((x) => x.id === view);
    if (!s || s.why || !st.left) {
      view = 'subir';
      return studio(state);
    }
    const pic = IC.Patio.picOf(state, view);
    const does = view === 'frase' || st.used ? 'Solo por gusto: no cambia nada' : `${s.does}${s.heat ? `. Sube el Calor ${s.heat} %` : ''}`;
    return {
      cls: 'is-patio',
      view: `subir-${view}`,
      head: head(esc(s.name), 'Escribe algo o déjalo así', back('data-pa="back" data-id="subir"', 'Elegir otra cosa')),
      body: `
        <div class="pa-studio pa-write-in">
          ${pic ? photo(pic, { me: 1, face: state.face, k: 'mia' }, 1) : ''}
          ${s.strains.length > 1 ? `<div class="pa-which" role="group" aria-label="De cuál">${s.strains.map((x) => `<button data-pa="which" data-id="${x}" class="${x === draft.s ? 'on' : ''}" aria-pressed="${x === draft.s}">${esc(IC.Market.nameOf(x))}</button>`).join('')}</div>` : ''}
          <textarea data-key="t${draft.n}" maxlength="120" aria-label="Qué quieres poner">${esc(draft.start)}</textarea>
          <div class="pa-row"><button data-pa="other">Otra frase</button><span class="js-pa-left">${120 - draft.text.length} letras</span></div>
          <p class="pa-note">${glue(does)}.</p>
          <button class="pa-send" data-pa="send" ${sending ? 'disabled' : ''}>Publicar</button>
        </div>`,
    };
  }

  function screen(state) {
    if (!state.patio || !IC.Patio.ready(state)) {
      const text = IC.Coop.isGuest() ? 'En esta partida El Patio todavía no ha abierto. Quien la ha abierto tiene que actualizar el juego.' : 'Aún no tienes cuenta. Instálate primero en el barrio.';
      return { cls: 'is-patio', view: 'nada', head: head('El Patio', 'Cómo está el patio', home), body: `<p class="ph-empty">${text}</p>` };
    }
    return view === '' ? feed(state) : view === 'subir' ? studio(state) : writing(state);
  }

  // =========================================================================
  // ENTRAR, AVISAR Y TOCAR
  // =========================================================================
  const drawer = () => document.getElementById('burner-phone');
  const isFront = (state) => state.phone.activeApp === 'patio' && !!drawer() && !drawer().classList.contains('hidden');

  // to: la publicación que has tocado en un aviso
  function enter(state, to) {
    view = '';
    shown = PAGE;
    wide.clear();
    markN = state.phone.patioV === undefined ? 0 : state.phone.patioN || 0;
    look(state);
    if (!to) return;
    if (IC.Patio.shown(state).findIndex((p) => p.id === to) >= shown) shown = 99;
    IC.Phone.render(state);
    const el = document.querySelector(`.pa-post[data-key="${to}"]`);
    if (el) el.scrollIntoView({ block: 'start' });
  }

  // Lo que tienes delante queda leído
  function look(state) {
    if (!state.patio || !isFront(state) || view !== '') return;
    const n = IC.Patio.unread(state, meOf(state));
    if (!n.n && !n.dot && state.phone.patioV !== undefined) return;
    const key = `${state.patio.n}|${n.n}|${vNow(state) >> 4}`;
    if (key === asked) return;
    asked = key;
    IC.Actions.patioRead(state);
  }

  // Con el reloj: avisa de lo que te toca y de que esto existe
  function tick(state) {
    const P = state.patio;
    if (!P || !IC.Patio.ready(state)) return;
    if (game !== state) {
      game = state;
      lastN = P.n;
      greeted = false;
    }
    if (P.n > lastN) {
      const p = P.posts.filter((x) => x.n > lastN && x.imp && !x.me).pop();
      lastN = P.n;
      if (p && !isFront(state) && state.phone.patioV !== undefined) {
        if (IC.FX) IC.FX.playSfx('click');
        IC.Phone.notifyPatio(p);
      }
    } else lastN = P.n;
    if (!greeted && state.phone.patioV === undefined && P.posts.length && !isFront(state) && !state.op && !document.querySelector('.modal-backdrop:not(.hidden)')) {
      greeted = true;
      IC.Phone.notifyPatio(null);
    }
    look(state);
  }

  function badge(state) {
    const u = state.patio ? IC.Patio.unread(state, meOf(state)) : { n: 0, dot: false };
    return u.n ? `<b>${u.n}</b>` : u.dot ? '<i class="pa-dot"></i>' : '';
  }

  const paint = () => IC.Phone.render(app.state());
  function start(id, i) {
    const s = IC.Patio.studio(app.state(), meOf(app.state())).list.find((x) => x.id === id);
    const which = s.strains.includes(draft.s) ? draft.s : s.strains[0] || '';
    const say = s.say.map((t) => t.replace(/\{st\}/g, which && IC.Market.nameOf(which))).filter((t) => t !== draft.text);
    const text = say[(i === undefined ? Math.floor(Math.random() * say.length) : i) % say.length];
    draft = { n: draft.n + 1, text, start: text, s: which };
  }

  const ACTS = {
    studio() {
      view = 'subir';
      paint();
    },
    back(id) {
      view = id;
      paint();
    },
    which(id) {
      draft.s = id;
      start(view);
      paint();
    },
    pick(id) {
      start(id);
      view = id;
      paint();
    },
    other() {
      start(view);
      paint();
    },
    more(id) {
      wide.add(id);
      paint();
    },
    older() {
      shown += PAGE;
      paint();
    },
    // El corazón se pinta al momento, también si la partida la lleva otro
    like(id, btn) {
      const state = app.state();
      const p = state.patio && state.patio.posts.find((x) => x.id === id);
      if (!p) return;
      const guest = IC.Actions.patioLike(state, id);
      app.whenDone(guest, () => {});
      if (guest && guest.pending) {
        const me = meOf(state);
        if (p.by[me]) delete p.by[me];
        else p.by[me] = 1;
      }
      if (navigator.vibrate) navigator.vibrate(12);
      paint();
    },
    note: (id) => app.whenDone(IC.Actions.patioNote(app.state(), id), (res) => app.act(res)),
    reply(id, btn) {
      btn.closest('.pa-asks').querySelectorAll('button').forEach((b) => (b.disabled = true));
      app.whenDone(IC.Actions.patioReply(app.state(), id, btn.dataset.choice), (res) => {
        if (res.ok) res = Object.assign({}, res, { message: '' }); // Lo que ha pasado se lee en la propia publicación
        app.act(res, res.win ? 'stamp' : 'click');
        paint();
      });
    },
    send() {
      if (sending) return;
      sending = true;
      const kind = view;
      app.whenDone(IC.Actions.patioShare(app.state(), kind, IC.Patio.clean(draft.text), kind === 'voz' ? draft.s : ''), (res) => {
        sending = false;
        if (res.ok) {
          view = '';
          markN = 0;
          res = Object.assign({}, res, { message: res.chips && res.chips.length ? '' : 'Publicado en El Patio' });
        }
        app.act(res, 'stamp');
        paint();
        const top = document.querySelector('#phone-screen-body [data-keep="main"]');
        if (res.ok && top) top.scrollTop = 0;
      });
    },
  };

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pa]');
      if (!btn || btn.disabled || !ACTS[btn.dataset.pa]) return;
      if (IC.FX && !/^(send|reply|note)$/.test(btn.dataset.pa)) IC.FX.playSfx('click');
      ACTS[btn.dataset.pa](btn.dataset.id || '', btn);
    });
    document.addEventListener('input', (e) => {
      if (!e.target.closest('.pa-write-in')) return;
      draft.text = e.target.value;
      const left = document.querySelector('.js-pa-left');
      if (left) left.textContent = `${120 - draft.text.length} letras`;
    });
  }

  IC.PatioUI = { init, screen, enter, tick, badge, widget, weather, poster, isFront };
})(window);
