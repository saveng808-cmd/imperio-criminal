// Imperio Criminal — ui/garden.js
// Lo que se ve de la jardinería: qué puede salir de una planta, qué la frena, cuánto mejora una compra y tu nivel.
// Las reglas están en core/garden.js y los estilos en garden.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const ORDER = ['mala', 'neutra', 'buena', 'excelente'];
  const LEAF = '<svg class="gd-leaf" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-7"/><path d="M12 14c-1.700-3-1.700-7.500 0-11 1.700 3.500 1.700 8 0 11z"/><path d="M12 14c-3.300-.4-6.200-2.600-7.600-6 3.700.4 6.500 2.600 7.600 6zM12 14c3.300-.4 6.200-2.600 7.600-6-3.700.4-6.500 2.600-7.600 6z"/><path d="M12 14.500c-2.600 1.500-5.300 1.500-7.500.2 2.400-1.300 5.200-1.300 7.500-.2zM12 14.500c2.600 1.500 5.300 1.500 7.500.2-2.400-1.300-5.200-1.300-7.500-.2z"/></svg>';

  const nameOf = (id) => IC.Catalog.WEED_QUALITIES[id].name.replace('+', '');
  const paint = (id) => IC.Catalog.WEED_QUALITIES[id].color;

  const BRAKES = {
    care: () => 'los cuidados',
    know: () => 'tu falta de práctica',
    site: () => 'el sitio, que no es el suyo',
    train: () => 'las ramas sin guiar',
    ripe: () => 'el momento del corte',
    room: (indoor) => (indoor ? 'la luz' : 'la tierra'),
    pots: () => 'las macetas',
    dry: () => 'el secado',
    sick: () => 'la plaga',
    red: () => 'el abono rojo',
  };
  const VIGOUR = {
    strong: 'Esta ha salido fuerte. Merece que la mimes.',
    weak: 'Esta ha salido floja. No le gastes el abono bueno.',
    plain: 'Esta ha salido normal, ni fuerte ni floja.',
  };

  function brakesText(fc, envId) {
    if (!fc.brakes.length) return 'No se le puede pedir más: lo que salga ya es cosa suya.';
    return `Lo que más la frena: ${fc.brakes.map((id) => BRAKES[id](envId === 'indoor')).join(' y ')}.`;
  }

  // Qué puede salir. title: la frase de encima. b: la planta, si ya existe
  function odds(state, fc, envId, title, b) {
    const seen = ORDER.filter((id) => fc.odds[id] > 0);
    const vig = b && b.status === 'growing' ? IC.Garden.vigour(state, b) : '';
    const body = fc.sure
      ? `<p class="gd-sure" style="--q:${paint(fc.qualityId)}">${IC.Catalog.WEED_QUALITIES[fc.qualityId].stars} <b>${esc(nameOf(fc.qualityId))}</b></p>`
      : `<div class="gd-bar" role="img" aria-label="${seen.map((id) => `${nameOf(id)} ${fc.odds[id]} %`).join(', ')}">${seen.map((id) => `<i style="flex:${fc.odds[id]};background:${paint(id)}"></i>`).join('')}</div>
         <ul class="gd-legend">${seen.map((id) => `<li class="${id === fc.qualityId ? 'on' : ''}" style="--q:${paint(id)}">${esc(nameOf(id))} <b>${fc.odds[id]} %</b></li>`).join('')}</ul>`;
    return `
      <div class="gd-odds">
        <h4>${esc(title)}</h4>
        ${body}
        ${vig ? `<p class="gd-vig ${vig}">${VIGOUR[vig]}</p>` : ''}
        ${b && b.status === 'ready_bag' ? '' : `<p>${brakesText(fc, envId)}</p>`}
      </div>`;
  }

  // Ya recogida o a punto: por qué no ha salido mejor
  const why = (fc, envId) => (fc.brakes.length ? `<p class="card-desc gd-why">${brakesText(fc, envId).replace('la frena', 'la ha frenado')}</p>` : '');

  // Lo que ganas con una compra del Grow Shop
  const BOOST = { bad: 'Salen malas', good: 'Salen buenas o mejor', top: 'Salen excelentes' };
  function boost(state, key) {
    const inside = key === 'pots' || key === 'lights' || key === 'indoorDryer';
    const up = state.grow.upgrades;
    const b = IC.Garden.boost(state, key, inside || (key === 'wateringCan' && (up.lights > 0 || !up.soil)) ? 'indoor' : 'outdoor');
    if (!b) return '';
    return `<span class="own">${BOOST[b.kind]}: ${b.now} % → ${b.next} %</span>`;
  }

  function nextText(d) {
    if (d.max) return 'Al máximo. Aun así, alguna te saldrá regular: es una planta, no una fábrica.';
    const goal = d.lvl + 1;
    const crops = d.left === 1 ? 'Una cosecha más' : `Unas ${d.left} cosechas`;
    const gift = goal === IC.Garden.SEES_LUCK ? ' Ahí notarás qué plantas han salido fuertes.' : goal === IC.Garden.SEES_ALL ? ' Ahí sabrás lo que va a dar cada una.' : '';
    return `${crops} para el nivel ${goal}.${gift}`;
  }

  const bar = (d) => `<div class="sk-bar" role="progressbar" aria-label="Jardinería" aria-valuenow="${d.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${d.pct}%"></i></div>`;

  // En la sala de cultivo, debajo de la planta
  function panel(state) {
    const d = IC.Garden.view(state);
    return `
      <button class="gd-panel" data-action="open-skills" aria-label="Jardinería, nivel ${d.lvl}. Ver tus habilidades">
        ${LEAF}
        <span><strong>Jardinería ${d.lvl}</strong> <em>${esc(d.title)}</em>${bar(d)}<small>${nextText(d)}</small></span>
      </button>`;
  }

  // En la ficha de habilidades
  function card(state) {
    const d = IC.Garden.view(state);
    const done = d.crops ? `Llevas ${d.crops === 1 ? '1 cosecha' : `${d.crops} cosechas`} de ${d.strains === 1 ? '1 variedad' : `${d.strains} variedades`}.` : '';
    return `
      <article class="sk-item gd-item">
        <header>${LEAF}<div><h5>Jardinería</h5><span>${esc(d.title)}</span></div><strong class="sk-lvl" aria-label="Nivel ${d.lvl}">${d.lvl}</strong></header>
        ${bar(d)}
        <p class="sk-next">${nextText(d)}</p>
        <p class="gd-how">Esta no se entrena: se aprende cultivando. Cuenta cada cosecha, y más si la has cuidado o si es una variedad nueva. También curar plagas y el consejo diario de Nico, el del Grow Shop. ${done}</p>
        <dl>${d.perks.map((p) => `<div><dt>${esc(p.label)}</dt><dd>${esc(p.now)}${p.next && p.next !== p.now ? `<em>${esc(p.next)}</em>` : ''}</dd></div>`).join('')}</dl>
      </article>`;
  }

  IC.GardenUI = { LEAF, odds, why, boost, panel, card, nameOf };
})(window);
