// Imperio Criminal — ui/plants.js
// Cogollos y plantas montados en SVG con piezas pintadas (assets/cultivo, salen de tools/hornear-cultivo.ps1).
// La misma variedad sale siempre igual; cada planta tiene su propia forma y crece de forma continua.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const f1 = (n) => Math.round(n * 10) / 10;
  const f2 = (n) => Math.round(n * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function makeRng(seed) {
    let a = IC.State.hashString(String(seed)) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mix(hexA, hexB, t) {
    const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    return '#' + [0, 1, 2].map((i) => Math.round(lerp(p(hexA, i), p(hexB, i), clamp(t, 0, 1))).toString(16).padStart(2, '0')).join('');
  }

  // Forma del cogollo y porte según el linaje
  const LINEAGES = {
    indica: { budW: 1.18, budH: 0.92, height: 122, spread: 66 },
    hibrida: { budW: 1, budH: 1, height: 144, spread: 58 },
    sativa: { budW: 0.8, budH: 1.16, height: 164, spread: 50 },
  };
  const getLineage = (st) => LINEAGES[st.lineage] || LINEAGES.hibrida;
  const getStrain = (id) => IC.Catalog.WEED_STRAINS[id] || IC.Catalog.WEED_STRAINS.og_kush;

  // Aspecto según calidad: cuánta escarcha de resina, cuánto se apaga el color y lo apretado que está
  const LOOKS = {
    mala: { frost: 0, dull: 0.85, density: 0.72, sparks: 0 },
    neutra: { frost: 0.06, dull: 0.3, density: 0.9, sparks: 0 },
    buena: { frost: 0.2, dull: 0, density: 1, sparks: 0.4 },
    excelente: { frost: 0.42, dull: 0, density: 1.08, sparks: 1 },
  };

  // --- COGOLLO ---
  // Los siete cogollos pintados comparten silueta: apilados con más o menos opacidad dan cualquier color intermedio
  const BUDS = {
    verde: 'assets/cultivo/cogollo_verde.png',
    morado: 'assets/cultivo/cogollo_morado.png',
    azul: 'assets/cultivo/cogollo_azul.png',
    rosa: 'assets/cultivo/cogollo_rosa.png',
    naranja: 'assets/cultivo/cogollo_naranja.png',
    plata: 'assets/cultivo/cogollo_plata.png',
    malo: 'assets/cultivo/cogollo_malo.png',
  };

  function hueOf(hex) {
    const [r, g, b] = [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16));
    const mx = Math.max(r, g, b);
    const d = mx - Math.min(r, g, b);
    if (!d) return 120;
    return 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
  }

  // Tono propio de cada variedad sobre el verde de base, según su color en el catálogo
  const tones = {};
  function budTone(strainId) {
    if (tones[strainId]) return tones[strainId];
    const h = hueOf(getStrain(strainId).leafColor);
    const own = ((IC.State.hashString(strainId + 'g') % 100) / 100 - 0.5) * 0.24;
    const [tone, a] =
      h < 62 ? ['naranja', lerp(0.72, 0.36, clamp((h - 26) / 26, 0, 1))]
      : h < 105 ? ['naranja', 0.12]
      : h < 150 ? ['plata', 0.1]
      : h < 186 ? ['plata', 0.42]
      : h < 262 ? ['azul', 0.88]
      : h < 286 ? ['morado', 0.94]
      : ['rosa', 0.92];
    return (tones[strainId] = { tone, a: clamp(a + own, 0, 1) });
  }

  // Punta hacia arriba, base en (0,0). mature 0-1: de verde a su color. amber 0-1: resina pasada. dry 0-1: seco y curado.
  // detail 0 (icono) a 3 (lupa): solo cambia los destellos de resina.
  function budShape(strainId, qualityId, w, h, opts) {
    const o = Object.assign({ detail: 1, mature: 1, amber: 0, dry: 0, seed: '' }, opts);
    const look = LOOKS[qualityId] || LOOKS.neutra;
    const own = budTone(strainId);
    const iw = w * 2.05 * (1 - o.dry * 0.08) * (0.8 + look.density * 0.2);
    const ih = h * 1.22 * (1 - o.dry * 0.04);
    // La lámina es cuadrada, con el dibujo en el 82 % del centro y el tallo un pelo a la izquierda
    const sw = iw / 0.82;
    const x = -sw * 0.479;
    const y = h * 0.1 - ih;
    const layer = (id, a) =>
      a < 0.04 ? '' : `<image href="${BUDS[id]}" x="${f1(x)}" y="${f1(y)}" width="${f1(sw)}" height="${f1(ih)}" preserveAspectRatio="none"${a < 0.99 ? ` opacity="${f2(a)}"` : ''}/>`;

    let sparks = '';
    const n = o.detail < 2 ? 0 : Math.round([0, 0, 22, 90][o.detail] * look.sparks * (0.3 + 0.7 * o.mature));
    if (n) {
      const rnd = makeRng(`${strainId}|${o.seed}`);
      for (let i = 0; i < n; i++) {
        const t = rnd();
        sparks += `M${f2((rnd() - 0.5) * iw * 0.56 * (1 - t * 0.72))} ${f2(-ih * (0.08 + t * 0.78))}h.01`;
      }
      sparks = `<path d="${sparks}" fill="none" stroke="${mix('#fbfff2', '#f7c560', o.amber)}" stroke-width="${f2(ih * [0, 0, 0.014, 0.008][o.detail])}" stroke-linecap="round" opacity="0.8"/>`;
    }

    // Sombra detrás para que se despegue de las hojas
    const shade = o.shade ? `<ellipse cx="0" cy="${f1(-ih * 0.42)}" rx="${f1(iw * 0.5)}" ry="${f1(ih * 0.52)}" fill="url(#bud-shade)"/>` : '';
    const flip = o.seed % 2 === 1;
    return `${shade}${flip ? '<g transform="scale(-1 1)">' : ''}${layer('verde', 1)}${layer(own.tone, own.a * (0.25 + 0.75 * o.mature))}${layer('malo', look.dull)}${layer('plata', look.frost * (0.35 + 0.65 * o.mature))}${layer('naranja', o.amber * 0.42 + o.dry * 0.2)}${sparks}${flip ? '</g>' : ''}`;
  }
  // Lámina suelta que más se le parece, para donde solo cabe una imagen
  const budSrc = (strainId) => {
    const own = budTone(strainId);
    return BUDS[own.a >= 0.5 ? own.tone : 'verde'];
  };
  const iconCache = new Map();

  // Con las imágenes ya cargadas, al redibujar la escena no parpadea nada
  const kept = new Map();
  function keep(list) {
    list.forEach((src) => {
      if (kept.has(src)) return;
      const img = new Image();
      img.src = src;
      kept.set(src, img);
    });
  }

  // Todo lo que puede salir en una planta. Se pide al abrir el juego para que el primer cultivo no se vea a medias
  function preload() {
    keep(Object.values(LEAVES).flatMap((l) => [l.front, l.back]).concat(DRY_LEAF.src, SPROUTS.map((s) => s.src), Object.values(BUDS)));
  }

  // El cogollo seco, sin marco: con el rabo en (0,0), unos 40 de ancho y 46 de alto. Para llenar bolsas (ui/dealer.js)
  function bud(strainId, qualityId) {
    return budShape(strainId, qualityId, 19.6 * lerp(1, getLineage(getStrain(strainId)).budW, 0.7), 38, { detail: 0, dry: 0.6 });
  }

  // Cogollo suelto para mochila, chips, chats y lupa. Se dibuja sobre 48 x 48
  function renderBudIcon(strainId, qualityId, size, opts) {
    const sz = size || 20;
    const key = `${strainId}|${qualityId}|${sz}|${opts ? JSON.stringify(opts) : ''}`;
    if (iconCache.has(key)) return iconCache.get(key);
    const lin = getLineage(getStrain(strainId));
    const detail = sz <= 44 ? 0 : sz <= 80 ? 2 : 3;
    const svg = `
      <svg class="bud-svg" width="${sz}" height="${sz}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <g transform="translate(23.4 43.4)">${budShape(strainId, qualityId, 19.6 * lerp(1, lin.budW, 0.7), 38, Object.assign({ detail, dry: 0.6 }, opts))}</g>
      </svg>`;
    if (iconCache.size > 400) iconCache.clear();
    iconCache.set(key, svg);
    return svg;
  }

  // --- HOJA PALMEADA ---
  // Hojas pintadas con la unión de los foliolos en (0,0), la punta en (0,-100) y el rabillo hacia abajo
  const LEAVES = {
    indica: { front: 'assets/cultivo/hoja_indica.png', back: 'assets/cultivo/hoja_indica_sombra.png', x: -70.2, w: 139.8, h: 140.4 },
    sativa: { front: 'assets/cultivo/hoja_sativa.png', back: 'assets/cultivo/hoja_sativa_sombra.png', x: -69.4, w: 138.8, h: 137.5 },
    hibrida: { front: 'assets/cultivo/hoja_hibrida.png', back: 'assets/cultivo/hoja_hibrida_sombra.png', x: -67.3, w: 134.8, h: 139.9 },
  };
  const DRY_LEAF = { src: 'assets/cultivo/hoja_seca.png', x: -66.3, w: 127.9, h: 142.8 };

  function leafDefs(lineageId) {
    const l = LEAVES[lineageId] || LEAVES.hibrida;
    keep([l.front, l.back, DRY_LEAF.src].concat(Object.values(BUDS)));
    const img = (id, src, p) => `<image id="${id}" href="${src}" x="${p.x}" y="-100" width="${p.w}" height="${p.h}"/>`;
    return `<defs>${img(`leaf-${lineageId}`, l.front, l)}${img(`leafb-${lineageId}`, l.back, l)}${img('leaf-dry', DRY_LEAF.src, DRY_LEAF)}<radialGradient id="bud-shade"><stop offset="0.45" stop-color="#050a04" stop-opacity="0.8"/><stop offset="1" stop-color="#050a04" stop-opacity="0"/></radialGradient></defs>`;
  }

  // Los primeros días es un brote pintado: hasta qué crecimiento vale cada uno y su proporción
  const SPROUTS = [
    { until: 0.05, src: 'assets/cultivo/brote_1.png', w: 0.68, stem: 0.493 },
    { until: 0.1, src: 'assets/cultivo/brote_2.png', w: 1.117, stem: 0.477 },
    { until: 0.16, src: 'assets/cultivo/brote_3.png', w: 0.932, stem: 0.473 },
    { until: 0.23, src: 'assets/cultivo/brote_4.png', w: 1.033, stem: 0.482 },
  ];

  // --- PLANTA ---
  // Puntos de cogollo que tiene cada tipo de poda (el índice es el que se corta en la cosecha)
  const BUD_COUNT = { natural: 7, topped: 8, lst: 9 };

  // Esqueleto de la planta: tallos, hojas y puntos de cogollo en coordenadas del dibujo
  function buildPlant(batch, pct, cx, baseY) {
    const st = getStrain(batch.strainId);
    const lin = getLineage(st);
    const training = batch.training || 'natural';
    const rnd = makeRng(`${batch.strainId}|${batch.startedAtV}|${batch.plotId || ''}`);
    const g = clamp(pct / 100, 0, 1);
    const grown = Math.pow(clamp(g / 0.72, 0, 1), 0.85);
    const H = lin.height * (training === 'topped' ? 0.86 : training === 'lst' ? 0.74 : 1) * (0.94 + rnd() * 0.1);
    const h = 14 + (H - 14) * grown;
    const spread = lin.spread * (training === 'lst' ? 1.42 : training === 'topped' ? 1.16 : 1);
    const lean = (rnd() - 0.5) * 7;
    const stemX = (t) => cx + Math.sin(t * Math.PI) * lean;

    const nodes = 6;
    const stems = [];
    const leaves = [];
    const tips = [];
    for (let k = 0; k < nodes; k++) {
      const pos = 0.16 + (k / (nodes - 1)) * 0.66;
      const age = clamp((grown - pos * 0.92) / 0.24, 0, 1);
      if (age <= 0.02) continue;
      const x = stemX(pos);
      [-1, 1].forEach((side) => {
        const y = baseY - pos * h + side * (k % 2 ? 1 : -1) * 0.028 * h; // Ramas algo alternas, no en espejo
        const len = spread * lerp(1, 0.42, k / (nodes - 1)) * age * (0.92 + rnd() * 0.16);
        const rise = (training === 'lst' ? (1 - pos) * h * 0.9 : len * 0.92) * age;
        const tx = x + side * len;
        const ty = y - rise;
        stems.push({ d: `M${f1(x)} ${f1(y)}Q${f1(x + side * len * 0.6)} ${f1(y - rise * 0.3)} ${f1(tx)} ${f1(ty)}`, w: lerp(1.2, 2.7, age * (1 - k / nodes)) });
        // Hoja grande del nudo y hojas de la punta de la rama
        leaves.push({ x: x + side * len * 0.28, y: y - rise * 0.1, s: (46 + rnd() * 9) * age, a: side * (80 + rnd() * 22), back: true });
        leaves.push({ x: x + side * len * 0.55, y: y - rise * 0.42, s: (31 + rnd() * 8) * age, a: side * (98 + rnd() * 26) });
        leaves.push({ x: x + side * len * 0.7, y: y - rise * 0.6, s: (27 + rnd() * 6) * age, a: side * (22 + rnd() * 22), back: true });
        leaves.push({ x: tx, y: ty, s: 32 * age, a: side * (56 + rnd() * 14) });
        leaves.push({ x: tx, y: ty, s: 27 * age, a: side * -14 + (rnd() - 0.5) * 18 });
        tips.push({ k, side, x: tx, y: ty });
      });
    }

    const topY = baseY - h;
    const apexes = [];
    if (training === 'topped' && grown > 0.45) {
      const forkY = baseY - h * 0.72;
      [-1, 1].forEach((side) => {
        const ax = stemX(0.72) + side * 17;
        stems.push({ d: `M${f1(stemX(0.72))} ${f1(forkY)}Q${f1(ax)} ${f1(forkY - 4)} ${f1(ax)} ${f1(topY)}`, w: 3.4 });
        apexes.push({ x: ax, y: topY });
      });
      stems.unshift({ d: `M${cx} ${baseY}Q${f1(stemX(0.4))} ${f1(baseY - h * 0.4)} ${f1(stemX(0.72))} ${f1(forkY)}`, w: lerp(2.2, 5, grown) });
    } else {
      stems.unshift({ d: `M${cx} ${baseY}Q${f1(stemX(0.5))} ${f1(baseY - h * 0.5)} ${f1(stemX(1))} ${f1(topY)}`, w: lerp(2.1, 5, grown) });
      apexes.push({ x: stemX(1), y: topY });
    }
    apexes.forEach((p) => {
      const s = lerp(10, 35, clamp(grown * 1.3, 0, 1));
      leaves.push({ x: p.x, y: p.y, s, a: -58 });
      leaves.push({ x: p.x, y: p.y, s, a: 58 });
      leaves.push({ x: p.x, y: p.y, s: s * 0.9, a: (rnd() - 0.5) * 16 });
    });

    // De arriba abajo y por parejas: puntas principales y después ramas
    const sites = apexes.map((p) => ({ x: p.x, y: p.y, w: 27, h: 60 }));
    const branchPairs = (BUD_COUNT[training] - (training === 'topped' ? 2 : 1)) / 2;
    const order = [4, 2, 0, 3].slice(0, branchPairs);
    order.forEach((k) =>
      tips.filter((t) => t.k === k).forEach((t) => sites.push({ x: t.x, y: t.y, w: lerp(22, 19, k / 5), h: lerp(41, 34, k / 5) }))
    );
    sites.forEach((s) => {
      s.w *= lin.budW;
      s.h *= lin.budH;
    });

    // Sitios donde se secan hojas viejas: parte baja, tres alturas por lado para que no se pisen
    const dead = tips
      .filter((t) => t.k <= 2)
      .map((t) => ({ x: lerp(cx, t.x, [0.5, 0.74, 0.4][t.k]), y: baseY - (baseY - topY) * [0.2, 0.4, 0.55][t.k], a: t.side * 128 }));
    return { st, g, stems, leaves, sites, dead, topY };
  }

  // Devuelve { svg, buds:[{x,y,r}], dead:[{x,y}] } con posiciones en el mismo sistema que el dibujo
  function renderPlant(batch, pct, cx, baseY, opts) {
    const o = Object.assign({ detail: 1, thirsty: false, qualityId: 'buena', amber: 0 }, opts);
    const p = buildPlant(batch, pct, cx, baseY);
    const linId = LINEAGES[p.st.lineage] ? p.st.lineage : 'hibrida';
    const sick = batch.diseaseId;
    const droop = o.thirsty ? 34 : 0;
    // El color de la planta entera cuando algo va mal
    const mood = sick === 'carencia' ? 'sepia(0.55) saturate(1.8) hue-rotate(-6deg) brightness(1.12)' : o.thirsty ? 'sepia(0.35) saturate(0.85)' : '';

    const leafSvg = (l) => `<use href="#leaf${l.back ? 'b' : ''}-${linId}" transform="translate(${f1(l.x)} ${f1(l.y)}) rotate(${f1(l.a + Math.sign(l.a || 1) * droop)}) scale(${(l.s / 100).toFixed(3)})"/>`;

    const flower = clamp((p.g - 0.6) / 0.4, 0, 1);
    const snipped = Array.isArray(batch.snippedBuds) ? batch.snippedBuds : [];
    const buds = [];
    let budSvg = '';
    if (flower > 0) {
      const k = 0.34 + 0.66 * flower;
      p.sites.forEach((s, i) => {
        const w = s.w * k;
        const h = s.h * k;
        const y = s.y + h * 0.42;
        buds.push({ x: s.x, y: y - h * 0.5, r: Math.max(w, h) * 0.5 });
        if (snipped.includes(i)) return;
        budSvg += `<g transform="translate(${f1(s.x)} ${f1(y)})${droop ? ` rotate(${s.x < cx ? -9 : 9})` : ''}">${budShape(batch.strainId, o.qualityId, w, h, { detail: o.detail, mature: clamp((flower - 0.25) / 0.75, 0, 1), amber: o.amber, seed: i % 3, shade: true })}</g>`;
      });
    }

    const deadIds = Array.isArray(batch.deadLeaves) ? batch.deadLeaves : [];
    const dead = [];
    let deadSvg = '';
    deadIds.forEach((id) => {
      const d = p.dead[id];
      if (!d) return;
      dead.push({ id, x: d.x + Math.sign(d.a) * 9, y: d.y + 6 });
      deadSvg += `<use href="#leaf-dry" transform="translate(${f1(d.x)} ${f1(d.y)}) rotate(${d.a}) scale(0.28)"/>`;
    });

    let sickSvg = '';
    const mid = p.leaves.filter((l) => !l.back).slice(0, 9);
    if (sick === 'arana_roja') {
      sickSvg = mid
        .map((l, i) => `<path d="M${f1(l.x - 12)} ${f1(l.y - 6)}Q${f1(l.x)} ${f1(l.y + 5)} ${f1(l.x + 12)} ${f1(l.y - 8)}M${f1(l.x - 7)} ${f1(l.y - 10)}Q${f1(l.x + 2)} ${f1(l.y)} ${f1(l.x + 6)} ${f1(l.y + 7)}" fill="none" stroke="#f1f5f9" stroke-opacity="0.5" stroke-width="0.8"/>${i % 2 ? '' : `<circle cx="${f1(l.x + 3)}" cy="${f1(l.y - 2)}" r="1.9" fill="#dc2626" stroke="#450a0a" stroke-width="0.5"/>`}`)
        .join('');
    } else if (sick === 'oidio') {
      sickSvg = `<g fill="#f1f5f9">${mid
        .map((l) => `<circle cx="${f1(l.x + 4)}" cy="${f1(l.y - 5)}" r="4.6" opacity="0.5"/><circle cx="${f1(l.x - 5)}" cy="${f1(l.y - 1)}" r="3" opacity="0.6"/>`)
        .join('')}</g>`;
    }

    const sprout = SPROUTS.find((s) => p.g < s.until);
    if (sprout) {
      const sh = (baseY - p.topY) * 1.12 + 4;
      const svg = `
        <g class="${o.still ? '' : 'plant-sway'}" style="transform-origin:${cx}px ${baseY}px${mood ? `;filter:${mood}` : ''}">
          <image href="${sprout.src}" x="${f1(cx - sh * sprout.w * sprout.stem)}" y="${f1(baseY + 2 - sh)}" width="${f1(sh * sprout.w)}" height="${f1(sh)}" preserveAspectRatio="none"/>
          ${sickSvg}
        </g>`;
      return { svg, buds, dead: [] };
    }

    const stemColor = mix('#6f9a48', '#5b4a2a', p.g * 0.45);
    const svg = `
      ${leafDefs(linId)}
      <g class="${o.still ? '' : 'plant-sway'}" style="transform-origin:${cx}px ${baseY}px">
        <g${mood ? ` style="filter:${mood}"` : ''}>
          ${p.leaves.filter((l) => l.back).map(leafSvg).join('')}
          <g fill="none" stroke-linecap="round">${p.stems
            .map((s) => `<path d="${s.d}" stroke="${mix(stemColor, '#0b1208', 0.8)}" stroke-width="${f1(s.w + 1.8)}"/>`)
            .join('')}${p.stems.map((s) => `<path d="${s.d}" stroke="${stemColor}" stroke-width="${f1(s.w)}"/>`).join('')}</g>
          ${p.leaves.filter((l) => !l.back).map(leafSvg).join('')}
        </g>
        ${deadSvg}
        ${budSvg}
        ${sickSvg}
      </g>`;
    return { svg, buds, dead };
  }

  // Ramas colgadas boca abajo; dry 0-1 va del verde fresco al curado
  function renderHanging(batch, dry, hangY, qualityId, detail) {
    const lin = getLineage(getStrain(batch.strainId));
    const linId = LINEAGES[getStrain(batch.strainId).lineage] ? getStrain(batch.strainId).lineage : 'hibrida';
    return (
      leafDefs(linId) +
      [104, 162, 220, 278]
        .map((x, i) => {
          const y = hangY + (i === 1 || i === 2 ? 11 : 7);
          const bud = (dx, dy, w, h, rot, seed) =>
            `<g transform="translate(${x + dx} ${y + dy}) rotate(${180 + rot})">${budShape(batch.strainId, qualityId, w * lin.budW, h * lin.budH, { detail: detail === undefined ? 1 : detail, dry, seed })}</g>`;
          // La hoja verde se va borrando y deja ver la seca que tiene debajo
          const leaf = (dx, dy, a) => {
            const at = `transform="translate(${x + dx} ${y + dy}) rotate(${a}) scale(${f2(0.23 - dry * 0.05)})"`;
            return `<use href="#leaf-dry" ${at}/>${dry < 0.95 ? `<use href="#leaf-${linId}" ${at} opacity="${f2(1 - dry)}"/>` : ''}`;
          };
          return `
            <g class="hang-sway" style="transform-origin:${x}px ${y}px;animation-delay:${-i * 0.9}s">
              <path d="M${x - 4} ${y - 5}L${x} ${y + 3}L${x + 4} ${y - 5}" fill="none" stroke="#d6c7a1" stroke-width="1.6"/>
              <path d="M${x} ${y}V${y + 66}M${x} ${y + 20}L${x - 13} ${y + 31}M${x} ${y + 28}L${x + 13} ${y + 40}" fill="none" stroke="#6d6a35" stroke-width="3" stroke-linecap="round"/>
              ${leaf(-3, 17, 205)}${leaf(3, 25, 155)}
              ${bud(-13, 27, 15, 28, 10, 1)}${bud(13, 36, 15, 28, -10, 2)}${bud(0, 48, 20, 44, 0, 0)}
            </g>`;
        })
        .join('')
    );
  }

  IC.Plants = { renderBudIcon, bud, budSrc, keep, preload, renderPlant, renderHanging, BUD_COUNT };
})(window);
