// Imperio Criminal — ui/carart.js
// Los coches de la empresa vistos de lado, y el avión. Todos miran a la derecha y pisan la misma línea, así que valen
// para el garaje, para elegir en qué se va y para la carretera. Qué hace cada uno está en data/deals.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0d0b0a';
  const line = (w) => `stroke="${INK}" stroke-width="${w || 3}" stroke-linejoin="round" stroke-linecap="round"`;
  const thin = (d, w, c) => `<path d="${d}" fill="none" stroke="${c || INK}" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const GLASS = '#a9ccd8';

  const wheel = (x, r) => {
    const n = r || 13;
    return `<g transform="translate(${x} ${90 - n})"><circle r="${n}" fill="#201e1e" ${line()}/><circle r="${n * 0.5}" fill="#9aa2a6" ${line(2)}/><circle r="1.800" fill="${INK}"/></g>`;
  };
  // Hueco oscuro sobre la rueda, para que no parezca pegada
  const arch = (x, r) => `<path d="M${x - (r || 17)} 74a${r || 17} ${r || 17} 0 0 1 ${2 * (r || 17)} 0z" fill="${INK}"/>`;
  const body = (d, c) => `<path d="${d}" fill="${c}" ${line()}/>`;
  const glass = (d, c) => `<path d="${d}" fill="${c || GLASS}" ${line(2.4)}/>`;
  const light = (d, c) => `<path d="${d}" fill="${c}" ${line(2)}/>`;

  const DRAW = {
    pirri: () => `
      ${thin('M44 40 37 14', 2)}
      ${body('M20 74V56Q22 48 34 46L58 27Q63 23 72 23H120Q128 23 133 28L151 46 184 51Q198 54 198 63V74Z', '#b04a35')}
      <path d="M97 47H138L141 74H97Z" fill="#7f8b8f" ${line(2.4)}/>
      <path d="M22 62h30v5H22zM150 63h46v4h-46z" fill="#7d2f20"/>
      <path d="M60 58q5-5 9 0t9 1-3 6-10 2-5-9zM172 57q4-3 6 0t-4 4z" fill="#6d3a1d"/>
      ${arch(55)}${arch(166)}
      ${glass('M63 45 76 30H93V45Z')}${glass('M100 45V30H119Q124 30 128 34L139 45Z')}
      ${thin('M69 42l9-9M107 42l8-9', 2, '#dff1f6')}
      ${thin('M118 53h9M84 54h8', 2.4)}
      ${light('M184 53q11 2 12 8h-10z', '#f2dc8c')}${thin('M185 54l9 8M193 54l-7 8', 2.4, '#8d8d86')}
      ${light('M20 56h6v8h-6z', '#d9402f')}
      ${wheel(55)}${wheel(166)}`,

    utilitario: () => `
      ${body('M28 74V50Q29 40 39 34L56 23Q62 19 72 19H121Q130 19 135 25L152 45 180 50Q192 53 192 63V74Z', '#9ba2a6')}
      <path d="M30 63h160v5H30z" fill="#7a8185"/>
      ${arch(58)}${arch(163)}
      ${glass('M57 44 67 28Q69 26 73 26H93V44Z')}${glass('M99 44V26H119Q124 26 127 30L139 44Z')}
      ${thin('M66 41l9-11M106 41l9-11', 2, '#dff1f6')}
      ${thin('M96 47V70M140 48l1 14', 2)}${thin('M82 52h8M118 52h8', 2.4)}
      ${light('M179 52q10 2 11 8h-9z', '#fdf0b8')}${light('M28 50h6v10h-6z', '#d9402f')}
      ${wheel(58)}${wheel(163)}`,

    furgoneta: () => `
      ${body('M12 74V25Q12 16 21 16H134Q142 16 146 22L166 45 190 50Q203 53 203 64V74Z', '#e6e0d1')}
      <path d="M13.500 58H150l3 8H13.500z" fill="#c8862a"/>
      ${arch(48)}${arch(170)}
      ${glass('M134 44V25H139Q142 25 144 28L157 44Z')}
      ${thin('M127 18V72M126 48h-9M22 23H118', 2)}
      <path d="M54 29h27v22H54z" fill="#c99a5b" ${line(2.2)}/><path d="M64 29h7v9h-7z" fill="#e9d3a4" ${line(1.600)}/>
      ${thin('M88 34h18M88 40h13M88 46h18', 3, '#8d8474')}
      ${light('M190 52q10 2 11 9h-10z', '#fdf0b8')}${light('M12 44h6v12h-6z', '#d9402f')}
      ${wheel(48)}${wheel(170)}`,

    familiar: () => `
      ${thin('M44 15H128M52 15v6M118 15v6', 3)}
      <rect x="66" y="7" width="34" height="9" rx="2" fill="#8a5a33" ${line(2.2)}/>
      ${body('M14 74V48Q16 37 26 28Q32 21 43 21H124Q132 21 138 26L160 45 190 50Q203 53 203 63V74Z', '#3f7f8b')}
      <path d="M16 63h185v5H16z" fill="#2c5e68"/>
      ${arch(50)}${arch(170)}
      ${glass('M30 44Q32 34 38 28H54V44Z')}${glass('M60 44V28H94V44Z')}${glass('M100 44V28H123Q128 28 132 32L146 44Z')}
      <path d="M68 44V35q0-6 7-6t7 6v9z" fill="#e58a9b" ${line(2)}/><circle cx="75" cy="35" r="3.600" fill="#f4d3b4" ${line(1.600)}/>
      <path d="M43 30l6 6-6 6-6-6z" fill="#f6c93c" ${line(1.800)}/>
      ${thin('M97 47V71M150 47l1 15', 2)}${thin('M80 52h8M122 52h8', 2.4)}
      ${light('M190 52q10 2 11 8h-10z', '#fdf0b8')}${light('M14 48h7v11h-7z', '#d9402f')}
      ${wheel(50)}${wheel(170)}`,

    berlina: () => `
      ${body('M10 74V56Q11 48 23 46L52 43 77 27Q83 23 93 23H124Q134 23 142 28L165 44 195 49Q209 52 209 62V74Z', '#2f323a')}
      <path d="M12 59h195" stroke="#c9ced4" stroke-width="2.400"/>
      ${arch(48)}${arch(172)}
      ${glass('M65 43 82 31Q86 29 92 29H100V43Z', '#5c6d7c')}${glass('M106 43V29H123Q131 29 137 33L150 43Z', '#5c6d7c')}
      ${thin('M76 41l9-9M113 41l9-9', 2, '#93a9ba')}${thin('M24 49l27-3M160 47l30 5', 2, '#5a5f6b')}
      ${thin('M103 46V71', 2)}${thin('M90 51h9M128 51h9', 2.6, '#c9ced4')}
      ${light('M193 51q12 2 13 8h-13z', '#fff6cf')}${light('M10 53h9v6h-9z', '#d9402f')}
      ${thin('M200 66h8', 3, '#c9ced4')}
      ${wheel(48)}${wheel(172)}`,

    funebre: () => `
      ${body('M7 74V35Q8 23 21 22H128Q136 22 142 27L163 44 193 49Q207 52 207 62V74Z', '#26242b')}
      <path d="M9 57h196" stroke="#d7d3c4" stroke-width="2.400"/>
      ${arch(46)}${arch(170)}
      ${glass('M20 46V33Q20 29 25 29H92V46Z', '#d8cfb2')}
      <path d="M21 30h70q-6 11-18 8-9 5-17 0-9 5-17 0-12 3-18-8z" fill="#6d3b72" ${line(1.800)}/>
      ${glass('M100 44V29H123Q130 29 135 33L149 44Z', '#8da3ad')}
      ${thin('M96 24V72M152 46l1 16', 2)}${thin('M28 52q8-5 15 0t15 0', 2.4, '#d7d3c4')}${thin('M118 52h9', 2.6, '#d7d3c4')}
      ${light('M192 51q11 2 12 8h-12z', '#fff6cf')}${light('M7 46h7v11H7z', '#d9402f')}
      <path d="M172 45q5-7 10 1z" fill="#d7d3c4" ${line(1.800)}/>
      ${wheel(46)}${wheel(170)}`,

    mudanzas: () => `
      <path d="M8 66H204V78H8z" fill="#3a3633" ${line()}/>
      ${body('M147 74V30Q147 26 152 26H176Q183 26 186 32L196 51Q208 54 208 63V74Z', '#b8462f')}
      <rect x="6" y="6" width="137" height="62" rx="3" fill="#e3bd66" ${line()}/>
      <path d="M8 54h133v8H8z" fill="#b8462f"/>
      <path d="M46 34q0-6 6-6h40q6 0 6 6v4q7-2 7 5v6H39v-6q0-7 7-5z" fill="#7d4f9b" ${line(2.4)}/><path d="M72 29v14M46 43h52" fill="none" ${line(1.800)}/>
      <path d="M116 49V26M109 49h14M108 26l4-10h8l4 10z" fill="#f4e6bf" ${line(2.2)}/>
      ${arch(40, 16)}${arch(68, 16)}${arch(178, 16)}
      ${glass('M168 48V33H176L184 48Z')}${thin('M160 34V72M164 53h7', 2)}
      ${light('M198 55q7 2 8 7h-8z', '#fdf0b8')}
      ${wheel(40, 12)}${wheel(68, 12)}${wheel(178, 12)}`,

    avion: () => `
      <path d="M96 44 74 18h15l36 25z" fill="#b9c3c8" ${line()}/>
      ${body('M28 40 16 10H36L60 36Z', '#c8862a')}
      ${body('M12 46Q18 38 42 37H152Q188 38 206 55Q196 66 158 68H62Q26 66 12 46Z', '#e8e6df')}
      <path d="M22 54h180" stroke="#c8862a" stroke-width="4"/>
      ${body('M92 58 58 88H82L134 60Z', '#cfd6d9')}
      ${[70, 84, 98, 112, 126, 140].map((x) => `<rect x="${x}" y="43" width="6" height="7" rx="2.500" fill="#6f93a1" ${line(1.500)}/>`).join('')}
      ${glass('M168 43Q180 45 189 51H171Z', '#6f93a1')}`,
  };

  // back: vuelve a casa, así que mira al otro lado
  const draw = (kind, cls, back) => `<svg class="${cls || 'ng-car'}" viewBox="0 0 220 96" aria-hidden="true"><g${back ? ' transform="translate(220 0) scale(-1 1)"' : ''}>${IC.Painted.has(kind) ? IC.Painted.fit(kind, 2, 0, 216, 94) : (DRAW[kind] || DRAW.utilitario)()}</g></svg>`;

  // La avioneta, en el aire: el tren de aterrizaje queda fuera del cuadro de dentro y la hélice va girando
  const plane = () => (IC.Painted.has('avion')
    ? `<svg x="2" y="0" width="216" height="74.4" viewBox="2 0 216 74.4">${IC.Painted.fit('avion', 2, 0, 216, 94)}</svg><ellipse cx="167" cy="62" rx="3" ry="21" fill="#e9e2d0" opacity="0.4"/>`
    : DRAW.avion());
  const flying = (back) => `<span class="ng-sky"><svg class="ng-car" viewBox="0 0 220 96" aria-hidden="true"><g transform="${back ? 'translate(220 0) scale(-1 1) ' : ''}rotate(-5 110 48)">${plane()}</g></svg></span>`;

  // En su plaza del garaje. Sin el garaje pintado, el coche solo
  const parked = (kind, lvl) => {
    const room = lvl >= 4 ? IC.Painted.best('garaje_2', 'garaje') : IC.Painted.best('garaje');
    return room ? `<span class="ng-bay" style="background-image: url('${IC.Painted.src(room)}')">${draw(kind)}</span>` : draw(kind);
  };

  IC.CarArt = { draw, flying, parked, KINDS: Object.keys(DRAW) };
})(window);
