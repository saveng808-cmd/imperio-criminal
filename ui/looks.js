// Imperio Criminal — ui/looks.js
// Las pruebas de los encargos a dos manos, tal como las ve cada uno: dar con una cosa entre cinco, abrir un candado y cruzar
// un barrio a oscuras. Las reglas están en core/duo.js; los textos, en data/duo.js; los estilos, en duo.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.DuoData;
  const { esc } = IC.View.util;

  // =========================================================================
  // LOS DIBUJOS
  // =========================================================================
  const INK = 'stroke="#000" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const COLORS = {
    verde: '#4f8a57', roja: '#b8473b', rojo: '#b8473b', azul: '#3f6f9f', gris: '#83868a',
    blanca: '#e8e2d6', amarilla: '#e0b23c', amarillo: '#e0b23c', negra: '#26231f',
  };
  // Un trazo gordo negro con otro encima: cadenas, ruedas de color y demás
  const wire = (d, color, w) => `<path d="${d}" fill="none" stroke="#000" stroke-width="${w + 4}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

  const DRAW = {
    puerta([color, lock, mark]) {
      const LOCK = {
        candado: `${wire('M63 72v-8a8 8 0 0 1 16 0v8', '#cfd3d6', 4)}<rect x="57" y="70" width="28" height="23" rx="4" fill="#dba93d" ${INK}/><path d="M71 79v6" ${INK}/>`,
        cerrojo: `<rect x="38" y="72" width="50" height="11" rx="4" fill="#cfd3d6" ${INK}/><rect x="42" y="66" width="10" height="23" rx="2" fill="#8d9499" ${INK}/><rect x="70" y="66" width="10" height="23" rx="2" fill="#8d9499" ${INK}/><path d="M61 72v-9" stroke="#000" stroke-width="7" stroke-linecap="round"/>`,
        cadena: ['M22 62h12', 'M36 67l10 5', 'M48 74l10 5', 'M61 82l11 5', 'M75 88h11'].map((p) => wire(p, '#cfd3d6', 5)).join(''),
      };
      const MARK = {
        pegatina: `<circle cx="38" cy="37" r="14" fill="#f6ecd2" ${INK}/><path d="M32 40c2 5 10 5 12 0M33 33v1M43 33v1" fill="none" ${INK}/>`,
        golpe: `<path d="M27 108l5-10-7-7 11-1 3-10 7 8 11-3-4 10 8 7-11 2-3 9-8-7z" fill="rgba(0,0,0,.42)" ${INK}/>`,
        numero: `<text x="42" y="50" text-anchor="middle" font-family="Arial, sans-serif" font-size="31" font-weight="900" fill="#fff6df" stroke="#000" stroke-width="5" paint-order="stroke">27</text>`,
      };
      return `<svg viewBox="0 0 100 130"><rect x="6" y="3" width="88" height="125" rx="3" fill="#3a322b" ${INK}/><rect x="14" y="11" width="72" height="117" fill="${COLORS[color]}" ${INK}/><path d="M14 31h72M14 56h72M14 98h72" stroke="rgba(0,0,0,.2)" stroke-width="3"/><path d="M20 17v106" stroke="rgba(255,255,255,.22)" stroke-width="4"/>${MARK[mark]}${LOCK[lock]}</svg>`;
    },
    furgo([color, roof, mark]) {
      const ROOF = {
        escalera: `${wire('M14 13h64M14 23h64', '#d9b27a', 3)}${wire('M24 13v10M37 13v10M50 13v10M63 13v10', '#d9b27a', 2)}`,
        baca: `<path d="M15 32V20h62v12M31 20v12M46 20v12M61 20v12" fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round"/>`,
        nada: '',
      };
      const wheel = (x, cap) => `<circle cx="${x}" cy="94" r="14" fill="#1b1a19" ${INK}/>${cap ? `<circle cx="${x}" cy="94" r="7" fill="#cfd3d6" ${INK}/>` : `<path d="M${x - 3} 91h.1M${x + 3} 91h.1M${x - 3} 97h.1M${x + 3} 97h.1" stroke="#77716a" stroke-width="4" stroke-linecap="round"/>`}`;
      return `<svg viewBox="0 0 134 112">${ROOF[roof]}<path d="M7 93V41c0-6 3-9 9-9h64c5 0 9 2 12 6l15 22 14 5c4 1 6 4 6 8v20z" fill="${COLORS[color]}" ${INK}/><path d="M83 40h3c3 0 5 1 7 4l11 17H83z" fill="#a9c9d6" ${INK}/><path d="M77 34v56M13 70h58" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="3"/><path d="M14 40h56" stroke="rgba(255,255,255,.35)" stroke-width="4" stroke-linecap="round"/>${
        mark === 'pegatina' ? `<path d="M42 45l4 8 9 1-6 6 1 9-8-4-8 4 1-9-6-6 9-1z" fill="#ffd257" ${INK}/>` : ''
      }${mark === 'faro' ? `<rect x="117" y="70" width="11" height="13" rx="3" fill="#2a2623" ${INK}/><path d="M112 66l6 6M128 66l-3 5M113 85l5-3" ${INK}/>` : `<rect x="117" y="70" width="11" height="13" rx="3" fill="#ffe9a6" ${INK}/>`}${wheel(34, true)}${wheel(98, mark !== 'tapacubos')}</svg>`;
    },
    caja([color, stamp, mark]) {
      const STAMP = {
        copa: '<path d="M23 60h18c0 10-3 15-9 15s-9-5-9-15zM32 75v12M25 87h14"/>',
        flecha: '<path d="M25 88V68M25 62l-6 8M25 62l6 8M41 88V68M41 62l-6 8M41 62l6 8"/>',
        paraguas: '<path d="M18 74c1-9 7-14 15-14s14 5 15 14zM33 74v10c0 5 7 5 7 0"/>',
      };
      const MARK = {
        hundida: `<path d="M81 100l-25-1 9-9 3 5 6-13 4 7 3-8z" fill="#4a3018" ${INK}/>`,
        mojada: `<path d="M9 100V90c6-5 10 3 17-1s11 2 18-1 11 5 18 0 12 3 19 0v12z" fill="rgba(40,24,10,.62)"/><path d="M81 100l21-19V71c-7 0-8 8-13 9s-4 5-8 8z" fill="rgba(40,24,10,.62)"/>`,
        grapas: `<path d="M14 46h9M29 46h9M56 46h9M69 46h8" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round"/><path d="M14 46h9M29 46h9M56 46h9M69 46h8" fill="none" stroke="#e5e9ec" stroke-width="4" stroke-linecap="round"/>`,
      };
      return `<svg viewBox="0 0 110 108"><path d="M8 38l21-22h74L82 38z" fill="#d8ab6e" ${INK}/><path d="M82 38l21-22v62L82 101z" fill="#98703f" ${INK}/><rect x="8" y="38" width="74" height="63" fill="#bd8f56" ${INK}/>${MARK[mark]}<path d="M39 38l21-22h12L52 38v14H39z" fill="${COLORS[color]}" ${INK}/><g fill="none" stroke="#3a2512" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 2)">${STAMP[stamp]}</g></svg>`;
    },
    persona([color, head, thing]) {
      const HEAD = {
        gorra: `<path d="M29 41c0-15 9-23 21-23s21 8 21 23z" fill="#d9d2c4" ${INK}/><path d="M69 34l19 3c1 5-4 7-10 6l-9-2z" fill="#d9d2c4" ${INK}/>`,
        gorro: `<circle cx="50" cy="11" r="7" fill="#d98b3a" ${INK}/><path d="M28 40c0-17 9-25 22-25s22 8 22 25z" fill="#8b5a9c" ${INK}/><rect x="25" y="34" width="50" height="11" rx="5" fill="#d98b3a" ${INK}/>`,
        nada: `<path d="M28 46c-3-21 7-31 22-31s25 10 22 31c-3-10-6-15-10-16-6 3-18 3-24 0-4 1-7 6-10 16z" fill="#4b2f1d" ${INK}/>`,
      };
      const THING = {
        gafas: `<path d="M44 51h12" ${INK}/><circle cx="40" cy="51" r="8" fill="#2d4a5c" ${INK}/><circle cx="60" cy="51" r="8" fill="#2d4a5c" ${INK}/>`,
        bufanda: `<path d="M32 74c10 8 26 8 36 0l5 11c-14 9-32 9-46 0z" fill="#f3e9d2" ${INK}/><path d="M56 88l12-2 5 28-14 2z" fill="#f3e9d2" ${INK}/>`,
        paraguas: `<path d="M87 60v44c0 8-10 8-10 1" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/><path d="M87 62l-9 35c5 4 13 4 18 0z" fill="#262b38" ${INK}/>`,
      };
      return `<svg viewBox="0 0 100 124"><path d="M9 124c0-32 14-44 41-44s41 12 41 44z" fill="${COLORS[color]}" ${INK}/><path d="M42 68h16v15c-5 5-11 5-16 0z" fill="#c99a75" ${INK}/><ellipse cx="50" cy="49" rx="21" ry="25" fill="#dcae88" ${INK}/>${thing === 'gafas' ? '' : '<path d="M42 51v2M58 51v2" stroke="#000" stroke-width="5" stroke-linecap="round"/>'}<path d="M44 64c4 2 8 2 12 0" fill="none" ${INK}/>${HEAD[head]}${THING[thing]}</svg>`;
    },
  };
  const thing = (theme, item) => DRAW[theme](item);
  const describe = (theme, item) => item.map((v, i) => D.CUAL[theme].traits[i][v]).join('. ');

  const SIGNS = {
    estrella: '<path fill="#ffd257" d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.6 6.8-.8z"/>',
    luna: '<path fill="#dfe6f2" d="M19.5 15A8.6 8.6 0 0 1 9.4 4a8.6 8.6 0 1 0 10.1 11z"/>',
    gota: '<path fill="#6db4e8" d="M12 2.5c3.6 4.8 6.2 7.9 6.2 11.4a6.2 6.2 0 0 1-12.4 0c0-3.5 2.6-6.6 6.2-11.4z"/>',
    rayo: '<path fill="#ff9a3d" d="M13.8 2 5 13.6h5.4L8.8 22 19 9.8h-6z"/>',
    corazon: '<path fill="#e8604f" d="M12 21C5.4 15.8 2.8 12.4 2.8 8.9 2.8 6 4.9 4 7.5 4 9.5 4 11.1 5 12 6.9 12.9 5 14.5 4 16.5 4c2.6 0 4.7 2 4.7 4.9 0 3.5-2.6 6.9-9.2 12.1z"/>',
    trebol: '<path fill="#6fc07c" d="M11 14.5c-.2 3-1.2 4.9-3 6.5h8c-1.8-1.6-2.8-3.5-3-6.5 3.4 1.9 7.2.2 7.2-3.3 0-2.7-2.1-4.2-4.4-3.9C16.6 4.6 14.7 2.5 12 2.5S7.4 4.6 8.2 7.3C5.9 7 3.8 8.5 3.8 11.2c0 3.5 3.8 5.2 7.2 3.3z"/>',
  };
  const sign = (id) => `<svg class="lk-sign" viewBox="0 0 24 24" stroke="#000" stroke-width="1.4" stroke-linejoin="round" role="img" aria-label="${D.CLAVE.signs[id]}">${SIGNS[id]}</svg>`;

  const ARROW = { u: '<path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/>', d: '<path d="M12 4v15M5.5 12.5 12 19l6.5-6.5"/>', l: '<path d="M20 12H5M11.5 5.5 5 12l6.5 6.5"/>', r: '<path d="M4 12h15M12.5 5.5 19 12l-6.5 6.5"/>' };
  const arrow = (id) => `<svg class="lk-arrow" viewBox="0 0 24 24" aria-hidden="true">${ARROW[id]}</svg>`;
  const WAY = { u: 'arriba', d: 'abajo', l: 'a la izquierda', r: 'a la derecha' };

  // =========================================================================
  // LO QUE TIENES A MEDIAS (no sale de tu pantalla hasta que lo mandas)
  // =========================================================================
  let mine = { key: '', wheels: [0, 0, 0], nums: '' };
  function fresh(key) {
    if (mine.key !== key) mine = { key, wheels: [0, 0, 0], nums: '' };
    return mine;
  }

  // =========================================================================
  // CADA PRUEBA, SEGÚN DE QUÉ LADO ESTÉS
  // =========================================================================
  // u: lo que enseña core/duo.js (view). Devuelve { text, html }
  const quote = (name, lines) => (lines.length ? `<p class="lk-says"><b>${esc(name)}:</b> ${lines.map((l) => `«${esc(l)}»`).join(' ')}</p>` : '');

  const SHOW = {
    cual(u, look, who) {
      const c = D.CUAL[look.theme];
      const said = look.said.map((i) => c.traits[i][look.items[look.good][i]]);
      if (u.front) {
        return `
          <div class="lk-top"><h3>${c.ask}</h3>${quote(who, said) || `<p class="lk-says off">${esc(who)} aún no te ha dicho nada.</p>`}</div>
          <div class="lk-row">${look.items.map((x, i) => `<button class="lk-item" data-key="i${i}" data-du="move" data-id="${i}" aria-label="${esc(describe(look.theme, x))}">${thing(look.theme, x)}</button>`).join('')}</div>`;
      }
      const good = look.items[look.good];
      return `
        <div class="lk-both">
          <figure class="lk-photo">${thing(look.theme, good)}</figure>
          <div class="lk-tell">
            <h3>Dile cómo es</h3>
            ${good
              .map((v, i) => {
                const told = look.said.includes(i);
                return `<button class="lk-hint ${told ? 'told' : ''}" data-key="h${i}" data-du="tell" data-id="${i}" ${told ? 'disabled' : ''}><span>«${esc(c.traits[i][v])}»</span><small>${told ? 'Ya se lo has dicho' : look.said.length ? `+${IC.Duo.HINT} de alerta` : 'Gratis'}</small></button>`;
              })
              .join('')}
          </div>
        </div>`;
    },

    clave(u, look, who) {
      const my = fresh(u.key);
      if (u.front) {
        const code = my.wheels.join('');
        const bad = look.bad.includes(code);
        const half = my.wheels.includes(0); // En el papel no hay ningún cero
        const seen = look.seq.map((s) => D.CLAVE.signs[s]).join(', ');
        return `
          <div class="lk-both">
            <div class="lk-lock">${look.seq
              .map((s, i) => `<div class="lk-wheel" data-key="w${i}">${sign(s)}<button data-key="u" data-du="spin" data-id="${i}+" aria-label="Subir la rueda ${i + 1}">${arrow('u')}</button><b>${my.wheels[i]}</b><button data-key="d" data-du="spin" data-id="${i}-" aria-label="Bajar la rueda ${i + 1}">${arrow('d')}</button></div>`)
              .join('')}</div>
            <div class="lk-tell">
              ${look.code ? `<p class="lk-says"><b>${esc(who)}:</b> «${look.code.split('').join(' ')}»</p>` : `<p class="lk-says off">${esc(who)} aún no te ha dicho los números.</p>`}
              <button class="lk-hint ${look.shown ? 'told' : ''}" data-key="tell" data-du="tell" data-id="dibujos" ${look.shown ? 'disabled' : ''}><span>«Veo ${esc(seen)}»</span><small>${look.shown ? 'Ya se lo has dicho' : 'Díselo para que busque los números'}</small></button>
              <button class="btn btn-amber" data-key="open" data-du="move" data-id="${code}" ${bad || half ? 'disabled' : ''}>${half ? 'Gira las tres ruedas' : bad ? `Con ${code} no abre` : `Probar con ${code}`}</button>
              <p class="lk-note">${look.bad.length ? 'Te queda un intento.' : `Tienes ${IC.Duo.TRIES} intentos.`}</p>
            </div>
          </div>`;
      }
      return `
        <div class="lk-both">
          <div class="lk-paper">${look.table.map(([s, n]) => `<button data-key="n${n}" data-du="num" data-id="${n}" aria-label="${D.CLAVE.signs[s]}, ${n}">${sign(s)}<b>${n}</b></button>`).join('')}</div>
          <div class="lk-tell">
            ${look.shown ? `<p class="lk-says"><b>${esc(who)} ve:</b> <span class="lk-seq">${look.seq.map(sign).join('')}</span></p>` : `<p class="lk-says off">Falta que ${esc(who)} te diga qué tres dibujos ve.</p>`}
            <div class="lk-slots" aria-label="Los números que le vas a decir">${[0, 1, 2].map((i) => `<b data-key="s${i}">${my.nums[i] || ''}</b>`).join('')}<button data-key="x" data-du="unnum" ${my.nums ? '' : 'disabled'}>Borrar</button></div>
            <button class="btn btn-amber" data-key="say" data-du="tell" data-id="${my.nums}" ${my.nums.length < 3 || my.nums === look.code ? 'disabled' : ''}>${my.nums.length < 3 ? 'Toca los tres números, en orden' : my.nums === look.code ? 'Ya se lo has dicho' : `Decirle ${my.nums.split('').join(' ')}`}</button>
            ${look.bad.length ? `<p class="lk-note">Ha probado ${look.bad.map((b) => b.split('').join(' ')).join(' y ')} y no abre.</p>` : ''}
          </div>
        </div>`;
    },

    mapa(u, look, who) {
      const at = (list, x, y) => list.some((c) => c[0] === x && c[1] === y);
      const cells = [];
      for (let y = 0; y < look.h; y++) {
        for (let x = 0; x < look.w; x++) {
          const me = look.at[0] === x && look.at[1] === y;
          const cop = at(look.cops, x, y) && (!u.front || at(look.met, x, y));
          const exit = !u.front && look.to[0] === x && look.to[1] === y;
          const seen = at(look.seen, x, y);
          const dark = u.front && !seen && !cop;
          cells.push(`<i class="${me ? 'me' : cop ? 'cop' : exit ? 'exit' : ''} ${seen ? 'seen' : ''} ${dark ? 'dark' : ''}">${me ? IC.MatesUI.portrait(u.front ? u.face : u.mate.face, 40) : cop ? IC.PoliceUI.CAR : exit ? '<b>Salida</b>' : ''}</i>`);
        }
      }
      const tips = look.tips.map(arrow).join('');
      const left = IC.Duo.MOVES - look.moves;
      return `
        <div class="lk-both">
          <div class="lk-map" style="--w:${look.w}" role="img" aria-label="${u.front ? 'Lo que has visto del barrio' : 'El plano del barrio'}">${cells.join('')}</div>
          <div class="lk-tell">
            ${u.front ? `<p class="lk-says ${tips ? '' : 'off'}">${tips ? `<b>${esc(who)}:</b> <span class="lk-tips">${tips}</span>` : `${esc(who)} aún no te ha dicho por dónde.`}</p>` : `<p class="lk-says ${tips ? '' : 'off'}">${tips ? `<b>Le has dicho:</b> <span class="lk-tips">${tips}</span>` : `Dile a ${esc(who)} hacia dónde ir.`}</p>`}
            <div class="lk-pad">${['u', 'l', 'r', 'd'].map((k) => `<button class="${k}" data-key="p${k}" data-du="${u.front ? 'move' : 'tell'}" data-id="${k}" aria-label="${u.front ? 'Ir' : 'Decirle:'} ${WAY[k]}">${arrow(k)}</button>`).join('')}${u.front || !tips ? '' : '<button class="x" data-key="px" data-du="tell" data-id="x">Borrar</button>'}</div>
            <p class="lk-note">${left > 1 ? `Quedan ${left} pasos.` : 'Último paso.'}</p>
          </div>
        </div>`;
    },
  };

  function html(u) {
    const who = u.mate.name;
    const d = u.look.t === 'cual' ? D.CUAL[u.look.theme] : u.look.t === 'clave' ? D.CLAVE : D.MAPA;
    return { text: (u.front ? d.front : d.cover).replace('{who}', who), html: `<div class="lk ${u.look.t} ${u.front ? 'front' : 'cover'}">${SHOW[u.look.t](u, u.look, who)}</div>` };
  }

  // Lo que no sale de tu pantalla: girar una rueda del candado o ir apuntando números. Devuelve si era de esto
  function local(act, id, key) {
    const my = fresh(key);
    if (act === 'spin') {
      const i = Number(id[0]);
      my.wheels[i] = (my.wheels[i] + (id[1] === '+' ? 1 : 9)) % 10;
    } else if (act === 'num') my.nums = my.nums.length < 3 ? my.nums + id : id;
    else if (act === 'unnum') my.nums = my.nums.slice(0, -1);
    else return false;
    return true;
  }

  IC.Looks = { html, local, thing, sign };
})(window);
