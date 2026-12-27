// Imperio Criminal — ui/haggle.js
// Comprar por lotes desde que tienes un local. Primero, tu oferta: hasta cuánto te gastas y cuántos gramos quieres, y se ve
// qué te llega de su mesa. Luego cierras así o le aprietas: lo que sacas sube solo hasta que tocas «¡Trato!» o él se planta.
// Las reglas están en core/haggle.js, los gestos y lo que dicen en data/haggle.js, y los estilos en haggle.css. La cabecera,
// la mesa con sus bolsas y lo que le debes son las mismas piezas que en la Era I (ui/dealer.js).
// También pinta la sección Comprar de Tu banda.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const H = IC.Haggle;
  const D = IC.DealerUI;

  const LEAD = 1100; // Lo que tarda en empezar: da tiempo a poner el dedo en el botón
  const ROOKIE = 2; // Los primeros tratos se explican
  const CALM = 650; // Al cerrar, un segundo toque sin querer no se salta el resultado
  const POINTS = 44; // Puntos con los que se dibuja la línea

  const esc = (s) => IC.View.util.esc(s);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const euros = (n) => `${IC.State.dots(Math.round(n))}\u00a0€`;
  const grams = (n) => (n > 999 ? IC.State.formatWeight(n) : `${Math.round(n)}\u00a0g`);
  const perGram = (n) => `${(Math.round(n * 10) / 10).toLocaleString('es-ES', { useGrouping: 'always' })}\u00a0€/g`;
  const strain = (id) => IC.Catalog.WEED_STRAINS[id].name;
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id];
  const street = (l) => IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);
  const bud = (l, size) => IC.Plants.renderBudIcon(l.strainId, l.qualityId, size);
  const face = (def, size, mood) => IC.Portraits.renderPortrait(def.id, { size, mood: mood || 'neutral', name: def.dealerName });
  const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const note = (...args) => IC.FX && IC.FX.note && IC.FX.note(...args);
  const body = () => document.getElementById('dealer-modal-body');
  const modal = () => document.getElementById('modal-dealer');
  const isOpen = () => !modal().classList.contains('hidden');
  const $ = (sel) => body().querySelector(sel);
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICON = {
    minus: SVG('M6 12h12'),
    plus: SVG('M12 6v12M6 12h12'),
  };

  // Lo que pone main.js: { state(), whenDone(res, fn), done(res, sonido) }
  let hooks = null;

  // =========================================================================
  // TU OFERTA
  // =========================================================================
  let on = null; // { id, money: hasta cuánto te gastas, grams, slotId: lo que te da, credit: que te fíe la mitad }
  let sent = false; // Ya has mandado algo y no ha vuelto (de invitado tarda un poco)

  const moneyStep = (max) => (max <= 400 ? 5 : max <= 1500 ? 10 : max <= 6000 ? 50 : max <= 20000 ? 100 : 500);
  const gramStep = (max) => (max <= 150 ? 5 : max <= 700 ? 10 : max <= 2500 ? 50 : 100);

  // Entre qué puedes elegir con el dinero que tienes y lo que hay en la mesa
  function limits(state) {
    const lots = H.onSale(state, on.id);
    const least = H.leastOf(state, on.id);
    const most = Math.max(least, Math.min(H.mostOf(state, on.id), Math.max(0, ...lots.map((l) => l.stockGrams))));
    const cash = Math.max(0, Math.floor(state.cash));
    const fia = H.creditOf(state, on.id);
    const funds = on.credit ? Math.max(cash, Math.min(cash, fia) * 2) : cash;
    const low = Math.min(...lots.map((l) => H.priceOf(state, on.id, l, least)));
    const top = Math.max(...lots.map((l) => H.priceOf(state, on.id, l, Math.min(most, l.stockGrams))));
    const high = Math.max(low, Math.min(funds, top));
    return { lots, least, most, cash, fia, funds, low, high, mStep: moneyStep(high), gStep: gramStep(most) };
  }
  // Puede fiarte la mitad de esto
  const lends = (L, price) => Math.floor(price / 2) <= L.fia && price - Math.floor(price / 2) <= L.cash;

  // Deja la oferta dentro de lo posible y busca lo mejor que te da por ella
  function fix(state) {
    const L = limits(state);
    if (!L.lots.length) return Object.assign(L, { rows: [], hit: null });
    on.grams = clamp(Math.round(on.grams), L.least, L.most);
    on.money = clamp(Math.round(on.money), L.low, L.high);
    const rows = H.offers(state, on.id, on.money, on.grams);
    const hit = rows.find((r) => r.ok && r.lot.slotId === on.slotId) || rows.find((r) => r.ok) || null;
    on.slotId = hit ? hit.lot.slotId : '';
    if (on.credit && !(hit && lends(L, hit.price))) {
      on.credit = false;
      return fix(state);
    }
    return Object.assign(L, { rows, hit });
  }

  // Con qué se empieza: algo que te puedas permitir sin vaciar la caja
  function fresh(state, id) {
    on = { id, money: 0, grams: 0, slotId: '', credit: false };
    const L = limits(state);
    if (!L.lots.length) return;
    on.grams = clamp(Math.round(L.most / 20) * 10, L.least, L.most);
    on.money = clamp(Math.floor(L.cash * 0.6), L.low, L.high);
    while (on.grams > L.least && !H.offers(state, id, on.money, on.grams).some((r) => r.ok)) on.grams = Math.max(L.least, on.grams - 5);
    const { hit } = fix(state);
    if (hit) on.money = hit.price;
  }

  // Tocas una variedad: la oferta se ajusta a lo que pide por ella
  function want(state, slotId) {
    const L = limits(state);
    const lot = L.lots.find((l) => l.slotId === slotId);
    if (!lot) return;
    let n = Math.min(on.grams, lot.stockGrams, L.most);
    while (n > L.least && H.priceOf(state, on.id, lot, n) > L.funds) n = Math.max(L.least, Math.ceil(n / 5) * 5 - 5);
    const price = H.priceOf(state, on.id, lot, n);
    if (price > L.funds) return;
    Object.assign(on, { grams: n, money: price, slotId });
  }

  function step(state, id, n) {
    const L = limits(state);
    const s = id === 'money' ? L.mStep : L.gStep;
    on[id] = n > 0 ? (Math.floor(on[id] / s) + 1) * s : (Math.ceil(on[id] / s) - 1) * s;
    on.slotId = '';
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  // Una barra con su menos y su más. note: si has llegado al tope, cuál es
  function control(id, pic, label, value, shown, min, max, stepBy, note) {
    const lo = Math.floor(min / stepBy) * stepBy;
    const hi = Math.ceil(max / stepBy) * stepBy;
    const p = hi > lo ? clamp(((value - lo) / (hi - lo)) * 100, 0, 100) : 100;
    return `
      <div class="hg-ctl" data-key="ctl-${id}">
        ${pic}
        <label for="hg-${id}">${label}</label>
        <button data-hg="step" data-key="${id}-less" data-id="${id}" data-n="-1" aria-label="Menos" ${value <= min ? 'disabled' : ''}>${ICON.minus}</button>
        <input type="range" id="hg-${id}" data-hg-set="${id}" min="${lo}" max="${hi}" step="${stepBy}" value="${value}" style="--p:${p.toFixed(1)}%" aria-valuetext="${shown}" ${hi > lo ? '' : 'disabled'}>
        <button data-hg="step" data-key="${id}-more" data-id="${id}" data-n="1" aria-label="Más" ${value >= max ? 'disabled' : ''}>${ICON.plus}</button>
        <output for="hg-${id}">${shown}${note ? `<small>${note}</small>` : ''}</output>
      </div>`;
  }

  // Una variedad de la mesa. r: lo que pide por los gramos que quieres; sin r, solo se enseña
  function lotOf(state, l, talk, r, L) {
    const tag = talk.notes[l.slotId];
    if (!r) return D.lot(l, { tag, price: perGram(street(l)), small: 'en la calle' });
    const never = !r.ok && H.priceOf(state, on.id, l, L.least) > L.funds; // Ni gastándotelo todo
    return D.lot(l, {
      attrs: 'data-hg="lot"',
      on: on.slotId === l.slotId,
      far: !r.ok,
      off: never,
      tag,
      price: r.short ? `Solo ${grams(l.stockGrams)}` : euros(r.price),
      small: r.short ? '' : never ? 'No te llega' : perGram(r.price / on.grams),
    });
  }

  // De más cara a más barata. Lo que no te llega se queda en su lado de la mesa, al otro lado de la raya de tiza
  function table(state, def, o, talk, still) {
    let lots = '';
    if (still) {
      const stock = (state.street.employers[on.id].stock || []).filter((l) => l.stockGrams > 0);
      lots = stock.sort((a, b) => street(b) - street(a)).map((l) => lotOf(state, l, talk)).join('');
    } else {
      const at = o.rows.findIndex((r) => r.price <= on.money);
      const line = `<li class="hg-line" data-key="line"><span>${at < 0 ? `Con ${euros(on.money)} no te llega a nada` : `Con ${euros(on.money)} llegas hasta aquí`}</span></li>`;
      // Si te llega para todo, la raya sobra
      lots = o.rows.map((r, i) => (i && i === at ? line : '') + lotOf(state, r.lot, talk, r, o)).join('') + (at < 0 ? line : '');
    }
    return D.table(def, talk, { lots });
  }

  function offer(o, v) {
    const all = on.money >= o.high && o.high >= o.funds;
    const top = on.grams >= o.most && o.most >= v.most; // Si en la mesa hay menos de lo que te vendería, no es cosa suya
    return `
      <section class="hg-offer" data-key="offer">
        ${control('money', IC.HudUI.icon('fajo'), 'Te gastas hasta', on.money, euros(on.money), o.low, o.high, o.mStep, all ? 'todo' : '')}
        ${control('grams', D.art('bascula'), 'Quieres', on.grams, grams(on.grams), o.least, o.most, o.gStep, top ? 'su tope' : '')}
      </section>`;
  }

  // Lo que te da por eso, y cómo cerrarlo
  function closing(o) {
    const l = o.hit && o.hit.lot;
    const off = l ? '' : 'disabled';
    const sum = l
      ? `${D.bag(l, on.grams)}<p><strong>${grams(on.grams)} de ${esc(strain(l.strainId))}</strong><span><b>${euros(o.hit.price)}</b><small class="dl-street">${D.art('farola')}<span>En la calle, <b>${euros(street(l) * on.grams)}</b></span></small></span></p>`
      : `${D.art('vacia')}<p><strong>Con ${euros(on.money)} no te llega</strong><span>Pide menos de ${grams(on.grams)} o pon más dinero.</span></p>`;
    return `
      <section class="hg-close" data-key="close">
        <div class="hg-sum">${sum}</div>
        <div class="hg-btns">
          <button class="pt-go" data-hg="push" data-id="grams" ${off}>${D.art('pesa')}<span>Más gramos</span></button>
          <button class="pt-go" data-hg="push" data-id="money" ${off}>${IC.HudUI.icon('fajo')}<span>Una rebaja</span></button>
          <button class="pt-go calm" data-hg="deal" ${off}>${D.art('apreton')}<span>Cerrar así</span></button>
        </div>
      </section>`;
  }

  // Que te fíe la mitad. Si hoy no puede ser, por qué
  function credit(o, v, rel) {
    const price = o.hit ? o.hit.price : 0;
    const half = Math.floor(price / 2);
    const can = !!price && lends(o, price);
    const small = on.credit
      ? `Pagas ${euros(price - half)} ahora y ${euros(half * H.FEE)} antes de ${v.hours} horas`
      : rel.debt > 0
      ? 'Antes, págale lo que le debes'
      : !o.fia
      ? 'Aún no se fía tanto de ti'
      : can || !price
      ? `Le devuelves un ${Math.round((H.FEE - 1) * 100)}\u00a0% más`
      : `Te adelanta ${euros(o.fia)} como mucho`;
    return `<label class="hg-credit ${can ? '' : 'off'}" data-key="credit"><input type="checkbox" data-hg-set="credit" ${on.credit ? 'checked' : ''} ${can ? '' : 'disabled'}><span>Que te fíe la mitad<small>${small}</small></span></label>`;
  }

  // Lo que arriesgas al apretarle y lo que sabes de él: [título, texto]. Sale al tocar el ojo
  function known(state, id) {
    const v = H.view(state, id);
    return v.knows
      ? ['Ya le tienes calado', `Cuando ${lower(v.knows)}, está a punto de plantarse.`]
      : ['Fíjate mientras le aprietas', `Antes de plantarse suele escapársele un gesto. Si se planta, te quita un ${Math.round((1 - H.LESS) * 100)}\u00a0% o te cobra un ${Math.round((H.MORE - 1) * 100)}\u00a0% más.`];
  }
  function eye(state, id, v) {
    const [title, text] = known(state, id);
    return `<button class="hg-know ${v.knows ? 'yes' : ''}" data-action="dl-tip" data-id="know">${D.art('ojo')}<span class="hd-sr">${title}: ${esc(lower(text))}</span></button>`;
  }

  // Cuando hoy no se puede negociar: por qué y, si ya habéis cerrado, qué te has llevado
  const notice = (pic, title, text, button) => `
        <article class="pt-card hg-wait" data-key="wait">${pic}<div><h3>${title}</h3><p>${text}</p></div>${button || ''}</article>`;
  const lotLine = (l) => `${grams(l.grams)} de ${esc(strain(l.strainId))} por ${euros(l.money)}`;
  function waiting(v) {
    if (!v.done) return notice(IC.HudUI.icon('reloj'), 'Ahora no puede ser', esc(v.stop));
    return v.last ? notice(D.bag(v.last, v.last.grams), 'Hoy ya habéis cerrado', `${lotLine(v.last)}.<small>${esc(v.stop)}</small>`) : notice(IC.HudUI.icon('candado'), 'Hoy no hay más tratos', esc(v.stop));
  }

  const see = (el) => el && el.scrollIntoView({ block: 'nearest' });

  function render(state, def, rel, talk, el, quiet) {
    if (g) return; // Mientras le aprietas no se toca nada
    const v = H.view(state, def.id);
    const opening = !on || on.id !== def.id;
    if (opening) fresh(state, def.id);
    const left = v.run; // Un trato que dejaste a medias (al recargar la página)
    const open = !v.stop && !left;
    const o = open ? fix(state) : null;
    const none = open && !o.lots.length;
    const poor = open && !none && o.funds < o.low;
    const still = !open || none || poor;
    const side = left
      ? notice(D.bag(left, left.grams), 'Habías dejado un trato a medias', `${lotLine(left)}.`, `<button class="pt-go" data-hg="settle" data-id="${left.id}">${D.art('apreton')}<span>Cerrarlo así</span></button>`)
      : v.stop
      ? waiting(v)
      : none
      ? notice(D.art('vacia'), 'No le queda bastante para un trato', 'Pregúntale si tiene algo más o vuelve cuando traiga género.')
      : poor
      ? notice(IC.HudUI.icon('fajo'), 'No te llega', `Lo mínimo son ${grams(o.least)}, y lo más barato cuesta ${euros(o.low)}.`)
      : `<article class="pt-card hg-sheet" data-key="sheet">${offer(o, v)}${closing(o)}${credit(o, v, rel)}</article>`;
    D.put(
      el,
      def,
      'lots',
      `${D.head(state, def, rel, talk, { line: rel.lastDialogue || def.greeting, you: talk.last, asks: D.asks(state, talk) })}
      ${D.trust(def, rel, talk, IC.Road.priceMult(state, def.id), eye(state, def.id, v))}
      <div class="gs-main-area">
        ${D.board(def, `${D.debt(state, def, rel)}${table(state, def, o, talk, still)}${D.goods(state, def)}`)}
        <div class="gs-side">${side}</div>
      </div>`,
      quiet
    );
    drawn = signature(state);
    // Lo que te llevas, a la vista aunque haya otras más caras por delante
    if (opening) requestAnimationFrame(() => see(el.querySelector('.hg-lot.on')));
  }

  // =========================================================================
  // APRETARLE
  // =========================================================================
  // { def, run, t: segundos que llevas, last, raf, mode, shown: gestos ya hechos, beep, cutAt, knows, res }
  // mode: ready (aún no ha empezado) | lead | play | pause | wait | end
  let g = null;

  const covered = () => IC.PoliceUI.isOpen() || IC.JobsUI.isOpen() || !document.getElementById('modal-event').classList.contains('hidden');
  const busy = () => !!g && g.mode !== 'end' && g.mode !== 'ready';
  const shownNow = (x) => (g.run.mode === 'grams' ? grams(g.run.grams * x) : euros(g.run.money / x));
  const against = () => (g.run.mode === 'grams' ? `por ${euros(g.run.money)}` : `por ${grams(g.run.grams)}`);

  function speak(line) {
    const el = $('#hg-face .npc-sprite-frame');
    if (el && IC.FX && IC.FX.triggerSpriteTalk) IC.FX.triggerSpriteTalk(el, g.def.id, line, g.def.dealerName);
  }
  function bubble(text, kind) {
    const el = $('#hg-bubble');
    el.className = `hg-bubble ${kind}`;
    el.textContent = text;
    void el.offsetWidth; // Que la animación vuelva a empezar
    el.classList.add('pop');
  }

  function paintRun() {
    const { def, run } = g;
    const el = body();
    el.dataset.mode = 'run';
    el.innerHTML = `
      <div class="hg-run" data-way="${run.mode}">
        <div class="dl-scene hg-stage" data-who="${def.id}">
          <div class="gs-face"><div id="hg-face">${face(def, 172, 'neutral')}</div></div>
          <p class="hg-bubble" id="hg-bubble" aria-live="polite"></p>
        </div>
        <div class="hg-chart ${D.top(def)}" id="hg-chart">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="fill"/><path class="ghost"/><path class="edge"/><path class="line"/></svg>
          <div class="hg-red" id="hg-red"><span>Pasada la raya, no hay trato</span></div>
          <div class="hg-cut hidden" id="hg-cut"></div>
          <div class="hg-tip" id="hg-tip">${run.mode === 'grams' ? '' : IC.HudUI.icon('fajo')}</div>
          <p class="hg-num"><b id="hg-num"></b><span>${against()}</span></p>
        </div>
        <div class="hg-foot" id="hg-foot"></div>
      </div>`;
    draw();
  }

  // Lo que se le lleva sacado, dibujado. reveal: hasta qué segundo se enseña lo que habría pasado
  function draw(reveal) {
    const up = g.run.mode === 'grams';
    const end = Math.max(g.t, reveal || 0);
    const span = Math.max(4.5, end / 0.84);
    const lift = (x) => (up ? x - 1 : 1 - 1 / x);
    const most = Math.max(up ? 0.3 : 0.22, lift(H.gainAt(end)) / 0.8);
    const X = (t) => 9 + (t / span) * 91;
    const Y = (x) => (up ? 88 - (lift(x) / most) * 74 : 12 + (lift(x) / most) * 74);
    const path = (a, b) => {
      let d = '';
      for (let i = 0; i <= POINTS; i += 1) {
        const t = a + ((b - a) * i) / POINTS;
        d += `${i ? 'L' : 'M'}${X(t).toFixed(2)} ${Y(H.gainAt(t)).toFixed(2)}`;
      }
      return d;
    };
    const x = H.gainAt(g.t);
    const line = path(0, g.t);
    $('.hg-chart .line').setAttribute('d', line);
    $('.hg-chart .edge').setAttribute('d', line);
    $('.hg-chart .fill').setAttribute('d', `${line}L${X(g.t).toFixed(2)} ${up ? 100 : 0}L${X(0).toFixed(2)} ${up ? 100 : 0}Z`);
    $('.hg-chart .ghost').setAttribute('d', reveal > g.t ? path(g.t, reveal) : '');
    const tip = $('#hg-tip');
    tip.style.left = `${X(g.t).toFixed(2)}%`;
    tip.style.top = `${Y(x).toFixed(2)}%`;
    // La bolsa engorda con lo que le sacas y el fajo que le das adelgaza
    if (up && g.bag !== D.bagFor(g.run.grams * x)) {
      g.bag = D.bagFor(g.run.grams * x);
      tip.innerHTML = D.bag(g.run, g.run.grams * x);
    }
    tip.style.setProperty('--k', (up ? Math.min(1.45, 0.9 + (x - 1) * 0.5) : Math.max(0.66, 1.2 / x)).toFixed(2));
    const red = $('#hg-red');
    const y = Y(H.BREAK);
    red.classList.toggle('hidden', y < 4 || y > 96);
    red.style.top = `${y.toFixed(2)}%`;
    if (reveal) {
      const cut = $('#hg-cut');
      cut.classList.remove('hidden');
      cut.style.left = `${X(reveal).toFixed(2)}%`;
      cut.style.top = `${Y(H.gainAt(reveal)).toFixed(2)}%`;
    }
    $('.hg-run').style.setProperty('--heat', clamp((x - 1) / 0.9, 0, 1).toFixed(3));
    const text = shownNow(x);
    const num = $('#hg-num');
    if (num.textContent !== text) num.textContent = text;
  }

  function foot(html) {
    $('#hg-foot').innerHTML = html;
  }
  const stopButton = (off) => `
    ${g.knows ? `<p class="hg-eye">${D.art('ojo')}<span>Ojo cuando ${esc(lower(g.knows))}</span></p>` : ''}
    <button class="pt-go hg-stop" data-hg="stop" ${off ? 'disabled' : ''}>${D.art('apreton')}<span>¡Trato!</span></button>`;

  function setMode(mode) {
    g.mode = mode;
    $('.hg-run').dataset.mode = mode;
    cancelAnimationFrame(g.raf);
    if (mode === 'lead') {
      foot(stopButton(true));
      const mine = g;
      setTimeout(() => g === mine && g.mode === 'lead' && setMode('play'), LEAD);
    } else if (mode === 'play') {
      foot(stopButton());
      $('[data-hg="stop"]').focus({ preventScroll: true });
      g.last = 0;
      g.raf = requestAnimationFrame(loop);
    } else if (mode === 'pause') foot('<button class="pt-go hg-stop" data-hg="resume"><span>Seguir</span></button>');
  }

  function loop(ts) {
    if (!g || g.mode !== 'play') return;
    if (covered()) return setMode('pause');
    const dt = g.last ? Math.min(0.1, (ts - g.last) / 1000) : 0;
    g.last = ts;
    g.t = Math.min(g.cutAt, g.t + dt);
    while (g.shown < g.run.show.length && g.run.show[g.shown][0] <= g.t) gesture(g.run.show[g.shown++][1]);
    draw();
    const x = H.gainAt(g.t);
    if (x >= g.beep) {
      note(240 + (x - 1) * 460, 70, 'sine', 0.035);
      g.beep = x + 0.04;
    }
    if (g.t >= g.cutAt) return finish(true);
    g.raf = requestAnimationFrame(loop);
  }

  // Algo que hace mientras le aprietas. Uno de sus gestos le delata
  function gesture(i) {
    const t = IC.HaggleData.WHO[g.def.id].tells[i];
    if (!t) return;
    bubble(t.text, 'does');
    const el = $('#hg-face');
    el.className = '';
    void el.offsetWidth;
    el.className = `mv-${t.move}`;
    note(170, 110, 'triangle', 0.05);
    if (navigator.vibrate && !calm()) navigator.vibrate(12);
  }

  function finish(planted) {
    if (!g || g.mode !== 'play') return;
    setMode('wait');
    if (planted) {
      bubble('¡Se planta!', 'does');
      $('#hg-face').className = 'mv-shake';
      $('.hg-run').classList.add('bust');
    }
    foot(`<button class="pt-go hg-stop" disabled>${D.art('apreton')}<span>¡Trato!</span></button>`);
    const mine = g;
    hooks.whenDone(IC.Actions.haggleEnd(hooks.state(), g.def.id, g.run.id, Math.round((planted ? g.cutAt : g.t) * 1000)), (res) => {
      if (g !== mine) return;
      if (!res || !res.ok) {
        reset();
        hooks.done(res, 'click');
        return;
      }
      ended(res, planted);
      hooks.done(Object.assign({}, res, { message: '' }), res.kind === 'broke' || res.kind === 'none' ? 'alert' : planted ? 'click' : 'cash');
    });
  }

  // Lo que ha salido, en una frase
  function outcome(r) {
    const what = `${grams(r.grams)} por ${euros(r.money)}`;
    const moreG = r.grams - r.asked.grams;
    const lessE = r.asked.money - r.money;
    if (r.kind === 'broke') return { tone: 'bad', title: 'No hay trato', text: 'Has apretado demasiado. Hoy ya no te vende nada.' };
    if (r.kind === 'none') return { tone: 'bad', title: 'No hay trato', text: 'Ya no tenías con qué pagarle o dónde guardarlo.' };
    if (r.kind === 'less') return { tone: 'bad', title: what, text: `Se ha plantado y te quita ${grams(-moreG)}.` };
    if (r.kind === 'more') return { tone: 'bad', title: what, text: `Se ha plantado y te cobra ${euros(-lessE)} más.` };
    if (r.kind === 'base') return { tone: '', title: what, text: 'Lo hablado, ni más ni menos.' };
    return { tone: 'good', title: what, text: r.mode === 'grams' ? `Le has sacado ${grams(moreG)} más.` : `Le has sacado ${euros(lessE)} de rebaja.` };
  }

  function ended(res, planted) {
    g.res = res;
    g.calm = performance.now() + CALM;
    const mood = res.kind === 'broke' ? 'angry' : planted || res.x > 1.35 ? 'suspicious' : 'happy';
    $('#hg-face').className = '';
    $('#hg-face').innerHTML = face(g.def, 172, mood);
    bubble(res.say, 'says');
    speak(res.say);
    const o = outcome(res);
    const facts = [];
    const fact = (pic, text, cls) => facts.push(`<li class="${cls || ''}">${pic}<span>${text}</span></li>`);
    if (res.trust) fact(D.art('apreton'), `${res.trust > 0 ? '+' : '−'}${Math.abs(res.trust)} de confianza`, res.trust > 0 ? 'up' : 'down');
    if (!planted && res.kind !== 'none') fact(IC.HudUI.icon('candado'), `Se plantaba en ${res.mode === 'grams' ? grams(res.far) : euros(res.far)}`);
    if (res.owe) fact(D.art('pagare'), `Le debes ${euros(res.owe)}. ${esc(res.due)}`);
    if (res.learnt) fact(D.art('ojo'), `Le has calado: cuando ${esc(lower(res.tell))}, está a punto de plantarse.`, 'eye');
    else if (res.tell && res.left > 0) fact(D.art('ojo'), `Te has fijado en que ${esc(lower(res.tell))}. Puede que signifique algo.`, 'eye');
    setMode('end');
    foot(`
      <article class="pt-card hg-out ${o.tone}"><h3>${o.title}</h3><p>${o.text}</p>${facts.length ? `<ul>${facts.join('')}</ul>` : ''}</article>
      <button class="pt-go hg-stop" data-hg="end"><span>Listo</span></button>`);
    $('[data-hg="end"]').focus({ preventScroll: true });
    if (!planted) reveal();
  }

  // Lo que habría pasado si llegas a esperar
  function reveal() {
    const to = g.cutAt;
    const from = g.t;
    if (to - from < 0.05) return;
    const mine = g;
    const t0 = performance.now();
    const run = calm() ? 1 : 750;
    (function next() {
      if (g !== mine) return;
      const k = Math.min(1, (performance.now() - t0) / run);
      draw(from + (to - from) * (1 - (1 - k) * (1 - k)));
      if (k < 1) requestAnimationFrame(next);
    })();
  }

  // =========================================================================
  // LO QUE TOCAS
  // =========================================================================
  // De invitado la respuesta tarda un momento: hasta que llega no se manda nada más
  function send(res, fn) {
    sent = true;
    hooks.whenDone(res, (r) => {
      sent = false;
      fn(r);
    });
  }

  function deal(state) {
    const { hit } = fix(state);
    if (!hit || sent) return;
    send(IC.Actions.haggleDeal(state, on.id, hit.lot.slotId, hit.price, on.grams, on.credit), (res) => {
      if (res.ok) on = null;
      hooks.done(res, 'cash');
    });
  }

  // Los primeros tratos se explican antes de empezar
  function push(state, mode) {
    const { hit } = fix(state);
    if (!hit || sent) return;
    const deals = IC.Supplier.list(state).reduce((n, d) => n + ((state.street.employers[d.id].deal || {}).n || 0), 0);
    const def = IC.Catalog.STREET_EMPLOYERS[on.id];
    if (deals >= ROOKIE) return begin(state, mode);
    g = { def, run: { mode, strainId: hit.lot.strainId, qualityId: hit.lot.qualityId, grams: on.grams, money: hit.price, show: [] }, t: 0, raf: 0, mode: 'ready' };
    paintRun();
    $('.hg-run').dataset.mode = 'ready';
    bubble('A ver, dime.', 'says');
    foot(`
      <ul class="hg-rules">
        <li>${mode === 'grams' ? D.art('pesa') : IC.HudUI.icon('fajo')}<span>Cada segundo le sacas más. Toca <b>¡Trato!</b> cuando te parezca bien.</span></li>
        <li>${D.art('vacia')}<span>Si se planta antes, ${mode === 'grams' ? `te quita un ${Math.round((1 - H.LESS) * 100)}\u00a0%` : `te cobra un ${Math.round((H.MORE - 1) * 100)}\u00a0% más`}. Pasada la raya roja, no hay trato.</span></li>
        <li>${D.art('ojo')}<span>Fíjate en sus gestos: hay uno que avisa de que va a plantarse.</span></li>
      </ul>
      <div class="hg-two">
        <button class="pt-go calm" data-hg="back"><span>Volver</span></button>
        <button class="pt-go" data-hg="go" data-id="${mode}"><span>Empezar</span></button>
      </div>`);
    $('[data-hg="go"]').focus({ preventScroll: true });
  }

  function begin(state, mode) {
    const { hit } = fix(state);
    if (!hit || sent) return;
    const def = IC.Catalog.STREET_EMPLOYERS[on.id];
    const { knows } = H.view(state, on.id);
    send(IC.Actions.haggleStart(state, on.id, hit.lot.slotId, hit.price, on.grams, mode, on.credit), (res) => {
      if (!res.ok) {
        g = null;
        hooks.done(res, 'click');
        return;
      }
      g = { def, run: res.run, t: 0, last: 0, raf: 0, mode: 'lead', shown: 0, beep: 1.04, cutAt: H.timeAt(res.run.cut), knows, res: null };
      paintRun();
      bubble(res.say, 'says');
      speak(res.say);
      setMode('lead');
    });
  }

  // Lo dejaste a medias: os quedáis con lo hablado
  function settle(state, runId) {
    if (sent) return;
    send(IC.Actions.haggleEnd(state, on.id, runId, 0), (res) => {
      on = null;
      hooks.done(Object.assign({}, res, res.ok ? { message: `${grams(res.grams)} por ${euros(res.money)}.` } : {}), 'cash');
    });
  }

  function back() {
    const id = g ? g.def.id : on && on.id;
    const over = g && g.mode === 'end';
    g = null;
    if (over) on = null;
    if (id) IC.View.renderDealerModal(hooks.state(), id, false);
  }

  function reset() {
    if (g) cancelAnimationFrame(g.raf);
    g = null;
    on = null;
    sent = false;
  }

  const again = (quiet) => IC.View.renderDealerModal(hooks.state(), on.id, false, quiet);
  let waitingPaint = 0;
  function changed(el) {
    const id = el.dataset.hgSet;
    if (id === 'credit') on.credit = el.checked;
    else {
      const L = limits(hooks.state());
      on[id] = clamp(Number(el.value), id === 'money' ? L.low : L.least, id === 'money' ? L.high : L.most);
      on.slotId = '';
      const lo = Number(el.min);
      const hi = Number(el.max);
      el.style.setProperty('--p', `${(((Number(el.value) - lo) / Math.max(1, hi - lo)) * 100).toFixed(1)}%`);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const el = modal();
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || !g || g.mode !== 'play' || !e.target.closest('[data-hg="stop"]')) return;
      e.preventDefault();
      finish(false);
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-hg]');
      if (!b || b.disabled || !hooks) return;
      const state = hooks.state();
      const what = b.dataset.hg;
      if (what === 'stop') {
        if (e.detail === 0) finish(false); // Con el teclado llega un clic sin puntero
        return;
      }
      if (what === 'end' && g && performance.now() < g.calm) return;
      if (IC.FX) IC.FX.playSfx('click');
      if (what === 'go') begin(state, b.dataset.id);
      else if (what === 'resume') setMode('play');
      else if (what === 'back' || what === 'end') back();
      else if (what === 'deal') deal(state);
      else if (what === 'push') push(state, b.dataset.id);
      else if (what === 'settle') settle(state, b.dataset.id);
      else if (on) {
        if (what === 'lot') want(state, b.dataset.id);
        else if (what === 'step') step(state, b.dataset.id, Number(b.dataset.n));
        again(false);
        if (what === 'lot') see($('.hg-lot.on')); // Al cruzar la raya cambia de fila
      }
    });
    el.addEventListener('input', (e) => {
      if (!e.target.dataset.hgSet || !on || g) return;
      changed(e.target);
      if (waitingPaint) return;
      waitingPaint = requestAnimationFrame(() => {
        waitingPaint = 0;
        if (on && !g && isOpen()) again(true);
      });
    });
    el.addEventListener('change', (e) => {
      if (!e.target.dataset.hgSet || !on || g) return;
      changed(e.target);
      again(false);
    });
  });

  // =========================================================================
  // LA SECCIÓN COMPRAR DE TU BANDA
  // =========================================================================
  function card(state, def) {
    const rel = state.street.employers[def.id];
    const open = state.respect >= def.minRespect;
    const talk = IC.Supplier.view(state, def.id);
    const v = H.view(state, def.id);
    const lots = (rel.stock || []).filter((l) => l.stockGrams > 0).sort((a, b) => street(b) - street(a));
    const say = !open
      ? `Necesitas ${def.minRespect} de respeto`
      : rel.meet
      ? 'Quiere conocerte'
      : v.done
      ? v.last ? 'Hoy ya habéis cerrado' : 'Hoy no quiere verte'
      : `Trae más ${talk.next}`;
    return `
      <article class="hg-card ${open ? '' : 'dead'} ${v.done ? 'done' : ''}" data-key="card-${def.id}" style="--c:${def.color}">
        ${face(def, 84, rel.lastMood)}
        <div class="who"><h3>${esc(def.dealerName)}</h3><p>${esc(talk.title)}</p>${open && !rel.meet ? `<div class="hg-trust" style="--n:${rel.trust}%"><span>Confianza <b>${rel.trust}</b></span><i></i></div>` : ''}</div>
        ${open && !rel.meet ? `<ul>${lots.length ? lots.map((l) => `<li data-key="${l.slotId}">${bud(l, 26)}<span>${esc(strain(l.strainId))}<small><i style="color:${quality(l.qualityId).color}">${esc(quality(l.qualityId).name)}</i>, ${grams(l.stockGrams)}</small></span></li>`).join('') : '<li class="none">No le queda nada</li>'}</ul>` : ''}
        <footer><p>${rel.debt > 0 ? `<em>Le debes ${euros(rel.debt)}</em>` : ''}${say}</p>${open ? `<button class="btn ${v.done || rel.meet ? 'btn-secondary' : 'btn-amber'}" data-action="open-dealer" data-id="${def.id}">${rel.meet ? 'Conocer' : v.done ? 'Hablar' : 'Negociar'}</button>` : ''}</footer>
      </article>`;
  }

  function tab(state) {
    return `
      <div class="cw-what"><p>Un trato al día con cada proveedor. Cuanto más pagues por gramo, mejor te dan. Lo que compres va al almacén y tu gente lo vende.</p><button class="btn btn-secondary" data-action="open-backpack">Almacén (${IC.State.formatWeight(IC.State.getTotalGrams(state))})</button></div>
      <div class="hg-list">${IC.Supplier.list(state).map((def) => card(state, def)).join('')}</div>`;
  }

  // Lo que cambia solo con la ventana abierta: otros se llevan género, traen más, se acaba el plazo...
  let drawn = '';
  function signature(state) {
    const id = IC.View.getActiveDealerId();
    const rel = id && state.street.employers[id];
    if (!rel) return '';
    const d = rel.deal || {};
    return JSON.stringify([id, Math.floor(state.cash), Math.floor(state.worldMinutes / 60), rel.trust, rel.debt, rel.meet, d.day, d.run && d.run.id, rel.stock.map((l) => [l.slotId, l.stockGrams]), IC.State.getContrabandSlots(state).map((x) => [x.idx, x.sl.grams])]);
  }
  function refresh(state) {
    if (g || !hooks || !isOpen() || !IC.View.getActiveDealerId() || drawn === signature(state)) return;
    IC.View.renderDealerModal(state, IC.View.getActiveDealerId(), false, true);
    drawn = signature(state); // En la Era I la ventana la pinta ui/dealer.js
  }

  IC.HaggleUI = {
    init: (h) => (hooks = h),
    render, tab, refresh, reset, busy, known,
    _test: { offer: () => on, game: () => g, finish, fix, set: (o) => Object.assign(on, { slotId: '' }, o) },
  };
})(window);
