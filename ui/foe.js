// Imperio Criminal — ui/foe.js
// El Franquicias en pantalla: sus puestos en tus tres esquinas y la inauguración (dentro de «Tu camino», ui/climb.js), la
// línea «Ahora» y lo que puedes contestarle en el móvil. Las reglas están en core/foe.js y los estilos en foe.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.FoeData;

  const esc = (s) => IC.View.util.esc(s);
  const pct = (n) => `${Math.round(n * 100)}%`;
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];

  let picked = ''; // La esquina que estás mirando

  // Una esquina: con su toldo, con el puesto cerrado o como siempre
  function corner(x, sel) {
    const state = x.open ? 'open' : x.shut ? 'shut' : 'free';
    const note = x.by ? `Ha ido ${x.by.name}` : x.open ? 'Puesto suyo' : x.shut ? 'Cerrado' : 'Tuya';
    const inner = `
        <span class="fq-pic op-art" data-art="${x.art}">${x.open ? '<i class="fq-awning" aria-hidden="true"></i>' : ''}${x.shut ? '<i class="fq-stamp" aria-hidden="true">Cerrado</i>' : ''}</span>
        <span class="fq-name"><strong>${esc(x.name)}</strong><small>${esc(note)}</small></span>`;
    return x.open ? `<button class="fq-corner ${state} ${sel ? 'sel' : ''}" data-action="foe-corner" data-id="${x.id}" aria-pressed="${sel}">${inner}</button>` : `<div class="fq-corner ${state}">${inner}</div>`;
  }

  function doIt(v, x) {
    if (!x) return '';
    const g = v.guard;
    const same = x.why && x.why === x.sendWhy ? x.why : '';
    if (same) return `<p class="fq-why">${esc(same)}.</p>`;
    return `
      <div class="fq-do">
        <button class="btn btn-amber" data-action="foe-visit" data-id="${x.id}" ${x.why ? 'disabled' : ''}>${x.why ? esc(x.why) : `Ir a cerrarlo (${v.energy} de energía)`}</button>
        <button class="btn btn-secondary" data-action="foe-send" data-id="${x.id}" ${x.sendWhy ? 'disabled' : ''}>${x.sendWhy ? esc(x.sendWhy) : `Que vaya ${esc(g.name)} (${pct(g.odds)})`}</button>
      </div>`;
  }

  const says = (v) => {
    if (v.beaten) return v.perk === 'fichar' ? 'Ahora lleva tus tarjetas de cliente.' : 'Ya no abre nada en tu barrio.';
    if (v.ask) return v.ask.who ? 'Ha llamado a alguien de tu gente.' : 'Te ha escrito y espera respuesta.';
    if (v.fight) return 'Ganarle depende de tus habilidades y de lo que hayas hecho antes.';
    return v.stands.some((x) => x.open) ? `En una esquina con puesto, tus chavales venden un ${v.slow} % menos.` : 'Ahora no tiene ningún puesto abierto. Volverá.';
  };

  // Dentro de la tarjeta «Tu camino»
  function panel(state) {
    const v = IC.Foe.view(state);
    if (!v || (v.beaten && !v.ask)) return '';
    const open = v.stands.filter((x) => x.open);
    const at = open.find((x) => x.id === picked) || open[0];
    const f = v.fight;
    const facts = f
      ? `<ul class="rd-facts">${f.stats.map((s) => `<li>${IC.SkillsUI.icon(s.id)}${esc(statName(s.id))} ${s.lvl}</li>`).join('')}${f.helps.map((h) => `<li class="${h.n > 0 ? 'good' : 'fq-bad'}">${esc(h.text)}: ${h.n > 0 ? '+' : '−'}${Math.abs(Math.round(h.n * 100))} %</li>`).join('')}</ul>`
      : '';
    const button = v.ask
      ? `<button class="btn btn-amber" data-action="rival-chat" data-id="${esc(v.ask.who ? v.ask.who.id : D.WHO.id)}">Leer el mensaje</button>`
      : f
      ? `<button class="btn btn-danger" data-action="foe-fight" ${f.why ? 'disabled' : ''}>${f.why ? esc(f.why) : `Ir a la inauguración (${f.energy} de energía)`}</button>`
      : '';
    return `
      <div class="fq ${f && f.on ? 'hot' : ''}" data-key="fq">
        <div class="fq-head">
          <figure>${IC.Portraits.renderPortrait(D.WHO.id, { size: 74, mood: v.beaten ? 'worried' : f ? 'suspicious' : 'happy', name: D.WHO.name })}</figure>
          <div><h4>${esc(D.WHO.name)} <span>${esc(D.MOOD[v.mood] || 'Ha cerrado')}</span></h4><p>${esc(says(v))}</p>${facts}</div>
          ${button}
        </div>
        ${v.beaten ? '' : `<div class="fq-row">${v.stands.map((x) => corner(x, !!at && x.id === at.id)).join('')}</div>${doIt(v, at)}`}
      </div>`;
  }

  // La línea «Ahora»
  function urgent(state) {
    const v = IC.Foe.view(state);
    if (!v) return null;
    if (v.ask) return { text: `${v.ask.who ? IC.State.firstName(v.ask.who.name) : D.WHO.name} espera tu respuesta`, label: 'Contestar', action: 'rival-chat', id: v.ask.who ? v.ask.who.id : D.WHO.id };
    return v.fight && v.fight.on ? { text: 'El Franquicias inaugura enfrente de tu local', label: 'Ver', action: 'goto-road' } : null;
  }

  // Lo que puedes contestar, en el móvil
  function replies(state, msg) {
    const a = IC.Foe.askOf(state, msg);
    if (!a) return '';
    const tone = (c) => (c >= 0.6 ? 'good' : c >= 0.4 ? 'mid' : 'low');
    const list = IC.Foe.options(state, a).map((o) => {
      const side = o.why ? '' : o.cost ? `<b>-${o.cost} €</b>` : o.stat ? `<b class="${tone(o.chance)}">${pct(o.chance)}</b>` : '';
      const sub = o.why || [o.stat ? `Depende de tu ${statName(o.stat)}` : '', o.hint].filter(Boolean).join('. ');
      return `<button data-action="foe-answer" data-id="${a.id}" data-choice="${o.id}" ${o.why ? 'disabled' : ''}><span>${esc(o.label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side}</button>`;
    });
    const left = a.untilV - Math.floor(state.worldMinutes);
    return `<div class="ph-replies ph-crew">${list.join('')}${left < 240 ? `<p>Espera tu respuesta hasta las ${IC.State.formatVirtualHM(a.untilV)}</p>` : ''}</div>`;
  }

  IC.FoeUI = { panel, urgent, replies, select: (id) => void (picked = id) };
})(window);
