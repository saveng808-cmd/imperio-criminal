// Imperio Criminal — ui/dealer.js
// La ventana de un proveedor en la Era I: quién es y qué dice, lo que tiene en la mesa y lo que te llevas.
// Tiene otras dos caras: la primera vez de todas, cuando El Tuerto te fía, y el día que te presentan a alguien.
// Desde la Era II se compra por lotes (ui/haggle.js, que comparte la cabecera). Las reglas están en core/supplier.js
// y los estilos en dealer.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const grams = (n) => (n > 999 ? IC.State.formatWeight(n) : `${Math.round(n)} g`);
  const perGram = (n) => `${(Math.round(n * 10) / 10).toLocaleString('es-ES', { useGrouping: 'always' })} €/g`;
  const strain = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const street = (l, g) => IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId) * g;
  const face = (def, size, mood) => IC.Portraits.renderPortrait(def.id, { size, mood: mood || 'neutral', name: def.dealerName });

  const FIRST = { grams: 5, debt: 12 }; // Lo que te fía El Tuerto para empezar (core/actions.js)

  // =========================================================================
  // EL DÍA QUE TE LO PRESENTAN: te mira de arriba abajo y espera a ver qué dices
  // =========================================================================
  function meeting(state, def, meet) {
    const by = IC.Catalog.STREET_EMPLOYERS[def.from];
    return `
      <div class="dl-meet" style="--c:${def.color}">
        <div class="dl-scene" data-who="${def.id}">
          <div id="dealer-active-sprite-wrap">${face(def, 188, 'suspicious')}</div>
          <div class="dl-plate"><h2>${esc(def.dealerName)}</h2><p>${esc(def.dealerTitle)}</p></div>
          <button class="dl-x" data-action="close-dealer" aria-label="Cerrar">✕</button>
        </div>
        <p class="dl-says" id="dealer-speech-text">«${esc(meet.hello)}»</p>
        <div class="dl-answers">
          ${meet.opts.map((o) => `<button data-action="dealer-meet" data-id="${o.id}">${esc(o.label)}</button>`).join('')}
        </div>
        <p class="dl-tip">Lo que le digas cuenta: es la confianza con la que empezáis. ${esc(by.dealerName)} te ha dejado un consejo en el móvil.</p>
      </div>`;
  }

  // Pinta la ventana y devuelve lo que dice. Si no es cosa suya, null
  function render(state, def, rel, talk, body) {
    if (!talk.meet) return null;
    body.innerHTML = meeting(state, def, talk.meet);
    return talk.meet.hello;
  }

  // =========================================================================
  // LA PRIMERA VEZ: una sola cosa que hacer
  // =========================================================================
  const isFirst = (state, def) => state.tutorialStep === 0 && def.id === 'tuerto';
  const HELLO = 'Así que tú eres de quien me ha hablado tu primo. Mira, sin rodeos: cinco gramos, ya en bolsitas. Tú los vendes, me pagas y todos contentos.';

  function firstTime(l) {
    return `
      <section class="dl-gift" data-key="gift">
        <span class="bud">${IC.Plants.renderBudIcon(l.strainId, l.qualityId, 64)}</span>
        <p><strong>${FIRST.grams} g de ${esc(strain(l.strainId))}</strong><small>No pagas nada ahora. Le deberás ${euros(FIRST.debt)} y tienes un día para devolvérselos.</small></p>
      </section>
      <button class="dl-big" data-key="take" data-action="dealer-credit" data-id="${l.slotId}" data-grams="${FIRST.grams}">Coger los ${FIRST.grams} g</button>`;
  }

  // Hasta que le pagas esos 5 g, aquí solo se viene a eso
  const owesFirst = (state, def, rel) => [1, 2].includes(state.tutorialStep) && def.id === 'tuerto' && rel.debt > 0;
  const canPay = (state, rel) => state.tutorialStep === 2 && state.cash >= rel.debt;
  const BACK = 'Has vuelto, y con cara de haber vendido. Eso ya es más de lo que hacen muchos. ¿Traes lo mío?';
  const settle = (state, def, rel) => `
      <section class="dl-gift" data-key="gift">
        <p><strong>Le debes ${euros(rel.debt)}</strong><small>${canPay(state, rel) ? `Llevas ${euros(Math.floor(state.cash))}. Si le pagas a tiempo se fiará más de ti y podrás comprarle lo que quieras.` : `Vende lo que ${state.tutorialStep === 1 ? 'llevas' : 'te queda'} y vuelve a pagarle. Lo que saques de más es para ti.`}</small></p>
      </section>
      ${canPay(state, rel) ? `<button class="dl-big" data-key="take" data-action="dealer-pay-debt" data-id="${def.id}">Pagarle los ${euros(rel.debt)}</button>` : '<button class="dl-big" data-key="take" data-action="close-dealer">Vale, a vender</button>'}`;

  // =========================================================================
  // LA MESA
  // =========================================================================
  function row(state, def, rel, talk, l, mine) {
    const q = quality(l.qualityId);
    const tag = talk.notes[l.slotId];
    const n = Math.max(5, def.least || 1);
    const each = IC.Road.dealerPrice(state, def.id, l.strainId, l.qualityId, n, rel.trust) / n;
    const none = !(l.stockGrams > 0);
    return `
      <li data-key="${l.slotId}">
        <button class="hg-lot ${mine ? 'on' : ''}" data-action="dealer-select-slot" data-id="${l.slotId}" aria-pressed="${mine}" ${none ? 'disabled' : ''}>
          <span class="bud">${IC.Plants.renderBudIcon(l.strainId, l.qualityId, 40)}</span>
          <span class="what"><strong>${esc(strain(l.strainId))}</strong>${tag ? `<em class="dealer-note ${tag.tone}">${tag.text}</em>` : ''}<small><i style="color:${q.color}">${esc(q.name)}</i>, ${none ? 'no le queda' : `quedan ${grams(l.stockGrams)}`}</small></span>
          <span class="cost"><b>${perGram(each)}</b>${IC.MarketUI.tag(l.strainId) ? `<small>calle${IC.MarketUI.tag(l.strainId)}</small>` : ''}</span>
        </button>
      </li>`;
  }

  function table(state, def, rel, talk, stock, sel, shut) {
    return `
      <section class="hg-table" data-key="table">
        <h3>En la mesa ${shut ? '' : `<small>Trae más ${talk.next}</small>`}</h3>
        ${stock.length ? `<ul>${stock.map((l) => row(state, def, rel, talk, l, !!sel && sel.slotId === l.slotId)).join('')}</ul>` : `<p class="hg-none">${shut ? 'Ha tapado la mesa con una lona.' : 'No le queda nada.'}</p>`}
        ${talk.taken && !shut ? `<p class="hg-taken">Otros se han llevado ${esc(talk.taken)}</p>` : ''}
      </section>`;
  }

  // Cuánto te llevas y cómo lo pagas
  function trade(state, def, rel, l, g) {
    const least = def.least || 1;
    const have = l.stockGrams;
    const price = IC.Road.dealerPrice(state, def.id, l.strainId, l.qualityId, g, rel.trust);
    const tier = IC.Catalog.getTrustTierInfo(rel.trust);
    const owed = Math.max(g * 2, Math.round(price * (tier.tier >= 2 ? 1.06 : 1.15)));
    const limit = IC.Actions.getCreditLimit(state, def.id);
    const room = Math.max(0, limit - (rel.debt || 0));
    const cash = Math.floor(state.cash);
    const sizes = (least > 1 ? def.packSizes : [1, 5, 10, 20]).filter((n) => n < have);
    const pick = (n, text) => `<button class="${g === n ? 'on' : ''}" data-action="dealer-qty" data-grams="${n}" aria-pressed="${g === n}">${text}</button>`;
    const lend =
      owed <= room
        ? `<button class="dl-lend" data-action="dealer-credit" data-id="${l.slotId}" data-grams="${g}">Que te lo fíe<small>${euros(owed)} antes de ${tier.creditHours} horas</small></button>`
        : `<p class="dl-nolend">${rel.debt > 0 ? (room < 3 ? 'Mientras le debas esto no te fía más.' : `Solo te fía ${euros(room)} más.`) : `De momento te fía hasta ${euros(limit)}.`}</p>`;
    return `
      <section class="dl-trade" data-key="trade">
        <div class="dl-qty" role="group" aria-label="Cuántos gramos">${sizes.map((n) => pick(n, grams(n))).join('')}${pick(have, sizes.length ? `Todo, ${grams(have)}` : grams(have))}</div>
        <p class="hg-sum"><b>${grams(g)} de ${esc(strain(l.strainId))}</b> por <b>${euros(price)}</b><small>En la calle se vende por unos ${euros(street(l, g))}</small></p>
        <div class="dl-pay ${owed <= room ? 'two' : ''}">
          <button class="dl-buy" data-action="dealer-buy" data-id="${l.slotId}" data-grams="${g}" ${cash < price ? 'disabled' : ''}>Comprar<small>${cash < price ? `Tienes ${euros(cash)}` : `Te quedan ${euros(cash - price)}`}</small></button>
          ${lend}
        </div>
      </section>`;
  }

  const closed = `
    <section class="dealer-shut" data-key="trade"><p>No te va a vender nada más. O fundas tu cártel por tu cuenta o vas a por él cuando cierre.</p><button class="btn btn-amber" data-action="goto-road">Ver cómo ir a por él</button></section>`;

  // o: { sel: la variedad elegida, grams, shut: ya no te vende, extra: lo que cambia el precio por cómo os lleváis }
  // parts: lo que comparte con la ventana de la Era II ({ ask: preguntarle, goods: que te compre lo demás })
  // Devuelve lo que dice
  function shop(state, def, rel, talk, el, parts, o) {
    const stock = !o.shut && Array.isArray(rel.stock) ? rel.stock : [];
    const first = isFirst(state, def) && !!o.sel;
    const owes = owesFirst(state, def, rel);
    const line = first ? HELLO : owes && canPay(state, rel) ? BACK : rel.lastDialogue || def.greeting;
    const U = IC.HaggleUI;
    IC.Paint.into(
      el,
      `<div class="hg dl-shop ${first || owes ? 'first' : ''}" style="--c:${def.color}">
        ${U.head(def, rel, talk, { plain: first || owes, extra: o.extra })}
        <div class="hg-talk">
          ${talk.last ? `<p class="dealer-you">${esc(talk.last)}</p>` : ''}
          <p class="hg-says" id="dealer-speech-text">«${first ? esc(line) : IC.View.util.formatRichChatText(line)}»</p>
        </div>
        ${
          first
            ? firstTime(o.sel)
            : owes
            ? settle(state, def, rel)
            : `${U.debt(state, def, rel)}
        <div class="dl-body">
          ${table(state, def, rel, talk, stock, o.sel, o.shut)}
          ${o.shut ? closed : o.sel && o.sel.stockGrams > 0 ? trade(state, def, rel, o.sel, o.grams) : ''}
          <div class="hg-ask" data-key="ask">${parts.ask}${talk.ahead ? `<p class="dealer-ahead">${talk.ahead}</p>` : ''}</div>
        </div>
        ${parts.goods}`
        }
      </div>`
    );
    return line;
  }

  IC.DealerUI = { render, shop };
})(window);
