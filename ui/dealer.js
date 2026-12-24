// Imperio Criminal — ui/dealer.js
// Lo que cambia en la ventana de un proveedor cuando no es la de siempre: el día que te lo presentan.
// La mesa de la Era I se pinta en ui/view.js. Las reglas están en core/supplier.js y los estilos en dealer.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const face = (def, size, mood) => IC.Portraits.renderPortrait(def.id, { size, mood: mood || 'neutral', name: def.dealerName });

  // =========================================================================
  // EL PRIMER DÍA: te mira de arriba abajo y espera a ver qué dices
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

  IC.DealerUI = { render };
})(window);
