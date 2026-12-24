// Imperio Criminal — ui/deal.js
// El pase en la calle: arrastras la bolsa a la báscula, la hierba cae gramo a gramo mientras la aguantas encima,
// y coges el dinero. Puedes darle justo, de más, de menos u otra calidad: lo que pase lo decide IC.Actions.completePhoneMeetup.
// La ventana vive fuera de lo que se repinta con el reloj, así que un arrastre nunca se corta.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  const CLEAN_SECS = 9; // Hasta aquí nadie se fija
  const LOUD_SECS = 30; // Y a partir de aquí das el cante (los mismos límites que en core/actions.js)
  const MAX_BUDS = 22; // Cogollos que se dibujan en el plato

  // Lo que él cree que lleva la bolsa cuando le das algo peor
  const EXPECTS = {
    before: 'La última era mejor.',
    photo: 'No es la de la foto.',
    promise: 'No es lo que prometiste.',
    price: 'Por ese dinero espera algo mejor.',
  };

  let d = null; // Pase abierto
  const startedAt = {}; // Cuándo sacaste la mochila con cada cliente: cerrar y abrir no reinicia el tiempo

  const $ = (sel) => document.querySelector(`#modal-deal ${sel}`);
  const strain = (id) => IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' };
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const findMsg = () => d.state.phone.messages.find((m) => m.id === d.id);
  // Solo lo que llevas encima: si saliste con lo justo, el resto está en casa
  const lots = () => IC.Police.carried(d.state).map((l) => Object.assign({ key: `${l.strainId}|${l.qualityId}` }, l));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const sfx = (kind) => IC.FX && IC.FX.playSfx(kind);
  const secsSoFar = () => (Date.now() - startedAt[d.id]) / 1000;

  function agreedOf(msg) {
    return msg.agreed || { strainId: msg.requestedStrainId || 'og_kush', qualityId: 'neutra', grams: msg.grams || 2, price: msg.payout || 6 };
  }

  // --- DIBUJOS ---
  const BILLS = [
    [100, '#5f8f63'],
    [50, '#c2803f'],
    [20, '#44749f'],
    [10, '#b4544c'],
    [5, '#84918c'],
  ];
  function cashHtml(amount) {
    const out = [];
    let rest = Math.max(0, Math.round(amount));
    BILLS.forEach(([value, color]) => {
      while (rest >= value && out.length < 7) {
        out.push(`<i class="deal-bill" style="--c:${color}"><b>${value}</b></i>`);
        rest -= value;
      }
    });
    const mid = (out.length - 1) / 2;
    const bills = out.map((b, i) => b.replace('style="', `style="--r:${((i - mid) * 7).toFixed(1)}deg;--x:${((i - mid) * 9).toFixed(1)}px;`)).join('');
    let coins = '';
    for (let i = 0; i < 4 && rest > 0; i++) {
      const v = rest >= 2 ? 2 : 1;
      coins += `<i class="deal-coin">${v}</i>`;
      rest -= v;
    }
    return `<span class="deal-bills">${bills}</span>${coins ? `<span class="deal-coins">${coins}</span>` : ''}`;
  }

  function bagHtml(l) {
    const q = quality(l.qualityId);
    const right = l.strainId === d.agreed.strainId;
    const exact = right && l.qualityId === d.agreed.qualityId;
    const used = d.lot === l.key ? d.grams : 0;
    const left = l.grams - used;
    const n = left <= 0 ? 0 : left < 3 ? 1 : left < 10 ? 2 : 3;
    return `
      <button class="deal-bag ${exact ? 'exact' : right ? '' : 'other'}" style="--q:${q.color}" data-lot="${l.key}" ${left <= 0 ? 'data-empty="1"' : ''} aria-label="${esc(strain(l.strainId).name)}, calidad ${esc(q.name)}, ${left} gramos">
        <span class="deal-zip">${Array.from({ length: n }, () => IC.Plants.renderBudIcon(l.strainId, l.qualityId, 40)).join('')}<b>${IC.State.formatWeight(left)}</b></span>
        <small>${esc(strain(l.strainId).name)}<em>${esc(q.name)}</em></small>
      </button>`;
  }

  // Sitio de cada cogollo en el plato: siempre el mismo para que el montón no baile
  function budStyle(i) {
    const a = i * 2.399;
    const r = Math.sqrt(i) * 14;
    return `left:calc(50% + ${(Math.cos(a) * r * 1.5).toFixed(1)}px);bottom:${(12 + Math.max(0, 13 - Math.abs(Math.sin(a) * r * 0.55)) + (i % 3) * 5).toFixed(1)}px;--r:${(i * 67) % 120 - 60}deg`;
  }

  // --- PINTAR CADA ZONA ---
  function paintPack() {
    const list = lots();
    const other = IC.State.getContrabandSlots(d.state).slice(0, Math.max(0, 9 - list.length));
    const empty = Math.max(0, (list.length + other.length > 6 ? 9 : 6) - list.length - other.length);
    $('.deal-slots').innerHTML =
      list.map(bagHtml).join('') +
      other.map((x) => `<span class="deal-bag dead"><span class="deal-zip">${(IC.Catalog.CONTRABAND_CATALOG[x.sl.itemId] || { icon: '' }).icon}</span></span>`).join('') +
      Array.from({ length: empty }, () => '<span class="deal-bag none"></span>').join('');
  }

  function paintScale() {
    const want = d.agreed.grams;
    const diff = d.grams - want;
    const el = $('.deal-scale');
    el.classList.toggle('ok', diff === 0);
    el.classList.toggle('has', d.grams > 0);
    $('.deal-lcd strong').textContent = d.grams;
    $('.deal-lcd span').textContent = `de ${want} g`;
    const plate = $('.deal-plate');
    const shown = Math.min(MAX_BUDS, d.grams);
    while (plate.children.length > shown) plate.lastElementChild.remove();
    if (d.grams > 0) {
      const [s, q] = d.lot.split('|');
      while (plate.children.length < shown) {
        const bud = document.createElement('i');
        bud.style.cssText = budStyle(plate.children.length);
        bud.innerHTML = IC.Plants.renderBudIcon(s, q, 50);
        plate.append(bud);
      }
    }
    const risk = d.lot ? IC.People.risk(d.state, findMsg() || {}, d.agreed, d.lot.split('|')[1]) : { gap: 0 };
    const note =
      d.grams === 0
        ? 'Arrastra la bolsa a la báscula y aguántala encima. O tócala y se llena sola.'
        : diff < 0
        ? `Le faltan ${-diff} g. A ver si cuela.`
        : risk.gap > 0
        ? `${EXPECTS[risk.why]} ${risk.spot ? 'Entiende mucho: te pilla' : 'No lo ve; al probarla lo nota'} ${Math.round(risk.p * 100)} de cada 100 veces.`
        : diff > 0
        ? `Le regalas ${diff} g. Se va a acordar.`
        : 'Clavado.';
    $('.deal-note').textContent = note;
    $('.deal-back').disabled = d.grams === 0;
  }

  function paintCash() {
    const el = $('.deal-money');
    const ready = d.grams > 0;
    const pays = d.short ? d.msgShort : d.agreed.price;
    el.classList.toggle('ready', ready);
    $('.deal-cash').disabled = !ready;
    $('.deal-cash').innerHTML = `${cashHtml(pays)}<strong>${pays} €</strong>`;
    $('.deal-owe').innerHTML = d.short
      ? `<span>Y te deja a deber ${d.agreed.price - pays} €</span><button data-deal="demand" ${ready ? '' : 'disabled'}>O los ${d.agreed.price} € o nada</button>`
      : `<span>${ready ? 'Coge el dinero para cerrar el pase' : 'Primero, la bolsa'}</span>`;
  }

  function mood(name) {
    const el = $('.deal-client');
    el.dataset.mood = name;
    el.classList.remove('react');
    void el.offsetWidth;
    el.classList.add('react');
  }

  function say(text, face) {
    const b = $('.deal-bubble');
    b.textContent = text;
    b.classList.remove('in');
    void b.offsetWidth;
    b.classList.add('in');
    if (face) mood(face);
    if (IC.FX) IC.FX.triggerSpriteTalk($('.npc-sprite-frame'), d.seed, text, d.name);
  }

  function paintEyes() {
    // Una patrulla cerca manda más que los mirones
    const p = IC.Police.sight(d.state);
    const cop = p && !p.bribed ? (p.here ? 'here' : 'coming') : '';
    const street = $('.deal-street');
    if ((street.dataset.patrol || '') !== cop) {
      street.dataset.patrol = cop;
      street.classList.toggle('patrol', !!cop);
      $('.deal-patrol').innerHTML = IC.PoliceUI.layer(cop);
      if (cop) say(cop === 'here' ? pick(['¡La poli! ¡Guarda eso!', 'Tío, la patrulla. Rápido o me piro.']) : pick(['Oye, eso que viene, ¿no son luces azules?', 'Date prisa, que se oye una sirena.']), 'suspicious');
    }
    if (cop) {
      const eyes = $('.deal-eyes');
      eyes.dataset.lvl = p.here ? 4 : 3;
      eyes.style.setProperty('--p', p.here ? '100%' : `${100 - Math.min(100, (p.left / 8) * 100)}%`);
      eyes.querySelector('span').textContent = p.here ? '¡Patrulla! Guárdalo todo' : `Patrulla en ${p.left} min`;
      return;
    }
    const s = secsSoFar();
    const lvl = s <= CLEAN_SECS ? 0 : s <= LOUD_SECS ? 1 : 2;
    const el = $('.deal-eyes');
    el.dataset.lvl = lvl;
    el.style.setProperty('--p', `${Math.min(100, (s / LOUD_SECS) * 100)}%`);
    el.querySelector('span').textContent = ['Nadie mira', 'Os están mirando', 'Estáis dando el cante'][lvl];
  }

  // --- ECHAR HIERBA ---
  function addGram(key) {
    const l = lots().find((x) => x.key === key);
    if (!l || d.busy) return false;
    if (d.lot !== key) {
      d.lot = key;
      d.grams = 0;
      $('.deal-plate').innerHTML = '';
    }
    if (d.grams >= l.grams || d.grams >= d.agreed.grams * 2 + 5) return false;
    d.grams += 1;
    sfx('drop');
    paintScale();
    paintPack();
    if (d.grams === 1 || d.grams === d.agreed.grams + 1) paintCash();
    if (d.grams === d.agreed.grams + 1) mood('happy');
    return true;
  }

  function wrongStrain(key) {
    const name = strain(key.split('|')[0]).name;
    if (d.lastWrong === key) return;
    d.lastWrong = key;
    say(`¿${name}? Habíamos quedado en ${strain(d.agreed.strainId).name}.`, 'suspicious');
  }

  // Justo al llegar a lo acordado se para un momento: así es fácil soltar a tiempo
  const pourMs = () => (d.grams === d.agreed.grams ? 750 : Math.max(70, Math.min(360, 1700 / d.agreed.grams)));

  function pour() {
    const drag = d && d.drag;
    if (!drag || !drag.over) return;
    if (!addGram(drag.key)) return;
    drag.timer = setTimeout(pour, pourMs());
  }

  // Un toque: echa lo que falta hasta lo acordado
  function autoFill(key) {
    if (d.filling) return;
    const step = () => {
      if (!d) return;
      const enough = d.lot === key && d.grams >= d.agreed.grams;
      d.filling = !enough && addGram(key) ? setTimeout(step, Math.max(35, Math.min(150, 700 / d.agreed.grams))) : null;
    };
    step();
  }

  // --- ARRASTRAR ---
  const inside = (el, x, y, pad) => {
    const r = el.getBoundingClientRect();
    return x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad;
  };

  function onDown(e) {
    if (!d || d.busy || d.drag || e.button > 0) return;
    const bag = e.target.closest('.deal-bag[data-lot]');
    const cash = !bag && e.target.closest('.deal-cash');
    if (!bag && !(cash && !cash.disabled)) return;
    if (bag && bag.dataset.empty) return;
    e.preventDefault();
    clearTimeout(d.filling);
    d.filling = null;
    const src = bag ? bag.querySelector('.deal-zip') : cash;
    const r = src.getBoundingClientRect();
    d.drag = { key: bag ? bag.dataset.lot : null, src, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, ghost: null, over: false };
  }

  function onMove(e) {
    const drag = d && d.drag;
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      drag.ghost = drag.src.cloneNode(true);
      drag.ghost.classList.add('deal-ghost');
      drag.ghost.style.width = `${drag.w}px`;
      document.getElementById('modal-deal').append(drag.ghost);
      $('.deal-box').classList.add(drag.key ? 'dragging-bag' : 'dragging-cash');
    }
    const over = inside(drag.key ? $('.deal-scale') : $('.deal-pack'), e.clientX, e.clientY, 14);
    const wrong = drag.key && drag.key.split('|')[0] !== d.agreed.strainId;
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy - (over && drag.key ? 34 : 0)}px) rotate(${over && drag.key && !wrong ? 128 : 4}deg)`;
    if (over !== drag.over) {
      drag.over = over;
      clearTimeout(drag.timer);
      if (over && drag.key) {
        if (wrong) wrongStrain(drag.key);
        else drag.timer = setTimeout(pour, 130);
      }
    }
  }

  function onUp(e) {
    const drag = d && d.drag;
    if (!drag || e.pointerId !== drag.id) return;
    d.drag = null;
    clearTimeout(drag.timer);
    $('.deal-box').classList.remove('dragging-bag', 'dragging-cash');
    if (drag.ghost) drag.ghost.remove();
    if (e.type === 'pointercancel') return;
    if (drag.key) {
      if (!drag.ghost) tapBag(drag.key);
    } else if (!drag.ghost || drag.over) finish(true);
  }

  function tapBag(key) {
    if (key.split('|')[0] !== d.agreed.strainId) wrongStrain(key);
    else autoFill(key);
  }

  function onClick(e) {
    if (!d) return;
    const b = e.target.closest('[data-deal]');
    if (b && !b.disabled) {
      const act = b.dataset.deal;
      if (act === 'close') close();
      else if (act === 'demand') finish(false);
      else if (act === 'back' && d.grams > 0 && !d.busy) {
        d.grams -= 1;
        sfx('click');
        paintScale();
        paintPack();
        paintCash();
      }
      return;
    }
    // Con el teclado no hay arrastre: Intro sobre una bolsa o sobre el dinero hace lo mismo que tocarlos
    if (e.detail !== 0 || d.busy) return;
    const bag = e.target.closest('.deal-bag[data-lot]');
    if (bag && !bag.dataset.empty) tapBag(bag.dataset.lot);
    else if (e.target.closest('.deal-cash')) finish(true);
  }

  // --- CERRAR EL PASE ---
  function finish(credit) {
    if (d.busy || d.grams <= 0) return;
    d.busy = true;
    clearTimeout(d.filling);
    const deal = d;
    const res = IC.Actions.completePhoneMeetup(d.state, d.id, credit, IC.State.nowSec(), d.lot.split('|')[1], d.grams, Math.round(secsSoFar()));
    const done = (real) => {
      if (d !== deal) return deal.onDone(real); // Cerró la ventana mientras contestaba el anfitrión
      if (!real.ok) {
        d.busy = false;
        say(real.message, 'suspicious');
        return;
      }
      delete startedAt[d.id];
      d.finished = true; // La bolsa ya está cerrada
      if (!real.outcome || real.raid) {
        close();
        deal.onDone(real);
        return;
      }
      showOutcome(real.outcome);
      deal.onDone(real);
    };
    if (res.pending) res.onDone(done);
    else done(res);
  }

  function showOutcome(o) {
    clearInterval(d.clock);
    const chip = (text, tone) => `<li class="${tone || ''}">${text}</li>`;
    const sign = (n) => (n > 0 ? `+${n}` : `${n}`);
    $('.deal-box').classList.add('over');
    $('.deal-result').innerHTML = o.left
      ? `<strong class="bad">Se va sin comprar</strong><button data-deal="close">Seguir</button>`
      : `
        <strong>+${o.paid} €</strong>
        <ul>
          ${o.owed > 0 ? chip(`Te debe ${o.owed} €`, 'warn') : ''}
          ${o.trust ? chip(`${sign(o.trust)} de confianza`, o.trust > 0 ? 'good' : 'bad') : ''}
          ${chip(`+${o.heat} de calor`, o.heat <= 1 ? 'good' : '')}
          ${o.fooled ? chip('No se ha dado cuenta', 'warn') : ''}
          ${o.waits ? chip('Te dirá qué tal') : ''}
          ${o.lasts ? chip(`Tiene para ${o.lasts}`) : ''}
          ${o.isNew ? chip('Nuevo en tu agenda', 'good') : ''}
        </ul>
        <button data-deal="close">Seguir</button>`;
    say(o.line, o.left || o.bad ? 'angry' : 'happy');
    const btn = $('.deal-result button');
    if (btn) btn.focus({ preventScroll: true });
  }

  // --- ABRIR Y CERRAR ---
  function open(state, msgId, onDone) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg || msg.status !== 'accepted') return;
    close();
    const agreed = agreedOf(msg);
    const contact = (state.phone.contacts || []).find((c) => c.id === msg.contactId);
    const short = !msg.isTrap && msg.shortOffer > 0 && msg.shortOffer < agreed.price;
    d = { state, id: msgId, onDone, agreed, short, msgShort: msg.shortOffer, seed: msg.contactId || msg.sender, name: msg.sender, lot: null, grams: 0, drag: null, busy: false };
    startedAt[msgId] = startedAt[msgId] || Date.now();
    IC.Actions.openBag(state, msgId);
    const loc = IC.Catalog.STREET_LOCATIONS[msg.locationId] || {};
    const trust = contact ? Math.round(contact.trust || 0) : null;
    const face = trust === null || trust < 30 ? 'suspicious' : trust >= 70 ? 'happy' : 'neutral';
    const st = strain(agreed.strainId).name;
    const root = document.getElementById('modal-deal');
    root.innerHTML = `
      <div class="deal-box">
        <section class="deal-street" style="background-image:url('${loc.art || 'assets/scene_esquina.jpg'}')">
          <div class="deal-patrol"></div>
          <div class="deal-client" data-mood="${face}">${IC.Portraits.renderPortrait(d.seed, { size: 250, mood: face, name: msg.sender })}</div>
          <div class="deal-talk">
            <h2 id="deal-title">${esc(msg.sender)}</h2>
            <p class="deal-sub">${trust === null ? 'Primera vez que os veis' : `Confianza ${trust}`}</p>
            <p class="deal-bubble" aria-live="polite"></p>
          </div>
          <div class="deal-eyes" data-lvl="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/></svg><span></span><i></i></div>
          <button class="deal-x" data-deal="close" aria-label="Dejarlo para luego"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
        </section>
        <section class="deal-table">
          <div class="deal-pack"><h3>Lo que llevas</h3><div class="deal-slots"></div></div>
          <div class="deal-mid">
            <div class="deal-scale">
              <div class="deal-plate"></div>
              <div class="deal-body"><div class="deal-lcd"><strong>0</strong><span></span></div><button class="deal-back" data-deal="back">Quitar 1 g</button></div>
            </div>
            <p class="deal-note"></p>
          </div>
          <div class="deal-money"><h3>Su dinero</h3><button class="deal-cash"></button><div class="deal-owe"></div></div>
          <div class="deal-result" role="status"></div>
        </section>
      </div>`;
    root.classList.remove('hidden');
    paintPack();
    paintScale();
    paintCash();
    paintEyes();
    d.clock = setInterval(() => {
      if (!d || d.busy) return;
      const m = findMsg();
      if (!m || m.status !== 'accepted') {
        const name = d.name;
        close();
        IC.View.showToast(`${name} se ha cansado de esperar y se ha ido.`, 'error');
        return;
      }
      paintEyes();
    }, 250);
    // Con la poli delante no está para saludos
    if ($('.deal-street').dataset.patrol) return;
    say(
      short
        ? `Tío, solo llevo ${msg.shortOffer}€. ¿Te debo los otros ${agreed.price - msg.shortOffer}€?`
        : trust !== null && trust >= 70
        ? `¡Hombre! ¿Traes mis ${agreed.grams}g de ${st}?`
        : `¿Lo tienes? ${agreed.grams}g de ${st}, ${agreed.price}€. Rápido, anda.`
    );
  }

  function close() {
    if (!d) return;
    clearInterval(d.clock);
    clearTimeout(d.filling);
    if (d.drag) clearTimeout(d.drag.timer);
    if (!d.finished) IC.Actions.closeBag(d.state);
    d = null;
    const root = document.getElementById('modal-deal');
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  const root = document.getElementById('modal-deal');
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('click', onClick);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onUp);

  IC.Deal = { open, close, isOpen: () => !!d };
})(window);
