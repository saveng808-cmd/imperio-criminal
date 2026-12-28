// Imperio Criminal — ui/garden.js
// Lo que se ve de la jardinería: qué puede salir de una planta, qué la frena, cuánto mejora una compra y tu nivel.
// Las reglas están en core/garden.js y los estilos en garden.css y plant.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const ORDER = ['mala', 'neutra', 'buena', 'excelente'];
  const LEAF = '<svg class="gd-leaf" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-7"/><path d="M12 14c-1.700-3-1.700-7.500 0-11 1.700 3.500 1.700 8 0 11z"/><path d="M12 14c-3.300-.4-6.200-2.600-7.600-6 3.700.4 6.500 2.600 7.600 6zM12 14c3.300-.4 6.200-2.600 7.600-6-3.700.4-6.500 2.600-7.600 6z"/><path d="M12 14.500c-2.600 1.500-5.300 1.500-7.500.2 2.400-1.300 5.200-1.300 7.500-.2zM12 14.500c2.600 1.500 5.300 1.500 7.500.2-2.400-1.300-5.200-1.300-7.500-.2z"/></svg>';

  const nameOf = (id) => IC.Catalog.WEED_QUALITIES[id].name.replace('+', '');

  // Lo que la frena: el dibujo, el nombre y qué se puede hacer
  const gear = (kind, lvl, env) => IC.GrowArt.gear(kind, lvl, env);
  const BRAKES = {
    care: () => [IC.PlantUI.pic('cora_1'), 'Cuidados', 'Riégala cuando le toque y quítale las hojas secas en cuanto salgan.'],
    know: () => [IC.PlantUI.pic('guante'), 'Tu mano', 'Te falta práctica. Se coge cosecha a cosecha: con más jardinería, la misma planta sale mejor.'],
    site: (env) =>
      env === 'indoor'
        ? [IC.HudUI.icon('sol'), 'Quiere sol', 'Es de las que van en un patio. En el armario se queda sin altura y sale peor.']
        : [gear('lights', 1), 'Quiere armario', 'Es de las que van dentro, con su foco. Al aire libre sale peor.'],
    train: () => [IC.PlantUI.pic('cuerda'), 'Sin guiar', `Entre el ${IC.Catalog.GROW_TRAINING_WINDOW.minPct} y el ${IC.Catalog.GROW_TRAINING_WINDOW.maxPct} % de su vida se le pueden guiar las ramas, y sale mejor.`],
    ripe: () => [IC.HudUI.icon('reloj'), 'El corte', 'Hay que cortarla en su punto: ni verde ni pasada.'],
    room: (env) => (env === 'indoor' ? [gear('lights', 1), 'La luz', 'Con mejores focos crece antes y sale mejor.'] : [gear('soil', 1), 'La tierra', 'Con mejor tierra da más y sale mejor.']),
    pots: () => [gear('pots', 1), 'La maceta', 'En una mejor, la raíz respira y se nota.'],
    air: () => [gear('fan', 1), 'El aire', 'Está cargado. Con mejor ventilación hay menos plagas y sale mejor.'],
    cover: () => [gear('cover', 1), 'Sin cubrir', 'Tapada del sol fuerte y de las miradas sale mejor.'],
    dry: (env) => [gear('dryer', 1, env), 'El secado', 'Secándola de cualquier manera se pierde calidad por el camino.'],
    sick: () => [IC.PlantUI.pic('bicho'), 'La plaga', 'Cuanto antes la cures, menos se notará.'],
    red: () => [IC.GrowShop.bottle('fert_red'), 'Abono rojo', 'Engorda mucho, pero estropea la calidad.'],
  };
  const VIGOUR = {
    strong: 'Ha salido fuerte. Merece que la mimes.',
    weak: 'Ha salido floja. No le gastes el abono bueno.',
    plain: 'Ni fuerte ni floja: una planta normal.',
  };

  const brakeTip = (state, id, env) => (BRAKES[id] ? BRAKES[id](env) : null);
  const brakes = (fc, env, title) =>
    fc.brakes.length
      ? `<div class="pt-bits"><h4>${title}</h4><p>${fc.brakes.map((id) => IC.PlantUI.bit(`brake-${id}`, ...BRAKES[id](env))).join('')}</p></div>`
      : '';

  // Cómo está un sitio, en dos palabras. rank: cuanto más alto, antes hay que ir. Los colores (t-…) están en hq.css
  function status(state, plotId) {
    const b = state.grow[plotId];
    if (!b) {
      const lack = IC.Actions.getMissingGrowGear(state, plotId).some((m) => m.id !== 'wateringCan');
      return lack ? { rank: 0, tone: 'off', text: 'Por montar' } : { rank: 1, tone: 'free', text: 'Libre' };
    }
    if (b.diseaseId) return { rank: 9, tone: 'bad', text: 'Tiene plaga' };
    if (b.status === 'ready_harvest') return { rank: 8, tone: 'hot', text: b.trimmed ? 'Para secar' : IC.Actions.getRipeness(b).id === 'late' ? 'Se está pasando' : 'Para cortar' };
    if (b.status === 'growing' && (b.hydration || 0) <= 32) return { rank: 7, tone: 'thirst', text: 'Pide agua' };
    if (b.status === 'ready_bag') return { rank: 6, tone: 'good', text: 'Para recoger' };
    if (b.status === 'growing' && (b.deadLeaves || []).length >= 2) return { rank: 5, tone: 'warn', text: 'Hojas secas' };
    if (b.status === 'drying') return { rank: 2, tone: 'calm', text: 'Secándose' };
    return { rank: 3, tone: 'calm', text: `${Math.round(IC.Actions.getGrowPct(b))} %` };
  }
  // El sitio que pide atención antes
  const urgent = (state) => IC.Rooms.seen(state).reduce((best, id) => (status(state, id).rank > status(state, best).rank ? id : best));

  // El tarro lleno de lo que ha salido o va a salir seguro. Los de abajo van delante
  const HEAP = [[96, 270, -84], [204, 270, 80], [150, 258, 10], [88, 220, -28], [212, 220, 30], [150, 210, -6], [106, 170, 22], [196, 170, -20], [150, 156, 4]];
  const GLASS = 'M74 88C42 102 32 118 32 148V290C32 312 44 324 66 324H234C256 324 268 312 268 290V148C268 118 258 102 226 88Z';
  function jar(strainId, q) {
    const bud = IC.Plants.renderBudIcon(strainId, q, 132, { dry: 0.3, detail: 1 });
    return `<svg class="pt-jar" viewBox="0 0 300 340" aria-hidden="true"><path d="${GLASS}" fill="#fffdf2" fill-opacity="0.6"/><ellipse cx="150" cy="311" rx="100" ry="12" fill="#2a1a0e" opacity="0.28"/>${HEAP
      .map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a}) translate(-66 -66)">${bud}</g>`)
      .reverse()
      .join('')}<image href="assets/hud/tarros.webp" width="600" height="340"/></svg>`;
  }

  // Qué calidad puede salir: una barra repartida entre las cuatro y un cogollo de cada una, todos igual de grandes, que la
  // cantidad es otra cosa (antes eran tarros más o menos llenos y se leía como los gramos que ibas a sacar). wears: lo que ya lleva la planta, para ponerlo al lado
  function odds(state, fc, env, title, strainId, wears) {
    const one = (id) => `<li class="${id === fc.qualityId ? 'on' : ''} ${fc.odds[id] > 0 ? '' : 'none'}">${IC.Plants.renderBudIcon(strainId, id, 76, { dry: 0.3, detail: 1 })}<em class="dl-q q-${id}">${esc(nameOf(id))}</em><b>${fc.odds[id]} %</b></li>`;
    const mix = `<p class="pt-mix" aria-hidden="true">${ORDER.filter((id) => fc.odds[id] > 0).map((id) => `<i class="q-${id}" style="flex-grow:${fc.odds[id]}"></i>`).join('')}</p>`;
    return `
      <section class="pt-odds">
        <h4>${esc(title)}</h4>
        ${fc.sure ? `<p class="pt-sure q-${fc.qualityId}">${jar(strainId, fc.qualityId)}<b>${esc(nameOf(fc.qualityId))}</b></p>` : `${mix}<ul class="pt-jars">${ORDER.map(one).join('')}</ul><p class="pt-same">Toda la cosecha sale de la misma calidad.</p>`}
        <div class="pt-row">${wears || ''}${brakes(fc, env, 'La frena') || '<div class="pt-bits"><h4>No se le puede pedir más</h4></div>'}</div>
      </section>`;
  }

  // Lo que ganas con una compra del Grow Shop, en la habitación que sea
  const BOOST = { bad: 'Salen malas', good: 'Salen buenas o mejor', top: 'Salen excelentes' };
  function boost(state, kind, plotId) {
    const b = IC.Garden.boost(state, kind, plotId);
    if (!b) return '';
    return `<p class="gs-odds"><span>${BOOST[b.kind]}</span><b>${b.now} %</b><i aria-hidden="true"></i><b>${b.next} %</b></p>`;
  }

  function nextText(d) {
    if (d.max) return 'Al máximo. Aun así, alguna te saldrá regular: es una planta, no una fábrica.';
    const goal = d.lvl + 1;
    const crops = d.left === 1 ? 'Una cosecha más' : `Unas ${d.left} cosechas`;
    const gift = goal === IC.Garden.SEES_LUCK ? ' Ahí notarás qué plantas han salido fuertes.' : goal === IC.Garden.SEES_ALL ? ' Ahí sabrás lo que va a dar cada una.' : '';
    return `${crops} para el nivel ${goal}.${gift}`;
  }

  const bar = (d) => `<div class="sk-bar" role="progressbar" aria-label="Jardinería" aria-valuenow="${d.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${d.pct}%"></i></div>`;

  // Tu nivel, en una medalla. Lo que falta para el siguiente está en la ficha de habilidades
  function panel(state) {
    const d = IC.Garden.view(state);
    return `
      <button class="pt-tile" data-action="open-skills" aria-label="Jardinería, nivel ${d.lvl}, ${esc(d.title)}. Ver tus habilidades">
        <span class="pt-medal">${IC.PlantUI.pic('medalla')}<b class="hd-n">${IC.HudUI.drawn(String(d.lvl))}</b></span>
        <span><strong>Jardinería</strong><em class="pt-tube"><i style="width:${d.pct}%"></i></em><small>${esc(d.title)}</small></span>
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

  IC.GardenUI = { LEAF, status, urgent, odds, jar, brakes, brakeTip, vigourText: (v) => VIGOUR[v] || '', boost, panel, card, nameOf };
})(window);
