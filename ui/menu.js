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
  let giving = null; // La partida que estás pasando a otro aparato: { id, code, done }
  let coming = null; // La que vas a seguir aquí: { text, state, copy: es la que guardaste jugando en la de otro }
  let asking = null; // La que quieres abrir, cuando hay algo que decirte antes: { save, newer }

  const esc = (s) =>
    String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (id) => document.getElementById(id);

  function go(name) {
    if (name === 'face') {
      from = screen;
      typed = Array.from(el('menu-body').querySelectorAll('input:not([type=file])')).map((i) => [i.type === 'radio' ? i.checked : i.value, i.type]);
      IC.FaceUI.begin();
    }
    if (giving && name !== 'give') stopGiving();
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
    const screens = { main: mainHtml, new: newHtml, saves: savesHtml, join: joinHtml, face: faceHtml, connecting: connectingHtml, room: roomHtml, give: giveHtml, take: takeHtml, who: whoHtml, ask: askHtml };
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
    const more = IC.Relay.copies().filter((c) => !saves.some((s) => s.id === c.id));
    return `
      <nav class="menu-list">
        ${IC.Fresh.menuTop()}
        ${last ? `<button class="menu-item" data-menu="play" data-id="${esc(last.id)}">Continuar<small>${esc(last.name)} · ${esc(describe(last))}</small></button>` : ''}
        <button class="menu-item" data-menu="new">Nueva partida</button>
        ${last || more.length ? `<button class="menu-item" data-menu="saves">Mis partidas<small>${saves.length} guardada${saves.length === 1 ? '' : 's'}${more.length ? ` y ${more.length} de otra gente` : ''}</small></button>` : ''}
        <button class="menu-item" data-menu="join">Unirme a la partida de otro</button>
        <button class="menu-item" data-menu="take">Traer una partida de otro aparato<small>Para seguir en el móvil lo que tienes en el ordenador, o al revés</small></button>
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
          <h3>${esc(s.name)} ${s.away ? '<span class="tag">En otro aparato</span> ' : ''}${s.mode === 'coop' ? '<span class="tag tag-green">Cooperativa</span>' : ''}</h3>
          <p class="muted-sm">${esc(describe(s))}<br />${esc(when)}${s.guests.length > 0 ? ` · Con ${esc(s.guests.join(', '))}` : ''}</p>
          <div class="btn-row">
            <button class="btn btn-amber btn-sm" data-menu="play" data-id="${id}">Jugar</button>
            <button class="btn btn-secondary btn-sm" data-menu="give" data-id="${id}">Pasar a otro aparato</button>
            <button class="btn btn-secondary btn-sm" data-menu="rename" data-id="${id}">Cambiar nombre</button>
            <button class="btn btn-secondary btn-sm" data-menu="copy" data-id="${id}">Duplicar</button>
            <button class="btn ${confirmDelete === s.id ? 'btn-danger' : 'btn-ghost'} btn-sm" data-menu="delete" data-id="${id}">${confirmDelete === s.id ? '¿Borrar para siempre?' : 'Borrar'}</button>
          </div>
        </div>`;
    });
    // Las de partidas que también son tuyas no se repiten: al abrir la tuya se te ofrece la más adelantada
    const own = new Set(IC.State.listSaves().map((s) => s.id));
    const others = IC.Relay.copies().filter((c) => !own.has(c.id)).map((c) => {
      const id = esc(c.id);
      return `
        <div class="save-row">
          <h3>${esc(c.name)}${c.host ? ` <span class="tag">De ${esc(c.host)}</span>` : ''}</h3>
          <p class="muted-sm">${esc(describe(c))}<br />Copia del ${esc(new Date(c.savedAt * 1000).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }))}</p>
          <div class="btn-row">
            <button class="btn btn-amber btn-sm" data-menu="copy-play" data-id="${id}">Seguirla aquí</button>
            <button class="btn ${confirmDelete === `c:${c.id}` ? 'btn-danger' : 'btn-ghost'} btn-sm" data-menu="copy-delete" data-id="${id}">${confirmDelete === `c:${c.id}` ? '¿Borrar para siempre?' : 'Borrar'}</button>
          </div>
        </div>`;
    });
    return `
      <h2 class="menu-h2">Mis partidas</h2>
      ${rows.join('') || '<p class="muted-sm">No tienes partidas guardadas.</p>'}
      ${others.length ? `<h3 class="menu-h3">De otra gente</h3><p class="muted-sm">Partidas en las que has jugado. Puedes seguirlas con tu personaje aunque quien las abrió no esté.</p>${others.join('')}` : ''}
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

  // --- SEGUIR EN OTRO SITIO (core/relay.js) ---
  function giveHtml() {
    if (giving.done) {
      return `
      <h2 class="menu-h2">Ya está en el otro aparato</h2>
      <p class="modal-desc">Sigue allí. La de aquí se queda guardada tal como estaba, por si acaso.</p>
      <div class="menu-actions"><button class="btn btn-amber" data-menu="main">Vale</button></div>`;
    }
    return `
      <h2 class="menu-h2">Pasar a otro aparato</h2>
      <ol class="menu-steps"><li>Abre el juego en el otro aparato.</li><li>Toca «Traer una partida de otro aparato».</li><li>Escribe este código:</li></ol>
      <div class="coop-code-box"><strong>${esc(giving.code)}</strong><span class="tag ${giving.open ? 'tag-green' : ''}">${giving.open ? '● Esperando al otro aparato' : esc(giving.text || 'Conectando...')}</span></div>
      <p class="muted-sm">No cierres esta pantalla hasta que termine. El código solo vale para esta vez.</p>
      <div class="menu-actions"><button class="btn btn-secondary" data-menu="saves">Cancelar</button></div>`;
  }
  function takeHtml() {
    return `
      <h2 class="menu-h2">Traer una partida de otro aparato</h2>
      <form class="menu-form" data-form="take">
        <p class="modal-desc">En el aparato donde la tienes, entra en «Mis partidas» y toca «Pasar a otro aparato». Te dará un código.</p>
        <label class="coop-field"><span>Código</span>
          <input type="text" id="menu-take" class="cartel-input coop-code-input" maxlength="8" autocomplete="off" />
        </label>
        <p class="muted-sm">Los dos tienen que tener el juego abierto a la vez.</p>
        <div class="menu-actions">
          <button type="submit" class="btn btn-green">Traerla</button>
          <button type="button" class="btn btn-secondary" data-menu="main">Volver</button>
        </div>
      </form>`;
  }
  function whoHtml() {
    const me = IC.Net.playerId();
    const list = IC.Relay.people(coming.state);
    return `
      <h2 class="menu-h2">¿Con quién sigues?</h2>
      <p class="modal-desc">${esc(coming.state.meta.name)}. Los demás personajes se quedan guardados para cuando vuelvan.</p>
      <div class="coop-gap">
        ${list.map((p) => `<button class="room-player menu-char ${p.pid === me ? 'ready' : ''}" data-menu="who-pick" data-id="${esc(p.id)}">${IC.MatesUI.portrait(p.face, 46)}<strong>${esc(p.name)}</strong>${p.pid === me ? '<span class="tag tag-green">Tu personaje</span>' : ''}</button>`).join('')}
      </div>
      <div class="menu-actions"><button class="btn btn-secondary" data-menu="saves">Cancelar</button></div>`;
  }
  function askHtml() {
    const { save, newer } = asking;
    return `
      <h2 class="menu-h2">${newer ? 'Hay una versión más adelantada' : 'La pasaste a otro aparato'}</h2>
      <p class="modal-desc">${
        newer
          ? `Esta se quedó en el día ${save.day}. ${newer.host ? `${esc(newer.host)} la ha seguido` : 'Se ha seguido en otro sitio'} hasta el día ${newer.day}, con ${newer.cash.toLocaleString('es-ES', { useGrouping: 'always' })}€.`
          : 'Si sigues aquí, tendrás dos partidas distintas: esta y la del otro aparato. Para juntarlas, tráela de vuelta.'
      }</p>
      <div class="menu-actions">
        ${newer ? `<button class="btn btn-amber" data-menu="copy-play" data-id="${esc(newer.id)}">Seguir la más adelantada</button>` : '<button class="btn btn-amber" data-menu="take">Traerla de vuelta</button>'}
        <button class="btn btn-secondary" data-menu="play-anyway">Abrir la de aquí</button>
        <button class="btn btn-ghost" data-menu="main">Volver</button>
      </div>`;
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
      ${
        guestRoom && (room.chars || []).length && !me.ready
          ? `<div class="menu-chars"><p class="muted-sm">${room.as ? `Entras con ${esc(room.as)}. ¿Eres otra persona?` : '¿Ya jugabas aquí desde otro aparato? Elige a tu personaje. Si no, entras con uno nuevo.'}</p>${room.chars
              .map((p) => `<button class="room-player menu-char" data-menu="iam" data-id="${esc(p.id)}">${IC.MatesUI.portrait(p.face, 38)}<strong>Soy ${esc(p.name)}</strong></button>`)
              .join('')}</div>`
          : guestRoom && room.as && !me.ready
          ? `<p class="muted-sm">Entras con tu personaje: ${esc(room.as)}.</p>`
          : ''
      }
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

  // Abrir una de las tuyas. Si la has seguido en otro sitio, antes se te avisa
  function open(id) {
    const save = IC.State.listSaves().find((s) => s.id === id);
    const newer = save && IC.Relay.newer(save);
    if (save && (newer || save.away)) {
      asking = { save, newer };
      go('ask');
      return;
    }
    openNow(id);
  }
  function openNow(id) {
    const state = IC.State.loadState(id);
    if (!state) return app.showToast('No se pudo abrir esta partida.', 'error');
    delete state.meta.away;
    start(state);
  }

  // Pasarla: este aparato abre una puerta con un código y manda la partida al primero que llegue
  function give(id) {
    const text = IC.State.saveText(id);
    const save = IC.State.listSaves().find((s) => s.id === id);
    if (!text || !save) return;
    stopGiving();
    const g = { id, code: IC.Net.newLongCode(), open: false, text: '', done: false };
    giving = g;
    const paint = () => giving === g && screen === 'give' && render();
    IC.Net.startHost(g.code, {
      getState: () => ({ meta: { name: save.name, mode: 'solo' }, coop: { profiles: {} } }),
      isPlaying: () => false,
      play() {},
      pause() {},
      onChange() {},
      onNotice() {},
      onTalk() {},
      onStatus: (s, t) => {
        g.open = s === 'open';
        g.text = t;
        if (!g.done) paint();
      },
      give: () => text,
      onGiven: () => {
        g.done = true;
        IC.State.setAway(id, true);
        paint();
        setTimeout(() => giving === g && IC.Net.stopHost(), 400);
      },
    });
    go('give');
  }
  function stopGiving() {
    if (!giving) return;
    giving = null;
    IC.Net.stopHost();
  }

  function take() {
    const code = IC.Net.cleanCode(el('menu-take').value);
    if (code.length < 8) return app.showToast('El código tiene 8 letras o números.', 'error');
    error = '';
    status = 'Buscando el otro aparato...';
    go('connecting');
    let got = false;
    IC.Net.joinGame(code, 'Otro aparato', {
      getFace: () => '',
      onStatus: (text) => {
        status = text;
        if (screen === 'connecting') render();
      },
      onRoom() {},
      onSnapshot() {},
      onSummary() {},
      onSave: (text) => {
        got = receive(text, false);
        if (!got) error = 'Lo que ha llegado no es una partida válida. Actualiza el juego en los dos aparatos y prueba otra vez.';
        if (!got) go('take');
        return got;
      },
      onEnd: (reason) => {
        if (got) return;
        error = /La sala|amigo/.test(reason) ? 'El otro aparato no contesta. Comprueba que tiene el código en pantalla y prueba otra vez.' : reason;
        go('take');
      },
    });
  }

  // Ha llegado una partida, o vas a seguir la copia de otro. Si jugabais varios, primero eliges personaje
  function receive(text, copy) {
    const state = IC.Relay.read(text);
    if (!state) return false;
    coming = { text, state, copy };
    if (IC.Relay.people(state).length > 1) go('who');
    else setTimeout(() => settle('host'), 0);
    return true;
  }
  function settle(id) {
    const state = IC.Relay.settle(coming.text, id, IC.Net.playerId());
    if (!state) {
      error = 'No se ha podido guardar en este aparato. Puede que no quede sitio: borra alguna partida que no uses.';
      go('saves');
      return;
    }
    coming = null;
    app.showToast('Partida lista. Sigues donde estaba.', 'success');
    openNow(state.meta.id);
  }

  function start(state) {
    IC.Coop.ensureCoop(state).hostPid = IC.Net.playerId();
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
        open(id);
        break;
      }
      case 'play-anyway':
        openNow(asking.save.id);
        break;
      case 'give':
        give(id);
        break;
      case 'copy-play':
        if (!receive(IC.Relay.copyText(id), true)) app.showToast('No se pudo abrir esta copia.', 'error');
        break;
      case 'copy-delete':
        if (confirmDelete === `c:${id}`) {
          IC.Relay.dropCopy(id);
          go('saves');
        } else {
          confirmDelete = `c:${id}`;
          render();
        }
        break;
      case 'who-pick':
        settle(id);
        break;
      case 'iam':
        IC.Net.claim(id);
        break;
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
    else if (form.dataset.form === 'take') take();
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
    // Vienes de tocar «Pasar esta partida» jugando
    const pass = sessionStorage.getItem('ic_pasar');
    sessionStorage.removeItem('ic_pasar');
    if (pass) give(pass);
  }

  IC.Menu = { init, hide, showRoom, refresh, resume };
})(window);
