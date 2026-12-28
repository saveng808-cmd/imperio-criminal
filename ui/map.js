// Imperio Criminal — ui/map.js
// El mapa de viajar, que se abre desde la balda: la ciudad pintada, dónde cae cada sitio, qué se cuece en él y la ruta por
// sus calles. Mientras vas de camino, tu cara recorre esa ruta. Los estilos están en map.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const dots = (n) => IC.State.dots(n);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const icon = (name) => IC.HudUI.icon(name);
  const box = () => document.getElementById('modal-map');

  // =========================================================================
  // EL CALLEJERO. Esquinas de la pintura assets/hud/ciudad_mapa.webp, en sus píxeles, y las calles que las unen
  // =========================================================================
  const W = 1288;
  const H = 703;
  const AT = {
    P0: [338, 323], P1: [306, 291], P2: [305, 238], P3: [318, 199], P5: [363, 125], E1: [362, 297], E2: [407, 276], E3: [436, 262], E4: [469, 248],
    C: [430, 313], K1: [356, 347], K2: [401, 381], S1: [451, 351], S2: [508, 315], S3: [436, 413], S4: [457, 424], T1: [480, 334], T2: [503, 369], T3: [530, 402],
    Q1: [564, 377], Q2: [517, 413], Q3: [479, 441], D1: [533, 222], D2: [578, 279], D3: [701, 317], D4: [762, 293], D5: [702, 228], D6: [634, 170], D7: [677, 207],
    D8: [727, 251], D9: [753, 277], N1: [562, 202], N2: [594, 185], R1: [612, 309], R2: [648, 317], R3: [731, 308], G1: [617, 250], G2: [650, 238], G3: [663, 222],
    PU: [806, 335], B2: [724, 373], L1: [556, 485], I1: [624, 421], I2: [667, 453], I3: [748, 409], I4: [792, 454], I5: [714, 501], I6: [642, 541], I7: [597, 506],
    I8: [761, 551], I9: [858, 415], IA: [811, 373], IB: [845, 501], J1: [720, 634], J2: [787, 587], J3: [669, 671], A0: [477, 566], A1: [525, 594], A2: [577, 584],
    A3: [553, 622], A4: [588, 657], A5: [627, 699],
  };
  const STREETS =
    'P0-P1 P1-P2 P2-P3 P3-P5 P0-E1 E1-E2 E2-E3 E3-E4 E4-D1 E2-C C-S1 P0-K1 K1-K2 K2-S1 K2-S3 S3-S4 S4-Q3 S1-T1 T1-S2 S2-D2 T1-T2 T2-T3 Q1-T3 T3-Q2 Q2-Q3 D1-D2 D1-N1 N1-N2 N2-D6 D6-D7 D7-D5 D5-D8 D8-D9 D9-D4 D2-R1 R1-R2 R2-D3 D3-R3 R3-D4 D2-G1 G1-G2 G2-G3 G3-D7 D4-PU D3-B2 B2-I3 Q1-I1 Q3-L1 L1-I7 I1-I2 I2-I3 I2-I7 I2-I5 I3-I4 I3-IA I4-I9 I4-I5 I4-IB I5-I6 I5-I8 I6-I7 I6-J1 I6-A2 A2-A1 I8-J2 J1-J2 J1-J3 J3-A5 A0-A1 A1-A3 A3-A4 A4-A5'
      .split(' ')
      .map((s) => s.split('-'));
  // Dónde está cada sitio, qué dibujo de lugares.webp le toca qué parte de él sale en la chincheta (eye) y
  // a qué altura se encuadra la foto de la ficha (high), las dos en %
  const SPOTS = {
    growshop: { at: 'P3', pic: 2, eye: 51, high: 45 },
    callejon: { at: 'K2', pic: 3, eye: 51, high: 20 },
    gimnasio: { at: 'G2', pic: 7, eye: 75, high: 35 },
    parque: { at: 'PU', pic: 5, eye: 63, high: 90 },
    piso: { at: 'I6', pic: 0, eye: 47, high: 85 },
    esquina: { at: 'J2', pic: 4, eye: 50, high: 70 },
    trastero: { at: 'A0', pic: 6, eye: 72, high: 22 },
  };
  // Los coches que se ven pasar: por dónde van y cuánto tardan
  const CARS = [
    ['A0 A1 A3 A4 A5', 13],
    ['A5 A4 A3 A1 A0', 19],
    ['P5 P3 P2 P1 P0 E1 E2 E3 E4 D1 N1 N2 D6 D7 D5 D8 D9 D4 PU', 46],
    ['D9 D8 D5 D7 D6 N2 N1 D1 D2 R1 R2 D3 R3 D4', 37],
    ['I9 I4 I5 I6 A2 A1 A0', 26],
    ['Q3 L1 I7 I2 I3 I4 IB', 29],
    ['J3 J1 J2 I8 I5 I2 I1 Q1 T3 Q2 Q3 S4 S3 K2', 45],
    ['D6 D7 D5 D8 D9 D4', 14],
  ];

  const far = (a, b) => Math.hypot(AT[a][0] - AT[b][0], AT[a][1] - AT[b][1]);
  // El camino más corto por las calles, de esquina en esquina
  function way(from, to) {
    const best = { [from]: 0 };
    const came = {};
    const open = [from];
    while (open.length) {
      open.sort((a, b) => best[a] - best[b]);
      const n = open.shift();
      if (n === to) break;
      STREETS.filter((s) => s.includes(n)).forEach((s) => {
        const m = s[0] === n ? s[1] : s[0];
        const d = best[n] + far(n, m);
        if (best[m] !== undefined && best[m] <= d) return;
        best[m] = d;
        came[m] = n;
        if (!open.includes(m)) open.push(m);
      });
    }
    const list = [to];
    while (list[0] !== from && came[list[0]]) list.unshift(came[list[0]]);
    return list;
  }
  // La comisaría no sale en el mapa, pero de allí también se sale: por el muelle
  const nodeOf = (id) => (SPOTS[id] ? SPOTS[id].at : 'Q1');
  const route = (a, b) => (nodeOf(a) === nodeOf(b) ? [] : way(nodeOf(a), nodeOf(b)));
  const line = (nodes) => `M${nodes.map((n) => AT[n].join(' ')).join('L')}`;
  const left = (n) => `${((AT[n][0] / W) * 100).toFixed(2)}%`;
  const top = (n) => `${((AT[n][1] / H) * 100).toFixed(2)}%`;

  // =========================================================================
  // LO QUE HAY EN CADA SITIO
  // =========================================================================
  const nameOf = (state, id) => (state.era > 0 && id === 'piso' ? IC.Rooms.hqName(state) : IC.Barrio.placeName(id));
  const picOf = (state, id) => (state.era > 0 && id === 'piso' ? 1 : SPOTS[id].pic);
  const art = (state, id) => `--c:${picOf(state, id) % 2};--r:${Math.floor(picOf(state, id) / 2)};--e:${state.era > 0 && id === 'piso' ? 52 : SPOTS[id].eye};--y:${state.era > 0 && id === 'piso' ? 45 : SPOTS[id].high}%`;
  const hereId = (state) => (state.street && state.street.location) || 'piso';
  const meets = (state, id) =>
    state.phone.messages
      .filter((m) => m.kind === 'client_order' && m.status === 'accepted' && (!id || m.locationId === id))
      .sort((a, b) => (a.meetAtV || 0) - (b.meetAtV || 0));
  const face = (id, name, size) => IC.Portraits.renderPortrait(id, { size, name });
  // Lo mismo que te recomienda la línea «Ahora», si es ir a alguna parte
  function hint(state) {
    const n = state.era === 0 ? IC.HomeUI.next(state) : null;
    if ((state.tutorialStep || 0) === 0) return { id: 'trastero', text: 'El Tuerto te espera para fiarte tus primeros 5 g' };
    return n && n.action === 'travel-loc' && SPOTS[n.id] ? { id: n.id, text: n.text } : null;
  }

  function meetFact(state, m, eta) {
    const at = m.meetAtV || vNow(state);
    const till = m.expiresAtV || at + 60;
    const here = eta === null;
    const v = here ? vNow(state) : eta;
    const spare = at - v;
    const text = here
      ? spare > 0 ? `Llega a las ${hm(at)}` : `Está aquí, hasta las ${hm(till)}`
      : v > till ? `Se va a las ${hm(till)} y no llegas`
      : spare > 0 ? `A las ${hm(at)}. Llegas ${spare} min antes`
      : `A las ${hm(at)}. Espera hasta las ${hm(till)}`;
    return { art: face(m.contactId || m.sender, m.sender, 38), text: `<b>${esc(m.sender)}</b> ${text}`, tone: !here && v > till ? 'bad' : 'meet', after: IC.PoliceUI.meetWarn(state, m) };
  }

  function facts(state, id) {
    const v = vNow(state);
    const here = hereId(state) === id;
    const eta = here ? null : v + IC.Actions.getTravelCostMins(state);
    const all = [];
    const add = (pic, text, tone) => all.push({ art: icon(pic), text, tone });
    const h = hint(state);
    const dates = meets(state, id);
    if (h && h.id === id && !here && !dates.length) add('corona', esc(h.text), 'gold');
    dates.forEach((m) => all.push(meetFact(state, m, eta)));

    // Las bolsas de tus citas: qué te espera en casa y para qué te falta hierba
    if (id === 'piso' || id === 'trastero')
      meets(state)
        .map((m) => [m, IC.Stash.statusOf(state, m)])
        .filter(([, b]) => b && (id === 'piso' ? b.how === 'casa' || b.how === 'espera' : b.how === 'nada'))
        .slice(0, 2)
        .forEach(([m, b]) => {
          const who = `<b>${esc(m.sender)}</b>`;
          add('chivato', b.how === 'espera' ? `Recoge la bolsa de ${who}, que ya está hecha` : b.how === 'casa' ? `Prepara aquí la bolsa de ${who}` : `No te queda hierba para la cita con ${who}`, 'meet');
        });

    // Misiones que piden ir hasta allí
    IC.Quests.all(state)
      .filter((q) => q.st === 'on' && q.step && q.step.act && q.step.act.away === id && !(h && h.text === q.step.task))
      .forEach((q) => add('corona', esc(q.step.task), 'gold'));

    if (IC.Barrio.ZONES.includes(id) && state.barrio && (state.tutorialStep || 0) >= 3) {
      const o = IC.Barrio.occasion(state, id);
      if (o) add('gente', `<b>${esc(cap(o.text))}</b> hasta las ${hm(o.toV)}. Buen sitio para vender`, 'good');
      IC.Barrio.today(state)
        .filter((x) => x.zone === id && x.fromV > v)
        .forEach((x) => add('gente', `<b>${esc(cap(x.text))}</b> de ${hm(x.fromV)} a ${hm(x.toV)}`));
      const r = state.barrio.rivals[id];
      if (r) add('sombrero', `<b>${esc(IC.BarrioData.PEOPLE[r.who] || 'Alguien')}</b> ${r.share ? 'vende a tu lado' : 'vende en tu sitio'} hasta las ${hm(r.untilV)}`, r.share ? '' : 'bad');
    }

    const n = (state.tutorialStep || 0) < 3 ? null : IC.Police.notebook(state).find((x) => x.zone === id);
    if (n) {
      const times = n.times.filter((t) => !t.now).map((t) => `${t.from} a ${t.to}`);
      const on = n.times.find((t) => t.now);
      if (n.now) add('sirena_on', `<b>Hay patrulla</b>${on ? ` hasta las ${on.to}` : ' ahora mismo'}`, 'bad');
      if (times.length) add('placa', `Patrullas: ${times.join(', ')}${n.hidden > 0 ? ` y ${n.hidden} más sin apuntar` : ''}`);
      else if (n.hidden > 0 && !n.now) add('placa', n.hidden === 1 ? 'Pasa una patrulla al día, aún no sabes a qué hora' : `Pasan ${n.hidden} patrullas al día, aún no sabes a qué hora`);
    }

    // Tu gente y los demás jugadores
    const crew = state.era > 0 && IC.Live.PLACES.includes(id) ? IC.Live.peopleAt(state, id) : [];
    if (crew.length) all.push({ art: face(crew[0].h.face || crew[0].h.id, crew[0].h.name, 38), text: `<b>${esc(IC.Tell.listing(crew.map((x) => x.h.name.split(' ')[0])))}</b> ${crew.length > 1 ? 'están' : 'está'} vendiendo aquí`, tone: crew[0].asks ? 'gold' : '' });
    const view = IC.Coop.getPresence(state);
    const mates = view ? view.players.filter((p) => !p.you && p.at === id && !p.go) : [];
    if (mates.length) all.push({ art: IC.MatesUI.portrait(mates[0].face, 38), text: `<b>${esc(IC.Tell.listing(mates.map((p) => p.name)))}</b> ${mates.length > 1 ? 'están' : 'está'} aquí`, tone: 'good' });

    if (id === 'piso' && (state.tutorialStep || 0) >= 3) {
      IC.Rooms.seen(state)
        .map((plot) => [plot, IC.GardenUI.status(state, plot)])
        .filter(([, s]) => s.rank >= 5)
        .sort((a, b) => b[1].rank - a[1].rank)
        .slice(0, 3)
        .forEach(([plot, s]) => add('maceta', `<b>${esc(IC.Rooms.label(state, plot))}:</b> ${esc(s.text.charAt(0).toLowerCase() + s.text.slice(1))}`, s.rank >= 7 ? 'bad' : ''));
    }
    if (id === 'gimnasio' && !doable(id, v).some((a) => a.on)) add('candado', `Cerrado hasta las ${doable(id, v)[0].open[0]}:00`, 'bad');
    if (id === 'trastero')
      Object.keys(state.street.employers || {})
        .filter((k) => state.street.employers[k].debt > 0)
        .forEach((k) => add('fajo', `Le debes <b>${dots(Math.round(state.street.employers[k].debt))} €</b> a ${esc((IC.Catalog.STREET_EMPLOYERS[k] || { dealerName: 'un proveedor' }).dealerName)}`));
    return all;
  }

  // Lo que se puede hacer allí, con su horario si ahora está cerrado
  function doable(id, v) {
    const min = v % 1440;
    return Object.values(IC.Skills.ACTS)
      .filter((a) => a.place === id && a.open)
      .map((a) => ({ name: a.name, open: a.open, on: [min, min + 1440].some((m) => m >= a.open[0] * 60 && m < a.open[1] * 60) }));
  }
  const todo = (id, v) =>
    doable(id, v)
      .map((a) => `<li class="${a.on ? '' : 'off'}">${esc(a.name)}${a.on ? '' : ` <small>desde las ${a.open[0]}:00</small>`}</li>`)
      .join('');

  // =========================================================================
  // PINTARLO
  // =========================================================================
  let open = false;
  let pick = ''; // El sitio que estás mirando
  let trip = null; // { key, from, to, ms }: el viaje que se está viendo
  let shut = ''; // El viaje que has preferido no ver
  let bye = 0;
  const strolling = new WeakSet(); // Las caras de los demás que ya van andando

  function pin(state, id) {
    const n = meets(state, id).length;
    const here = !trip && hereId(state) === id;
    const h = hint(state);
    const debt = id === 'trastero' && Object.values(state.street.employers || {}).some((r) => r.debt > 0);
    const mark = n > 0 ? n : h && h.id === id && !here ? '!' : debt ? '€' : '';
    const name = nameOf(state, id);
    const cls = [here && 'here', pick === id && 'on', n > 0 && 'meet'].filter(Boolean).join(' ');
    return `<button class="mp-pin ${cls}" style="left:${left(SPOTS[id].at)};top:${top(SPOTS[id].at)}" data-action="map-pick" data-id="${id}" aria-pressed="${pick === id}" aria-label="${esc(name)}${here ? ', estás aquí' : ''}${n > 0 ? `, ${n} ${n > 1 ? 'citas' : 'cita'}` : ''}">
        <span class="mp-pic" style="${art(state, id)}">${IC.PoliceUI.pinBadge(state, id)}${IC.BarrioUI.pinBadge(state, id)}${IC.MatesUI.pinBadge(state, id)}${IC.LiveUI.pinBadge(state, id)}${mark !== '' ? `<b class="mp-n">${mark}</b>` : ''}</span>
        <span class="mp-name">${esc(name)}</span>
      </button>`;
  }

  const cars = CARS.map(
    ([path, secs], i) => `<g><path class="beam" d="M6 -2L20 -7V7L6 2Z"/><rect x="-7" y="-3.500" width="14" height="7" rx="2.500"/><path class="front" d="M5.500 -2v.1M5.500 2v.1"/><path class="back" d="M-6 -2v.1M-6 2v.1"/><animateMotion dur="${secs}s" begin="-${(i * 5.3).toFixed(1)}s" repeatCount="indefinite" rotate="auto" path="${line(path.split(' '))}"/></g>`
  ).join('');

  // Los demás jugadores que van de un sitio a otro
  const walkers = (state) => {
    const view = IC.Coop.getPresence(state);
    return view ? view.players.filter((p) => !p.you && p.go && p.at !== p.go) : [];
  };
  const mate = (p) =>
    `<span class="mp-you go mate" data-key="mate-${esc(p.id)}-${esc(p.at)}-${esc(p.go)}" data-from="${esc(p.at)}" data-to="${esc(p.go)}" style="left:${left(nodeOf(p.at))};top:${top(nodeOf(p.at))}" aria-hidden="true">${IC.MatesUI.portrait(p.face, 40)}<b>${esc(p.name)}</b></span>`;

  // La ciudad, con su cartel. En el móvil es más ancha que la pantalla y se arrastra
  function city(state) {
    const from = trip ? trip.from : hereId(state);
    const to = trip ? trip.to : pick;
    const r = route(from, to);
    const f = IC.Fest.on(state, vNow(state));
    const spot = nodeOf(from);
    return `
      <div class="mp-view" data-key="view">
      <div class="mp-map" data-key="city" data-fest="${f ? f.id : ''}">
        <div class="mp-city" style="--light:${IC.HudUI.skyAt((vNow(state) % 1440) / 60).light}">
          <img src="assets/hud/ciudad_mapa.webp" alt="" draggable="false" />
          <svg class="mp-ink" viewBox="0 0 ${W} ${H}" aria-hidden="true"><g class="mp-cars">${cars}</g>${r.length ? `<path class="mp-way" d="${line(r)}"/><path class="mp-dash" d="${line(r)}"/>` : ''}</svg>
          <i class="mp-rain" aria-hidden="true"></i>
          ${Object.keys(SPOTS).map((id) => pin(state, id)).join('')}
          ${walkers(state).map(mate).join('')}
          <span class="mp-you ${trip ? 'go' : ''}" data-key="you" style="left:${left(spot)};top:${top(spot)}" aria-hidden="true"><span class="boss-avatar">${IC.FaceUI.mine(state, 44)}</span></span>
        </div>
      </div>
      <h2 class="mp-title">${trip ? `Hacia ${esc(nameOf(state, trip.to))}` : '¿Adónde vas?'}</h2>
      ${icon('brujula')}
      </div>`;
  }

  function sheet(state) {
    const id = pick;
    const loc = IC.Catalog.STREET_LOCATIONS[id];
    const list = facts(state, id);
    const acts = todo(id, vNow(state));
    const others = meets(state).filter((m) => m.locationId !== id);
    const more = `${IC.BarrioUI.mapNotes(state)}${IC.PoliceUI.mapNotes(state)}`;
    return `
      <div class="mp-sheet" data-key="sheet-${id}">
        <div class="mp-photo"><i style="${art(state, id)}"></i><h3 id="map-title">${esc(nameOf(state, id))}</h3></div>
        <p class="mp-desc">${esc(state.era > 0 && id === 'piso' ? 'Tu local: tus plantas, tu almacén y tu gente.' : loc.desc.replace(/ \([^)]*\)/g, ''))}</p>
        ${list.length ? `<ul class="mp-facts">${list.map((f) => `<li class="${f.tone || ''}">${f.art}<p>${f.text}</p></li>${f.after ? `<li class="mp-warn">${f.after}</li>` : ''}`).join('')}</ul>` : ''}
        ${acts ? `<ul class="mp-todo">${acts}</ul>` : ''}
        ${others.length ? `<h4>También te esperan</h4><div class="mp-dates">${others.map((m) => `<button data-action="map-pick" data-id="${m.locationId}" data-key="${m.id}">${face(m.contactId || m.sender, m.sender, 34)}<span><b>${esc(m.sender)}</b><small>${hm(m.meetAtV || vNow(state))}, ${esc(nameOf(state, m.locationId))}</small></span></button>`).join('')}</div>` : ''}
        ${more ? `<div class="mp-more">${more}</div>` : ''}
      </div>`;
  }

  function foot(state) {
    const id = pick;
    const v = vNow(state);
    const go = trip || state.street.travelingTo;
    if (go) {
      const mins = state.street.travelingTo ? state.street.travelingTo.virtualMinutesCost : 0;
      return `<div class="mp-foot going" data-key="foot">${icon('zapatilla')}<p><b>De camino</b><small>${mins ? `Llegas a las ${hm(v + mins)}` : 'Ya estás llegando'}</small></p><span class="mp-bar"><i></i></span></div>`;
    }
    if (hereId(state) === id) return '<div class="mp-foot" data-key="foot"><p><b>Estás aquí</b><small>Toca otro sitio para ver cómo llegar</small></p><button class="mp-go calm" data-action="close-map">Cerrar</button></div>';
    const mins = IC.Actions.getTravelCostMins(state);
    const cost = IC.Actions.getTravelEnergyCost(state, id);
    const stuck = IC.Police.blocked(state);
    const tired = cost > state.energy;
    const lack = Math.ceil(cost - state.energy);
    const note = stuck ? stuck : tired ? `Te ${lack > 1 ? 'faltan' : 'falta'} ${lack} de energía. ${hereId(state) === 'piso' ? 'Descansa un rato' : 'Volver a casa no gasta'}` : '';
    return `
      <div class="mp-foot" data-key="foot">
        ${
          note
            ? `<p class="bad"><small>${esc(note)}</small></p>`
            : `<span class="mp-cost">${icon('reloj')}<span><b>${mins} min</b><small>a las ${hm(v + mins)}</small></span></span><span class="mp-cost">${icon('rayo')}<span><b>${cost > 0 ? cost : 'Gratis'}</b><small>${cost > 0 ? 'de energía' : 'no cansa'}</small></span></span>`
        }
        <button class="mp-go" data-action="travel-loc" data-id="${id}" ${note ? 'disabled' : ''}>${icon('zapatilla')}<span>Ir</span></button>
      </div>`;
  }

  const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  function paint(state) {
    IC.Paint.into(
      box(),
      `<div class="mp-box ${trip ? 'going' : ''}" data-key="box">
        ${city(state)}
        <button class="mp-x" data-action="close-map" title="Cerrar el mapa" aria-label="Cerrar el mapa">${CROSS}</button>
        ${sheet(state)}${foot(state)}
      </div>`,
      true
    );
    box()
      .querySelectorAll('.mp-you.mate')
      .forEach((el) => {
        if (strolling.has(el)) return;
        strolling.add(el);
        stroll(el, el.dataset.from, el.dataset.to, 2100 / (state.timeScale || 1));
      });
    // En pausa, los coches también se quedan quietos
    const svg = box().querySelector('.mp-ink');
    if (svg.pauseAnimations) svg[document.body.classList.contains('time-paused') ? 'pauseAnimations' : 'unpauseAnimations']();
  }

  // Donde la ciudad no cabe a lo ancho, sola se pone donde haga falta
  let seen = null;
  function centre(state, smooth) {
    seen = state;
    const view = box().querySelector('.mp-map');
    const wide = view.scrollWidth;
    const xs = [hereId(state), pick].filter((id) => SPOTS[id]).map((id) => (AT[SPOTS[id].at][0] / W) * wide);
    // Lo normal es que quepan todos los sitios; si no, manda el camino
    const all = Object.keys(SPOTS).map((id) => (AT[SPOTS[id].at][0] / W) * wide);
    const list = Math.max(...all) - Math.min(...all) + 90 <= view.clientWidth ? all : xs;
    const x = (Math.max(...list) + Math.min(...list)) / 2 - view.clientWidth / 2;
    view.scrollTo({ left: x, behavior: smooth ? 'smooth' : 'auto' });
  }

  // =========================================================================
  // IR DE CAMINO: tu cara recorre las calles
  // =========================================================================
  function stroll(el, from, to, ms) {
    const r = route(from, to);
    if (!el.animate || r.length < 2) return null;
    const steps = [0];
    for (let i = 1; i < r.length; i++) steps.push(steps[i - 1] + far(r[i - 1], r[i]));
    const total = steps[steps.length - 1];
    return el.animate(
      r.map((n, i) => ({ left: left(n), top: top(n), offset: steps[i] / total })),
      { duration: ms, fill: 'forwards', easing: 'cubic-bezier(0.4, 0.1, 0.5, 1)' }
    );
  }
  function walk() {
    if (trip.on) return;
    trip.on = true;
    trip.anim = stroll(box().querySelector('.mp-you:not(.mate)'), trip.from, trip.to, trip.ms);
  }

  function start(state, key) {
    const go = state.street.travelingTo;
    clearTimeout(bye);
    // El viaje dura dos segundos de juego: con el reloj a otra marcha, más o menos
    const still = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    trip = { key, from: hereId(state), to: go.locationId, ms: still ? 1 : 1900 / (state.timeScale || 1) };
    pick = trip.to;
    show();
    paint(state);
    centre(state, true);
    walk();
  }

  // =========================================================================
  // ABRIR, CERRAR Y PONERLO AL DÍA
  // =========================================================================
  function show() {
    open = true;
    box().classList.remove('hidden');
    document.body.classList.add('map-open');
  }
  function openMap(state, id) {
    clearTimeout(bye);
    const h = hint(state);
    const first = meets(state)[0];
    const cur = hereId(state);
    pick = SPOTS[id] ? id : h ? h.id : first ? first.locationId : SPOTS[cur] ? cur : 'piso';
    show();
    paint(state);
    centre(state, false);
  }
  function close() {
    if (!open) return false;
    clearTimeout(bye);
    if (trip) shut = trip.key;
    if (trip && trip.anim) trip.anim.cancel();
    trip = null;
    open = false;
    box().classList.add('hidden');
    document.body.classList.remove('map-open');
    return true;
  }
  function choose(state, id) {
    if (!open || trip || !SPOTS[id]) return;
    pick = id;
    paint(state);
    centre(state, true);
    const s = box().querySelector('.mp-sheet');
    if (s) s.scrollTop = 0;
  }
  function refresh(state) {
    const go = state.street && state.street.travelingTo;
    const key = go ? `${go.startedAt}|${go.locationId}` : '';
    if (go && SPOTS[go.locationId] && key !== shut && (!trip || trip.key !== key)) {
      start(state, key);
      return;
    }
    if (!go && trip) {
      // Has llegado: si aún ibas por la calle aprietas el paso, y el mapa se pliega solo
      trip.key = '';
      if (!trip.end) {
        trip.end = true;
        const left = trip.anim ? Math.max(0, trip.ms - (trip.anim.currentTime || 0)) : 0;
        if (left > 260) trip.anim.playbackRate = left / 260;
        bye = setTimeout(close, Math.min(left, 260) + 180);
      }
      return;
    }
    if (open) paint(state);
  }

  global.addEventListener('resize', () => open && seen && centre(seen, false));

  IC.MapUI = { open: openMap, close, pick: choose, refresh, isOpen: () => open, going: () => !!trip, route, facts, SPOTS, AT, STREETS };
})(window);
