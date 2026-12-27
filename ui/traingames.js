// Imperio Criminal — ui/traingames.js
// Los diez minijuegos de entrenar. Cada uno recibe `u` (dónde dibujar, tu nivel y a quién contarle aciertos y fallos)
// y devuelve { frame(dt, t), down(p), up() }. La ventana que los mueve es ui/train.js.
//   pesas: mantener y soltar en la franja      flexiones: pulsar sin parar        canas: al compás, cuando pasa la jarra
//   vecinos: tocar cuando se cierra el círculo volante: mantener a un lado u otro motor: pulsar cuando pasa la llave
//   latas: mantener para apuntar y soltar     pulso: mantener para coger aire y soltar en la franja
//   ajedrez: repetir el camino                 libreta: pulsar en el resultado bueno

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rand = (a, b) => a + Math.random() * (b - a);
  const int = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const esc = (s) => IC.View.util.esc(s);

  // Todos los dibujos van en un lienzo de 400 x 400 centrado; lo que sobresale también se ve
  function canvas(u, html) {
    u.el.innerHTML = `<svg class="tn-svg" viewBox="0 0 400 400" aria-hidden="true">${html}</svg>`;
    return (sel) => u.el.querySelector(sel);
  }
  const DEFS = `<defs>
    <linearGradient id="tn-steel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e2ddd0"/><stop offset="0.45" stop-color="#9a9c9b"/><stop offset="1" stop-color="#3f4142"/></linearGradient>
    <linearGradient id="tn-iron" x1="0" x2="1"><stop offset="0" stop-color="#55504c"/><stop offset="0.4" stop-color="#2d2b2a"/><stop offset="1" stop-color="#0f0f0f"/></linearGradient>
    <linearGradient id="tn-skin" x1="0" x2="1"><stop offset="0" stop-color="#e0a878"/><stop offset="0.55" stop-color="#c0855a"/><stop offset="1" stop-color="#7c4b30"/></linearGradient>
    <linearGradient id="tn-post" x1="0" x2="1"><stop offset="0" stop-color="#8c3626"/><stop offset="0.5" stop-color="#6b2419"/><stop offset="1" stop-color="#2f0f0a"/></linearGradient>
  </defs>`;
  const face = (id, size, mood, name) => IC.Portraits.renderPortrait(id, { size, mood: mood || 'neutral', name: name || '' });

  // Gente del barrio: contactos tuyos y, si faltan, caras cualesquiera
  function people(state, n, seed) {
    const known = shuffle((state.phone.contacts || []).filter((c) => !c.ghosted && !c.blockedByPlayer)).map((c) => ({ id: c.id, name: c.name }));
    const rest = Array.from({ length: n }, (_, i) => ({ id: `${seed}-${int(1, 900)}-${i}`, name: '' }));
    return shuffle(known.slice(0, Math.ceil(n / 2)).concat(rest).slice(0, n));
  }

  // =========================================================================
  // PESAS: mantener para subir, soltar en la franja
  // =========================================================================
  function pesas(u) {
    const yOf = (h) => 316 - h * 246;
    const plates = (x, dir) =>
      [[0, 150, 15], [17, 128, 13], [32, 92, 11]].map(([o, h, w]) => `<rect x="${dir > 0 ? x + o : x - o - w}" y="${-h / 2}" width="${w}" height="${h}" rx="5" fill="url(#tn-iron)" stroke="${INK}" stroke-width="4"/>`).join('') +
      `<path d="M${x + dir * 6} -58v116" stroke="#f0b440" stroke-width="3" opacity="0.8"/>`;
    const arm = (x, side) => `
      <path class="fore" data-x="${x}" data-side="${side}" fill="url(#tn-skin)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
    const fist = (x) => `
      <g transform="translate(${x} 0)"><rect x="-27" y="-21" width="54" height="40" rx="13" fill="#262422" stroke="${INK}" stroke-width="5"/>
      <path d="M-14 -19v22M0 -20v24M14 -19v22" stroke="#0c0b0a" stroke-width="3.500" fill="none"/><path d="M-22 -14c12-5 32-5 44 0" stroke="#5a554f" stroke-width="3" fill="none"/>
      <path d="M-21 17h42v13h-42z" fill="#1a1918" stroke="${INK}" stroke-width="4"/></g>`;
    const post = (x) => `<path d="M${x} -160h20v760h-20z" fill="url(#tn-post)" stroke="${INK}" stroke-width="5"/>${Array.from({ length: 16 }, (_, i) => `<circle cx="${x + 10}" cy="${-20 + i * 28}" r="4" fill="#160806"/>`).join('')}`;
    const q = canvas(u, `${DEFS}
      ${post(62)}${post(318)}
      <g class="zone"><rect x="84" width="232" rx="5" fill="#6fc48d" fill-opacity="0.3" stroke="#8ff0b2" stroke-width="3" stroke-dasharray="9 7"/><rect class="core" x="84" width="232" rx="3" fill="#8ff0b2" fill-opacity="0.5"/></g>
      ${arm(142, -1)}${arm(258, 1)}
      <g class="bar"><rect x="-70" y="-6" width="540" height="12" fill="url(#tn-steel)" stroke="${INK}" stroke-width="4"/>${plates(38, -1)}${plates(362, 1)}${fist(142)}${fist(258)}</g>`);
    const bar = q('.bar');
    const fores = u.el.querySelectorAll('.fore');
    const [zone, core] = u.el.querySelectorAll('.zone rect');
    let h = 0;
    let way = 'rest'; // rest | up | down
    let held = false;
    let c = 0.7;
    let w = 0.1;
    let speed = 0.7;

    function next() {
      const tired = u.rep() / u.total;
      w = lerp(0.1, 0.062, u.level) * lerp(1, 0.85, tired);
      c = rand(0.52, 0.92 - w * 0.5);
      speed = lerp(0.62, 0.95, u.level) * rand(0.85, 1.2);
      [[zone, w], [core, w * 0.36]].forEach(([el, half]) => {
        el.setAttribute('y', yOf(c + half));
        el.setAttribute('height', yOf(c - half) - yOf(c + half));
      });
    }
    next();
    return {
      peek: () => ({ h, c, w, way }),
      down() {
        held = true;
        if (way === 'rest') way = 'up';
      },
      up() {
        held = false;
        if (way !== 'up') return;
        way = 'down';
        const off = Math.abs(h - c);
        const at = { x: 0.5, y: yOf(h) / 400 - 0.12 };
        if (off <= w * 0.36) u.hit('perfect', at);
        else if (off <= w) u.hit('good', at);
        else u.miss(h < c ? 'Te quedas corto' : 'Te pasas', at);
      },
      frame(dt, t) {
        if (way === 'up') {
          h += speed * dt * (0.5 + h);
          if (h > 1.05) {
            way = 'down';
            held = false; // Hay que volver a pulsar
            u.miss('Te pasas', { x: 0.5, y: 0.2 });
          }
        } else if (way === 'down') {
          h -= dt * 2.3;
          if (h <= 0) {
            h = 0;
            way = held ? 'up' : 'rest';
            next();
          }
        }
        const strain = way === 'up' && !u.calm ? Math.sin(t * 46) * h * 2.2 : 0;
        const y = yOf(h);
        bar.setAttribute('transform', `translate(${strain} ${y})`);
        fores.forEach((el) => {
          const x = Number(el.dataset.x) + strain;
          const s = Number(el.dataset.side);
          const ex = Number(el.dataset.x) + s * lerp(26, 4, h);
          el.setAttribute('d', `M${x - 17} ${y + 24}L${x + 17} ${y + 24}C${x + 26} ${y + 70} ${ex + 34} ${lerp(400, 330, h)} ${ex + 32} 470L${ex - 32} 470C${ex - 34} ${lerp(400, 330, h)} ${x - 26} ${y + 70} ${x - 17} ${y + 24}Z`);
        });
      },
    };
  }

  // =========================================================================
  // FLEXIONES: pulsar sin parar
  // =========================================================================
  function flexiones(u) {
    // El cuerpo va tumbado hacia la izquierda y gira sobre la punta de los pies
    const q = canvas(u, `${DEFS}
      <linearGradient id="tn-floor" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4a3423"/><stop offset="0.4" stop-color="#38271a"/><stop offset="1" stop-color="#1a120c"/></linearGradient>
      <path d="M-600 262h1600v700h-1600z" fill="url(#tn-floor)"/><path d="M-600 262h1600" stroke="${INK}" stroke-width="6"/><path d="M-600 252h1600" stroke="#5b4330" stroke-width="14"/><path d="M-600 244h1600" stroke="${INK}" stroke-width="4"/>
      <path d="${Array.from({ length: 23 }, (_, i) => `M${200 + (i - 11) * 62} 262L${200 + (i - 11) * 190} 760`).join('')}" stroke="#0f0a07" stroke-width="3" opacity="0.7" fill="none"/>
      <ellipse cx="220" cy="318" rx="230" ry="44" fill="#ffc46b" opacity="0.13"/>
      <ellipse cx="225" cy="306" rx="190" ry="17" fill="#000" opacity="0.55"/>
      <path class="far" fill="none" stroke="${INK}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/><path class="far" fill="none" stroke="#7c4b30" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="body" stroke="${INK}" stroke-width="5" stroke-linejoin="round">
        <path d="M-184 -20L-212 -20L-208 6L-184 12z" fill="#a86f48"/>
        <path d="M-203 -22C-216 -42 -256 -40 -264 -12C-267 0 -262 7 -256 9L-251 10L-243 23L-236 17L-231 19L-228 15L-220 19C-210 18 -204 8 -201 -2Z" fill="url(#tn-skin)"/>
        <path d="M-203 -22C-216 -44 -258 -42 -266 -12C-268 -2 -264 5 -258 7C-257 -3 -250 -9 -240 -8C-235 -7 -231 -11 -227 -14C-219 -16 -211 -13 -206 -8Z" fill="#1d1512"/>
        <path d="M-229 -8c-7 -2 -11 5 -8 10 3 4 9 3 11 -1z" fill="#c98f63" stroke-width="3.500"/><path d="M-251 -1l8 -1M-249 5l5 -1" stroke-width="3.500" stroke-linecap="round"/><path d="M-232 13l5 -2" stroke-width="2.500" stroke-linecap="round"/>
        <path d="M-250 -28c10 -7 22 -8 32 -2" stroke="#4d3a30" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M-104 -24c28 -4 62 0 98 6l4 18 -10 2c-36 6 -66 12 -94 12z" fill="#2c3747"/>
        <path d="M-60 -21c18 2 36 4 52 8" stroke="#5a6b83" stroke-width="4" fill="none"/>
        <path d="M-10 -14l12 -4 8 8 -4 14c-8 3 -14 1 -16 -3z" fill="#d8d0c0"/>
        <path d="M-196 -22c26 -14 64 -12 94 -4v42c-26 4 -48 4 -68 -2 -16 -5 -28 -14 -26 -36z" fill="#e3dccb"/>
        <path d="M-176 -24c22 -7 44 -6 68 -1" stroke="#fff" stroke-width="4" fill="none" opacity="0.6"/><path d="M-150 14c14 3 28 3 44 1" stroke="#9c937f" stroke-width="5" fill="none"/>
      </g>
      <path class="near" fill="none" stroke="${INK}" stroke-width="35" stroke-linecap="round" stroke-linejoin="round"/><path class="near" fill="none" stroke="#c98f63" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M96 292c2 -12 28 -14 38 -4 4 6 4 14 0 17H92c-6 -2 -4 -10 4 -13z" fill="#262422" stroke="${INK}" stroke-width="5"/>
      <g class="drops" fill="#9fd0e8" stroke="${INK}" stroke-width="2"></g>
      <rect x="58" y="338" width="284" height="26" rx="13" fill="#17130f" stroke="${INK}" stroke-width="5"/><rect class="push" x="62" y="342" width="0" height="18" rx="9" fill="#f0b440"/>
      <path d="M322 338v26" stroke="#8ff0b2" stroke-width="4"/>`);
    const body = q('.body');
    const push = q('.push');
    const drops = q('.drops');
    const FOOT = [330, 292];
    const HAND = [116, 290];
    const REACH = 47;
    let e = 0;
    let shown = 0;
    let sag = 0; // Bajando entre una y otra
    let since = 0;
    let sweat = [];

    function limbs(cls, sx, sy, hx, hy) {
      const dx = hx - sx;
      const dy = hy - sy;
      const d = Math.min(REACH * 2 - 1, Math.hypot(dx, dy));
      const k = Math.sqrt(REACH * REACH - (d * d) / 4);
      const n = Math.hypot(dx, dy) || 1;
      // El codo se dobla hacia los pies
      const ex = (sx + hx) / 2 + (Math.abs(dy) / n) * k * 0.96;
      const ey = (sy + hy) / 2 - (Math.abs(dx) / n) * k * 0.7;
      u.el.querySelectorAll(cls).forEach((el) => el.setAttribute('d', `M${sx} ${sy}L${ex} ${ey}L${hx} ${hy}`));
    }
    return {
      peek: () => ({ e, sag }),
      down() {
        if (sag > 0) return;
        if (e === 0) since = 0;
        e = Math.min(1, e + 0.18);
        u.note(150 + e * 170, 60, 'triangle', 0.05);
        if (!u.calm) sweat.push({ x: rand(120, 170), y: rand(190, 215), vx: rand(-40, 60), vy: rand(-90, -30), t: 0 });
        if (e >= 1) {
          u.hit(since < lerp(1.7, 1.95, u.level) ? 'perfect' : 'good', { x: 0.42, y: 0.36 });
          sag = 0.32;
        }
      },
      frame(dt) {
        since += dt;
        if (sag > 0) {
          sag -= dt;
          e = Math.max(0, e - dt * 3.6);
          if (sag <= 0) e = 0;
        } else if (e > 0) {
          e -= dt * lerp(0.36, 0.52, u.level) * lerp(1, 1.2, u.rep() / u.total);
          if (e <= 0) {
            e = 0;
            u.miss('Te vienes abajo', { x: 0.42, y: 0.4 });
          }
        }
        shown += (e - shown) * Math.min(1, dt * 16);
        const a = lerp(4, 21, shown);
        const r = (a * Math.PI) / 180;
        body.setAttribute('transform', `translate(${FOOT[0]} ${FOOT[1]}) rotate(${a})`);
        const sx = FOOT[0] - 176 * Math.cos(r);
        const sy = FOOT[1] - 176 * Math.sin(r) - 4;
        limbs('.near', sx, sy, HAND[0], HAND[1]);
        limbs('.far', sx + 12, sy - 3, HAND[0] + 30, HAND[1] - 6);
        push.setAttribute('width', Math.max(0, e * 276));
        push.setAttribute('fill', e > 0.93 ? '#8ff0b2' : '#f0b440');
        sweat = sweat.filter((s) => (s.t += dt) < 0.6);
        drops.innerHTML = sweat.map((s) => `<circle cx="${s.x + s.vx * s.t}" cy="${s.y + s.vy * s.t + 260 * s.t * s.t}" r="4"/>`).join('');
      },
    };
  }

  // =========================================================================
  // CAÑAS: al compás, cuando la jarra pasa por el posavasos
  // =========================================================================
  function canas(u) {
    const TARGET = 104;
    const LEAD = 1.55; // Lo que tarda una jarra en cruzar la barra
    const beat = lerp(0.62, 0.46, u.level);
    const PATTERNS = [[1, 1, 1, 1], [1, 1, 0.5, 0.5, 1], [1.5, 0.5, 1, 1], [0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 0.5, 0.5, 1]];
    const crowd = people(u.state, 3, 'barra');
    const mug = `<path d="M22 -58c20 0 22 34 0 34" fill="none" stroke="${INK}" stroke-width="13"/><path d="M22 -58c20 0 22 34 0 34" fill="none" stroke="#cfd6d6" stroke-width="5"/>
      <path d="M-22 -66h45l-3 66h-39z" fill="#e8a628" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-14 -56l2 48M-1 -56v48" stroke="#ffd36b" stroke-width="5" opacity="0.8"/>
      <path d="M-27 -66c-3 -12 8 -17 14 -13 5 -9 19 -8 22 0 9 -4 21 3 17 14 -3 6 -9 4 -12 2 -5 6 -12 5 -15 1 -7 5 -22 6 -26 -4z" fill="#fbf4e2" stroke="${INK}" stroke-width="4.500"/>`;
    u.el.innerHTML = `
      <div class="tn-crowd">${crowd.map((c) => `<span>${face(c.id, 116, 'happy', c.name)}</span>`).join('')}</div>
      <svg class="tn-svg" viewBox="0 0 400 400" aria-hidden="true">${DEFS}
        <linearGradient id="tn-wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a5663a"/><stop offset="1" stop-color="#5e341b"/></linearGradient>
        <path d="M-500 252h1400v62h-1400z" fill="url(#tn-wood)" stroke="${INK}" stroke-width="6"/><path d="M-500 268h1400M-500 288h1400" stroke="#3d2110" stroke-width="2.500" opacity="0.7"/><path d="M-500 257h1400" stroke="#e0a066" stroke-width="4" opacity="0.7"/>
        <path d="M-500 314h1400v300h-1400z" fill="#2a170d" stroke="${INK}" stroke-width="6"/><path d="${Array.from({ length: 24 }, (_, i) => `M${-480 + i * 58} 330v260`).join('')}" stroke="${INK}" stroke-width="5" opacity="0.6"/>
        <g class="mat"><ellipse cx="${TARGET}" cy="286" rx="42" ry="15" fill="#f5ecd9" stroke="${INK}" stroke-width="5"/><ellipse cx="${TARGET}" cy="286" rx="29" ry="9" fill="none" stroke="#a33a2c" stroke-width="4"/></g>
        <ellipse class="halo" cx="${TARGET}" cy="286" rx="52" ry="20" fill="none" stroke="#8ff0b2" stroke-width="5"/>
        <g class="mugs"></g>
      </svg>`;
    const mugs = u.el.querySelector('.mugs');
    const halo = u.el.querySelector('.halo');
    const heads = u.el.querySelectorAll('.tn-crowd span');
    const list = []; // { at, el, gone }
    let last = LEAD * 0.85; // Cuándo cae la última jarra puesta en marcha
    let queue = [];
    let tick = 0;
    let now = 0;

    function drop(m, cls) {
      m.gone = cls;
      m.goneT = now;
      if (cls === 'drunk') heads[int(0, heads.length - 1)].animate([{ transform: 'none' }, { transform: 'translateY(-14px) rotate(-3deg)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    }
    return {
      peek: () => ({ now, next: (list.find((m) => !m.gone) || {}).at }),
      down() {
        const m = list.filter((x) => !x.gone).sort((a, b) => Math.abs(a.at - now) - Math.abs(b.at - now))[0];
        const off = m ? Math.abs(m.at - now) : 9;
        const at = { x: 0.28, y: 0.42 };
        if (off < 0.075) u.hit('perfect', at);
        else if (off < 0.17) u.hit('good', at);
        else {
          if (m && off < 0.45) u.miss(m.at > now ? 'Muy pronto' : 'Muy tarde', at);
          return;
        }
        drop(m, 'drunk');
        u.note(1900, 120, 'sine', 0.05);
      },
      frame(dt) {
        now += dt;
        // El compás se oye aunque no caiga jarra
        if (now >= tick) {
          u.note(tick % (beat * 2) < 0.01 ? 82 : 98, 130, 'sine', 0.11);
          tick += beat;
        }
        while (last < now + LEAD + 0.6) {
          if (!queue.length) queue = pick(PATTERNS.slice(0, u.level > 0.35 || u.rep() > 5 ? 5 : 3)).slice();
          last += queue.shift() * beat;
          const el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          el.innerHTML = mug;
          mugs.append(el);
          list.push({ at: last, el, gone: '' });
        }
        for (let i = list.length - 1; i >= 0; i--) {
          const m = list[i];
          const x = TARGET + ((m.at - now) / LEAD) * 330;
          if (!m.gone && now - m.at > 0.17) {
            drop(m, 'lost');
            u.miss('Se te escapa', { x: 0.2, y: 0.5 });
          }
          const g = m.gone ? now - m.goneT : 0;
          if (g > 0.55) {
            m.el.remove();
            list.splice(i, 1);
            continue;
          }
          if (m.gone === 'drunk') m.el.setAttribute('transform', `translate(${TARGET - g * 60} ${286 - g * 330}) rotate(${-g * 95})`);
          else m.el.setAttribute('transform', m.gone ? `translate(${x} ${286 + g * g * 700}) rotate(${-g * 160})` : `translate(${x} 286)`);
          m.el.style.opacity = m.gone ? 1 - g / 0.55 : 1;
        }
        const near = Math.min(...list.filter((m) => !m.gone).map((m) => Math.abs(m.at - now)), 1);
        halo.style.opacity = near < 0.17 ? 1 : 0.18;
      },
    };
  }

  // =========================================================================
  // VECINOS: tocar a cada uno cuando el círculo llega a su cara
  // =========================================================================
  function vecinos(u) {
    const SPOTS = [[24, 30], [52, 24], [78, 34], [22, 70], [50, 64], [77, 74]];
    const crowd = people(u.state, 12, 'vecino');
    const close = lerp(1.35, 0.95, u.level); // Lo que tarda el círculo en cerrarse
    u.el.innerHTML = '<div class="tn-street"></div><p class="tn-gossip" aria-hidden="true"></p>';
    const street = u.el.firstElementChild;
    const gossip = u.el.lastElementChild;
    const said = shuffle(IC.TrainData.GOSSIP);
    let live = [];
    let now = 0;
    let next = 0.2;
    let who = 0;

    function spawn() {
      const free = SPOTS.map((_, i) => i).filter((i) => !live.some((n) => n.spot === i) && !(live.length === 0 && i === spawn.last));
      const spot = pick(free);
      spawn.last = spot;
      const p = crowd[who++ % crowd.length];
      const el = document.createElement('div');
      el.className = 'tn-nb';
      el.style.left = `${SPOTS[spot][0]}%`;
      el.style.top = `${SPOTS[spot][1]}%`;
      el.innerHTML = `${face(p.id, 88, 'neutral', p.name)}<i></i>`;
      street.append(el);
      live.push({ el, spot, at: now + close, ring: el.querySelector('i'), done: 0 });
    }

    function answer(n) {
      const off = Math.abs(n.at - now);
      const at = { x: SPOTS[n.spot][0] / 100, y: SPOTS[n.spot][1] / 100 - 0.2 };
      n.done = now;
      const kind = off < 0.1 ? 'perfect' : off < 0.24 ? 'good' : '';
      if (!kind) {
        n.el.classList.add('bored');
        u.miss(n.at > now ? 'Le interrumpes' : 'Tarde', at);
        return;
      }
      n.el.classList.add('told');
      gossip.textContent = said[u.rep() % said.length];
      gossip.classList.remove('new');
      void gossip.offsetWidth;
      gossip.classList.add('new');
      u.hit(kind, Object.assign(at, { text: `-${IC.Skills.CUT[kind]} min` }));
    }
    return {
      peek: () => ({ now, live }),
      down(p) {
        const open = live.filter((n) => !n.done);
        if (p.key || p.onPad) {
          if (open[0]) answer(open[0]);
          return;
        }
        const box = p.target && p.target.closest ? p.target.closest('.tn-nb') : null;
        const n = open.find((x) => x.el === box);
        if (n) answer(n);
      },
      frame(dt) {
        now += dt;
        if (now >= next) {
          if (live.filter((n) => !n.done).length < 3) spawn();
          next = now + Math.max(0.55, lerp(1.15, 0.75, u.level) - Math.min(0.25, u.rep() * 0.03)) * rand(0.85, 1.15);
        }
        live = live.filter((n) => {
          const left = n.at - now;
          if (!n.done && left < -0.24) {
            n.done = now;
            n.el.classList.add('bored');
            u.miss('Se va', { x: SPOTS[n.spot][0] / 100, y: SPOTS[n.spot][1] / 100 - 0.2 });
          }
          if (n.done && now - n.done > 0.45) {
            n.el.remove();
            return false;
          }
          if (!n.done) {
            n.ring.style.transform = `scale(${1 + Math.max(-0.12, left / close) * 1.5})`;
            n.el.classList.toggle('now', Math.abs(left) < 0.24);
          }
          return true;
        });
      },
    };
  }

  // =========================================================================
  // VOLANTE: mantener a un lado o a otro y no salirse de la línea
  // =========================================================================
  function volante(u) {
    const CAR = 292;
    const LANE = 74; // Media calzada
    const band = lerp(33, 24, u.level);
    const amp = lerp(0.85, 1.25, u.level);
    const TOP = -260;
    const LOW = 660;
    const f = [rand(150, 180), rand(88, 104), rand(0, 6), rand(0, 6)];
    // Al principio va recto, para situarse
    const bend = (s) => clamp(s / 260, 0, 1) * amp * (52 * Math.sin(s / f[0] + f[2]) + 27 * Math.sin(s / f[1] + f[3]));
    const xAt = (s) => 200 + bend(s);
    const tree = (i) => `<g class="tree"><circle r="${30 + (i % 3) * 8}" fill="#16241a" stroke="${INK}" stroke-width="5"/><circle cx="-8" cy="-9" r="${15 + (i % 3) * 4}" fill="#22382a"/><circle cx="9" cy="5" r="8" fill="#1b2e22"/></g>`;
    const q = canvas(u, `${DEFS}
      <rect x="-600" y="-400" width="1600" height="1300" fill="#131a14"/>
      <path class="road" fill="none" stroke="${INK}" stroke-width="${LANE * 2 + 18}" stroke-linejoin="round"/>
      <path class="road" fill="none" stroke="#c9c0ac" stroke-width="${LANE * 2 + 6}" stroke-linejoin="round"/>
      <path class="road" fill="none" stroke="#32323a" stroke-width="${LANE * 2 - 4}" stroke-linejoin="round"/>
      <path class="road lane" fill="none" stroke="#f0b440" stroke-opacity="0.24" stroke-width="${band * 2}" stroke-linejoin="round"/>
      <path class="road dash" fill="none" stroke="#efe6d2" stroke-width="5" stroke-dasharray="26 24"/>
      <g class="trees">${Array.from({ length: 12 }, (_, i) => tree(i)).join('')}</g>
      <g class="car">
        <path d="M-17 -40L-62 -260H-4L-6 -40zM17 -40L62 -260H4L6 -40z" fill="#ffe6a6" opacity="0.2"/>
        <ellipse cx="4" cy="6" rx="31" ry="49" fill="#000" opacity="0.5"/>
        <path d="M-22 -34c2 -12 42 -12 44 0l3 66c-2 12 -48 12 -50 0z" fill="#8d2f1d" stroke="${INK}" stroke-width="5"/>
        <path d="M-16 -14c8 -6 24 -6 32 0l-3 14h-26z" fill="#9fc3d4" stroke="${INK}" stroke-width="4"/><path d="M-14 26c8 4 20 4 28 0l-2 -10h-24z" fill="#5b7683" stroke="${INK}" stroke-width="4"/>
        <path d="M-15 -36h9M6 -36h9" stroke="#ffeeb8" stroke-width="7"/><path d="M-19 37h10M9 37h10" stroke="#e8402f" stroke-width="6"/><path d="M-14 2h28v12h-28z" fill="#a83c26"/>
      </g>`);
    const roads = u.el.querySelectorAll('.road');
    const lane = q('.lane');
    const dash = q('.dash');
    const car = q('.car');
    const trees = Array.from(u.el.querySelectorAll('.tree')).map((el, i) => ({ el, s: -300 + i * 78, side: i % 2 ? 1 : -1, off: rand(38, 90) }));
    let s = 0;
    let x = 200;
    let vx = 0;
    let steer = 0;
    let slow = 0;
    let fill = 0;
    let clean = true;
    const speed = () => lerp(195, 250, u.level) * (slow > 0 ? 0.45 : 1);

    return {
      peek: () => ({ dx: x - xAt(s), ahead: xAt(s + 26) - x, vx }),
      down(p) {
        steer = p.side;
      },
      up() {
        steer = 0;
      },
      frame(dt) {
        slow = Math.max(0, slow - dt);
        s += speed() * dt;
        vx += steer * 950 * dt;
        vx -= vx * (steer ? 1.6 : 6) * dt;
        vx = clamp(vx, -210, 210);
        x += vx * dt;
        const dx = x - xAt(s);
        const inside = Math.abs(dx) < band;
        if (dt > 0) {
          if (Math.abs(dx) > LANE - 8) {
            u.miss('¡A la hierba!', { x: x / 400, y: 0.5 });
            // El bordillo te devuelve a la calzada
            x = xAt(s) + Math.sign(dx) * (LANE - 30);
            vx = -Math.sign(dx) * 60;
            slow = 0.9;
            fill = 0;
            clean = false;
          } else if (inside) fill += dt;
          else clean = false;
          if (fill >= 1.35) {
            fill = 0;
            u.hit(clean ? 'perfect' : 'good', { x: x / 400, y: 0.48 });
            clean = true;
          }
        }
        let d = '';
        for (let y = LOW; y >= TOP; y -= 24) d += `${d ? 'L' : 'M'}${xAt(s + CAR - y).toFixed(1)} ${y}`;
        roads.forEach((el) => el.setAttribute('d', d));
        // Las rayas van pegadas al suelo
        dash.setAttribute('stroke-dashoffset', (((s + CAR - LOW) % 50) + 50) % 50);
        lane.setAttribute('stroke-opacity', inside ? 0.24 + (fill / 1.35) * 0.4 : 0.14);
        car.setAttribute('transform', `translate(${x} ${CAR}) rotate(${clamp(vx * 0.13, -26, 26)})`);
        trees.forEach((t) => {
          while (CAR - (t.s - s) > LOW + 60) t.s += 78 * trees.length;
          t.el.setAttribute('transform', `translate(${xAt(t.s) + t.side * (LANE + t.off)} ${CAR - (t.s - s)})`);
        });
      },
    };
  }

  // =========================================================================
  // MOTOR: pulsar cuando la llave pasa por la zona
  // =========================================================================
  function motor(u) {
    const C = 200;
    const R = 122;
    const at = (deg, r) => [C + Math.cos((deg * Math.PI) / 180) * r, C + Math.sin((deg * Math.PI) / 180) * r];
    const arc = (a, b, r) => {
      const [x1, y1] = at(a, r);
      const [x2, y2] = at(b, r);
      return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`;
    };
    const hex = (r) => Array.from({ length: 6 }, (_, i) => `${Math.cos((i * Math.PI) / 3) * r} ${Math.sin((i * Math.PI) / 3) * r}`).join('L');
    const bolts = Array.from({ length: u.total }, (_, i) => at(-90 + (i * 360) / u.total, 172));
    const q = canvas(u, `${DEFS}
      <radialGradient id="tn-plate" cx="0.38" cy="0.3" r="0.9"><stop offset="0" stop-color="#777a7b"/><stop offset="0.5" stop-color="#45474a"/><stop offset="1" stop-color="#1c1d1f"/></radialGradient>
      <path d="M-90 60h70v280h-70zM420 40h80v320h-80z" fill="url(#tn-iron)" stroke="${INK}" stroke-width="6"/>
      <path d="${Array.from({ length: 7 }, (_, i) => `M-90 ${92 + i * 36}h70M420 ${76 + i * 40}h80`).join('')}" stroke="${INK}" stroke-width="7"/>
      ${[['M-160 -30C20 -130 90 60 330 -60S560 -260 560 -260', '#6d2a1d', 36], ['M-160 470C60 330 170 540 300 430S560 470 560 470', '#2f4a58', 30], ['M40 -300C70 -160 -10 -60 60 40', '#8a6a2c', 20]].map(([d, c, w]) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w - 11}"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity="0.16" stroke-width="4" transform="translate(-3 -5)"/>`).join('')}
      <circle cx="200" cy="200" r="198" fill="url(#tn-plate)" stroke="${INK}" stroke-width="7"/><circle cx="200" cy="200" r="148" fill="none" stroke="${INK}" stroke-width="4" opacity="0.7"/>
      ${bolts.map(([x, y]) => `<g class="bolt" transform="translate(${x} ${y})"><path d="M${hex(15)}Z" fill="#5d5f61" stroke="${INK}" stroke-width="4"/><circle r="5" fill="#1b1b1c"/></g>`).join('')}
      <circle cx="200" cy="200" r="${R}" fill="none" stroke="#131211" stroke-width="32"/><circle cx="200" cy="200" r="${R}" fill="none" stroke="#2b2826" stroke-width="24"/>
      <path class="zone" fill="none" stroke="#5fb27f" stroke-width="24"/><path class="core" fill="none" stroke="#a6ffc4" stroke-width="24"/>
      <g class="wrench"><path d="M24 -13L148 -11c12 0 19 5 19 11s-7 11 -19 11L24 13z" fill="url(#tn-steel)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M52 0h84" stroke="#55585a" stroke-width="6"/>
        <path d="M34 -30c-20 -22 -58 -16 -68 8l22 4 4 36 -20 8c14 22 48 24 64 2z" fill="url(#tn-steel)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>
      <g class="nut"><path d="M${hex(33)}Z" fill="#c98b34" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle r="15" fill="#3a2a16" stroke="${INK}" stroke-width="4"/><path d="M-22 -12L-8 -25" stroke="#ffd58a" stroke-width="5" stroke-linecap="round"/></g>`);
    const zoneEl = q('.zone');
    const coreEl = q('.core');
    const wrench = q('.wrench');
    const nut = q('.nut');
    const dots = u.el.querySelectorAll('.bolt path');
    let a = -90;
    let dir = 1;
    let z = 0;
    let half = 24;
    let stun = 0;
    let nutA = 0;
    let nutTo = 0;
    const diff = (x, y) => ((((x - y) % 360) + 540) % 360) - 180;

    function next() {
      half = lerp(25, 15, u.level) * lerp(1, 0.86, u.rep() / u.total);
      // Lo bastante lejos para verla venir
      z = a + dir * rand(110, 250);
      zoneEl.setAttribute('d', arc(z - half, z + half, R));
      coreEl.setAttribute('d', arc(z - half * 0.36, z + half * 0.36, R));
      dots.forEach((el, i) => el.setAttribute('fill', i < u.rep() ? '#f0b440' : '#5d5f61'));
    }
    next();
    return {
      peek: () => ({ off: diff(a, z), half, stun }),
      down() {
        if (stun > 0) return;
        const off = Math.abs(diff(a, z));
        const [x, y] = at(z, R);
        const where = { x: x / 400, y: y / 400 };
        if (off > half) {
          stun = 0.5;
          u.miss('Se te va la llave', { x: 0.5, y: 0.5 });
          return;
        }
        nutTo += 60 * dir;
        dir = -dir;
        u.note(260, 50, 'square', 0.04);
        u.hit(off <= half * 0.36 ? 'perfect' : 'good', where);
        next();
      },
      frame(dt, t) {
        stun = Math.max(0, stun - dt);
        if (!stun) a += dir * dt * lerp(150, 235, u.level) * lerp(1, 1.25, u.rep() / u.total);
        nutA += (nutTo - nutA) * Math.min(1, dt * 14);
        wrench.setAttribute('transform', `translate(${C} ${C}) rotate(${a + (stun && !u.calm ? Math.sin(t * 60) * 5 : 0)})`);
        nut.setAttribute('transform', `translate(${C} ${C}) rotate(${nutA})`);
      },
    };
  }

  // =========================================================================
  // AJEDREZ: repetir el camino del caballo
  // =========================================================================
  function ajedrez(u) {
    const N = 5;
    const KNIGHT = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M15 54h32v-6c-2-4-2-8-2-14 0-15-7-25-20-27l-2-5-5 6c-6 4-9 10-12 18-1 4 1 8 5 8 3 0 5-3 8-3 4 0 6-1 8-3 0 8-10 11-12 20z" fill="#f1e7d2" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><circle cx="21" cy="18" r="2.200" fill="${INK}"/><path d="M30 12c7 5 9 13 9 24" fill="none" stroke="#a99c84" stroke-width="3" stroke-linecap="round"/><path d="M12 54h38" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></svg>`;
    const JUMPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
    const LENGTHS = [2, 3, 3, 4, 4];
    u.el.innerHTML = `<div class="tn-chess"><p class="tn-turn" aria-live="polite"></p><div class="tn-board">${Array.from({ length: N * N }, (_, i) => `<button data-sq="${i}" class="${i % 2 ? 'dark' : ''}" aria-label="Casilla ${'abcde'[i % N]}${N - Math.floor(i / N)}"></button>`).join('')}<span class="tn-knight">${KNIGHT}</span></div></div>`;
    const squares = u.el.querySelectorAll('[data-sq]');
    const knight = u.el.querySelector('.tn-knight');
    const turn = u.el.querySelector('.tn-turn');
    let from = 12;
    let path = [];
    let step = -1; // Por dónde va enseñando
    let wait = 0.7;
    let mine = false;
    let k = 0;
    let slips = 0;
    let think = 0;
    const pace = lerp(0.62, 0.42, u.level);

    function put(i) {
      knight.style.transform = `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`;
    }
    function mark(i, cls, ms) {
      squares[i].classList.add(cls);
      setTimeout(() => squares[i].classList.remove(cls), ms);
    }
    function plan() {
      const len = LENGTHS[Math.min(LENGTHS.length - 1, u.rep())] + (u.level > 0.5 ? 1 : 0);
      path = [];
      let cur = from;
      let prev = -1;
      for (let i = 0; i < len; i++) {
        const opts = JUMPS.map(([a, b]) => [(cur % N) + a, Math.floor(cur / N) + b]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x).filter((s) => s !== prev);
        prev = cur;
        cur = pick(opts);
        path.push(cur);
      }
    }
    function show() {
      mine = false;
      step = -1;
      wait = 0.75;
      put(from);
      turn.textContent = 'Fíjate';
      turn.className = 'tn-turn';
    }
    function tap(i) {
      if (!mine) return;
      if (i !== path[k]) {
        slips += 1;
        mark(i, 'bad', 420);
        u.miss('Por ahí no', { x: 0.5, y: 0.5 });
        show();
        return;
      }
      put(i);
      mark(i, 'good', 380);
      u.note(330 + k * 60, 110, 'triangle', 0.07);
      k += 1;
      if (k < path.length) return;
      mine = false;
      from = i;
      const quick = !slips && think < path.length * 1.25 + 0.6;
      slips = 0;
      u.hit(quick ? 'perfect' : 'good', { x: 0.5, y: 0.5 });
      plan();
      show();
      wait = 1;
    }
    u.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sq]');
      if (b && e.detail === 0) tap(Number(b.dataset.sq)); // Con el teclado; con el dedo ya ha entrado por down()
    });
    plan();
    show();
    return {
      peek: () => ({ mine, next: path[k] }),
      down(p) {
        const b = p.target && p.target.closest ? p.target.closest('[data-sq]') : null;
        if (b) tap(Number(b.dataset.sq));
      },
      frame(dt) {
        if (mine) {
          think += dt;
          return;
        }
        wait -= dt;
        if (wait > 0) return;
        step += 1;
        if (step < path.length) {
          put(path[step]);
          mark(path[step], 'lit', pace * 850);
          u.note(330 + step * 60, 110, 'triangle', 0.06);
          wait = pace;
          return;
        }
        put(from);
        mine = true;
        k = 0;
        think = 0;
        turn.textContent = 'Te toca';
        turn.className = 'tn-turn on';
      },
    };
  }

  // =========================================================================
  // LIBRETA: pulsar cuando se enciende el resultado bueno
  // =========================================================================
  function libreta(u) {
    const names = (u.state.phone.contacts || []).map((c) => IC.State.firstName(c.name)).filter((n) => !/^L[oa]s /.test(n)).concat(['Rubén', 'Nico', 'Carla']);
    const steps = lerp(0.72, 0.46, u.level);
    u.el.innerHTML = '<div class="tn-book"><ol class="tn-sums"></ol><div class="tn-options" aria-live="polite"></div></div>';
    const sums = u.el.querySelector('.tn-sums');
    const options = u.el.querySelector('.tn-options');
    const THINK = 1.2; // Segundos que cuesta echar la cuenta
    let right = 0;
    let list = [];
    let i = 0;
    let clock = 0;
    let age = 0; // Lo que llevas con esta cuenta
    let clean = true; // Sin fallar y sin dejar pasar el bueno
    let rest = 0;
    let row = null;

    // La cuenta, lo que da y a qué distancia caen los resultados malos que cuelan
    function sum() {
      const hard = u.level > 0.4 || u.rep() > 3;
      const a = pick(names);
      const b = pick(names.filter((n) => n !== a)) || 'Nico';
      const kind = int(0, 3);
      if (kind === 0) {
        const g = int(2, hard ? 9 : 6);
        const p = int(5, hard ? 12 : 10);
        return [`${a}: ${g} g a ${IC.State.dots(p)} €`, g * p, [p, g, 2 * p, 2 * g, 3 * p, 10, p + 1, g + 1]];
      }
      if (kind === 1) {
        const x = int(4, hard ? 14 : 9) * 10;
        const y = hard ? int(11, x - 15) : int(1, x / 10 - 2) * 10;
        return [`${a} debe ${IC.State.dots(x)} € y da ${IC.State.dots(y)} €`, x - y, hard ? [1, 2, 9, 10, 11, 20] : [10, 20, 30, 40]];
      }
      if (kind === 2) {
        const x = hard ? int(16, 78) : int(2, 8) * 5;
        const y = hard ? int(13, 59) : int(2, 8) * 5;
        return [`${a} pone ${IC.State.dots(x)} € y ${b} ${IC.State.dots(y)} €`, x + y, hard ? [1, 2, 9, 10, 11, 20] : [5, 10, 15, 20]];
      }
      const x = hard ? int(24, 95) : int(5, 12) * 10;
      return [`La mitad de ${IC.State.dots(x % 2 ? x + 1 : x)} €`, Math.ceil(x / 2), hard ? [1, 2, 4, 5, 10, 11] : [5, 10, 15, 20]];
    }

    // Unas veces hay más resultados por debajo y otras por encima: si no, bastaría con ir al del medio
    function decoys(value, gaps) {
      const all = shuffle(Array.from(new Set(gaps)));
      const under = all.filter((d) => d < value).slice(0, int(0, 4));
      const over = all.filter((d) => !under.includes(d)).slice(0, 4 - under.length);
      return under.map((d) => value - d).concat(over.map((d) => value + d));
    }

    function next() {
      const [text, value, gaps] = sum();
      right = value;
      list = shuffle(decoys(value, gaps).concat(value));
      row = document.createElement('li');
      row.innerHTML = `<span>${esc(text).replace(/(\d) (€|g)/g, '$1\u00a0$2')}</span><b>=</b><em></em>`;
      sums.append(row);
      while (sums.children.length > 4) sums.firstElementChild.remove();
      options.innerHTML = list.map((n) => `<span>${IC.State.dots(n)} €</span>`).join('');
      // La luz empieza en cualquiera: si saliese siempre a la misma distancia del bueno, bastaría con contar
      i = int(0, list.length - 1);
      age = 0;
      clean = true;
      clock = -0.35;
      light();
    }
    function light() {
      Array.from(options.children).forEach((el, n) => el.classList.toggle('on', n === i));
    }
    next();
    return {
      peek: () => ({ on: list[i] === right, rest, clock }),
      down() {
        if (rest > 0) return;
        const at = { x: (i + 0.5) / list.length, y: 0.62 };
        if (list[i] !== right) {
          options.children[i].classList.add('bad');
          clean = false;
          rest = 0.45;
          u.miss('No cuadra', at);
          return;
        }
        row.querySelector('em').textContent = `${IC.State.dots(right)} €`;
        row.classList.add('ok');
        options.children[i].classList.add('good');
        rest = 0.55;
        u.hit(clean ? 'perfect' : 'good', at);
      },
      frame(dt) {
        if (rest > 0) {
          rest -= dt;
          if (rest > 0) return;
          const bad = options.querySelector('.bad');
          if (bad) bad.classList.remove('bad');
          else return next();
        }
        age += dt;
        clock += dt;
        if (clock < steps) return;
        clock = 0;
        if (list[i] === right && age - steps > THINK) clean = false; // Se ha apagado y te había dado tiempo
        i = (i + 1) % list.length;
        u.note(300, 40, 'triangle', 0.03);
        light();
      },
    };
  }

  // =========================================================================
  // LATAS: mantener para que se calme la mira, soltar encima de la lata
  // =========================================================================
  function latas(u) {
    const SPOTS = [62, 131, 200, 269, 338];
    const Y = 214;
    const WILD = 64; // Lo que baila la mira sin apuntar
    const FINE = lerp(17, 8, u.level); // Y apuntando bien
    const tins = [['#c9822a', '#f3c56a'], ['#9a3318', '#e9ddc0'], ['#3d6a4a', '#f3c56a'], ['#c9822a', '#e9ddc0'], ['#5a4a72', '#f3c56a']];
    const tin = ([body, band]) => `<g class="tin"><path d="M-21 -30h42v58c0 7 -42 7 -42 0z" fill="${body}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M-19 -12h38v22c-8 4 -30 4 -38 0z" fill="${band}"/><circle cy="-1" r="7.500" fill="#e8892f" stroke="${INK}" stroke-width="2.500"/><path d="M1 -9c2 -4 6 -5 9 -4c-1 4 -4 6 -9 4z" fill="#3d6a4a" stroke="${INK}" stroke-width="1.800"/>
      <path d="M-15 -25v47" stroke="#fff" stroke-width="4" opacity="0.28"/><ellipse cy="-30" rx="21" ry="6.500" fill="#d5d0c4" stroke="${INK}" stroke-width="4"/></g>`;
    const q = canvas(u, `
      <path d="M-600 246h1600v26h-1600z" fill="#6d4a2c" stroke="${INK}" stroke-width="6"/><path d="M-600 254h1600" stroke="#9a6d42" stroke-width="4"/>
      ${[-160, 20, 190, 372, 550].map((x) => `<path d="M${x} 272h24l-3 330h-18z" fill="#4c321d" stroke="${INK}" stroke-width="6"/>`).join('')}
      <g class="row">${tins.map((c, i) => `<g transform="translate(${SPOTS[i]} ${Y})">${tin(c)}</g>`).join('')}</g>
      <g class="sight"><circle r="34" fill="none" stroke="${INK}" stroke-width="9"/><circle class="ring" r="34" fill="none" stroke="#f0b440" stroke-width="4.500"/>
        <path d="M-48 0h30M18 0h30M0 -48v30M0 18v30" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M-48 0h30M18 0h30M0 -48v30M0 18v30" stroke="#fff3da" stroke-width="3.500" stroke-linecap="round"/><circle r="4" fill="#e8402f"/></g>`);
    const sight = q('.sight');
    const ring = q('.ring');
    const row = Array.from(u.el.querySelectorAll('.tin')).map((el) => ({ el, up: true, t: 0, dir: 1 }));
    let at = u.rep() % 5;
    row.forEach((c, i) => i < at && ((c.up = false), (c.t = 9)));
    let time = rand(0, 6);
    let held = false;
    let hold = 0;
    let amp = WILD;
    let cx = 200;
    let x = 200;
    let y = 150;
    const off = () => Math.hypot(x - SPOTS[at], y - Y);

    return {
      peek: () => ({ off: off(), held, hold }),
      down() {
        held = true;
        hold = 0;
      },
      up() {
        if (!held) return;
        held = false;
        const d = off();
        const where = { x: x / 400, y: y / 400 - 0.16 };
        if (hold < 0.2) return u.miss('Sin apuntar', where);
        u.note(90, 130, 'square', 0.07);
        if (d > 22) return u.miss(pick(['A la valla', 'Al río', 'Casi']), where);
        Object.assign(row[at], { up: false, t: 0, dir: x < SPOTS[at] ? 1 : -1 });
        at = (at + 1) % 5;
        u.hit(d < 8.5 ? 'perfect' : 'good', where);
      },
      frame(dt) {
        time += dt;
        if (held) hold += dt;
        // Se calma en un segundo, aguanta otro y luego empieza a temblar
        const want = !held ? WILD : hold < 2.2 ? FINE : FINE + (hold - 2.2) * 30;
        amp += (Math.min(WILD, want) - amp) * Math.min(1, dt * (held ? 4 : 6));
        cx += (SPOTS[at] - cx) * Math.min(1, dt * 6);
        x = cx + (amp * (Math.sin(time * 2.3) + 0.45 * Math.sin(time * 5.3))) / 1.45;
        y = Y + (amp * 0.85 * (Math.cos(time * 1.7) + 0.4 * Math.sin(time * 4.1))) / 1.4;
        sight.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        ring.setAttribute('stroke', off() < 22 && hold > 0.2 && held ? '#8ff0b2' : '#f0b440');
        // Al caer la última, se vuelven a poner todas
        if (at === 0 && !row[4].up && row[4].t > 0.7) row.forEach((c) => ((c.up = true), (c.t = 0)));
        row.forEach((c) => {
          if (!c.up) c.t += dt;
          c.el.setAttribute('transform', c.up ? '' : `translate(${(c.dir * 130 * c.t).toFixed(1)} ${(-210 * c.t + 620 * c.t * c.t).toFixed(1)}) rotate(${(c.dir * 420 * c.t).toFixed(1)})`);
        });
      },
    };
  }

  // =========================================================================
  // PULSO: mantener para coger aire, soltar en la franja
  // =========================================================================
  function pulso(u) {
    const LOW = 62;
    const HIGH = 172;
    const half = lerp(0.085, 0.05, u.level);
    let c = 0.75;
    let v = 0;
    let way = 'rest'; // rest | in | out
    let speed = 0.5;
    let time = 0;
    const rOf = (n) => LOW + (HIGH - LOW) * n;
    const q = canvas(u, `
      <circle class="band" cx="200" cy="200" fill="none" stroke="#6fc48d" stroke-opacity="0.5"/>
      <circle class="air" cx="200" cy="200" fill="#f0b440" fill-opacity="0.16" stroke="#f0b440" stroke-width="7"/>
      <g class="hand"><path d="M-460 34c150 -8 300 -20 390 -26c30 -2 62 -12 92 -10c12 1 11 14 0 15l-28 4l62 -2c13 0 13 15 0 16l-52 6l44 2c12 1 11 14 -1 15l-54 4c-40 10 -90 14 -130 14c-110 8 -220 20 -323 34z" fill="#c0855a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <path d="M-460 28c90 -5 170 -12 236 -18l4 64c-80 8 -160 18 -240 30z" fill="#3c4a5a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <g class="coin"><ellipse cx="-34" cy="2" rx="25" ry="8" fill="#a8751c" stroke="${INK}" stroke-width="4"/><ellipse cx="-34" cy="-3" rx="25" ry="8" fill="#ffcf6b" stroke="${INK}" stroke-width="4"/></g></g>`);
    const band = q('.band');
    const air = q('.air');
    const hand = q('.hand');
    const coin = q('.coin');
    function next() {
      c = rand(0.62, 0.93 - half);
      speed = lerp(0.42, 0.62, u.level) * rand(0.88, 1.15);
      band.setAttribute('r', rOf(c));
      band.setAttribute('stroke-width', (HIGH - LOW) * half * 2);
    }
    next();
    return {
      peek: () => ({ v, c, way }),
      down() {
        if (way === 'rest') way = 'in';
      },
      up() {
        if (way !== 'in') return;
        const d = Math.abs(v - c);
        way = 'out';
        if (d < half * 0.45) u.hit('perfect', { y: 0.2 });
        else if (d < half * 1.15) u.hit('good', { y: 0.2 });
        else u.miss(v < c ? 'Poco aire' : 'Demasiado', { y: 0.2 });
      },
      frame(dt) {
        time += dt;
        if (way === 'in') {
          v += speed * dt;
          if (v >= 1.02) {
            way = 'out';
            u.miss('Demasiado', { y: 0.2 });
          }
        } else if (way === 'out') {
          v -= 0.95 * dt;
          if (v <= 0) {
            v = 0;
            way = 'rest';
            next();
          }
        }
        air.setAttribute('r', rOf(v));
        // Con aire dentro, la mano se queda quieta
        const shake = way === 'in' ? 2.2 * (1 - v) : way === 'out' ? 1.2 : 3;
        hand.setAttribute('transform', `translate(${212 + Math.sin(time * 21) * shake * 0.6} ${184 + Math.sin(time * 27) * shake - v * 8})`);
        coin.setAttribute('transform', `translate(0 ${-Math.abs(Math.sin(time * 27)) * shake * 0.7})`);
      },
    };
  }

  IC.TrainGames = { latas, pulso, pesas, flexiones, canas, vecinos, volante, motor, ajedrez, libreta };
})(window);
