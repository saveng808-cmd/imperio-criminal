// Imperio Criminal — ui/coopui.js
// Ventana de cooperativo: abrir la partida, compartir código y enlace, gestionar invitados y unirse.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const NAME_KEY = 'ic_player_name';
  const HOSTING_KEY = 'ic_hosting';

  let app = null; // { getState, isPlaying, play, pause, leave, showToast, refresh }
  let hostStatus = 'off';
  let hostText = '';
  let confirmDelete = '';
  const esc = (s) =>
    String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (id) => document.getElementById(id);
  const savedName = () => localStorage.getItem(NAME_KEY) || '';

  function joinCodeFromUrl() {
    return IC.Net.cleanCode(new URLSearchParams(location.search).get('join'));
  }

  function pageUrl(code) {
    const u = new URL(location.href);
    u.search = code ? `?join=${code}` : '';
    u.hash = '';
    return u.href;
  }

  // Un enlace a un archivo del disco o a "localhost" solo funciona en este ordenador
  function isShareable() {
    return /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\])/.test(location.hostname);
  }

  function open() {
    render();
    el('modal-coop').classList.remove('hidden');
  }

  function close() {
    el('modal-coop').classList.add('hidden');
  }

  function isOpen() {
    return !el('modal-coop').classList.contains('hidden');
  }

  function readName() {
    const input = el('coop-name');
    const name = IC.Coop.cleanName(input ? input.value : savedName());
    if (name) localStorage.setItem(NAME_KEY, name);
    return name;
  }

  function render() {
    IC.Paint.into(el('coop-modal-body'), IC.Coop.isGuest() ? guestHtml() : IC.Net.getHost() ? hostHtml(app.getState()) : soloHtml(app.getState()));
  }

  const nameField = () => `
    <label class="coop-field">
      <span>Tu nombre</span>
      <input type="text" id="coop-name" class="cartel-input" maxlength="18" autocomplete="off" placeholder="Cómo te verán los demás" value="${esc(savedName())}" />
    </label>`;

  // Tu cara, que es la que ven los demás
  const faceRow = (state) => `
    <div class="fc-row">
      ${IC.MatesUI.portrait(state.face, 58)}
      <span>${state.face ? 'Así te ven los demás.' : 'Todavía no tienes cara: los demás te ven en sombra.'}</span>
      <button class="btn ${state.face ? 'btn-secondary' : 'btn-amber'} btn-sm" data-action="open-face">${state.face ? 'Cambiarla' : 'Elegir cara'}</button>
    </div>`;

  function soloHtml(state) {
    return `
      ${faceRow(state)}
      ${nameField()}
      <div class="tools-section">
        <h4>Invitar a tu partida</h4>
        <p class="muted-sm">Tus amigos entran donde tú estás ahora. Comparten contigo el dinero, lo que tengas guardado y las plantas, y cada uno lleva su propio móvil.</p>
        <button class="btn btn-green" data-action="coop-host">👥 Abrir mi partida</button>
        <p class="muted-sm coop-gap">Para unirte a la partida de otro, sal al menú principal desde ⚙.</p>
      </div>
      ${passHtml()}
      ${profilesHtml(state)}`;
  }

  const passHtml = () => `
      <div class="tools-section">
        <h4>Seguir en otro aparato</h4>
        <p class="muted-sm">Pásala a tu móvil o a otro ordenador y sigue donde estás.</p>
        <button class="btn btn-secondary" data-action="coop-pass">Pasar esta partida</button>
      </div>`;

  // Código, enlace y estado: se usa aquí y en la sala del menú
  function inviteHtml() {
    const h = IC.Net.getHost();
    const status =
      hostStatus === 'open' ? '<span class="tag tag-green">● Abierta</span>' : `<span class="tag">${esc(hostText || 'Conectando...')}</span>`;
    return `
      <div class="coop-code-box">
        <span class="muted-sm">Código de la partida</span>
        <strong>${esc(h.code)}</strong>
        ${status}
      </div>
      <div class="btn-row">
        <button class="btn btn-green" data-action="coop-copy-link">🔗 Copiar enlace</button>
        <button class="btn btn-secondary" data-action="coop-copy-code">Copiar código</button>
        <button class="btn btn-secondary" data-action="coop-new-code" title="El código y el enlace anteriores dejan de funcionar">Cambiar código</button>
      </div>
      ${
        isShareable()
          ? '<p class="muted-sm coop-gap">Deja esta pestaña abierta: si la cierras, la partida se pausa para todos.</p>'
          : '<p class="muted-sm coop-gap">⚠ Ahora el juego se abre desde tu ordenador, así que el enlace no funcionará en otros. Hasta que esté publicado en internet, tus amigos necesitan una copia del juego y escribir el código.</p>'
      }`;
  }

  function hostHtml(state) {
    return `
      ${chatHtml(state)}
      ${faceRow(state)}
      ${inviteHtml()}
      ${profilesHtml(state)}
      <div class="tools-section">
        <h4>Si tú no estás</h4>
        <label class="coop-check">
          <input type="checkbox" id="coop-share" ${state.coop.share === false ? '' : 'checked'} />
          Tus invitados guardan una copia y pueden seguir la partida sin ti
        </label>
      </div>
      ${passHtml()}
      <div class="tools-section">
        ${
          state.meta.mode === 'coop'
            ? '<button class="btn btn-danger" data-action="coop-exit">Guardar y salir al menú</button>'
            : '<button class="btn btn-danger" data-action="coop-stop">Dejar de invitar</button>'
        }
      </div>`;
  }

  // Se escribe en los mensajes del móvil: desde aquí se llega de un toque
  const chatHtml = (state) => (IC.Coop.getPresence(state) && IC.Talk.list(state).length ? '<button class="btn btn-green coop-gap" data-action="open-talk">Abrir el chat</button>' : '');

  function profilesHtml(state) {
    const coop = IC.Coop.ensureCoop(state);
    const list = Object.values(coop.profiles);
    if (list.length === 0) return IC.Net.getHost() ? '<div class="tools-section"><p class="muted-sm">Todavía no ha entrado nadie.</p></div>' : '';
    const rows = list
      .map((p) => {
        const on = IC.Coop.isOnline(p.id);
        const n = p.phone.contacts.length;
        return `
          <div class="coop-player">
            <div>
              ${IC.MatesUI.portrait(p.face, 40)}
              <strong>${esc(p.name)}</strong> <span class="tag ${on ? 'tag-green' : ''}">${on ? 'Jugando' : 'Sin conexión'}</span>${on && IC.Net.isBehind(p.id) ? ' <span class="tag">Sin actualizar</span>' : ''}
              <div class="muted-sm">${n} contacto${n === 1 ? '' : 's'} propio${n === 1 ? '' : 's'}${on || n === 0 ? '' : ` · guardado${n === 1 ? '' : 's'} hasta que vuelva`}</div>
            </div>
            <div class="btn-row">
              ${n > 0 ? `<button class="btn btn-secondary btn-sm" data-action="coop-transfer" data-id="${esc(p.id)}">📱 Pasar a mi móvil</button>` : ''}
              ${
                on
                  ? `<button class="btn btn-danger btn-sm" data-action="coop-kick" data-id="${esc(p.id)}">Echar</button>`
                  : `<button class="btn btn-ghost btn-sm" data-action="coop-delete" data-id="${esc(p.id)}">${confirmDelete === p.id ? `¿Borrar${n > 0 ? ` y perder ${n} contacto(s)` : ''}?` : 'Borrar'}</button>`
              }
            </div>
          </div>`;
      })
      .join('');
    return `
      <div class="tools-section">
        <h4>Invitados de esta partida</h4>
        ${rows}
        <label class="coop-check">
          <input type="checkbox" id="coop-auto" ${coop.autoTransfer ? 'checked' : ''} />
          Cuando alguien salga, pasar sus contactos nuevos a mi móvil
        </label>
      </div>`;
  }

  function guestHtml() {
    const state = app.getState();
    const view = state.coopView;
    return `
      ${chatHtml(state)}
      ${faceRow(state)}
      <p class="modal-desc">Juegas en la partida de <strong>${esc(view ? view.hostName : '')}</strong>. Los contactos nuevos que consigas quedan guardados en tu perfil de esta partida.</p>
      ${view && IC.Relay.copies().some((c) => c.id === (state.meta || {}).id) ? `<p class="muted-sm">En este aparato se va guardando una copia. Si ${esc(view.hostName)} no está, puedes seguirla con tu personaje desde «Mis partidas».</p>` : ''}
      ${view ? view.players.map((p) => `<div class="coop-player">${IC.MatesUI.portrait(p.face, 40)}<strong>${esc(p.name)}${p.you ? ' (tú)' : ''}</strong><span class="muted-sm">${esc(p.place)}</span></div>`).join('') : ''}
      ${view && !state.talk ? `<p class="muted-sm">Para que podáis escribiros, ${esc(view.hostName)} tiene que recargar el juego: su versión todavía no tiene chat.</p>` : ''}
      ${view && state.talk && IC.Net.getGuest() && IC.Net.getGuest().behind === 'them' ? `<p class="muted-sm">${esc(view.hostName)} tiene el juego sin actualizar. Lo nuevo no os funcionará hasta que lo cierre y lo vuelva a abrir.</p>` : ''}
      <button class="btn btn-danger coop-gap" data-action="coop-exit">Salir al menú</button>`;
  }

  // --- ANFITRIÓN ---
  function host() {
    const state = app.getState();
    const coop = IC.Coop.ensureCoop(state);
    const name = readName() || coop.hostName || 'Anfitrión';
    coop.hostName = name;
    coop.hostPid = IC.Net.playerId();
    if (!coop.roomCode) coop.roomCode = IC.Net.newCode();
    IC.State.writeSave(state);
    sessionStorage.setItem(HOSTING_KEY, state.meta.id);
    IC.Net.startHost(coop.roomCode, {
      getState: app.getState,
      isPlaying: app.isPlaying,
      play: app.play,
      pause: app.pause,
      onStatus: (status, text) => {
        hostStatus = status;
        hostText = text;
        IC.Menu.refresh();
        updateButton();
        if (isOpen()) render();
      },
      onChange: () => {
        if (app.isPlaying()) app.refresh();
        else IC.Menu.refresh();
        updateButton();
        if (isOpen()) render();
      },
      onNotice: app.showToast,
      onTalk: app.refresh,
    });
    if (isOpen()) render();
  }

  function stopHost() {
    sessionStorage.removeItem(HOSTING_KEY);
    IC.Net.stopHost();
    updateButton();
  }

  // Que la pantalla no se apague mientras jugáis juntos: si se apaga la de quien ha abierto la partida, se para para todos
  let lock = null;
  let asking = false;
  async function stayAwake() {
    const on = !document.hidden && (IC.Coop.isGuest() || IC.Coop.onlineCount() > 0);
    const phone = global.AppNative; // La app de Android lo hace a su manera
    if (phone && phone.awake) {
      phone.awake(on);
      return;
    }
    if (!navigator.wakeLock || asking) return;
    if (!on) {
      if (lock) lock.release().catch(() => {});
      lock = null;
      return;
    }
    if (lock && !lock.released) return;
    asking = true;
    try {
      lock = await navigator.wakeLock.request('screen');
    } catch (_) {
      lock = null; // Con poca batería el navegador puede decir que no
    }
    asking = false;
  }

  function updateButton() {
    stayAwake();
    const btn = el('btn-open-coop');
    const n = IC.Coop.onlineCount();
    btn.classList.toggle('coop-on', !!IC.Net.getHost() || IC.Coop.isGuest());
    if (n > 0) btn.dataset.count = n;
    else delete btn.dataset.count;
  }

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      app.showToast(`${label} copiado.`, 'success');
    } catch (_) {
      prompt('Copia esto:', text);
    }
  }

  function onClick(e) {
    const btn = e.target.closest('[data-action^="coop-"], [data-action="open-coop"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const state = app.getState();
    if (btn.dataset.action !== 'coop-delete') confirmDelete = '';
    switch (btn.dataset.action) {
      case 'open-coop':
        open();
        break;
      case 'coop-host':
        host();
        break;
      case 'coop-stop':
        stopHost();
        render();
        break;
      case 'coop-copy-link':
        copy(pageUrl(IC.Net.getHost().code), 'Enlace');
        break;
      case 'coop-copy-code':
        copy(IC.Net.getHost().code, 'Código');
        break;
      case 'coop-new-code':
        IC.Net.stopHost();
        state.coop.roomCode = '';
        host();
        break;
      case 'coop-kick':
        IC.Net.kick(id);
        break;
      case 'coop-transfer': {
        const n = IC.Coop.transferContacts(state, id);
        IC.State.saveState(state);
        app.showToast(`📱 ${n} contacto(s) pasados a tu móvil.`, 'success');
        app.refresh();
        render();
        break;
      }
      case 'coop-delete':
        if (confirmDelete === id) {
          confirmDelete = '';
          IC.Coop.removeProfile(state, id);
          IC.State.saveState(state);
        } else confirmDelete = id;
        render();
        break;
      case 'coop-pass':
        sessionStorage.setItem('ic_pasar', state.meta.id);
        app.leave();
        break;
      case 'coop-exit':
        app.leave();
        break;
    }
  }

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', stayAwake);
    el('btn-open-coop').addEventListener('click', open);
    el('btn-close-coop').addEventListener('click', close);
    el('modal-coop').addEventListener('change', (e) => {
      const state = app.getState();
      if (e.target.id === 'coop-share') {
        state.coop.share = e.target.checked;
        IC.State.saveState(state);
        return;
      }
      if (e.target.id !== 'coop-auto') return;
      state.coop.autoTransfer = e.target.checked;
      IC.State.saveState(state);
    });
  }

  // Tras recargar la página, una partida en la que estabas invitando vuelve a abrirse sola
  function resumeHosting() {
    if (sessionStorage.getItem(HOSTING_KEY) === app.getState().meta.id) host();
    updateButton();
  }

  IC.CoopUI = { init, open, close, host, stopHost, resumeHosting, updateButton, joinCodeFromUrl, pageUrl, inviteHtml, savedName, NAME_KEY };
})(window);
