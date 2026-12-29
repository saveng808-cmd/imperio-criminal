// Imperio Criminal — main.js
// Punto de entrada: inicialización, cálculo offline, eventos UI de las 4 Eras y bucle de 1s.

(function (global) {
  'use strict';
  const IC = global.ImperioCriminal;

  let state = null;
  let lastStructuralRenderSig = '';
  let draggingCan = null;

  function computeStructuralSignature(s) {
    return JSON.stringify({
      era: s.era,
      coop: IC.Coop.getPresence(s),
      talk: IC.Talk.signature(s),
      mates: IC.Coop.mates(s),
      tut: s.tutorialStep,
      vMin: Math.floor(s.worldMinutes || 570), // Lo que falta para una cita o una patrulla, siempre al minuto
      vPhase: IC.State.getDayPhase(s.worldMinutes || 570).id,
      skills: s.skills ? [s.stats, s.skills.act && s.skills.act.id, IC.Skills.STATS.map((id) => Math.floor(((s.skills.t[id] || {}).xp || 0) * 20)), JSON.stringify((s.own || {}).gun || 0), IC.Gun.open(s)] : 0,
      cash: Math.floor(s.cash),
      loc: s.street.location,
      emp: s.street.activeEmployer,
      trav: s.street.travelingTo ? s.street.travelingTo.endsAt : 0,
      mattress: s.street.mattressCash,
      grams: IC.State.getTotalGrams(s),
      slotsSig: JSON.stringify(s.street.slots || []),
      empSig: JSON.stringify(s.street.employers),
      lab: IC.Lab.signature(s),
      growSig: JSON.stringify({
        plants: Object.values(IC.Catalog.GROW_PLOTS).flat().map((id) => {
          const b = s.grow && s.grow[id];
          if (!b) return 0;
          return [
            b.status,
            b.diseaseId || '',
            b.fertilizerId || '',
            b.trimmed ? 1 : 0,
            b.training || '',
            (b.snippedBuds || []).length,
            (b.deadLeaves || []).join(''),
            Math.floor((b.hydration || 0) / 10),
            Math.floor((b.careScore || 0) / 5),
            Math.floor(IC.Actions.getGrowPct(b) / 2),
            Math.floor((b.ripeV || 0) / 60),
            b.know || 0,
            b.status === 'drying' ? Math.floor((s.worldMinutes - b.dryStartV) / Math.max(1, (b.dryEndV - b.dryStartV) / 8)) : 0,
          ];
        }),
        up: s.grow ? [s.grow.upgrades, s.grow.rooms] : 0,
        garden: s.garden ? [s.garden.lvl, Math.floor(s.garden.xp * 20), s.garden.tipDay] : 0,
        sup: s.grow && s.grow.supplies ? s.grow.supplies : 0,
        seeds: s.grow && s.grow.seeds ? s.grow.seeds : 0,
        shop: s.grow && s.grow.shop ? [s.grow.shop.seeds, s.grow.shop.supplies, s.grow.shop.nextV] : 0,
      }),
      phoneSig: s.phone.messages.map((m) => `${m.id}:${m.status}:${m.vetResult || ''}:${(m.chatLog || []).length}:${m.counterOffer ? m.counterOffer.price : 0}`).join(','),
      phoneContacts: (s.phone.contacts || []).map((c) => `${c.id}:${c.trust}:${c.ghosted ? 1 : 0}:${c.cooldownUntilV || 0}:${c.mine || c.by || ''}`).join(','),
      uwCount: (s.phone.underworldContacts || []).length,
      phoneApp: s.phone.activeApp,
      face: s.face,
      mate: IC.MatesUI.signature(),
      live: [IC.Live.signature(s), IC.LiveUI.signature()],
      patio: IC.Patio.signature(s),
      market: IC.Market.signature(s),
      police: IC.PoliceUI.signature(s),
      tons: s.exports.tonsStock,
      ships: s.exports.activeShipments.map((x) => x.id),
      cityDel: (s.cityDeliveries || []).map((x) => x.id),
      vault: Math.floor(s.buildings.tapaderaVault),
      upg: s.buildings.upgrading ? s.buildings.upgrading.endsAt : 0,
      jobs: IC.JobsUI.signature(s),
      quests: IC.Quests.signature(s),
      pending: s.pendingEvent ? s.pendingEvent.eventId : '',
      injured: s.injuredUntil > IC.State.nowSec(),
      crew: IC.Crew.signature(s),
      hench: s.henchmen.map((h) => [h.id, h.activeRoute ? h.activeRoute.endsAt : 0, Math.floor(h.pendingCash || 0)]),
      staff: IC.Staff.signature(s),
      trade: IC.Trade.signature(s),
      own: IC.Own.signature(s),
      brew: IC.Brew.signature(s),
      team: IC.Team.signature(s),
      foe: IC.Foe.signature(s),
      pirri: IC.Pirri.signature(s),
      tax: Math.floor(s.pendingDistrictTax),
      war: IC.War.signature(s),
      genes: IC.Breed.signature(s),
      road: IC.Road.signature(s),
      climb: IC.Climb.signature(s),
      dealers: IC.Supplier.signature(s),
      barrio: IC.Barrio.signature(s),
      deals: IC.Deals.signature(s),
      logLen: s.log.length > 0 ? s.log[0].ts : 0,
    });
  }

  // Los desplegables y casillas de la ficha de tu gente
  const planNow = (plotId) => IC.Staff.planOf(state, plotId);
  const CREW_FIELDS = {
    'room-seed': (el, id) => handleActionResult(IC.Actions.setRoomPlan(state, id, el.value, planNow(id).fertId), 'click'),
    'room-fert': (el, id) => handleActionResult(IC.Actions.setRoomPlan(state, id, planNow(id).strainId, el.value), 'click'),
    'room-give': (el, id) => el.value && handleActionResult(IC.Actions.setRoomKeeper(state, el.value, id), 'click'),
    'room-keeper': (el, id) => handleActionResult(IC.Actions.setRoomKeeper(state, id, el.value), 'click'),
    'keeper-shops': (el, id) => handleActionResult(IC.Actions.setKeeperShops(state, id, el.checked), 'click'),
    'auto-bribe': (el, id) => handleActionResult(IC.Actions.setAutoBribe(state, id, el.checked), 'click'),
    'staff-guard': (el, id) => handleActionResult(IC.Actions.guardCrew(state, id, el.value.split(':')[1] || ''), 'click'),
    'contact-seller': (el, id) => el.value && handleActionResult(IC.Actions.setContactSeller(state, id, el.value), 'click'),
    'trip-set': (el, id) => {
      IC.TradesUI.set(id, el.dataset.field, el.type === 'checkbox' ? el.checked : el.value);
      IC.View.renderActiveTab(state, IC.State.nowSec());
    },
  };

  // De invitado la respuesta llega del anfitrión un instante después; en solitario es inmediata
  function whenDone(res, fn) {
    if (res && res.pending) res.onDone(fn);
    else fn(res);
  }

  // Lo que empiezas tú y se juega en su pantalla: se quita de en medio lo demás
  const ownDone = (res) =>
    whenDone(res, (real) => {
      if (real.ok) {
        IC.Phone.toggle(false);
        IC.CrewUI.close();
      }
      handleActionResult(real, 'click');
    });

  // Lo que se manda desde el laboratorio. after: lo que se queda a medias en su pantalla y ya no hace falta
  const runLab = (res, sfx, after) =>
    whenDone(res, (real) => {
      if (real.ok && after) after();
      handleActionResult(real, sfx);
    });

  // Escribes en un chat: tu frase sale al momento y la respuesta tarda un poco, como en cualquier móvil
  function replyLater(msgId, action, args, sfx, face) {
    IC.Phone.beginReply(state, msgId, face);
    whenDone(action(state, ...args), (res) => {
      if (!res.ok) {
        IC.Phone.endReply();
        handleActionResult(res);
        return;
      }
      if (IC.FX) IC.FX.playSfx('click');
      IC.Phone.render(state);
      setTimeout(() => {
        IC.Phone.endReply();
        // El propio chat ya cuenta lo que ha pasado
        handleActionResult(Object.assign({}, res, { message: '' }), typeof sfx === 'function' ? sfx(res) : sfx);
        showIfHere(msgId);
      }, 900 + Math.random() * 500);
    });
  }

  function handleActionResult(res, sfxKind, anchorEl, floatLabel, floatColor) {
    if (!res) return;
    if (res.pending) {
      // El botón puede haberse redibujado cuando llegue la respuesta: se guarda dónde estaba
      const rect = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : null;
      const anchor = rect ? { getBoundingClientRect: () => rect } : null;
      res.onDone((real) => handleActionResult(real, sfxKind, anchor, floatLabel, floatColor));
      return;
    }
    if (IC.FX) {
      IC.FX.playSfx(res.raid ? 'alert' : res.eraUp ? 'upgrade' : res.ok ? sfxKind || 'click' : 'click');
      if (res.ok && floatLabel) {
        IC.FX.spawnFloatingText(floatLabel, floatColor || 'amber', anchorEl);
      }
    }
    if (res.message) IC.View.showToast(res.message, res.ok ? 'success' : 'error');
    if (res.raid) {
      IC.View.showToast(`¡REDADA! Pierdes ${res.raid.lostCash.toLocaleString('es-ES', { useGrouping: 'always' })}€ y quedas herido.`, 'error');
    }
    // Para llegar a algún sitio tiene que pasar el tiempo
    if (state.timeScale === 0 && ((state.street && state.street.travelingTo) || res.needsTime)) togglePause();
    const now = IC.State.nowSec();
    IC.View.renderAll(state, now);
    IC.View.renderEventModal(state, now);
    const bpModal = document.getElementById('modal-backpack');
    if (bpModal && !bpModal.classList.contains('hidden')) {
      IC.View.renderBackpackModal(state);
    }
    const dealerModal = document.getElementById('modal-dealer');
    if (dealerModal && !dealerModal.classList.contains('hidden')) {
      IC.View.renderDealerModal(state, IC.View.getActiveDealerId(), true);
    }
    IC.GrowShop.refresh(state);
    IC.StreetUI.refresh();
    IC.BreedUI.refresh(state);
    IC.SkillsUI.refresh(state);
    lastStructuralRenderSig = computeStructuralSignature(state);
    refreshPolice();
  }

  // Entrenar: la ventana manda cada acierto y aquí se cuenta
  function openTraining(id) {
    IC.Phone.toggle(false);
    IC.TrainUI.open(id, {
      state: () => state,
      rep: (kind) => IC.Actions.trainRep(state, kind),
      stop: () => handleActionResult(IC.Actions.stopTraining(state), 'click'),
      done: (res) => handleActionResult(Object.assign({}, res, { message: '' }), 'click'),
      whenDone,
    });
  }

  // La patrulla de la escena al día y, si te paran o estás en un encargo, su ventana delante
  function refreshPolice() {
    IC.PoliceUI.refresh(state, (res) => handleActionResult(res, 'click'));
    refreshJobs();
    IC.QuestsUI.refresh(state);
    IC.TrainUI.refresh(state);
    IC.HomeUI.refresh(state);
    IC.Bags.refresh(state);
    IC.ConsignUI.refresh();
    IC.HqUI.refresh(state);
    IC.MapUI.refresh(state);
    IC.HaggleUI.refresh(state);
    IC.DealsUI.refresh(state);
    IC.TeamUI.refresh(state);
    IC.BarrioUI.refresh(state);
    IC.LiveUI.refresh(state);
    IC.BoardUI.refresh(state);
    IC.RoadUI.refresh(state, (name) => handleActionResult(IC.Actions.nameCartel(state, name), 'stamp'));
    IC.ClimbUI.refresh(state, () => handleActionResult(IC.Actions.closeClimb(state), 'click'));
  }
  function refreshJobs() {
    IC.JobsUI.refresh(state, (res) => {
      handleActionResult(res, 'click');
      // La escena era de una misión y ha salido bien: seguís hablando
      const end = res.opx && res.opx.end;
      if (end && end.team) IC.TeamUI.open(state);
      if (end && end.questUid) IC.QuestsUI.open(state, end.questUid);
    });
  }
  const inWindow = () => IC.PoliceUI.isOpen() || IC.JobsUI.isOpen() || IC.QuestsUI.isOpen() || IC.RoadUI.isOpen() || IC.ClimbUI.isOpen() || IC.CamsUI.isOpen() || IC.OwnUI.isOpen() || IC.BrewUI.isOpen() || IC.TeamUI.isOpen() || IC.BeltUI.isOpen() || IC.HaggleUI.busy() || IC.DealsUI.isOpen() || IC.Bags.isOpen();

  // El mapa de viajar. id: el sitio que quieres mirar, si ya lo sabes
  function openMap(id) {
    if (IC.FX) IC.FX.playSfx('click');
    IC.Phone.toggle(false);
    IC.MapUI.open(state, id);
  }

  // Ir a un sitio de la ciudad, estés donde estés. btn: lo que has pulsado
  function travelTo(id, btn) {
    const there = state.street.location === id && !state.street.travelingTo;
    bagTrip = null;
    IC.Bags.close();
    IC.View.closeBackpackModal();
    IC.View.leaveHq(state);
    IC.SkillsUI.close();
    if (there || !btn || btn.closest('.sk')) window.scrollTo({ top: 0, behavior: 'smooth' });
    IC.View.setTab('sede', state);
    IC.Phone.toggle(false); // Guarda el móvil al desplazarte para ver la escena entera
    if (btn && btn.classList.contains('ph-banner')) btn.remove();
    // Si ya estás allí no hay viaje: basta con enseñarte la escena
    if (there) {
      IC.MapUI.close();
      if (IC.FX) IC.FX.playSfx('click');
      return;
    }
    setOff(id, btn);
  }
  // Cómo va el viaje ya se ve en el mapa: solo se avisa si no puedes ir
  function setOff(id, btn) {
    whenDone(IC.Actions.travelToLocation(state, id, IC.State.nowSec()), (res) => handleActionResult(res.ok ? Object.assign({}, res, { message: '' }) : res, 'click', btn));
  }

  // La mesa de embolsar solo está en el piso: si estás en la calle, vas y se abre al llegar
  let bagTrip = null; // Para qué cita y con qué hierba: [id, variedad|calidad]
  function openBags(msgId, lotKey) {
    IC.Phone.toggle(false);
    IC.View.closeBackpackModal();
    IC.Bags.open(state, msgId, lotKey, (res) => handleActionResult(Object.assign({}, res, res.ok ? { message: '' } : null), 'click'));
  }

  function simulateTimeSkip(seconds) {
    if (IC.Coop.onlineCount() > 0) {
      IC.View.showToast('No puedes adelantar el tiempo con invitados dentro.', 'error');
      return;
    }
    const shift = Math.max(1, seconds);
    state.lastTickTs -= shift;
    state.lastEnergyTs -= shift;
    state.lastHourlyTs -= shift;
    state.lastLoyaltyTs -= shift;

    if (state.injuredUntil > 0) state.injuredUntil -= shift;
    if (state.buildings.upgrading) {
      state.buildings.upgrading.startedAt -= shift;
      state.buildings.upgrading.endsAt -= shift;
    }
    state.exports.activeShipments.forEach((s) => {
      s.startedAt -= shift;
      s.endsAt -= shift;
    });
    (state.cityDeliveries || []).forEach((d) => {
      d.startedAt -= shift;
      d.endsAt -= shift;
    });
    ['patrulleroUntil', 'sargentoUntil', 'inspectorUntil', 'comisarioUntil'].forEach((k) => {
      if (state.police[k] > 0) state.police[k] -= shift;
    });
    Object.keys(state.police.opCooldowns).forEach((k) => {
      if (state.police.opCooldowns[k] > 0) state.police.opCooldowns[k] -= shift;
    });
    if (state.police.activeEffects.precintar) state.police.activeEffects.precintar.endsAt -= shift;
    if (state.police.activeEffects.orden_captura) state.police.activeEffects.orden_captura.endsAt -= shift;
    state.henchmen.forEach((h) => {
      if (h.activeRoute) {
        h.activeRoute.startedAt -= shift;
        h.activeRoute.endsAt -= shift;
      }
    });

    const now = IC.State.nowSec();
    const summary = IC.Tick.processTick(state, now, true);
    IC.State.saveState(state);
    document.getElementById('modal-tools').classList.add('hidden');
    if (IC.FX) IC.FX.playSfx(summary.raidTriggered ? 'alert' : 'upgrade');
    IC.View.renderAll(state, now);
    if (state.pendingEvent) IC.View.renderEventModal(state, now);
    else IC.View.showOfflineModal(summary);
    lastStructuralRenderSig = computeStructuralSignature(state);
  }

  // --- VELOCIDAD DEL TIEMPO ---
  let lastSpeed = 1;

  function setSpeed(scale) {
    if (!playing || !IC.State.TIME_SCALES.includes(scale)) return;
    if (scale === 0 && IC.Deal.isOpen()) {
      IC.View.showToast('En mitad de un pase no puedes parar el tiempo.', 'error');
      return;
    }
    if (scale > 0) lastSpeed = scale;
    state.timeScale = scale;
    IC.State.setClockScale(scale);
    if (IC.FX) IC.FX.playSfx('click');
    IC.State.saveState(state);
    IC.View.renderHeader(state, IC.State.nowSec());
  }

  const togglePause = () => setSpeed(state.timeScale === 0 ? lastSpeed : 0);

  function bindTimeControls() {
    document.getElementById('time-controls').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-speed]');
      if (!btn) return;
      const scale = Number(btn.dataset.speed);
      if (scale === 0) togglePause();
      else setSpeed(scale);
    });
    document.addEventListener('keydown', (e) => {
      if (!playing || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.target.closest('input, textarea, select, [contenteditable]')) return;
      if (e.code === 'Space') {
        if (e.target.matches('button:focus-visible')) return; // Quien navega con teclado sigue pulsando botones
        e.preventDefault();
        togglePause();
      } else if (e.key === '1') setSpeed(0.5);
      else if (e.key === '2') setSpeed(1);
      else if (e.key === '3') setSpeed(2);
    });
  }

  function bindEvents() {
    bindTimeControls();
    IC.HaggleUI.init({ state: () => state, whenDone, done: handleActionResult });
    IC.TalkUI.init({ state: () => state, toast: IC.View.showToast, refresh: refreshAll });
    IC.FaceUI.init({ state: () => state, act: (res) => handleActionResult(res) });
    IC.MatesUI.init({ state: () => state, act: (res, btn) => handleActionResult(res, 'stamp', btn), refresh: refreshAll });
    IC.BoardUI.init({ state: () => state, whenDone, act: (res, sfx) => handleActionResult(res, sfx || 'click') });
    IC.PatioUI.init({ state: () => state, whenDone, act: (res, sfx) => handleActionResult(res, sfx || 'click') });
    IC.LiveUI.init({ state: () => state, whenDone, act: (res, sfx) => handleActionResult(res, sfx || 'click'), travel: (id) => travelTo(id), refresh: refreshAll });
    IC.DealsUI.init({
      state: () => state,
      whenDone,
      done: handleActionResult,
      reply: (action, args, sfx, face) => replyLater('', action, args, sfx, face),
      chat(face) {
        IC.Phone.openChat(state, face);
        IC.Phone.toggle(true);
      },
      tab() {
        IC.CrewUI.setView('negocios');
        if (IC.View.getTab() !== 'banda') IC.View.setTab('banda', state);
        IC.Phone.toggle(false);
        IC.View.renderActiveTab(state, IC.State.nowSec());
      },
      paint() {
        IC.Phone.render(state);
        IC.View.renderActiveTab(state, IC.State.nowSec());
      },
    });
    document.getElementById('tabs-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      if (IC.FX) IC.FX.playSfx('click');
      // Tocar «Barrio» desde dentro del local o del laboratorio es salir a la calle
      if (btn.dataset.tab === 'sede' && IC.View.getTab() === 'sede' && IC.View.isInside()) IC.View.leaveHq(state);
      IC.View.setTab(btn.dataset.tab, state);
      IC.Phone.render(state);
    });

    document.getElementById('btn-open-backpack').addEventListener('click', () => {
      if (IC.FX) IC.FX.playSfx('click');
      IC.View.openBackpackModal(state);
    });
    document.getElementById('btn-close-backpack').addEventListener('click', () => {
      if (IC.FX) IC.FX.playSfx('click');
      IC.View.closeBackpackModal();
    });
    document.getElementById('modal-backpack').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backpack') IC.View.closeBackpackModal();
    });
    document.getElementById('modal-dealer').addEventListener('click', (e) => {
      if (e.target.id === 'modal-dealer') IC.View.closeDealerModal();
    });
    document.getElementById('modal-crew').addEventListener('click', (e) => {
      if (e.target.id === 'modal-crew') IC.CrewUI.close();
    });
    document.getElementById('modal-stash').addEventListener('click', (e) => {
      if (e.target.id === 'modal-stash') IC.HomeUI.closeStash();
    });
    document.getElementById('modal-bed').addEventListener('click', (e) => {
      if (e.target.id === 'modal-bed') IC.HqUI.closeBed();
    });
    IC.BreedUI.bind(() => state);
    document.getElementById('modal-growshop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-growshop') IC.GrowShop.close();
    });

    document.getElementById('modal-map').addEventListener('click', (e) => {
      if (e.target.id === 'modal-map') IC.MapUI.close();
    });

    document.getElementById('btn-toggle-phone').addEventListener('click', () => {
      if (IC.FX) IC.FX.playSfx('click');
      IC.Phone.toggle();
      IC.Phone.render(state);
    });
    document.getElementById('btn-close-phone').addEventListener('click', () => {
      if (IC.FX) IC.FX.playSfx('click');
      IC.Phone.toggle(false);
    });
    document.addEventListener('pointerdown', () => (pressedAt = Date.now()), true);
    ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, () => setTimeout(() => (pressedAt = 0), 60), true)); // El clic llega justo después de soltar

    // Si al pulsar Escape hay otra ventana encima de la ficha de alguien, se cierra solo esa
    let overCrew = false;
    document.addEventListener('keydown', () => (overCrew = !!document.querySelector('.modal-backdrop:not(.hidden):not(#modal-crew), .cm:not(.hidden), .ms-modal:not(.hidden)')), true);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (IC.PoliceUI.stay(state)) return; // Primero, el aviso de la patrulla
        if (IC.ConsignUI.isOpen()) {
          IC.ConsignUI.close();
          return;
        }
        if (IC.HudUI.closeTip() || IC.PlantUI.closeTip() || IC.MapUI.close()) return;
        if (!overCrew) IC.CrewUI.close();
        IC.Phone.toggle(false);
        IC.Deal.close();
        IC.QuestsUI.hide();
        IC.View.closeBackpackModal();
        IC.View.closeDealerModal();
        IC.GrowShop.close();
        IC.BreedUI.close();
        IC.FaceUI.close();
        IC.SkillsUI.close();
        IC.HomeUI.closeStash();
        IC.HqUI.closeBed();
        IC.BoardUI.close();
        IC.Fresh.close();
        IC.StreetUI.close();
        IC.View.hideWeedTooltip();
      }
    });

    // Tooltip flotante instantáneo al pasar el ratón por cualquier variedad de hierba en el móvil
    document.addEventListener('mouseover', (e) => {
      const tag = e.target.closest('.weed-inline-tag');
      if (tag) {
        IC.View.showWeedTooltip(state, tag.dataset.weedStrain, tag.dataset.weedQuality, e.clientX, e.clientY);
      }
    });
    document.addEventListener('mousemove', (e) => {
      if (e.target.closest && e.target.closest('.weed-inline-tag')) {
        IC.View.positionWeedTooltip(e.clientX, e.clientY);
      }
    });
    document.addEventListener('mouseout', (e) => {
      const tag = e.target.closest('.weed-inline-tag');
      if (tag && (!e.relatedTarget || !tag.contains(e.relatedTarget))) {
        IC.View.hideWeedTooltip();
      }
    });

    document.getElementById('btn-toggle-mute').addEventListener('click', (e) => {
      if (!IC.FX) return;
      const muted = IC.FX.toggleMute();
      e.currentTarget.classList.toggle('is-off', muted);
      if (!muted) IC.FX.playSfx('click');
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      const now = IC.State.nowSec();

      switch (action) {
        // Era 0 + Móvil Desechable + Localizaciones
        case 'phone-tab':
          if (id === 'maps') {
            openMap();
            break;
          }
          if (IC.FX) IC.FX.playSfx('click');
          // La barra de abajo, si ya estás en el inicio, guarda el móvil
          if (btn.classList.contains('ph-homebar') && document.querySelector('#phone-screen-body.is-home, #phone-screen-body .is-home, .ph .is-home')) {
            IC.Phone.toggle(false);
            break;
          }
          state.phone.activeApp = id;
          if (id === 'patio') IC.PatioUI.enter(state);
          IC.Phone.closeChat(state);
          IC.State.saveState(state);
          break;
        case 'open-patio':
          if (IC.FX) IC.FX.playSfx('click');
          btn.remove();
          state.phone.activeApp = 'patio';
          IC.Phone.closeChat(state);
          IC.Phone.toggle(true);
          IC.PatioUI.enter(state, id);
          break;
        case 'ph-person':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.showPerson(state, id);
          break;
        case 'ph-person-back':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.showPerson(state, null);
          break;
        case 'open-chat':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.openChat(state, id);
          break;
        case 'open-notif-chat':
          if (IC.FX) IC.FX.playSfx('click');
          btn.remove();
          IC.Phone.toggle(true);
          IC.Phone.openChat(state, id);
          break;
        case 'open-talk':
          if (IC.FX) IC.FX.playSfx('click');
          IC.CoopUI.close();
          IC.TalkUI.open(state);
          break;
        case 'close-chat':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.closeChat(state);
          break;
        case 'phone-vet':
          handleActionResult(IC.Actions.vetReferralMessage(state, id, now), 'buzz', btn, '🔍 CONTRASTADO', 'amber');
          break;
        case 'phone-accept':
          whenDone(IC.Actions.acceptPhoneMessage(state, id, now), (res) => {
            handleActionResult(res, 'click', btn, '📱 ACEPTADO', 'green');
            showIfHere(id);
          });
          break;
        case 'phone-block':
          handleActionResult(IC.Actions.blockPhoneContact(state, id, now), 'stamp', btn, '🚫 BLOQUEADO', 'red');
          break;
        case 'phone-decline':
          replyLater(id, IC.Actions.declinePhoneMessage, [id], 'click');
          break;
        case 'phone-answer':
          replyLater(id, IC.Actions.answerClient, [id, btn.dataset.choice, now], (res) => (res.accepted ? 'cash' : 'click'));
          break;
        case 'petty-answer':
          replyLater(id, IC.Actions.answerPetty, [id, btn.dataset.choice], (res) => (res.gained > 0 ? 'cash' : 'click'));
          break;
        // Tu oficio (core/trade.js)
        case 'trade-answer':
          replyLater(id, IC.Actions.answerTrade, [id, btn.dataset.choice], (res) => {
            if (res.go) {
              IC.Phone.toggle(false);
              IC.CrewUI.setView('contratar', res.go);
              IC.View.setTab('banda', state);
              window.scrollTo({ top: 0 });
            }
            return 'click';
          });
          break;
        // Lo que haces tú: viajes, deudas, ronda y caja (core/own.js)
        case 'own-tab':
          if (IC.FX) IC.FX.playSfx('click');
          IC.OwnUI.setTab(id);
          IC.CrewUI.setView('gente');
          if (btn.dataset.choice) IC.CrewUI.select(btn.dataset.choice);
          IC.View.renderActiveTab(state, now);
          break;
        case 'own-visit':
          ownDone(IC.Actions.visitDebt(state, id));
          break;
        case 'own-send':
          handleActionResult(IC.Actions.sendDebt(state, id), 'click');
          break;
        case 'own-forgive':
          handleActionResult(IC.Actions.forgiveDebt(state, id), 'click');
          break;
        case 'own-round':
          handleActionResult(IC.Actions.ownRound(state), 'stamp');
          break;
        case 'own-books':
          IC.OwnUI.open({ state: () => state, send: (...args) => IC.Actions.ownBooks(state, ...args), whenDone, done: (res) => handleActionResult(res, 'cash') });
          break;
        // Los golpes en equipo (core/team.js)
        case 'team-answer':
          if (btn.dataset.choice === 'paso') {
            handleActionResult(IC.Actions.teamPass(state, (IC.Team.jobOf(state) || {}).uid), 'click');
            break;
          }
          // Lo demás se elige en su ventana
        case 'team-open':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(false);
          IC.TeamUI.open(state);
          break;
        case 'team-close':
          IC.TeamUI.close();
          break;
        case 'team-post':
          if (IC.FX) IC.FX.playSfx('click');
          IC.TeamUI.pick(state, id);
          break;
        case 'team-take':
        case 'team-send':
        case 'team-clear': {
          const run = { 'team-take': IC.Actions.teamTake, 'team-send': IC.Actions.teamSend, 'team-clear': IC.Actions.teamClear }[action];
          whenDone(run(state, IC.TeamUI.uid(), IC.TeamUI.post(), id || ''), (res) => {
            handleActionResult(res, 'click');
            IC.TeamUI.placed(state);
          });
          break;
        }
        case 'team-pass':
        case 'team-swap':
        case 'team-go':
          whenDone({ 'team-pass': IC.Actions.teamPass, 'team-swap': IC.Actions.teamSwap, 'team-go': IC.Actions.teamGo }[action](state, IC.TeamUI.uid()), (res) => {
            handleActionResult(res, action === 'team-go' ? 'stamp' : 'click');
            IC.TeamUI.refresh(state);
          });
          break;
        case 'team-play':
          ownDone(IC.Actions.teamPlay(state, IC.TeamUI.uid()));
          break;
        // El Franquicias (core/foe.js)
        case 'foe-corner':
          if (IC.FX) IC.FX.playSfx('click');
          IC.FoeUI.select(id);
          IC.View.renderAll(state, now);
          break;
        case 'foe-visit':
          ownDone(IC.Actions.foeVisit(state, id));
          break;
        case 'foe-fight':
          ownDone(IC.Actions.foeFight(state));
          break;
        case 'foe-send':
          whenDone(IC.Actions.foeSend(state, id), (res) => handleActionResult(res, 'stamp'));
          break;
        case 'foe-answer': {
          const msg = state.phone.messages.find((m) => m.kind === 'foe' && m.wait && (m.foe === id || m.foe === 'foe'));
          replyLater(msg ? msg.id : '', IC.Actions.foeAnswer, [id, btn.dataset.choice], (res) => (res.cost > 0 ? 'cash' : 'click'));
          break;
        }
        // Tu mesa del laboratorio y las clases (core/brew.js)
        case 'brew-desk':
          if (IC.FX) IC.FX.playSfx('click');
          IC.QuestsUI.hide();
          IC.Phone.toggle(false);
          IC.LabUI.reset();
          IC.View.leaveHq(state);
          IC.OwnUI.setTab('mesa');
          IC.CrewUI.setView('gente');
          IC.CrewUI.select('jug:');
          IC.View.setTab('banda', state);
          window.scrollTo({ top: 0 });
          break;
        case 'brew-class':
        case 'brew-mix': {
          IC.QuestsUI.hide();
          const c = Object.assign({}, IC.BrewUI.chosen(state));
          IC.BrewUI.open(
            { state: () => state, send: (n) => (action === 'brew-class' ? IC.Actions.brewClass(state, n) : IC.Actions.brewMix(state, c.item, c.size, c.mat, n)), whenDone, done: (res) => handleActionResult(res, 'click') },
            action === 'brew-class' ? 'class' : 'batch'
          );
          break;
        }
        case 'brew-check':
          IC.BeltUI.open(
            { state: () => state, send: (_, bad, hits, wrong) => IC.Actions.brewFinish(state, bad, hits, wrong), whenDone, done: (res) => handleActionResult(res, 'click') },
            'yo'
          );
          break;
        case 'brew-toss':
          IC.BrewUI.reset();
          handleActionResult(IC.Actions.brewToss(state), 'click');
          break;
        case 'brew-pick':
        case 'brew-sure':
          if (IC.FX) IC.FX.playSfx('click');
          IC.BrewUI.click(action, btn);
          IC.View.renderActiveTab(state, now);
          break;
        case 'gun-buy':
          handleActionResult(IC.Actions.gunBuy(state), 'cash');
          break;
        case 'gun-carry':
          handleActionResult(IC.Actions.gunCarry(state, btn.dataset.on === '1'), 'click');
          break;
        case 'debt-answer':
          if (btn.dataset.choice === 'voy') ownDone(IC.Actions.answerDebt(state, id, 'voy'));
          else replyLater(id, IC.Actions.answerDebt, [id, btn.dataset.choice], 'click');
          break;
        case 'trade-set':
          whenDone(id ? IC.Actions.askTrade(state, id, btn.dataset.choice) : IC.Actions.setTrade(state, btn.dataset.choice), (res) => handleActionResult(res, 'stamp'));
          break;
        // Tu gente: se contesta desde el móvil o desde su ficha
        case 'crew-answer': {
          const msg = state.phone.messages.find((m) => m.issueId === id);
          if (btn.closest('.ph') && msg) replyLater(msg.id, IC.Actions.answerCrew, [id, btn.dataset.choice], (res) => (res.gained > 0 ? 'cash' : 'click'));
          else whenDone(IC.Actions.answerCrew(state, id, btn.dataset.choice), (res) => handleActionResult(res, res.gained > 0 || res.cost > 0 ? 'cash' : 'click'));
          break;
        }
        case 'crew-talk': {
          const mate = IC.Crew.byId(state, id);
          if (btn.closest('.ph') && mate) replyLater('', IC.Actions.talkCrew, [id], 'click', mate.face);
          else handleActionResult(IC.Actions.talkCrew(state, id), 'click');
          break;
        }
        case 'crew-face':
          IC.CrewUI.done();
          whenDone(IC.Actions.faceCrew(state, id, btn.dataset.choice), (res) => handleActionResult(res, res.caught ? 'alert' : 'click'));
          break;
        case 'crew-dayoff':
          handleActionResult(IC.Actions.dayOffCrew(state, id), 'click');
          break;
        case 'crew-panel':
          if (IC.FX) IC.FX.playSfx('click');
          IC.CrewUI.togglePanel(id, btn.dataset.choice);
          IC.View.renderActiveTab(state, now);
          break;
        // Las secciones de la banda y los oficios al contratar
        case 'crew-view':
        case 'hire-trade':
        case 'bk-range':
        case 'bk-table':
          if (IC.FX) IC.FX.playSfx('click');
          if (action === 'crew-view') {
            IC.CrewUI.setView(id, btn.dataset.role);
            if (IC.View.getTab() !== 'banda') {
              IC.View.setTab('banda', state);
              window.scrollTo({ top: 0 });
            }
            IC.Phone.toggle(false);
          }
          if (action === 'hire-trade') IC.CrewUI.setTrade(id);
          if (action === 'bk-range') IC.BooksUI.setDays(Number(id));
          if (action === 'bk-table') IC.BooksUI.toggleTable();
          IC.View.renderActiveTab(state, now);
          break;
        // El tono con el que le hablas: lo que contesta se oye y se lee en su ficha
        case 'staff-tone':
          whenDone(IC.Actions.staffTone(state, id, btn.dataset.choice), (res) => {
            handleActionResult(res.ok ? Object.assign({}, res, { message: '' }) : res, 'click');
            const mate = res.ok && IC.Crew.byId(state, id);
            if (mate && mate.work.said && IC.FX && IC.FX.triggerSpriteTalk) IC.FX.triggerSpriteTalk('.cw-file > header .npc-sprite-frame', mate.face, mate.work.said.back, mate.name);
          });
          break;
        case 'open-cams':
          IC.Phone.toggle(false);
          IC.CamsUI.open({ state: () => state, send: (seen) => IC.Actions.inspectStaff(state, seen), whenDone, done: (res) => handleActionResult(res, 'click') });
          break;
        case 'room-free':
          handleActionResult(IC.Actions.setRoomKeeper(state, id, ''), 'click');
          break;
        case 'trip-dest':
          if (IC.FX) IC.FX.playSfx('click');
          IC.TradesUI.set(id, 'dest', btn.dataset.choice);
          IC.View.renderActiveTab(state, now);
          break;
        case 'trip-go': {
          const trip = IC.TradesUI.trip(state, id);
          if (trip && id === IC.Own.YO) ownDone(IC.Actions.ownTrip(state, trip.lot, trip.grams, trip.dest, trip.method));
          else if (trip) handleActionResult(IC.Actions.sendStaffTrip(state, id, trip.lot, trip.grams, trip.dest, trip.method, !!trip.again), 'stamp');
          break;
        }
        case 'trip-stop':
          handleActionResult(IC.Actions.stopStaffTrips(state, id), 'click');
          break;
        case 'job-open':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(false);
          IC.ConsignUI.show(() => state, id, btn.dataset.lot);
          break;
        case 'job-do': {
          const c = IC.ConsignUI.chosen();
          if (c) whenDone(IC.Actions.giveSellJob(state, c.who, c.key, c.n, c.always), (res) => {
            handleActionResult(res, 'stamp');
            if (res.ok) IC.ConsignUI.close();
          });
          break;
        }
        case 'job-drop':
          handleActionResult(IC.Actions.dropSellJob(state, id, btn.dataset.lot), 'click');
          break;
        case 'store-spare':
          handleActionResult(IC.Actions.setStoreSpare(state, !!id), 'click');
          break;
        case 'store-hold':
          handleActionResult(IC.Actions.toggleStoreHold(state, id), 'click');
          break;
        case 'crew-pick':
        case 'crew-file':
          if (IC.FX) IC.FX.playSfx('click');
          IC.CrewUI.select(id);
          if (action === 'crew-file') {
            IC.Phone.toggle(false);
            IC.View.setTab('banda', state);
          }
          IC.View.renderActiveTab(state, now);
          break;
        case 'crew-step':
        case 'crew-tab':
        case 'crew-only':
          if (IC.FX) IC.FX.playSfx('click');
          if (action === 'crew-step') IC.CrewUI.select(id, true);
          else if (action === 'crew-tab') IC.CrewUI.setPane(id);
          else IC.CrewUI.setOnly(id);
          IC.View.renderActiveTab(state, now);
          break;
        case 'crew-close':
          if (IC.FX) IC.FX.playSfx('click');
          IC.CrewUI.close();
          break;
        case 'travel-loc':
          travelTo(id, btn);
          break;
        case 'live-open':
          if (IC.FX) IC.FX.playSfx('click');
          IC.LiveUI.open();
          break;
        case 'live-answer': {
          const msg = state.phone.messages.find((m) => m.liveId === id);
          if (msg) replyLater(msg.id, IC.Actions.answerLive, [id, btn.dataset.choice], 'click');
          break;
        }
        case 'stash-mattress':
          handleActionResult(IC.Actions.stashMattressCash(state, id === 'all' ? Math.floor(state.cash) : Number(id)), 'cash', btn, 'A salvo', 'green');
          break;
        case 'withdraw-mattress':
          handleActionResult(id === 'all' ? IC.Actions.withdrawMattressCash(state) : IC.Actions.withdrawMattressCash(state, Number(id)), 'cash', btn, 'Lo llevas encima', 'amber');
          break;
        case 'open-stash':
          if (IC.FX) IC.FX.playSfx('click');
          IC.HomeUI.openStash(state);
          break;
        case 'close-stash':
          if (IC.FX) IC.FX.playSfx('click');
          IC.HomeUI.closeStash();
          break;
        case 'open-bags':
          if (IC.FX) IC.FX.playSfx('click');
          openBags(id, btn.dataset.lot);
          break;
        case 'go-bag':
          if (IC.Stash.atHome(state)) {
            if (IC.FX) IC.FX.playSfx('click');
            openBags(id, btn.dataset.lot);
            break;
          }
          IC.SkillsUI.close();
          IC.View.closeBackpackModal();
          IC.View.setTab('sede', state);
          IC.Phone.toggle(false);
          bagTrip = [id, btn.dataset.lot];
          setOff('piso', btn);
          break;
        case 'hud-tip':
          if (IC.FX) IC.FX.playSfx('click');
          IC.HudUI.tip(state, id, btn);
          break;
        case 'pt-tip':
          if (IC.FX) IC.FX.playSfx('click');
          IC.PlantUI.tip(state, id, btn);
          break;
        case 'pt-gear':
          if (IC.FX) IC.FX.playSfx('click');
          IC.PlantUI.pickGear(btn.dataset.plot, id);
          IC.View.renderActiveTab(state, now);
          break;
        case 'open-map':
          openMap(id);
          break;
        case 'close-map':
          if (IC.FX) IC.FX.playSfx('click');
          IC.MapUI.close();
          break;
        case 'map-pick':
          if (IC.FX) IC.FX.playSfx('click');
          IC.MapUI.pick(state, id);
          break;
        case 'rest-piso':
          handleActionResult(IC.Actions.restInApartment(state, now), 'upgrade', btn, `+${IC.Skills.restGain(state.stats.fuerza)}⚡ · +45m`, 'amber');
          break;
        case 'sleep-morning':
          IC.HqUI.closeBed();
          handleActionResult(IC.Actions.sleepUntilMorning(state), 'upgrade', btn, '🌅 09:00', 'amber');
          break;
        case 'wait-meetup': {
          const msgRef = state.phone.messages.find((m) => m.id === id);
          whenDone(IC.Actions.waitUntilMeetup(state, id), (res) => {
            handleActionResult(res, 'click', btn, '⌚ LLEGÓ', 'green');
            if (res.ok && msgRef && IC.FX && IC.FX.triggerSpriteTalk) {
              const cardSprite = document.querySelector(`.scene-client-card .npc-sprite-frame[data-sprite-seed="${msgRef.contactId || msgRef.sender}"]`);
              IC.FX.triggerSpriteTalk(cardSprite, msgRef.contactId || msgRef.sender, `Ey, ¿traes lo mío?`, msgRef.sender);
            }
          });
          break;
        }
        case 'open-deal':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(false);
          if (state.timeScale === 0) togglePause(); // En la calle el tiempo corre
          IC.Deal.open(state, id, (res) =>
            // La propia ventana cuenta cómo ha ido; el aviso solo hace falta si algo se tuerce
            handleActionResult(Object.assign({}, res, res.outcome ? { message: '' } : null), res.betrayalTriggered ? 'alert' : res.netCash > 0 ? 'cash' : 'click')
          );
          break;
        case 'collect-client-debt': {
          whenDone(IC.Actions.collectClientDebt(state, id, now), (res) =>
            handleActionResult(res, 'cash', btn, res.ok ? `+${IC.State.dots(res.netCash)}€` : '', 'green')
          );
          break;
        }
        // Proveedores independientes (Modal estilo GTA CW x Papers, Please)
        case 'open-dealer':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(false); // En pantallas estrechas el móvil taparía la mesa
          IC.View.openDealerModal(state, id);
          break;
        case 'close-dealer':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.closeDealerModal();
          break;
        case 'dl-tip':
          IC.DealerUI.tip(state, id, btn);
          break;
        case 'dealer-meet':
          whenDone(IC.Actions.greetDealer(state, IC.View.getActiveDealerId(), id), (res) => handleActionResult(res, 'stamp', btn));
          break;
        case 'dealer-select-slot':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.selectDealerSlot(state, id);
          break;
        case 'dealer-qty':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.setDealerOrderGrams(state, Number(btn.dataset.grams));
          break;
        case 'dealer-buy':
          handleActionResult(
            IC.Actions.buyFromDealer(state, IC.View.getActiveDealerId(), id, Number(btn.dataset.grams), now),
            'cash',
            btn,
            `+${btn.dataset.grams}g`,
            'green'
          );
          break;
        case 'dealer-credit':
          handleActionResult(
            IC.Actions.requestDealerCredit(state, IC.View.getActiveDealerId(), id, Number(btn.dataset.grams), now),
            'stamp',
            btn,
            `+${btn.dataset.grams}g FIADO`,
            'amber'
          );
          break;
        case 'dealer-pay-debt':
          handleActionResult(
            IC.Actions.payDealerDebt(state, id || IC.View.getActiveDealerId(), now),
            'cash',
            btn,
            'DEUDA PAGADA',
            'green'
          );
          break;
        case 'dealer-deliver-contra': {
          whenDone(IC.Actions.deliverContrabandToCartel(state, IC.View.getActiveDealerId(), Number(id), Number(btn.dataset.grams) || 0), (res) =>
            handleActionResult(res, 'cash', btn, res.ok ? `+${res.netCash.toLocaleString('es-ES', { useGrouping: 'always' })}€` : '', 'green')
          );
          break;
        }
        case 'dealer-ask-more':
        case 'dealer-ask-rumour':
        case 'dealer-ask-strain': {
          const dealer = IC.View.getActiveDealerId();
          const what = btn.dataset.action;
          const res = what === 'dealer-ask-more' ? IC.Actions.askDealerForMore(state, dealer, now) : what === 'dealer-ask-rumour' ? IC.Actions.askDealerRumour(state, dealer, Number(id)) : IC.Actions.askDealerForStrain(state, dealer, id, now);
          whenDone(res, (r) => {
            if (r.slotId) IC.View.pickDealerSlot(r.slotId); // Lo que acaba de sacar, listo para comprarlo
            handleActionResult(r, 'click', btn);
            const bag = r.slotId && document.querySelector(`#modal-dealer .hg-lot[data-id="${r.slotId}"]`);
            // En una pantalla bajita no cabe entera: que se vean el nombre y el precio
            if (bag) bag.scrollIntoView({ block: bag.offsetHeight > bag.closest('.gs-scroll').clientHeight ? 'end' : 'nearest', behavior: 'smooth' });
          });
          break;
        }
        case 'start-grow': {
          handleActionResult(IC.Actions.startWeedGrow(state, id, btn.dataset.strain, btn.dataset.fert, now), 'upgrade', btn, '🌱 PLANTADO', 'green');
          break;
        }
        case 'open-growshop':
          if (IC.FX) IC.FX.playSfx('click');
          IC.GrowShop.open(state, btn.dataset.tab, btn.dataset.plot);
          break;
        case 'gs-room':
          if (IC.FX) IC.FX.playSfx('click');
          IC.GrowShop.setRoom(state, id);
          break;
        case 'growshop-tab':
          if (IC.FX) IC.FX.playSfx('click');
          IC.GrowShop.setTab(state, id);
          break;
        case 'gs-look':
          if (IC.FX) IC.FX.playSfx('click');
          IC.GrowShop.look(state, id);
          break;
        case 'gs-close':
          if (IC.FX) IC.FX.playSfx('click');
          IC.GrowShop.close();
          break;
        case 'gs-seed':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.setGrowStrain(btn.dataset.plot, id);
          IC.View.renderActiveTab(state, now);
          break;
        case 'gs-fert':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.setGrowFert(btn.dataset.plot, id);
          IC.View.renderActiveTab(state, now);
          break;
        case 'gs-all':
          IC.GrowShop.toggleAll();
          IC.View.renderActiveTab(state, now);
          break;
        // Nico avisa de que tiene género: en la Era I hay que ir hasta allí
        case 'gs-news':
          btn.remove();
          if (state.era >= 1 || state.street.location === 'growshop') {
            if (IC.FX) IC.FX.playSfx('click');
            IC.Phone.toggle(false);
            IC.GrowShop.open(state, 'seeds');
          } else openMap('growshop');
          break;
        case 'buy-grow-seed':
          handleActionResult(
            IC.Actions.buyGrowSeed(state, id, Number(btn.dataset.qty || 1), now),
            'cash',
            btn,
            `+${btn.dataset.qty || 1}`,
            'green'
          );
          break;
        case 'buy-grow-supply':
          handleActionResult(IC.Actions.buyGrowSupply(state, id, now), 'cash', btn, '+1', 'amber');
          break;
        case 'ask-nico':
          whenDone(IC.Actions.askNico(state), (res) => {
            handleActionResult(res, 'upgrade', btn);
            if (res.ok) IC.GrowShop.listen(state);
          });
          break;
        // Sin semillero y lejos de la tienda: al mapa, que allí lo venden
        case 'gn-shop':
          IC.BreedUI.close();
          openMap('growshop');
          break;
        case 'buy-grow-equip':
          handleActionResult(IC.Actions.upgradeGrowEquipment(state, id, btn.dataset.plot || '', now), 'upgrade', btn, '🛠 EQUIPO', 'amber');
          break;
        case 'fit-out':
          handleActionResult(IC.Actions.fitOutRoom(state, id, now), 'upgrade', btn, '🛠 MONTADO', 'amber');
          break;
        case 'apply-fert':
          handleActionResult(
            IC.Actions.applyFertilizerToPlant(state, id, btn.dataset.fert, now),
            'upgrade',
            btn,
            '🧪 FERTILIZADA',
            'green'
          );
          break;
        case 'treat-plant':
          handleActionResult(IC.Actions.treatPlantDisease(state, id, now), 'upgrade', btn, '🩺 CURADA', 'green');
          break;
        case 'open-grow-room':
          if (IC.FX) IC.FX.playSfx('click');
          if (IC.View.getTab() !== 'sede') IC.View.setTab('sede', state);
          IC.View.openGrowRoom(state, id || 'indoor');
          break;
        case 'close-grow-room':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.closeGrowRoom(state);
          break;
        // El local por dentro
        case 'enter-hq':
        case 'leave-hq':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View[action === 'enter-hq' ? 'enterHq' : 'leaveHq'](state);
          window.scrollTo({ top: 0 });
          break;
        // El laboratorio por dentro. Mientras no sea tuyo, la tarjeta donde se compra
        case 'enter-lab':
        case 'goto-lab':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(false);
          if (state.street.location !== 'piso') IC.View.showToast('Estás fuera. Vuelve al barrio para entrar en el laboratorio.', 'info');
          if (IC.Lab.isOpen(state)) IC.View.enterLab(state, id && action === 'goto-lab' ? Number(id) : -1);
          else {
            IC.View.leaveHq(state);
            IC.View.setTab('sede', state);
            IC.View.selectBuilding('enfermeria', state);
          }
          window.scrollTo({ top: 0 });
          break;
        case 'leave-lab':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.leaveHq(state);
          window.scrollTo({ top: 0 });
          break;
        case 'lab-check':
          IC.Phone.toggle(false);
          IC.BeltUI.open(
            { state: () => state, send: (i, bad, hits, wrong) => IC.Actions.labCheck(state, i, bad, hits, wrong), whenDone, done: (res) => handleActionResult(Object.assign({}, res, res.ok ? { message: '' } : {}), 'click') },
            Number(id)
          );
          break;
        case 'open-bed':
          if (IC.FX) IC.FX.playSfx('click');
          IC.HqUI.openBed(state);
          break;
        case 'close-bed':
          if (IC.FX) IC.FX.playSfx('click');
          IC.HqUI.closeBed();
          break;
        case 'goto-tab':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.setTab(id, state);
          window.scrollTo({ top: 0 });
          break;
        case 'snip-bud': {
          whenDone(IC.Actions.snipPlantBud(state, id, Number(btn.dataset.bud), now), (res) =>
            handleActionResult(res, 'snip', btn, res.trimmed ? '✂️ ¡LISTA!' : '✂️', 'amber')
          );
          break;
        }
        case 'water-plant':
          handleActionResult(IC.Actions.waterPlant(state, id, now), 'water', btn, '💧 REGADA', 'green');
          break;
        case 'water-all':
          handleActionResult(IC.Actions.waterAllPlants(state, id, now), 'water', btn, '💧 REGADAS', 'green');
          break;
        case 'train-plant':
          handleActionResult(IC.Actions.trainPlant(state, id, btn.dataset.training, now), 'snip', btn, '✂️ HECHO', 'green');
          break;
        case 'pluck-leaf':
          handleActionResult(IC.Actions.pluckDeadLeaf(state, id, Number(btn.dataset.leaf)), 'snip', btn, '🍂 +2% Cuidado', 'amber');
          break;
        case 'harvest-early':
          handleActionResult(IC.Actions.harvestEarly(state, id, now), 'snip', btn, '✂️ CORTADA', 'amber');
          break;
        case 'cut-dry-plant':
          handleActionResult(IC.Actions.cutAndDryPlant(state, id, false, now), 'stamp', btn, '✂️ SECANDO', 'amber');
          break;
        case 'cut-wet-plant':
          handleActionResult(IC.Actions.cutAndDryPlant(state, id, true, now), 'cash', btn, '📦 RECOGIDA', 'amber');
          break;
        case 'collect-grow':
          handleActionResult(IC.Actions.collectDriedPlant(state, id, now), 'upgrade', btn, '📦 COSECHA', 'green');
          break;
        case 'upgrade-grow-drying':
          handleActionResult(IC.Actions.upgradeGrowDrying(state, id, now), 'upgrade', btn, '🛠 MEJORADO', 'amber');
          break;
        case 'go-to-grow': {
          if (IC.FX) IC.FX.playSfx('click');
          if (btn.closest('#burner-phone')) IC.Phone.toggle(false);
          else btn.remove();
          IC.View.setTab('sede', state);
          IC.View.openGrowRoom(state, IC.View.getUrgentPlotId(state));
          break;
        }
        case 'neg-lot':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { lot: btn.dataset.lot });
          break;
        case 'neg-tone':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { tone: btn.dataset.tone });
          break;
        case 'neg-short':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { shortMode: btn.dataset.mode });
          break;
        case 'neg-grams':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { deltaGrams: Number(btn.dataset.delta) });
          break;
        case 'neg-price':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { deltaPrice: Number(btn.dataset.delta) });
          break;
        case 'neg-pick':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { pick: true });
          break;
        case 'neg-photo':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { photo: true });
          break;
        case 'show-menu':
          IC.Phone.closePick(id);
          replyLater(id, IC.Actions.showMenu, [id, now], 'buzz');
          break;
        case 'ph-voice':
          IC.Media.playVoice(btn);
          break;
        case 'neg-more':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.updateDraft(state, id, { full: true });
          break;
        case 'haggle': {
          const m = state.phone.messages.find((x) => x.id === id);
          const o = m && IC.Chat.lastOffer(m);
          if (o) replyLater(id, IC.Actions.submitChatOffer, [id, o.strainId, o.qualityId, o.grams, Number(btn.dataset.price), now, o.pitchedAsPremium ? 'premium' : 'normal', o.shortMode || 'white_lie'], (res) => (res.accepted ? 'cash' : 'buzz'));
          break;
        }
        case 'send-offer': {
          const d = IC.Phone.getDraft(state, id);
          if (d) replyLater(id, IC.Actions.submitChatOffer, [id, d.strainId, d.qualityId, d.grams, d.price, now, d.pitchTone, d.shortMode, !!d.photo], (res) => (res.accepted ? 'cash' : 'buzz'));
          break;
        }
        case 'start-outgoing-pitch': {
          whenDone(IC.Actions.startOutgoingPitch(state, id, now), (res) => {
            handleActionResult(res, 'click', btn);
            if (res.ok && res.threadKey) {
              IC.Phone.openChat(state, res.threadKey);
            }
          });
          break;
        }
        case 'resolve-dispute': {
          const choice = btn.dataset.choice || 'calm';
          replyLater(id, IC.Actions.resolveClientDispute, [id, choice, now], choice === 'tough' ? 'stamp' : 'click');
          break;
        }
        case 'accept-counter':
          replyLater(id, IC.Actions.acceptCounterOffer, [id, now], 'cash');
          break;
        case 'buy-slot':
          handleActionResult(IC.Actions.buyEmployerSlot(state, id, Number(btn.dataset.grams)), 'cash', btn, `+${btn.dataset.grams}g`, 'green');
          break;
        case 'switch-employer':
          handleActionResult(IC.Actions.switchStreetEmployer(state, id), 'click', btn, 'PROVEEDOR CAMBIADO', 'amber');
          break;
        case 'ask-supplier':
          handleActionResult(IC.Actions.askEmployerStock(state, now), 'buzz', btn);
          break;
        case 'take-bags':
          handleActionResult(IC.Actions.takeBagsFromBoss(state, now), 'click', btn, '+5g FIADOS', 'amber');
          break;
        case 'pay-debt':
          handleActionResult(IC.Actions.payBossDebt(state, now), 'cash', btn, 'DEUDA PAGADA', 'green');
          break;
        case 'leap-era':
          handleActionResult(IC.Actions.leapEra(state, now), 'upgrade');
          break;
        case 'found-cartel': {
          const res = IC.Actions.foundOwnCartel(state, '', now); // El nombre se lo pones al cerrar la Era I
          handleActionResult(res, res.chat ? 'click' : 'upgrade');
          // El Barbero se ha enterado y tiene algo que ofrecerte
          if (res.chat) {
            IC.Phone.toggle(true);
            IC.Phone.openChat(state, res.chat);
          }
          break;
        }

        // El camino de la Era I y quien manda en el barrio
        case 'road-goal':
          if (IC.FX) IC.FX.playSfx('click');
          IC.RoadUI.select(id);
          IC.View.renderAll(state, now);
          break;
        case 'goal-claim':
          IC.RoadUI.select('');
          if (btn.classList.contains('hm-now')) IC.RoadUI.reveal();
          whenDone(IC.Actions.claimGoal(state, id), (res) => handleActionResult(res, res.gained > 0 ? 'cash' : 'upgrade'));
          break;
        // Lo que pasa en la calle (core/barrio.js)
        case 'street-answer':
          whenDone(IC.Actions.answerStreet(state, id), (res) =>
            handleActionResult(res, res.sting ? 'alert' : res.cash > 0 ? 'cash' : 'click', btn, res.cash > 0 ? `+${IC.State.dots(res.cash)} €` : '', 'green')
          );
          break;
        case 'street-done':
          handleActionResult(IC.Actions.dismissStreet(state), 'click');
          break;
        case 'street-face':
          handleActionResult(IC.Actions.faceRival(state), 'click');
          break;
        case 'hang-around':
          IC.View.setTab('sede', state);
          handleActionResult(IC.Actions.hangAround(state), 'click');
          break;
        // Abrir la puerta: de dónde estés, a la puerta (data/door.js)
        case 'open-door':
          IC.Phone.toggle(false);
          IC.View.closeDealerModal();
          IC.View.setTab('sede', state);
          IC.View.leaveHq(state);
          if (btn.classList.contains('ph-banner')) btn.remove();
          whenDone(IC.Actions.answerStreet(state, 'abrir'), (res) => {
            handleActionResult(res, 'click');
            if (res.ok) IC.BarrioUI.reveal();
          });
          break;
        case 'goto-street':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(false);
          IC.View.closeDealerModal();
          if (IC.View.getOpenGrowRoom()) IC.View.closeGrowRoom(state);
          IC.View.setTab('sede', state);
          if (btn.classList.contains('ph-banner')) btn.remove();
          IC.BarrioUI.reveal();
          break;
        case 'goto-road':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(false);
          IC.View.closeDealerModal();
          if (IC.View.getOpenGrowRoom()) IC.View.closeGrowRoom(state);
          IC.View.leaveHq(state);
          IC.View.setTab('sede', state);
          IC.RoadUI.reveal();
          break;
        case 'boss-answer': {
          const msg = state.phone.messages.find((m) => m.issueId === id);
          replyLater(msg ? msg.id : '', IC.Actions.answerBoss, [id, btn.dataset.choice], (res) => (res.cost > 0 ? 'cash' : 'click'));
          break;
        }
        // Las misiones que te llegan (core/quests.js)
        case 'open-quests':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.openQuests(state);
          break;
        case 'quest-open':
          if (IC.FX) IC.FX.playSfx('click');
          IC.QuestsUI.open(state, id);
          break;
        case 'quest-close':
          if (IC.FX) IC.FX.playSfx('click');
          IC.QuestsUI.hide();
          break;
        case 'quest-answer': {
          const args = [id, btn.dataset.choice];
          const sound = (res) => (res.cost > 0 ? 'cash' : 'click');
          const msg = state.phone.messages.find((m) => m.quest === id);
          if (btn.closest('.ph') && msg) replyLater(msg.id, IC.Actions.questAnswer, args, sound);
          else whenDone(IC.Actions.questAnswer(state, ...args), (res) => handleActionResult(res, sound(res)));
          break;
        }
        case 'quest-do':
          whenDone(IC.Actions.questDo(state, id, btn.dataset.k || ''), (res) => {
            handleActionResult(res, res.gained > 0 ? 'cash' : 'click');
            if (!res.ok || !res.quest) return;
            if (res.quest.mode === 'end') IC.QuestsUI.openEnd(state, res.quest);
            else IC.QuestsUI.open(state, res.quest.uid);
          });
          break;
        case 'quest-later':
          whenDone(IC.Actions.questLater(state, id), (res) => handleActionResult(res, 'click'));
          break;
        case 'quest-resume':
          whenDone(IC.Actions.questResume(state, id), (res) => {
            handleActionResult(res, 'click');
            if (res.ok && res.quest) IC.QuestsUI.open(state, res.quest.uid);
          });
          break;
        case 'quest-claim':
          whenDone(IC.Actions.questClaim(state, id), (res) => {
            handleActionResult(res, 'click');
            if (res.ok && res.quest) IC.QuestsUI.openEnd(state, res.quest);
          });
          break;
        case 'start-showdown':
          IC.Phone.toggle(false);
          handleActionResult(IC.Actions.startShowdown(state), 'stamp');
          break;

        // Sede & Mapa selecciones
        case 'select-building':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.selectBuilding(id, state);
          break;
        case 'select-district':
          if (IC.FX) IC.FX.playSfx('click');
          IC.WarUI.select(id);
          IC.View.renderActiveTab(state, now);
          IC.WarUI.reveal();
          break;
        case 'select-export-dest':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.selectExportDest(id, state);
          break;
        case 'select-export-vehicle':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.selectExportVehicle(id, state);
          break;

        // Edificios, Stats, Encargos
        case 'upgrade-building':
          handleActionResult(IC.Actions.startBuildingUpgrade(state, id, now), 'upgrade', btn, '🏛 OBRA', 'amber');
          break;
        case 'collect-vault': {
          const amt = Math.floor(state.buildings.tapaderaVault);
          handleActionResult(IC.Actions.collectTapaderaVault(state), 'cash', btn, `+${amt.toLocaleString('es-ES', { useGrouping: 'always' })}€`, 'green');
          break;
        }
        case 'open-face':
          if (IC.FX) IC.FX.playSfx('click');
          IC.FaceUI.open();
          break;
        case 'open-skills':
          if (IC.FX) IC.FX.playSfx('click');
          IC.SkillsUI.open(state);
          break;
        case 'skill-pick':
          if (IC.FX) IC.FX.playSfx('click');
          IC.SkillsUI.pick(state, id);
          break;
        case 'hide-bag':
          handleActionResult(IC.Actions.hideBag(state), 'stamp', btn);
          break;
        case 'patrol-stay':
          if (IC.FX) IC.FX.playSfx('click');
          IC.PoliceUI.stay(state);
          break;
        case 'set-light':
          handleActionResult(IC.Actions.setLight(state, btn.dataset.on === '1'), 'click', btn);
          break;
        case 'move-meet':
          replyLater(id, IC.Actions.moveMeet, [id], 'click');
          break;
        case 'train-start': {
          IC.SkillsUI.close();
          IC.QuestsUI.hide();
          IC.Phone.toggle(false);
          IC.View.closeGrowRoom(state);
          IC.View.setTab('sede', state);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          whenDone(IC.Actions.startTraining(state, id, now), (res) => {
            handleActionResult(res, 'stamp', btn);
            if (res.ok && IC.Skills.ACTS[id].reps) openTraining(id);
          });
          break;
        }
        case 'train-stop':
          handleActionResult(IC.Actions.stopTraining(state), 'click', btn);
          break;
        case 'train-play':
          IC.SkillsUI.close();
          if (IC.FX) IC.FX.playSfx('click');
          if (state.skills && state.skills.act) openTraining(state.skills.act.id);
          break;
        case 'start-op':
          whenDone(IC.Actions.startOp(state, id, IC.JobsUI.lotOf(id)), (res) => {
            // El encargo pasa en la calle: al acabar, que tengas la escena delante
            if (res.ok) {
              IC.Phone.toggle(false);
              IC.View.setTab('sede', state);
            }
            handleActionResult(res, 'click', btn);
          });
          break;
        case 'ask-op': // Proponérselo a quien juega contigo
          IC.DuoUI.ask(state, id);
          break;
        case 'join-op':
          IC.DuoUI.join(state, id);
          break;
        case 'goto-job':
        case 'open-jobs':
          if (IC.FX) IC.FX.playSfx('click');
          if (btn.classList.contains('ph-banner')) btn.remove();
          IC.Phone.openJobs(state, id);
          break;
        case 'refresh-board':
          handleActionResult(IC.Actions.refreshBoard(state), 'click', btn);
          break;
        case 'open-event-modal':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.renderEventModal(state, now);
          break;
        case 'resolve-event': {
          whenDone(IC.Actions.resolveNarrativeEvent(state, btn.dataset.key, now), (res) =>
            handleActionResult(res, 'stamp', btn, res.summary || 'RESUELTO', res.injured ? 'red' : 'green')
          );
          break;
        }

        // Tu alijo o el almacén
        case 'open-backpack':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.openBackpackModal(state);
          break;
        case 'select-bp-slot':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.selectBackpackSlot(Number(id), state);
          break;
        case 'toss-do':
          whenDone(IC.Actions.toss(state, id, Number(btn.dataset.n)), (res) => {
            handleActionResult(res, 'stamp');
            if (res.ok) IC.BinUI.shut();
          });
          break;
        case 'bag-open':
          handleActionResult(IC.Actions.openBags(state, Number(id)), 'snip', btn);
          break;
        case 'bag-pack': {
          const [strainId, qualityId] = id.split('|');
          handleActionResult(IC.Actions.packUp(state, strainId, qualityId), 'stamp', btn);
          break;
        }
        case 'bp-go-banda':
          if (IC.FX) IC.FX.playSfx('click');
          IC.View.closeBackpackModal();
          IC.CrewUI.setView('gente');
          IC.View.setTab('banda', state);
          break;

        // Banda
        case 'collect-worker-cash': {
          whenDone(IC.Actions.collectHenchmanCash(state, id), (res) =>
            handleActionResult(res, 'cash', btn, res.ok ? `+${res.netCash.toLocaleString('es-ES', { useGrouping: 'always' })}€` : '', 'green')
          );
          break;
        }
        case 'collect-all-worker-cash': {
          whenDone(IC.Actions.collectAllHenchmenCash(state), (res) =>
            handleActionResult(res, 'cash', btn, res.ok ? `+${res.netCash.toLocaleString('es-ES', { useGrouping: 'always' })}€` : '', 'green')
          );
          break;
        }
        case 'recruit-henchman':
          whenDone(IC.Actions.recruitHenchman(state, id), (res) => {
            if (res.ok) IC.CrewUI.select(res.id);
            handleActionResult(res, 'upgrade');
            if (res.ok) window.scrollTo({ top: 0, behavior: 'smooth' });
          });
          break;
        case 'refresh-candidates':
          handleActionResult(IC.Actions.refreshRecruitPool(state, id), 'click', btn);
          break;
        case 'pay-bonus':
          handleActionResult(IC.Actions.payHenchmanBonus(state, id), 'cash');
          break;
        case 'dismiss-henchman':
          IC.CrewUI.done();
          handleActionResult(IC.Actions.dismissHenchman(state, id), 'click');
          break;

        // Comisaría & Mapa
        case 'pay-bribe':
          handleActionResult(IC.Actions.payPoliceBribe(state, id, now), 'cash', btn, 'SOBORNADO', 'amber');
          break;
        case 'exec-police-op':
          handleActionResult(
            IC.Actions.executePoliceOp(state, id, IC.View.getSelectedPoliceOpFaction(), now),
            'alert',
            btn,
            'OPERACIÓN',
            'red'
          );
          break;
        case 'fantasmas-clean':
          handleActionResult(IC.Actions.useFantasmasHeatClear(state, now), 'upgrade', btn, '-25% CALOR', 'green');
          break;
        // La guerra por los barrios
        case 'start-hit':
          handleActionResult(IC.Actions.startHit(state, id, btn.dataset.choice), 'click', btn);
          break;
        case 'guard-set':
          handleActionResult(IC.Actions.guardCrew(state, id, btn.dataset.choice), 'click');
          break;
        case 'join-defense':
          handleActionResult(IC.Actions.joinDefense(state, !!btn.dataset.choice), 'stamp');
          break;
        case 'hire-defense':
          handleActionResult(IC.Actions.hireDefense(state), 'cash');
          break;
        case 'rival-answer': {
          const msg = state.phone.messages.find((m) => m.issueId === id);
          if (btn.closest('.ph') && msg) replyLater(msg.id, IC.Actions.answerRival, [id, btn.dataset.choice], (res) => (res.gained > 0 || res.cost > 0 ? 'cash' : 'click'));
          else whenDone(IC.Actions.answerRival(state, id, btn.dataset.choice), (res) => handleActionResult(res, res.gained > 0 || res.cost > 0 ? 'cash' : 'click'));
          break;
        }
        case 'rival-call':
          replyLater('', IC.Actions.callRival, [id, btn.dataset.choice], (res) => (res.cost > 0 ? 'cash' : 'click'), IC.War.bossOf(id).id);
          break;
        case 'rival-chat':
          if (IC.FX) IC.FX.playSfx('click');
          IC.Phone.toggle(true);
          IC.Phone.openChat(state, id);
          break;
        case 'war-map':
          if (IC.FX) IC.FX.playSfx('click');
          IC.WarUI.select(id);
          IC.Phone.toggle(false);
          IC.View.setTab('mapa', state);
          break;
        case 'collect-tax': {
          const tax = Math.floor(state.pendingDistrictTax);
          handleActionResult(IC.Actions.collectDistrictTax(state), 'cash', btn, `+${tax.toLocaleString('es-ES', { useGrouping: 'always' })}€`, 'green');
          break;
        }

        // Exportación Global (Era 3)
        case 'buy-tons':
          handleActionResult(IC.Actions.buyWholesaleTons(state, Number(id)), 'cash', btn, `+${id} t`, 'green');
          break;
        case 'unlock-vehicle':
          e.stopPropagation();
          handleActionResult(IC.Actions.unlockExportVehicle(state, id), 'upgrade', btn, 'FLOTA +1', 'amber');
          break;
        case 'launch-export':
          handleActionResult(
            IC.Actions.launchGlobalExport(state, IC.View.getSelectedExportVehicle(), IC.View.getSelectedExportDest(), now),
            'stamp',
            btn,
            '✈ ENVÍO LANZADO',
            'green'
          );
          break;

        // Los demás botones del laboratorio los entiende su pantalla
        default:
          if (action.startsWith('lab-') && IC.LabUI.click(state, action, btn, runLab)) {
            if (IC.FX) IC.FX.playSfx('click');
            IC.View.renderActiveTab(state, now);
          } else if (action.startsWith('gn-') && IC.BreedUI.click(state, action, btn, runLab) && IC.FX) IC.FX.playSfx('click');
      }
    });

    document.addEventListener('change', (e) => {
      const sel = e.target;
      if (sel.dataset && sel.dataset.action === 'op-lot') {
        IC.JobsUI.setLot(sel.dataset.id, sel.value);
        IC.Phone.render(state);
      } else if (sel.dataset && (sel.dataset.action || '').startsWith('lab-')) {
        IC.LabUI.change(state, sel.dataset.action, sel, runLab);
      } else if (sel.dataset && CREW_FIELDS[sel.dataset.action]) {
        CREW_FIELDS[sel.dataset.action](sel, sel.dataset.id);
      } else if (sel.dataset && sel.dataset.action === 'guard-pick') {
        if (sel.value) handleActionResult(IC.Actions.guardCrew(state, sel.value, sel.dataset.id), 'click');
      } else if (sel.id === 'select-police-target') {
        IC.View.setSelectedPoliceOpFaction(sel.value);
      }
    });

    // Los gramos que le pides a un proveedor, mientras mueves la barra
    let dealerPaint = 0;
    document.addEventListener('input', (e) => {
      if (e.target.id !== 'dl-grams') return;
      const { min, max, value } = e.target;
      e.target.style.setProperty('--p', `${(((value - min) / Math.max(1, max - min)) * 100).toFixed(1)}%`); // Con el dedo encima no se repinta
      if (dealerPaint) return;
      dealerPaint = requestAnimationFrame(() => {
        dealerPaint = 0;
        if (e.target.isConnected) IC.View.setDealerOrderGrams(state, Number(e.target.value), true);
      });
    });

    // El viaje de un repartidor se ve cambiar mientras mueves la barra
    document.addEventListener('input', (e) => {
      if (e.target.dataset && e.target.dataset.action === 'trip-set' && e.target.type === 'range') CREW_FIELDS['trip-set'](e.target, e.target.dataset.id);
    });

    // Minijuego interactivo: arrastrar la regadera sobre la planta
    let pourTimer = null;
    let pourProgress = 0;

    function stopCanDrag() {
      if (pourTimer) {
        clearInterval(pourTimer);
        pourTimer = null;
      }
      if (draggingCan) {
        draggingCan.classList.remove('dragging', 'pouring');
        draggingCan.style.left = '';
        draggingCan.style.top = '';
        draggingCan.style.right = '';
        draggingCan.style.bottom = '';
        draggingCan = null;
      }
      const stream = document.getElementById('grow-water-stream');
      const ring = document.getElementById('grow-pour-ring');
      if (stream) stream.classList.add('hidden');
      if (ring) ring.classList.add('hidden');
      pourProgress = 0;
    }

    document.addEventListener('pointerdown', (e) => {
      const can = e.target.closest('#grow-watering-can');
      if (!can) return;
      if (can.dataset.needsWater !== '1') {
        IC.View.showToast('La tierra ya está húmeda. Espera a que baje para regar.', 'info');
        return;
      }
      e.preventDefault();
      draggingCan = can;
      pourProgress = 0;
      can.classList.add('dragging');
      if (can.setPointerCapture) {
        try {
          can.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
    });

    document.addEventListener('pointermove', (e) => {
      if (!draggingCan) return;
      const chamber = document.getElementById('grow-chamber');
      const drop = document.getElementById('grow-plant-dropzone');
      if (!chamber || !drop) {
        stopCanDrag();
        return;
      }
      const cRect = chamber.getBoundingClientRect();
      const x = Math.max(24, Math.min(cRect.width - 24, e.clientX - cRect.left));
      const y = Math.max(24, Math.min(cRect.height - 24, e.clientY - cRect.top));
      draggingCan.style.right = 'auto';
      draggingCan.style.bottom = 'auto';
      draggingCan.style.left = `${x - draggingCan.offsetWidth / 2}px`;
      draggingCan.style.top = `${y - draggingCan.offsetHeight / 2}px`;

      const dRect = drop.getBoundingClientRect();
      const overPlant =
        e.clientX >= dRect.left &&
        e.clientX <= dRect.right &&
        e.clientY >= dRect.top &&
        e.clientY <= dRect.bottom;

      const stream = document.getElementById('grow-water-stream');
      const ring = document.getElementById('grow-pour-ring');
      const fill = document.getElementById('grow-pour-fill');

      if (overPlant) {
        draggingCan.classList.add('pouring');
        if (stream) {
          stream.classList.remove('hidden');
          stream.style.left = `${x - 38}px`;
          stream.style.top = `${y + 10}px`;
        }
        if (ring) ring.classList.remove('hidden');
        if (!pourTimer) {
          if (IC.FX) IC.FX.playSfx('water');
          const envId = draggingCan.dataset.growEnv || 'indoor';
          pourTimer = setInterval(() => {
            if (!draggingCan) {
              stopCanDrag();
              return;
            }
            pourProgress += 12;
            if (fill) fill.style.width = `${Math.min(100, pourProgress)}%`;
            if (pourProgress % 24 === 0 && IC.FX) IC.FX.playSfx('water');
            if (pourProgress >= 100) {
              const targetEl = drop;
              stopCanDrag();
              const res = IC.Actions.waterPlant(state, envId, IC.State.nowSec());
              handleActionResult(res, 'water', targetEl, '💧 ¡REGADA!', 'green');
            }
          }, 110);
        }
      } else {
        draggingCan.classList.remove('pouring');
        if (stream) stream.classList.add('hidden');
        if (pourTimer) {
          clearInterval(pourTimer);
          pourTimer = null;
        }
      }
    });

    document.addEventListener('pointerup', () => {
      if (draggingCan) stopCanDrag();
    });
    document.addEventListener('pointercancel', () => {
      if (draggingCan) stopCanDrag();
    });

    document.getElementById('modal-skills').addEventListener('click', (e) => {
      if (e.target.id === 'modal-skills' || e.target.id === 'btn-close-skills') IC.SkillsUI.close();
    });
    document.getElementById('btn-open-tools').addEventListener('click', () => {
      if (IC.FX) IC.FX.playSfx('click');
      // De invitado solo puedes salir: el resto es cosa del anfitrión
      document.getElementById('tools-host-only').classList.toggle('hidden', IC.Coop.isGuest());
      document.getElementById('tools-game-name').textContent = state.meta.name;
      document.getElementById('current-seed').textContent = (state.world && state.world.seed) || 'anterior a las seeds';
      IC.Fresh.tools();
      document.getElementById('modal-tools').classList.remove('hidden');
    });
    document.getElementById('btn-close-tools').addEventListener('click', () => {
      document.getElementById('modal-tools').classList.add('hidden');
    });
    document.getElementById('btn-close-offline').addEventListener('click', () => {
      document.getElementById('modal-offline').classList.add('hidden');
      if (state.pendingEvent) IC.View.renderEventModal(state, IC.State.nowSec());
    });

    document.querySelectorAll('[data-timeskip]').forEach((btn) => {
      btn.addEventListener('click', () => simulateTimeSkip(Number(btn.dataset.timeskip)));
    });

    document.getElementById('btn-debug-era').addEventListener('click', () => {
      const res = IC.Actions.debugAdvanceEra(state, IC.State.nowSec());
      document.getElementById('modal-tools').classList.add('hidden');
      handleActionResult(res, 'upgrade', null, res.ok ? '★ NUEVA ERA' : '', 'amber');
      if (res.ok && state.era === 3) IC.View.setTab('exportar', state);
      else if (res.ok && state.era === 2) IC.View.setTab('mapa', state);
      else if (res.ok && state.era === 1) IC.View.setTab('sede', state);
    });

    document.getElementById('btn-export-save').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `imperio_criminal_${IC.State.nowSec()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      IC.View.showToast('Partida exportada en JSON.', 'success');
    });

    document.getElementById('btn-save-now').addEventListener('click', () => {
      const saved = IC.State.saveState(state);
      IC.View.showToast(saved ? 'Partida guardada.' : 'No se pudo guardar: el navegador no tiene espacio.', saved ? 'success' : 'error');
    });
    document.getElementById('btn-save-copy').addEventListener('click', () => {
      const name = `${state.meta.name} · Día ${IC.State.getVirtualDay(state.worldMinutes)}`;
      const saved = IC.State.copySave(state, name);
      IC.View.showToast(saved ? 'Copia guardada. La tienes en el menú, en Mis partidas.' : 'No se pudo guardar la copia.', saved ? 'success' : 'error');
    });
    document.getElementById('btn-exit-menu').addEventListener('click', leaveToMenu);
  }
  // Avisos propios de cada jugador (en cooperativo, al invitado se los envía el anfitrión)
  // Quedar con alguien donde ya estás: al guardar el móvil, que se vea la escena y no la pestaña en la que andabas
  function showIfHere(msgId) {
    const m = state.phone.messages.find((x) => x.id === msgId);
    if (m && m.status === 'accepted' && m.locationId === state.street.location && !state.street.travelingTo && IC.View.getTab() !== 'sede') IC.View.setTab('sede', state);
  }

  // Avisos que dependen de lo que tengas delante: quien llega a la cita y los encargos del día
  let jobsDay = null;
  let shopCame = null;
  let goalsSeen = 0;
  let genesSeen = null; // Lo listo del semillero y la fama de las tuyas la última vez que se miró
  let jobsGame = null; // De qué partida es ese día: al cargar otra no hay nada que avisar
  const greeted = new Set();
  function announceAround() {
    const watching = IC.View.getTab() === 'sede' && !IC.View.getOpenGrowRoom() && document.getElementById('burner-phone').classList.contains('hidden');
    state.phone.messages.forEach((m) => {
      if (m.kind !== 'client_order' || m.status !== 'accepted' || !m.meetAtV || state.worldMinutes < m.meetAtV || greeted.has(m.id)) return;
      if (state.street.travelingTo || m.locationId !== state.street.location) return;
      greeted.add(m.id);
      if (!watching) IC.Phone.notifyArrival(m);
    });
    const day = state.jobs ? state.jobs.day : null;
    const cameV = state.grow && state.grow.shop ? state.grow.shop.cameV : null;
    if (jobsGame !== state) {
      jobsGame = state;
      jobsDay = null;
      shopCame = null;
      goalsSeen = -1;
      genesSeen = null;
    }
    const got = state.era === 0 && state.road ? Object.keys(state.road.got) : [];
    if (goalsSeen >= 0 && got.length > goalsSeen) {
      const g = IC.Road.goals(state).find((x) => x.id === got[got.length - 1]);
      if (g && g.ready) {
        if (IC.FX) IC.FX.playSfx('upgrade');
        IC.Phone.notifyGoal(g);
      }
    }
    goalsSeen = got.length;
    // El semillero: algo ha brotado, o una variedad tuya se ha hecho más famosa
    const genes = { ready: IC.Breed.readyCount(state), fame: {} };
    IC.Breed.list(state).forEach((r) => (genes.fame[r.id] = IC.Breed.fameLevel(r.fame)));
    if (genesSeen && genes.ready > genesSeen.ready && !IC.BreedUI.isOpen()) IC.Phone.notifyPlant({ title: 'Ha brotado', text: 'Hay algo listo en el semillero.' });
    if (genesSeen) {
      Object.keys(genes.fame).filter((id) => genes.fame[id] > (genesSeen.fame[id] || 0)).forEach((id) => {
        if (IC.FX) IC.FX.playSfx('upgrade');
        IC.View.showToast(`${IC.Breed.nameOf(id)}: ${IC.Genes.FAME[genes.fame[id]].name.toLowerCase()}`, 'success');
      });
    }
    genesSeen = genes;
    // Solo si ya cultivas: si no, te da igual lo que traiga
    if (shopCame !== null && cameV !== null && cameV !== shopCame && state.grow.upgrades.wateringCan >= 1) IC.Phone.notifyShop(IC.Shop.namesOf(state.grow.shop.fresh));
    shopCame = cameV;
    if (jobsDay !== null && day !== null && day !== jobsDay && (state.tutorialStep || 0) >= 3) IC.Phone.notifyJobs(state.jobs.list.length);
    jobsDay = day;
  }

  function announcePersonal(summary) {
    announceAround();
    if (summary.arrivedLocation) {
      if (IC.FX) IC.FX.playSfx('click');
      const trip = bagTrip;
      bagTrip = null;
      if (trip && summary.arrivedLocation === 'piso') openBags(...trip);
      // Si al llegar ya hay un cliente esperándote en persona en esta zona, te saluda en Animalese!
      const waitingHere = (state.phone.messages || []).find(
        (m) =>
          m.kind === 'client_order' &&
          m.status === 'accepted' &&
          m.locationId === summary.arrivedLocation &&
          (!m.meetAtV || state.worldMinutes >= m.meetAtV)
      );
      if (waitingHere && IC.FX && IC.FX.playVoiceSpeech) {
        setTimeout(() => {
          const spriteEl = document.querySelector(`.scene-client-card .npc-sprite-frame[data-sprite-seed="${waitingHere.contactId || waitingHere.sender}"]`);
          if (IC.FX.triggerSpriteTalk) {
            IC.FX.triggerSpriteTalk(spriteEl, waitingHere.contactId || waitingHere.sender, 'Ey bro, ¿traes lo acordado?', waitingHere.sender);
          }
        }, 120);
      }
    }
    if (summary.newPhoneMsg) {
      if (IC.FX) IC.FX.playSfx('buzz');
      IC.Phone.buzz();
      if (!IC.LiveUI.shows(summary.newPhoneMsg)) IC.Phone.notifyMessage(summary.newPhoneMsg);
    }
    if (summary.plantAlert) {
      if (IC.FX) IC.FX.playSfx('buzz');
      IC.Phone.buzz();
      IC.Phone.notifyPlant(summary.plantAlert);
    }
    if (summary.streetPayout > 0) {
      if (IC.FX) IC.FX.playSfx('cash');
      IC.View.showToast(`Venta callejera cobrada: +${IC.State.dots(summary.streetPayout)}€`, 'success');
    }
    IC.SkillsUI.announce(summary);
    IC.PoliceUI.announce(summary);
  }

  // Mientras tienes algo pulsado no se mueve nada: lo que hay debajo del dedo es lo que vas a tocar
  let pressedAt = 0;
  const pressing = () => Date.now() - pressedAt < 1500;

  function renderIfChanged(tickNow) {
    if (draggingCan || pressing()) return;
    const sig = computeStructuralSignature(state);
    if (sig === lastStructuralRenderSig) return;
    IC.View.renderActiveTab(state, tickNow, true);
    IC.SkillsUI.refresh(state);
    IC.GrowShop.refresh(state);
    IC.StreetUI.refresh();
    IC.BreedUI.refresh(state);
    const card = document.getElementById('weed-hover-card');
    if (!card || card.classList.contains('hidden')) IC.Phone.render(state, tickNow, true);
    lastStructuralRenderSig = sig;
  }

  // --- COOPERATIVO: lo que recibe un invitado ---
  function onGuestSnapshot(parts, first) {
    const now = IC.State.nowSec();
    const hadPending = !first && !!state.pendingEvent;
    const openApp = !first && state.phone.activeApp;
    if (first) state = {};
    Object.assign(state, parts);
    if (first || parts.genes) IC.Breed.repair(state); // Las variedades creadas, antes de pintar nada
    if (first || parts.market) IC.Market.use(state); // Y a cuánto está hoy cada una
    if (openApp) state.phone.activeApp = openApp; // La pantalla del móvil la lleva cada navegador
    if (first) {
      IC.View.setTab('sede', state);
      IC.View.renderAll(state, now);
      lastStructuralRenderSig = computeStructuralSignature(state);
      IC.Menu.hide();
      IC.CoopUI.updateButton();
      IC.MatesUI.reset();
      IC.LiveUI.reset();
      IC.TalkUI.start(state);
      IC.View.showToast(`Estás en la partida de ${state.coopView.hostName}.`, 'success');
    } else if (Object.keys(parts).some((k) => k.startsWith('talk') || k === 'patio') || (parts.op || {}).duo) refreshAll(); // Lo que te escriben, lo que se publica y lo que hacéis entre dos, al momento
    if (!hadPending && state.pendingEvent) IC.View.renderEventModal(state, now);
  }

  function refreshAll() {
    const now = IC.State.nowSec();
    IC.View.renderHeader(state, now);
    IC.TalkUI.tick(state); // Antes de pintar: lo que acaba de decir alguien le sale encima
    IC.PatioUI.tick(state);
    renderIfChanged(now);
    if ((state.op || {}).duo) refreshJobs();
  }

  // --- ENTRAR Y SALIR DE UNA PARTIDA ---
  let playing = false;

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
    IC.Deal.close();
    IC.PoliceUI.close();
    IC.JobsUI.close();
    IC.QuestsUI.hide();
    IC.RoadUI.hide();
    IC.ClimbUI.hide();
    IC.DealsUI.close();
    IC.TrainUI.close();
    IC.CamsUI.close();
    IC.OwnUI.close();
    IC.BrewUI.close();
    IC.TeamUI.close();
    IC.HaggleUI.reset();
    IC.CrewUI.close();
    IC.MapUI.close();
    IC.Phone.toggle(false);
  }

  // Pone en marcha la partida cargada (en cooperativo, cuando todos están listos)
  function play() {
    if (!IC.State.TIME_SCALES.includes(state.timeScale)) state.timeScale = 1;
    // Tu cara va contigo: la de la partida pasa al navegador, o al revés si la partida es de antes
    if (IC.Face.clean(state.face)) IC.FaceUI.keep(IC.FaceUI.saved() || state.face);
    else state.face = IC.FaceUI.saved();
    IC.MatesUI.reset();
    IC.LiveUI.reset();
    IC.State.startClock(state);
    const now = IC.State.nowSec();
    playing = true;
    IC.Coop.setMode('solo');
    // Una partida solo cooperativa no avanza mientras no estáis dentro
    if (state.meta.mode === 'coop') IC.State.freezeUntil(state, now);
    const summary = IC.Tick.processTick(state, now, true);
    IC.State.saveState(state);
    IC.Menu.hide();
    IC.TalkUI.start(state);
    IC.View.setTab('sede', state);
    IC.View.renderAll(state, now);
    lastStructuralRenderSig = computeStructuralSignature(state);
    if (summary.elapsedSecs >= 60) IC.View.showOfflineModal(summary);
    else if (state.pendingEvent) IC.View.renderEventModal(state, now);
    refreshPolice();
  }

  // Partida solo cooperativa sin compañía: se guarda y vuelve a la sala
  function pause() {
    IC.State.saveState(state);
    playing = false;
    IC.Coop.setMode('menu');
    IC.LiveUI.reset();
    closeAllModals();
    IC.Menu.showRoom();
  }

  // Recargar deja la pantalla limpia para la siguiente partida
  function leaveToMenu() {
    if (playing) IC.State.saveState(state);
    playing = false;
    IC.CoopUI.stopHost();
    IC.Net.leaveGame();
    IC.Coop.setMode('menu');
    setTimeout(() => location.replace(IC.CoopUI.pageUrl('')), 300); // Da tiempo a avisar a los demás
  }

  function boot() {
    if (global.ImperioIncompleto) return; // Falta algún archivo: el aviso lo pone index.html
    IC.State.migrateSingleSave();
    bindEvents();
    IC.Coop.setRemoteSender(IC.Net.sendAction);
    IC.StreetUI.init({ state: () => state });
    IC.Fresh.init({
      toast: IC.View.showToast,
      inGame: () => playing || IC.Coop.isGuest(),
      save: () => !playing || IC.State.saveState(state), // Falso si no ha cabido
      // Dónde estás, para volver al mismo sitio: en la partida de otro, en la tuya o en el menú
      where() {
        const other = IC.Net.getGuest();
        if (other) return { join: other.code, ready: other.ready };
        const room = IC.Net.getHost();
        return playing || room ? { save: state.meta.id, ready: playing || room.ready } : null;
      },
    });
    IC.CoopUI.init({
      getState: () => state,
      isPlaying: () => playing,
      play,
      pause,
      leave: leaveToMenu,
      showToast: IC.View.showToast,
      refresh: refreshAll,
    });
    IC.Menu.init({
      setState: (s) => {
        state = s;
        IC.Breed.register(s);
        IC.Market.use(s);
      },
      play,
      leave: leaveToMenu,
      showToast: IC.View.showToast,
      closeAllModals,
      onGuestSnapshot,
      onGuestSummary: announcePersonal,
    });
    const back = IC.Fresh.takeBack();
    if (back) {
      IC.Menu.resume(back);
      IC.Fresh.welcome(back);
    }
    setTimeout(IC.Portraits.preload, 300);
    // Los dibujos del cultivo bajan mientras estás en el menú, cuando ya ha cargado lo demás
    setTimeout(() => {
      if (IC.State.listSaves().some((s) => s.era > 0)) IC.HoodArt.warm(null);
      IC.GrowArt.preload();
    }, 1500);
    let lastBeat = 0;
    setInterval(() => {
      if (!playing && !IC.Coop.isGuest()) return;
      const now = IC.State.nowSec();
      const beat = Math.floor(Date.now() / 1000) !== lastBeat;
      if (beat) lastBeat = Math.floor(Date.now() / 1000);
      if (IC.Coop.isGuest()) {
        if (!beat) return;
        const tickNow = now;
        // El invitado solo dibuja: la partida avanza en el navegador del anfitrión
        IC.View.renderHeader(state, tickNow);
        IC.View.updateCountdownsInPlace(tickNow, state);
        IC.TalkUI.tick(state);
        renderIfChanged(tickNow);
        refreshPolice();
        return;
      }
      // Con la policía delante o en un encargo el reloj espera a que decidas (con invitados no: es de todos)
      if (inWindow() && IC.Coop.onlineCount() === 0) {
        state.lastTickTs = now;
        return;
      }
      const gap = now - (state.lastTickTs || now);
      if (gap === 0) {
        if (beat && state.timeScale === 0) IC.Net.hostTick(now, null);
        return;
      }
      // Un paso por cada segundo de juego, para que a x2 pasen las mismas cosas por minuto que a x1
      if (gap > 0 && gap <= 4) for (let t = now - gap + 1; t <= now && playing; t++) advance(t);
      else advance(now);
    }, 500);

    function advance(tickNow) {
      const hadPending = !!state.pendingEvent;
      const summary = IC.Tick.processTick(state, tickNow, false);

      announcePersonal(summary);
      if (summary.exportsCompleted > 0) {
        if (IC.FX) IC.FX.playSfx('cash');
        IC.View.showToast(`✈ ¡Exportación entregada! +${summary.exportsCash.toLocaleString('es-ES', { useGrouping: 'always' })}€`, 'success');
      }
      if (summary.cityDeliveriesCompleted > 0) {
        if (IC.FX) IC.FX.playSfx('cash');
        IC.View.showToast(`🎭 ¡Entrega camuflada completada! +${summary.cityDeliveriesCash.toLocaleString('es-ES', { useGrouping: 'always' })}€`, 'success');
      }
      if (summary.buildingCompleted) {
        if (IC.FX) IC.FX.playSfx('upgrade');
        IC.View.showToast(`Obra terminada: ${summary.buildingCompleted}`, 'success');
      }
      if (summary.bribesExpired.length > 0) {
        if (IC.FX) IC.FX.playSfx('alert');
        IC.View.showToast(`Soborno caducado: ${summary.bribesExpired.join(', ')} (+15% Calor)`, 'error');
      }
      if (summary.raidTriggered) {
        if (IC.FX) IC.FX.playSfx('alert');
        IC.View.showToast(`¡REDADA AUTOMÁTICA! -40% dinero y herido.`, 'error');
      }
      if (summary.war) {
        if (IC.FX) IC.FX.playSfx(summary.war.win ? 'upgrade' : 'alert');
        IC.View.showToast(summary.war.text, summary.war.win ? 'success' : 'error');
      }
      if (summary.betrayals.length > 0) {
        if (IC.FX) IC.FX.playSfx('alert');
        summary.betrayals.forEach((t) => IC.View.showToast(t, 'error'));
      }
      if (summary.promotions.length > 0) {
        if (IC.FX) IC.FX.playSfx('upgrade');
        IC.View.showToast(`${summary.promotions.join(', ')}: lugarteniente.`, 'success');
      }
      if (summary.eraUp) {
        if (IC.FX) IC.FX.playSfx('upgrade');
        IC.View.showToast(`★ ¡NUEVA ERA! ${IC.Catalog.ERAS[state.era].name}`, 'success');
      }

      IC.Net.hostTick(tickNow, summary);
      IC.State.saveState(state);
      IC.View.renderHeader(state, tickNow);
      IC.View.updateCountdownsInPlace(tickNow, state);

      IC.TalkUI.tick(state);
      renderIfChanged(tickNow);
      refreshPolice();

      if (!hadPending && state.pendingEvent) {
        if (IC.FX) IC.FX.playSfx('alert');
        IC.View.renderEventModal(state, tickNow);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
