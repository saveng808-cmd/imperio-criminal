// Imperio Criminal — ui/hud.js
// El marcador. Arriba, el cielo de la ciudad a la hora que es, con tu cara, el respeto, el dinero, la energía, el calor y
// el reloj. Abajo, la balda con la mochila, el mapa y el móvil. Los dibujos están en assets/hud y los estilos, en hud.css.
// Los números van pintados: el texto de verdad sigue en la página, escondido, para los lectores de pantalla.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const el = (id) => document.getElementById(id);
  const dots = (n) => IC.State.dots(n);
  const icon = (name, cls) => `<i class="hd-i i-${name}${cls ? ` ${cls}` : ''}" aria-hidden="true"></i>`;

  // =========================================================================
  // NÚMEROS PINTADOS. El orden y el ancho de cada uno son los de assets/hud/cifras.webp
  // =========================================================================
  const CHARS = '0123456789:.€%-+';
  const WIDE = [42, 31, 42, 41, 43, 42, 42, 39, 42, 42, 20, 18, 42, 53, 32, 38];
  const TONE = { crema: 0, verde: 1, rojo: 2 };
  const drawn = (text) =>
    Array.from(text, (ch) => CHARS.indexOf(ch))
      .filter((i) => i >= 0)
      .map((i) => `<i style="--c:${i};--w:${WIDE[i]}"></i>`)
      .join('');

  function write(id, text) {
    const node = el(id);
    if (node.textContent !== text) node.textContent = text;
    return node;
  }
  // El número pintado va justo detrás de su texto
  function num(id, text, tone) {
    const box = write(id, text).nextElementSibling;
    const key = `${text}|${tone || ''}`;
    if (box.dataset.v === key) return;
    box.dataset.v = key;
    box.style.setProperty('--tone', TONE[tone] || 0);
    box.style.setProperty('--n', Math.max(1, text.length));
    box.innerHTML = drawn(text);
  }

  // =========================================================================
  // EL CIELO
  // =========================================================================
  // Hora, color de arriba, color de abajo, luz en los edificios, ventanas encendidas, estrellas y nubes
  const SKY = [
    [0, '#070b1c', '#1d2646', 0.42, 1, 1, 0.1],
    [4.5, '#0b1128', '#262f50', 0.42, 0.72, 0.9, 0.12],
    [6, '#27375c', '#a06a62', 0.62, 0.5, 0.35, 0.3],
    [7.5, '#486a8c', '#dda97e', 0.9, 0.12, 0, 0.5],
    [10, '#477c9c', '#a9bfbd', 1.04, 0, 0, 0.62],
    [15.5, '#4a7896', '#b4bfae', 1.04, 0, 0, 0.62],
    [18, '#46618a', '#d5ab7c', 0.96, 0.05, 0, 0.6],
    [20, '#363b6a', '#e4813f', 0.76, 0.5, 0.08, 0.45],
    [21, '#1c2246', '#9a5250', 0.54, 0.9, 0.5, 0.24],
    [22.2, '#0c1228', '#2a3254', 0.42, 1, 0.9, 0.14],
    [24, '#070b1c', '#1d2646', 0.42, 1, 1, 0.1],
  ];
  const DAWN = 6.5;
  const DUSK = 20.5;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const blend = (a, b, t) => a + (b - a) * t;
  const shade = (a, b, t) => `rgb(${rgb(a).map((n, i) => Math.round(blend(n, rgb(b)[i], t))).join(',')})`;

  function skyAt(hour) {
    const i = Math.max(1, SKY.findIndex((k) => k[0] > hour));
    const [a, b] = [SKY[i - 1], SKY[i]];
    const t = (hour - a[0]) / (b[0] - a[0]);
    const [light, lit, stars, clouds] = [3, 4, 5, 6].map((k) => Number(blend(a[k], b[k], t).toFixed(3)));
    return { top: shade(a[1], b[1], t), low: shade(a[2], b[2], t), light, lit, stars, clouds };
  }
  // El sol y la luna salen por la izquierda del reloj, suben y se ponen por la derecha
  function orbAt(hour) {
    const day = hour >= DAWN && hour < DUSK;
    const t = day ? (hour - DAWN) / (DUSK - DAWN) : ((hour + 24 - DUSK) % 24) / (24 - DUSK + DAWN);
    return { day, x: Math.round(6 + t * 88), y: Math.round(78 - Math.sin(Math.PI * t) * 60) };
  }

  let sky = '';
  function paintSky(state) {
    const v = Math.floor(state.worldMinutes || 570);
    const hour = (v % 1440) / 60;
    const fest = IC.Fest.on(state, v);
    const id = fest ? fest.id : '';
    const key = `${v}|${id}`;
    if (key === sky) return;
    sky = key;
    const s = skyAt(hour);
    const box = el('hd-sky');
    box.dataset.fest = id;
    box.style.background = `linear-gradient(${s.top}, ${s.low} 88%)`;
    box.style.setProperty('--light', s.light);
    box.style.setProperty('--lit', id === 'apagon' ? 0 : s.lit);
    box.style.setProperty('--stars', id === 'lluvia' ? 0 : s.stars);
    box.style.setProperty('--clouds', id === 'lluvia' ? 0.75 : id === 'calor' ? 0 : s.clouds);
    const o = orbAt(hour);
    const orb = el('hd-orb');
    orb.className = `hd-i hd-orb i-${o.day ? 'sol' : 'luna'}`;
    orb.style.left = `${o.x}%`;
    orb.style.top = `${o.y}%`;
  }

  // =========================================================================
  // LO QUE CAMBIA, FLOTANDO: +50 €, −8 de energía…
  // =========================================================================
  const sign = (n) => (n > 0 ? '+' : '−');
  const POPS = {
    cash: { at: 'hud-cash', min: 1, text: (d) => `${sign(d)}${dots(Math.abs(d))} €`, good: (d) => d > 0 },
    respect: { at: 'hud-respect', min: 1, text: (d) => `${sign(d)}${Math.abs(d)}`, good: (d) => d > 0 },
    energy: { at: 'hud-energy', min: 2, text: (d) => `${sign(d)}${Math.abs(d)}`, good: (d) => d > 0 },
    heat: { at: 'hud-heat', min: 3, text: (d) => `${sign(d)}${Math.abs(d)} %`, good: (d) => d < 0 },
  };
  let before = null;
  function pops(state) {
    const now = {
      key: `${(state.meta && state.meta.id) || ''}|${IC.Coop.isGuest()}`,
      cash: Math.floor(state.cash),
      respect: Math.round(state.respect),
      energy: Math.round(state.energy),
      heat: Math.round(state.heat),
    };
    if (before && before.key === now.key)
      Object.keys(POPS).forEach((k) => {
        const d = now[k] - before[k];
        if (Math.abs(d) >= POPS[k].min) pop(POPS[k], d);
      });
    before = now;
  }
  function pop(p, d) {
    const box = el(p.at);
    const old = box.querySelector('.hd-pop');
    if (old) old.remove();
    const tag = document.createElement('span');
    tag.className = `hd-pop ${p.good(d) ? 'good' : 'bad'}`;
    tag.setAttribute('aria-hidden', 'true');
    tag.textContent = p.text(d);
    tag.addEventListener('animationend', () => tag.remove());
    box.append(tag);
  }

  // =========================================================================
  // TU GENTE, TU DINERO Y TU CUERPO
  // =========================================================================
  // El siguiente rango y cuánto te falta. Desde cierta era tienes, como poco, el rango de esa era
  function rank(state) {
    const all = IC.Catalog.RANKS;
    const title = IC.State.getPlayerRank(state.respect, state.era);
    const i = all.findIndex((r) => r.title === title);
    const next = all[i + 1] || null;
    const from = Math.min(all[i].minRespect, state.respect);
    return { title, next, part: next ? IC.State.clamp((state.respect - from) / (next.minRespect - from), 0, 1) : 1 };
  }
  function fame(m) {
    const n = Math.round(m);
    if (n >= 40) return `Código firme (+${n})`;
    if (n >= 10) return `Código (+${n})`;
    if (n <= -40) return `Sin piedad (${n})`;
    if (n <= -10) return `Crueldad (${n})`;
    return `Neutral (${n})`;
  }
  function me(state) {
    const r = rank(state);
    write('cartel-name-title', state.era === 0 ? 'Imperio Criminal' : state.cartelName);
    IC.Paint.into(el('boss-avatar'), IC.FaceUI.mine(state, 84));
    write('era-badge', `Era ${['I', 'II', 'III', 'IV'][state.era] || 'I'}`);
    write('player-rank-badge', r.title);
    num('res-respect', String(Math.round(state.respect)));
    el('hd-ring-fill').style.strokeDasharray = `${(r.part * 100).toFixed(1)} 100`;
    el('bar-respect').style.width = `${(r.part * 100).toFixed(1)}%`;
    write('res-respect-next', r.next ? `de ${dots(r.next.minRespect)}` : '');
  }

  function gauges(state, ts) {
    const energy = Math.round(state.energy);
    const heat = Math.round(state.heat);
    num('res-cash', `${dots(Math.floor(state.cash))}€`, 'verde');
    num('res-energy', String(energy), energy < 20 ? 'rojo' : '');
    el('bar-energy').style.width = `${energy}%`;
    el('hud-energy').classList.toggle('low', energy < 20);
    write('res-energy-timer', energy >= 100 ? '' : `+1 en ${IC.View.util.formatDuration(Math.max(1, 180 - ((ts - state.lastEnergyTs) % 180)))}`);
    num('res-heat', `${heat}%`, heat >= 75 ? 'rojo' : '');
    el('bar-heat').style.width = `${heat}%`;
    el('hud-heat').classList.toggle('critical', heat >= 75);
    el('hd-siren').className = `hd-i i-${heat >= 35 ? 'sirena_on' : 'sirena'}`;
    write('res-heat-rate', heat > 0 ? `−${IC.State.getHourlyHeatReduction(state, ts)} %/h` : '');
    write('res-moral-label', fame(state.moral));
    el('bar-moral').style.left = `${(state.moral + 100) / 2}%`;
  }

  // =========================================================================
  // EL RELOJ
  // =========================================================================
  function clock(state) {
    const v = Math.floor(state.worldMinutes || 570);
    const hm = IC.State.formatVirtualHM(v);
    const phase = IC.State.getDayPhase(v);
    const scale = typeof state.timeScale === 'number' ? state.timeScale : 1;
    const guest = IC.Coop.isGuest();
    document.body.classList.toggle('time-paused', scale === 0);
    document.querySelectorAll('#time-controls button').forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === scale));
      b.disabled = guest; // En cooperativo el tiempo lo lleva quien ha creado la partida
    });
    num('hud-virtual-clock', hm, scale === 0 ? 'rojo' : '');
    write('hud-virtual-day', `Día ${IC.State.getVirtualDay(v)} · ${scale === 0 ? 'En pausa' : phase.name}`);
    el('hud-clock-pill').title = `${phase.name}: ${phase.desc}`;
    document.querySelectorAll('.js-clock').forEach((node) => {
      node.textContent = hm;
    });
  }

  // =========================================================================
  // LA BALDA: mochila (o almacén), mapa y móvil
  // =========================================================================
  // La mochila vacía, a medias o a reventar. Con local propio, las cajas del almacén
  function bagLook(state) {
    const { used, total } = IC.Stash.room(state);
    return state.era > 0 ? 'cajas' : used === 0 ? 'mochila_0' : used >= total * 0.8 ? 'mochila_2' : 'mochila_1';
  }
  function dock(state) {
    const store = state.era > 0;
    const grams = IC.State.formatWeight(IC.State.getTotalBackpackUnits(state));
    const space = IC.Stash.room(state);
    const used = space.used;
    const all = space.total;
    write('res-stock', grams);
    write('res-backpack-slots', `${used}/${all}${space.over ? `+${space.over}` : ''}`);
    el('hd-bag').className = `hd-i i-${bagLook(state)}`;
    const bag = el('btn-open-backpack');
    bag.title = `${store ? 'El almacén' : 'Tu alijo'}: ${grams}, ${space.text}`;
    bag.classList.toggle('store', store);
    bag.classList.toggle('full', used >= all);

    // Cuántas quedadas tienes por delante, y un toque de atención mientras no sabes que existe
    const meets = state.phone.messages.filter((m) => m.kind === 'client_order' && m.status === 'accepted').length;
    const badge = el('map-badge');
    write('map-badge', String(meets));
    badge.classList.toggle('hidden', meets === 0);
    el('btn-open-map').classList.toggle('call', state.tutorialStep === 0 && state.street.location !== 'trastero' && !state.street.travelingTo);
  }

  // =========================================================================
  // QUÉ ES CADA COSA: se toca y lo cuenta
  // =========================================================================
  const HOT = [
    [75, 'Van a por ti.'],
    [50, 'Te están buscando.'],
    [25, 'Empiezan a preguntar por ti.'],
    [0, 'La policía casi no sabe quién eres.'],
  ];
  const TIPS = {
    dinero(state) {
      const home = Math.floor((state.street && state.street.mattressCash) || 0);
      return {
        icon: 'fajo',
        title: `${dots(Math.floor(state.cash))} € en mano`,
        text: `${home > 0 ? `Escondidos tienes otros ${dots(home)} €. ` : ''}En una redada se pierde parte de lo que llevas. Lo que está bajo el colchón se salva.`,
      };
    },
    energia: (state) => ({
      icon: 'rayo',
      title: `${Math.round(state.energy)} de energía`,
      text: 'Se gasta al moverte, entrenar y trabajar. Vuelve sola, un punto cada 3 minutos. Descansar da más y dormir la llena.',
    }),
    calor(state) {
      const heat = Math.round(state.heat);
      return {
        icon: heat >= 35 ? 'sirena_on' : 'sirena',
        title: `Calor policial: ${heat} %`,
        text: `${HOT.find(([n]) => heat >= n)[1]} Baja un ${IC.State.getHourlyHeatReduction(state)} % cada hora. Al 100 % hay redada y pierdes hasta el 40 % del dinero.`,
      };
    },
    respeto(state) {
      const r = rank(state);
      return {
        icon: 'corona',
        title: `${dots(Math.round(state.respect))} de respeto`,
        text: `${r.next ? `Te faltan ${dots(Math.max(0, r.next.minRespect - Math.round(state.respect)))} para ser «${r.next.title}».` : 'Más arriba no hay nadie.'} Tu fama: ${fame(state.moral)}.`,
      };
    },
    fama: (state) => ({
      icon: 'sombrero',
      title: `Tu fama: ${fame(state.moral)}`,
      text: 'A la izquierda, la crueldad. A la derecha, el código de la calle. Se mueve con lo que decides y la gente lo tiene en cuenta.',
    }),
  };
  let open = '';
  function paintTip(state) {
    const box = el('hd-tip');
    box.classList.toggle('hidden', !open);
    if (!open) return;
    const t = TIPS[open](state);
    IC.Paint.into(box, `${icon(t.icon)}<div><strong>${t.title}</strong><p>${t.text}</p></div>`, true);
  }
  function tip(state, id, btn) {
    open = open === id ? '' : id;
    paintTip(state);
    if (!open || !btn) return;
    // Debajo de lo que has tocado, sin salirse de la barra
    const box = el('hd-tip');
    const bar = el('topbar').getBoundingClientRect();
    const at = btn.getBoundingClientRect().left - bar.left;
    box.style.left = `${Math.round(Math.max(8, Math.min(at, bar.width - box.offsetWidth - 8)))}px`;
  }
  function closeTip() {
    if (!open) return false;
    open = '';
    el('hd-tip').classList.add('hidden');
    return true;
  }
  document.addEventListener('click', (e) => {
    if (open && !e.target.closest('[data-action="hud-tip"]')) closeTip();
  });

  function render(state, now) {
    const ts = now || IC.State.nowSec();
    me(state);
    gauges(state, ts);
    clock(state);
    paintSky(state);
    dock(state);
    pops(state);
    if (open) paintTip(state);
  }

  IC.HudUI = { render, tip, closeTip, icon, drawn, skyAt, orbAt, fame, bagLook };
})(window);
