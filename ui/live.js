// Imperio Criminal — ui/live.js
// Tu gente, en directo: el aviso de abajo a la izquierda, que se contesta de un toque, y tu gente de pie en la calle.
// Lo que preguntan y lo que pasa lo lleva core/live.js; los textos, data/live.js; los estilos, live.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  const BIG_MS = 26000; // Lo que se queda abierto si no le haces caso
  const TYPE_MS = 900; // Lo que tarda en contestarte
  const DONE_MS = 7500; // Lo que se ve cómo ha acabado
  const RULE_MS = 11000; // Y si puede quedarse de norma, un poco más, para pensárselo
  const CALM_MS = 550; // Recién salido no hace caso a los toques: puede que fueras a pulsar otra cosa

  let app = null; // { state, act, whenDone, refresh }
  let timer = 0;

  // El aviso
  let started = false;
  let seen = ''; // La consulta que ya ha salido
  let step = 0;
  let small = false;
  let bigAt = 0;
  let sent = null; // Lo que acabas de contestar: { id, say }
  let typing = 0; // Hasta cuándo está escribiendo
  let shown = ''; // El final que ya se ha enseñado
  let doneUntil = 0;
  let spoken = ''; // Lo último que ha dicho en voz alta

  // En la calle
  let near = ''; // Con quién hablas
  let sending = false; // Eligiendo a dónde mandarle

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const euros = (n) => `${IC.State.dots(Math.round(n))} €`;
  const first = (name) => IC.State.firstName(name);
  const glue = (t) => esc(t).replace(/(\d) (€|g|kg|%)/g, '$1&nbsp;$2');
  const face = (who, size, mood) => IC.Portraits.renderPortrait(who.face || who.id, { size, name: who.name, mood });
  const DOTS = '<p class="lv-say ph-typing" aria-label="Escribiendo"><i></i><i></i><i></i></p>';
  const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
  const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  const cur = (state) => (state.era > 0 && state.live && state.live.cur) || null;
  const personOf = (state, c) => (c && IC.Crew.byId(state, c.who)) || null;
  const waitsYou = (state, c) => !!c.wait && !IC.Live.here(state, c);
  const threadOf = (who) => String(who.face || who.id).toLowerCase();

  // =========================================================================
  // LAS RESPUESTAS
  // =========================================================================
  function sideOf(o) {
    if (o.stat) return `<b class="${o.chance >= 0.65 ? 'good' : o.chance >= 0.45 ? 'mid' : 'low'}">${Math.round(o.chance * 100)} %</b>`;
    return o.cost ? `<b>−${euros(o.cost)}</b>` : '';
  }
  const subOf = (o) => o.why || (o.stat ? `Con tu ${IC.Catalog.STATS_META[o.stat].name.split(' /')[0].toLowerCase()}` : o.hint || '');

  function optsHtml(state, c) {
    const go = waitsYou(state, c)
      ? `<button class="br-opt lv-go" data-key="ir" data-live="ir" data-id="${c.place}"><span>Ir a ${esc(IC.Barrio.placeName(c.place))}<small>Te espera hasta las ${hm(c.untilV)}</small></span></button>`
      : '';
    return (
      go +
      IC.Live.options(state, c)
        .map((o) => {
          const sub = subOf(o);
          return `<button class="br-opt ${o.stat ? 'lv-you' : ''} ${o.go ? 'lv-go' : ''}" data-key="${esc(o.id)}" data-live="answer" data-id="${c.id}" data-choice="${esc(o.id)}" ${o.why ? 'disabled' : ''}><span>${esc(o.label)}${sub ? `<small>${glue(sub)}</small>` : ''}</span>${sideOf(o)}</button>`;
        })
        .join('')
    );
  }
  const factsHtml = (state, c) => {
    const list = IC.Live.facts(state, c);
    return list.length ? `<ul class="lv-facts">${list.map((t) => `<li>${glue(t)}</li>`).join('')}</ul>` : '';
  };
  // «Que se haga siempre así»: lo que acabáis de contestar se clava en el corcho (ui/board.js)
  const ruled = (state, last) => IC.Live.rulesOf(state).find((r) => r.kind === last.kind && r.o === last.o);
  const canRule = (state, last) => !!last.o && !last.auto && IC.Live.canRule(last.kind, last.o) && !ruled(state, last);
  function ruleHtml(state, last, cls) {
    if (last.pin && ruled(state, last)) return `<p class="lv-pin-ok"><i class="ck-pin"></i><span>${esc(ruled(state, last).title)}: <b>${esc(ruled(state, last).label)}</b></span></p>`;
    if (!canRule(state, last)) return '';
    const other = IC.Live.rulesOf(state).some((r) => r.kind === last.kind);
    const full = !other && IC.Live.rulesOf(state).length >= IC.Live.ruleRoom(state);
    return `<button class="${cls} lv-rule" data-key="norma" data-live="${full ? 'board' : 'rule'}" data-id="${last.kind}" data-choice="${last.o}"><i class="ck-pin"></i><span>Que se haga siempre así${full ? '<small>El corcho está lleno: quita una norma</small>' : ''}</span></button>`;
  }
  const chipsHtml = (chips) => (chips && chips.length ? `<ul class="br-got">${chips.map((x) => `<li class="${x.k === 'good' ? 'good' : x.k === 'bad' ? '' : 'flat'}">${glue(x.t)}</li>`).join('')}</ul>` : '');

  // Lo que dice y, si ya habéis hablado, a qué venía
  function words(state, c) {
    if (!c.wait) return { say: c.text, was: c.step ? c.ask : '' };
    return IC.Live.here(state, c) ? { say: c.told || c.text } : { say: c.text, was: c.told };
  }
  const saidHtml = (x) => `${x.was ? `<p class="lv-was">«${glue(x.was)}»</p>` : ''}<div class="lv-say">${IC.Beats.html(x.say, true)}</div>`;

  // =========================================================================
  // EL AVISO
  // =========================================================================
  function head(who, sub, act, label, icon, mood) {
    return `<header><span class="lv-face">${face(who, 66, mood)}</span><span class="lv-who-name"><strong>${esc(who.name)}</strong><small>${esc(sub)}</small></span><button class="lv-x" data-live="${act}" aria-label="${label}" title="${label}">${icon}</button></header>`;
  }

  function askCard(state, c, h, busy) {
    const left = Math.max(0, Math.min(100, ((c.untilV - vNow(state)) / Math.max(1, c.untilV - c.v)) * 100));
    const n = IC.Live.options(state, c).length;
    return `
      <section class="lv-card" data-key="lv-${c.id}" aria-label="${esc(first(h.name))} te pregunta algo">
        ${head(h, c.place ? `En ${IC.Barrio.placeName(c.place)}` : IC.Crew.roleName(h), 'small', 'Dejarlo para luego', DOWN)}
        <div class="lv-body">
          ${busy ? `${sent && sent.id === c.id && sent.say ? `<p class="lv-mine">${esc(sent.say)}</p>` : ''}${DOTS}` : `${saidHtml(words(state, c))}${factsHtml(state, c)}`}
        </div>
        ${busy ? '' : `<div class="lv-opts ${n > 2 ? 'two' : ''}">${optsHtml(state, c)}</div>`}
        <i class="lv-left ${left < 25 ? 'low' : ''}" style="--left:${left.toFixed(1)}%" title="Lo que va a esperar"></i>
      </section>`;
  }

  function dot(state, c, h) {
    const left = Math.max(0, Math.min(100, ((c.untilV - vNow(state)) / Math.max(1, c.untilV - c.v)) * 100));
    return `<button class="lv-dot ${left < 25 ? 'low' : ''}" data-key="lvd-${c.id}" data-live="big" style="--left:${left.toFixed(0)}%" aria-label="${esc(first(h.name))} espera que le contestes" title="${esc(first(h.name))} te ha preguntado algo">${face(h, 56)}<b>?</b></button>`;
  }

  function doneCard(state, last, busy) {
    const mine = sent && sent.id === last.id;
    const pin = !busy && last.pin && ruled(state, last);
    const bad = last.chips.some((x) => x.k === 'bad');
    const good = last.chips.some((x) => x.k === 'good');
    const sub = last.auto ? 'No le has contestado' : mine || !last.by ? 'Ya está' : `Le ha contestado ${last.by}`;
    return `
      <section class="lv-card done" data-key="lv-${last.id}" aria-label="Cómo ha acabado lo de ${esc(first(last.name))}">
        ${head(last, sub, 'close', 'Cerrar', CROSS, busy ? 'neutral' : bad && !good ? 'angry' : good ? 'happy' : 'neutral')}
        <div class="lv-body" role="status">
          ${last.you ? `<p class="lv-mine">${esc(mine && sent.say ? sent.say : last.you)}</p>` : ''}
          ${busy ? DOTS : pin ? `<div class="lv-say">${IC.Beats.html(last.pin, true)}</div>` : `<div class="lv-say ${last.tell ? 'tell' : ''}">${IC.Beats.html(last.text, !last.tell)}</div>${chipsHtml(last.chips)}`}
          ${busy ? '' : ruleHtml(state, last, 'br-opt')}
        </div>
      </section>`;
  }

  // Lo que suena cuando se lee: la voz de quien habla y, si ha entrado dinero, la caja
  function speak(key, who, text, chips) {
    if (spoken === key) return;
    spoken = key;
    if (!IC.FX || document.hidden) return;
    if (chips && chips.some((x) => /^\+.*€$/.test(x.t))) IC.FX.playSfx('cash');
    else if (chips && chips.some((x) => x.k === 'bad' && /Calor|−/.test(x.t))) IC.FX.playSfx('alert');
    if (text) setTimeout(() => IC.FX.triggerSpriteTalk('.lv-card .lv-face .npc-sprite-frame', who.face || who.id, text, who.name), chips ? 60 : 420);
  }

  function view(state, now) {
    const c = cur(state);
    const last = (state.era > 0 && state.live && state.live.last) || null;
    if (!started) {
      // Al entrar en la partida: lo que ya estaba no salta a la cara
      started = true;
      seen = c ? c.id : '';
      step = c ? c.step : 0;
      small = true;
      shown = last ? last.id : '';
    }
    if (c && c.id !== seen) {
      seen = c.id;
      step = c.step;
      sent = null;
      bigAt = now;
      typing = 0;
      small = !!IC.Barrio.view(state) || !!document.querySelector('.modal-backdrop:not(.hidden)'); // Estás a otra cosa
    }
    if (c && c.step !== step) {
      step = c.step;
      typing = now + TYPE_MS;
      bigAt = now;
      small = false;
    }
    if (last && last.id !== shown) {
      shown = last.id;
      // En su chat ya se lee todo
      if (!IC.Phone.isFront(threadOf(last))) {
        typing = now + (last.auto || last.tell ? 0 : TYPE_MS);
        doneUntil = typing + (canRule(state, last) ? RULE_MS : DONE_MS);
      }
    }
    const busy = typing > now;
    if (last && doneUntil > now) {
      if (!busy) speak(`${last.id}.fin`, last, last.tell ? '' : last.text, last.chips);
      return doneCard(state, last, busy);
    }
    const h = personOf(state, c);
    if (!h || IC.Phone.isFront(threadOf(h))) return '';
    if (!small && !busy && state.timeScale !== 0 && now - bigAt > BIG_MS) small = true;
    if (small) return dot(state, c, h);
    if (!busy) speak(`${c.id}.${c.step}`, h, c.text);
    return askCard(state, c, h, busy);
  }

  function host() {
    let el = document.getElementById('live-host');
    if (!el) {
      el = document.createElement('div');
      el.id = 'live-host';
      el.className = 'lv-host';
      document.body.appendChild(el);
    }
    return el;
  }

  function refresh(state) {
    if (!state || document.body.classList.contains('in-menu')) return;
    const now = Date.now();
    const el = host();
    IC.Paint.into(el, view(state, now), true);
    const card = el.querySelector('.lv-card');
    document.body.classList.toggle('lv-open', !!card);
    if (card) document.body.style.setProperty('--lv-h', `${card.offsetHeight}px`);
    // Lo siguiente que cambia solo: termina de escribir, se cierra o se encoge
    clearTimeout(timer);
    const next = [typing, doneUntil, small || !cur(state) ? 0 : bigAt + BIG_MS].filter((t) => t > now).sort((a, b) => a - b)[0];
    if (next) timer = setTimeout(() => refresh(app.state()), next - now + 40);
  }

  // =========================================================================
  // LA LÍNEA «AHORA» Y EL MÓVIL
  // =========================================================================
  function urgent(state) {
    const c = cur(state);
    const h = personOf(state, c);
    if (!h) return null;
    if (waitsYou(state, c)) return { text: `${first(h.name)} te espera en ${IC.Barrio.placeName(c.place)} hasta las ${hm(c.untilV)}`, label: 'Ir', action: 'travel-loc', id: c.place, hot: true };
    return { text: `${first(h.name)} te pregunta algo`, label: 'Contestar', action: 'live-open', id: c.id, hot: c.untilV - vNow(state) < 25 };
  }

  // En su conversación del móvil
  function replies(state, msg) {
    const c = cur(state);
    if (!c || c.id !== msg.liveId) return '';
    const go = waitsYou(state, c) ? `<button data-action="travel-loc" data-id="${c.place}"><span>Ir a ${esc(IC.Barrio.placeName(c.place))}</span></button>` : '';
    return `
      <div class="ph-replies ph-crew">
        ${factsHtml(state, c)}${go}
        ${IC.Live.options(state, c)
          .map((o) => `<button data-action="live-answer" data-id="${c.id}" data-choice="${esc(o.id)}" ${o.why ? 'disabled' : ''}><span>${esc(o.label)}${subOf(o) ? `<small>${glue(subOf(o))}</small>` : ''}</span>${sideOf(o)}</button>`)
          .join('')}
        <p>Espera tu respuesta hasta las ${hm(c.untilV)}</p>
      </div>`;
  }

  // En su conversación, lo que acabas de contestarle todavía se puede dejar de norma
  function after(state, thread) {
    const last = (state.era > 0 && state.live && state.live.last) || null;
    if (!last || threadOf(last) !== thread || vNow(state) - last.v > 90) return '';
    return ruleHtml(state, last, '');
  }

  // En el mapa: quién vende en cada sitio
  function pinBadge(state, place) {
    if (!(state.era > 0) || !IC.Live.PLACES.includes(place)) return '';
    const all = IC.Live.peopleAt(state, place);
    return all.length ? `<i class="lv-pin ${all[0].asks ? 'asks' : ''}" title="${esc(IC.Tell.listing(all.map((x) => first(x.h.name))))}">${all.slice(0, 3).map((x) => face(x.h, 24)).join('')}</i>` : '';
  }

  // =========================================================================
  // EN LA CALLE
  // =========================================================================
  const SPOTS = [70, 34, 90, 12]; // En % desde la izquierda. Donde esté otro jugador no se pone nadie
  const PHONE = [67, 35, 88, 13];
  const free = (list, used) => list.filter((x) => !used.some((u) => Math.abs(u - x) < 12));

  // busy: te está hablando otra persona, así que ahora no se les puede tocar
  function layer(state, busy) {
    if (!(state.era > 0) || state.street.travelingTo) return '';
    const used = IC.MatesUI.taken(state);
    const wide = free(SPOTS, used.wide);
    const phone = free(PHONE, used.phone);
    return IC.Live.peopleAt(state, state.street.location)
      .filter((x) => busy || x.h.id !== near)
      .slice(0, Math.min(3, wide.length, phone.length))
      .map(({ h, asks }, i) => {
        return `
        <button class="mt-who lv-who small ${wide[i] > 50 ? 'right' : ''} ${phone[i] > 50 ? 'm-right' : ''}" data-key="lw-${h.id}" data-live="near" data-id="${h.id}" style="--x:${wide[i]}%;--m:${phone[i]}%;--c:${asks ? 'var(--amber-bright)' : h.role === 'maton' ? '#b9604c' : '#5f9c7b'}" aria-label="${esc(h.name)} está aquí" ${busy ? 'disabled' : ''}>
          ${asks ? '<span class="mt-say">¿Tienes un momento?</span>' : ''}
          ${face(h, 150)}
          <span class="mt-name">${esc(first(h.name))}</span>
        </button>`;
      })
      .join('');
  }

  function placeOpts(state, h) {
    const at = IC.Live.spotOf(state, h);
    const mine = h.work.spot && h.work.spot.mine;
    return (
      IC.Live.PLACES.filter((id) => id !== at)
        .map((id) => `<button class="br-opt" data-key="p-${id}" data-live="send" data-id="${h.id}" data-choice="${id}"><span>${esc(IC.Barrio.placeName(id))}<small>${esc(IC.Live.known(state, id, h).text)}</small></span></button>`)
        .join('') + (mine ? `<button class="br-opt" data-key="p-libre" data-live="send" data-id="${h.id}" data-choice=""><span>Donde vea más gente<small>Que decida por su cuenta</small></span></button>` : '')
    );
  }

  // Con quién estás hablando. Con una consulta pendiente, lo que toca es contestarla
  function panel(state) {
    if (!near || !(state.era > 0) || state.street.travelingTo) return '';
    const x = IC.Live.peopleAt(state, state.street.location).find((p) => p.h.id === near);
    if (!x || x.asks) {
      near = '';
      return '';
    }
    const { h } = x;
    const did = h.work.helped && vNow(state) - h.work.helped.v < 75 ? h.work.helped : null;
    const purse = IC.Live.purse(h);
    const why = h.role === 'chaval' ? IC.Live.whyNoHelp(state, h) : '';
    const opts = sending
      ? placeOpts(state, h)
      : (h.role === 'chaval' && !did
          ? `<button class="br-opt" data-key="help" data-live="help" data-id="${h.id}" ${why ? 'disabled' : ''}><span>Vender a su lado<small>${why ? esc(why) : `${IC.Coop.getPresence(state) ? '' : `${IC.Live.HELP.mins} min y `}${IC.Live.HELP.energy} de energía`}</small></span></button>`
          : '') +
        (purse > 0 ? `<button class="br-opt" data-key="cash" data-action="collect-worker-cash" data-id="${h.id}"><span>Cobrarle lo que lleva</span><b class="good">${euros(purse)}</b></button>` : '') +
        (h.role === 'chaval' ? `<button class="br-opt" data-key="send" data-live="where" data-id="${h.id}"><span>Mandarle a otro sitio</span></button>` : '') +
        `<button class="br-opt" data-key="file" data-action="crew-file" data-id="${h.id}"><span>Ver su ficha</span></button>`;
    return `
      <section class="br-talk done mt-card" data-key="lw-${h.id}" aria-label="${esc(h.name)}" style="--c:${h.role === 'maton' ? '#b9604c' : '#5f9c7b'}">
        <div class="br-who">${face(h, 150, did ? 'happy' : 'neutral')}</div>
        <header><strong>${esc(h.name)}</strong></header>
        ${sending ? '<p class="br-say tell">¿Dónde le quieres hasta que acabe la noche?</p>' : did ? `<div class="br-say">${IC.Beats.html(did.text)}${IC.Beats.html(did.back, true)}</div>${chipsHtml(did.chips)}` : `<p class="br-say">«${glue(IC.Live.hello(state, h))}»</p>`}
        <div class="br-opts">${opts}</div>
        <button class="br-bye" data-live="bye">${sending ? 'Déjalo' : 'Seguir a lo tuyo'}</button>
      </section>`;
  }

  // En su ficha: dónde está y a dónde le mandas
  function fileHtml(state, h) {
    const v = vNow(state);
    const at = IC.Live.spotOf(state, h);
    const mine = !!(h.work.spot && h.work.spot.mine && h.work.spot.untilV > v);
    const s = IC.Live.standing(state, h, v);
    const rows = IC.Live.PLACES.map((id) => {
      const k = IC.Live.known(state, id, h);
      return `<button class="lv-place ${id === at && s ? 'on' : ''}" data-key="${id}" data-live="send" data-id="${h.id}" data-choice="${id}" ${id === at && mine ? 'disabled' : ''}><strong>${esc(IC.Barrio.placeName(id))}</strong><small>${esc(k.text)}</small></button>`;
    }).join('');
    return `
      <h5>Dónde vende <span>${!s ? 'Sale a las 10:00' : mine ? 'Hasta que acabe la noche' : 'Donde ve más gente'}</span></h5>
      <div class="lv-places">${rows}</div>
      ${s || mine ? `<div class="cw-foot"><span>${s ? `Está en ${esc(IC.Barrio.placeName(at))}` : ''}</span>${mine ? `<button class="btn btn-secondary" data-live="send" data-id="${h.id}" data-choice="">Que decida</button>` : ''}${s ? `<button class="btn btn-secondary" data-action="travel-loc" data-id="${at}">Ir a verle</button>` : ''}</div>` : ''}`;
  }

  // =========================================================================
  // BOTONES
  // =========================================================================
  // Contestar. chat: desde la conversación del móvil, que ya enseña ella sola cómo acaba
  function answer(id, choice) {
    const state = app.state();
    const c = cur(state);
    if (!c || c.id !== id || typing > Date.now()) return;
    const o = IC.Live.options(state, c).find((x) => x.id === choice);
    if (!o || o.why) return;
    sent = { id, say: o.say || (o.go ? '' : o.label) };
    app.whenDone(IC.Actions.answerLive(state, id, choice), (res) => {
      app.act(res);
      if (res.ok && o.go) app.travel(c.place);
    });
  }

  const ACTS = {
    answer(id, btn) {
      if (Date.now() - bigAt < CALM_MS) return;
      if (IC.FX) IC.FX.playSfx('click');
      answer(id, btn.dataset.choice);
    },
    ir: (id) => app.travel(id),
    big() {
      small = false;
      bigAt = Date.now();
      refresh(app.state());
    },
    small() {
      small = true;
      refresh(app.state());
    },
    close() {
      doneUntil = 0;
      refresh(app.state());
    },
    rule(id, btn) {
      app.whenDone(IC.Actions.setRule(app.state(), id, btn.dataset.choice), (res) => {
        if (res.ok && doneUntil) doneUntil = Date.now() + 5000;
        app.act(res, 'stamp');
      });
    },
    board() {
      doneUntil = 0;
      refresh(app.state());
      IC.BoardUI.open(app.state(), 'normas');
    },
    near(id) {
      const state = app.state();
      const c = cur(state);
      if (c && c.who === id) return ACTS.big();
      near = id;
      sending = false;
      IC.MatesUI.reset(); // Solo se habla con uno a la vez
      app.refresh();
      const card = document.querySelector('.mt-card');
      if (card) card.scrollIntoView({ block: 'nearest' });
    },
    bye() {
      if (sending) sending = false;
      else near = '';
      app.refresh();
    },
    where() {
      sending = true;
      app.refresh();
    },
    send(id, btn) {
      app.whenDone(IC.Actions.sendSpot(app.state(), id, btn.dataset.choice), (res) => {
        if (res.ok) sending = false;
        app.act(res);
      });
    },
    help(id) {
      app.whenDone(IC.Actions.helpSell(app.state(), id), (res) => app.act(res, 'cash'));
    },
  };

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-live]');
      if (!btn || btn.disabled) return;
      if (IC.FX && !/^(answer|help|ir|rule)$/.test(btn.dataset.live)) IC.FX.playSfx('click');
      ACTS[btn.dataset.live](btn.dataset.id, btn);
    });
  }

  // Al empezar o cambiar de partida
  function reset() {
    started = false;
    near = '';
    sending = false;
    sent = null;
    typing = 0;
    doneUntil = 0;
    spoken = '';
    clearTimeout(timer);
    host().textContent = '';
    document.body.classList.remove('lv-open');
  }

  IC.LiveUI = {
    init, reset, refresh, urgent, replies, after, pinBadge, layer, panel, fileHtml,
    open: () => ACTS.big(),
    again: () => app && refresh(app.state()), // Has abierto o cerrado el móvil o un chat
    leave: () => (near = ''),
    signature: () => `${near}${sending ? '+' : ''}`,
    // ¿Lo va a ver aquí? Entonces no hace falta además el aviso del móvil
    shows: (msg) => !!msg && msg.kind === 'live' && document.getElementById('burner-phone').classList.contains('hidden'),
  };
})(window);
