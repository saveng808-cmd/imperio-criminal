// Imperio Criminal — ui/dealer.js
// La mesa de un proveedor. Aquí están las piezas que valen para todas las eras: quién es, qué dice y qué puedes
// preguntarle, cuánto se fía de ti, lo que le debes, las bolsas dibujadas y lo demás que te compra. Y la ventana de la
// Era I: la mesa de siempre, la primera vez de todas, cuando El Tuerto te fía, y el día que te presentan a alguien.
// Desde la Era II se compra por lotes (ui/haggle.js). Las reglas están en core/supplier.js y los estilos en dealer.css.
// Los dibujos salen de tools/marcador (dibujos8.js y mesa.html).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${IC.State.dots(Math.round(n))}\u00a0€`;
  const grams = (n) => (n > 999 ? IC.State.formatWeight(n) : `${Math.round(n)}\u00a0g`);
  const perGram = (n) => `${(Math.round(n * 10) / 10).toLocaleString('es-ES', { useGrouping: 'always' })}\u00a0€/g`;
  const strain = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const street = (l, g) => IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId) * g;
  const face = (def, mood) => IC.Portraits.renderPortrait(def.id, { size: 150, mood: mood || 'neutral', name: def.dealerName });

  const FIRST = { grams: 5, debt: 12 }; // Lo que te fía El Tuerto para empezar (core/actions.js)

  // =========================================================================
  // LOS DIBUJOS
  // =========================================================================
  const art = (name, cls) => `<i class="dl-i d-${name}${cls ? ` ${cls}` : ''}" aria-hidden="true"></i>`;

  // La mesa de cada uno y lo que tiene encima
  const TOPS = { tuerto: 'madera', puerto: 'muelle', practico: 'muelle', perros: 'chapa', loba: 'chapa', barbero: 'marmol' };
  const top = (def) => `t-${TOPS[def.id] || 'madera'}`;
  const THINGS = { tuerto: 'cenicero', puerto: 'gancho', practico: 'prismaticos', perros: 'llave', loba: 'colmillo', barbero: 'tijeras' };

  // Lo que cabe en cada bolsa. Las dos últimas son sacos
  const FITS = [8, 30, 90, 300];
  const bagFor = (g) => FITS.filter((n) => g > n).length + 1;
  // Dónde va cada cogollo: [x, y del rabo, tamaño, giro]. Los de abajo tapan a los de arriba
  const PILES = {
    1: [[121, 184, 1.5, 4], [96, 222, 1.6, -15], [145, 223, 1.6, 17]],
    2: [[122, 142, 1.7, 3], [88, 184, 1.8, -13], [154, 184, 1.8, 14], [70, 226, 1.8, -20], [121, 228, 1.95, 2], [171, 226, 1.8, 21]],
    3: [[86, 112, 1.8, -8], [152, 112, 1.8, 10], [50, 148, 1.8, -15], [120, 152, 1.95, 2], [190, 148, 1.8, 16], [84, 190, 1.95, -9], [154, 190, 1.95, 10], [46, 228, 1.9, -20], [98, 231, 2, -4], [144, 231, 2, 5], [195, 228, 1.9, 21]],
    4: [[120, 76, 1.6, 0], [88, 94, 1.65, -18], [152, 94, 1.65, 19], [62, 118, 1.55, -36], [120, 110, 1.8, 3], [178, 118, 1.55, 37], [92, 134, 1.7, -15], [148, 134, 1.7, 16]],
    5: [[120, 58, 1.65, 2], [86, 76, 1.7, -17], [154, 76, 1.7, 18], [58, 98, 1.65, -32], [120, 90, 1.85, -3], [182, 98, 1.65, 33], [42, 122, 1.4, -44], [90, 118, 1.8, -14], [150, 118, 1.8, 15], [198, 122, 1.4, 45], [120, 130, 1.8, 1]],
  };
  const drawn = new Map();
  function pile(l, n) {
    const id = `dl-${l.strainId}-${l.qualityId}-${n}`;
    if (!drawn.has(id)) {
      if (drawn.size > 120) drawn.clear();
      const buds = PILES[n].map(([x, y, s, r], i) => `<use href="#${id}" transform="translate(${x} ${y}) rotate(${r}) scale(${i % 2 ? -s : s} ${s})"/>`);
      drawn.set(id, `<svg viewBox="0 0 240 240" aria-hidden="true"><defs><g id="${id}">${IC.Plants.bud(l.strainId, l.qualityId)}</g></defs>${buds.join('')}</svg>`);
    }
    return drawn.get(id);
  }
  // La bolsa con sus cogollos dentro: lo de detrás, los cogollos y lo de delante
  function bag(l, g) {
    const n = bagFor(g);
    return `<span class="dl-bag b${n}" aria-hidden="true"><i></i>${pile(l, n)}<i></i></span>`;
  }

  // =========================================================================
  // QUIÉN ES, QUÉ DICE Y QUÉ LE PUEDES PREGUNTAR
  // =========================================================================
  const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  // Sonia "La Muellera": el mote, en la línea de abajo cuando no hay sitio
  const nameOf = (def) => esc(def.dealerName).replace(/ (&quot;|")(.+)/, ' <span>"$2</span>').replace(/&quot;/g, '"');

  // o: { line: lo que dice, plain: tal cual, sin marcar las variedades, you: lo que le acabas de decir, asks }
  function head(state, def, rel, talk, o) {
    return `
      <header class="gs-head dl-head dl-scene" data-who="${def.id}">
        <span class="gs-face" id="dealer-active-sprite-wrap">${face(def, o.mood || rel.lastMood)}</span>
        <h2 id="dl-title">${nameOf(def)}<small>${esc(talk.title)}</small></h2>
        <span class="gs-cash" role="img" aria-label="Tienes ${euros(Math.floor(state.cash))}">${IC.HudUI.icon('fajo')}<b class="hd-n">${IC.HudUI.drawn(`${IC.State.dots(Math.floor(state.cash))}€`)}</b></span>
        <button class="gs-close" data-action="close-dealer" aria-label="Salir">${CROSS}</button>
        <div class="dl-talk">
          ${o.you ? `<p class="dealer-you">${esc(o.you)}</p>` : ''}
          <p class="gs-say dl-says" id="dealer-speech-text">${o.plain ? esc(o.line) : IC.View.util.formatRichChatText(o.line).replace(/>(?:🌿|●) /gu, '>')}</p>
          ${o.asks || ''}
        </div>
      </header>`;
  }

  // Lo que le puedes decir: si guarda algo más, si tiene lo que te han pedido y si es verdad lo que cuentan en El Patio
  function asks(state, talk) {
    const chip = (action, id, text, small, off) => `<button data-action="${action}" ${id ? `data-id="${id}"` : ''} ${off ? 'disabled' : ''}>${text}${small ? ` <small>${small}</small>` : ''}</button>`;
    const r = talk.rumour;
    return `
      <div class="dealer-ask" data-key="asks">
        ${talk.done ? '<p>Hoy no hay más.<small> Mañana puedes preguntarle.</small></p>' : chip('dealer-ask-more', '', talk.question)}
        ${talk.wanted
          .map((w) => chip('dealer-ask-strain', w.strainId, `¿Tienes ${esc(w.name)}?`, w.coming ? (talk.later ? 'Intentará traerla' : 'Mañana intenta traerla') : w.refused ? 'Hoy no le queda' : `La ${w.who.length > 1 ? 'piden' : 'pide'} ${esc(w.who.join(' y '))}`, w.refused))
          .join('')}
        ${r ? chip('dealer-ask-rumour', r.id, esc(r.text), `Lo cuenta ${esc(IC.Patio.person(state, r.who).name.replace(/^(El|La|Un|Una) /, (a) => a.toLowerCase()))}`) : ''}
      </div>`;
  }

  // =========================================================================
  // CUÁNTO SE FÍA DE TI
  // =========================================================================
  // Las rayas de la barra son donde cambia el precio, y el del sombrero, a quien te presenta al final
  function trustOf(def, rel, talk, extra) {
    const tier = IC.Catalog.getTrustTierInfo(rel.trust);
    const mood = extra || 1;
    const off = Math.round((1 - tier.priceMult * mood) * 100);
    const price = off === 0 ? 'Te cobra lo justo.' : `Te cobra un ${Math.abs(off)}\u00a0% ${off > 0 ? 'menos' : 'más'}.`;
    const why = mood > 1 ? ' Está mosqueado contigo.' : mood < 1 ? ' Está contento contigo.' : '';
    return { tier, off, price: price + why, ahead: talk.ahead };
  }
  // more: lo que se añade al final de la tira (ui/haggle.js pone lo que sabes de él)
  function trust(def, rel, talk, extra, more) {
    const t = trustOf(def, rel, talk, extra);
    const n = Math.round(rel.trust || 0);
    return `
      <div class="dl-band" data-key="band">
        <button class="dl-trust" data-action="dl-tip" data-id="trust" style="--n:${n}%">
          ${art('apreton')}
          <span class="dl-bar"><i></i><b>${n}</b><em>${esc(t.tier.label)}</em></span>
          ${t.ahead ? art('jefazo') : ''}
          <span class="dl-off ${t.off > 0 ? 'good' : t.off < 0 ? 'bad' : ''}">${t.off > 0 ? '−' : t.off < 0 ? '+' : ''}${Math.abs(t.off)}\u00a0%</span>
          <span class="hd-sr">Confianza. ${t.price} <span class="dealer-ahead">${t.ahead}</span></span>
        </button>
        ${more || ''}
      </div>`;
  }

  // Al tocar algo que no se explica solo: [dibujo, título, texto]
  function meaning(state, id) {
    const who = IC.View.getActiveDealerId();
    if (!who) return null;
    const { def, rel } = IC.Actions.getDealerState(state, who);
    if (id === 'trust') {
      const t = trustOf(def, rel, IC.Supplier.view(state, who), IC.Road.priceMult(state, who));
      return [art('apreton'), `${t.tier.label}: ${Math.round(rel.trust || 0)} de confianza`, `${t.price} Sube al comprarle y al pagarle a tiempo.${t.ahead ? ` ${t.ahead}` : ''}`];
    }
    if (id === 'know') return [art('ojo'), ...IC.HaggleUI.known(state, who)];
    return null;
  }
  const tip = (state, id, btn) => IC.PlantUI.note(btn, `dl-${id}`, meaning(state, id));

  // =========================================================================
  // LO QUE HAY ENCIMA DE LA MESA
  // =========================================================================
  // Una bolsa con su cartelito. o: { attrs, on, off, far, tag: la nota (nueva, se acaba...), price, small, gone }
  function lot(l, o) {
    const q = quality(l.qualityId);
    const mk = IC.MarketUI.tag(l.strainId);
    const inside = `
      <span class="dl-art">
        ${bag(l, l.stockGrams)}
        <span class="dl-marks"><em class="dl-q q-${q.id}">${esc(q.short)}</em><em class="gs-count">${grams(l.stockGrams)}</em></span>
        ${o.gone ? '<em class="gone">No queda</em>' : o.tag ? `<em class="dealer-note ${o.tag.tone}">${o.tag.text}</em>` : ''}
      </span>
      <span class="dl-card"><strong>${esc(strain(l.strainId))}</strong><b class="cost">${o.price}</b>${o.small ? `<small>${o.small}</small>` : ''}${mk ? `<span class="dl-mk">${art('farola')}${mk}</span>` : ''}</span>`;
    return `<li data-key="${l.slotId}">${o.attrs ? `<button class="hg-lot ${o.on ? 'on' : ''} ${o.far ? 'far' : ''}" ${o.attrs} data-id="${l.slotId}" aria-pressed="${!!o.on}" ${o.off ? 'disabled' : ''}>${inside}</button>` : `<div class="hg-lot">${inside}</div>`}</li>`;
  }

  // o: { lots: las bolsas ya pintadas, none: lo que pone si no hay ninguna, shut: ya no te vende }
  function table(def, talk, o) {
    return `
      <section class="hg-table" data-key="table">
        <h3 class="dl-next"><span class="hd-sr">En la mesa.</span>${o.shut ? '' : `${art('furgo')}<small>Trae más ${talk.next}</small>`}</h3>
        ${art(THINGS[def.id] || 'cenicero', 'dl-thing')}
        ${o.lots ? `<ul class="dl-lots">${o.lots}</ul>` : `<p class="hg-none">${o.none || 'No le queda nada.'}</p>`}
        ${talk.taken && !o.shut ? `<p class="hg-taken">${art('vacia')}<span>Otros se han llevado ${esc(talk.taken)}</span></p>` : ''}
      </section>`;
  }
  // El tablero entero, con lo que lleve encima
  const board = (def, html) => `<div class="gs-scroll"><div class="dl-top ${top(def)}">${html}</div></div>`;

  // Lo que le debes, en un papel clavado con una navaja
  function debt(state, def, rel) {
    if (!(rel.debt > 0)) return '';
    const v = Math.floor(state.worldMinutes);
    const late = rel.debtDueAtV > 0 && v >= rel.debtDueAtV;
    const left = Math.ceil(Math.max(0, rel.debtDueAtV - v) / 60);
    const pay = Math.min(Math.floor(state.cash), rel.debt);
    return `
      <div class="hg-debt ${late ? 'late' : ''}" data-key="debt">
        ${art('pagare')}
        <p><strong>Le debes ${euros(rel.debt)}</strong><small>${late ? 'Se ha pasado el plazo' : left === 1 ? 'Queda 1 hora' : `Quedan ${left} horas`}</small></p>
        <button class="pt-go" data-action="dealer-pay-debt" data-id="${def.id}" ${pay < 1 ? 'disabled' : ''}>${pay < 1 ? 'Sin dinero' : `Pagar ${euros(pay)}`}</button>
      </div>`;
  }

  // Lo que no es hierba también te lo compra: lo de los encargos y, con laboratorio, lo que hagas en él
  function goods(state, def) {
    const list = IC.State.getContrabandSlots(state)
      .map(({ sl, idx }) => {
        const it = IC.Catalog.CONTRABAND_CATALOG[sl.itemId];
        if (!it) return '';
        const x = IC.View.util.look(state, sl, 52);
        const all = IC.Actions.getCartelContrabandOffer(state, def.id, sl, sl.grams);
        const half = sl.grams >= 20 ? IC.Actions.getCartelContrabandOffer(state, def.id, sl, Math.ceil(sl.grams / 2)) : null;
        const fact = all.drop < 0.75 ? '<em class="mid">Es mucho de una vez: paga menos</em>' : it.preferredCartel === def.id ? '<em>Es lo que mejor vende su gente</em>' : '';
        const give = (n, text, pay) => `<button class="pt-go ${n ? 'calm' : ''}" data-action="dealer-deliver-contra" data-id="${idx}" ${n ? `data-grams="${n}"` : ''}><span>${text}<small>+${euros(pay)}</small></span></button>`;
        return `
          <div class="dealer-load" data-key="load-${idx}">
            <span class="gs-pic">${x.art}</span>
            <p><strong>${esc(x.name)}</strong><small>${IC.State.formatSlotAmount(sl)}${x.q ? `, calidad ${esc(x.q.name.toLowerCase().replace('+', ''))}` : ''}</small>${fact}</p>
            ${half ? give(half.n, 'La mitad', half.pay) : ''}${give(0, half ? 'Todo' : 'Vendérselo', all.pay)}
          </div>`;
      })
      .join('');
    if (!list) return '';
    return `
      <section class="dealer-take" data-key="goods">
        <h3 class="gs-sign">Que te compre lo demás</h3>
        <p>${state.era === 0 ? 'Tú no tienes a quién vendérselo. Y así se fía más de ti.' : 'Paga al momento, pero menos que en la calle.'}</p>
        ${list}
      </section>`;
  }

  // Lo pinta en la ventana. Si cambias de proveedor, de cero; si no, solo lo que ha cambiado
  function put(el, def, mode, html, quiet) {
    const same = el.dataset.who === def.id && !el.closest('.hidden');
    el.dataset.who = def.id;
    el.dataset.mode = mode;
    el.style.setProperty('--c', def.color);
    if (same) IC.Paint.into(el, html, quiet);
    else el.innerHTML = html;
  }

  // =========================================================================
  // EL DÍA QUE TE LO PRESENTAN: te mira de arriba abajo y espera a ver qué dices
  // =========================================================================
  // Pinta la ventana y devuelve lo que dice. Si no es cosa suya, null
  function render(state, def, rel, talk, el) {
    const m = talk.meet;
    if (!m) return null;
    const by = IC.Catalog.STREET_EMPLOYERS[def.from];
    put(
      el,
      def,
      'meet',
      `${head(state, def, rel, talk, { line: m.hello, plain: true, mood: 'suspicious' })}
      <div class="dl-answers">
        ${m.opts.map((o) => `<button data-action="dealer-meet" data-id="${o.id}">${esc(o.label)}</button>`).join('')}
        <p class="dl-hint">${IC.HudUI.icon('movil')}<span>Lo que le digas cuenta. ${esc(by.dealerName)} te ha dejado un consejo en el móvil.</span></p>
      </div>`
    );
    return m.hello;
  }

  // =========================================================================
  // LA PRIMERA VEZ: una sola cosa que hacer
  // =========================================================================
  const isFirst = (state, def) => state.tutorialStep === 0 && def.id === 'tuerto';
  const HELLO = 'Así que tú eres de quien me ha hablado tu primo. Mira, sin rodeos: cinco gramos, ya en bolsitas. Tú los vendes, me pagas y todos contentos.';
  const five = (l) => `<span class="dl-five">${Array.from({ length: FIRST.grams }, () => bag(l, 1)).join('')}</span>`;

  const firstTime = (def, l) => `
      ${board(def, `<div class="dl-gift" data-key="gift">${art('cenicero', 'dl-thing')}${five(l)}</div>`)}
      <article class="pt-card dl-paper" data-key="paper">
        <h3>${FIRST.grams}\u00a0g de ${esc(strain(l.strainId))}</h3>
        <p>No pagas nada ahora. Le deberás <b>${euros(FIRST.debt)}</b> y tienes un día para devolvérselos.</p>
        <button class="pt-go dl-big" data-key="take" data-action="dealer-credit" data-id="${l.slotId}" data-grams="${FIRST.grams}">${art('apreton')}<span>Coger los ${FIRST.grams}\u00a0g</span></button>
      </article>`;

  // Hasta que le pagas esos 5 g, aquí solo se viene a eso
  const owesFirst = (state, def, rel) => [1, 2].includes(state.tutorialStep) && def.id === 'tuerto' && rel.debt > 0;
  const canPay = (state, rel) => state.tutorialStep === 2 && state.cash >= rel.debt;
  const BACK = 'Has vuelto, y con cara de haber vendido. Eso ya es más de lo que hacen muchos. ¿Traes lo mío?';
  function settle(state, def, rel) {
    const ok = canPay(state, rel);
    return `
      ${board(def, `<div class="dl-gift" data-key="gift">${art('cenicero', 'dl-thing')}${art('pagare', 'dl-note')}</div>`)}
      <article class="pt-card dl-paper" data-key="paper">
        <h3>Le debes ${euros(rel.debt)}</h3>
        <p>${ok ? 'Si le pagas a tiempo se fiará más de ti y podrás comprarle lo que quieras.' : `Vende lo que ${state.tutorialStep === 1 ? 'llevas' : 'te queda'} y vuelve a pagarle. Lo que saques de más es para ti.`}</p>
        ${ok ? `<button class="pt-go dl-big" data-key="take" data-action="dealer-pay-debt" data-id="${def.id}">${IC.HudUI.icon('fajo')}<span>Pagarle los ${euros(rel.debt)}</span></button>` : `<button class="pt-go dl-big" data-key="take" data-action="close-dealer">${IC.HudUI.icon('zapatilla')}<span>Vale, a vender</span></button>`}
      </article>`;
  }

  // =========================================================================
  // LA VENTANA DE LA ERA I
  // =========================================================================
  const LESS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>';
  const MORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
  // Los gramos que quieres, de los que tiene. can: hasta dónde te llega el dinero
  function amount(g, have, low, can) {
    const by = have > 60 ? 5 : 1;
    const p = have > low ? ((g - low) / (have - low)) * 100 : 100;
    const set = (n, cls, inside, label, off) => `<button class="${cls}" data-key="${cls}" data-action="dealer-qty" data-grams="${n}" ${label ? `aria-label="${label}"` : ''} ${off ? 'disabled' : ''}>${inside}</button>`;
    return `
        <div class="dl-qty" role="group" aria-label="Cuántos gramos">
          <p data-key="now"><output for="dl-grams">${grams(g)}</output><span>de ${grams(have)}</span></p>
          ${have <= low ? '<small data-key="all">Es lo último que le queda</small>' : can >= low && can < have ? set(can, 'dl-can', `Te llega para ${grams(can)}`) : can < low ? '' : set(have, 'dl-all', 'Cogerlo todo', `Todo, ${grams(have)}`)}
          ${have > low ? `<div class="hg-ctl" data-key="ctl">
            ${set(Math.max(low, g - by), 'dl-less', LESS, 'Menos', g <= low)}
            <input type="range" id="dl-grams" data-key="bar" aria-label="Gramos" min="${low}" max="${have}" step="1" value="${g}" style="--p:${p.toFixed(1)}%" aria-valuetext="${grams(g)} de ${grams(have)}">
            ${set(Math.min(have, g + by), 'dl-more', MORE, 'Más', g >= have)}
          </div>` : ''}
        </div>`;
  }

  // Cuánto te llevas y cómo lo pagas
  function trade(state, def, rel, l, g) {
    const least = def.least || 1;
    const have = l.stockGrams;
    const q = quality(l.qualityId);
    const price = IC.Road.dealerPrice(state, def.id, l.strainId, l.qualityId, g, rel.trust);
    const tier = IC.Catalog.getTrustTierInfo(rel.trust);
    const owed = Math.max(g * 2, Math.round(price * (tier.tier >= 2 ? 1.06 : 1.15)));
    const limit = IC.Actions.getCreditLimit(state, def.id);
    const room = Math.max(0, limit - (rel.debt || 0));
    const cash = Math.floor(state.cash);
    const low = Math.min(least, have);
    let can = 0;
    for (let a = low, b = have; a <= b; ) {
      const n = Math.floor((a + b) / 2);
      if (IC.Road.dealerPrice(state, def.id, l.strainId, l.qualityId, n, rel.trust) <= cash) {
        can = n;
        a = n + 1;
      } else b = n - 1;
    }
    // Lo que le sacarías vendiéndolo suelto: de perder dinero a ganar casi la mitad
    const gain = Math.round(street(l, g) - price);
    const share = gain / Math.max(1, street(l, g));
    const deal = IC.Odds.line(Math.max(0.02, Math.min(0.98, (share + 0.15) / 0.55)), share < 0 ? 'Perderías dinero' : share < 0.09 ? 'Deja muy poco' : share < 0.18 ? 'Deja lo justo' : 'Buen negocio', false, `${gain > 0 ? '+' : gain < 0 ? '−' : ''}${euros(Math.abs(gain))}`);
    const lend = owed <= room;
    const why = rel.debt > 0 ? (room < 3 ? 'Antes, págale' : `Solo ${euros(room)} más`) : `Hasta ${euros(limit)}`;
    return `
      <article class="pt-card gs-detail dl-trade" data-key="trade">
        <span class="gs-pic">${bag(l, g)}</span>
        <div class="gs-name"><h3>${esc(strain(l.strainId))}</h3><p><em class="dl-q q-${q.id}">${esc(q.name)}</em><span class="dl-street">${art('farola')}<span>En la calle, <b>${euros(street(l, g))}</b></span></span></p></div>
        ${amount(g, have, low, can)}
        ${deal}
        <div class="gs-buy">
          <button class="pt-go dl-buy" data-action="dealer-buy" data-id="${l.slotId}" data-grams="${g}" ${cash < price ? 'disabled' : ''}>${IC.HudUI.icon('fajo')}<span>Comprar ${grams(g)}<small>${cash < price ? `Te faltan ${euros(price - cash)}` : euros(price)}</small></span></button>
          <button class="pt-go calm ${lend ? 'dl-lend' : 'dl-nolend'}" data-action="dealer-credit" data-id="${l.slotId}" data-grams="${g}" ${lend ? '' : 'disabled'}>${art('apreton')}<span>Que te lo fíe<small>${lend ? `${euros(owed)} en ${tier.creditHours}\u00a0h` : why}</small></span></button>
        </div>
      </article>`;
  }

  // Ya no te vende: la mesa, tapada con una lona
  const closed = `
      <article class="pt-card dl-paper dealer-shut" data-key="paper">
        <h3>No te va a vender nada más</h3>
        <p>O fundas tu cártel por tu cuenta o vas a por él cuando cierre.</p>
        <button class="pt-go" data-action="goto-road"><span>Ver cómo ir a por él</span></button>
      </article>`;

  // o: { sel: la variedad elegida, grams, shut: ya no te vende, extra: lo que cambia el precio por cómo os lleváis }
  // Devuelve lo que dice
  function shop(state, def, rel, talk, el, o, quiet) {
    const stock = !o.shut && Array.isArray(rel.stock) ? rel.stock : [];
    const first = isFirst(state, def) && !!o.sel;
    const owes = !first && owesFirst(state, def, rel);
    const line = first ? HELLO : owes && canPay(state, rel) ? BACK : rel.lastDialogue || def.greeting;
    if (first || owes) {
      put(el, def, 'first', `${head(state, def, rel, talk, { line, plain: first })}${first ? firstTime(def, o.sel) : settle(state, def, rel)}`);
      return line;
    }
    const n = Math.max(5, def.least || 1);
    const lots = stock.map((l) => {
      const none = !(l.stockGrams > 0);
      const each = IC.Road.dealerPrice(state, def.id, l.strainId, l.qualityId, n, rel.trust) / n;
      return lot(l, { attrs: 'data-action="dealer-select-slot"', on: !!o.sel && o.sel.slotId === l.slotId, off: none, gone: none, tag: talk.notes[l.slotId], price: perGram(each) });
    });
    put(
      el,
      def,
      o.shut ? 'shut' : 'shop',
      `${head(state, def, rel, talk, { line, you: talk.last, asks: o.shut ? '' : asks(state, talk) })}
      ${o.shut ? '' : trust(def, rel, talk, o.extra)}
      <div class="gs-main-area">
        ${board(def, `${debt(state, def, rel)}${o.shut ? `<div class="dl-gift" data-key="gift">${art('lona', 'dl-note')}</div>` : table(def, talk, { lots: lots.join('') })}${goods(state, def)}`)}
        <div class="gs-side" aria-live="polite">${o.shut ? closed : o.sel && o.sel.stockGrams > 0 ? trade(state, def, rel, o.sel, o.grams) : ''}</div>
      </div>`,
      quiet
    );
    return line;
  }

  IC.DealerUI = { render, shop, tip, put, head, asks, trust, lot, table, board, debt, goods, art, bag, bagFor, top };
})(window);
