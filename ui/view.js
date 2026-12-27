// Imperio Criminal — ui/view.js
// Interfaz gráfica noir progresiva en 4 Eras:
// Era I (La Esquina) -> Era II (Banda / Diorama) -> Era III (Mapa y Facciones) -> Era IV (Rutas Globales: Avionetas y Submarinos).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  let activeTab = 'sede';
  let selectedBuildingId = 'garaje';
  let selectedPoliceOpFaction = 'perros';
  let selectedExportDestId = 'miami';
  let selectedExportVehicleId = 'lancha';
  const planting = {}; // Lo que vas a plantar en cada sitio: { strain, fert }
  let openGrowRoomEnv = null; // null | hueco de cultivo ('indoor', 'indoor2', 'outdoor'...)
  let insideHq = false; // Desde la Era II: estás dentro de tu local
  let insideLab = false; // O dentro del laboratorio (ui/lab.js)
  let selectedBackpackSlot = -1;
  let activeDealerId = null;
  let selectedDealerSlotId = null;
  let dealerOrderGrams = 5;

  function renderPersonSprite(seed, opts) {
    return IC.Portraits.renderPortrait(seed, opts);
  }

  function renderWeedIconSvg(strainId, qualityId, size) {
    return IC.Plants.renderBudIcon(strainId, qualityId, size || 26);
  }
  const comma = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');
  // Cómo se enseña lo que hay en un hueco: hierba, algo del laboratorio o lo que trajiste de un encargo
  function look(state, sl, size) {
    const price = IC.State.getSlotUnitValue(sl);
    const worth = Math.round(sl.grams * price);
    if (!IC.State.isContrabandSlot(sl)) {
      const st = IC.Catalog.WEED_STRAINS[sl.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
      const q = IC.Catalog.WEED_QUALITIES[sl.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
      return { name: st.name, q, color: q.color, bg: q.bg, art: renderWeedIconSvg(sl.strainId, sl.qualityId, size), each: `${IC.State.dots(comma(price))} €/g`, worth };
    }
    const item = IC.Catalog.CONTRABAND_CATALOG[sl.itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
    const q = IC.LabData.GOODS[sl.itemId] ? IC.Catalog.WEED_QUALITIES[IC.State.gradeOf(sl)] : null; // Unas joyas no tienen calidad
    return { name: item.name, q, color: (q || item).color, bg: (q || item).bg, art: IC.LabArt.icon(sl.itemId, size, state.lab && state.lab.stamp), each: `${comma(price)} ${item.unit === 'u' ? '€ la unidad' : '€/g'}`, worth };
  }

  function renderSlotChip(state, sl) {
    if (!IC.State.isContrabandSlot(sl)) return renderWeedChip(sl.strainId, sl.qualityId, sl.grams);
    const x = look(state, sl, 28);
    return `
      <div class="weed-chip" style="--q-color:${x.color};--q-bg:${x.bg}" title="${esc(x.name)}, ${x.each}">
        ${x.art}
        <div class="weed-chip-info">
          <span class="weed-chip-name">${esc(x.name)} <strong>(${IC.State.formatSlotAmount(sl)})</strong></span>
          <span class="weed-chip-sub">${x.q ? `${esc(x.q.name)}, ` : ''}${x.each}</span>
        </div>
      </div>
    `;
  }

  function renderWeedChip(strainId, qualityId, grams) {
    const st = IC.Catalog.WEED_STRAINS[strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const q = IC.Catalog.WEED_QUALITIES[qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
    const ppg = IC.Catalog.getStreetPricePerGram(strainId, qualityId);
    return `
      <div class="weed-chip tier-${q.tier}" style="--q-color:${q.color};--q-bg:${q.bg}" title="${esc(st.name)} · Calidad ${esc(q.name)} (${q.stars}) · ~${IC.State.dots(ppg)}€/g">
        <span class="weed-bag-icon">${renderWeedIconSvg(strainId, qualityId)}</span>
        <div class="weed-chip-info">
          <span class="weed-chip-name">${esc(st.name)} ${typeof grams === 'number' ? `<strong>(${IC.State.formatWeight(grams)})</strong>` : ''}</span>
          <span class="weed-chip-sub">${q.stars} ${esc(q.name)} · ${IC.State.dots(ppg)}€/g</span>
        </div>
      </div>
    `;
  }

  function detectQualityFromHint(hintText, fallbackQualityId) {
    const h = (hintText || '').toLowerCase();
    if (/excelente|top\+|amarill|dorad|oro/.test(h)) return 'excelente';
    if (/buena|morad|premium/.test(h)) return 'buena';
    if (/neutra|azul|est[aá]ndar/.test(h)) return 'neutra';
    if (/mala|roj/.test(h)) return 'mala';
    return fallbackQualityId || '';
  }

  function escapeRegexStr(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function formatVirtualDuration(vMins) {
    const mTotal = Math.max(0, Math.ceil(vMins || 0));
    const d = Math.floor(mTotal / 1440);
    const h = Math.floor((mTotal % 1440) / 60);
    const m = mTotal % 60;
    if (d > 0) return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}m`;
  }

  // Convierte cualquier mención a las 25 variedades de hierba en una etiqueta con color de calidad + tooltip hover
  function formatRichChatText(rawText, fallbackQualityId) {
    return markStrains(
      IC.Voice.tidy(
        esc(rawText || '')
          .replace(/([Ee])sos 1g\b/g, '$1se gramo')
          .replace(/([Ss]olo (?:me|te) queda)n 1g\b/g, '$1 1g')
      ),
      fallbackQualityId
    );
  }

  // Resalta las variedades en un texto que ya ha pasado por esc()
  function markStrains(safe, fallbackQualityId) {
    const allStrains = Object.values(IC.Catalog.WEED_STRAINS).concat(IC.Breed.named());
    const byLower = {};
    allStrains.forEach((s) => {
      byLower[s.name.toLowerCase()] = s.id;
    });
    const namesPattern = allStrains
      .map((s) => escapeRegexStr(s.name))
      .sort((a, b) => b.length - a.length)
      .join('|');
    const regex = new RegExp(
      `(${namesPattern})(\\s*(?:\\([^)]+\\)|\\[[^\\]]+\\]|\\b(?:Mala|Roja|Neutra|Azul|Buena|Morada|Excelente\\+?|Top\\+?|Amarilla|Dorada)\\b))?`,
      'gi'
    );
    const inWord = (ch) => !!ch && /[A-Za-zÀ-ÿ0-9]/.test(ch);
    return safe.replace(regex, (fullMatch, strainLabel, qualSuffix, at) => {
      const strainId = byLower[strainLabel.toLowerCase()] || 'og_kush';
      // Solo cuentan sueltas («Tailandia» no es Thai). Las tuyas pueden llamarse como cualquier palabra: además, tal cual
      if (inWord(safe[at - 1]) || inWord(safe[at + strainLabel.length])) return fullMatch;
      if (IC.Breed.isMade(strainId) && strainLabel !== IC.Catalog.WEED_STRAINS[strainId].name) return fullMatch;
      const qId = detectQualityFromHint(qualSuffix, fallbackQualityId);
      const qDef = qId ? IC.Catalog.WEED_QUALITIES[qId] : null;
      const stDef = IC.Catalog.WEED_STRAINS[strainId];
      const color = qDef ? qDef.color : stDef.leafColor;
      const bg = qDef ? qDef.bg : 'rgba(74, 222, 128, 0.14)';
      const dot = qDef ? '●' : '🌿';
      const displayLabel = qualSuffix ? `${strainLabel}${qualSuffix}` : strainLabel;

      return `<span class="weed-inline-tag" style="--q-color:${color};--q-bg:${bg}" data-weed-strain="${strainId}" data-weed-quality="${qId || ''}">${dot} ${displayLabel}</span>`;
    });
  }

  function showWeedTooltip(state, strainId, qualityId, clientX, clientY) {
    const card = document.getElementById('weed-hover-card');
    if (!card) return;
    const st = IC.Catalog.WEED_STRAINS[strainId];
    if (!st) return;
    const q = qualityId ? IC.Catalog.WEED_QUALITIES[qualityId] : null;
    const lin = (IC.Catalog.WEED_LINEAGES && IC.Catalog.WEED_LINEAGES[st.lineage]) || { icon: '🌿', name: 'Híbrida', color: '#4ADE80' };
    const envLabel = st.preferredEnv === 'indoor' ? '🏠 Interior' : st.preferredEnv === 'outdoor' ? '☀️ Exterior' : '⚖️ Interior / Exterior';
    const accentColor = q ? q.color : st.leafColor;
    const accentBg = q ? q.bg : 'rgba(74, 222, 128, 0.14)';

    const ownedLots = (state.street && state.street.inventory ? state.street.inventory : []).filter(
      (l) => l.strainId === strainId && (!qualityId || l.qualityId === qualityId)
    );
    const totalOwned = ownedLots.reduce((acc, l) => acc + l.grams, 0);

    const priceBoxes = ['mala', 'neutra', 'buena', 'excelente']
      .map((qid) => {
        const qd = IC.Catalog.WEED_QUALITIES[qid];
        const isAct = qualityId === qid;
        return `
          <div class="whc-pbox ${isAct ? 'active-q' : ''}" style="--q-color:${qd.color};--q-bg:${qd.bg};color:${qd.color}">
            <div>${qd.short}</div>
            <div>${IC.State.dots(IC.Catalog.getStreetPricePerGram(strainId, qid))}€/g</div>
          </div>
        `;
      })
      .join('');

    card.style.setProperty('--q-color', accentColor);
    card.style.setProperty('--q-bg', accentBg);
    card.innerHTML = `
      <div class="whc-head">
        <span class="weed-bag-icon" style="--q-color:${accentColor}">${renderWeedIconSvg(strainId, qualityId || 'neutra')}</span>
        <div>
          <div class="whc-title">${esc(st.name)}</div>
          <div class="whc-qual">${q ? `${q.stars} Calidad ${esc(q.name)} · ${IC.State.dots(IC.Catalog.getStreetPricePerGram(strainId, q.id))}€/g` : 'Cualquier calidad, tú eliges'}</div>
          <div style="font-size:0.65rem;color:${lin.color};margin-top:2px">${lin.icon} ${esc(lin.name)} · ${envLabel}</div>
        </div>
      </div>
      <p class="whc-desc">${esc(st.desc)}</p>
      <div class="whc-prices">${priceBoxes}</div>
      <div class="whc-stock">
        ${totalOwned > 0 ? `Tienes ${IC.State.inStore(state)}: <strong style="color:#4ade80">${IC.State.formatWeight(totalOwned)}</strong>` : 'No tienes de esta variedad ahora mismo'}
      </div>
    `;

    card.classList.remove('hidden');
    positionWeedTooltip(clientX, clientY);
  }

  function positionWeedTooltip(clientX, clientY) {
    const card = document.getElementById('weed-hover-card');
    if (!card || card.classList.contains('hidden')) return;
    const w = card.offsetWidth || 250;
    const h = card.offsetHeight || 160;
    let left = clientX - w - 14;
    if (left < 10) left = Math.min(window.innerWidth - w - 10, clientX + 14);
    let top = clientY - 24;
    if (top + h > window.innerHeight - 10) top = window.innerHeight - h - 10;
    if (top < 10) top = 10;
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  }

  function hideWeedTooltip() {
    const card = document.getElementById('weed-hover-card');
    if (card) card.classList.add('hidden');
  }

  const BUILDING_POSITIONS = {
    garito: { left: '25%', top: '23%' },
    garaje: { left: '76%', top: '25%' },
    tapadera: { left: '24%', top: '71%' },
    enfermeria: { left: '76%', top: '71%' },
  };

  const POLICE_STARS = {
    patrullero: '★',
    sargento: '★★',
    inspector: '★★★',
    comisario: '★★★★',
  };

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDuration(secs) {
    const s = Math.max(0, Math.floor(secs));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
    if (m > 0) return `${m}m ${String(rem).padStart(2, '0')}s`;
    return `${rem}s`;
  }

  function formatClock(ts) {
    const d = new Date(ts * 1000);
    return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function showToast(text, kind) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${kind || ''}`;
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function isTabUnlocked(state, tab) {
    if (tab === 'sede') return true;
    if (tab === 'banda' || tab === 'comisaria') return state.era >= 1;
    if (tab === 'mapa') return state.era >= 2;
    if (tab === 'exportar') return state.era >= 3;
    return true;
  }

  function renderHeader(state, now) {
    const ts = now || IC.State.nowSec();
    IC.HudUI.render(state, ts);
    IC.HomeUI.renderNow(state);

    // Solo salen las secciones que ya puedes usar. En la Era I no hay más que una, así que no hace falta barra
    document.getElementById('tabs-nav').classList.toggle('hidden', state.era === 0);
    ['banda', 'comisaria', 'mapa', 'exportar'].forEach((t) => document.getElementById(`tab-btn-${t}`).classList.toggle('hidden', !isTabUnlocked(state, t)));

    renderBanners(state, ts);
    renderBadges(state, ts);
  }

  function renderBanners(state, ts) {
    const host = document.getElementById('status-banners');
    const html = [];

    if (state.injuredUntil > ts) {
      html.push(`
        <div class="banner banner-danger">
          <span><strong>✚ ESTÁS HERIDO:</strong> Recuperándote. No puedes salir a encargos ni golpes hasta sanar.</span>
          <span class="tag tag-red" data-countdown="${state.injuredUntil}">${formatDuration(state.injuredUntil - ts)}</span>
        </div>
      `);
    }

    const crew = IC.Coop ? IC.Coop.getPresence(state) : null;
    if (crew) {
      const chat = IC.Talk.list(state);
      const duel = IC.DayUI.short(state);
      const fresh = chat.reduce((n, t) => n + t.fresh, 0);
      html.push(`
        <div class="banner coop-banner">
          <span><strong>👥 ${crew.isGuest ? `EN LA PARTIDA DE ${esc(crew.hostName.toUpperCase())}` : 'COOPERATIVO'}:</strong> ${crew.players
            .map((p) => `${esc(p.name)}${p.you ? ' (tú)' : ''} · ${esc(p.place)}${p.sleeping ? ' 🌙' : ''}`)
            .join(' &nbsp;|&nbsp; ')}${duel ? ` &nbsp;|&nbsp; 🏆 ${esc(duel)}` : ''}</span>
          <span class="coop-btns">
            ${chat.length ? `<button class="btn btn-green btn-sm" data-action="open-talk">Chat${fresh ? `<b>${fresh}</b>` : ''}</button>` : ''}
            <button class="btn btn-secondary btn-sm" data-action="open-coop">Ver</button>
          </span>
        </div>
      `);
    }

    if (state.pendingEvent) {
      const ev = IC.Catalog.NARRATIVE_EVENTS[state.pendingEvent.eventId];
      html.push(`
        <div class="banner banner-amber">
          <span><strong>📂 EVENTO ACTIVO:</strong> "${esc(ev ? ev.title : 'Encuentro')}" espera tu decisión inmediata.</span>
          <button class="btn btn-amber btn-sm" data-action="open-event-modal">Abrir Tarjeta</button>
        </div>
      `);
    }

    IC.Paint.into(host, html.join('')); // Se llama cada segundo: «Ver» y «Abrir Tarjeta» tienen que seguir siendo los mismos
  }

  function renderBadges(state, ts) {
    const setBadge = (id, text, isAmber) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (!text) el.classList.add('hidden');
      else {
        el.textContent = text;
        el.classList.remove('hidden');
        el.classList.toggle('amber', !!isAmber);
      }
    };

    if (state.era === 0) return; // Sin pestañas no hay nada que avisar en ellas
    const vaultAmt = Math.floor(state.buildings.tapaderaVault);
    const cap = IC.State.getVaultCap(state);
    const vaultFull = cap > 0 && vaultAmt >= cap;
    setBadge('badge-sede', vaultFull ? 'LLENA' : vaultAmt >= 50 ? '€' : '', !vaultFull);

    const workerCashReady = state.henchmen.reduce((s, h) => s + Math.floor(h.pendingCash || 0), 0);
    const asks = state.crew ? state.crew.issues.length : 0;
    // Con un contable, el dinero llega solo
    const byHand = workerCashReady >= 1 && !state.henchmen.some((h) => h.role === 'contable');
    setBadge('badge-banda', asks ? String(asks) : byHand ? '€' : '', !asks);

    const expBribes = IC.Catalog.POLICE_CONTACTS.filter((c) => {
      const u = state.police[`${c.id}Until`];
      return u > ts && u - ts < 3600;
    }).length;
    setBadge('badge-comisaria', expBribes > 0 ? `!${expBribes}` : '', false);
    const fight = isTabUnlocked(state, 'mapa') && state.war && state.war.attack;
    const rivals = IC.War.pending(state);
    setBadge('badge-mapa', fight ? '!' : rivals ? String(rivals) : state.pendingDistrictTax > 0 ? '€' : '', !fight && !rivals);
    setBadge('badge-exportar', state.exports.activeShipments.length > 0 ? `${state.exports.activeShipments.length}✈` : '', true);
  }

  function renderLog(state) {
    IC.Phone.render(state);
  }

  // =========================================================================
  // PESTAÑA 1 (ERA 0): PIZARRA-MAPA EN TU PISO + PROVEEDORES CON SPRITES + ENCUENTROS
  // =========================================================================
  // Una planta de cerca (ui/plant.js)
  function renderGrowRoomStage(state, plotId) {
    // Un sitio que ya no se puede usar y donde no queda nada: al armario de siempre
    if (!IC.Rooms.seen(state).includes(plotId)) return renderGrowRoomStage(state, (openGrowRoomEnv = 'indoor'));
    return IC.PlantUI.render(state, plotId, planting[plotId] || {});
  }

  // El armario en la escena del piso, con lo que pide
  function plantPin(state, plotId, x, y) {
    const s = IC.GardenUI.status(state, plotId);
    const name = IC.Rooms.label(state, plotId);
    return `
      <button class="bldg-hotspot hq-pin t-${s.tone} ${s.rank >= 5 ? 'now' : ''}" style="left:${x}%;top:${y}%" data-action="open-grow-room" data-id="${plotId}" title="Abrir ${esc(IC.Rooms.place(state, plotId))}">
        <div class="bldg-pin-card"><span class="bldg-lvl-shield">${IC.GardenUI.LEAF}</span><span class="bldg-pin-name">${esc(name)} <small>${esc(s.text)}</small></span></div>
      </button>`;
  }

  function renderEra0Esquina(state, ts) {
    if (openGrowRoomEnv) {
      return renderGrowRoomStage(state, openGrowRoomEnv);
    }
    const st = state.street;
    const locId = st.location || 'piso';
    const locMeta = IC.Catalog.STREET_LOCATIONS[locId] || IC.Catalog.STREET_LOCATIONS.piso;
    const waitingHere = state.phone.messages.filter(
      (m) => m.kind === 'client_order' && m.status === 'accepted' && m.locationId === locId
    );

    const hasIndoorTent = IC.Rooms.level(state, 'lights', 'indoor') >= 1 || !!state.grow.indoor;

    const sceneArt =
      locId === 'piso'
        ? hasIndoorTent
          ? 'assets/scene_piso.jpg'
          : 'assets/scene_piso_empty.jpg'
        : locMeta.art || 'assets/scene_piso_empty.jpg';
    const indoors = locId === 'piso' || locId === 'growshop' || locId === 'gimnasio' || locId === 'comisaria';
    const sceneVisual =
      locId === 'gimnasio'
        ? IC.GymArt.scene(!!(state.skills && state.skills.act))
        : `<img class="scene-stage-img" src="${sceneArt}" alt="${esc(locMeta.name)}" />`;

    const vCurr = Math.floor(state.worldMinutes || 570);
    const vPhase = IC.State.getDayPhase(vCurr);

    let hotspotsHtml = '';
    if (locId === 'piso') {
      const plot = IC.GardenUI.urgent(state);
      hotspotsHtml = IC.HomeUI.flatSpots(state) + (hasIndoorTent || state.grow[plot] ? plantPin(state, plot, 70, 54) : '');
    } else if (locId === 'growshop') {
      hotspotsHtml = `
        <button
          class="dealer-scene-pin"
          style="left:68%;top:55%;--dealer-col:#4ade80"
          data-action="open-growshop"
          data-tab="equip"
        >
          ${renderPersonSprite('nico_growshop', { size: 54, mood: 'happy', name: 'Nico' })}
          <div class="dealer-pin-meta">
            <span class="dealer-pin-name">Nico</span>
            <span class="dealer-pin-sub">La Hoja Verde</span>
            <span class="dealer-pin-note">Semillas, luces y abonos</span>
          </div>
        </button>
      `;
    } else if (locId === 'trastero') {
      const dealerPositions = {
        tuerto: { left: '22%', top: '52%' },
        puerto: { left: '52%', top: '40%' },
        perros: { left: '80%', top: '54%' },
        barbero: { left: '64%', top: '79%' },
      };
      const dealerPinsHtml = IC.Supplier.list(state)
        .map((emp) => {
          const rel = st.employers[emp.id];
          const unlocked = state.respect >= emp.minRespect;
          const pos = dealerPositions[emp.id] || { left: '50%', top: '55%' };
          const stockCount = (rel.stock || []).filter((s) => s.stockGrams > 0).length;
          return `
            <button
              class="dealer-scene-pin ${unlocked ? '' : 'locked'}"
              style="left:${pos.left};top:${pos.top};--dealer-col:${emp.color}"
              data-action="open-dealer"
              data-id="${emp.id}"
            >
              ${renderPersonSprite(emp.id, { size: 52, mood: rel.lastMood || 'neutral', name: emp.dealerName })}
              <div class="dealer-pin-meta">
                <span class="dealer-pin-name">${esc(emp.dealerName)}</span>
                <span class="dealer-pin-sub">${esc((/\((.+)\)/.exec(emp.name) || [0, emp.name])[1])}</span>
                ${
                  IC.Road.closed(state, emp.id)
                    ? '<span class="dealer-pin-note bad">Ya no te vende</span>'
                    : rel.meet
                    ? '<span class="dealer-pin-note good">Quiere conocerte</span>'
                    : unlocked
                    ? `<span class="dealer-pin-note">${rel.debt > 0 ? `<b class="bad">Le debes ${IC.State.dots(rel.debt)} €</b>` : (state.tutorialStep || 0) === 0 ? '<b>Te está esperando</b>' : `${stockCount === 0 ? 'No le queda nada' : stockCount === 1 ? 'Tiene una variedad' : `Tiene ${stockCount} variedades`}`}</span>`
                    : `<span class="dealer-pin-note">Te recibe con ${emp.minRespect} de respeto</span>`
                }
              </div>
            </button>
          `;
        })
        .join('');

      hotspotsHtml = dealerPinsHtml;
    } else {
      hotspotsHtml = waitingHere
        .slice(0, 2)
        .map((m, idx) => {
          const ag = m.agreed || { strainId: m.requestedStrainId || 'og_kush', grams: m.grams || 2, price: m.payout || 6 };
          const stName = esc((IC.Catalog.WEED_STRAINS[ag.strainId] || { name: 'hierba' }).name);
          const early = Math.max(0, (m.meetAtV || 0) - vCurr);
          // Vale con llevar algo de esa variedad en bolsas: darle de menos o de otra calidad es cosa tuya
          const hasAny = !!m.bag || IC.Stash.list(state, 'out').some((l) => l.strainId === ag.strainId && l.pack && l.pack <= IC.Stash.POCKET);
          const how = hasAny ? '' : (IC.Stash.statusOf(state, m) || {}).how;
          const body =
            early > 0
              ? `<strong>${esc(m.sender)}</strong><p>Llega a las ${IC.State.formatVirtualHM(m.meetAtV)}, faltan ${early} min</p>${
                  IC.Coop.getPresence(state) ? '' : `<button class="btn btn-amber" data-action="wait-meetup" data-id="${m.id}">Esperar aquí</button>`
                }`
              : `<strong>${esc(m.sender)}</strong><p>${ag.grams}g de ${stName} por ${IC.State.dots(ag.price)}€. Se va a las ${IC.State.formatVirtualHM(m.expiresAtV || vCurr + 60)}</p>${
                  hasAny
                    ? `<button class="btn btn-amber" data-action="open-deal" data-id="${m.id}">Hacer el pase</button>`
                    : how === 'casa'
                    ? `<button class="btn btn-secondary" data-action="go-bag" data-id="${m.id}">Ir al piso a embolsarla</button>`
                    : how === 'espera'
                    ? '<button class="btn btn-secondary" data-action="travel-loc" data-id="piso">Tu bolsa está en el piso. Ir a por ella</button>'
                    : `<button class="btn btn-secondary" data-action="travel-loc" data-id="trastero">No te queda ${stName}. Ir a Proveedores</button>`
                }`;
          return `
            <div class="scene-client-card ${early > 0 ? 'early' : ''}" data-key="${m.id}" style="left:${waitingHere.length > 1 ? (idx === 0 ? 70 : 29) : 56}%">
              ${renderPersonSprite(m.contactId || m.sender, { size: 190, name: m.sender })}
              <div class="scene-client-info">${body}</div>
            </div>`;
        })
        .join('');
    }
    // Los botones van en su propia capa: en el ordenador sobre la escena y en el móvil en una rejilla debajo
    let pinsHtml = '';
    if (locId === 'piso' || locId === 'trastero' || locId === 'growshop') {
      pinsHtml = hotspotsHtml;
      hotspotsHtml = '';
    }
    if (locId === 'piso' || waitingHere.length < 2) pinsHtml += IC.SkillsUI.spots(state, locId) + IC.BarrioUI.spots(state, locId) + IC.JobsUI.spots(state, locId) + IC.QuestsUI.spots(state, locId); // Con dos clientes delante no queda sitio
    const strangerHtml = IC.BarrioUI.panel(state);
    const talkHtml = strangerHtml || IC.MatesUI.panel(state) || IC.LiveUI.panel(state);
    if (talkHtml) pinsHtml = talkHtml; // Con alguien delante, lo demás espera
    if (st.travelingTo) pinsHtml = '';

    return `
      <div class="home ${state.era === 0 ? 'two' : ''}">
      <div class="stage-wrap">
      <div class="scene-stage phase-${indoors ? 'noche' : vPhase.id}">
        ${sceneVisual}
        <div class="scene-vignette"></div>
        ${IC.PoliceUI.sceneLayer(state)}
        ${indoors ? '' : IC.PatioUI.weather(state, locId)}
        <div class="stage-hud-overlay">
          <div class="stage-title-pill">
            <h2>${esc(locMeta.name)}</h2>
          </div>
          ${st.travelingTo ? '' : IC.BarrioUI.pills(state)}
          <div class="stage-actions-pill">
            ${state.era > 0 ? '<button class="btn btn-amber btn-sm" data-action="travel-loc" data-id="piso">Volver al barrio</button>' : ''}
          </div>
        </div>
        ${IC.MatesUI.layer(state, !!strangerHtml)}${IC.LiveUI.layer(state, !!strangerHtml)}
        ${hotspotsHtml}
      </div>
      ${IC.PoliceUI.bar(state)}
      ${pinsHtml ? `<div class="scene-pins">${pinsHtml}</div>` : ''}
      ${IC.SkillsUI.panel(state)}${IC.PoliceUI.jailCard(state)}
      </div>

      <aside>
        ${IC.QuestsUI.card(state)}
        ${IC.RoadUI.card(state)}
        ${IC.HomeUI.bag(state)}
        ${(state.tutorialStep || 0) < 3 ? '' : IC.SkillsUI.mini(state)}
      </aside>
      </div>
    `;
  }

  // =========================================================================
  // PESTAÑA 1 (ERA 1+): TU BARRIO, CON EL LOCAL DEL CÁRTEL Y LOS DEMÁS EDIFICIOS
  // =========================================================================
  function renderTabSede(state, ts) {
    // Fuera del barrio (citas con clientes, proveedores...) se ve la calle en cualquier era
    if (state.era === 0 || state.street.location !== 'piso') return renderEra0Esquina(state, ts);
    if (openGrowRoomEnv) return renderGrowRoomStage(state, openGrowRoomEnv);
    if (insideHq) return IC.HqUI.render(state, ts);
    if (insideLab && IC.Lab.isOpen(state)) return IC.LabUI.render(state, ts);

    const upg = state.buildings.upgrading;
    const vaultCap = IC.State.getVaultCap(state);
    const vaultAmt = Math.floor(state.buildings.tapaderaVault);
    const vaultPct = vaultCap > 0 ? Math.min(100, Math.round((vaultAmt / vaultCap) * 100)) : 0;
    const tapaderaRate = IC.State.getTapaderaHourlyIncome(state, ts);
    const tonsRate = IC.State.getHourlyTonsProduction(state);

    const hotspotsHtml = Object.values(IC.Catalog.BUILDINGS)
      .map((b) => {
        const pos = BUILDING_POSITIONS[b.id];
        const lvl = state.buildings[b.id];
        const isLocked = lvl === 0;
        const isSelected = selectedBuildingId === b.id;
        const isUpgradingThis = upg && upg.buildingId === b.id;
        // En tu local y en el laboratorio se entra; en los demás se ve su ficha
        const plot = b.id === 'garito' ? IC.GardenUI.status(state, IC.GardenUI.urgent(state)) : null;
        const lab = b.id === 'enfermeria' ? IC.LabUI.pin(state) : null;
        const door = plot ? { go: 'enter-hq', tone: plot.tone, now: plot.rank >= 5, text: plot.text } : lab ? { go: 'enter-lab', tone: lab.tone, now: lab.now, text: lab.text } : null;

        return `
          <button
            class="bldg-hotspot ${door ? `hq-door t-${door.tone} ${door.now ? 'now' : ''}` : isSelected ? 'selected' : ''}"
            style="left:${pos.left};top:${pos.top}"
            data-action="${door ? door.go : 'select-building'}"
            data-id="${b.id}"
          >
            ${
              isUpgradingThis
                ? `<span class="bldg-upgrade-pill">🔨 Nv.${upg.targetLevel} · <span data-countdown="${upg.endsAt}">${formatDuration(upg.endsAt - ts)}</span></span>`
                : ''
            }
            <div class="bldg-pin-card ${isLocked ? 'locked-bldg' : ''}">
              <span class="bldg-lvl-shield ${isLocked ? 'locked-shield' : ''}">${isLocked ? '🔒' : `Nv.${lvl}`}</span>
              <span class="bldg-pin-name">${esc(IC.Rooms.buildingName(state, b.id))}${door ? ` <small>${door.now ? esc(door.text) : 'Entrar'}</small>` : ''}</span>
            </div>
          </button>
        `;
      })
      .join('');

    const lootBubbleHtml =
      vaultAmt > 0
        ? `<button
             class="vault-loot-bubble ${vaultPct >= 100 ? 'full' : ''}"
             style="left:24%;top:62%"
             data-action="collect-vault"
           >💵 +${vaultAmt.toLocaleString('es-ES', { useGrouping: 'always' })}€</button>`
        : '';

    const selB = IC.Catalog.BUILDINGS[selectedBuildingId] || IC.Catalog.BUILDINGS.garaje;
    const selName = IC.Rooms.buildingName(state, selB.id);
    const selLvl = state.buildings[selB.id];
    const isLocked = selLvl === 0;
    const isMax = selLvl >= selB.maxLevel;
    const isUpgThis = upg && upg.buildingId === selB.id;
    const blockedByHq = !isLocked && selLvl >= state.buildings.garito;
    const cost = isLocked ? selB.unlockCost : isMax ? 0 : selB.upgradeCost(selLvl);
    const dur = isLocked || isMax ? 0 : selB.upgradeDuration(selLvl);
    const canUpgrade = !isMax && !upg && !blockedByHq && state.cash >= cost;

    let selExtraHtml = '';
    if (selB.id === 'tapadera' && selLvl > 0) {
      selExtraHtml = `
        <div class="progress-wrap">
          <div class="progress-labels">
            <span>Caja Fuerte (${tapaderaRate.toLocaleString('es-ES', { useGrouping: 'always' })}€/h)</span>
            <span>${vaultAmt.toLocaleString('es-ES', { useGrouping: 'always' })}€ / ${vaultCap.toLocaleString('es-ES', { useGrouping: 'always' })}€</span>
          </div>
          <div class="progress-bar"><div class="progress-fill ${vaultPct >= 100 ? 'red' : 'green'}" style="width:${vaultPct}%"></div></div>
        </div>
        <button class="btn btn-green btn-sm" data-action="collect-vault" ${vaultAmt <= 0 ? 'disabled' : ''}>
          💵 Vaciar Caja Fuerte (+${vaultAmt.toLocaleString('es-ES', { useGrouping: 'always' })}€)
        </button>
      `;
    }

    if (selB.id === 'enfermeria' && selLvl > 0) selExtraHtml = '<button class="btn btn-green btn-sm" data-action="enter-lab">Entrar</button>';

    if (isUpgThis) {
      const total = Math.max(1, upg.endsAt - upg.startedAt);
      const pct = Math.min(100, Math.round(((ts - upg.startedAt) / total) * 100));
      selExtraHtml += `
        <div class="progress-wrap">
          <div class="progress-labels">
            <span>Mejorando a Nv.${upg.targetLevel}</span>
            <span data-countdown="${upg.endsAt}">${formatDuration(upg.endsAt - ts)}</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" data-progress-start="${upg.startedAt}" data-progress-end="${upg.endsAt}" style="width:${pct}%"></div></div>
        </div>
      `;
    }

      return `
      <div class="stage-wrap">
      <div class="scene-stage phase-${IC.State.getDayPhase(state.worldMinutes || 570).id}">
        ${IC.HoodArt.render(state)}
        <div class="scene-vignette"></div>
        ${IC.PatioUI.weather(state, 'barrio')}
        <div class="stage-hud-overlay split">
          <div class="stage-title-pill">
            <h2>${esc(state.cartelName)} <em>barrio</em></h2>
            <span>Tu local es el de arriba a la izquierda.${state.era > 2 ? ` Para exportar: +${tonsRate} t/h` : ''}</span>
          </div>
          <div class="stage-actions-pill">
            <span class="tag">Banda: ${state.henchmen.length} de ${IC.Staff.capacity(state)}</span>
          </div>
        </div>
      </div>
      <div class="scene-pins">${IC.BarrioUI.panel(state) || IC.MatesUI.panel(state) || lootBubbleHtml + hotspotsHtml + IC.MatesUI.pins(state) + IC.BarrioUI.spots(state, 'piso')}</div>
      <p class="stage-note">Entra en tu local para plantar y guardar${IC.Lab.isOpen(state) ? ', y en el laboratorio para hacer lo demás' : ''}. Toca los demás edificios para comprarlos o mejorarlos.</p>
      ${IC.SkillsUI.panel(state)}
      </div>

      <div class="card highlight-amber">
          <div class="card-top">
            <h4 class="card-title">${selB.icon} ${esc(selName)}</h4>
            <span class="level-badge">${isLocked ? 'Sin construir' : `Nv. ${selLvl} / ${selB.maxLevel}`}</span>
          </div>
          ${isMax ? '' : IC.HoodArt.change(state, selB.id)}
          <p class="card-desc">${esc(selB.desc)}</p>
          <div class="card-meta">${esc(selB.effectText(selLvl))}</div>
          ${selExtraHtml}
          <div class="card-footer">
            ${
              isMax
                ? '<span class="tag tag-green">★ Nivel Máximo</span>'
                : `<span class="mono-tag">${isLocked ? `Compra: ${cost.toLocaleString('es-ES', { useGrouping: 'always' })}€` : `Mejora: ${cost.toLocaleString('es-ES', { useGrouping: 'always' })}€ · ${formatDuration(dur)}`}</span>
                   <button class="btn btn-amber btn-sm" data-action="upgrade-building" data-id="${selB.id}" ${canUpgrade ? '' : 'disabled'}>
                     ${isLocked ? `Comprar (${cost.toLocaleString('es-ES', { useGrouping: 'always' })}€)` : blockedByHq ? 'Amplía antes tu local' : upg ? 'Obra en curso' : `Mejorar a Nv.${selLvl + 1}`}
                   </button>`
            }
          </div>
      </div>

      ${IC.QuestsUI.card(state)}
      ${IC.RoadUI.card(state)}
      ${IC.SkillsUI.mini(state)}
    `;
  }

  // =========================================================================
  // ENTREGAS CAMUFLADAS (ERA 1+): van debajo de los encargos, en la app del móvil
  // =========================================================================
  // Los transportes que salieron antes de que hubiera repartidores acaban su viaje; los nuevos los hace tu gente
  function deliveries(state) {
    const list = state.cityDeliveries || [];
    if (!list.length) return '';
    // El tiempo y la barra los pone updateCountdownsInPlace: así la lista no se repinta cada segundo
    return `
      <header class="jb-head sub"><div><h2>En camino</h2></div></header>
      <div class="card">${list
        .map(
          (del) => `
          <div class="progress-wrap">
            <div class="progress-labels">
              <span>${esc(del.amountText)} de ${esc(del.itemName)} a <strong>${esc(del.districtName)}</strong>, por ${del.payout.toLocaleString('es-ES', { useGrouping: 'always' })} €</span>
              <span data-countdown="${del.endsAt}"></span>
            </div>
            <div class="progress-bar" style="height:7px"><div class="progress-fill green" data-progress-start="${del.startedAt}" data-progress-end="${del.endsAt}"></div></div>
          </div>`
        )
        .join('')}</div>`;
  }

  // =========================================================================
  // PESTAÑA 2: TU BANDA
  // =========================================================================
  function renderTabBanda(state, ts) {
    if (!isTabUnlocked(state, 'banda')) {
      return `<div class="card highlight-amber"><h3 class="section-title">🔒 Tu Banda (Era II)</h3><p class="card-desc">Primero funda tu propio cártel, ahorrando 1.800 € con 200 de respeto o quitándole la esquina al Tuerto. Luego podrás contratar gente.</p></div>`;
    }

    return IC.CrewUI.tab(state);
  }

  // =========================================================================
  // PESTAÑA 3: LA COMISARÍA
  // =========================================================================
  function renderTabComisaria(state, ts) {
    if (!isTabUnlocked(state, 'comisaria')) {
      return `<div class="card highlight-amber"><h3 class="section-title">🔒 La Comisaría (Era II)</h3><p class="card-desc">Funda primero tu propio cártel para empezar a comprar patrulleros, sargentos, inspectores de aduanas y al Comisario Jefe.</p></div>`;
    }

    const contactsHtml = IC.Catalog.POLICE_CONTACTS.map((c) => {
      const unlocked = state.buildings.garito >= c.requiredHq;
      const until = state.police[`${c.id}Until`] || 0;
      const active = until > ts;
      const canPay = unlocked && state.cash >= c.cost;

      return `
        <div class="card ${active ? 'highlight-amber' : ''}">
          <div class="card-top">
            <div>
              <div style="color:var(--amber-bright);font-size:0.78rem;letter-spacing:0.15em">${POLICE_STARS[c.id]}</div>
              <h4 class="card-title">${esc(c.name)}</h4>
            </div>
            <span class="tag ${active ? 'tag-green' : unlocked ? '' : 'tag-red'}">
              ${active ? 'EN NÓMINA' : unlocked ? 'Disponible' : `Local de nivel ${c.requiredHq}`}
            </span>
          </div>
          <p class="card-desc">${esc(c.benefit)}</p>
          <div class="card-meta">
            ${
              active
                ? `Cobertura: <strong data-countdown="${until}">${formatDuration(until - ts)}</strong> · <span style="color:#fca5a5">+15% Calor si caduca</span>`
                : `Soborno: <strong>${c.cost.toLocaleString('es-ES', { useGrouping: 'always' })}€ / ${c.durationLabel}</strong>`
            }
          </div>
          <div class="card-footer">
            <span class="mono-tag">${c.cost.toLocaleString('es-ES', { useGrouping: 'always' })}€</span>
            <button class="btn btn-amber btn-sm" data-action="pay-bribe" data-id="${c.id}" ${canPay ? '' : 'disabled'}>
              ${active ? 'Renovar' : 'Sobornar'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    const chiefActive = state.police.comisarioUntil > ts;
    const opsHtml = IC.Catalog.POLICE_OPS.map((op) => {
      const cdUntil = state.police.opCooldowns[op.id] || 0;
      const onCd = cdUntil > ts;
      const activeFx = state.police.activeEffects[op.id];
      const canLaunch = chiefActive && !onCd && state.cash >= op.cost;

      return `
        <div class="card ${activeFx && activeFx.endsAt > ts ? 'highlight-red' : ''}">
          <div class="card-top">
            <h4 class="card-title">🚨 ${esc(op.name)}</h4>
            <span class="level-badge">${op.cost.toLocaleString('es-ES', { useGrouping: 'always' })}€</span>
          </div>
          <p class="card-desc">${esc(op.desc)}</p>
          ${
            activeFx && activeFx.endsAt > ts
              ? `<div class="card-meta">Activo sobre <strong>${esc(IC.Catalog.FACTIONS[activeFx.factionId].name)}</strong> · <span data-countdown="${activeFx.endsAt}">${formatDuration(activeFx.endsAt - ts)}</span></div>`
              : ''
          }
          <div class="card-footer">
            <span class="mono-tag">${onCd ? `Espera: ${formatDuration(cdUntil - ts)}` : `CD: ${op.cooldownSecs / 3600}h`}</span>
            <button class="btn btn-danger btn-sm" data-action="exec-police-op" data-id="${op.id}" ${canLaunch ? '' : 'disabled'}>
              ${chiefActive ? (onCd ? 'Enfriando' : 'Ordenar') : 'Requiere Comisario'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="scene-banner">
        <div class="siren-bar"></div>
        <img src="assets/scene_comisaria.jpg" alt="La Comisaría" />
        <div class="scene-banner-grad">
          <div>
            <span class="stamp-red">CORRUPCIÓN POLICIAL</span>
            <h2 class="modal-title">La Comisaría — Nómina Clandestina</h2>
          </div>
          <p class="muted-sm" style="margin:0;color:#dfd4c2">Compra placas para cubrir rutas locales y aduanas internacionales. Si un soborno caduca, +15% Calor.</p>
        </div>
      </div>

      <div class="cards-grid-2">${contactsHtml}</div>

      <section>
        <div class="section-header">
          <h2 class="section-title">Operaciones del Comisario Jefe</h2>
          <div class="inline-pair">
            <label class="muted-sm" style="margin:0">Cártel objetivo:</label>
            <select class="select-dark" id="select-police-target">
              ${Object.values(IC.Catalog.FACTIONS)
                .map((f) => `<option value="${f.id}" ${selectedPoliceOpFaction === f.id ? 'selected' : ''}>${esc(f.name)}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="cards-grid-3">${opsHtml}</div>
      </section>
    `;
  }

  // =========================================================================
  // PESTAÑA 4: MAPA Y FACCIONES (ERA 2+)
  // =========================================================================
  function renderTabMapa(state) {
    if (!isTabUnlocked(state, 'mapa')) {
      return `<div class="card highlight-amber"><h3 class="section-title">🔒 Los barrios (Era III)</h3><p class="card-desc">Amplía <strong>tu local a nivel 2</strong> y llega a <strong>95 de Respeto</strong> para disputarles la ciudad a las otras cuatro bandas.</p></div>`;
    }
    return IC.WarUI.tab(state);
  }

  // =========================================================================
  // PESTAÑA 5: RUTAS GLOBALES — MODO EL PATRÓN (AVIONETAS Y NARCOSUBMARINOS)
  // =========================================================================
  function quadPoint(p0, p1, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    };
  }

  function controlPointForRoute(orig, dest) {
    const mx = (orig.x + dest.x) * 0.5;
    const my = Math.min(orig.y, dest.y) - 65;
    return { x: mx, y: Math.max(25, my) };
  }

  function renderTabExportar(state, ts) {
    if (!isTabUnlocked(state, 'exportar')) {
      return `
        <div class="card highlight-amber">
          <h3 class="section-title">🔒 Rutas Globales — Modo El Patrón (Era IV)</h3>
          <p class="card-desc">
            Amplía <strong>tu local a nivel 3</strong> (o alcanza <strong>90 de Respeto</strong>) para desbloquear la exportación intercontinental de <strong>toneladas</strong> en Lanchas Rápidas, Avionetas Cessna, Contenedores y <strong>Narcosubmarinos Artesanales</strong> hacia Miami, Nueva York, Madrid/Galicia, Róterdam, Ciudad de México y Tokio.
          </p>
        </div>
      `;
    }

    const orig = IC.Catalog.EXPORT_ORIGIN;
    const activeByDest = {};
    state.exports.activeShipments.forEach((s) => {
      activeByDest[s.destId] = true;
    });

    // Arcos SVG de las 6 rutas
    const arcsSvg = IC.Catalog.EXPORT_DESTINATIONS.map((d) => {
      const cp = controlPointForRoute(orig, d);
      const cls = activeByDest[d.id] ? 'export-arc active' : selectedExportDestId === d.id ? 'export-arc selected' : 'export-arc';
      return `<path class="${cls}" d="M ${orig.x} ${orig.y} Q ${cp.x} ${cp.y} ${d.x} ${d.y}" />`;
    }).join('');

    // Pines de ciudades destino
    const destPinsHtml = IC.Catalog.EXPORT_DESTINATIONS.map((d) => {
      const sel = selectedExportDestId === d.id;
      return `
        <button
          class="dest-pin ${sel ? 'selected' : ''}"
          style="left:${(d.x / 1000) * 100}%;top:${(d.y / 500) * 100}%"
          data-action="select-export-dest"
          data-id="${d.id}"
        >
          <span class="dest-pin-name">${esc(d.name.split(' (')[0])}</span>
          <span class="dest-pin-price">${(d.pricePerTon / 1000).toFixed(1).replace('.', ',')}k€/t</span>
        </button>
      `;
    }).join('');

    // Blips animados de envíos activos viajando sobre el radar
    const movingBlipsHtml = state.exports.activeShipments
      .map((shp) => {
        const d = IC.Catalog.EXPORT_DESTINATIONS.find((x) => x.id === shp.destId);
        const v = IC.Catalog.EXPORT_VEHICLES.find((x) => x.id === shp.vehicleId);
        if (!d || !v) return '';
        const t = Math.max(0, Math.min(1, (ts - shp.startedAt) / Math.max(1, shp.endsAt - shp.startedAt)));
        const cp = controlPointForRoute(orig, d);
        const pt = quadPoint(orig, cp, d, t);
        return `
          <div
            class="moving-shipment-blip"
            data-ship-id="${shp.id}"
            style="left:${(pt.x / 1000) * 100}%;top:${(pt.y / 500) * 100}%"
          >
            ${v.icon} ${shp.tons}t · <span data-countdown="${shp.endsAt}">${formatDuration(shp.endsAt - ts)}</span>
          </div>
        `;
      })
      .join('');

    const selDest = IC.Catalog.EXPORT_DESTINATIONS.find((d) => d.id === selectedExportDestId) || IC.Catalog.EXPORT_DESTINATIONS[0];
    const selVeh = IC.Catalog.EXPORT_VEHICLES.find((v) => v.id === selectedExportVehicleId) || IC.Catalog.EXPORT_VEHICLES[0];
    const vehUnlocked = state.exports.unlockedVehicles.includes(selVeh.id);
    const estRisk = IC.Actions.computeExportRisk(state, selVeh, selDest, ts);
    const prefMult = selDest.preferred.includes(selVeh.id) ? 1.1 : 1.0;
    const estPayout = Math.round(selVeh.capacityTons * selDest.pricePerTon * prefMult);
    const canLaunch =
      vehUnlocked &&
      state.exports.activeShipments.length < 3 &&
      state.exports.tonsStock >= selVeh.capacityTons &&
      state.cash >= selVeh.runCost;

    const vehiclesHtml = IC.Catalog.EXPORT_VEHICLES.map((v) => {
      const unlocked = state.exports.unlockedVehicles.includes(v.id);
      const isSel = selectedExportVehicleId === v.id;
      return `
        <div class="card vehicle-card ${isSel ? 'selected' : ''}" data-action="select-export-vehicle" data-id="${v.id}">
          <div class="card-top">
            <h4 class="card-title">${v.icon} ${esc(v.name)}</h4>
            <span class="tag ${unlocked ? 'tag-green' : ''}">${unlocked ? `${v.capacityTons} t` : `🔒 ${v.unlockCost.toLocaleString('es-ES', { useGrouping: 'always' })}€`}</span>
          </div>
          <p class="card-desc">${esc(v.desc)}</p>
          <div class="pill-stats-row">
            <span class="stat-pill amber">⏱ ~${v.durationSecs}s</span>
            <span class="stat-pill">Gasto: ${v.runCost.toLocaleString('es-ES', { useGrouping: 'always' })}€</span>
            <span class="stat-pill red">Riesgo base ${Math.round(v.baseRisk * 100)}%</span>
          </div>
          ${
            !unlocked
              ? `<div class="card-footer">
                   <button class="btn btn-amber btn-sm" style="width:100%" data-action="unlock-vehicle" data-id="${v.id}" ${state.cash < v.unlockCost ? 'disabled' : ''}>
                     Comprar ${v.icon} (${v.unlockCost.toLocaleString('es-ES', { useGrouping: 'always' })}€)
                   </button>
                 </div>`
              : ''
          }
        </div>
      `;
    }).join('');

    return `
      <div class="stage-wrap">
      <div class="radar-stage">
        <div class="radar-grid-lines"></div>
        <div class="radar-sweep"></div>
        <svg class="world-svg" viewBox="0 0 1000 500" preserveAspectRatio="none">
          <!-- Siluetas continentales estilizadas (América, Europa, África, Asia) -->
          <path class="world-continent" d="M 85 75 L 250 55 L 345 120 L 310 190 L 245 235 L 210 265 L 175 235 L 120 175 Z" />
          <path class="world-continent" d="M 245 275 L 315 285 L 365 345 L 320 455 L 265 445 L 240 345 Z" />
          <path class="world-continent" d="M 455 110 L 555 85 L 615 135 L 575 185 L 465 180 Z" />
          <path class="world-continent" d="M 465 200 L 580 205 L 625 290 L 560 415 L 495 365 L 445 265 Z" />
          <path class="world-continent" d="M 615 95 L 860 90 L 905 190 L 820 265 L 690 250 L 620 185 Z" />
          <path class="world-continent" d="M 800 335 L 905 340 L 920 420 L 820 425 Z" />
          ${arcsSvg}
        </svg>
        <div class="stage-hud-overlay split">
          <div class="stage-title-pill">
            <h2>Radar de exportación</h2>
            <span>Para exportar: <strong>${state.exports.tonsStock.toFixed(2)} t</strong> (+${IC.State.getHourlyTonsProduction(state)} t/h) · Envíos en curso: ${state.exports.activeShipments.length}/3</span>
          </div>
          <div class="stage-actions-pill">
            <button class="btn btn-secondary btn-sm" data-action="buy-tons" data-id="1" ${state.cash < 4200 ? 'disabled' : ''}>+1 t (4.200€)</button>
            <button class="btn btn-amber btn-sm" data-action="buy-tons" data-id="5" ${state.cash < 21000 ? 'disabled' : ''}>+5 t (21.000€)</button>
          </div>
        </div>
        <div class="origin-beacon" style="left:${(orig.x / 1000) * 100}%;top:${(orig.y / 500) * 100}%" title="Tu Cártel"></div>
        ${IC.Catalog.EXPORT_DESTINATIONS.map((d) => `<i class="dest-dot ${selectedExportDestId === d.id ? 'on' : ''}" style="left:${(d.x / 1000) * 100}%;top:${(d.y / 500) * 100}%">${esc(d.name.split(' (')[0])}</i>`).join('')}
        ${movingBlipsHtml}
      </div>
      <div class="scene-pins radar-pins">${destPinsHtml}</div>
      <p class="stage-note">Para exportar: <strong>${state.exports.tonsStock.toFixed(2)} t</strong> (+${IC.State.getHourlyTonsProduction(state)} t/h). Envíos en curso: ${state.exports.activeShipments.length}/3</p>
      </div>

      <div class="fleet-scene-banner">
        <img class="scene-stage-img" src="${selVeh.id === 'submarino' || selVeh.id === 'contenedor' || selVeh.id === 'lancha' ? 'assets/art_muelles.jpg' : 'assets/art_control.jpg'}" alt="Escena de despacho" />
        <div class="fleet-scene-caption">
          <span class="stamp-amber">${selVeh.id === 'submarino' ? 'ASTILLERO SUBTERRÁNEO · 12 TONELADAS' : selVeh.id === 'avioneta' ? 'PISTA CLANDESTINA EN LA SELVA' : 'MUELLE DE DESPACHO MARÍTIMO'}</span>
          <h3 class="section-title">${selVeh.icon} ${esc(selVeh.name)} listo para despacho</h3>
          ${
            state.phone && state.phone.flashExportBonus && state.phone.flashExportBonus.endsAt > ts
              ? `<span class="tag tag-green">📱 BONO MÓVIL ACTIVO: +${state.phone.flashExportBonus.bonusPct}% en ${esc(IC.Catalog.EXPORT_DESTINATIONS.find((x) => x.id === state.phone.flashExportBonus.destId)?.name || '')}</span>`
              : ''
          }
        </div>
      </div>

      <div class="card highlight-amber">
        <div class="card-top">
          <div>
            <h4 class="card-title">🎯 Despacho hacia ${esc(selDest.name)} (${esc(selDest.region)})</h4>
            <p class="card-desc">${esc(selDest.desc)}</p>
          </div>
          <span class="tag tag-green">${selDest.pricePerTon.toLocaleString('es-ES', { useGrouping: 'always' })}€ / tonelada</span>
        </div>
        <div class="pill-stats-row">
          <span class="stat-pill amber">Transporte: ${selVeh.icon} ${esc(selVeh.name)} (${selVeh.capacityTons} t)</span>
          <span class="stat-pill green">Cobro estimado: ${estPayout.toLocaleString('es-ES', { useGrouping: 'always' })}€${prefMult > 1 ? ' (+10% ruta ideal)' : ''}</span>
          <span class="stat-pill red">Riesgo Aduana/Radar: ${Math.round(estRisk * 100)}%</span>
          <span class="stat-pill">Logística: ${selVeh.runCost.toLocaleString('es-ES', { useGrouping: 'always' })}€</span>
        </div>
        <div class="card-footer">
          <span class="muted-sm">El Inspector de Aduanas, Hackers, Los del Puerto y La Firma reducen el riesgo de intercepción.</span>
          <button class="btn btn-amber" data-action="launch-export" ${canLaunch ? '' : 'disabled'}>
            🚀 Despachar ${selVeh.capacityTons} t en ${selVeh.icon} hacia ${esc(selDest.name.split(' (')[0])}
          </button>
        </div>
      </div>

      <section>
        <div class="section-header">
          <div>
            <h2 class="section-title">Flota Clandestina del Cártel</h2>
            <p class="section-sub">Selecciona o compra Lanchas, Avionetas, Contenedores y Narcosubmarinos.</p>
          </div>
        </div>
        <div class="cards-grid-4">${vehiclesHtml}</div>
      </section>
    `;
  }

  const TABS = { sede: renderTabSede, banda: renderTabBanda, comisaria: renderTabComisaria, mapa: renderTabMapa, exportar: renderTabExportar };
  let paintedView = '';
  let paintedHtml = '';

  // quiet: lo pide el reloj. Si no ha cambiado nada no se toca, y si algo cambia se cambia solo eso
  function renderActiveTab(state, now, quiet) {
    const ts = now || IC.State.nowSec();
    const container = document.getElementById('tab-content');
    const html = TABS[activeTab](state, ts);
    // Al salir a la calle, fuera del local y del laboratorio
    if (state.street.location !== 'piso' || state.era === 0) insideHq = insideLab = false;
    if (insideLab && !IC.Lab.isOpen(state)) insideLab = false;
    const view = [activeTab, openGrowRoomEnv || '', insideHq, insideLab ? IC.LabUI.key() : '', state.street.location, state.era > 0].join('|');
    if (view !== paintedView) container.innerHTML = html;
    else if (!quiet || html !== paintedHtml) IC.Paint.into(container, html, quiet);
    paintedView = view;
    paintedHtml = html;

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });

    const rainCanvas = container.querySelector('canvas[data-rain]');
    if (IC.FX) IC.FX.startRainOnCanvas(rainCanvas);
  }

  function renderEventModal(state, now) {
    const modal = document.getElementById('modal-event');
    if (!state.pendingEvent) {
      modal.classList.add('hidden');
      return;
    }

    const ts = now || IC.State.nowSec();
    const pending = state.pendingEvent;
    const ev = IC.Catalog.NARRATIVE_EVENTS[pending.eventId];
    if (!ev) return;

    const eff = IC.State.getEffectiveStats(state);
    document.getElementById('event-art').src = ev.art || 'assets/art_muelles.jpg';
    document.getElementById('event-job-kicker').textContent = pending.jobTitle || 'Encuentro';
    document.getElementById('event-title').textContent = ev.title;
    document.getElementById('event-summary').textContent = ev.summary;

    const baseStrip = document.getElementById('event-base-strip');
    if (pending.exportShipment) {
      baseStrip.textContent = `Cargamento en juego: ${pending.exportShipment.tons} t · Valor total: ${pending.exportShipment.payout.toLocaleString('es-ES', { useGrouping: 'always' })}€`;
    } else {
      baseStrip.textContent = `Botín base: +${(pending.baseReward || 0).toLocaleString('es-ES', { useGrouping: 'always' })}€ · Calor base: +${pending.baseHeat || 0}%`;
    }

    const optsHost = document.getElementById('event-options');
    let anyUnlocked = false;
    const buttons = ev.options.map((opt) => {
      const ok = opt.check(state, eff, ts);
      if (ok) anyUnlocked = true;
      const fxParts = [];
      if (opt.effects.cash) {
        fxParts.push(opt.effects.cash > 0 ? `+${opt.effects.cash.toLocaleString('es-ES', { useGrouping: 'always' })}€` : `-${Math.abs(opt.effects.cash).toLocaleString('es-ES', { useGrouping: 'always' })}€`);
      }
      if (opt.effects.tons) fxParts.push(`+${opt.effects.tons} t`);
      if (opt.effects.exportOutcome === 'full') fxParts.push('100% del cargamento');
      if (opt.effects.exportOutcome === 'partial') fxParts.push('80% del cargamento');
      if (opt.effects.exportOutcome === 'half') fxParts.push('50% del cargamento');
      if (opt.effects.moral) fxParts.push(`${opt.effects.moral > 0 ? '+' : ''}${opt.effects.moral} Moral`);
      if (opt.effects.respect) fxParts.push(`${opt.effects.respect > 0 ? '+' : ''}${opt.effects.respect} Resp`);
      if (opt.effects.heat) fxParts.push(`${opt.effects.heat > 0 ? '+' : ''}${opt.effects.heat}% Calor`);
      if (opt.effects.factions) {
        Object.entries(opt.effects.factions).forEach(([fid, delta]) => {
          fxParts.push(`${delta > 0 ? '+' : ''}${delta} ${IC.Catalog.FACTIONS[fid].name}`);
        });
      }
      if (opt.effects.injuryRisk) fxParts.push('Riesgo herida');

      return `
        <button class="event-option-btn" data-action="resolve-event" data-key="${opt.key}" ${ok ? '' : 'disabled'}>
          <div class="event-opt-head">
            <span>Opción ${opt.key}: ${esc(opt.label)}</span>
            <span class="tag ${ok ? 'tag-green' : 'tag-red'}">${esc(opt.reqLabel)}</span>
          </div>
          <div class="event-opt-fx">${esc(fxParts.join(' · '))}</div>
        </button>
      `;
    });

    if (!anyUnlocked) {
      buttons.push(`
        <button class="event-option-btn" data-action="resolve-event" data-key="FALLBACK">
          <div class="event-opt-head">
            <span>Retirada discreta (sin requisito)</span>
            <span class="tag">Salida segura</span>
          </div>
          <div class="event-opt-fx">Solo cobras el botín base · +5% Calor</div>
        </button>
      `);
    }

    optsHost.innerHTML = buttons.join('');
    modal.classList.remove('hidden');
  }

  function showOfflineModal(summary) {
    const modal = document.getElementById('modal-offline');
    const items = [];
    if (summary.energyGained > 0) items.push(`⚡ Energía regenerada: +${summary.energyGained}`);
    if (summary.vaultAdded >= 1) items.push(`🏪 Caja Tapadera: +${Math.floor(summary.vaultAdded).toLocaleString('es-ES', { useGrouping: 'always' })}€`);
    if (summary.tonsProduced > 0) items.push(`📦 Producción del cártel: +${summary.tonsProduced} t`);
    if (summary.heatReduced > 0) items.push(`❄ Calor reducido: -${summary.heatReduced}%`);
    if (summary.buildingCompleted) items.push(`🏛 Obra terminada: ${summary.buildingCompleted}`);
    if (summary.exportsCompleted > 0) items.push(`✈ ${summary.exportsCompleted} exportación(es) completadas: +${summary.exportsCash.toLocaleString('es-ES', { useGrouping: 'always' })}€`);
    if (summary.jobReady) items.push(`📋 Encuentro listo: "${summary.jobReady}"`);
    if (summary.routesCompleted > 0) items.push(`🚚 Los viajes que quedaban por acabar: +${summary.routesCash.toLocaleString('es-ES', { useGrouping: 'always' })}€`);
    if (summary.workerSalesCash > 0) items.push(`👥 Tu gente vendió ${IC.State.formatWeight(summary.workerSalesGrams)}: +${Math.floor(summary.workerSalesCash).toLocaleString('es-ES', { useGrouping: 'always' })}€`);
    if (summary.promotions.length > 0) items.push(`★ Ya son lugartenientes: ${summary.promotions.join(', ')}`);
    if (summary.taxAccrued > 0) items.push(`🗺 Impuestos territoriales: +${summary.taxAccrued.toLocaleString('es-ES', { useGrouping: 'always' })}€`);
    if (summary.bribesExpired.length > 0) items.push(`⚠ Sobornos caducados (+15% Calor): ${summary.bribesExpired.join(', ')}`);
    if (summary.betrayals.length > 0) summary.betrayals.forEach((b) => items.push(`🗡 ${b}`));
    if (summary.raidTriggered) items.push(`🚨 ¡REDADA AUTOMÁTICA! Perdiste ${summary.raidTriggered.lostCash.toLocaleString('es-ES', { useGrouping: 'always' })}€ (40%).`);
    if (items.length === 0) return;

    document.getElementById('offline-duration-text').textContent = `Tiempo transcurrido: ${formatDuration(summary.elapsedSecs)}.`;
    document.getElementById('offline-list').innerHTML = items.map((x) => `<li>${esc(x)}</li>`).join('');
    modal.classList.remove('hidden');
  }

  function updateCountdownsInPlace(ts, state) {
    document.querySelectorAll('[data-countdown]').forEach((el) => {
      const target = Number(el.getAttribute('data-countdown'));
      if (!Number.isFinite(target)) return;
      el.textContent = formatDuration(Math.max(0, target - ts));
    });
    document.querySelectorAll('[data-progress-start][data-progress-end]').forEach((el) => {
      const start = Number(el.getAttribute('data-progress-start'));
      const end = Number(el.getAttribute('data-progress-end'));
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
      const pct = Math.max(0, Math.min(100, Math.round(((ts - start) / (end - start)) * 100)));
      el.style.width = `${pct}%`;
    });

    // Barras y cuentas atrás en TIEMPO VIRTUAL (cultivos en días/horas virtuales)
    if (state) {
      const vCurr = Math.floor(state.worldMinutes || 570);
      document.querySelectorAll('[data-vcountdown]').forEach((el) => {
        const targetV = Number(el.getAttribute('data-vcountdown'));
        if (!Number.isFinite(targetV)) return;
        el.textContent = formatVirtualDuration(Math.max(0, targetV - vCurr));
      });
      document.querySelectorAll('[data-vprogress-start][data-vprogress-end]').forEach((el) => {
        const startV = Number(el.getAttribute('data-vprogress-start'));
        const endV = Number(el.getAttribute('data-vprogress-end'));
        if (!Number.isFinite(startV) || !Number.isFinite(endV) || endV <= startV) return;
        const pct = Math.max(0, Math.min(100, Math.round(((vCurr - startV) / (endV - startV)) * 100)));
        el.style.width = `${pct}%`;
      });
      if (state.grow) {
        document.querySelectorAll('[data-vgrow-fill]').forEach((el) => {
          const b = state.grow[el.getAttribute('data-vgrow-fill')];
          if (!b || b.status !== 'growing') return;
          const pct = Math.max(0, Math.min(100, Math.round(((b.progressV || 0) / Math.max(1, b.durationVMins || 1)) * 100)));
          el.style.width = `${pct}%`;
        });
      }
    }

    // Mover suavemente los blips de envíos internacionales sobre el mapa radar cada segundo
    if (state && state.exports && activeTab === 'exportar') {
      const orig = IC.Catalog.EXPORT_ORIGIN;
      state.exports.activeShipments.forEach((shp) => {
        const el = document.querySelector(`[data-ship-id="${shp.id}"]`);
        const d = IC.Catalog.EXPORT_DESTINATIONS.find((x) => x.id === shp.destId);
        if (!el || !d) return;
        const t = Math.max(0, Math.min(1, (ts - shp.startedAt) / Math.max(1, shp.endsAt - shp.startedAt)));
        const cp = controlPointForRoute(orig, d);
        const pt = quadPoint(orig, cp, d, t);
        el.style.left = `${(pt.x / 1000) * 100}%`;
        el.style.top = `${(pt.y / 500) * 100}%`;
      });
    }
  }

  function renderAll(state, now) {
    const ts = now || IC.State.nowSec();
    renderHeader(state, ts);
    renderActiveTab(state, ts);
    renderLog(state);
  }

  function setTab(tabName, state) {
    activeTab = tabName;
    renderActiveTab(state, IC.State.nowSec());
  }

  function selectBuilding(id, state) {
    selectedBuildingId = id;
    renderActiveTab(state, IC.State.nowSec());
  }

  function selectExportDest(id, state) {
    selectedExportDestId = id;
    renderActiveTab(state, IC.State.nowSec());
  }

  function selectExportVehicle(id, state) {
    selectedExportVehicleId = id;
    renderActiveTab(state, IC.State.nowSec());
  }

  const keyed = (list) => list.reduce((o, l) => Object.assign(o, { [IC.Stash.keyOf(l)]: l.grams }), {});
  function renderBackpackModal(state) {
    const modal = document.getElementById('modal-backpack');
    const body = document.getElementById('backpack-modal-body');
    if (!modal || !body) return;

    const slots = IC.State.getSlots(state);
    const space = IC.Stash.room(state);
    const used = space.used;
    const totalG = IC.State.getTotalBackpackUnits(state);
    const total = space.total;
    const store = state.era > 0;
    const totalValue = Math.round(slots.reduce((sum, sl) => sum + (sl && sl.grams > 0 ? sl.grams * IC.State.getSlotUnitValue(sl) : 0), 0));
    // Lo reservado no lo toca tu gente. Unas joyas no las vende nadie de la banda
    const keyOf = (sl) => (store && (!IC.State.isContrabandSlot(sl) || IC.LabData.GOODS[sl.itemId]) ? IC.Staff.lotKey(sl) : '');
    const isHeld = (sl) => !!(state.staff && state.staff.hold[keyOf(sl)]);

    const countEl = document.getElementById('bp-slot-count');
    const weightEl = document.getElementById('bp-total-weight');
    if (countEl) {
      countEl.textContent = space.text;
      countEl.classList.toggle('over', space.over > 0);
    }
    document.getElementById('bp-pic').className = `hd-i i-${IC.HudUI.bagLook(state)}`;
    if (weightEl) weightEl.textContent = IC.State.formatWeight(totalG);
    document.getElementById('bp-title').textContent = store ? 'Almacén' : 'Tu alijo';
    // Qué hay encima y qué ha quedado en casa. Las bolsas de las citas van aparte: no ocupan hueco
    const out = !store && state.street.location !== 'piso';
    const pools = out ? [['Encima', keyed(IC.Stash.list(state, 'out'))]] : [];
    const tagOf = (sl) => {
      const k = IC.Stash.keyOf(sl);
      const hit = pools.find(([, left]) => left[k] > 0);
      if (!hit || IC.State.isContrabandSlot(sl)) return '';
      hit[1][k] -= sl.grams;
      return hit[0];
    };
    const bags = store ? [] : IC.Stash.orders(state).filter((m) => m.bag);

    if (selectedBackpackSlot < 0 || !slots[selectedBackpackSlot]) {
      selectedBackpackSlot = slots.findIndex((s) => s && s.grams > 0);
    }

    // En el almacén se ve una fila libre después de lo último; el resto se cuenta
    const last = slots.reduce((n, sl, i) => (sl && sl.grams > 0 ? i + 1 : n), 0);
    const show = store ? Math.min(total, Math.ceil(last / 3) * 3 + 3) : total;
    const gridHtml = slots
      .slice(0, Math.max(show, last))
      .map((sl, idx) => {
        if (!sl || sl.grams <= 0) return '<div class="bp-slot empty" title="Hueco libre"></div>';
        const weed = !IC.State.isContrabandSlot(sl);
        const x = look(state, sl, 40);
        const floor = idx >= total; // No cabe en ningún hueco
        const tag = floor ? (out ? 'Sin sitio' : 'Por el suelo') : tagOf(sl);
        return `
          <button
            class="bp-slot occupied ${selectedBackpackSlot === idx ? 'selected' : ''} ${isHeld(sl) ? 'held' : ''}"
            style="--q-color:${x.color};--q-bg:${x.bg}"
            data-action="select-bp-slot"
            data-id="${idx}"
          >
            ${tag ? `<span class="bp-on ${floor ? 'floor' : ''}">${tag}</span>` : ''}
            ${weed && sl.pack && sl.grams > sl.pack ? `<span class="bp-count">×${sl.grams / sl.pack}</span>` : ''}
            <div class="bp-slot-art">${weed ? IC.Bags.icon(sl, 60) : x.art}</div>
            <div class="bp-slot-footer">
              <div class="bp-slot-name">${esc(x.name)}</div>
              <div class="bp-slot-weight-row">
                <span class="bp-weight-pill">${IC.State.formatSlotAmount(sl).replace('pastillas', 'uds')}</span>
                <span class="bp-val-mini">${IC.State.dots(x.worth)} €</span>
              </div>
            </div>
          </button>
        `;
      })
      .join('');

    let inspectorHtml = `
      <div class="bp-inspector bp-inspector-empty">
        <strong>${store ? 'El almacén está vacío' : 'No te queda nada'}</strong>
        <p>
          ${store ? 'Aquí va lo que cosechas, lo que compras y lo que mueve tu gente.' : 'En cada hueco caben 200 g sueltos, 20 bolsas iguales o un kilo. Cuanto más grande la bolsa, menos sitio ocupa.'}
        </p>
      </div>
    `;

    const sel = selectedBackpackSlot >= 0 ? slots[selectedBackpackSlot] : null;
    if (sel && sel.grams > 0) {
      const isContra = IC.State.isContrabandSlot(sel);
      const x = look(state, sel, isContra ? 48 : 52);
      const made = isContra && IC.LabData.GOODS[sel.itemId];
      const how = !isContra
        ? ''
        : state.era === 0
        ? 'Tú no tienes a quién vendérselo. Llévaselo a un proveedor.'
        : !made
        ? 'Tu gente no vende esto. Llévaselo a un proveedor.'
        : made.night
        ? 'Lo venden tus chavales de noche. También lo puede llevar un repartidor a otros barrios.'
        : 'En tu calle no se puede vender. Que lo lleve un repartidor a otros barrios, o véndeselo a un proveedor.';
      const n = sel.pack ? sel.grams / sel.pack : 0;
      const amount = !sel.pack ? IC.State.formatSlotAmount(sel) : sel.pack >= 1000 ? 'Un kilo' : `${n} de ${sel.pack} g`;
      const lot = !isContra && IC.Stash.lots(state, 'home').find((l) => l.strainId === sel.strainId && l.qualityId === sel.qualityId);
      const cap = isContra ? 1000 : IC.Stash.capOf(sel.pack);
      const fits = isContra
        ? 'En cada hueco cabe un kilo o mil unidades.'
        : !sel.pack
        ? `Suelta. Caben ${cap} g en un hueco.`
        : sel.pack >= 1000
        ? 'Un kilo ocupa un hueco entero.'
        : `Caben ${cap / sel.pack} de ${sel.pack} g en un hueco.`;
      const stays = isContra || store ? '' : !sel.pack ? 'Para venderla hay que embolsarla.' : sel.pack > IC.Stash.POCKET ? 'Es demasiado para la calle: se queda en casa.' : state.street.light ? 'A la calle sales solo con lo de tus citas.' : 'Va contigo cuando sales de casa.';
      const room = store && used >= total ? 'Está lleno: la próxima cosecha no se podrá recoger hasta que vendas algo o amplíes el local.' : store && !isContra ? 'Tu gente la junta en kilos y en bolsas de 100 g para que ocupe menos.' : '';
      const act = (action, data, text, cls) => `<button class="btn ${cls || 'btn-secondary'}" data-action="${action}" ${data}>${text}</button>`;
      const lotKey = `${sel.strainId}|${sel.qualityId}`;
      const acts =
        isContra || store
          ? ''
          : out
          ? act('go-bag', `data-id="" data-lot="${lotKey}"`, 'Ir al piso a embolsar')
          : act('open-bags', `data-lot="${lotKey}"`, 'Hacer chivatos', 'btn-amber') +
            (sel.pack ? act('bag-open', `data-id="${selectedBackpackSlot}"`, sel.pack >= 1000 ? 'Abrir el kilo' : sel.pack >= 50 && n > 1 ? 'Abrir una' : n > 1 ? 'Abrirlas' : 'Abrirla') : '') +
            (lot && (lot.loose >= 100 || lot.loose + (lot.packs[100] || 0) * 100 >= 1000) ? act('bag-pack', `data-id="${lotKey}"`, 'Juntar en bolsas grandes') : '');
      const holdKey = keyOf(sel);
      const held = isHeld(sel);

      inspectorHtml = `
        <div class="bp-inspector" style="--q-color:${x.color};--q-bg:${x.bg}">
          <div class="bp-insp-hero">
            <div class="bp-insp-icon">${isContra ? x.art : IC.Bags.icon(sel, 54, '')}</div>
            <div>
              <div class="bp-insp-title">${esc(x.name)}</div>
              <div class="bp-insp-sub">
                ${x.q ? `<span class="bp-q">${x.q.stars} ${esc(x.q.name)}</span>` : ''}
                <span>${x.each}</span>${isContra ? '' : IC.MarketUI.tag(sel.strainId)}
              </div>
            </div>
          </div>

          <div class="bp-insp-metrics">
            <div>
              <span>Cantidad</span>
              <strong>${amount}</strong>
              ${n > 1 ? `<small>${IC.State.formatWeight(sel.grams)}</small>` : ''}
            </div>
            <div>
              <span>En la calle vale</span>
              <strong class="cash">${IC.State.dots(x.worth)} €</strong>
            </div>
          </div>

          ${how ? `<p class="bp-how">${how}</p>` : ''}
          <p class="bp-where">${[fits, stays, room].filter(Boolean).join(' ')}</p>
          ${acts ? `<div class="bp-acts">${acts}</div>` : ''}
          ${
            holdKey
              ? `<button class="btn btn-sm bp-hold ${held ? 'btn-amber' : 'btn-secondary'}" data-action="store-hold" data-id="${esc(holdKey)}" aria-pressed="${held}">${held ? 'En reserva: que se pueda vender' : 'Reservar: que no se venda'}</button>`
              : ''
          }

        </div>
      `;
    }

    // Cambiando solo lo que cambia, la bandeja no vuelve arriba cada vez que tocas algo
    IC.Paint.into(body, `
      <div class="bp-case-layout">
        <div class="bp-leather-tray">
          <div class="backpack-grid">${gridHtml}${show < total ? `<p class="bp-more">Y ${total - show} huecos libres más</p>` : ''}</div>
          ${bags.length ? `<p class="bp-ready">Aparte, ${bags.length === 1 ? 'la bolsa' : 'las bolsas'} de ${bags.map((m) => `${esc(IC.State.firstName(m.sender))} (${IC.Stash.nice(m.bag.grams)} g)`).join(', ')}.</p>` : ''}
          ${space.over ? `<p class="bp-over">No cabe todo. Hasta que vendas ${store ? 'algo o amplíes el local' : 'o juntes algo'}, no puedes guardar nada más.</p>` : ''}
          <div class="bp-tray-footer">${IC.HudUI.icon('fajo')}<span>En la calle vale</span><strong>${IC.State.dots(totalValue)} €</strong></div>
        </div>
        ${inspectorHtml}
      </div>
    `);
  }

  function openBackpackModal(state) {
    const modal = document.getElementById('modal-backpack');
    if (!modal) return;
    renderBackpackModal(state);
    modal.classList.remove('hidden');
  }

  function closeBackpackModal() {
    const modal = document.getElementById('modal-backpack');
    if (modal) modal.classList.add('hidden');
  }

  function selectBackpackSlot(idx, state) {
    selectedBackpackSlot = Number(idx);
    renderBackpackModal(state);
    // En el móvil lo que puedes hacer con ello queda debajo de los huecos: que se vea
    const box = document.querySelector('#backpack-modal-body .bp-inspector');
    if (box && global.matchMedia('(max-width: 720px)').matches) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // quiet: lo pide el reloj, no algo que acabas de hacer
  function renderDealerModal(state, empId, speakNow, quiet) {
    const modal = document.getElementById('modal-dealer');
    const body = document.getElementById('dealer-modal-body');
    if (!modal || !body) return;

    const id = empId || activeDealerId || 'tuerto';
    activeDealerId = id;
    const { def, rel } = IC.Actions.getDealerState(state, id);
    const talk = IC.Supplier.view(state, id);
    const shut = IC.Road.closed(state, id); // El Tuerto, cuando ya no te vende
    const stockList = !shut && Array.isArray(rel.stock) ? rel.stock : [];
    const speak = (line) => {
      const spriteEl = modal.querySelector('#dealer-active-sprite-wrap .npc-sprite-frame');
      if (speakNow && spriteEl && IC.FX && IC.FX.triggerSpriteTalk) IC.FX.triggerSpriteTalk(spriteEl, def.id, line, def.dealerName);
    };
    // El día que te lo presentan no hay mesa que valga
    const other = shut ? null : IC.DealerUI.render(state, def, rel, talk, body);
    if (other) {
      modal.classList.remove('hidden');
      speak(other);
      return;
    }
    const least = def.least || 1; // Los grandes no venden de gramo en gramo

    let selSlot = stockList.find((s) => s.slotId === selectedDealerSlotId && s.stockGrams > 0);
    if (!selSlot) {
      selSlot = stockList.find((s) => s.stockGrams > 0) || stockList[0] || null;
      selectedDealerSlotId = selSlot ? selSlot.slotId : null;
    }

    if (selSlot && selSlot.stockGrams > 0) {
      dealerOrderGrams = Math.max(Math.min(least, selSlot.stockGrams), Math.min(selSlot.stockGrams, dealerOrderGrams || 5));
    }

    // Hablar con él: si guarda algo más y si tiene lo que te han pedido
    // Y si es verdad lo que se dice en El Patio de los precios
    const rum = talk.rumour;
    const askHtml = shut ? '' : `
      <div class="dealer-ask">
        ${rum ? `<button data-action="dealer-ask-rumour" data-id="${rum.id}">${esc(rum.text)} <small>Lo cuenta ${esc(IC.Patio.person(state, rum.who).name.replace(/^(El|La|Un|Una) /, (a) => a.toLowerCase()))} en El Patio</small></button>` : ''}
        ${talk.done ? '<p>Hoy no hay más. Mañana puedes preguntarle.</p>' : `<button data-action="dealer-ask-more">${talk.question}</button>`}
        ${talk.wanted
          .map((w) => `<button data-action="dealer-ask-strain" data-id="${w.strainId}" ${w.refused ? 'disabled' : ''}>¿Tienes ${esc(w.name)}? <small>${w.coming ? (talk.later ? 'Intentará traerla' : 'Mañana intenta traerla') : w.refused ? 'Hoy no le queda' : `Te la ${w.who.length > 1 ? 'piden' : 'pide'} ${esc(w.who.join(' y '))}`}</small></button>`)
          .join('')}
      </div>`;

    // Lo que no es hierba también te lo compra: lo de los encargos y, con laboratorio, lo que hagas en él
    const loads = IC.State.getContrabandSlots(state);
    const cash = (n) => `+${n.toLocaleString('es-ES', { useGrouping: 'always' })} €`;
    const cartelDeliverHtml =
      loads.length === 0
        ? ''
        : `
          <div class="dealer-take">
            <h3>Que te compre lo demás</h3>
            <p>${state.era === 0 ? `Tú no tienes a quién vendérselo, y ${esc(def.dealerName)} sí. Además, se fía más de ti.` : 'Paga al momento, pero menos que en la calle. Si le llevas mucho seguido, cada vez paga peor.'}</p>
            ${loads
              .map(({ sl, idx }) => {
                const it = IC.Catalog.CONTRABAND_CATALOG[sl.itemId];
                if (!it) return '';
                const x = look(state, sl, 42);
                const all = IC.Actions.getCartelContrabandOffer(state, def.id, sl, sl.grams);
                const half = sl.grams >= 20 ? IC.Actions.getCartelContrabandOffer(state, def.id, sl, Math.ceil(sl.grams / 2)) : null;
                const fact = all.drop < 0.75 ? '<em class="mid">Es mucho de una vez: paga menos</em>' : it.preferredCartel === def.id ? '<em>Es lo que mejor vende su gente</em>' : '';
                return `
                  <div class="dealer-load">
                    ${x.art}
                    <p><strong>${esc(x.name)}</strong><small>${IC.State.formatSlotAmount(sl)}${x.q ? `, calidad ${esc(x.q.name.toLowerCase().replace('+', ''))}` : ''}</small>${fact}</p>
                    ${half ? `<button data-action="dealer-deliver-contra" data-id="${idx}" data-grams="${half.n}">La mitad<b>${cash(half.pay)}</b></button>` : ''}
                    <button data-action="dealer-deliver-contra" data-id="${idx}">${half ? 'Todo' : 'Vendérselo'}<b>${cash(all.pay)}</b></button>
                  </div>`;
              })
              .join('')}
          </div>
        `;

    // Con tu propio local se compra por lotes y negociando (ui/haggle.js)
    if (state.era > 0 && !shut) {
      IC.HaggleUI.render(state, def, rel, talk, body, { ask: askHtml, goods: cartelDeliverHtml }, quiet);
      modal.classList.remove('hidden');
      speak(rel.lastDialogue || def.greeting);
      return;
    }

    const said = IC.DealerUI.shop(state, def, rel, talk, body, { ask: askHtml, goods: cartelDeliverHtml }, { sel: selSlot, grams: dealerOrderGrams, shut, extra: IC.Road.priceMult(state, id) });
    modal.classList.remove('hidden');
    speak(said);
  }

  function openDealerModal(state, empId) {
    const { def } = IC.Actions.getDealerState(state, empId);
    if (state.respect < def.minRespect) {
      showToast(`Necesitas al menos ${def.minRespect} de Respeto para hablar con ${def.dealerName}.`, 'error');
      return;
    }
    selectedDealerSlotId = null;
    dealerOrderGrams = 5;
    IC.HaggleUI.reset();
    renderDealerModal(state, empId, true);
  }

  function closeDealerModal() {
    if (IC.HaggleUI.busy()) return; // A mitad de un trato no te puedes ir
    IC.HaggleUI.reset();
    const modal = document.getElementById('modal-dealer');
    if (modal) modal.classList.add('hidden');
    activeDealerId = null;
  }

  function selectDealerSlot(state, slotId) {
    selectedDealerSlotId = slotId;
    renderDealerModal(state, activeDealerId, false);
  }

  function setDealerOrderGrams(state, grams) {
    dealerOrderGrams = Math.max(1, Math.floor(Number(grams) || 5));
    renderDealerModal(state, activeDealerId, false);
  }

  IC.View = {
    renderAll,
    deliveries,
    getTab: () => activeTab,
    util: { esc, weedChip: renderWeedChip, slotChip: renderSlotChip, formatRichChatText, markStrains, formatDuration, formatVirtualDuration, formatClock },
    renderHeader,
    renderActiveTab,
    renderLog,
    renderBackpackModal,
    openBackpackModal,
    closeBackpackModal,
    selectBackpackSlot,
    renderDealerModal,
    openDealerModal,
    closeDealerModal,
    enterHq: (state) => {
      insideHq = true;
      insideLab = false;
      openGrowRoomEnv = null;
      renderActiveTab(state, IC.State.nowSec());
    },
    // desk: la mesa que se abre nada más entrar, o -1 para verlo entero
    enterLab: (state, desk) => {
      insideLab = true;
      insideHq = false;
      openGrowRoomEnv = null;
      activeTab = 'sede';
      IC.LabUI.reset();
      if (desk >= 0) IC.LabUI.open(desk);
      renderActiveTab(state, IC.State.nowSec());
    },
    // A la calle desde el local o el laboratorio
    leaveHq: (state) => {
      insideHq = insideLab = false;
      openGrowRoomEnv = null;
      renderActiveTab(state, IC.State.nowSec());
    },
    isInside: () => insideHq || insideLab,
    openGrowRoom: (state, envId) => {
      openGrowRoomEnv = envId || 'indoor';
      insideHq = state.era > 0; // Al salir del cuarto sigues dentro del local
      insideLab = false;
      renderHeader(state, IC.State.nowSec());
      renderActiveTab(state, IC.State.nowSec());
    },
    closeGrowRoom: (state) => {
      openGrowRoomEnv = null;
      renderHeader(state, IC.State.nowSec());
      renderActiveTab(state, IC.State.nowSec());
    },
    getOpenGrowRoom: () => openGrowRoomEnv,
    getUrgentPlotId: (state) => IC.GardenUI.urgent(state),
    selectDealerSlot,
    setDealerOrderGrams,
    getActiveDealerId: () => activeDealerId,
    showWeedTooltip,
    positionWeedTooltip,
    hideWeedTooltip,
    setGrowStrain: (plotId, s) => {
      planting[plotId] = Object.assign({}, planting[plotId], { strain: s });
    },
    setGrowFert: (plotId, f) => {
      planting[plotId] = Object.assign({}, planting[plotId], { fert: f });
    },
    pickDealerSlot: (slotId) => { selectedDealerSlotId = slotId; },
    renderEventModal,
    showOfflineModal,
    showToast,
    updateCountdownsInPlace,
    setTab,
    selectBuilding,
    selectExportDest,
    selectExportVehicle,
    getSelectedExportDest: () => selectedExportDestId,
    getSelectedExportVehicle: () => selectedExportVehicleId,
    getSelectedPoliceOpFaction: () => selectedPoliceOpFaction,
    setSelectedPoliceOpFaction: (fid) => { selectedPoliceOpFaction = fid; },
  };
})(window);
