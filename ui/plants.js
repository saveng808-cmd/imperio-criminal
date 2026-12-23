// Imperio Criminal — ui/plants.js
// Dibujo de cogollos y plantas en SVG, pieza a pieza (cálices, pistilos, tricomas, hojas).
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

  // Ancho de foliolo, forma del cogollo y porte según el linaje
  const LINEAGES = {
    indica: { leafWidth: 0.19, budW: 1.18, budH: 0.92, height: 122, spread: 66 },
    hibrida: { leafWidth: 0.14, budW: 1, budH: 1, height: 144, spread: 58 },
    sativa: { leafWidth: 0.095, budW: 0.8, budH: 1.16, height: 164, spread: 50 },
  };
  const getLineage = (st) => LINEAGES[st.lineage] || LINEAGES.hibrida;
  const getStrain = (id) => IC.Catalog.WEED_STRAINS[id] || IC.Catalog.WEED_STRAINS.og_kush;

  const PISTILS = ['#f08a24', '#e2711d', '#d9541e', '#f3a847'];
  // Aspecto según calidad: cuánta resina, cuánto se seca el color y lo apretado que está
  const LOOKS = {
    mala: { trichomes: 0, dull: 0.55, density: 0.72, pistils: 0.4 },
    neutra: { trichomes: 0.25, dull: 0.2, density: 0.9, pistils: 0.8 },
    buena: { trichomes: 0.6, dull: 0, density: 1, pistils: 1 },
    excelente: { trichomes: 1.3, dull: 0, density: 1.08, pistils: 1.2 },
  };

  // --- COGOLLO ---
  // Racimos ("lóbulos") de cálices hinchados que se solapan. Punta hacia arriba, base en (0,0).
  // detail 0 (icono) a 3 (lupa). mature 0-1: de pistilos blancos a naranjas.
  // amber 0-1: tricomas pasados. dry 0-1: seco y curado.
  const LOBES = [
    [2, 2, 1],
    [3, 3, 2, 1],
    [3, 3, 3, 2, 1],
    [3, 3, 4, 3, 3, 2, 1],
  ];

  function budShape(strainId, qualityId, w, h, opts) {
    const o = Object.assign({ detail: 1, mature: 1, amber: 0, dry: 0, seed: '' }, opts);
    const st = getStrain(strainId);
    const look = LOOKS[qualityId] || LOOKS.neutra;
    const rnd = makeRng(`${strainId}|${o.seed}|${o.detail}`);
    const width = w * (1 - o.dry * 0.1) * (0.86 + look.density * 0.14);
    const height = h * (1 - o.dry * 0.05);

    // Cada cálice es verde o del tono propio de la variedad: así las moradas se ven moradas y no grises
    const fade = (c) => mix(mix(c, '#75643a', clamp(look.dull * 0.8 + o.dry * 0.1, 0, 0.8)), '#e9f5d8', look.trichomes * 0.13 * o.mature);
    const greenTone = fade(mix('#86b545', '#5f9a3c', IC.State.hashString(strainId + 'g') % 100 / 100));
    const strainTone = fade(mix(mix(st.leafColor, '#2c3a1e', 0.2), greenTone, 0.12));
    const tintShare = 0.18 + 0.34 * o.mature;
    const outline = mix(mix(greenTone, strainTone, 0.4), '#060905', 0.7);
    const pistil = mix('#fdf3dc', PISTILS[IC.State.hashString(strainId) % PISTILS.length], o.mature);
    const leafCol = mix(mix('#3f7d32', st.leafColor, 0.12), '#6b5d33', look.dull * 0.7 + o.dry * 0.25);

    const layout = LOBES[o.detail];
    const rows = layout.length;
    const profile = (t) => (t < 0.35 ? 0.66 + t * 0.97 : 1 - Math.pow((t - 0.35) / 0.65, 1.8) * 0.7);
    const lobeR = Math.max((height / rows) * [1.15, 1.3, 1.42, 1.62][o.detail], width * 0.27);

    // Hojitas de azúcar: asoman entre los racimos
    const sugarLeaf = (x, y, len, rot) => {
      const lw = len * 0.17;
      return `<path transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)})" d="M0 0Q${f1(-lw * 1.3)} ${f1(-len * 0.35)} ${f1(-lw * 0.45)} ${f1(-len * 0.7)}L0 ${f1(-len)}L${f1(lw * 0.45)} ${f1(-len * 0.7)}Q${f1(lw * 1.3)} ${f1(-len * 0.35)} 0 0Z"/>`;
    };
    let back = '';
    const sugar = [3, 5, 7, 9][o.detail];
    for (let i = 0; i < sugar; i++) {
      const side = i % 2 ? 1 : -1;
      const t = 0.06 + (i / sugar) * 0.66;
      back += sugarLeaf(side * width * 0.3 * profile(t), -t * height, height * (0.26 + rnd() * 0.1), side * (78 - t * 48 + rnd() * 14));
    }

    // Cuerpo oscuro detrás de los cálices, para que no se vea el fondo entre ellos
    const hw = width * 0.4;
    const body = `<path fill="${mix(mix(greenTone, strainTone, 0.35), '#0a1408', 0.62)}" d="M0 ${f1(height * 0.02)}C${f1(-hw)} ${f1(height * 0.02)} ${f1(-hw * 1.25)} ${f1(-height * 0.42)} ${f1(-hw * 0.62)} ${f1(-height * 0.68)}Q${f1(-hw * 0.3)} ${f1(-height * 0.86)} 0 ${f1(-height * 0.88)}Q${f1(hw * 0.3)} ${f1(-height * 0.86)} ${f1(hw * 0.62)} ${f1(-height * 0.68)}C${f1(hw * 1.25)} ${f1(-height * 0.42)} ${f1(hw)} ${f1(height * 0.02)} 0 ${f1(height * 0.02)}Z"/>`;
    let calyxes = '';
    const spots = [];
    const calyx = (x, y, L, W, rot, shade) => {
      const tone = rnd() < tintShare ? strainTone : greenTone;
      const fill = shade > 0 ? mix(tone, '#0d1a0a', shade) : mix(tone, '#f1ffd0', -shade);
      const d = `M0 ${f1(L * 0.12)}C${f1(-W)} ${f1(L * 0.1)} ${f1(-W * 1.05)} ${f1(-L * 0.55)} ${f1(-W * 0.1)} ${f1(-L)}L${f1(W * 0.1)} ${f1(-L)}C${f1(W * 1.05)} ${f1(-L * 0.55)} ${f1(W)} ${f1(L * 0.1)} 0 ${f1(L * 0.12)}Z`;
      const shine =
        o.detail > 0
          ? `<path stroke="none" fill="${mix(tone, '#ffffff', 0.5)}" opacity="${f1(clamp(0.5 - shade, 0.12, 0.6))}" d="M${f1(-W * 0.3)} ${f1(-L * 0.18)}C${f1(-W * 0.78)} ${f1(-L * 0.36)} ${f1(-W * 0.5)} ${f1(-L * 0.7)} ${f1(-W * 0.1)} ${f1(-L * 0.86)}C${f1(-W * 0.34)} ${f1(-L * 0.6)} ${f1(-W * 0.36)} ${f1(-L * 0.4)} ${f1(-W * 0.3)} ${f1(-L * 0.18)}Z"/>`
          : '';
      calyxes += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)})"><path fill="${fill}" d="${d}"/>${shine}</g>`;
      const a = (rot * Math.PI) / 180;
      spots.push({ x, y, a, L, W, tx: x + Math.sin(a) * L, ty: y - Math.cos(a) * L });
    };

    // De arriba abajo: los racimos bajos tapan la base de los altos
    for (let r = rows - 1; r >= 0; r--) {
      const t = rows === 1 ? 0 : r / (rows - 1);
      const n = layout[r];
      const half = (width / 2) * profile(t) - lobeR * 0.62;
      const lobes = [];
      for (let i = 0; i < n; i++) lobes.push(n === 1 ? 0 : (i / (n - 1)) * 2 - 1);
      lobes.sort((a, b) => Math.abs(b) - Math.abs(a));
      lobes.forEach((u) => {
        const R = lobeR * (0.88 + rnd() * 0.26) * (r === rows - 1 ? 0.94 : 1);
        const x = u * Math.max(0, half) + (rnd() - 0.5) * width * 0.07;
        const y = -height * (0.12 + t * 0.62) + (rnd() - 0.5) * height * 0.04 + Math.abs(u) * height * 0.025;
        const tilt = u * (44 - t * 18) + (rnd() - 0.5) * 12;
        const lobeShade = 0.05 + Math.max(0, u) * 0.2 + Math.abs(u) * 0.08 + (1 - t) * 0.1;
        [-82, 82, -46, 46, 0].forEach((off) => {
          const k = 1 - Math.abs(off) / 260;
          calyx(x, y, R * 1.02 * k, R * 0.44, tilt + off + (rnd() - 0.5) * 12, lobeShade + 0.16 + rnd() * 0.14);
        });
        if (o.detail > 0) {
          [-40, 38, -2].forEach((off) =>
            calyx(x + Math.sin((off * Math.PI) / 180) * R * 0.1, y + R * 0.2, R * 0.78, R * 0.38, tilt + off + (rnd() - 0.5) * 14, lobeShade - 0.12 + rnd() * 0.14)
          );
        } else calyx(x, y + R * 0.16, R * 0.72, R * 0.4, tilt, lobeShade - 0.1);
      });
      // Alguna hojita por delante rompe el contorno
      if (o.detail > 0 && r > 0 && r < rows - 1 && rnd() < 0.8) {
        const side = rnd() < 0.5 ? -1 : 1;
        calyxes += `<g fill="${leafCol}">${sugarLeaf(side * width * 0.2, -height * (0.06 + t * 0.6), height * 0.2, side * (52 + rnd() * 26))}</g>`;
      }
    }

    // Pistilos: pelos finos y rizados
    let hairs = '';
    const hairCount = Math.round([4, 11, 20, 46][o.detail] * look.pistils);
    for (let i = 0; i < hairCount; i++) {
      const s = spots[Math.floor(rnd() * spots.length)];
      const len = height * (0.065 + rnd() * 0.075);
      const a = s.a + (rnd() - 0.5) * 2.2;
      const curl = (rnd() < 0.5 ? -1 : 1) * len * (0.35 + rnd() * 0.45);
      const ex = Math.sin(a) * len;
      const ey = -Math.cos(a) * len;
      hairs += `M${f2(lerp(s.x, s.tx, 0.8))} ${f2(lerp(s.y, s.ty, 0.8))}c${f2(ex * 0.35)} ${f2(ey * 0.35)} ${f2(ex * 0.8 + Math.cos(a) * curl)} ${f2(ey * 0.8 + Math.sin(a) * curl)} ${f2(ex)} ${f2(ey)}`;
    }

    // Tricomas: escarcha fina de resina, más densa cuanto mejor es
    const frost = { '#fbfff2': '', '#f0ab3f': '' };
    const tricCount = Math.round([12, 70, 220, 950][o.detail] * look.trichomes * (0.3 + 0.7 * o.mature));
    const tr = [0.4, 0.3, 0.24, 0.19][o.detail] * (h / 36);
    for (let i = 0; i < tricCount; i++) {
      const s = spots[Math.floor(rnd() * spots.length)];
      const k = Math.sqrt(rnd());
      const px = lerp(s.x, s.tx, k) + (rnd() - 0.5) * s.W * 1.3 * (1.1 - k);
      const py = lerp(s.y, s.ty, k) + (rnd() - 0.5) * s.W * 0.5;
      const col = rnd() < o.amber * 0.75 ? '#f0ab3f' : '#fbfff2';
      frost[col] += `M${f2(px)} ${f2(py)}h.01`;
    }

    const sw = [0.8, 0.55, 0.42, 0.34][o.detail] * (h / 36);
    return `
      <g fill="${leafCol}" stroke="${outline}" stroke-width="${f2(sw)}" stroke-linejoin="round">${back}</g>
      <g stroke="${outline}" stroke-width="${f2(sw)}" stroke-linejoin="round">${body}${calyxes}</g>
      <path d="${hairs}" fill="none" stroke="${mix(pistil, '#6b4a26', look.dull * 0.6)}" stroke-width="${f2([0.8, 0.6, 0.5, 0.42][o.detail] * (h / 36))}" stroke-linecap="round"/>
      ${Object.keys(frost)
        .filter((c) => frost[c])
        .map((c) => `<path d="${frost[c]}" fill="none" stroke="${c}" stroke-width="${f2(tr * 2)}" stroke-linecap="round" opacity="0.82"/>`)
        .join('')}`;
  }
  const iconCache = new Map();

  // Cogollo suelto para mochila, chips, chats y lupa
  function renderBudIcon(strainId, qualityId, size, opts) {
    const sz = size || 20;
    const key = `${strainId}|${qualityId}|${sz}|${opts ? JSON.stringify(opts) : ''}`;
    if (iconCache.has(key)) return iconCache.get(key);
    const lin = getLineage(getStrain(strainId));
    const detail = sz <= 26 ? 0 : sz <= 44 ? 1 : sz <= 80 ? 2 : 3;
    const w = 28 * lin.budW;
    const h = 42 * clamp(lin.budH, 0.95, 1.02);
    const svg = `
      <svg class="bud-svg" width="${sz}" height="${sz}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M24 47.5Q23.4 44 24 40" stroke="#7f8446" stroke-width="2.6" stroke-linecap="round"/>
        <g transform="translate(24 43)">${budShape(strainId, qualityId, w, h, Object.assign({ detail, dry: 0.6 }, opts))}</g>
      </svg>`;
    if (iconCache.size > 400) iconCache.clear();
    iconCache.set(key, svg);
    return svg;
  }

  // --- HOJA PALMEADA ---
  // Foliolo aserrado apuntando hacia arriba, de largo 100
  function leafletPath(widthFactor) {
    const teeth = 7;
    const half = (t) => Math.sin(Math.PI * Math.pow(t, 0.8)) * 100 * widthFactor * 0.62 + 0.6;
    let left = '';
    let right = '';
    for (let i = 1; i <= teeth; i++) {
      const t = i / (teeth + 1);
      const inner = half(t) * 0.76;
      left += `L${f1(-half(t))} ${f1(-t * 100 - 3)}L${f1(-inner)} ${f1(-t * 100 - 4)}`;
      right = `L${f1(inner)} ${f1(-t * 100 - 4)}L${f1(half(t))} ${f1(-t * 100 - 3)}` + right;
    }
    return `M0 0${left}L0 -100${right}Z`;
  }

  const LEAFLETS = [
    [104, 0.4], [-104, 0.4], [68, 0.68], [-68, 0.68], [34, 0.9], [-34, 0.9], [0, 1],
  ];

  function leafDefs(lineageId) {
    const d = leafletPath((LINEAGES[lineageId] || LINEAGES.hibrida).leafWidth);
    const build = (n) =>
      LEAFLETS.slice(7 - n)
        .map(([a, s]) => `<g transform="rotate(${a}) scale(${s})"><path d="${d}"/><path d="M0 0V-88" fill="none" stroke-opacity="0.45"/></g>`)
        .join('');
    return `<defs><g id="leaf7-${lineageId}">${build(7)}</g><g id="leaf5-${lineageId}">${build(5)}</g></defs>`;
  }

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
        leaves.push({ x: x + side * len * 0.28, y: y - rise * 0.1, s: (46 + rnd() * 9) * age, a: side * (80 + rnd() * 22), n: 7, back: true, tone: rnd() });
        leaves.push({ x: x + side * len * 0.55, y: y - rise * 0.42, s: (31 + rnd() * 8) * age, a: side * (98 + rnd() * 26), n: 7, tone: rnd() * 0.5 });
        leaves.push({ x: x + side * len * 0.7, y: y - rise * 0.6, s: (27 + rnd() * 6) * age, a: side * (22 + rnd() * 22), n: 7, back: true, tone: rnd() });
        leaves.push({ x: tx, y: ty, s: 32 * age, a: side * (56 + rnd() * 14), n: 5, tone: rnd() });
        leaves.push({ x: tx, y: ty, s: 27 * age, a: side * -14 + (rnd() - 0.5) * 18, n: 5, tone: rnd() });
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
      if (g < 0.1) return; // Recién brotada solo tiene cotiledones
      leaves.push({ x: p.x, y: p.y, s, a: -58, n: 5, tone: rnd() });
      leaves.push({ x: p.x, y: p.y, s, a: 58, n: 5, tone: rnd() });
      leaves.push({ x: p.x, y: p.y, s: s * 0.9, a: (rnd() - 0.5) * 16, n: 5, tone: rnd() });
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
    let green = mix('#3f9a3a', p.st.leafColor, 0.08);
    if (sick === 'carencia') green = mix(green, '#d6b32c', 0.62);
    if (o.thirsty) green = mix(green, '#a3a04a', 0.4);
    const stroke = mix(green, '#07120a', 0.72);
    const droop = o.thirsty ? 34 : 0;

    const leafSvg = (l) => {
      const a = l.a + Math.sign(l.a || 1) * droop;
      const fill = mix(green, l.back ? '#153c1c' : '#b6e36a', l.back ? 0.25 + l.tone * 0.25 : l.tone * 0.24);
      return `<use href="#leaf${l.n}-${linId}" transform="translate(${f1(l.x)} ${f1(l.y)}) rotate(${f1(a)}) scale(${(l.s / 100).toFixed(3)})" fill="${fill}"/>`;
    };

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
        budSvg += `<g transform="translate(${f1(s.x)} ${f1(y)})${droop ? ` rotate(${s.x < cx ? -9 : 9})` : ''}">${budShape(batch.strainId, o.qualityId, w, h, { detail: o.detail, mature: clamp((flower - 0.25) / 0.75, 0, 1), amber: o.amber, seed: i % 3 })}</g>`;
      });
    }

    const deadIds = Array.isArray(batch.deadLeaves) ? batch.deadLeaves : [];
    const dead = [];
    let deadSvg = '';
    deadIds.forEach((id) => {
      const d = p.dead[id];
      if (!d) return;
      dead.push({ id, x: d.x + Math.sign(d.a) * 9, y: d.y + 6 });
      deadSvg += `<use href="#leaf5-${linId}" transform="translate(${f1(d.x)} ${f1(d.y)}) rotate(${d.a}) scale(0.26)" fill="#c9a227"/>`;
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

    // Brote: dos cotiledones redondos antes de las primeras hojas de verdad
    const sprout =
      p.g < 0.2
        ? [-1, 1].map((s) => `<ellipse cx="${cx + s * 6}" cy="${f1(p.topY + 3)}" rx="6.5" ry="3.2" transform="rotate(${s * 18} ${cx + s * 6} ${f1(p.topY + 3)})" fill="#86c95a" stroke="${stroke}" stroke-width="0.9"/>`).join('')
        : '';

    const stemColor = mix('#6f9a48', '#5b4a2a', p.g * 0.45);
    const svg = `
      ${leafDefs(linId)}
      <g class="${o.still ? '' : 'plant-sway'}" style="transform-origin:${cx}px ${baseY}px">
        <g stroke="${stroke}" stroke-width="3.4" stroke-linejoin="round">${p.leaves.filter((l) => l.back).map(leafSvg).join('')}</g>
        <g fill="none" stroke-linecap="round">${p.stems
          .map((s) => `<path d="${s.d}" stroke="${mix(stemColor, '#0b1208', 0.7)}" stroke-width="${f1(s.w + 1.8)}"/>`)
          .join('')}${p.stems.map((s) => `<path d="${s.d}" stroke="${stemColor}" stroke-width="${f1(s.w)}"/>`).join('')}</g>
        ${sprout}
        <g stroke="${stroke}" stroke-width="4" stroke-linejoin="round">${p.leaves.filter((l) => !l.back).map(leafSvg).join('')}</g>
        <g stroke="#5f4710" stroke-width="4" stroke-linejoin="round">${deadSvg}</g>
        ${budSvg}
        ${sickSvg}
      </g>`;
    return { svg, buds, dead };
  }

  // Ramas colgadas boca abajo; dry 0-1 va del verde fresco al curado
  function renderHanging(batch, dry, hangY, qualityId, detail) {
    const lin = getLineage(getStrain(batch.strainId));
    const linId = LINEAGES[getStrain(batch.strainId).lineage] ? getStrain(batch.strainId).lineage : 'hibrida';
    const leafCol = mix('#4c8a3a', '#7a6a35', dry);
    return (
      leafDefs(linId) +
      [104, 162, 220, 278]
        .map((x, i) => {
          const y = hangY + (i === 1 || i === 2 ? 11 : 7);
          const bud = (dx, dy, w, h, rot, seed) =>
            `<g transform="translate(${x + dx} ${y + dy}) rotate(${180 + rot})">${budShape(batch.strainId, qualityId, w * lin.budW, h * lin.budH, { detail: detail === undefined ? 1 : detail, dry, seed })}</g>`;
          const leaf = (dx, dy, a) =>
            `<use href="#leaf5-${linId}" transform="translate(${x + dx} ${y + dy}) rotate(${a}) scale(${f1(0.2 - dry * 0.04)})" fill="${leafCol}" stroke="#1a2210" stroke-width="4"/>`;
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

  IC.Plants = { renderBudIcon, renderPlant, renderHanging, BUD_COUNT };
})(window);
