// Imperio Criminal — ui/police.js
// Lo que se ve de la policía: la ventana que avisa de que viene una patrulla, la patrulla en la escena y en el pase,
// las horas apuntadas en el mapa del móvil y la ventana del control. Las reglas están en core/police.js y los estilos en police.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const weight = (g) => IC.State.formatWeight(g);
  const pct = (n) => `${Math.round(n * 100)}%`;
  const placeName = (id) => IC.Catalog.STREET_LOCATIONS[id].name.split(' /')[0];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const isStreet = (id) => !!IC.Police.BEATS[id];

  const CAR = '<svg class="pl-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16.500v-4l2.200-1L7.500 8h8l3 3.500 2.500 1v4zM7.500 11.500h10"/><circle cx="7.500" cy="17" r="1.800"/><circle cx="16.500" cy="17" r="1.800"/><path d="M10 5.500h3.500M11.700 5.500V8"/></svg>';
  const BAG = '<svg class="sk-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8.500V7a5 5 0 0 1 10 0v1.500M5 8.500h14V20H5zM8.500 13h7v3.500h-7z"/></svg>';
  const HANDS = '<svg class="sk-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21v-6l-1.500-4V5M19 21v-6l1.500-4V5M9 21v-4.500h6V21"/><circle cx="12" cy="8" r="3.500"/></svg>';

  // --- EN LA ESCENA ---
  // Dos huecos que se rellenan solos con el reloj (refresh), sin repintar la escena entera
  function sceneLayer(state) {
    return isStreet(state.street.location) ? `<div class="pl-scene" data-zone="${state.street.location}">${layerHtml(state)}</div>` : '';
  }
  function bar(state) {
    return isStreet(state.street.location) ? `<div class="pl-bar-host">${barHtml(state)}</div>` : '';
  }

  const phaseOf = (s) => (!s ? '' : s.here ? 'here' : 'coming');
  // Las luces y, si ya ha llegado, el coche con su valla. También se usa dentro del pase
  const layer = (phase) => (phase ? `<div class="pl-lights ${phase}"></div>${phase === 'here' ? '<div class="pl-control"></div>' : ''}` : '');
  const layerHtml = (state) => layer(phaseOf(IC.Police.sight(state)));

  // --- EL AVISO, EN SU VENTANA ---
  // Va por encima de todo, estés donde estés. Con el reloj solo cambian los números: los botones son siempre los mismos
  const alertBox = () => document.getElementById('patrol-alert');
  const alertOpen = () => !alertBox().classList.contains('hidden');
  let stayed = ''; // La ronda en la que ya has dicho que te quedas
  let byeAt = 0; // Te han mirado y se van: lo cuenta un momento y se cierra solo

  // ¿Hay algo que decidir? La primera patrulla de todas no te para, pero así aprendes qué puedes hacer
  const asks = (s) => !!s && s.grams > 0 && !s.hidden && !s.done && !s.bribed && !s.training && (s.chance > 0 || s.first);
  // Si ya tienes delante una ventana que lo ocupa todo, espera
  const busy = () =>
    !!d || IC.Deal.isOpen() || IC.JobsUI.isOpen() || IC.RoadUI.isOpen() || IC.ClimbUI.isOpen() || IC.TrainUI.isOpen() || document.body.classList.contains('in-menu') || !document.getElementById('modal-event').classList.contains('hidden');

  function alertHtml(state, s) {
    const art = '<div class="pl-alert-art"><div class="stop-flash"></div></div>';
    if (!asks(s)) {
      return `${art}
        <div class="pl-alert-say"><strong id="pl-alert-title">De esta te libras</strong><p id="pl-alert-text">Te han mirado y han seguido a lo suyo. Se van a las ${hm(s.until)}.</p></div>
        <div class="pl-alert-acts"><button class="btn btn-secondary" data-action="patrol-stay">Vale</button></div>`;
    }
    const mins = Math.max(0, (s.here ? s.lookAt : s.from) - Math.floor(state.worldMinutes));
    const when = !s.here ? `Llega en ${mins} min` : mins > 0 ? `En ${mins} min se fijan en ti` : 'Se están fijando en ti';
    const tired = state.energy < IC.Police.HIDE_ENERGY;
    return `${art}
      <div class="pl-alert-say">
        <strong id="pl-alert-title">${s.here ? 'Patrulla delante' : 'Viene una patrulla'}</strong>
        <p id="pl-alert-text">${when} y llevas ${weight(s.grams)} encima.</p>
        <i class="pl-time"><b style="width:${pct(Math.min(1, mins / (s.here ? IC.Police.GRACE : IC.Police.COMING)))}"></b></i>
      </div>
      <div class="pl-alert-acts">
        <button class="btn btn-amber" data-action="hide-bag" ${tired ? 'disabled' : ''}>Esconder la bolsa<small>${tired ? 'necesitas' : 'gasta'} ${IC.Police.HIDE_ENERGY} de energía</small></button>
        <button class="btn btn-secondary" data-action="travel-loc" data-id="piso">Largarme a casa<small>${IC.Coop.getPresence(state) ? 'llegas enseguida' : `${IC.Actions.getTravelCostMins(state)} min de camino`}</small></button>
        <button class="btn btn-secondary" data-action="patrol-stay">Quedarme<small>${s.chance > 0 ? `${pct(s.chance)} de que te paren` : 'hoy aún no te conocen'}</small></button>
      </div>`;
  }

  function showAlert(on) {
    const box = alertBox();
    if (on && !alertOpen()) {
      box.style.top = `${Math.round(Math.max(0, document.getElementById('topbar').getBoundingClientRect().bottom) + 8)}px`; // Justo debajo de la barra
      // Recién salida aún no se puede tocar: si ibas a pulsar algo que ha quedado debajo, el toque llega a donde querías
      box.classList.add('fresh');
      setTimeout(() => box.classList.remove('fresh'), 450);
    }
    box.classList.toggle('hidden', !on);
    if (!on) byeAt = 0;
  }

  function refreshAlert(state) {
    const s = busy() ? null : IC.Police.sight(state);
    let on = false;
    if (asks(s)) on = state.street.watch.key !== stayed;
    else if (s && s.here && s.done && s.grams > 0 && !s.hidden && alertOpen()) {
      // Te han mirado sin que hayas dicho nada. Si se cerrase de golpe, el clic iría a lo que haya debajo
      if (!byeAt) byeAt = Date.now() + 4000;
      on = Date.now() < byeAt;
    }
    if (on) IC.Paint.into(alertBox(), alertHtml(state, s));
    showAlert(on);
  }

  // «Quedarme»: en esta ronda ya no pregunta más. Lo que queda por saber sigue en la escena
  function stay(state) {
    if (!alertOpen()) return false;
    stayed = state.street.watch ? state.street.watch.key : '';
    showAlert(false);
    fill('.pl-bar-host', barHtml(state));
    return true;
  }

  function barHtml(state) {
    if (alertOpen()) return ''; // Ya lo cuenta la ventana
    const s = IC.Police.sight(state);
    const st = state.street;
    if (!s) {
      const next = st.travelingTo || state.policeStop ? null : IC.Police.nextKnown(state, st.location);
      return next ? `<p class="pl-next">${CAR}La patrulla pasa a las ${hm(next.startV)}</p>` : '';
    }
    const atRisk = s.chance > 0;
    const risk = pct(s.chance);
    const why = s.bribed
      ? 'Son de los tuyos: no te van a parar.'
      : s.grams <= 0
      ? 'No llevas nada encima. Que miren lo que quieran.'
      : s.training
      ? 'Estás a lo tuyo. Ni se fijan en ti.'
      : s.done && !atRisk
      ? 'Te han mirado y han seguido a lo suyo.'
      : !atRisk
      ? 'Hoy no parece que vayan a por ti.'
      : s.hidden
      ? `La bolsa está escondida. ${risk} de que te paren igualmente.`
      : `Llevas ${weight(s.grams)}. ${risk} de que te paren si te quedas.`;
    const acts =
      atRisk || (s.grams > 0 && !s.hidden && !s.done && !s.bribed && !s.training)
        ? `<div class="pl-acts">${s.hidden ? '' : `<button class="btn btn-amber" data-action="hide-bag" ${state.energy < IC.Police.HIDE_ENERGY ? 'disabled' : ''}>Esconder la bolsa <small>-${IC.Police.HIDE_ENERGY} energía</small></button>`}<button class="btn btn-secondary" data-action="travel-loc" data-id="piso">Largarme a casa</button></div>`
        : '';
    return `
      <div class="pl-bar ${phaseOf(s)}" role="status">
        ${CAR}
        <div><strong>${s.here ? `Patrulla delante, se va a las ${hm(s.until)}` : `Viene una patrulla: llega en ${s.left} min`}</strong><p>${why}</p></div>
        ${acts}
      </div>`;
  }

  function fill(sel, html) {
    const el = document.querySelector(sel);
    if (el) IC.Paint.into(el, html);
  }

  // --- EN EL MAPA DEL MÓVIL ---
  function pinBadge(state, zone) {
    if (!isStreet(zone)) return '';
    const s = IC.Police.notebook(state).find((n) => n.zone === zone);
    const seen = state.street.location === zone && IC.Police.sight(state);
    return s.now || seen ? `<i class="pl-pin" title="Ahora mismo hay patrulla">${CAR}</i>` : '';
  }

  function mapNotes(state) {
    if ((state.tutorialStep || 0) < 3) return '';
    const rows = IC.Police.notebook(state)
      .map((n) => {
        const times = n.times.map((t) => `<span class="${t.now ? 'now' : ''}">${t.from} a ${t.to}</span>`).join('');
        const rest = n.hidden > 0 ? `<em>${n.times.length ? `y ${n.hidden} más sin apuntar` : n.hidden === 1 ? 'Pasa una vez al día, aún no sabes cuándo' : `Pasa ${n.hidden} veces al día, aún no sabes cuándo`}</em>` : '';
        return `<li><strong>${esc(placeName(n.zone))}</strong><div>${times}${rest}</div></li>`;
      })
      .join('');
    const on = !!state.street.light;
    return `
      <button class="pl-light ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-action="set-light" data-on="${on ? '' : '1'}"><span><strong>Salir con lo justo</strong><small>${on ? 'Solo coges los chivatos de tus citas. Los demás se quedan en casa' : 'Ahora sales de casa con todos los chivatos que tengas hechos'}</small></span><i></i></button>
      <h3 class="ph-group">Patrullas</h3>
      <ul class="pl-notes">${rows}</ul>
      <p class="ph-empty small">Se apuntan solas cuando las ves. También hablando con los vecinos o repasando la libreta. Los turnos cambian cada semana.</p>`;
  }

  // Aviso en una cita: a esa hora pasa la patrulla
  function meetWarn(state, m) {
    if (state.worldMinutes >= (m.meetAtV || 0) + 5) return '';
    const r = IC.Police.clash(state, m.locationId, m.meetAtV || 0);
    if (!r) return '';
    const at = IC.Chat.moveTo(state, m);
    return `<div class="pl-clash">${CAR}<span>${r.startV > m.meetAtV ? `La patrulla llega a las ${hm(r.startV)}` : 'A esa hora hay patrulla'}, hasta las ${hm(r.endV)}</span>${at ? `<button data-action="move-meet" data-id="${m.id}">Pedirle quedar a las ${hm(at)}</button>` : ''}</div>`;
  }

  // --- EL CONTROL ---
  let d = null; // { state, onDone, busy, over }
  const $ = (sel) => document.querySelector(`#modal-stop ${sel}`);

  const CAP = `<svg class="stop-cap" viewBox="0 0 250 110" aria-hidden="true">
    <defs><linearGradient id="cap-a" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#3a4a68"/><stop offset="0.5" stop-color="#1d2536"/><stop offset="1" stop-color="#0c1019"/></linearGradient></defs>
    <path d="M28 52C22 22 70 6 126 5c58-1 104 17 97 46-3 11-14 19-24 24H54c-12-5-23-12-26-23z" fill="url(#cap-a)" stroke="#07090d" stroke-width="5" stroke-linejoin="round"/>
    <path d="M40 40c20-20 58-26 92-26" fill="none" stroke="#6d83ad" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
    <path d="M50 70c48-9 104-9 152 0l-2 17c-48-9-100-9-148 0z" fill="#10141d" stroke="#07090d" stroke-width="4.500" stroke-linejoin="round"/>
    <path d="M55 74c46-7 98-7 142 0" fill="none" stroke="#c9a24a" stroke-width="3"/>
    <path d="M52 86c46-10 102-10 148 0-14 20-44 22-74 22s-60-3-74-22z" fill="#0b0d12" stroke="#07090d" stroke-width="4.500" stroke-linejoin="round"/>
    <path d="M74 92c30-7 70-7 98-1" fill="none" stroke="#56627c" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
    <path d="M126 30l6 12 13 2-9 10 2 13-12-6-12 6 2-13-9-10 13-2z" fill="#d6ad4f" stroke="#07090d" stroke-width="3.500" stroke-linejoin="round"/>
  </svg>`;

  const HELLO = {
    sting: ['Sorpresa. Mis compañeros llevan un rato mirando. Las manos donde las vea.', 'De paisano, sí. Pasa hasta en las mejores aceras.'],
    busted: ['Quietos los dos. ¿Qué os estabais pasando?', 'Muy bonito. Las manos donde las vea.'],
    hidden: ['¿Esperas a alguien? Llevas un buen rato aquí parado.', 'Documentación. ¿Vives por aquí?'],
    known: ['Hombre, tú otra vez. ¿Qué llevas hoy?', 'Tu cara me suena. Y no de nada bueno.'],
    plain: ['Buenas. Documentación, por favor.', 'Un momento. ¿Qué llevas en la mochila?', '¿A dónde vas con tanta prisa?'],
  };
  const BYE = {
    talk: ['Venga, circula. Y abrígate.', 'Que no te vuelva a ver parado aquí.'],
    run: ['¡Alto! ¡Alto he dicho!', 'Déjalo. Ya caerá.'],
    car: ['Central, se nos ha ido. Coche oscuro, sin luces.'],
    toss: ['Limpio. Por hoy.', 'Nada. Puedes irte.'],
    search: ['Nada. Circula.', 'Pues no llevas nada. Buenas noches.'],
    fined: ['Firma aquí. Y que no te vuelva a ver.', 'Esto se queda con nosotros. La multa, contigo.'],
    jail: ['Al coche. Ya hablaremos mañana.', 'Date la vuelta. Las manos atrás.'],
  };
  const TITLES = { talk: 'Se lo han creído', run: 'Los has perdido', car: 'Los has despistado', toss: 'No han visto nada', search: 'Limpio' };

  function say(text, face) {
    const cop = $('.stop-cop');
    const b = $('.deal-bubble');
    b.textContent = text;
    b.classList.remove('in');
    void b.offsetWidth;
    b.classList.add('in');
    if (IC.FX && IC.FX.triggerSpriteTalk) IC.FX.triggerSpriteTalk(cop.querySelector('.npc-sprite-frame'), d.officer.id, text, d.officer.name);
    if (face) cop.dataset.mood = face;
  }

  const iconOf = (o) => (o.stat ? IC.SkillsUI.icon(o.stat) : HANDS);
  function optionHtml(o) {
    const stat = o.stat ? IC.Catalog.STATS_META[o.stat].name.split(' /')[0] : '';
    if (o.why) return `<button class="stop-opt" disabled>${iconOf(o)}<span><strong>${esc(o.label)}</strong><small>${esc(o.why)}</small></span></button>`;
    const tone = o.sure ? 'sure' : o.chance >= 0.6 ? 'good' : o.chance >= 0.38 ? 'mid' : 'low';
    return `
      <button class="stop-opt ${tone}" data-stop="${o.id}">
        ${iconOf(o)}
        <span><strong>${esc(o.label)}</strong><small>${esc(o.good)}</small>${o.bad ? `<small class="${o.jail ? 'jail' : 'bad'}">${esc(o.bad)}</small>` : ''}</span>
        ${o.sure ? '' : `<b style="--p:${pct(o.chance)}">${pct(o.chance)}<em>${esc(stat)} ${o.lvl}</em><i></i></b>`}
      </button>`;
  }

  function open(state, onDone) {
    const s = IC.Police.view(state);
    if (!s) return;
    const first = s.sting ? 'sting' : s.busted ? 'busted' : s.hidden ? 'hidden' : s.record > 0 ? 'known' : 'plain';
    d = { state, onDone, busy: false, over: false, officer: s.officer };
    const root = document.getElementById('modal-stop');
    root.innerHTML = `
      <div class="deal-box stop-box">
        <section class="deal-street stop-street">
          <div class="stop-flash"></div>
          <div class="stop-cop">${IC.Portraits.renderPortrait(s.officer.id, { size: 250, mood: 'suspicious', name: s.officer.name })}${CAP}</div>
          <div class="deal-talk">
            <h2 id="stop-title">${esc(s.officer.name)}</h2>
            <p class="deal-sub">Control en ${esc(placeName(s.zone))}</p>
            <p class="deal-bubble" aria-live="polite"></p>
          </div>
        </section>
        <section class="stop-table">
          <div class="stop-load ${s.heavy && !s.hidden ? 'heavy' : ''}">${BAG}<p><strong>${s.hidden ? `Tienes ${weight(s.grams)} escondidos` : `Llevas ${weight(s.grams)} encima`}</strong><span>${s.heavy ? `Con más de ${IC.Police.JAIL_GRAMS} g, si sale mal acabas en el calabozo.` : 'Es poco: con suerte se queda en una multa.'}${s.record > 0 ? ` Te han pillado ${s.record === 1 ? 'una vez' : `${s.record} veces`} hace poco.` : ''}</span></p></div>
          <div class="stop-opts">${s.options.map(optionHtml).join('')}</div>
          <div class="deal-result stop-result" role="status"></div>
        </section>
      </div>`;
    root.classList.remove('hidden');
    if (IC.FX) IC.FX.playSfx('alert');
    say(pick(HELLO[first]));
    const btn = $('.stop-opt:not(:disabled)');
    if (btn) btn.focus({ preventScroll: true });
  }

  function choose(id) {
    if (!d || d.busy || d.over) return;
    d.busy = true;
    const mine = d;
    const done = (res) => {
      if (d !== mine) return;
      d.busy = false;
      if (!res.ok) {
        if (!d.state.policeStop) close();
        else say(res.message || '¿Qué has dicho?');
        return;
      }
      d.over = true;
      d.res = res;
      showResult(res.stop, !!res.raid);
    };
    const res = IC.Actions.answerStop(d.state, id, IC.State.nowSec());
    if (res.pending) res.onDone(done);
    else done(res);
  }

  function showResult(o) {
    const chip = (text, tone) => `<li class="${tone || ''}">${text}</li>`;
    const box = $('.stop-box');
    box.classList.add('over');
    if (o.jail) box.classList.add('jailed');
    const jailed = IC.Coop.getPresence(d.state) ? `Te sueltan a las ${o.until}` : `Sales a las ${o.until}`;
    $('.stop-result').innerHTML = `
      <strong class="${o.win ? '' : 'bad'}">${o.win ? TITLES[o.choice] : o.jail ? 'Al calabozo' : 'Te quedas sin la bolsa'}</strong>
      <p>${esc(o.text)}</p>
      <ul>
        ${o.win ? chip('Conservas la bolsa', 'good') : chip(o.lost > 0 ? `Pierdes ${weight(o.lost)}` : 'No tenías nada que perder', 'bad')}
        ${o.fine > 0 ? chip(`Multa de ${IC.State.dots(o.fine)} €`, 'bad') : ''}
        ${o.unpaid > 0 ? chip(`Te faltan ${IC.State.dots(o.unpaid)} €: te tienen más ganas`, 'warn') : ''}
        ${o.jail ? chip(jailed, 'warn') : ''}
        ${o.hurt ? chip('Sales con una herida', 'bad') : ''}
        ${o.where ? chip(`Acabas en ${esc(o.where)}`) : ''}
        ${o.heat ? chip(`${o.heat > 0 ? '+' : ''}${o.heat} de calor`, o.heat > 3 ? 'warn' : 'good') : ''}
      </ul>
      ${o.win || IC.Coop.isGuest() || d.state.street.light ? '' : '<p class="tip">En el mapa del móvil puedes elegir salir de casa con lo justo.</p>'}
      <button data-stop="close">Seguir</button>`;
    if (IC.FX) IC.FX.playSfx(o.win ? 'upgrade' : 'stamp');
    say(pick(BYE[o.win ? o.choice : o.jail ? 'jail' : 'fined']), o.win ? 'neutral' : 'angry');
    $('.stop-result button').focus({ preventScroll: true });
  }

  function close() {
    showAlert(false);
    stayed = '';
    if (!d) return;
    const { onDone, res } = d;
    d = null;
    const root = document.getElementById('modal-stop');
    root.classList.add('hidden');
    root.innerHTML = '';
    if (res) onDone(res);
  }

  document.getElementById('modal-stop').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stop]');
    if (!b || b.disabled) return;
    if (b.dataset.stop === 'close') close();
    else choose(b.dataset.stop);
  });

  // Con cada paso del reloj: la escena al día y, si te han parado, la ventana delante
  function refresh(state, onDone) {
    if (state.policeStop && !d) {
      // Fuera todo lo demás: ahora toca hablar con el agente
      IC.Deal.close();
      IC.Phone.toggle(false);
      IC.View.closeDealerModal();
      IC.GrowShop.close();
      open(state, onDone);
    } else if (d && !d.over && !d.busy && !state.policeStop) close();
    refreshAlert(state);
    fill('.pl-scene', layerHtml(state));
    fill('.pl-bar-host', barHtml(state));
  }

  // En comisaría (cooperativo): lo que falta para salir
  function jailCard(state) {
    const until = state.street.jailUntilV;
    if (!until) return '';
    // La foto de la ficha: solo si has elegido cara
    const mug = IC.Portraits.renderFace(state.face, { size: 74, mood: 'suspicious' });
    return `<div class="tr-panel pl-jail">${mug ? `<span class="fc-mug">${mug}<b>Nº ${1000 + (IC.State.hashString(state.face) % 9000)}</b></span>` : `<span class="tr-ico">${HANDS}</span>`}<div class="tr-main"><strong>En el calabozo</strong><p>Te sueltan a las ${hm(until)}. Puedes usar el móvil mientras tanto.</p></div><div class="tr-side"><time><span data-vcountdown="${until}">${IC.View.util.formatVirtualDuration(until - Math.floor(state.worldMinutes))}</span></time></div></div>`;
  }

  // Lo que cambia el aspecto del mapa y de la escena (para saber cuándo repintar)
  function signature(state) {
    const st = state.street || {};
    if (!state.patrol) return '';
    return [JSON.stringify(state.patrol.known), st.light ? 1 : 0, st.jailUntilV || 0, JSON.stringify(IC.Stash.signature(state)), IC.Police.notebook(state).map((n) => (n.now ? 1 : 0) + n.hidden * 2).join('')].join('|');
  }

  function announce(summary) {
    const p = summary.patrol;
    if (!p) return;
    if (p.kind === 'shift') IC.View.showToast('La policía ha cambiado los turnos. Toca volver a apuntarlos.', 'info');
    else if (p.kind !== 'stop' && IC.FX) IC.FX.playSfx('siren');
  }

  IC.PoliceUI = { layer, sceneLayer, bar, pinBadge, mapNotes, meetWarn, jailCard, signature, refresh, stay, announce, close, isOpen: () => !!d, CAR };
})(window);
