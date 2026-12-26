// Imperio Criminal — ui/haggle.js
// Comprar por lotes desde que tienes un local. Primero, tu oferta: hasta cuánto te gastas y cuántos gramos quieres, y se ve
// qué te llega de su mesa. Luego cierras así o le aprietas: lo que sacas sube solo hasta que tocas «¡Trato!» o él se planta.
// Las reglas están en core/haggle.js, los gestos y lo que dicen en data/haggle.js, y los estilos en haggle.css.
// También pinta la sección Comprar de Tu banda.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const H = IC.Haggle;

  const LEAD = 1100; // Lo que tarda en empezar: da tiempo a poner el dedo en el botón
  const ROOKIE = 2; // Los primeros tratos se explican
  const CALM = 650; // Al cerrar, un segundo toque sin querer no se salta el resultado
  const POINTS = 44; // Puntos con los que se dibuja la línea

  const esc = (s) => IC.View.util.esc(s);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const grams = (n) => (n > 999 ? IC.State.formatWeight(n) : `${Math.round(n)} g`);
  const perGram = (n) => `${(Math.round(n * 10) / 10).toLocaleString('es-ES', { useGrouping: 'always' })} €/g`;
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
    eye: SVG('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z'),
    lock: SVG('M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z'),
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
  function control(id, label, value, shown, min, max, stepBy, tip) {
    const lo = Math.floor(min / stepBy) * stepBy;
    const hi = Math.ceil(max / stepBy) * stepBy;
    const p = hi > lo ? clamp(((value - lo) / (hi - lo)) * 100, 0, 100) : 100;
    return `
      <div class="hg-ctl" data-key="ctl-${id}">
        <label for="hg-${id}">${label}</label>
        <div class="hg-step">
          <button data-hg="step" data-key="${id}-less" data-id="${id}" data-n="-1" aria-label="Menos" ${value <= min ? 'disabled' : ''}>${ICON.minus}</button>
          <output for="hg-${id}">${shown}</output>
          <button data-hg="step" data-key="${id}-more" data-id="${id}" data-n="1" aria-label="Más" ${value >= max ? 'disabled' : ''}>${ICON.plus}</button>
        </div>
        <input type="range" id="hg-${id}" data-hg-set="${id}" min="${lo}" max="${hi}" step="${stepBy}" value="${value}" style="--p:${p.toFixed(1)}%" aria-valuetext="${shown}" ${hi > lo ? '' : 'disabled'}>
        ${tip ? `<small>${tip}</small>` : ''}
      </div>`;
  }

  // Una variedad de la mesa. r: lo que pide por los gramos que quieres; sin r, solo se enseña
  function lotRow(state, l, talk, r, L) {
    const q = quality(l.qualityId);
    const tag = talk.notes[l.slotId];
    const far = r && !r.ok;
    const never = far && H.priceOf(state, on.id, l, L.least) > L.funds; // Ni gastándotelo todo
    const cost = !r
      ? `<b>${grams(l.stockGrams)}</b>`
      : r.short
      ? `<b class="no">Solo ${grams(l.stockGrams)}</b>`
      : `<b>${euros(r.price)}</b><small>${never ? 'No te llega' : perGram(r.price / on.grams)}</small>`;
    const inside = `
      <span class="bud">${bud(l, 40)}</span>
      <span class="what"><strong>${esc(strain(l.strainId))}</strong>${tag ? `<em class="dealer-note ${tag.tone}">${tag.text}</em>` : ''}<small><i style="color:${q.color}">${esc(q.name)}</i>${r ? `, quedan ${grams(l.stockGrams)}` : `. En la calle, ${IC.State.dots(street(l))} €/g`}${IC.MarketUI.tag(l.strainId)}</small></span>
      <span class="cost">${cost}</span>`;
    if (!r) return `<li class="hg-lot" data-key="${l.slotId}">${inside}</li>`;
    const mine = on.slotId === l.slotId;
    return `<li data-key="${l.slotId}"><button class="hg-lot ${mine ? 'on' : far ? 'far' : ''}" data-hg="lot" data-id="${l.slotId}" aria-pressed="${mine}" ${never ? 'disabled' : ''}>${inside}</button></li>`;
  }

  // La mesa de más cara a más barata, con una raya donde llega tu dinero
  function table(state, o, talk, still) {
    const lots = still ? (state.street.employers[on.id].stock || []).filter((l) => l.stockGrams > 0) : [];
    const sorted = lots.slice().sort((a, b) => street(b) - street(a));
    let rows = '';
    if (still) rows = sorted.map((l) => lotRow(state, l, talk)).join('');
    else {
      const at = o.rows.findIndex((r) => r.price <= on.money);
      const line = `<li class="hg-line" data-key="line"><span>${at < 0 ? `Con ${euros(on.money)} no te llega a nada` : `Con ${euros(on.money)} llegas hasta aquí`}</span></li>`;
      // Si te llega para todo, la raya sobra
      rows = o.rows.map((r, i) => (i && i === at ? line : '') + lotRow(state, r.lot, talk, r, o)).join('') + (at < 0 ? line : '');
    }
    return `
      <section class="hg-table" data-key="table">
        <h3>En la mesa <small>Trae más ${talk.next}</small></h3>
        ${rows ? `<ul>${rows}</ul>` : '<p class="hg-none">No le queda nada.</p>'}
        ${talk.taken ? `<p class="hg-taken">Otros se han llevado ${esc(talk.taken)}</p>` : ''}
      </section>`;
  }

  function offer(state, o, v) {
    const small = v.most > o.most; // Lo que hay en la mesa es menos de lo que te vendería
    return `
      <section class="hg-offer" data-key="offer">
        ${control('money', 'Te gastas hasta', on.money, euros(on.money), o.low, o.high, o.mStep, '')}
        ${control('grams', 'Quieres', on.grams, grams(on.grams), o.least, o.most, o.gStep, small ? '' : `Como mucho, ${grams(v.most)}`)}
      </section>`;
  }

  // Lo que arriesgas al apretarle y lo que sabes de él
  function know(v) {
    const risk = `Si se planta, te quita un ${Math.round((1 - H.LESS) * 100)} % o te cobra un ${Math.round((H.MORE - 1) * 100)} % más.`;
    return v.knows
      ? `<p class="hg-know yes">${ICON.eye}<span>Ya le tienes calado: cuando ${esc(lower(v.knows))}, está a punto de plantarse.</span></p>`
      : `<p class="hg-know">${ICON.eye}<span>${risk} Antes suele escapársele un gesto: fíjate mientras le aprietas.</span></p>`;
  }

  function closing(state, o, v) {
    const hit = o.hit;
    if (!hit) {
      return `<section class="hg-close" data-key="close"><p class="hg-sum">Con ${euros(on.money)} no te llega para ${grams(on.grams)} de nada. Pide menos o pon más dinero.</p></section>`;
    }
    return `
      <section class="hg-close" data-key="close">
        <p class="hg-sum"><b>${grams(on.grams)} de ${esc(strain(hit.lot.strainId))}</b> por <b>${euros(hit.price)}</b><small>En la calle se vende por ${euros(street(hit.lot) * on.grams)}</small></p>
        <div class="hg-btns">
          <button data-hg="push" data-id="grams">Pedir más gramos</button>
          <button data-hg="push" data-id="money">Pedir una rebaja</button>
          <button class="plain" data-hg="deal">Cerrar así</button>
        </div>
      </section>`;
  }

  // Lo que puede fiarte y lo que sabes de él
  function extras(o, v, rel) {
    const price = o.hit ? o.hit.price : 0;
    const half = Math.floor(price / 2);
    const credit =
      price && lends(o, price)
        ? `<label class="hg-credit"><input type="checkbox" data-hg-set="credit" ${on.credit ? 'checked' : ''}><span>Que te fíe la mitad<small>${on.credit ? `Pagas ${euros(price - half)} ahora y ${euros(half * H.FEE)} antes de ${v.hours} horas` : 'Le devuelves un 6 % más'}</small></span></label>`
        : `<p class="hg-nolend">${rel.debt > 0 ? 'Mientras le debas dinero no te fía más.' : !o.fia ? 'Aún no se fía de ti como para adelantarte nada.' : `Te adelanta ${euros(o.fia)} como mucho: no llega a la mitad de esto.`}</p>`;
    return `<section class="hg-more" data-key="more">${credit}${know(v)}</section>`;
  }

  // Lo que le debes
  function debt(state, def, rel) {
    if (!(rel.debt > 0)) return '';
    const v = Math.floor(state.worldMinutes);
    const late = rel.debtDueAtV > 0 && v >= rel.debtDueAtV;
    const left = Math.ceil(Math.max(0, rel.debtDueAtV - v) / 60);
    const pay = Math.min(Math.floor(state.cash), rel.debt);
    return `
      <div class="hg-debt ${late ? 'late' : ''}" data-key="debt">
        <p><strong>Le debes ${euros(rel.debt)}</strong><small>${late ? 'El plazo se ha pasado. Págale antes de que se enfade más.' : `Hasta el día ${IC.State.getVirtualDay(rel.debtDueAtV)} a las ${IC.State.formatVirtualHM(rel.debtDueAtV)}: ${left === 1 ? 'queda 1 hora' : `quedan ${left} horas`}`}</small></p>
        <button data-action="dealer-pay-debt" data-id="${def.id}" ${pay < 1 ? 'disabled' : ''}>Pagar ${euros(Math.max(pay, 1))}</button>
      </div>`;
  }

  // Hoy no se puede negociar: por qué y, si ya habéis cerrado, qué te has llevado
  function waiting(def, v) {
    const l = v.last;
    return `
      <section class="hg-wait" data-key="wait">
        <span>${ICON.lock}</span>
        <p><strong>${v.done ? (l ? `Hoy ya habéis cerrado: ${grams(l.grams)} de ${esc(strain(l.strainId))} por ${euros(l.money)}` : 'Hoy no hay más tratos') : 'Ahora no puede ser'}</strong><small>${v.done && l ? `«${esc(v.stop)}»` : esc(v.stop)}</small></p>
      </section>`;
  }

  // o: { plain: sin la confianza, extra: lo que sube o baja el precio por cómo os lleváis }
  function head(def, rel, talk, o = {}) {
    const tier = IC.Catalog.getTrustTierInfo(rel.trust);
    const mood = o.extra || 1;
    const off = Math.round((1 - tier.priceMult * mood) * 100);
    const why = mood > 1 ? '. Está mosqueado contigo' : mood < 1 ? '. Está contento contigo' : '';
    return `
      <header class="dl-scene hg-head" data-who="${def.id}">
        <div id="dealer-active-sprite-wrap">${face(def, 136, rel.lastMood)}</div>
        <div class="dl-plate">
          <h2>${esc(def.dealerName)}</h2><p>${esc(talk.title)}</p>
          ${o.plain ? '' : `<div class="hg-trust" style="--n:${rel.trust}%"><span>Confianza <b>${rel.trust}</b></span><i></i><small>${esc(tier.label)}. ${off === 0 ? 'Te cobra lo justo' : off > 0 ? `Te cobra un ${off} % menos` : `Te cobra un ${-off} % más`}${why}</small></div>`}
        </div>
        <button class="dl-x" data-action="close-dealer" aria-label="Cerrar">✕</button>
      </header>`;
  }

  // parts: lo que esta ventana comparte con la de la Era I ({ ask: preguntarle, goods: que te compre lo demás })
  function render(state, def, rel, talk, el, parts, quiet) {
    if (g) return; // Mientras le aprietas no se toca nada
    const v = H.view(state, def.id);
    if (!on || on.id !== def.id) fresh(state, def.id);
    const left = v.run; // Un trato que dejaste a medias (al recargar la página)
    const open = !v.stop && !left;
    const o = open ? fix(state) : null;
    const none = open && !o.lots.length;
    const poor = open && !none && o.funds < o.low;
    const still = !open || none || poor;
    const middle = left
      ? `<section class="hg-wait" data-key="wait"><p><strong>Habías dejado un trato a medias</strong><small>${grams(left.grams)} de ${esc(strain(left.strainId))} por ${euros(left.money)}</small></p><button data-hg="settle" data-id="${left.id}">Cerrarlo así</button></section>`
      : v.stop
      ? waiting(def, v)
      : none
      ? '<section class="hg-wait" data-key="wait"><p><strong>No le queda bastante para un trato</strong><small>Pregúntale si tiene algo más o vuelve cuando traiga género.</small></p></section>'
      : poor
      ? `<section class="hg-wait" data-key="wait"><p><strong>No te llega</strong><small>Lo mínimo son ${grams(o.least)} y lo más barato cuesta ${euros(o.low)}. Tienes ${euros(state.cash)}.</small></p></section>`
      : '';
    IC.Paint.into(
      el,
      `<div class="hg" style="--c:${def.color}">
        ${head(def, rel, talk)}
        <div class="hg-talk">
          ${talk.last ? `<p class="dealer-you">${esc(talk.last)}</p>` : ''}
          <p class="hg-says" id="dealer-speech-text">«${IC.View.util.formatRichChatText(rel.lastDialogue || def.greeting)}»</p>
        </div>
        ${debt(state, def, rel)}
        <div class="hg-body ${still ? 'still' : ''}">
          ${middle || offer(state, o, v)}
          ${table(state, o, talk, still)}
          ${still ? '' : closing(state, o, v) + extras(o, v, rel)}
          <div class="hg-ask" data-key="ask">${parts.ask}${talk.ahead ? `<p class="dealer-ahead">${talk.ahead}</p>` : ''}</div>
        </div>
        ${parts.goods}
      </div>`,
      quiet
    );
    drawn = signature(state);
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
    el.textContent = kind === 'says' ? `«${text}»` : text;
    void el.offsetWidth; // Que la animación vuelva a empezar
    el.classList.add('pop');
  }

  function paintRun() {
    const { def, run } = g;
    body().innerHTML = `
      <div class="hg-run" style="--c:${def.color}" data-way="${run.mode}">
        <div class="dl-scene hg-stage" data-who="${def.id}">
          <div id="hg-face">${face(def, 172, 'neutral')}</div>
          <p class="hg-bubble" id="hg-bubble" aria-live="polite"></p>
        </div>
        <div class="hg-chart" id="hg-chart">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="fill"/><path class="ghost"/><path class="line"/></svg>
          <div class="hg-red" id="hg-red"><span>Si se planta pasada la raya, no hay trato</span></div>
          <div class="hg-cut hidden" id="hg-cut"></div>
          <div class="hg-tip" id="hg-tip">${bud(run, 46)}</div>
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
    $('.hg-chart .fill').setAttribute('d', `${line}L${X(g.t).toFixed(2)} ${up ? 100 : 0}L${X(0).toFixed(2)} ${up ? 100 : 0}Z`);
    $('.hg-chart .ghost').setAttribute('d', reveal > g.t ? path(g.t, reveal) : '');
    const tip = $('#hg-tip');
    tip.style.left = `${X(g.t).toFixed(2)}%`;
    tip.style.top = `${Y(x).toFixed(2)}%`;
    tip.style.setProperty('--s', (up ? Math.min(1.5, 0.85 + (x - 1) * 0.7) : 1).toFixed(2));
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
    ${g.knows ? `<p class="hg-know yes">${ICON.eye}<span>Ojo cuando ${esc(lower(g.knows))}.</span></p>` : ''}
    <button class="hg-stop" data-hg="stop" ${off ? 'disabled' : ''}>¡Trato!</button>`;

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
    } else if (mode === 'pause') foot('<button class="hg-stop calm" data-hg="resume">Seguir</button>');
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
    foot('<button class="hg-stop" disabled>¡Trato!</button>');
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
    if (res.trust) facts.push(`<li class="${res.trust > 0 ? 'up' : 'down'}">${res.trust > 0 ? '+' : '−'}${Math.abs(res.trust)} de confianza</li>`);
    if (!planted && res.kind !== 'none') facts.push(`<li>Se plantaba en ${res.mode === 'grams' ? grams(res.far) : euros(res.far)}</li>`);
    if (res.owe) facts.push(`<li>Le debes ${euros(res.owe)}. ${esc(res.due)}</li>`);
    if (res.learnt) facts.push(`<li class="eye">${ICON.eye}<span>Le has calado: cuando ${esc(lower(res.tell))}, está a punto de plantarse.</span></li>`);
    else if (res.tell && res.left > 0) facts.push(`<li class="eye">${ICON.eye}<span>Te has fijado en que ${esc(lower(res.tell))}. Puede que signifique algo.</span></li>`);
    setMode('end');
    foot(`
      <div class="hg-out ${o.tone}"><h3>${o.title}</h3><p>${o.text}</p>${facts.length ? `<ul>${facts.join('')}</ul>` : ''}</div>
      <button class="hg-stop calm" data-hg="end">Listo</button>`);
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
      <div class="hg-rules">
        <p>Cada segundo le sacas más. Toca <b>¡Trato!</b> cuando te parezca bien.</p>
        <p>Si se planta antes, ${mode === 'grams' ? `te quita un ${Math.round((1 - H.LESS) * 100)} %` : `te cobra un ${Math.round((H.MORE - 1) * 100)} % más`}. Pasada la raya roja, no hay trato.</p>
        <p class="hg-know yes">${ICON.eye}<span>Fíjate en sus gestos: hay uno que avisa de que va a plantarse.</span></p>
      </div>
      <button class="hg-stop" data-hg="go" data-id="${mode}">Empezar</button>
      <button class="hg-back" data-hg="back">Volver</button>`);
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
    if (!(state.era > 0) || g || !hooks || !isOpen() || !IC.View.getActiveDealerId() || drawn === signature(state)) return;
    IC.View.renderDealerModal(state, IC.View.getActiveDealerId(), false, true);
  }

  IC.HaggleUI = {
    init: (h) => (hooks = h),
    render, tab, refresh, reset, busy, head, debt,
    _test: { offer: () => on, game: () => g, finish, fix, set: (o) => Object.assign(on, { slotId: '' }, o) },
  };
})(window);
