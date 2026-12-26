// Imperio Criminal — ui/fresh.js
// La versión del juego: mira si en la web hay una más nueva, avisa y la pone sin que pierdas nada (guarda, recarga y te deja
// donde estabas). En cooperativo, dice quién va por detrás. Y las novedades, que se escriben en data/news.js. Estilos, en fresh.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const LOOK_MS = 10 * 60 * 1000; // Cada cuánto se mira si hay una versión nueva
  const AGAIN_MS = 3 * 60 * 1000; // Al volver a la pestaña, si hace más de esto que no se mira
  const BACK_MS = 2 * 60 * 1000; // Lo que vale el recado de a dónde volver
  const BACK_KEY = 'ic_volver';
  const SEEN_KEY = 'ic_novedades';
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const TURN = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.500A8 8 0 0 0 6 6.500L4 8.500M4 4v4.500h4.500M4 12.500a8 8 0 0 0 14 5l2-2M20 20v-4.500h-4.500"/></svg>';

  // Al publicar, cada archivo lleva detrás cuándo: «fresh.js?v=202612261747». La copia del ordenador de casa no lleva nada
  const STAMP = /\.js\?v=(\d{12})/;
  const own = ((document.currentScript && document.currentScript.src.match(STAMP)) || [])[1] || '';

  let app = null; // { inGame, save, where, toast }
  let next = ''; // La versión nueva que hay en la web, si la hay
  let looking = null;
  let lookedAt = 0;
  let updating = false;
  let win = ''; // Qué ventana está abierta: 'ask' (¿actualizas?) | 'news'
  let marks = 0; // Cuántas novedades salen marcadas como nuevas mientras la tienes abierta
  const told = new Set(); // A quién se ha dicho ya que va por detrás

  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (id) => document.getElementById(id);
  const box = () => el('modal-fresh');
  const page = () => location.href.split('#')[0];
  const dayName = (ymd) => `${Number(ymd.slice(6, 8))} de ${MONTHS[Number(ymd.slice(4, 6)) - 1]}`;
  const when = (v) => `${dayName(v)}, ${v.slice(8, 10)}:${v.slice(10, 12)}`;

  // --- ¿HAY UNA MÁS NUEVA? ---
  function look() {
    if (!own || updating) return Promise.resolve(next);
    if (looking) return looking;
    lookedAt = Date.now();
    looking = fetch(page(), { cache: 'no-cache' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((html) => {
        const v = stampOf(html);
        if (v > own && v !== next) {
          next = v;
          found();
        }
      })
      .catch(() => {}) // Sin conexión no hay nada que mirar
      .then(() => {
        looking = null;
        return next;
      });
    return looking;
  }

  function found() {
    repaint();
    if (app.inGame()) IC.Phone.notifyGame('fresh-ask', TURN, 'Hay una versión nueva', 'Toca para ponerla. Vuelves a esta misma partida.');
  }

  function repaint() {
    el('btn-open-tools').classList.toggle('fr-dot', !!next);
    IC.Menu.refresh();
    tools();
    refresh();
  }

  const stampOf = (html) => (html.match(STAMP) || [])[1] || '';

  // Primero se baja la versión nueva: si no hay conexión, no se recarga nada. En la app de Android, sin conexión llega la
  // página que tiene guardada, así que también se mira que de verdad sea otra
  function update() {
    if (updating || !next) return;
    updating = true;
    repaint();
    fetch(page(), { cache: 'reload' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((html) => {
        if (stampOf(html) <= own) throw new Error('la misma');
        if (!app.save()) {
          stop('No se ha podido guardar la partida: el navegador no tiene espacio.');
          return;
        }
        const back = app.where();
        if (back) sessionStorage.setItem(BACK_KEY, JSON.stringify(Object.assign({ at: Date.now(), from: own }, back)));
        location.reload();
      })
      .catch(() => stop('Ahora no hay conexión. Prueba otra vez en un momento.'));
  }
  function stop(why) {
    updating = false;
    repaint();
    app.toast(why, 'error');
  }

  // Recién actualizado: a dónde hay que volver. El recado solo vale una vez
  function takeBack() {
    let back = null;
    try {
      back = JSON.parse(sessionStorage.getItem(BACK_KEY));
      sessionStorage.removeItem(BACK_KEY);
    } catch (_) {
      return null;
    }
    return back && Date.now() - back.at < BACK_MS ? back : null;
  }

  // --- EN COOPERATIVO ---
  // La versión de otro jugador al lado de la tuya: 'them' si va por detrás, 'me' si vas tú, '' si es la misma o no se sabe
  function compare(v) {
    if (!own || v === '') return '';
    if (v === undefined || v === null) return 'them'; // Las de antes no decían cuál eran
    if (!/^\d{12}$/.test(v) || v === own) return '';
    return v > own ? 'me' : 'them';
  }

  // name: el invitado que va por detrás (vacío si es quien ha abierto la partida)
  function met(who, how, name) {
    if (!how || told.has(who + how)) return;
    told.add(who + how);
    if (how === 'them') app.toast(name ? `${name} tiene el juego sin actualizar. Que lo cierre y lo vuelva a abrir.` : 'Quien ha abierto la partida tiene el juego sin actualizar. Lo nuevo no os funcionará hasta que lo cierre y lo vuelva a abrir.', 'info');
    else look().then((v) => v || app.toast('Tu juego no está al día. En unos minutos te saldrá el botón para actualizarlo.', 'info'));
  }

  // --- NOVEDADES ---
  const news = () => IC.News || [];
  function unseen() {
    let seen = null;
    try {
      seen = localStorage.getItem(SEEN_KEY);
    } catch (_) {
      return 0;
    }
    if (!seen) return IC.State.listSaves().length ? 1 : 0; // A quien acaba de llegar, todo le es nuevo
    const i = news().findIndex((n) => n.id === seen);
    return i < 0 ? news().length : i;
  }

  function item(n, i) {
    const tag = n.coop ? 'Cooperativo' : n.era ? `Desde la ${IC.Catalog.ERAS[n.era].name.split(' · ')[0]}` : '';
    return `
      <article class="fr-item" data-key="${n.id}">
        <h3>${esc(n.title)}${i < marks ? ' <b class="fr-new">Nuevo</b>' : ''}</h3>
        ${tag ? `<p class="fr-tag">${tag}</p>` : ''}
        ${n.lines.map((l) => `<p>${esc(l)}</p>`).join('')}
      </article>`;
  }

  function newsHtml() {
    const days = [];
    news().forEach((n, i) => {
      const day = n.day.replace(/-/g, '');
      const last = days[days.length - 1];
      if (last && last.day === day) last.html += item(n, i);
      else days.push({ day, html: item(n, i) });
    });
    return `
      <header class="fr-head">
        <h2 id="fr-title">Novedades</h2>
        <button class="fr-x" data-fresh="close" aria-label="Cerrar">✕</button>
      </header>
      <p class="fr-line"><span>Lo que ha ido cambiando</span><span>${own ? `Versión del ${when(own)}` : 'Copia de tu ordenador'}</span></p>
      <div class="fr-body">${days.map((d) => `<section data-key="${d.day}"><h4>${dayName(d.day)}</h4><div class="fr-cols">${d.html}</div></section>`).join('')}</div>`;
  }

  // --- ¿ACTUALIZAS? ---
  function askHtml() {
    const guests = IC.Coop.isGuest() ? 0 : IC.Coop.onlineCount();
    const text = IC.Coop.isGuest()
      ? 'Sales un momento de la partida y vuelves a entrar.'
      : `Se guarda la partida, se recarga el juego y vuelves donde estabas.${guests ? ` ${guests === 1 ? 'Quien juega contigo espera unos segundos y vuelve a entrar' : 'Quienes juegan contigo esperan unos segundos y vuelven a entrar'} sin hacer nada.` : ''}`;
    return `
      <header class="fr-head"><h2 id="fr-title">Hay una versión nueva</h2></header>
      <div class="fr-body">
        <p class="fr-lead">${text} No pierdes nada.</p>
        <div class="fr-do">
          <button class="btn btn-green" data-fresh="update" ${updating ? 'disabled' : ''}>${updating ? 'Actualizando…' : 'Actualizar ahora'}</button>
          <button class="btn btn-secondary" data-fresh="close" ${updating ? 'disabled' : ''}>Luego</button>
        </div>
      </div>`;
  }

  function refresh() {
    if (!win) return;
    box().firstElementChild.className = `fr-win ${win}`;
    IC.Paint.into(box().firstElementChild, win === 'news' ? newsHtml() : askHtml(), true);
  }
  function show(which) {
    win = which;
    document.querySelectorAll('.ph-banner[data-action^="fresh-"]').forEach((b) => b.remove());
    box().classList.remove('hidden');
    refresh();
    const body = box().querySelector('.fr-body');
    if (body) body.scrollTop = 0;
  }
  function open() {
    marks = unseen();
    if (news().length) {
      try {
        localStorage.setItem(SEEN_KEY, news()[0].id);
      } catch (_) {
        // Sin memoria del navegador volverán a salir como nuevas
      }
    }
    show('news');
    IC.Menu.refresh();
    tools();
  }
  function close() {
    if (updating) return;
    win = '';
    box().classList.add('hidden');
  }

  // --- EN EL MENÚ Y EN LAS OPCIONES ---
  const menuTop = () =>
    next ? `<button class="menu-item fr-go" data-key="fresh" data-fresh="update" ${updating ? 'disabled' : ''}>${updating ? 'Actualizando…' : 'Actualizar el juego'}<small>Hay una versión nueva, del ${when(next)}. No pierdes nada.</small></button>` : '';
  const menuNews = () =>
    news().length ? `<button class="menu-item" data-key="news" data-fresh="news">Novedades${unseen() ? '<i class="fr-spot"></i>' : ''}<small>${esc(news()[0].title)}</small></button>` : '';

  function tools() {
    const host = el('tools-fresh');
    const line = next
      ? `Hay una nueva, del ${when(next)}. Al ponerla vuelves a esta misma partida.`
      : own
      ? `Tienes la última, del ${when(own)}. Cuando salga otra, el juego avisa.`
      : 'Es la copia de tu ordenador: no se actualiza sola.';
    IC.Paint.into(
      host,
      `<h4>Versión del juego</h4>
      <p class="muted-sm">${line}</p>
      <div class="btn-row">
        ${next ? `<button class="btn btn-green" data-key="up" data-fresh="ask">Actualizar el juego</button>` : ''}
        <button class="btn btn-secondary" data-key="news" data-fresh="news">Novedades${unseen() ? '<i class="fr-spot"></i>' : ''}</button>
      </div>`,
      true
    );
  }

  const ACTS = { ask: () => show('ask'), 'fresh-ask': () => show('ask'), 'fresh-news': open, news: open, update, close };

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', (e) => {
      if (e.target === box()) return close();
      const btn = e.target.closest('[data-fresh], [data-action^="fresh-"]');
      if (!btn || btn.disabled) return;
      if (IC.FX) IC.FX.playSfx('click');
      if (btn.classList.contains('ph-banner')) IC.Phone.toggle(false);
      el('modal-tools').classList.add('hidden');
      ACTS[btn.dataset.fresh || btn.dataset.action]();
    });
    if (!own) return;
    setTimeout(look, 4000);
    setInterval(() => document.hidden || look(), LOOK_MS);
    document.addEventListener('visibilitychange', () => document.hidden || Date.now() - lookedAt < AGAIN_MS || look());
  }

  // Al volver de actualizar, lo primero que ha cambiado
  function welcome(back) {
    if (back.from === own) {
      app.toast('La versión nueva aún no ha llegado del todo. El juego te vuelve a avisar en un momento.', 'info');
      return;
    }
    app.toast('Juego actualizado.', 'success');
    if (unseen() && app.inGame()) IC.Phone.notifyGame('fresh-news', TURN, 'Novedades', `${news()[0].title}. Toca para verlo.`);
  }

  IC.Fresh = { init, look, takeBack, welcome, compare, met, tools, menuTop, menuNews, open, close, version: own };
})(window);
