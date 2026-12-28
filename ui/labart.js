// Imperio Criminal — ui/labart.js
// Los dibujos del laboratorio: las mesas con sus cacharros, cada producto (suelto, en su bolsa o con una tara), el sello
// de las pastillas, el cuarto del material y el gato. Los colores y las formas del sello están en data/lab.js.
// Las mesas van en un lienzo de 420 x 260 en dos capas: la de atrás y la de delante, con quien trabaja entre medias.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';
  const line = (w) => `stroke="${INK}" stroke-width="${w || 3}" stroke-linejoin="round" stroke-linecap="round"`;
  const f1 = (n) => Math.round(n * 10) / 10;

  // =========================================================================
  // EL SELLO: ocho formas dentro de un círculo de radio 10
  // =========================================================================
  const star = (n, r, k) => Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const d = i % 2 ? r * k : r;
    return `${i ? 'L' : 'M'}${f1(Math.cos(a) * d)} ${f1(Math.sin(a) * d)}`;
  }).join('') + 'z';
  const SHAPES = {
    corona: 'M-8.500 6.500V-5.500L-4-.5 0-8 4-.5 8.500-5.500V6.500z',
    rayo: 'M2.500-10-7 1.500h5L-3.500 10 7-3H1z',
    corazon: 'M0 9C-10.500 2-9.800-7.500-4.800-7.800-2.300-8 0-6 0-4c0-2 2.300-4 4.800-3.800C9.800-7.500 10.500 2 0 9z',
    estrella: star(5, 10, 0.45),
    gato: 'M-8.500 5.500V-9L-3.500-4.500h7L8.500-9V5.500Q0 11.500-8.500 5.500z',
    luna: 'M3.500-9.500A9.500 9.500 0 1 0 9 5 8 8 0 0 1 3.500-9.500z',
    trebol: 'M0 1C-3 5-10 4-9-1c.600-3 4-4 6.500-2.500C-5-6-4-10 0-10S5-6 2.500-3.500C5-5 8.400-4 9-1c1 5-6 6-9 2zM-1.200 1h2.400L3 10h-6z',
    ancla: 'M0-10a2.900 2.900 0 0 1 1.300 5.500V-3H5v2.600H1.300V5.800C4 5.400 6 3.600 6.500 1.200L4.600 2l1-4 4.400 2.500-1.300.700C8 5.500 4.500 9 0 9.500-4.500 9-8 5.500-8.700 1.200L-10 .5-5.600-2l1 4-1.900-.8C-6 3.600-4 5.400-1.300 5.800V-.4H-5V-3h3.700v-1.500A2.900 2.900 0 0 1 0-10z',
  };
  const colorOf = (id) => (IC.LabData.COLORS[id] || IC.LabData.COLORS.rosa)[1];

  // Una pastilla de radio r con su sello hundido
  function pill(shape, color, r, flaw) {
    const c = flaw === 'color' ? '#b9b2a2' : colorOf(color);
    const k = f1((r / 15) * 10) / 10;
    const body = flaw === 'rota' ? `M${f1(r * 0.42)} ${f1(-r * 0.91)}A${r} ${r} 0 1 0 ${r} ${f1(r * 0.05)}L${f1(r * 0.62)} ${f1(-r * 0.02)}L${f1(r * 0.55)} ${f1(-r * 0.36)}L${f1(r * 0.24)} ${f1(-r * 0.42)}z` : `M${-r} 0A${r} ${r} 0 1 0 ${r} 0A${r} ${r} 0 1 0 ${-r} 0z`;
    const mark = flaw === 'lisa' ? '' : `<g transform="scale(${k})"><path d="${SHAPES[shape] || SHAPES.corona}" transform="translate(.9 1.100)" fill="#fff" opacity="0.5"/><path d="${SHAPES[shape] || SHAPES.corona}" fill="#000" opacity="0.46"/></g>`;
    return `<path d="${body}" transform="translate(0 ${f1(r * 0.18)})" fill="#000" opacity="0.5"/><path d="${body}" fill="${c}" ${line(Math.max(1.6, r * 0.17))}/>
      <path d="M${f1(-r * 0.66)} ${f1(-r * 0.36)}A${f1(r * 0.75)} ${f1(r * 0.75)} 0 0 1 ${f1(-r * 0.1)} ${f1(-r * 0.75)}" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="${f1(r * 0.13)}" stroke-linecap="round"/>${mark}`;
  }

  // =========================================================================
  // CADA PRODUCTO, en 48 x 48. flaw: '' o la tara que tiene (para el repaso del lote)
  // =========================================================================
  const shards = (list, c, dark) => list.map(([x, y, s, a]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-5 4-3-5 3-6 6 3 1 6z" fill="${c}" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/><path d="M-3-5 0 0 6 3M0 0l1 6" fill="none" stroke="${dark}" stroke-width="1"/></g>`).join('');

  function bag(c, dark, flaw) {
    const inside = flaw === 'color' ? ['#7d8a5a', '#4a5433'] : [c, dark];
    const list = flaw === 'poco' ? [[20, 39, 0.8, 10], [28, 40, 0.7, 60]] : [[18, 38, 1, 12], [28, 38, 1.05, -30], [23, 30, 1, 70], [31, 30, 0.85, 20], [16, 30, 0.8, -50], [24, 23, 0.7, 5]];
    const top = flaw === 'abierta' ? `<path d="M10 14 8 5M38 14l5-8" fill="none" ${line(3)}/><path d="M10 14 8 5M38 14l5-8" fill="none" stroke="#d6e6e4" stroke-width="1.200"/>` : `<path d="M9 7h30v7H9z" fill="#d23b35" ${line(2.6)}/><path d="M12 10.500h24" stroke="#ff9d8e" stroke-width="1.400" stroke-linecap="round"/>`;
    return `<path d="M10 13H38L40 44H8z" fill="#c8dcd8" fill-opacity="0.3" ${line(2.8)}/>${shards(list, inside[0], inside[1])}
      <path d="M10 13H38L40 44H8z" fill="#fff" fill-opacity="0.13"/><path d="M13 18 12 34" stroke="#fff" stroke-opacity="0.75" stroke-width="2" stroke-linecap="round"/>${top}`;
  }

  function bottle(flaw) {
    const low = flaw === 'poco';
    return `<path d="M19 11h10v6c5 3 7 6 7 11v16H12V28c0-5 2-8 7-11z" fill="${low ? '#3a3040' : flaw === 'color' ? '#6b7a35' : '#7d3fb8'}" ${line(2.8)}/>
      ${low ? '<path d="M13.500 37h21v5.500h-21z" fill="#7d3fb8"/>' : ''}
      ${flaw === 'abierta' ? '' : `<path d="M18 4h12v8H18z" fill="#efe6d4" ${line(2.6)}/><path d="M21.500 5.500v5M24.500 5.500v5" stroke="#a89c86" stroke-width="1.200"/>`}
      <path d="M12.500 27h23v10h-23z" fill="#f3ead8" stroke="${INK}" stroke-width="2"/><path d="M17 30.500h14M17 33.500h9" stroke="#7d3fb8" stroke-width="1.800" stroke-linecap="round"/>
      <path d="M16 22c-1.500 1.500-2 3-2 4" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="2" stroke-linecap="round"/>`;
  }

  function brick(flaw) {
    return `<path d="M5 20 27 10 44 17 44 31 22 42 5 34z" fill="${flaw === 'color' ? '#b5a274' : '#ece7dc'}" ${line(2.8)}/><path d="M5 20 22 28 44 17M22 28V42" fill="none" ${line(2)}/>
      <path d="M22 28 44 17V31L22 42z" fill="#000" opacity="0.14"/><path d="M14 16 32 24V37M24 11.500 41 19" fill="none" stroke="#c9a24a" stroke-width="2.600" opacity="${flaw === 'abierta' ? 0 : 0.9}"/>
      ${flaw === 'rota' ? `<path d="m9 21 4 6-3 4 5 6" fill="none" ${line(2.2)}/>` : ''}`;
  }

  function vial(flaw) {
    const c = flaw === 'color' ? '#c25548' : '#3cc9dd';
    return `<path d="M15 14h18v26q0 4-4 4H19q-4 0-4-4z" fill="#dff0ea" fill-opacity="0.35" ${line(2.8)}/><path d="M16.500 ${flaw === 'poco' ? 36 : 22}h15v18q0 2.500-3 2.500h-9q-3 0-3-2.500z" fill="${c}"/>
      ${flaw === 'abierta' ? '' : `<path d="M13 6h22v8H13z" fill="#8b949b" ${line(2.6)}/>`}<path d="M19 18v18" stroke="#fff" stroke-opacity="0.75" stroke-width="2" stroke-linecap="round"/>`;
  }

  const ring = `<circle cx="24" cy="30" r="12" fill="none" ${line(8)}/><circle cx="24" cy="30" r="12" fill="none" stroke="#e2b144" stroke-width="4"/><path d="M15 9 19 4h10l4 5-9 11z" fill="#9fe0f2" ${line(2.4)}/><path d="M15 9h18M21 9l3 10 3-10" fill="none" stroke="${INK}" stroke-width="1.300"/>`;
  const SHADE = '<ellipse cx="24" cy="44" rx="17" ry="3" fill="#000" opacity="0.4"/>';

  // Lo mismo, pintado (assets/era2). Las taras solo se usan si están pintadas todas las de ese producto: mezcladas desentonan
  const P = IC.Painted;
  const PAINTED_FLAWS = { mdma: ['abierta', 'poco', 'color'], cristal: ['abierta', 'poco', 'color'], purple_drank: ['abierta', 'poco', 'color'], sinteticos: ['abierta', 'poco', 'color'], cocaina: ['abierta', 'rota', 'color'] };
  const seal = (s, x, y, k, sx) => `<g transform="translate(${x} ${y}) scale(${f1(k * (sx || 1) * 10) / 10} ${k})"><path d="${SHAPES[s.shape] || SHAPES.corona}" transform="translate(.9 1.100)" fill="#fff" opacity="0.5"/><path d="${SHAPES[s.shape] || SHAPES.corona}" fill="#000" opacity="0.46"/></g>`;
  function painted(itemId, s, flaw) {
    if (itemId === 'extasis') {
      if (flaw === undefined) return P.has(`extasis_par_${s.color}`) ? P.fit(`extasis_par_${s.color}`, 1, 1, 46, 46, true) + pairSeals(s) : '';
      if (!P.has('extasis', 'extasis_rota')) return '';
      const name = flaw === 'color' ? 'extasis' : `extasis${flaw === 'rota' ? '_rota' : ''}_${s.color}`;
      return P.fit(name, 3, 3, 42, 42) + (flaw === 'lisa' ? '' : seal(s, 24, 23, 1.15));
    }
    if (flaw === undefined) return P.has(itemId) ? P.fit(itemId, 1, 1, 46, 46) : '';
    if (!P.has(itemId, ...(PAINTED_FLAWS[itemId] || []).map((n) => `${itemId}_${n}`))) return '';
    return P.fit(flaw ? `${itemId}_${flaw}` : itemId, 1, 1, 46, 46);
  }
  // El sello en las dos pastillas pintadas, en el centro de cada cara. La de atrás se ve tumbada y la de delante le tapa
  // un lado: su sello va aplastado y cortado por ahí (el svg de dentro recorta lo que se sale)
  const pairSeals = (s) => `<svg x="29.4" y="8" width="18" height="30" viewBox="29.4 8 18 30">${seal(s, 34.4, 21.2, 0.52, 1.5)}</svg>${seal(s, 13.6, 21.900, 0.78)}`;

  function thing(itemId, stamp, flaw) {
    const s = stamp || { shape: 'corona', color: 'rosa' };
    const art = painted(itemId, s, flaw);
    if (art) return art;
    if (itemId === 'extasis') return flaw === undefined ? `<g transform="translate(31 17)">${pill(s.shape, s.color, 11)}</g><g transform="translate(19 28)">${pill(s.shape, s.color, 14.5)}</g>` : `<g transform="translate(24 24)">${pill(s.shape, s.color, 18, flaw)}</g>`;
    if (itemId === 'purple_drank') return SHADE + bottle(flaw);
    if (itemId === 'mdma') return bag('#dca45e', '#8a5a26', flaw);
    if (itemId === 'cristal') return bag('#b9e6f4', '#5aa0bd', flaw);
    if (itemId === 'cocaina') return brick(flaw);
    if (itemId === 'sinteticos') return SHADE + vial(flaw);
    return ring;
  }
  const icon = (itemId, size, stamp) => `<svg class="lb-ico" viewBox="0 0 48 48" width="${size || 40}" height="${size || 40}" aria-hidden="true">${thing(itemId, stamp)}</svg>`;

  // Para el repaso: las taras que puede tener cada cosa
  const FLAWS = { extasis: ['rota', 'lisa', 'color'], purple_drank: ['abierta', 'poco', 'color'], mdma: ['abierta', 'poco', 'color'], cristal: ['abierta', 'poco', 'color'], cocaina: ['abierta', 'rota', 'color'], sinteticos: ['abierta', 'poco', 'color'] };
  const piece = (itemId, stamp, flaw) => `<svg viewBox="0 0 48 48" aria-hidden="true">${thing(itemId, stamp, flaw || '')}</svg>`;

  // =========================================================================
  // LA MESA
  // =========================================================================
  const TOP = 186; // Altura de la mesa
  const SHOP = 'assets/scene_growshop.jpg';
  const FLAT = 'assets/scene_piso_empty.jpg';
  // Un trozo de pintura por mesa: [imagen, x, y, ancho, al revés]
  const WALLS = [[SHOP, 18, 196, 384], [FLAT, 440, 118, 460], [FLAT, 952, 84, 392], [SHOP, 14, 212, 372, true]];
  const TILE = ['#a9b8ae', '#c3bda9', '#9fb1ba', '#b7a9a4'];

  function wall(i) {
    const [src, x, y, w, flip] = WALLS[i % WALLS.length];
    const k = 420 / w;
    const img = `<image href="${src}" x="${f1(-x * k)}" y="${f1(-y * k)}" width="${f1(1344 * k)}" height="${f1(756 * k)}"/>`;
    return flip ? `<g transform="translate(420 0) scale(-1 1)">${img}</g>` : img;
  }

  // Azulejos de media pared, con alguna pieza caída
  function tiles(i) {
    let d = '';
    for (let y = 126; y <= 206; y += 20) d += `M0 ${y}H420`;
    for (let r = 0; r < 4; r++) for (let x = r % 2 ? 0 : 15; x <= 420; x += 30) d += `M${x} ${126 + r * 20}v20`;
    const off = [[45, 146], [330, 126], [225, 166], [120, 126]][i % 4];
    return `<path d="M0 126H420V210H0z" fill="${TILE[i % 4]}"/><path d="${d}" stroke="${INK}" stroke-width="1.500" opacity="0.62" fill="none"/>
      <path d="M${off[0]} ${off[1]}h30v20h-30z" fill="#54443a" stroke="${INK}" stroke-width="2"/><path d="M${off[0] + 4} ${off[1] + 13}l6-7 5 6 8-8" stroke="${INK}" stroke-width="1.300" fill="none" opacity="0.7"/>
      <path d="M0 121H420v6H0z" fill="#5c6a63" stroke="${INK}" stroke-width="2.400"/>
      <path d="M262 130l-9 14 6 9-5 12" stroke="${INK}" stroke-width="1.400" fill="none" opacity="0.6"/>`;
  }

  // El extractor: ventana, ventilador, campana de cocina o tubo con filtros
  function hood(lvl) {
    if (lvl < 1) return '';
    if (lvl === 1) return `<g transform="translate(88 58)"><path d="M-27-27h54v54h-54z" fill="#33383a" ${line(3.4)}/><circle r="21" fill="#0d0f10" ${line(3)}/><g class="ga-fan lb-spin"><path d="M0 0Q4-18-9-17-14-8 0 0Q-4 18 9 17 14 8 0 0Q18 4 17-9 8-14 0 0Q-18-4-17 9-8 14 0 0z" fill="#7f8a90" stroke="${INK}" stroke-width="1.500"/></g><circle r="4" fill="#cfd6da" ${line(1.6)}/></g>`;
    const c = lvl === 2 ? ['#6d777c', '#98a4a9'] : ['#9aa8ae', '#dfe8ea'];
    return `<path d="M76-6h26v34H76z" fill="${c[0]}" ${line(3)}/><path d="M102 2H430v18H102z" fill="${c[0]}" ${line(3)}/><path d="M104 7H430" stroke="${c[1]}" stroke-width="3"/><path d="M170 2v18M250 2v18M330 2v18" stroke="${INK}" stroke-width="2.200"/>
      <path d="M72 28h34l22 34H50z" fill="${c[0]}" ${line(3.2)}/><path d="M80 32l-17 24" stroke="${c[1]}" stroke-width="3.500" stroke-linecap="round"/><path d="M50 62h78v7H50z" fill="${c[1]}" ${line(2.6)}/>
      ${lvl > 2 ? `<path d="M276-4h54v32h-54z" fill="#3c464a" ${line(3)}/><path d="M284 4h26M284 11h26M284 18h26" stroke="#8b979c" stroke-width="2.200"/><circle cx="321" cy="8" r="3.200" fill="#7be495" stroke="${INK}" stroke-width="1.400"/>` : ''}`;
  }

  // Lo que se va sumando al mejorar la mesa, detrás de quien trabaja
  function rack(gear) {
    if (gear < 1) return '';
    const tube = (x, c) => `<path d="M${x} 82h8v26q0 4-4 4t-4-4z" fill="#dbe8e6" fill-opacity="0.5" stroke="${INK}" stroke-width="1.700"/><path d="M${x + 1} 96h6v12q0 3-3 3t-3-3z" fill="${c}"/>`;
    return `<g><path d="M286 112H372v7H286z" fill="#6f4a2a" ${line(2.6)}/>${tube(296, '#7d3fb8')}${tube(310, '#ec6fa8')}${tube(324, '#dca45e')}${tube(338, '#74c8f7')}<path d="M290 92H354" stroke="#8a5f38" stroke-width="4"/><path d="M290 90H354M290 94H354" stroke="${INK}" stroke-width="1.200"/></g>`;
  }

  function table(gear) {
    const y = TOP;
    if (gear >= 3) {
      return `<path d="M-6 ${y}H426v12H-6z" fill="#e6ebea" ${line(3.4)}/><path d="M0 ${y + 4}H420" stroke="#fff" stroke-width="2.400"/><path d="M-6 ${y + 12}H426V270H-6z" fill="#9fb0b5" ${line(3)}/><path d="M-6 ${y + 14}H426v4H-6z" fill="#74e0f7" opacity="0.8"/>
        <path d="M24 ${y + 24}h104v40H24zM140 ${y + 24}h104v40H140zM256 ${y + 24}h104v40H256z" fill="#b9c8cc" ${line(2.6)}/><path d="M62 ${y + 34}h28M178 ${y + 34}h28M294 ${y + 34}h28" ${line(5)}/><path d="M62 ${y + 34}h28M178 ${y + 34}h28M294 ${y + 34}h28" stroke="#e6ebea" stroke-width="2"/>`;
    }
    if (gear > 0) {
      const steel = gear > 1;
      return `<path d="M-6 ${y}H426v12H-6z" fill="#8f999e" ${line(3.4)}/><path d="M0 ${y + 4}H420" stroke="#d6dee1" stroke-width="2.600"/><path d="M-6 ${y + 12}H426V270H-6z" fill="${steel ? '#4b5458' : '#5a3b24'}" ${line(3)}/>
        <path d="M30 ${y + 22}h104v44H30zM156 ${y + 22}h104v44H156zM282 ${y + 22}h104v44H282z" fill="${steel ? '#5f6a6f' : '#6f4a2c'}" ${line(2.6)}/><path d="M72 ${y + 33}h22M198 ${y + 33}h22M324 ${y + 33}h22" ${line(5)}/><path d="M72 ${y + 33}h22M198 ${y + 33}h22M324 ${y + 33}h22" stroke="#c3a35c" stroke-width="2"/>`;
    }
    return `<path d="M-6 ${y}H426v13H-6z" fill="#8a5f38" ${line(3.4)}/><path d="M0 ${y + 4}H420" stroke="#c08c57" stroke-width="2.400"/><path d="M60 ${y + 9}h60M170 ${y + 8}h40M290 ${y + 9}h80" stroke="${INK}" stroke-width="1.200" opacity="0.6"/>
      <path d="M-6 ${y + 13}H426V270H-6z" fill="#2a1c12"/><path d="M-6 ${y + 13}H426v13H-6z" fill="#6b4525" ${line(2.8)}/><path d="M22 ${y + 26}h20V270H22zM378 ${y + 26}h20V270h-20z" fill="#6b4525" ${line(3)}/><path d="M20 ${y + 44}h24v10H20z" fill="#cbb98f" stroke="${INK}" stroke-width="1.800"/>`;
  }

  // --- LOS CACHARROS --- la base está en (0, 0)
  const GLASS = 'fill="#cfe4e2" fill-opacity="0.28"';
  const bubbles = (x, y, w, on) => (on ? [0, 1, 2, 3].map((i) => `<circle class="lb-bub" style="--i:${i}" cx="${f1(x + ((i * 7) % w) - w / 2)}" cy="${y}" r="${[2.4, 1.7, 2.9, 1.9][i]}" fill="#fff" fill-opacity="0.75"/>`).join('') : '');

  // Matraz redondo en su soporte, con el fuego debajo
  function burner(c, on, full) {
    return `
      <path d="M-40 0h52v-6h-52z" fill="#59626a" ${line(2.8)}/><path d="M-35-6V-104" ${line(7)}/><path d="M-35-6V-104" stroke="#a9b3b8" stroke-width="3"/><path d="M-35-60H-8" ${line(6)}/><path d="M-35-60H-8" stroke="#a9b3b8" stroke-width="2.400"/>
      <path d="M-3 0v-13h20V0z" fill="#8b949b" ${line(2.8)}/>${on ? `<path class="lb-flame" d="M7-13C-3-20 4-26 6-34c4 6 12 11 1 21z" fill="#ff9d2e" stroke="${INK}" stroke-width="1.800"/><path class="lb-flame" d="M7-14c-4-4-1-7 0-11 2 4 5 6 0 11z" fill="#ffe28a"/>` : ''}
      <path d="M1-104h12v22a25 25 0 1 1-12 0z" ${GLASS} ${line(3)}/><path d="M-17-${full ? 66 : 52}h48a23 23 0 0 1-48 0z" fill="${c}" opacity="0.92"/><path d="M-17-${full ? 66 : 52}h48" stroke="#fff" stroke-opacity="0.55" stroke-width="2"/>
      ${bubbles(7, -44, 26, on)}<path d="M-12-68q3-10 11-12" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="3" stroke-linecap="round"/><path d="M-2-107h18v6H-2z" fill="#dfe9e7" ${line(2.4)}/>`;
  }
  const tube = (c) => `<path d="M7-107C14-134 62-132 66-92" fill="none" ${line(8)}/><path d="M7-107C14-134 62-132 66-92" fill="none" stroke="${c}" stroke-width="3.600" opacity="0.9"/>`;

  // Bandeja con lo que se está secando
  const tray = (c, dark, n) => `<path d="M-46-12h92l-8 12h-76z" fill="#9aa4a9" ${line(3)}/><path d="M-41-9H41" stroke="#e0e8ea" stroke-width="1.800"/>${shards([[-28, -17, 1.2, 10], [-12, -19, 1.35, -40], [5, -17, 1.3, 25], [21, -19, 1.25, 70], [33, -16, 1, -15], [-20, -26, 1, 50], [13, -27, 1.05, -10]].slice(0, n), c, dark)}`;
  const cloth = `<path d="M-48 0c2-14 0-26 14-30 22-7 46-7 68 0 13 4 12 16 14 30z" fill="#cfc6b2" ${line(3)}/><path d="M-30-2c3-12 2-18 10-24M4-2c-2-12 2-20 0-30M28-2c-2-9 0-16-4-22" fill="none" stroke="${INK}" stroke-width="1.700" opacity="0.55"/>`;
  // Reloj de cocina: mientras reposa solo hay que esperar
  const timer = `<path d="M-13 0h26l-3-5h-20z" fill="#8a2c22" ${line(2.4)}/><circle cy="-19" r="16" fill="#d23b35" ${line(3)}/><circle cy="-19" r="9.500" fill="#f6eedd" stroke="${INK}" stroke-width="1.800"/><path class="lb-hand" d="M0-19V-26" ${line(2.4)}/><path d="M-4-39h8v5h-8z" fill="#8a2c22" ${line(2)}/>`;
  // Prensa de palanca
  const press = (c, on) => `
      <path d="M-40 0h72v-13h-72z" fill="#59626a" ${line(3)}/><path d="M-33-13V-92h13V-13z" fill="#7c868c" ${line(3)}/><path d="M-33-92H18v14H-33z" fill="#8b959b" ${line(3)}/>
      <path d="M-14-13h40v-9h-40z" fill="#2f363a" ${line(2.6)}/><path d="M-6-22h24v-5H-6z" fill="${c}" stroke="${INK}" stroke-width="1.800"/>
      <g class="${on ? 'lb-press' : ''}"><path d="M2-78v30h9V-78z" fill="#cfd8dc" ${line(2.6)}/><path d="M-6-50h25v12H-6z" fill="#aab5ba" ${line(2.8)}/></g>
      <path d="M8-88 46-112" ${line(8)}/><path d="M8-88 46-112" stroke="#aab5ba" stroke-width="3.600"/><circle cx="48" cy="-113" r="6" fill="#d23b35" ${line(2.6)}/>`;
  // Garrafa que gotea en su embudo
  const jug = (c, on) => `
      <path d="M-26 0c-9-2-12-10-12-24 0-20 6-28 22-34v-12h22v12c16 6 22 14 22 34 0 14-3 22-12 24z" ${GLASS} ${line(3)}/><path d="M-36-34h62c2 14 1 31-10 32h-42c-11-1-12-18-10-32z" fill="${c}" opacity="0.92"/><path d="M-36-34h62" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>
      <path d="M-20-88h30l-10 16h-10z" fill="#c9d3d5" ${line(2.6)}/>${on ? `<circle class="lb-drip" cx="-5" cy="-66" r="3" fill="${c}"/>` : ''}<path d="M-29-24c0-10 2-15 6-18" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="3" stroke-linecap="round"/>`;

  const LIQUID = { purple_drank: '#8d4bd0', extasis: '', mdma: '#d59a52', cristal: '#8fd3ea', cocaina: '#e9e3d5', sinteticos: '#3cc9dd' };
  const SHARD = { mdma: ['#dca45e', '#8a5a26'], cristal: ['#b9e6f4', '#5aa0bd'], cocaina: ['#f3efe6', '#b3a98f'], sinteticos: ['#8fe9f2', '#2a8a99'] };

  // Los mismos cacharros, pintados (assets/era2). Lo blanco se tiñe del color de lo que se hace; las medidas salen de cada pieza
  const PAINTED = P.has('matraz', 'garrafa', 'prensa', 'bandeja');
  const dye = (d, c) => `<path d="${d}" fill="${c}" style="mix-blend-mode: multiply"/>`;
  const prop = (inner) => `<g style="isolation: isolate">${inner}</g>`;
  const paintedBurner = (c, on) => `${prop(`${P.fit('matraz', -34.5, -116, 69, 116)}${dye('M-22.400-64Q0-68.500 22.400-64A23.700 23.700 0 0 1 18.800-47Q0-43-18.800-47A23.700 23.700 0 0 1-22.400-64z', c)}`)}
      ${on ? `<g transform="translate(0 -26) scale(0.46) translate(-7 13)"><path class="lb-flame" d="M7-13C-3-20 4-26 6-34c4 6 12 11 1 21z" fill="#ff9d2e" stroke="${INK}" stroke-width="2.600"/><path class="lb-flame" d="M7-14c-4-4-1-7 0-11 2 4 5 6 0 11z" fill="#ffe28a"/></g>` : ''}${bubbles(0, -52, 24, on)}`;
  const paintedJug = (c, on) => `${prop(`${P.fit('garrafa', -22, -100, 44, 100)}${dye('M-20-37.200Q0-40.500 20-37.200V-9Q19-2.500 0-2.500-19-2.500-20-9z', c)}`)}${on ? `<circle class="lb-drip" cx="0" cy="-66" r="2.600" fill="${c}"/>` : ''}`;
  const paintedPress = (c) => `${P.fit('prensa', -37.7, -116, 75.4, 116)}<path d="M-9-24v4q9 4 18 0v-4q-9-3-18 0z" fill="${c}" stroke="${INK}" stroke-width="1.500"/>`;
  const paintedTray = (c) => prop(`${P.fit('bandeja', -52, -35.1, 104, 35.1)}${dye('M-32-14Q-22-19-12-24-4-30 2-30 10-28 18-22 28-17 32-14 20-12.500 0-12.500-20-12.500-32-14z', c)}`);

  // Lo que ya está hecho, amontonado a la derecha
  function pile(itemId, stamp, n) {
    if (!n) return '';
    if (itemId === 'extasis') {
      const spots = [[-15, -8], [-4, -7], [8, -8], [17, -7], [-10, -17], [3, -17], [13, -17], [-4, -26], [8, -26], [0, -34]].slice(0, Math.max(3, n * 2));
      return `<path d="M-26 0V-46h52V0z" ${GLASS} ${line(3)}/>${spots.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${(i * 47) % 90})">${pill(stamp.shape, stamp.color, 7.5)}</g>`).join('')}<path d="M-29-54h58v9h-58z" fill="#b98a4c" ${line(2.8)}/><path d="M-20-40v30" stroke="#fff" stroke-opacity="0.6" stroke-width="3" stroke-linecap="round"/>`;
    }
    const spots = [[-22, 0], [10, 0], [-6, 0], [-14, -26], [12, -26]].slice(0, n);
    return spots.map(([x, y]) => `<g transform="translate(${x - 17} ${y - 34}) scale(0.76)">${thing(itemId, stamp)}</g>`).join('');
  }

  // Lo que hay encima de la mesa. phase: 0 mezcla, 1 reposo, 2 lo suyo, 3 empaquetado; p: 0 a 1; on: hay alguien trabajando
  function gearOn(o) {
    if (!o.item) {
      return `<g transform="translate(92 ${TOP})">${burner('#7e9aa0', false, false)}</g><g transform="translate(306 ${TOP})"><path d="M-40 0v-24h34V0zM0 0v-32h38V0z" fill="#a57b48" ${line(3)}/><path d="M-40-24l17-5 17 5M0-32l19-6 19 6" fill="none" ${line(2.4)}/><path d="M-27-24v10h8v-10M15-32v11h9v-11" fill="#d9bb84" stroke="${INK}" stroke-width="1.500"/></g>`;
    }
    const stamp = o.stamp || { shape: 'corona', color: 'rosa' };
    const c = LIQUID[o.item] || colorOf(stamp.color);
    const on = o.on;
    const left = `<g transform="translate(92 ${TOP})">${o.phase === 0 ? tube(c) : ''}${burner(c, on && o.phase === 0, o.phase === 0)}</g>`;
    let mid = '';
    if (o.phase === 1) mid = `<g transform="translate(300 ${TOP})">${cloth}</g><g transform="translate(250 ${TOP})">${timer}</g>`;
    else if (o.item === 'purple_drank') mid = `<g transform="translate(${o.phase === 0 ? 300 : 282} ${TOP})">${jug(c, on && o.phase === 2)}</g>`;
    else if (o.item === 'extasis' || o.item === 'cocaina') mid = `<g transform="translate(282 ${TOP})">${press(c, on && o.phase >= 2)}</g>`;
    else mid = `<g transform="translate(294 ${TOP})">${o.phase === 0 ? jug(c, false) : tray(SHARD[o.item][0], SHARD[o.item][1], o.phase === 2 ? 7 : 4)}</g>`;
    const done = o.phase < 2 ? 0 : o.phase === 2 ? 1 : Math.min(5, 2 + Math.floor((o.p - 0.8) * 20));
    return `${left}${mid}<g transform="translate(362 ${TOP})">${pile(o.item, stamp, done)}</g>`;
  }

  // Encima de una mesa pintada: cada cosa a su altura de la tabla (que va de TOP a 224), con su sombra debajo.
  // Lo de más atrás se dibuja antes
  const shade = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#000" opacity="0.26"/><ellipse cx="${x}" cy="${y}" rx="${f1(rx * 0.84)}" ry="${f1(ry * 0.74)}" fill="#000" opacity="0.4"/>`;
  const put = (x, y, k, inner) => `<g transform="translate(${x} ${y}) scale(${k})">${inner}</g>`;
  // Las bolsas van tumbadas; los botes, de pie, y los ladrillos, uno encima de otro. [x, y, orden]
  const LAID = [[0, 4, 4], [33, 1, 3], [14, -11, 2], [46, -13, 1], [25, -5, 5]];
  const STOOD = [[0, 2, 4], [19, 4, 5], [38, 1, 3], [10, -9, 1], [29, -10, 2]];
  const STACK = [[0, 4, 3], [32, 3, 4], [16, -13, 5], [16, -9, 1], [47, -9, 2]];
  function lot(itemId, stamp, n) {
    const flat = itemId === 'extasis' || itemId === 'mdma' || itemId === 'cristal';
    const brickish = itemId === 'cocaina';
    const art = itemId === 'extasis' && P.has(`extasis_bolsa_${stamp.color}`) ? P.fit(`extasis_bolsa_${stamp.color}`, 1, 1, 46, 46) : thing(itemId, stamp);
    const spots = (flat ? LAID : brickish ? STACK : STOOD).slice(0, n).sort((a, b) => a[2] - b[2]);
    return spots.map(([x, y, z], i) => {
      const body = flat
        ? `${shade(0, -9, 26, 13)}<g transform="matrix(0.96 ${i % 2 ? 0.05 : -0.04} ${i % 2 ? 0.1 : -0.08} 0.54 0 0) translate(-24 -46)">${art}</g>`
        : `${brickish && z === 5 ? '' : shade(1, -3, brickish ? 20 : 11, brickish ? 7 : 4)}<g transform="scale(0.86) translate(-24 ${brickish ? -44 : -46})">${art}</g>`;
      return `<g transform="translate(${x} ${y})">${body}</g>`;
    }).join('');
  }
  function gearPainted(o) {
    const stamp = o.stamp || { shape: 'corona', color: 'rosa' };
    const c = o.item ? LIQUID[o.item] || colorOf(stamp.color) : '#b9cacb';
    const on = o.on && !!o.item;
    const jugAt = (x, drip) => put(x, 209, 1.1, shade(0, -2, 26, 6) + paintedJug(c, drip));
    let mid = '';
    if (!o.item || o.phase === 0) mid = jugAt(300, false);
    else if (o.phase === 1) mid = P.has('pano', 'reloj')
      ? put(296, 212, 1, shade(0, -2, 45, 6) + P.fit('pano', -51, -50, 102, 50)) + put(222, 215, 1, shade(0, -2, 18, 4) + P.fit('reloj', -22, -43, 44, 43))
      : put(302, 211, 1, shade(0, -2, 54, 8) + cloth) + put(250, 215, 1, shade(0, -1, 19, 4) + timer);
    else if (o.item === 'purple_drank') mid = jugAt(284, on && o.phase === 2);
    else if (o.item === 'extasis' || o.item === 'cocaina') mid = put(280, 212, 1.05, shade(0, -2, 43, 6) + paintedPress(c));
    else mid = put(270, 213, 1.08, shade(0, -2, 52, 6) + paintedTray(SHARD[o.item][0]));
    const done = !o.item || o.phase < 2 ? 0 : o.phase === 2 ? 1 : Math.min(5, 2 + Math.floor((o.p - 0.8) * 20));
    const tubes = o.gear >= 1 && P.has('tubos') ? put(382, 199, 1, shade(0, -1, 29, 4) + P.fit('tubos', -28, -41, 56, 41)) : '';
    return `${tubes}${put(92, 210, 0.98, shade(0, -2, 38, 6) + paintedBurner(c, on && o.phase === 0))}${mid}${done ? put(338, 216, 0.88, lot(o.item, stamp, done)) : ''}`;
  }

  const svg = (cls, inner, extra) => `<svg class="${cls}" viewBox="0 0 420 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}${extra || ''}</svg>`;
  // La sala pintada, con el borde de atrás de su mesa a la altura de siempre. Una de cada dos mesas la ve del revés
  const roomOf = (gear) => (gear >= 3 ? P.best('lab_mesa_3', 'lab_mesa_2', 'lab_mesa') : gear === 2 ? P.best('lab_mesa_2', 'lab_mesa') : P.best('lab_mesa'));
  function scene(name, i, clip) {
    const at = P.LINES[name];
    const h = Math.max(TOP / at, (260 - TOP) / (1 - at), 420 / (P.size(name)[0] / P.size(name)[1]));
    const w = (h * P.size(name)[0]) / P.size(name)[1];
    const img = `<image href="${P.src(name)}" x="${f1((420 - w) / 2)}" y="${f1(TOP - at * h)}" width="${f1(w)}" height="${f1(h)}"/>`;
    return `<g${clip ? ` clip-path="url(#lb-bench-${i})"` : ''}>${i % 2 ? `<g transform="translate(420 0) scale(-1 1)">${img}</g>` : img}</g>`;
  }

  // o: { i, gear, hood, item, phase, p, on, stamp }
  const back = (o) => roomOf(o.gear) ? svg('hq-art', `${scene(roomOf(o.gear), o.i)}${roomOf(o.gear) === 'lab_mesa' ? (P.has('tubos') ? '' : rack(o.gear)) + hood(o.hood) : ''}`) : svg('hq-art', `${wall(o.i)}<rect width="420" height="260" fill="#07140f" opacity="0.34"/>${tiles(o.i)}<rect y="120" width="420" height="90" fill="#0a1512" opacity="0.36"/>${rack(o.gear)}${hood(o.hood)}`);
  const front = (o) => roomOf(o.gear)
    ? svg('hq-art lb-front', `<defs><clipPath id="lb-bench-${o.i}"><path d="M0 ${TOP}H420V260H0z"/></clipPath></defs>${scene(roomOf(o.gear), o.i, true)}${PAINTED ? gearPainted(o) : `<g transform="translate(0 9)">${gearOn(o)}</g>`}`)
    : svg('hq-art lb-front', `${table(o.gear)}${gearOn(o)}`);

  // =========================================================================
  // EL MATERIAL, LA CALLE Y EL GATO
  // =========================================================================
  const box = (x, y, fine, big) => {
    const w = big ? 62 : 52;
    const h = big ? 44 : 36;
    return `<g transform="translate(${x} ${y})"><path d="M0 0V${-h}H${w}V0z" fill="#ad8049" ${line(3)}/><path d="M${w * 0.4} ${-h}H${w * 0.6}V0H${w * 0.4}z" fill="${fine ? '#f0b440' : '#d8bb86'}" stroke="${INK}" stroke-width="1.600"/><path d="M5 ${-h + 6}H${w * 0.32}" stroke="#d9b27a" stroke-width="2.400" stroke-linecap="round"/><path d="M${w * 0.66} -8h${w * 0.24}M${w * 0.66} -14h${w * 0.16}" stroke="${INK}" stroke-width="1.700"/></g>`;
  };
  const cat = `<g><path d="M-40 0c-9-1-14-14-6-24 8-11 26-14 44-12 20 2 34 12 34 24 0 8-5 12-12 12z" fill="#e08a3a" ${line(3)}/><path d="M16-14c-2-10 1-18 3-26l7 7h10l7-7c3 8 4 16 1 24-3 9-24 12-28 2z" fill="#e08a3a" ${line(3)}/><path d="M23-22q3 3 6 0M34-22q3 3 6 0" fill="none" ${line(1.900)}/><path d="M30-17l2 2 2-2" fill="none" ${line(1.600)}/><path d="M-26-33l3 9M-14-36l2 10M-2-36l1 9" stroke="#9c4f16" stroke-width="3.400" stroke-linecap="round"/><path d="M-44-6c-14 3-10 9 6 7 14-1 24-3 40-1" fill="none" ${line(8)}/><path d="M-44-6c-14 3-10 9 6 7 14-1 24-3 40-1" fill="none" stroke="#e08a3a" stroke-width="4"/></g>`;

  // Las estanterías de los botes con las cajas que queden delante. El gato, si se quedó, duerme encima
  function stuff(base, fine, hasCat) {
    const list = Array(Math.min(fine, 9)).fill(1).concat(Array(Math.min(base, 9)).fill(0)).slice(0, 11);
    if (P.has('material', 'caja', 'caja_fina', 'gato')) {
      // El cuarto pintado: seis cajas en la balda de abajo, el resto en la de en medio y el gato arriba, en su cojín
      const at = (i) => [37 + (i % 6) * 58.5, i < 6 ? 229 : 143];
      const put6 = list.map((f, i) => `<ellipse cx="${f1(at(i)[0] + 29)}" cy="${at(i)[1] - 1}" rx="30" ry="3.500" fill="#000" opacity="0.5"/>${P.fit(f ? 'caja_fina' : 'caja', f1(at(i)[0]), at(i)[1] - 52, 58, 52)}`).join('');
      return svg('hq-art', `<image href="${P.src('material')}" x="-267.400" y="-182.600" width="955" height="537.200"/><g style="filter:brightness(0.8) saturate(0.9)">${put6}</g>${hasCat ? P.fit('gato', 171, 2, 80, 54) : ''}`);
    }
    const cols = 6;
    const boxes = list.map((f, i) => box(28 + (i % cols) * 61 + (i >= cols ? 28 : 0), i < cols ? 236 : 199, f)).join('');
    const top = list.length > cols ? 163 : list.length ? 200 : 236;
    return svg('hq-art', `${wall(0)}<rect width="420" height="260" fill="#0a0806" opacity="0.42"/><path d="M0 232H420V260H0z" fill="#241c16"/><path d="M0 232H420" stroke="${INK}" stroke-width="3"/>${boxes}${hasCat ? `<g transform="translate(${list.length > cols ? 118 : 104} ${top + 1})">${cat}</g>` : ''}`);
  }
  // La clínica: por dentro si está pintada, y si no, por fuera, como esté en el barrio
  const street = (lvl) => P.has('clinica') ? `<svg class="hq-art" viewBox="0 0 300 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${P.src('clinica')}" x="-62" y="0" width="462.200" height="260"/></svg>` : `<svg class="hq-art" viewBox="0 0 300 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${IC.HoodArt.sceneFor(lvl)}" x="-1230" y="-616" width="1680" height="945"/></svg>`;
  // El sello, en grande, sobre un paño
  const stampRoom = (s) => `<svg class="hq-art" viewBox="0 0 300 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${FLAT}" x="-470" y="-440" width="1344" height="756"/><rect width="300" height="260" fill="#000" opacity="0.3"/><g transform="translate(112 88) rotate(-10)">${pill(s.shape, s.color, 26)}</g><g transform="translate(160 126)">${pill(s.shape, s.color, 50)}</g></svg>`;
  const pillIcon = (shape, color, size) => `<svg class="lb-ico" viewBox="-20 -20 40 40" width="${size}" height="${size}" aria-hidden="true">${pill(shape, color, 16)}</svg>`;

  IC.LabArt = { back, front, icon, thing, piece, pillIcon, stuff, street, stampRoom, FLAWS };
})(window);
