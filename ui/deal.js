// Imperio Criminal — ui/deal.js
// El pase en la calle: das las bolsas que traes de casa (la del encargo o chivatos sueltos) y coges el dinero. Puedes darle
// justo, de más, de menos u otra calidad: lo que pase lo decide IC.Actions.completePhoneMeetup. Embolsar es cosa de ui/bags.js.
// La ventana vive fuera de lo que se repinta con el reloj, así que un arrastre nunca se corta.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  const CLEAN_SECS = 9; // Hasta aquí nadie se fija
  const LOUD_SECS = 30; // Y a partir de aquí das el cante (los mismos límites que en core/actions.js)

  let d = null; // Pase abierto
  const startedAt = {}; // Cuándo sacaste la mochila con cada cliente: cerrar y abrir no reinicia el tiempo

  const $ = (sel) => document.querySelector(`#modal-deal ${sel}`);
  const strain = (id) => IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' };
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const findMsg = () => d.state.phone.messages.find((m) => m.id === d.id);
  // Lo que llevas encima: la bolsa que le has hecho, los chivatos y, si vienes de comprar, lo que aún va suelto
  function items() {
    const msg = findMsg();
    const right = (l) => (l.strainId !== d.agreed.strainId ? 2 : l.qualityId !== d.agreed.qualityId ? 1 : 0);
    const list = IC.Stash.list(d.state, 'out')
      .map((l) => Object.assign({ key: IC.Stash.keyOf(l), n: l.pack ? l.grams / l.pack : 0, off: !l.pack || l.pack > IC.Stash.POCKET }, l))
      .sort((a, b) => a.off - b.off || right(a) - right(b) || a.qualityId.localeCompare(b.qualityId) || a.pack - b.pack);
    return msg && msg.bag ? [Object.assign({ key: 'bag', pack: msg.bag.grams, n: 1 }, msg.bag)].concat(list) : list;
  }
  // Lo que tienes en la mano para darle: { key: cuántas }
  const lotOf = (l) => `${l.strainId}|${l.qualityId}`;
  const inHand = () => items().filter((l) => d.hand[l.key]);
  const { tenth, nice } = IC.Stash;
  const handGrams = () => tenth(inHand().reduce((n, l) => n + d.hand[l.key] * l.pack, 0));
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
    const exact = right && !l.off && l.qualityId === d.agreed.qualityId;
    const left = l.n - (d.hand[l.key] || 0);
    const name = l.key === 'bag' ? `Su bolsa` : esc(strain(l.strainId).name);
    const what = l.off ? 'sin embolsar' : esc(q.name);
    const art = l.off ? IC.Bags.icon(l, 74, IC.State.formatWeight(l.grams)) : IC.Bags.icon(Object.assign({}, l, { pack: l.key === 'bag' ? (l.grams < 5 ? 5 : l.grams < 15 ? 10 : 50) : l.pack }), 74, `${nice(l.pack)} g`);
    return `
      <button class="deal-bag ${exact ? 'exact' : right ? '' : 'other'} ${l.off ? 'dead' : ''}" style="--q:${q.color}" data-key="${l.key}" ${l.off ? 'disabled' : `data-lot="${l.key}"`} ${left <= 0 ? 'data-empty="1"' : ''} aria-label="${name}, ${what}, ${l.off ? IC.State.formatWeight(l.grams) : `${left} de ${nice(l.pack)} gramos`}">
        ${art}${l.n > 1 ? `<u>${left}</u>` : ''}
        <small>${name}<em>${what}</em></small>
      </button>`;
  }

  // --- PINTAR CADA ZONA ---
  function paintPack() {
    const list = items();
    const empty = Math.max(0, 6 - list.length);
    IC.Paint.into($('.deal-slots'), list.map(bagHtml).join('') + Array.from({ length: empty }, (_, i) => `<span class="deal-bag none" data-key="none${i}"></span>`).join(''));
  }

  function paintHand() {
    const want = d.agreed.grams;
    const grams = handGrams();
    const held = inHand();
    const v = held.length ? IC.Bags.verdict(d.state, findMsg() || {}, d.agreed, grams, held[0].qualityId) : null;
    const el = $('.deal-hand');
    el.classList.toggle('ok', !!v && v.ok);
    IC.Paint.into(el, `
      <div class="deal-held">${held
        .flatMap((l) => Array.from({ length: Math.min(12, d.hand[l.key]) }, (_, i) => `<button data-key="${l.key}-${i}" data-deal="back" data-id="${l.key}" aria-label="Guardar esta bolsa de ${nice(l.pack)} gramos">${IC.Bags.icon(Object.assign({}, l, { pack: l.key === 'bag' ? (l.grams < 5 ? 5 : l.grams < 15 ? 10 : 50) : l.pack }), held.length + d.hand[l.key] > 5 ? 50 : 66, `${nice(l.pack)} g`)}</button>`))
        .join('')}</div>
      <p class="deal-sum"><strong>${nice(grams)} g</strong> de ${want} g</p>`);
    const some = items().some((l) => !l.off && l.strainId === d.agreed.strainId);
    $('.deal-note').textContent = v ? v.text : some ? 'Toca la bolsa que le vas a dar, o arrástrala hasta aquí.' : `No llevas ${strain(d.agreed.strainId).name} en bolsas. Se embolsa en casa.`;
  }

  function paintCash() {
    const el = $('.deal-money');
    const ready = handGrams() > 0;
    const pays = d.short ? d.msgShort : d.agreed.price;
    el.classList.toggle('ready', ready);
    $('.deal-cash').disabled = !ready;
    $('.deal-cash').innerHTML = `${cashHtml(pays)}<strong>${IC.State.dots(pays)} €</strong>`;
    $('.deal-owe').innerHTML = d.short
      ? `<span>Y te deja a deber ${IC.State.dots(d.agreed.price - pays)} €</span><button data-deal="demand" ${ready ? '' : 'disabled'}>O los ${IC.State.dots(d.agreed.price)} € o nada</button>`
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
      if (cop) say(cop === 'here' ? pick(['¡La poli! ¡Guarda eso!', 'La patrulla. Rápido o me voy.']) : pick(['Oye, eso que viene, ¿no son luces azules?', 'Date prisa, que se oye una sirena.']), 'suspicious');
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

  // --- PASARLE LAS BOLSAS ---
  function repaint() {
    paintHand();
    paintPack();
    paintCash();
  }
  // Mete una bolsa en la mano. Solo se le da de una calidad: al coger de otra, lo que tenías vuelve a la mochila
  function put(key) {
    const l = items().find((x) => x.key === key);
    if (!l || l.off || d.busy || (d.hand[key] || 0) >= l.n) return false;
    const other = inHand()[0];
    if (other && lotOf(other) !== lotOf(l)) d.hand = {};
    if (handGrams() + l.pack > d.agreed.grams * 2 + 5) {
      $('.deal-note').textContent = 'Eso ya es demasiado para lo que habéis hablado.';
      return false;
    }
    d.hand[key] = (d.hand[key] || 0) + 1;
    sfx('drop');
    if (handGrams() > d.agreed.grams + IC.People.slack(d.agreed.grams)) mood('happy');
    repaint();
    return true;
  }

  function wrongStrain(key) {
    const name = strain(key.split('|')[0]).name;
    if (d.lastWrong === key) return;
    d.lastWrong = key;
    say(`¿${name}? Habíamos quedado en ${strain(d.agreed.strainId).name}.`, 'suspicious');
  }

  // Un toque con la mano vacía: si con tus chivatos salen los gramos justos, se cogen todos
  function tapBag(key) {
    const l = items().find((x) => x.key === key);
    if (!l || l.off) return;
    if (l.strainId !== d.agreed.strainId) {
      wrongStrain(key);
      return;
    }
    const bags = key === 'bag' || handGrams() > 0 ? [] : items().filter((x) => x.key !== 'bag' && !x.off && lotOf(x) === lotOf(l));
    const use = IC.Stash.combo(bags, d.agreed.grams);
    if (!use) {
      put(key);
      return;
    }
    const list = Object.keys(use).flatMap((p) => Array.from({ length: use[p] / p }, () => `${lotOf(l)}|${p}`));
    const step = () => {
      if (!d || !list.length || !put(list.shift())) return;
      d.filling = list.length ? setTimeout(step, 90) : null;
    };
    clearTimeout(d.filling);
    step();
  }

  const root = document.getElementById('modal-deal');
  IC.Bags.dragger(root, {
    pick(e) {
      if (!d || d.busy) return null;
      const bag = e.target.closest('.deal-bag[data-lot]');
      const cash = !bag && e.target.closest('.deal-cash');
      if ((!bag && !(cash && !cash.disabled)) || (bag && bag.dataset.empty)) return null;
      clearTimeout(d.filling);
      return bag ? { key: bag.dataset.lot, src: bag.querySelector('.zb-art'), into: () => $('.deal-hand') } : { key: null, src: cash, into: () => $('.deal-pack') };
    },
    lift: (g) => $('.deal-box').classList.add(g.key ? 'dragging-bag' : 'dragging-cash'),
    drop(g, broken) {
      if (!d) return;
      $('.deal-box').classList.remove('dragging-bag', 'dragging-cash');
      if (broken) return;
      if (!g.key) {
        if (!g.ghost || g.over) finish(true);
      } else if (!g.ghost) tapBag(g.key);
      else if (g.over) {
        const l = items().find((x) => x.key === g.key);
        if (l && l.strainId !== d.agreed.strainId) wrongStrain(g.key);
        else put(g.key);
      }
    },
  });

  function onClick(e) {
    if (!d) return;
    const b = e.target.closest('[data-deal]');
    if (b && !b.disabled) {
      const act = b.dataset.deal;
      if (act === 'close') close();
      else if (act === 'demand') finish(false);
      else if (act === 'back' && !d.busy && d.hand[b.dataset.id]) {
        d.hand[b.dataset.id] -= 1;
        if (!d.hand[b.dataset.id]) delete d.hand[b.dataset.id];
        sfx('click');
        repaint();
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
    const held = inHand();
    if (d.busy || !held.length) return;
    d.busy = true;
    clearTimeout(d.filling);
    const deal = d;
    const packs = held.map((l) => `${l.key === 'bag' ? 'bag' : l.pack}:${d.hand[l.key]}`).join(';');
    const res = IC.Actions.completePhoneMeetup(d.state, d.id, credit, IC.State.nowSec(), held[0].qualityId, handGrams(), Math.round(secsSoFar()), packs);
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
        <strong>+${IC.State.dots(o.paid)} €</strong>
        <ul>
          ${o.owed > 0 ? chip(`Te debe ${IC.State.dots(o.owed)} €`, 'warn') : ''}
          ${o.trust ? chip(`${sign(o.trust)} de confianza`, o.trust > 0 ? 'good' : 'bad') : ''}
          ${chip(`+${o.heat} de calor`, o.heat <= 1 ? 'good' : '')}
          ${o.fooled ? chip('No se ha dado cuenta', 'warn') : ''}
          ${o.unseen ? chip('No ha visto que va de más') : ''}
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
    d = { state, id: msgId, onDone, agreed, short, msgShort: msg.shortOffer, seed: msg.contactId || msg.sender, name: msg.sender, hand: {}, busy: false };
    startedAt[msgId] = startedAt[msgId] || Date.now();
    IC.Actions.openBag(state, msgId);
    const loc = IC.Catalog.STREET_LOCATIONS[msg.locationId] || {};
    const trust = contact ? Math.round(contact.trust || 0) : null;
    const face = trust === null || trust < 30 ? 'suspicious' : trust >= 70 ? 'happy' : 'neutral';
    const st = strain(agreed.strainId).name;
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
            <div class="deal-hand"></div>
            <p class="deal-note"></p>
          </div>
          <div class="deal-money"><h3>Su dinero</h3><button class="deal-cash"></button><div class="deal-owe"></div></div>
          <div class="deal-result" role="status"></div>
        </section>
      </div>`;
    root.classList.remove('hidden');
    repaint();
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
        ? `Oye, solo llevo ${IC.State.dots(msg.shortOffer)}€. ¿Te debo los otros ${IC.State.dots(agreed.price - msg.shortOffer)}€?`
        : trust !== null && trust >= 70
        ? `¡Hombre! ¿Traes mis ${agreed.grams}g de ${st}?`
        : `¿Lo tienes? ${agreed.grams}g de ${st}, ${IC.State.dots(agreed.price)}€. Rápido, anda.`
    );
  }

  function close() {
    if (!d) return;
    clearInterval(d.clock);
    clearTimeout(d.filling);
    if (!d.finished) IC.Actions.closeBag(d.state);
    d = null;
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  root.addEventListener('click', onClick);

  IC.Deal = { open, close, isOpen: () => !!d };
})(window);
