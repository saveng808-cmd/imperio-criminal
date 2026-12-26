// Imperio Criminal — ui/menu.js
// Menú principal: continuar, crear, cargar e importar partidas, unirse a la de otro y sala de espera cooperativa.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  let app = null; // { setState, play, leave, showToast, closeAllModals, onGuestSnapshot, onGuestSummary }
  let screen = 'main'; // 'main' | 'new' | 'saves' | 'join' | 'face' | 'connecting' | 'room'
  let from = 'main'; // Desde dónde has ido a elegir tu cara
  let typed = null; // Lo que habías escrito allí, para no perderlo
  let visible = true;
  let guestRoom = null; // Sala tal como la ve un invitado (null si la sala es tuya)
  let error = '';
  let status = '';
  let confirmDelete = '';
  let renaming = '';

  const esc = (s) =>
    String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (id) => document.getElementById(id);

  function go(name) {
    if (name === 'face') {
      from = screen;
      typed = Array.from(el('menu-body').querySelectorAll('input:not([type=file])')).map((i) => [i.type === 'radio' ? i.checked : i.value, i.type]);
      IC.FaceUI.begin();
    }
    const back = screen === 'face' && name === from ? typed : null;
    screen = name;
    confirmDelete = '';
    renaming = '';
    render();
    if (back) {
      Array.from(el('menu-body').querySelectorAll('input:not([type=file])')).forEach((i, n) => {
        if (i.type === 'radio') i.checked = back[n][0];
        else i.value = back[n][0];
        if (i.checked && i.name === 'mode') i.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    el('main-menu').scrollTop = 0;
  }

  function show() {
    visible = true;
    document.body.classList.add('in-menu');
    el('main-menu').classList.remove('hidden');
  }

  function hide() {
    visible = false;
    document.body.classList.remove('in-menu');
    el('main-menu').classList.add('hidden');
  }

  function html() {
    const screens = { main: mainHtml, new: newHtml, saves: savesHtml, join: joinHtml, face: faceHtml, connecting: connectingHtml, room: roomHtml };
    return (error ? `<div class="menu-error" role="alert">${esc(error)}</div>` : '') + screens[screen]();
  }
  function render() {
    el('menu-body').innerHTML = html();
  }

  // La sala cambia sola cuando entra alguien o le da a listo, y tú puedes estar pulsando justo entonces. La primera
  // pantalla, cuando sale una versión nueva del juego
  function refresh() {
    if (visible && (screen === 'room' || screen === 'main')) IC.Paint.into(el('menu-body'), html());
  }

  // --- PANTALLAS ---
  function describe(s) {
    const era = IC.Catalog.ERAS[s.era];
    return `${era ? era.name : ''} · Día ${s.day} · ${s.cash.toLocaleString('es-ES', { useGrouping: 'always' })}€ · ${s.respect} Respeto`;
  }

  // La primera app de Android no podía vibrar ni dejar la pantalla encendida. Se instala encima, con las partidas dentro
  const NEW_APP = 'https://github.com/saveng808-cmd/imperio-criminal/releases/latest/download/imperio-criminal.apk';
  const appHtml = () =>
    global.AppNative && !global.AppNative.version
      ? `<a class="menu-item" href="${NEW_APP}">Actualizar la app<small>Vibra con los mensajes y no se apaga mientras jugáis juntos. Se instala encima: no pierdes tus partidas.</small></a>`
      : '';

  function mainHtml() {
    const saves = IC.State.listSaves();
    const last = saves[0];
    return `
      <nav class="menu-list">
        ${IC.Fresh.menuTop()}
        ${last ? `<button class="menu-item" data-menu="play" data-id="${esc(last.id)}">Continuar<small>${esc(last.name)} · ${esc(describe(last))}</small></button>` : ''}
        <button class="menu-item" data-menu="new">Nueva partida</button>
        ${last ? `<button class="menu-item" data-menu="saves">Mis partidas<small>${saves.length} guardada${saves.length === 1 ? '' : 's'}</small></button>` : ''}
        <button class="menu-item" data-menu="join">Unirme a la partida de otro</button>
        <button class="menu-item" data-menu="import">Importar partida (JSON)</button>
        <button class="menu-item" data-menu="face">Tu cara<small>${IC.FaceUI.saved() ? 'Así te ven los demás. Puedes cambiarla' : 'Aún no has elegido ninguna'}</small></button>
        ${appHtml()}
        ${IC.Fresh.menuNews()}
      </nav>
      <input type="file" id="menu-import" accept=".json" hidden />`;
  }

  const nameField = () => `
    <label class="coop-field"><span>Tu nombre en cooperativo</span>
      <input type="text" id="menu-player" class="cartel-input" maxlength="18" autocomplete="off" placeholder="Cómo te verán los demás" value="${esc(IC.CoopUI.savedName())}" />
    </label>`;

  function faceHtml() {
    return `
      <h2 class="menu-h2">Tu cara</h2>
      ${IC.FaceUI.host()}
      <div class="menu-actions">
        <button class="btn btn-amber" data-menu="face-ok">Quedarme con esta</button>
        <button class="btn btn-secondary" data-menu="main" data-back="${from}">Volver</button>
      </div>`;
  }

  function newHtml() {
    return `
      <h2 class="menu-h2">Nueva partida</h2>
      <form class="menu-form" data-form="new">
        <fieldset class="menu-choice">
          <label><input type="radio" name="mode" value="solo" checked /><strong>En solitario</strong>Juegas a tu ritmo. Puedes invitar a alguien cuando quieras.</label>
          <label><input type="radio" name="mode" value="coop" /><strong>Solo cooperativa</strong>Solo avanza con alguien más dentro. Empieza cuando todos estáis listos.</label>
        </fieldset>
        ${IC.FaceUI.field()}
        <label class="coop-field"><span>Nombre de la partida</span>
          <input type="text" id="menu-name" class="cartel-input" maxlength="28" autocomplete="off" value="Partida ${IC.State.listSaves().length + 1}" />
        </label>
        <div id="menu-coop-fields" class="hidden">${nameField()}</div>
        <label class="coop-field"><span>Seed (vacío = al azar). La misma seed repite el mismo comienzo.</span>
          <input type="text" id="menu-seed" class="cartel-input" maxlength="12" autocomplete="off" />
        </label>
        <div class="menu-actions">
          <button type="submit" class="btn btn-amber">Empezar</button>
          <button type="button" class="btn btn-secondary" data-menu="main">Volver</button>
        </div>
      </form>`;
  }

  function savesHtml() {
    const rows = IC.State.listSaves().map((s) => {
      const id = esc(s.id);
      if (renaming === s.id) {
        return `
          <form class="save-row inline-pair" data-form="rename" data-id="${id}">
            <input type="text" id="menu-rename" class="cartel-input" maxlength="28" value="${esc(s.name)}" aria-label="Nombre de la partida" />
            <button type="submit" class="btn btn-amber btn-sm">Guardar nombre</button>
            <button type="button" class="btn btn-ghost btn-sm" data-menu="saves">Cancelar</button>
          </form>`;
      }
      const when = s.savedAt ? new Date(s.savedAt * 1000).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : '';
      return `
        <div class="save-row">
          <h3>${esc(s.name)} ${s.mode === 'coop' ? '<span class="tag tag-green">Cooperativa</span>' : ''}</h3>
          <p class="muted-sm">${esc(describe(s))}<br />${esc(when)}${s.guests.length > 0 ? ` · Con ${esc(s.guests.join(', '))}` : ''}</p>
          <div class="btn-row">
            <button class="btn btn-amber btn-sm" data-menu="play" data-id="${id}">Jugar</button>
            <button class="btn btn-secondary btn-sm" data-menu="rename" data-id="${id}">Cambiar nombre</button>
            <button class="btn btn-secondary btn-sm" data-menu="copy" data-id="${id}">Duplicar</button>
            <button class="btn ${confirmDelete === s.id ? 'btn-danger' : 'btn-ghost'} btn-sm" data-menu="delete" data-id="${id}">${confirmDelete === s.id ? '¿Borrar para siempre?' : 'Borrar'}</button>
          </div>
        </div>`;
    });
    return `
      <h2 class="menu-h2">Mis partidas</h2>
      ${rows.join('') || '<p class="muted-sm">No tienes partidas guardadas.</p>'}
      <div class="menu-actions"><button class="btn btn-secondary" data-menu="main">Volver</button></div>`;
  }

  function joinHtml() {
    return `
      <h2 class="menu-h2">Unirme a la partida de otro</h2>
      <form class="menu-form" data-form="join">
        <label class="coop-field"><span>Código de la partida</span>
          <input type="text" id="menu-code" class="cartel-input coop-code-input" maxlength="8" autocomplete="off" value="${esc(IC.CoopUI.joinCodeFromUrl())}" />
        </label>
        ${nameField()}
        ${IC.FaceUI.field()}
        <p class="muted-sm">Tus partidas no se tocan. Si ya habías jugado en esta, recuperas tu móvil y tus contactos.</p>
        <div class="menu-actions">
          <button type="submit" class="btn btn-green">Entrar en la sala</button>
          <button type="button" class="btn btn-secondary" data-menu="main">Volver</button>
        </div>
      </form>`;
  }

  function connectingHtml() {
    return `<p class="modal-desc" role="status">${esc(status)}</p><div class="menu-actions"><button class="btn btn-secondary" data-menu="leave">Cancelar</button></div>`;
  }

  function roomHtml() {
    const room = guestRoom || IC.Net.getRoom();
    if (!room) return connectingHtml();
    const me = room.players.find((p) => p.you) || { ready: false };
    const missing = room.players.filter((p) => !p.ready).map((p) => p.name);
    const alone = room.players.length < 2;
    const hint = alone
      ? 'Invita a alguien: la partida empieza cuando estéis todos listos.'
      : missing.length > 0
      ? `Falta que ${missing.length === 1 ? 'le dé' : 'le den'} a listo: ${missing.join(', ')}.`
      : 'Entrando...';
    return `
      <h2 class="menu-h2">${esc(room.gameName)}</h2>
      ${guestRoom ? '' : IC.CoopUI.inviteHtml()}
      <div class="coop-gap">
        ${room.players
          .map((p) => `<div class="room-player ${p.ready ? 'ready' : ''}">${IC.MatesUI.portrait(p.face, 46)}<strong>${esc(p.name)}${p.you ? ' (tú)' : ''}</strong><span class="tag ${p.ready ? 'tag-green' : ''}">${p.inGame ? 'Jugando' : p.ready ? '✓ Listo' : 'Esperando'}</span></div>`)
          .join('')}
      </div>
      <p class="modal-desc" role="status">${esc(hint)}</p>
      <div class="menu-actions">
        <button class="btn ${me.ready ? 'btn-secondary' : 'btn-green'}" data-menu="ready">${me.ready ? 'Ya no estoy listo' : '✓ Estoy listo'}</button>
        <button class="btn btn-ghost" data-menu="leave">Salir al menú</button>
      </div>`;
  }

  // --- ACCIONES ---
  function savePlayerName() {
    const name = IC.Coop.cleanName(el('menu-player').value);
    if (name) localStorage.setItem(IC.CoopUI.NAME_KEY, name);
    return name;
  }

  function start(state) {
    app.setState(state);
    if (state.meta.mode === 'coop') {
      IC.CoopUI.host();
      showRoom();
    } else {
      app.play();
      IC.CoopUI.resumeHosting();
    }
  }

  function showRoom() {
    guestRoom = null;
    show();
    go('room');
  }

  function createGame(form) {
    const mode = form.elements.mode.value;
    if (mode === 'coop' && !savePlayerName()) {
      app.showToast('Escribe tu nombre para jugar en cooperativo.', 'error');
      return;
    }
    const state = IC.State.createInitialState(IC.State.nowSec(), el('menu-seed').value, el('menu-name').value, mode);
    IC.FaceUI.keep(IC.FaceUI.current());
    state.face = IC.FaceUI.saved();
    if (!IC.State.writeSave(state)) {
      app.showToast('No se pudo guardar: el navegador no tiene espacio.', 'error');
      return;
    }
    start(state);
  }

  function join() {
    const code = IC.Net.cleanCode(el('menu-code').value);
    const name = savePlayerName();
    if (code.length < 6) return app.showToast('El código tiene 6 letras o números.', 'error');
    if (!name) return app.showToast('Escribe tu nombre para entrar.', 'error');
    IC.FaceUI.keep(IC.FaceUI.current());
    enter(code, name);
  }

  function enter(code, name) {
    error = '';
    status = 'Conectando con la partida...';
    go('connecting');
    IC.Net.joinGame(code, name, {
      getFace: IC.FaceUI.saved,
      onStatus: (text) => {
        status = text;
        if (!visible) app.showToast(text, 'info');
        else if (screen === 'connecting') render();
      },
      onRoom: (room) => {
        if (IC.Coop.isGuest()) {
          IC.Coop.setMode('menu');
          app.closeAllModals();
          IC.Net.setGuestReady(false); // De vuelta en la sala, hay que darle a listo otra vez
        }
        guestRoom = room;
        show();
        screen = 'room';
        render();
      },
      onSnapshot: (parts) => {
        const first = !IC.Coop.isGuest();
        if (first) IC.Coop.setMode('guest');
        app.onGuestSnapshot(parts, first);
      },
      onSummary: app.onGuestSummary,
      onEnd: (reason) => {
        IC.Coop.setMode('menu');
        IC.State.resetClock();
        app.closeAllModals();
        guestRoom = null;
        error = reason;
        show();
        go('join');
        el('menu-code').value = code;
      },
    });
  }

  // Recién actualizado el juego (ui/fresh.js): directo a la partida en la que estabas, sin pasar por el menú
  function resume(back) {
    if (back.save) {
      const state = IC.State.loadState(back.save);
      if (!state) return;
      start(state);
      if (state.meta.mode === 'coop' && back.ready) IC.Net.setHostReady(true);
    } else if (back.join && IC.CoopUI.savedName()) {
      enter(back.join, IC.CoopUI.savedName());
      if (back.ready) IC.Net.setGuestReady(true);
    }
  }

  function importFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!IC.State.isValidSave(parsed)) throw new Error('Formato incompatible');
        const mode = parsed.meta && parsed.meta.mode;
        const name = (parsed.meta && parsed.meta.name) || 'Partida importada';
        const state = IC.State.normalizeState(parsed);
        state.meta = IC.State.newMeta(name, mode);
        if (!IC.State.writeSave(state)) throw new Error('Sin espacio');
        app.showToast('Partida importada.', 'success');
        go('saves');
      } catch (_) {
        app.showToast('El archivo no es una partida válida.', 'error');
      }
    };
    reader.readAsText(file);
  }

  function onClick(e) {
    const btn = e.target.closest('[data-menu]');
    if (!btn) return;
    if (IC.FX) IC.FX.playSfx('click');
    const id = btn.dataset.id;
    error = '';
    switch (btn.dataset.menu) {
      case 'play': {
        const state = IC.State.loadState(id);
        if (state) start(state);
        else app.showToast('No se pudo abrir esta partida.', 'error');
        break;
      }
      case 'import':
        el('menu-import').click();
        break;
      case 'rename':
        renaming = id;
        render();
        el('menu-rename').select();
        break;
      case 'copy': {
        const state = IC.State.loadState(id);
        const saved = state && IC.State.copySave(state, `${state.meta.name.slice(0, 20)} (copia)`);
        app.showToast(saved ? 'Partida duplicada.' : 'No se pudo duplicar.', saved ? 'success' : 'error');
        go('saves');
        break;
      }
      case 'delete':
        if (confirmDelete === id) {
          IC.State.deleteSave(id);
          go('saves');
        } else {
          confirmDelete = id;
          render();
        }
        break;
      case 'ready': {
        const room = guestRoom || IC.Net.getRoom();
        const me = room.players.find((p) => p.you);
        if (guestRoom) IC.Net.setGuestReady(!me.ready);
        else IC.Net.setHostReady(!me.ready);
        break;
      }
      case 'leave':
        app.leave();
        break;
      case 'face-ok':
        IC.FaceUI.keep(IC.FaceUI.current());
        go(from);
        break;
      default:
        if (screen === 'face') IC.FaceUI.undo();
        go(btn.dataset.back || btn.dataset.menu);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    const form = e.target;
    if (form.dataset.form === 'new') createGame(form);
    else if (form.dataset.form === 'join') join();
    else if (form.dataset.form === 'rename') {
      IC.State.renameSave(form.dataset.id, el('menu-rename').value);
      go('saves');
    }
  }

  function init(hooks) {
    app = hooks;
    const root = el('main-menu');
    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    root.addEventListener('change', (e) => {
      if (e.target.name === 'mode') el('menu-coop-fields').classList.toggle('hidden', e.target.value !== 'coop');
      else if (e.target.id === 'menu-import' && e.target.files[0]) importFile(e.target.files[0]);
    });
    go(IC.CoopUI.joinCodeFromUrl() ? 'join' : 'main');
  }

  IC.Menu = { init, hide, showRoom, refresh, resume };
})(window);
