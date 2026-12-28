// Imperio Criminal — ui/hoodart.js
// El cuadro del barrio. Cada edificio se ve según su nivel: hay un cuadro entero por nivel (assets/era2/barrio_N.jpg), todos con
// la misma cámara y la misma calle, y aquí se coge de cada uno solo la manzana del edificio que está en ese nivel.
// El nivel 2 sale del cuadro de siempre, assets/scene_sede.jpg, y hace de fondo.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const W = 1344;
  const H = 756;
  const BASE = 2;
  // Los niveles que ya están pintados. Los que falten se ven como el más parecido por debajo
  const READY = [0, 1, BASE, 3, 4, 5, 6].filter((n) => IC.Painted.has(`barrio_${n}`));
  const src = (n) => IC.Painted.src(`barrio_${n}`);
  const image = (href, more) => `<image href="${href}" width="${W}" height="${H}" preserveAspectRatio="none" ${more || ''}/>`;
  // Una miniatura borrosa, para que con mala conexión no salga un hueco negro mientras baja el cuadro
  const blur = image(IC.PaintedBlur);

  // La manzana de cada edificio en el cuadro, hasta el bordillo. El borde se difumina para que no se note el corte
  const BLOCKS = {
    garito: 'M150 0H420L520 60 604 100 642 150 650 236 330 356 22 258 18 140 138 76z',
    garaje: 'M862 90 884 0H1160L1270 84 1318 214 1250 330 1182 394 1080 384 960 368 880 350 796 300 804 236 850 190z',
    tapadera: 'M112 410 262 336 486 398 556 440 548 530 572 618 340 744H250L20 640 70 560 116 500z',
    enfermeria: 'M826 420 978 338 1092 370 1200 432 1266 490 1314 580 1306 668 1190 704 1040 738 768 622 818 560z',
  };

  // Lo que en algún nivel se sale de su manzana: los focos y la alfombra del club, y las guirnaldas del casino
  const WIDER = {
    tapadera: {
      5: 'M44 396 112 396 262 336 486 398 604 408 548 540 572 618 534 694 452 746H250L20 640 70 560 80 500z',
      6: 'M112 410 200 362 300 312 322 314 450 372 520 420 548 530 572 618 340 744H250L20 640 70 560 90 500z',
    },
  };
  const blockOf = (id, n) => (WIDER[id] && WIDER[id][n]) || BLOCKS[id];

  function lookOf(level) {
    const lvl = Math.max(0, Math.min(6, level || 0));
    const under = READY.filter((n) => n <= lvl);
    return under.length ? Math.max(...under) : Math.min(...READY);
  }

  // Baja lo que se va a ver enseguida: el barrio como está, las salas del local y cómo quedará cada edificio. Sin partida, solo el barrio
  function warm(state) {
    const b = state ? Object.keys(BLOCKS).map((id) => state.buildings[id] || 0) : [1, 0];
    const rooms = ['almacen', 'cuarto', 'despacho'].map((n) => (state && state.buildings.garito >= 4 ? IC.Painted.best(`${n}_2`, n) : IC.Painted.best(n)));
    IC.Plants.keep([...new Set([BASE, ...b.map(lookOf)].map(src).concat(state ? rooms.filter(Boolean).map(IC.Painted.src) : [], state ? b.map((n) => src(lookOf(n + 1))) : []))]);
  }

  function render(state) {
    const by = {};
    Object.keys(BLOCKS).forEach((id) => {
      const n = lookOf(state.buildings[id]);
      if (n !== BASE) (by[n] = by[n] || []).push(id);
    });
    warm(state);
    const layers = Object.keys(by).map(
      (n) => `<mask id="hood-${n}-${by[n].join('-')}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><path d="${by[n].map((id) => blockOf(id, n)).join('')}" fill="#fff" filter="url(#hood-soft)"/></mask>${image(src(n), `mask="url(#hood-${n}-${by[n].join('-')})"`)}`
    );
    return `
      <svg class="scene-stage-img" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Tu barrio visto desde arriba">
        <defs><filter id="hood-soft" filterUnits="userSpaceOnUse" x="-40" y="-40" width="${W + 80}" height="${H + 80}"><feGaussianBlur stdDeviation="7"/></filter></defs>
        ${blur}${image(src(BASE))}${layers.join('')}${IC.StreetUI.layer(state)}
      </svg>`;
  }

  // Cómo está un edificio y cómo quedará al mejorarlo, para su ficha. Nada si por fuera no va a cambiar
  // Cómo es un local por dentro, en su ficha
  const inside = (name) => (IC.Painted.has(name) ? `<img class="hood-in" src="${IC.Painted.src(name)}" alt="">` : '');
  const FRAMES = { garito: '30 0 600 375', garaje: '744 10 600 375', tapadera: '0 340 600 375', enfermeria: '744 356 600 375' };
  const peek = (id, n) => `<svg viewBox="${FRAMES[id]}" aria-hidden="true">${blur}${image(src(n))}</svg>`;
  function change(state, id) {
    const lvl = state.buildings[id] || 0;
    const now = lookOf(lvl);
    const next = lookOf(lvl + 1);
    if (now === next) return '';
    return `<div class="hood-change"><figure>${peek(id, now)}<figcaption>${lvl ? 'Ahora' : 'Cerrado'}</figcaption></figure><figure class="next">${peek(id, next)}<figcaption>${lvl ? `Nivel ${lvl + 1}` : 'Al comprarlo'}</figcaption></figure></div>`;
  }

  // El cuadro entero en el que un edificio de ese nivel se ve como toca
  const sceneFor = (level) => src(lookOf(level));

  IC.HoodArt = { render, change, inside, warm, sceneFor, lookOf, BLOCKS, READY };
})(window);
