// Imperio Criminal — ui/view.js
// Interfaz gráfica noir progresiva en 4 Eras:
// Era I (La Esquina) -> Era II (Banda / Diorama) -> Era III (Mapa y Facciones) -> Era IV (Rutas Globales: Avionetas y Submarinos).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  let activeTab = 'sede';
  let selectedBuildingId = 'garito';
  let selectedDistrictId = 'muelles_sur';
  let selectedPoliceOpFaction = 'perros';
  let selectedExportDestId = 'miami';
  let selectedExportVehicleId = 'lancha';
  let selectedLabStrainId = 'og_kush';
  let selectedLabQualityId = 'neutra';
  let selectedLabContraId = 'purple_drank';
  let selectedGrowIndoorStrain = 'northern_lights';
  let selectedGrowOutdoorStrain = 'colombian_gold';
  let selectedGrowIndoorFert = '';
  let selectedGrowOutdoorFert = '';
  let activeGrowShopTab = 'supplies';
  let openGrowRoomEnv = null; // null | 'indoor' | 'outdoor'
  let selectedDealerAskStrain = '';
  let selectedCamoSlotIdx = -1;
  let selectedCamoMethodId = 'obra';
  let selectedCamoDistrictId = 'zona_industrial';
  let selectedBackpackSlot = -1;
  let selectedBulkStrainId = 'og_kush';
  let selectedBulkQualityId = 'neutra';
  let activeDealerId = null;
  let selectedDealerSlotId = null;
  let dealerOrderGrams = 5;
  let openChatMsgId = null;
  const selectedHustleLots = {}; // { [hustleId]: 'strainId|qualityId' | 'auto' }
  const negotiationDrafts = {}; // { [msgId]: { strainId, qualityId, grams, price } }

  function getChatThreadKey(m) {
    if (!m) return '';
    if (m.contactId) return String(m.contactId).toLowerCase();
    const s = String(m.sender || '').trim().toLowerCase();
    if (s.includes('tuerto')) return 'tuerto';
    if (s.includes('sonia') || s.includes('puerto')) return 'puerto';
    if (s.includes('rafa') || s.includes('perro')) return 'perros';
    return s;
  }

  function renderPersonSprite(seed, opts) {
    if (IC.Portraits && IC.Portraits.renderPortraitSvg) {
      return IC.Portraits.renderPortraitSvg(seed, opts);
    }
    return '';
  }

  function renderWeedIconSvg(strainId, qualityId, size) {
    const st = IC.Catalog.WEED_STRAINS[strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const q = IC.Catalog.WEED_QUALITIES[qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
    const sz = size || 20;
    return `
      <svg width="${sz}" height="${sz}" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="20" height="21" rx="3.5" fill="${q.bg}" stroke="${q.color}" stroke-width="1.8"/>
        <rect x="4" y="4" width="20" height="4.5" rx="1.5" fill="${q.color}" opacity="0.28"/>
        <line x1="4" y1="8.8" x2="24" y2="8.8" stroke="${q.color}" stroke-width="1.3" opacity="0.85"/>
        <path d="M14 11 C14 11 17 14 16.2 17 C17.9 16.2 19.6 16.8 19.6 16.8 C19.6 16.8 17.8 19.2 15.3 19.6 L14.7 22 H13.3 L12.7 19.6 C10.2 19.2 8.4 16.8 8.4 16.8 C8.4 16.8 10.1 16.2 11.8 17 C11 14 14 11 14 11 Z" fill="${st.leafColor}" stroke="#0b0b0c" stroke-width="0.9"/>
        <circle cx="20.5" cy="12" r="1.4" fill="${q.color}"/>
      </svg>
    `;
  }

  function renderContrabandIconSvg(itemId, size) {
    const item = IC.Catalog.CONTRABAND_CATALOG[itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
    const sz = size || 24;
    return `
      <div class="contra-icon-box" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * 0.56)}px;border-color:${item.color};background:${item.bg}">
        ${item.icon}
      </div>
    `;
  }

  function renderSlotChip(sl) {
    if (IC.State.isContrabandSlot(sl)) {
      const item = IC.Catalog.CONTRABAND_CATALOG[sl.itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
      return `
        <div class="weed-chip" style="--q-color:${item.color};--q-bg:${item.bg}" title="${esc(item.name)} · Tier ${item.tier} · ~${item.baseValue}€/${item.unit}">
          ${renderContrabandIconSvg(sl.itemId, 24)}
          <div class="weed-chip-info">
            <span class="weed-chip-name">${esc(item.name)} <strong>(${IC.State.formatSlotAmount(sl)})</strong></span>
            <span class="weed-chip-sub">Tier ${item.tier} · ~${item.baseValue}€/${item.unit}</span>
          </div>
        </div>
      `;
    }
    return renderWeedChip(sl.strainId, sl.qualityId, sl.grams);
  }

  function renderWeedChip(strainId, qualityId, grams) {
    const st = IC.Catalog.WEED_STRAINS[strainId] || IC.Catalog.WEED_STRAINS.og_kush;
    const q = IC.Catalog.WEED_QUALITIES[qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
    const ppg = IC.Catalog.getStreetPricePerGram(strainId, qualityId);
    return `
      <div class="weed-chip tier-${q.tier}" style="--q-color:${q.color};--q-bg:${q.bg}" title="${esc(st.name)} · Calidad ${esc(q.name)} (${q.stars}) · ~${ppg}€/g">
        <span class="weed-bag-icon">${renderWeedIconSvg(strainId, qualityId)}</span>
        <div class="weed-chip-info">
          <span class="weed-chip-name">${esc(st.name)} ${typeof grams === 'number' ? `<strong>(${IC.State.formatWeight(grams)})</strong>` : ''}</span>
          <span class="weed-chip-sub">${q.stars} ${esc(q.name)} · ${ppg}€/g</span>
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

  function renderStrainOptgroups(selectedId, filterFn, seedsMap) {
    const all = Object.values(IC.Catalog.WEED_STRAINS).filter((s) => (!filterFn ? true : filterFn(s)));
    const groups = [
      { key: 'indica', label: '🟣 Índicas Puras (🏠 Interior)' },
      { key: 'sativa', label: '☀️ Sativas Puras (☀️ Exterior)' },
      { key: 'hibrida', label: '🧬 Híbridas (⚖️ Interior / Exterior)' },
    ];
    return groups
      .map((g) => {
        const items = all.filter((s) => s.lineage === g.key);
        if (items.length === 0) return '';
        return `<optgroup label="${g.label}">${items
          .map((s) => {
            const sc = seedsMap ? seedsMap[s.id] || 0 : null;
            const seedTxt = sc !== null ? (sc > 0 ? ` · 🌱${sc}` : ' · 0 sem.') : '';
            return `<option value="${s.id}" ${selectedId === s.id ? 'selected' : ''}>${esc(s.name)} (${s.prices.neutra}–${s.prices.excelente}€/g)${seedTxt}</option>`;
          })
          .join('')}</optgroup>`;
      })
      .join('');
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

  function renderGrowCardHtml(state, ts) {
    if (state.era === 0 && (state.tutorialStep || 0) < 3) return '';
    const vCurr = Math.floor(state.worldMinutes || 570);
    const grow = state.grow || { indoor: null, outdoor: null, seeds: {}, supplies: {}, upgrades: {} };
    const seedsMap = grow.seeds || {};
    const suppliesMap = grow.supplies || {};
    const stages = IC.Catalog.GROW_STAGES || [];
    const totalSeeds = Object.values(seedsMap).reduce((s, n) => s + (n || 0), 0);

    const envPanels = ['indoor', 'outdoor']
      .map((envId) => {
        const env = IC.Catalog.GROW_ENVIRONMENTS[envId];
        const batch = grow[envId];
        const locked = state.era === 0 && state.respect < (env.minRespect || 0);
        const selId = envId === 'indoor' ? selectedGrowIndoorStrain : selectedGrowOutdoorStrain;
        const validSel = IC.Catalog.WEED_STRAINS[selId] ? selId : envId === 'indoor' ? 'northern_lights' : 'colombian_gold';
        const selFert = envId === 'indoor' ? selectedGrowIndoorFert : selectedGrowOutdoorFert;
        const validFert = selFert && IC.Catalog.GROW_FERTILIZERS[selFert] && (suppliesMap[selFert] || 0) > 0 ? selFert : '';
        const dryInfo = IC.Actions.getGrowDryingUpgrade(state, envId);

        const isAtGrowShop = state.era >= 1 || state.street.location === 'growshop';
        const travelGrowCost = IC.Actions.getTravelCostMins(state);
        const travelGrowEnergy = IC.Actions.getTravelEnergyCost(state, 'growshop');
        const dryUpgradeBar = `
          <div class="grow-dry-upgrade-row">
            <span style="font-size:0.67rem;color:var(--text-muted)">
              Secado: <strong style="color:#fde68a">${dryInfo.current.icon} ${esc(dryInfo.current.name)}</strong>
            </span>
            ${
              dryInfo.next
                ? isAtGrowShop
                  ? `<button class="btn btn-secondary btn-sm" style="padding:2px 7px;font-size:0.66rem" data-action="upgrade-grow-drying" data-id="${envId}" ${state.cash < dryInfo.next.cost ? 'disabled' : ''} title="${esc(dryInfo.next.desc)}">
                       🛠 ${dryInfo.next.icon} ${esc(dryInfo.next.name.split(' ')[0])} (${dryInfo.next.cost}€)
                     </button>`
                  : `<button class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:0.64rem" data-action="travel-loc" data-id="growshop" title="Ve al Grow Shop para comprar mejoras de secado">🏪 Grow Shop</button>`
                : '<span class="tag tag-green" style="font-size:0.6rem">MAX</span>'
            }
          </div>
        `;

        if (locked) {
          return `
            <div class="grow-env-box locked">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong style="color:${env.color}">${env.icon} ${esc(env.name)}</strong>
                <span class="tag tag-red">🔒 ${env.minRespect} Respeto</span>
              </div>
              <p class="muted-sm" style="margin:4px 0 0">${esc(env.desc)}</p>
            </div>
          `;
        }

        if (batch) {
          const bSt = IC.Catalog.WEED_STRAINS[batch.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
          const bLin = IC.Catalog.WEED_LINEAGES[bSt.lineage] || IC.Catalog.WEED_LINEAGES.hibrida;
          const evalQ = IC.Actions.computeGrowExpectedQuality(state, batch, false);
          const qPrev = IC.Catalog.WEED_QUALITIES[evalQ.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;

          if (batch.status === 'ready_harvest') {
            const wetQ = IC.Actions.computeGrowExpectedQuality(state, batch, true);
            const qWet = IC.Catalog.WEED_QUALITIES[wetQ.qualityId] || IC.Catalog.WEED_QUALITIES.mala;
            const dryHrs = Math.round((dryInfo.current.dryVMins || 720) / 60);
            const cutVerb = envId === 'outdoor' ? 'Colgar en' : 'Secar en';
            return `
              <div class="grow-env-box active ready" style="border-color:#facc15">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong style="color:${env.color}">${esc(env.short)}</strong>
                  <span class="tag" style="color:${bLin.color};border-color:${bLin.color}">${bLin.icon} ${esc(bSt.name)}</span>
                </div>
                <div style="font-size:0.75rem;color:#fde047;font-weight:800;margin-top:6px">✂️ ¡Planta madura! Lista para cortar</div>
                <div style="font-size:0.68rem;color:var(--text-muted);margin:3px 0 7px">
                  Cuidado: <strong>${Math.round(batch.careScore || 70)}%</strong> · Calidad tras secar: <strong style="color:${qPrev.color}">${qPrev.stars} ${esc(qPrev.name)}</strong>
                </div>
                <div class="btn-row">
                  <button class="btn btn-amber btn-sm" style="flex:1" data-action="cut-dry-plant" data-id="${envId}">
                    ✂️ Cortar y ${cutVerb} ${dryInfo.current.icon} (${dryHrs}h)
                  </button>
                  <button class="btn btn-ghost btn-sm" data-action="cut-wet-plant" data-id="${envId}" title="Sin secar baja la calidad a ${qWet.name}">
                    Húmeda (${qWet.short})
                  </button>
                </div>
                ${dryUpgradeBar}
              </div>
            `;
          }

          if (batch.status === 'drying') {
            const dStart = batch.dryStartV || vCurr;
            const dEnd = batch.dryEndV || vCurr + 600;
            const dPct = IC.State.clamp(Math.round(((vCurr - dStart) / Math.max(1, dEnd - dStart)) * 100), 0, 100);
            const dryLabel = envId === 'outdoor' ? 'Colgada secando' : 'Secando y curando';
            return `
              <div class="grow-env-box active" style="border-color:#f59e0b">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong style="color:${env.color}">${esc(env.short)}</strong>
                  <span class="tag" style="color:${bLin.color};border-color:${bLin.color}">${bLin.icon} ${esc(bSt.name)}</span>
                </div>
                <div class="progress-wrap" style="margin-top:6px">
                  <div class="progress-labels">
                    <span>${evalQ.dryDef.icon} ${dryLabel} (${dPct}%)</span>
                    <span data-vcountdown="${dEnd}">${formatVirtualDuration(dEnd - vCurr)}</span>
                  </div>
                  <div class="progress-bar"><div class="progress-fill" data-vprogress-start="${dStart}" data-vprogress-end="${dEnd}" style="width:${dPct}%"></div></div>
                </div>
                <div style="font-size:0.67rem;color:var(--text-muted);margin-top:5px">
                  Cuidado ${Math.round(batch.careScore || 70)}% + ${evalQ.dryDef.icon} ${esc(evalQ.dryDef.name)} → <strong style="color:${qPrev.color}">${qPrev.stars} ${esc(qPrev.name)}</strong>
                </div>
              </div>
            `;
          }

          if (batch.status === 'ready_bag') {
            return `
              <div class="grow-env-box active ready" style="border-color:#4ade80">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong style="color:${env.color}">${esc(env.short)}</strong>
                  <span class="tag" style="color:${bLin.color};border-color:${bLin.color}">${bLin.icon} ${esc(bSt.name)}</span>
                </div>
                <div style="font-size:0.75rem;color:#4ade80;font-weight:800;margin-top:6px">📦 ¡Seca y curada! Lista para embolsar</div>
                <div style="font-size:0.68rem;color:var(--text-muted);margin:3px 0 7px">
                  Calidad esperada: <strong style="color:${qPrev.color}">${qPrev.stars} ${esc(qPrev.name)}</strong> · ~${batch.grams}g
                </div>
                <button class="btn btn-green btn-sm" style="width:100%" data-action="collect-grow" data-id="${envId}">
                  📦 Recoger cosecha a la Mochila
                </button>
              </div>
            `;
          }

          // Estado: growing (5 fases + enfermedad si tiene + fertilizante + hidratación + riego)
          const durV = Math.max(1, batch.durationVMins || 2880);
          const progV = IC.State.clamp(batch.progressV || 0, 0, durV);
          const pct = IC.State.clamp(Math.round((progV / durV) * 100), 0, 100);
          const remV = Math.max(0, (batch.endsAtV || vCurr + (durV - progV)) - vCurr);
          const stage = getGrowStageInfo(pct);
          const hyd = IC.State.clamp(Math.round(batch.hydration || 0), 0, 100);
          const care = IC.State.clamp(Math.round(batch.careScore || 70), 0, 100);
          const hydColor = hyd <= 22 ? '#ef4444' : hyd <= 45 ? '#f59e0b' : '#38bdf8';
          const needsWater = hyd < 82;
          const urgentWater = hyd <= 32;

          const disDef = batch.diseaseId ? IC.Catalog.GROW_DISEASES[batch.diseaseId] : null;
          const remDef = disDef ? IC.Catalog.GROW_REMEDIES[disDef.remedyId] : null;
          const hasRemedy = remDef && (suppliesMap[remDef.id] || 0) > 0;
          const diseaseHtml = disDef
            ? `<div class="grow-disease-alert">
                 <div style="font-size:0.68rem;color:#fecaca">
                   <strong>${disDef.icon} ¡${esc(disDef.name)}!</strong> ${esc(disDef.desc)}
                 </div>
                 ${
                   hasRemedy
                     ? `<button class="btn btn-green btn-sm" style="width:100%;margin-top:4px" data-action="treat-plant" data-id="${envId}">🩺 Curar con ${remDef.icon} ${esc(remDef.name)} (${suppliesMap[remDef.id]} disp.)</button>`
                     : `<button class="btn btn-danger btn-sm" style="width:100%;margin-top:4px" data-action="open-growshop" data-tab="supplies">🏪 Comprar ${remDef.icon} ${esc(remDef.name)} (${remDef.cost}€) en Grow Shop</button>`
                 }
               </div>`
            : '';

          const appliedFert = batch.fertilizerId ? IC.Catalog.GROW_FERTILIZERS[batch.fertilizerId] : null;
          const availFerts = Object.values(IC.Catalog.GROW_FERTILIZERS).filter((f) => (suppliesMap[f.id] || 0) > 0);
          const fertHtml = appliedFert
            ? `<div style="font-size:0.65rem;color:${appliedFert.color};margin-top:4px">Fertilizante aplicado: <strong>${esc(appliedFert.short)}</strong></div>`
            : availFerts.length > 0
            ? `<div class="inline-pair" style="gap:4px;margin-top:5px">
                 <span style="font-size:0.64rem;color:var(--text-muted)">Fertilizar:</span>
                 ${availFerts
                   .map(
                     (f) =>
                       `<button class="gta-pill-btn" style="border-color:${f.color};color:${f.color};font-size:0.64rem" data-action="apply-fert" data-id="${envId}" data-fert="${f.id}">${f.icon} ${f.id === 'fert_red' ? 'Rojo' : f.id === 'fert_blue' ? 'Azul' : 'Verde'} (${suppliesMap[f.id]})</button>`
                   )
                   .join('')}
               </div>`
            : '';

          const phaseDots = stages
            .map((sg) => {
              const reached = pct >= sg.minPct;
              const isCur = sg.id === stage.id;
              return `<span class="grow-stage-pip ${isCur ? 'current' : reached ? 'done' : ''}" title="${esc(sg.name)}">${sg.icon}</span>`;
            })
            .join('');

          return `
            <div class="grow-env-box active ${urgentWater || disDef ? 'thirsty' : ''}" style="border-color:${disDef || urgentWater ? '#ef4444' : env.color}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <strong style="color:${env.color}">${esc(env.short)}</strong>
                <span class="tag" style="color:${bLin.color};border-color:${bLin.color}">${bLin.icon} ${esc(bSt.name)}</span>
              </div>
              <div class="grow-stages-row">
                <div class="grow-stage-pips">${phaseDots}</div>
                <span style="font-size:0.66rem;color:#e7dfd1;font-weight:700">${stage.icon} ${esc(stage.name)}</span>
              </div>
              <div class="progress-wrap" style="margin-top:4px">
                <div class="progress-labels">
                  <span>Progreso (~${batch.grams}g · ${pct}%)</span>
                  <span data-vcountdown="${vCurr + remV}">${formatVirtualDuration(remV)}</span>
                </div>
                <div class="progress-bar"><div class="progress-fill green" data-vgrow-fill="${envId}" style="width:${pct}%"></div></div>
              </div>
              ${diseaseHtml}
              ${fertHtml}
              <div class="grow-care-row">
                <div style="flex:1">
                  <div style="display:flex;justify-content:space-between;font-size:0.64rem;margin-bottom:2px">
                    <span style="color:${hydColor};font-weight:700">💧 Humedad ${hyd}%${urgentWater ? ' ¡REGAR!' : ''}</span>
                    <span style="color:var(--text-muted)">⭐ Cuidado ${care}% → <strong style="color:${qPrev.color}">${qPrev.short}</strong></span>
                  </div>
                  <div class="progress-bar" style="height:4px"><div class="progress-fill" style="width:${hyd}%;background:${hydColor}"></div></div>
                </div>
                <button class="btn ${urgentWater ? 'btn-amber' : needsWater ? 'btn-secondary' : 'btn-ghost'} btn-sm" style="padding:4px 9px;font-size:0.7rem" data-action="water-plant" data-id="${envId}" ${needsWater ? '' : 'disabled'}>
                  💧 ${needsWater ? 'Regar' : 'Bien'}
                </button>
              </div>
              ${dryUpgradeBar}
            </div>
          `;
        }

        const missingGear = IC.Actions.getMissingGrowGear(state, envId);
        if (missingGear.length > 0) {
          const reqIds = envId === 'indoor' ? ['lights', 'pots', 'wateringCan'] : ['soil', 'wateringCan'];
          const checklistHtml = reqIds
            .map((eqId) => {
              const eqInfo = IC.Actions.getGrowEquipTier(state, eqId);
              const hasIt = eqInfo.lvl >= 1;
              const t1 = eqInfo.def.tiers[1];
              return `<div style="font-size:0.7rem;color:${hasIt ? '#4ade80' : '#fca5a5'}">${hasIt ? '✅' : '❌'} ${eqInfo.def.icon} ${esc(t1.name)} ${hasIt ? '' : `(${t1.cost}€)`}</div>`;
            })
            .join('');
          return `
            <div class="grow-env-box locked" style="opacity:0.95">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
                <strong style="color:${env.color};font-size:0.82rem">${env.icon} ${esc(env.name)}</strong>
                <span class="tag tag-red">Falta equipo</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:3px;margin-bottom:8px">${checklistHtml}</div>
              ${
                isAtGrowShop
                  ? `<button class="btn btn-amber btn-sm" style="width:100%" data-action="open-growshop" data-tab="equip">🏪 Comprar equipo aquí en el mostrador</button>`
                  : `<button class="btn btn-amber btn-sm" style="width:100%" data-action="travel-loc" data-id="growshop">🚶 Ir al 🏪 Grow Shop (+${travelGrowCost}m${travelGrowEnergy > 0 ? ` · -${travelGrowEnergy}⚡` : ''})</button>`
              }
            </div>
          `;
        }

        const prev = IC.Actions.computeGrowPreview(state, envId, validSel, validFert);
        const fertOptions = Object.values(IC.Catalog.GROW_FERTILIZERS)
          .map((f) => {
            const cnt = suppliesMap[f.id] || 0;
            return `<option value="${f.id}" ${validFert === f.id ? 'selected' : ''} ${cnt <= 0 ? 'disabled' : ''}>${f.short} (${cnt} disp.)</option>`;
          })
          .join('');
        return `
          <div class="grow-env-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px">
              <strong style="color:${env.color};font-size:0.82rem">${env.icon} ${esc(env.name)}</strong>
              <span class="mono-tag">+${prev.heatGain}% 🚨</span>
            </div>
            <select class="select-dark" id="select-grow-${envId}" style="width:100%;margin-bottom:5px;font-size:0.74rem">
              ${renderStrainOptgroups(validSel, null, seedsMap)}
            </select>
            <select class="select-dark" id="select-grow-fert-${envId}" style="width:100%;margin-bottom:5px;font-size:0.71rem">
              <option value="">Sin fertilizante (normal)</option>
              ${fertOptions}
            </select>
            <div style="font-size:0.68rem;color:${prev.match.color};margin-bottom:6px;line-height:1.3">${esc(prev.match.label)}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <span class="mono-tag">~${prev.grams}g · 🗓 ${formatVirtualDuration(prev.durationVMins)}</span>
              ${
                prev.seedsOwned > 0
                  ? `<button class="btn btn-green btn-sm" data-action="start-grow" data-id="${envId}">🌱 Plantar (1 sem. · tienes ${prev.seedsOwned})</button>`
                  : isAtGrowShop
                  ? `<button class="btn btn-amber btn-sm" data-action="buy-grow-seed" data-id="${validSel}" data-qty="1" ${state.cash < prev.seedPrice ? 'disabled' : ''}>🏪 Comprar semilla (${prev.seedPrice}€)</button>`
                  : `<button class="btn btn-amber btn-sm" data-action="travel-loc" data-id="growshop">🚶 Ir al Grow Shop</button>`
              }
            </div>
            ${dryUpgradeBar}
          </div>
        `;
      })
      .join('');

    const atShopNow = state.era >= 1 || state.street.location === 'growshop';
    const goShopMins = IC.Actions.getTravelCostMins(state);
    const goShopEn = IC.Actions.getTravelEnergyCost(state, 'growshop');
    return `
      <div class="card">
        <div class="card-top">
          <h4 class="card-title">🌿 Cultivo Clandestino: 🏠 Interior & ☀️ Exterior</h4>
          <div class="inline-pair" style="gap:6px">
            <span class="mono-tag">🌱 ${totalSeeds} sem.</span>
            ${
              atShopNow
                ? `<button class="btn btn-amber btn-sm" data-action="open-growshop" data-tab="equip">🏪 Abrir Grow Shop</button>`
                : `<button class="btn btn-amber btn-sm" data-action="travel-loc" data-id="growshop">🚶 Ir al 🏪 Grow Shop (+${goShopMins}m${goShopEn > 0 ? ` · -${goShopEn}⚡` : ''})</button>`
            }
          </div>
        </div>
        <p class="card-desc">Primero equípate en el <strong>🏪 Grow Shop</strong> (luces, macetas, regadera y semillas). Luego riega, cura plagas, corta y seca tus plantas para sacar calidad <strong>★★★★ Top+</strong>.</p>
        <div class="grow-env-grid">${envPanels}</div>
      </div>
    `;
  }

  // Convierte cualquier mención a las 25 variedades de hierba en una etiqueta con color de calidad + tooltip hover
  function formatRichChatText(rawText, fallbackQualityId) {
    const safe = esc(rawText || '');
    const allStrains = Object.values(IC.Catalog.WEED_STRAINS);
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
    return safe.replace(regex, (fullMatch, strainLabel, qualSuffix) => {
      const strainId = byLower[strainLabel.toLowerCase()] || 'og_kush';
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
            <div>${st.prices[qid]}€/g</div>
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
          <div class="whc-qual">${q ? `${q.stars} Calidad ${esc(q.name)} · ${st.prices[q.id]}€/g` : 'Cualquier calidad (elige de tu mochila)'}</div>
          <div style="font-size:0.65rem;color:${lin.color};margin-top:2px">${lin.icon} ${esc(lin.name)} · ${envLabel}</div>
        </div>
      </div>
      <p class="whc-desc">${esc(st.desc)}</p>
      <div class="whc-prices">${priceBoxes}</div>
      <div class="whc-stock">
        ${totalOwned > 0 ? `🎒 En tu mochila: <strong style="color:#4ade80">${IC.State.formatWeight(totalOwned)}</strong>` : '🎒 No tienes de esta variedad ahora mismo'}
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

  function getOrInitDraft(state, msg) {
    const inv = state.street.inventory || [];
    let d = negotiationDrafts[msg.id];
    const hasCurrent = d && inv.some((l) => l.strainId === d.strainId && l.qualityId === d.qualityId);
    if (!d || !hasCurrent) {
      if (inv.length === 0) return null;
      const reqS = msg.requestedStrainId || 'og_kush';
      let match = null;
      if (msg.isOutgoing || reqS === 'any') {
        // Al iniciar tú la oferta (o si les da igual), prioriza la hierba de mayor calidad para que sea fácil colocar tus lotes Top+
        match = inv
          .slice()
          .sort(
            (a, b) =>
              (IC.Catalog.WEED_QUALITIES[b.qualityId]?.tier || 0) -
              (IC.Catalog.WEED_QUALITIES[a.qualityId]?.tier || 0)
          )[0];
      } else {
        match = inv.find((l) => l.strainId === reqS) || inv[0];
      }
      const g = Math.min(match.grams, msg.isOutgoing ? Math.min(match.grams, 1) : msg.requestedGrams || 2);
      const ppg = IC.Catalog.getStreetPricePerGram(match.strainId, match.qualityId);
      const qTier = IC.Catalog.WEED_QUALITIES[match.qualityId]?.tier || 0;
      d = {
        strainId: match.strainId,
        qualityId: match.qualityId,
        grams: Math.max(1, g),
        price: Math.max(2, g * ppg),
        pitchTone: qTier >= 2 ? 'premium' : 'normal',
        shortMode: 'white_lie',
      };
      negotiationDrafts[msg.id] = d;
    } else {
      const lot = inv.find((l) => l.strainId === d.strainId && l.qualityId === d.qualityId);
      if (lot && d.grams > lot.grams) d.grams = Math.max(1, lot.grams);
    }
    return d;
  }

  const BUILDING_POSITIONS = {
    garito: { left: '25%', top: '23%' },
    garaje: { left: '76%', top: '25%' },
    tapadera: { left: '24%', top: '71%' },
    enfermeria: { left: '76%', top: '71%' },
  };

  const DISTRICT_POSITIONS = {
    muelles_sur: { left: '17%', top: '76%' },
    distrito_financiero: { left: '53%', top: '23%' },
    barrio_asfalto: { left: '57%', top: '76%' },
    suburbio_digital: { left: '84%', top: '28%' },
    mercado_viejo: { left: '28%', top: '47%' },
    zona_industrial: { left: '81%', top: '68%' },
  };

  const JOB_ART_BY_CATEGORY = {
    ruta: 'assets/art_control.jpg',
    trato: 'assets/art_muelles.jpg',
    sucio: 'assets/art_callejon.jpg',
  };

  const ROLE_PORTRAIT_MAP = {
    maton: 'assets/role_maton.jpg',
    conductor: 'assets/role_conductor.jpg',
    contable: 'assets/role_contable.jpg',
    hacker: 'assets/role_hacker.jpg',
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

  function moralDescriptor(m) {
    if (m >= 40) return `Código Firme (+${m})`;
    if (m >= 10) return `Código (+${m})`;
    if (m <= -40) return `Despiadado (${m})`;
    if (m <= -10) return `Crueldad (${m})`;
    return `Neutral (${m})`;
  }

  function affinityDescriptor(val) {
    if (val >= 40) return { label: 'Aliado', cls: 'tag-green' };
    if (val >= 15) return { label: 'Respetado', cls: 'tag-blue' };
    if (val <= -40) return { label: 'Enemigo Mortal', cls: 'tag-red' };
    if (val <= -15) return { label: 'Hostil', cls: 'tag-red' };
    return { label: 'Neutral', cls: '' };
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
    if (tab === 'sede' || tab === 'encargos') return true;
    if (tab === 'banda' || tab === 'comisaria') return state.era >= 1;
    if (tab === 'mapa') return state.era >= 2;
    if (tab === 'exportar') return state.era >= 3;
    return true;
  }

  function renderHeader(state, now) {
    const ts = now || IC.State.nowSec();
    const eraInfo = IC.Catalog.ERAS[state.era] || IC.Catalog.ERAS[0];

    document.getElementById('cartel-name-title').textContent =
      state.era === 0 ? 'IMPERIO CRIMINAL' : state.cartelName.toUpperCase();
    document.getElementById('era-badge').textContent = `Era ${['I', 'II', 'III', 'IV'][state.era] || 'I'}`;
    document.getElementById('player-rank-badge').textContent = IC.State.getPlayerRank(state.respect);
    document.getElementById('res-cash').textContent = `${Math.floor(state.cash).toLocaleString('es-ES')}€`;

    const stockLabelEl = document.getElementById('res-stock-label');
    const stockValEl = document.getElementById('res-stock');
    const bpSlotsEl = document.getElementById('res-backpack-slots');
    const bpBtn = document.getElementById('btn-open-backpack');
    const totalG = IC.State.getTotalBackpackUnits(state);
    const usedSlots = IC.State.getOccupiedSlotCount(state);
    if (stockLabelEl) stockLabelEl.textContent = '🎒';
    if (stockValEl) stockValEl.textContent = IC.State.formatWeight(totalG);
    if (bpSlotsEl) bpSlotsEl.textContent = `${usedSlots}/9 slots`;
    if (bpBtn) {
      bpBtn.title = `Abrir Mochila (${usedSlots}/9 slots · ${IC.State.formatWeight(totalG)}${state.era >= 1 ? ` · Almacén global: ${state.exports.tonsStock.toFixed(2)}t` : ''})`;
    }

    document.getElementById('res-energy').textContent = `${state.energy}`;
    document.getElementById('bar-energy').style.width = `${state.energy}%`;

    const energyTimerEl = document.getElementById('res-energy-timer');
    if (state.energy >= 100) energyTimerEl.textContent = '';
    else {
      const nextEnergyIn = Math.max(1, 180 - ((ts - state.lastEnergyTs) % 180));
      energyTimerEl.textContent = `+1 (${formatDuration(nextEnergyIn)})`;
    }

    const heatVal = Math.round(state.heat);
    const heatEl = document.getElementById('res-heat');
    heatEl.textContent = `${heatVal}%`;
    heatEl.classList.toggle('critical', heatVal >= 75);
    document.getElementById('bar-heat').style.width = `${heatVal}%`;
    document.getElementById('res-heat-rate').textContent = `-${IC.State.getHourlyHeatReduction(state, ts)}%/h`;

    const vCurr = Math.floor(state.worldMinutes || 570);
    const vHM = IC.State.formatVirtualHM(vCurr);
    const vDay = IC.State.getVirtualDay(vCurr);
    const vPhase = IC.State.getDayPhase(vCurr);

    document.getElementById('hud-phase-ico').textContent = vPhase.icon;
    document.getElementById('hud-virtual-clock').textContent = vHM;
    document.getElementById('hud-virtual-day').textContent = `Día ${vDay} · ${vPhase.name}`;
    document.getElementById('hud-clock-pill').title = `${vPhase.name}: ${vPhase.desc}`;

    document.getElementById('res-respect').textContent = state.respect.toLocaleString('es-ES');
    document.getElementById('res-moral-label').textContent = moralDescriptor(state.moral);
    document.getElementById('bar-moral').style.left = `${((state.moral + 100) / 200) * 100}%`;
    document.getElementById('clock-display').textContent = vHM;

    // Meta inline compacta en la barra de pestañas
    let goalText = '';
    if (state.era === 0) {
      if (state.tutorialStep === 0) goalText = '📌 1/3: Ve a 📦 Almacén y recoge tus primeros 5g fiados';
      else if (state.tutorialStep === 1) goalText = IC.Coop.isGuest() ? '📌 2/3: El primer cliente escribe al anfitrión: ayúdale con el pase' : '📌 2/3: Acepta el chat de tu primer cliente y haz el pase';
      else if (state.tutorialStep === 2) goalText = '📌 3/3: Vende tus gramos y paga tu deuda en 📦 Almacén';
      else goalText = 'Meta Era II: 1.800€ + 45 Respeto (5€/g)';
    } else if (state.era === 1) goalText = 'Meta Era III: Garito Nv.2 + 95 Respeto';
    else if (state.era === 2) goalText = 'Meta Era IV: Garito Nv.3 + 220 Respeto';
    else goalText = `Exportado: ${state.exports.totalTonsExported.toFixed(1)}t (${state.exports.totalExportRevenue.toLocaleString('es-ES')}€)`;

    document.getElementById('era-progress-strip').textContent = goalText;

    // Actualizar etiquetas y candados de pestañas
    if (state.era === 0) {
      const curLocId = (state.street && state.street.location) || 'piso';
      const curLocMeta = IC.Catalog.STREET_LOCATIONS[curLocId] || IC.Catalog.STREET_LOCATIONS.piso;
      const inGrow = openGrowRoomEnv;
      document.getElementById('tab-icon-sede').textContent = inGrow ? (inGrow === 'outdoor' ? '☀️' : '🌿') : curLocMeta.icon;
      document.getElementById('tab-label-sede').textContent = inGrow
        ? inGrow === 'outdoor'
          ? 'Parcela'
          : 'Armario'
        : curLocMeta.name.split(' /')[0];
    } else {
      document.getElementById('tab-icon-sede').textContent = '🏛';
      document.getElementById('tab-label-sede').textContent = 'La Sede';
    }
    document.getElementById('tab-label-encargos').textContent = 'Encargos';

    ['banda', 'comisaria', 'mapa', 'exportar'].forEach((t) => {
      const btn = document.getElementById(`tab-btn-${t}`);
      if (!btn) return;
      const unlocked = isTabUnlocked(state, t);
      btn.classList.toggle('locked', !unlocked);
      btn.title = unlocked ? '' : 'Desbloquea avanzando de Era';
    });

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

    if (state.street && state.street.activeErrand) {
      const err = state.street.activeErrand;
      const riskPct = Math.round((err.danger || 0.34) * 100);
      html.push(`
        <div class="banner banner-amber" style="border-color:rgba(220,38,38,0.55)">
          <span><strong>🕶 GOLPE DEL SUBMUNDO EN CURSO:</strong> "${esc(err.title)}" (${esc(err.sender)}) · Peligro real <strong>${riskPct}%</strong></span>
          <span class="tag tag-red" data-countdown="${err.endsAt}">${formatDuration(err.endsAt - ts)}</span>
        </div>
      `);
    }

    const crew = IC.Coop ? IC.Coop.getPresence(state) : null;
    if (crew) {
      html.push(`
        <div class="banner coop-banner">
          <span><strong>👥 ${crew.isGuest ? `EN LA PARTIDA DE ${esc(crew.hostName.toUpperCase())}` : 'COOPERATIVO'}:</strong> ${crew.players
            .map((p) => `${esc(p.name)}${p.you ? ' (tú)' : ''} · ${esc(p.place)}${p.sleeping ? ' 🌙' : ''}`)
            .join(' &nbsp;|&nbsp; ')}</span>
          <button class="btn btn-secondary btn-sm" data-action="open-coop">Ver</button>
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

    host.innerHTML = html.join('');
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

    if (state.era === 0) {
      const readyIndep = state.cash >= 1800 && state.respect >= 45;
      setBadge('badge-sede', readyIndep ? 'LISTO' : IC.State.getTotalGrams(state) === 0 ? '0g' : '', readyIndep);
    } else {
      const vaultAmt = Math.floor(state.buildings.tapaderaVault);
      const cap = IC.State.getVaultCap(state);
      const vaultFull = cap > 0 && vaultAmt >= cap;
      setBadge('badge-sede', vaultFull ? 'LLENA' : vaultAmt >= 50 ? '€' : '', !vaultFull);
    }

    setBadge('badge-encargos', state.pendingEvent ? '!' : state.activeJob ? '⏱' : '', !state.pendingEvent);
    const workerCashReady = state.henchmen.reduce((s, h) => s + Math.floor(h.pendingCash || 0), 0);
    const lowLoyaltyWorkers = state.henchmen.filter((h) => h.loyalty < 25).length;
    setBadge(
      'badge-banda',
      !isTabUnlocked(state, 'banda') ? '🔒' : lowLoyaltyWorkers > 0 ? '!' : workerCashReady >= 1 ? '💶' : '',
      lowLoyaltyWorkers === 0 && workerCashReady >= 1
    );

    const expBribes = IC.Catalog.POLICE_CONTACTS.filter((c) => {
      const u = state.police[`${c.id}Until`];
      return u > ts && u - ts < 3600;
    }).length;
    setBadge('badge-comisaria', !isTabUnlocked(state, 'comisaria') ? '🔒' : expBribes > 0 ? `!${expBribes}` : '', false);
    setBadge('badge-mapa', !isTabUnlocked(state, 'mapa') ? '🔒' : state.pendingDistrictTax > 0 ? '€' : '', true);
    setBadge(
      'badge-exportar',
      !isTabUnlocked(state, 'exportar') ? '🔒' : state.exports.activeShipments.length > 0 ? `${state.exports.activeShipments.length}✈` : '',
      true
    );
  }

  function renderLog(state) {
    renderPhone(state, IC.State.nowSec());
  }

  function renderPhone(state, now) {
    const ts = now || IC.State.nowSec();
    const phone = state.phone;
    if (!phone) return;

    let app = phone.activeApp || 'home';
    if (app === 'gps') app = 'maps';
    document.querySelectorAll('#phone-app-tabs .phone-dock-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.id === app);
    });

    const unreadClients = phone.messages.filter(
      (m) =>
        (m.kind === 'client_order' ||
          m.kind === 'client_dispute' ||
          m.kind === 'side_errand' ||
          m.kind === 'broker_flash' ||
          m.kind === 'debt_repay' ||
          m.kind === 'boss_note') &&
        (m.status === 'unread' || m.status === 'accepted')
    ).length;
    const totalWaitingMap = phone.messages.filter(
      (m) => m.kind === 'client_order' && m.status === 'accepted'
    ).length;

    const badge = document.getElementById('phone-unread-badge');
    const fabBadge = document.getElementById('phone-fab-badge');
    [badge, fabBadge].forEach((bEl) => {
      if (!bEl) return;
      if (unreadClients > 0) {
        bEl.textContent = unreadClients;
        bEl.classList.remove('hidden');
      } else {
        bEl.classList.add('hidden');
      }
    });
    const mapsBadge = document.getElementById('phone-maps-badge');
    if (mapsBadge) {
      if (totalWaitingMap > 0) {
        mapsBadge.textContent = totalWaitingMap;
        mapsBadge.classList.remove('hidden');
      } else {
        mapsBadge.classList.add('hidden');
      }
    }

    const appTitles = {
      home: '📱 Inicio · Apps',
      chats: '💬 Mensajes',
      maps: '🗺 Mapas',
      contacts: '👥 Contactos',
      dealers: '📦 Proveedores',
      market: '📊 Precios y Stock',
      log: '📜 Expediente',
    };
    const headerEl = document.getElementById('phone-app-header');
    const threadMsgs =
      app === 'chats' && openChatMsgId
        ? phone.messages.filter((m) => getChatThreadKey(m) === openChatMsgId)
        : [];
    const activeChatMsg = threadMsgs.length > 0 ? threadMsgs[0] : null;
    if (app === 'chats' && openChatMsgId && !activeChatMsg) {
      openChatMsgId = null;
    }

    if (headerEl) {
      if (activeChatMsg) {
        headerEl.innerHTML = `<button class="phone-back-btn" data-action="close-chat">◀ Chats</button><span class="phone-app-title" id="phone-app-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(activeChatMsg.sender)}</span><span style="width:42px"></span>`;
      } else {
        headerEl.innerHTML =
          app === 'home'
            ? `<span class="phone-app-title" id="phone-app-title">${appTitles.home}</span><span class="mono-tag">${esc(IC.Catalog.STREET_LOCATIONS[state.street.location]?.name || 'Ciudad')}</span>`
            : `<button class="phone-back-btn" data-action="phone-tab" data-id="home">◀ Apps</button><span class="phone-app-title" id="phone-app-title">${appTitles[app] || 'App'}</span><span style="width:42px"></span>`;
      }
    }

    const body = document.getElementById('phone-screen-body');
    if (!body) return;
    const prevScrollTop = body.scrollTop;

    const vCurr = Math.floor(state.worldMinutes || 570);
    if (app === 'home') {
      const curLoc = IC.Catalog.STREET_LOCATIONS[state.street.location || 'piso'];
      const totalDebt = Object.values(state.street.employers || {}).reduce((s, r) => s + (r.debt || 0), 0);
      const nextMeet = phone.messages.find((m) => m.kind === 'client_order' && m.status === 'accepted');
      body.innerHTML = `
        <div class="phone-home-grid">
          <button class="phone-app-icon-btn" data-action="phone-tab" data-id="chats">
            <div class="phone-app-tile" style="--app-bg:linear-gradient(145deg,#15803d,#14532d);--app-border:rgba(74,222,128,0.5)">💬</div>
            <span class="phone-app-name">Mensajes</span>
            ${unreadClients > 0 ? `<span class="phone-app-badge">${unreadClients}</span>` : ''}
          </button>

          <button class="phone-app-icon-btn" data-action="phone-tab" data-id="maps">
            <div class="phone-app-tile" style="--app-bg:linear-gradient(145deg,#0369a1,#1e3a8a);--app-border:rgba(56,189,248,0.55)">🗺</div>
            <span class="phone-app-name">Mapas</span>
            ${totalWaitingMap > 0 ? `<span class="phone-app-badge green">${totalWaitingMap}</span>` : ''}
          </button>

          <button class="phone-app-icon-btn" data-action="phone-tab" data-id="contacts">
            <div class="phone-app-tile" style="--app-bg:linear-gradient(145deg,#6d28d9,#3b0764);--app-border:rgba(167,139,250,0.5)">👥</div>
            <span class="phone-app-name">Contactos</span>
          </button>

          <button class="phone-app-icon-btn" data-action="phone-tab" data-id="dealers">
            <div class="phone-app-tile" style="--app-bg:linear-gradient(145deg,#b45309,#78350f);--app-border:rgba(245,158,11,0.55)">📦</div>
            <span class="phone-app-name">Proveedores</span>
            ${totalDebt > 0 ? `<span class="phone-app-badge">!</span>` : ''}
          </button>

          <button class="phone-app-icon-btn" data-action="phone-tab" data-id="market">
            <div class="phone-app-tile" style="--app-bg:linear-gradient(145deg,#0f766e,#134e4a);--app-border:rgba(45,212,191,0.5)">📊</div>
            <span class="phone-app-name">Precios</span>
          </button>

          <button class="phone-app-icon-btn" data-action="phone-tab" data-id="log">
            <div class="phone-app-tile" style="--app-bg:linear-gradient(145deg,#3f3f46,#18181b);--app-border:rgba(161,161,170,0.45)">📜</div>
            <span class="phone-app-name">Expediente</span>
          </button>
        </div>

        <div class="phone-home-widget">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="mono-tag">📍 Ubicación actual</span>
            <strong style="font-size:0.78rem;color:#fde68a">${curLoc ? `${curLoc.icon} ${esc(curLoc.name)}` : 'La Ciudad'}</strong>
          </div>
          ${
            nextMeet
              ? `<div style="font-size:0.72rem;color:#86efac">🤝 Cita activa: <strong>${esc(nextMeet.sender)}</strong> en ${esc(IC.Catalog.STREET_LOCATIONS[nextMeet.locationId]?.name || '')} (${IC.State.formatVirtualHM(nextMeet.meetAtV || vCurr)})</div>`
              : `<div class="muted-sm" style="margin:0;font-size:0.71rem">Abre <strong>🗺 Mapas</strong> para desplazarte por la ciudad (+15 min).</div>`
          }
        </div>
      `;
      return;
    }

    if (app === 'chats') {
      const { def: empDef } = IC.Actions.getActiveEmployer(state);
      const askBtnHtml =
        !activeChatMsg && state.era === 0 && (state.tutorialStep || 0) >= 3
          ? `<button class="btn btn-secondary btn-sm" style="width:100%" data-action="ask-supplier">💬 Preguntar a ${esc(empDef.dealerName || empDef.name.split(' (')[0])} si tiene algo</button>`
          : '';

      if (phone.messages.length === 0) {
        body.innerHTML = `${askBtnHtml}<div class="muted-sm" style="text-align:center;padding:24px 8px">Sin mensajes recientes. Espera a que escriban tus conocidos...</div>`;
        return;
      }

      // Vista 1: Bandeja de entrada agrupada por persona (cada contacto aparece UNA sola vez)
      if (!activeChatMsg) {
        const grouped = [];
        const seenKeys = new Set();
        phone.messages.forEach((m) => {
          const key = getChatThreadKey(m);
          if (seenKeys.has(key)) return;
          seenKeys.add(key);
          const allForPerson = phone.messages.filter((x) => getChatThreadKey(x) === key);
          const hasUnread = allForPerson.some((x) => x.status === 'unread');
          const hasAccepted = allForPerson.some((x) => x.status === 'accepted');
          grouped.push({ key, latest: m, hasUnread, hasAccepted, count: allForPerson.length });
        });

        const inboxHtml = grouped
          .map((g) => {
            const m = g.latest;
            const senderSeed = g.key;
            const msgHora = typeof m.vMin === 'number' ? IC.State.formatVirtualHM(m.vMin) : IC.State.formatVirtualHM(vCurr);
            const lastText =
              m.chatLog && m.chatLog.length > 0 ? m.chatLog[m.chatLog.length - 1].text : m.text || '';
            const snippet = lastText.length > 54 ? `${lastText.slice(0, 54)}…` : lastText;
            const statusPill = g.hasUnread
              ? '<span class="inbox-dot new">Nuevo</span>'
              : g.hasAccepted
              ? '<span class="inbox-dot meet">Cita</span>'
              : m.status === 'blocked'
              ? '<span class="inbox-dot blocked">🚫 Bloq.</span>'
              : m.status === 'done'
              ? '<span class="inbox-dot done">✓</span>'
              : m.kind === 'boss_note'
              ? '<span class="inbox-dot muted">Leído</span>'
              : '<span class="inbox-dot muted">Cerrado</span>';

            return `
              <button class="inbox-row ${g.hasUnread ? 'unread' : g.hasAccepted ? 'accepted' : ''}" data-action="open-chat" data-id="${esc(g.key)}">
                ${renderPersonSprite(senderSeed, { size: 40, name: m.sender })}
                <div class="inbox-row-main">
                  <div class="inbox-row-top">
                    <span class="inbox-sender">${esc(m.sender)}</span>
                    <span class="mono-tag" style="font-size:0.64rem">${msgHora}</span>
                  </div>
                  <div class="inbox-snippet">${esc(snippet)}</div>
                </div>
                ${statusPill}
              </button>
            `;
          })
          .join('');

        body.innerHTML = `${askBtnHtml}<div class="inbox-list">${inboxHtml}</div>`;
        body.scrollTop = prevScrollTop;
        return;
      }

      // Vista 2: Hilo individual cronológico (los más antiguos arriba y los más recientes abajo, como WhatsApp)
      const chatClient = (phone.contacts || []).find((c) => c.id === openChatMsgId);
      const chatUw = (phone.underworldContacts || []).find((u) => u.id === openChatMsgId);
      const chatDealerId =
        openChatMsgId === 'tuerto' || activeChatMsg.sender === 'El Tuerto'
          ? 'tuerto'
          : state.street.employers && state.street.employers[openChatMsgId]
          ? openChatMsgId
          : null;
      const chatDealerRel = chatDealerId ? state.street.employers[chatDealerId] : null;
      const isTrapThread = threadMsgs.some((x) => x.vetResult === 'trap');

      let trustBarHtml = '';
      if (isTrapThread) {
        trustBarHtml = `
          <div class="chat-trust-bar trap">
            <div class="chat-trust-top">
              <span class="chat-trust-label">🚨 Peligro · Trampa confirmada</span>
              <span class="chat-trust-val" style="color:#f87171">0/100</span>
            </div>
            <div class="chat-trust-track"><div class="chat-trust-fill" style="width:100%;background:#dc2626"></div></div>
          </div>
        `;
      } else {
        let tVal = 25;
        let tLabel = '👤 Nuevo · Aún no se fía';
        let tSub = '0 pases';
        let tColor = '#94a3b8';

        if (chatClient) {
          tVal = IC.State.clamp(Math.round(chatClient.trust || 0), 0, 100);
          const kMeta = IC.Actions.getContactKnowledge(state, chatClient.id, activeChatMsg);
          tSub = `${kMeta.label} · ${chatClient.deals || 0} pases`;
          if (chatClient.blockedByPlayer) {
            tLabel = '🚫 Bloqueado';
            tColor = '#ef4444';
          } else if (chatClient.ghosted) {
            tLabel = '🐀 Rompió el trato';
            tColor = '#ef4444';
          } else if (tVal >= 70) {
            tLabel = '★ Se fía para Top+ · Aval submundo';
            tColor = '#facc15';
          } else if (tVal >= 48) {
            tLabel = '● Acepta Buena';
            tColor = '#c084fc';
          } else if (tVal >= 30) {
            tLabel = '○ Conocido';
            tColor = '#38bdf8';
          } else {
            tLabel = '⚠ Desconfiado';
            tColor = '#f87171';
          }
        } else if (chatUw) {
          tVal = IC.State.clamp(Math.round(chatUw.trust || 40), 0, 100);
          tSub = `${chatUw.jobsDone || 0} golpes`;
          tLabel = tVal >= 70 ? '🕶 Submundo · Peso pesado' : '🕶 Círculo Delincuente';
          tColor = tVal >= 70 ? '#facc15' : '#f87171';
        } else if (chatDealerRel) {
          tVal = IC.State.clamp(Math.round(chatDealerRel.trust || 0), 0, 100);
          const tier = IC.Catalog.getTrustTierInfo(tVal);
          tSub = `${chatDealerRel.deals || 0} tratos`;
          tLabel = `📦 Proveedor · ${tier.label}`;
          tColor = tier.color || '#f59e0b';
        }

        trustBarHtml = `
          <div class="chat-trust-bar">
            <div class="chat-trust-top">
              <span class="chat-trust-label" style="color:${tColor}">${esc(tLabel)}</span>
              <span class="chat-trust-val">Confianza <strong style="color:${tColor}">${tVal}/100</strong> · ${esc(tSub)}</span>
            </div>
            <div class="chat-trust-track">
              <div class="chat-trust-fill" style="width:${tVal}%;background:${tColor}"></div>
            </div>
          </div>
        `;
      }

      body.innerHTML =
        trustBarHtml +
        threadMsgs
          .slice()
          .reverse()
          .map((m) => {
            const isBoss = m.kind === 'boss_note';
            const loc = m.locationId ? IC.Catalog.STREET_LOCATIONS[m.locationId] : null;
            const meetHora = m.meetAtV ? IC.State.formatVirtualHM(m.meetAtV) : '';
            const msgHora = typeof m.vMin === 'number' ? IC.State.formatVirtualHM(m.vMin) : IC.State.formatVirtualHM(vCurr);
            const senderSeed = m.contactId || (m.sender === 'El Tuerto' ? 'tuerto' : m.sender);
            const senderSprite = renderPersonSprite(senderSeed, { size: 34, name: m.sender });
            let actionsHtml = '';

            if (m.kind === 'client_order' && m.status === 'unread') {
              const vetBadge =
                m.vetResult === 'trap'
                  ? '<span class="tag tag-red">⚠ ¡TRAMPA CONFIRMADA!</span>'
                  : m.vetResult === 'safe'
                  ? '<span class="tag tag-green">✓ VERIFICADO DE FIAR</span>'
                  : m.isReferral
                  ? '<span class="tag">👤 NUEVO / RECOMENDADO</span>'
                  : '';
              const vetBtn =
                m.isReferral && !m.vetResult
                  ? `<button class="btn btn-secondary btn-sm" style="width:100%" data-action="phone-vet" data-id="${m.id}">🔍 Preguntar a ${esc((m.referredByName || 'contacto').split(' ')[0])}</button>`
                  : '';
              const minsUntil = m.meetAtV ? Math.max(0, m.meetAtV - vCurr) : 0;
              const draft = getOrInitDraft(state, m);
              const inv = state.street.inventory || [];

              // Hilo de conversación real con nombres de hierba coloreados y hover informativo
              const msgDefaultQ = m.agreed ? m.agreed.qualityId : m.counterOffer ? m.counterOffer.qualityId : m.lastOfferedQualityId || '';
              const threadHtml =
                m.chatLog && m.chatLog.length > 0
                  ? `<div class="chat-thread">${m.chatLog
                      .map((line) => `<div class="msg-line ${line.from}">${formatRichChatText(line.text, line.qualityId || (line.from === 'me' ? msgDefaultQ : ''))}</div>`)
                      .join('')}</div>`
                  : m.isOutgoing
                  ? `<p class="chat-text" style="color:var(--text-muted);font-size:0.74rem">📤 Escribes tú primero a <strong>${esc(m.sender)}</strong>. Elige qué lote de tu mochila quieres ofrecerle.</p>`
                  : `<p class="chat-text">${formatRichChatText(m.text, '')}</p>`;

              const counterHtml = m.counterOffer
                ? `<button class="btn btn-green btn-sm" style="width:100%" data-action="accept-counter" data-id="${m.id}">
                     ✓ Aceptar contraoferta (${m.counterOffer.grams}g por ${m.counterOffer.price}€)
                   </button>`
                : '';

              let negHtml = '';
              if (m.vetResult === 'trap') {
                negHtml = `
                  <div class="neg-box" style="border-color:var(--red)">
                    <div class="muted-sm" style="margin:0;color:#fecaca">🚨 Confirmado: es un poli de secreta o te quiere dar el palo.</div>
                    <button class="btn btn-danger btn-sm" style="width:100%" data-action="phone-block" data-id="${m.id}">🚫 Bloquear contacto (+2 Respeto)</button>
                  </div>
                `;
              } else if (!draft || inv.length === 0) {
                negHtml = `
                  <div class="neg-box">
                    <div class="muted-sm" style="margin:0;color:#fca5a5">No llevas hierba en la mochila.</div>
                    <div class="btn-row">
                      <button class="btn btn-secondary btn-sm" style="flex:1" data-action="phone-decline" data-id="${m.id}">💬 No tengo</button>
                      <button class="btn btn-danger btn-sm" data-action="phone-block" data-id="${m.id}" title="Bloquear contacto">🚫 Bloquear</button>
                    </div>
                  </div>
                `;
              } else {
                const negDetails = IC.Actions.computeNegotiationDetails(
                  state,
                  m,
                  draft.strainId,
                  draft.qualityId,
                  draft.grams,
                  draft.price,
                  draft.pitchTone,
                  draft.shortMode
                );
                const chance = negDetails.chance;
                const chanceCol = chance >= 70 ? '#4ade80' : chance >= 40 ? '#fbbf24' : '#f87171';
                const qD = IC.Catalog.WEED_QUALITIES[draft.qualityId];
                const stD = IC.Catalog.WEED_STRAINS[draft.strainId];
                const reqStrainId = m.requestedStrainId || 'og_kush';
                const wantsAny = reqStrainId === 'any' || !!m.isOutgoing;
                const reqD = wantsAny ? null : IC.Catalog.WEED_STRAINS[reqStrainId];
                const isSwitch = !wantsAny && draft.strainId !== reqStrainId;
                const hasRequested = !wantsAny && inv.some((l) => l.strainId === reqStrainId);
                const isPremium = negDetails.isPremiumAsk;
                const isPartial = negDetails.isPartialGrams;
                const sMode = negDetails.effectiveShortMode;
                let previewLine = '';
                if (m.isOutgoing) {
                  previewLine = isPremium
                    ? `«Ey ${m.sender.split(' ')[0]}, me ha llegado una ${stD.name} de locos (${draft.grams}g por ${draft.price}€). Confía en mí, esto es calidad top. ¿Quedamos a las ${meetHora}?»`
                    : `«Ey ${m.sender.split(' ')[0]}, tengo ${draft.grams}g de ${stD.name} por ${draft.price}€ por si te interesa pillar hoy a las ${meetHora}.»`;
                } else if (isSwitch) {
                  if (isPartial) {
                    if (isPremium) {
                      previewLine = `«No tengo ${reqD.name} y solo me quedan ${draft.grams}g de ${stD.name} top (${draft.price}€). Merece mucho la pena, ¿te animas?»`;
                    } else if (sMode === 'reserved') {
                      previewLine = `«No tengo ${reqD.name} y de ${stD.name} solo puedo soltarte ${draft.grams}g ahora por ${draft.price}€. ¿Te vale?»`;
                    } else {
                      previewLine = `«No tengo ${reqD.name} y solo me quedan ${draft.grams}g de ${stD.name}, te los dejo en ${draft.price}€. ¿Te apañas?»`;
                    }
                  } else {
                    previewLine = isPremium
                      ? `«No tengo ${reqD.name}, pero traigo una ${stD.name} top (${draft.grams}g por ${draft.price}€). Te aseguro que merece la pena, ¿te animas?»`
                      : `«No tengo ${reqD.name}, pero te ofrezco ${draft.grams}g de ${stD.name} por ${draft.price}€. ¿Te vale?»`;
                  }
                } else if (isPartial) {
                  if (isPremium) {
                    previewLine =
                      sMode === 'reserved'
                        ? `«El resto lo tengo reservado, pero te puedo pasar ${draft.grams}g de ${stD.name} crema top por ${draft.price}€. ¿Cerramos a las ${meetHora}?»`
                        : `«Ahora mismo solo me quedan ${draft.grams}g de ${stD.name}, pero es calidad top (${draft.price}€). ¿Te apañas a las ${meetHora}?»`;
                  } else if (sMode === 'reserved') {
                    previewLine = `«El resto lo tengo ya comprometido, ahora solo puedo pasarte ${draft.grams}g de ${stD.name} por ${draft.price}€. ¿Te sirve a las ${meetHora}?»`;
                  } else {
                    previewLine = `«Ahora mismo solo me quedan ${draft.grams}g de ${stD.name}, te los dejo en ${draft.price}€ al mismo precio. ¿Te apañas para las ${meetHora}?»`;
                  }
                } else {
                  previewLine = isPremium
                    ? `«Tengo ${draft.grams}g de ${stD.name} por ${draft.price}€. Confía en mí, vale cada euro porque es crema de la buena. ¿Cerramos a las ${meetHora}?»`
                    : `«Tengo ${draft.grams}g de ${stD.name} por ${draft.price}€. ¿Cerramos a las ${meetHora}?»`;
                }
                const partialControlsHtml = negDetails.isHoldingBack
                  ? `<div class="gta-reply-pills" style="margin-top:2px">
                       <button class="gta-pill-btn ${sMode === 'white_lie' ? 'active' : ''}" data-action="neg-preset" data-id="${m.id}" data-preset="short-lie" title="Tienes más en la mochila, pero le dices que solo te quedan ${draft.grams}g">🤥 «Solo me quedan ${draft.grams}g»</button>
                       <button class="gta-pill-btn ${sMode === 'reserved' ? 'active' : ''}" data-action="neg-preset" data-id="${m.id}" data-preset="short-reserved" title="Le dices la verdad: te guardas el resto para otros clientes">✋ «El resto reservado»</button>
                     </div>`
                  : negDetails.isActuallyShort
                  ? `<div style="font-size:0.63rem;color:#86efac">📦 Realmente solo te quedan ${draft.grams}g (verdad — si el precio/g es justo lo entiende).</div>`
                  : '';
                const reasonsText = negDetails.reasons.slice(0, 3).join(' · ');

                negHtml = `
                  <div class="neg-box">
                    <div class="gta-reply-pills">
                      ${hasRequested ? `<button class="gta-pill-btn ${!isSwitch ? 'active' : ''}" data-action="neg-preset" data-id="${m.id}" data-preset="requested">💬 Lo que pide</button>` : ''}
                      ${inv.length > 1 || (!wantsAny && !hasRequested) ? `<button class="gta-pill-btn ${isSwitch ? 'active' : ''}" data-action="neg-preset" data-id="${m.id}" data-preset="alt">🔄 ${wantsAny ? 'Cambiar lote' : 'Otra hierba'}</button>` : ''}
                      <button class="gta-pill-btn ${isPremium ? 'premium active' : ''}" data-action="neg-preset" data-id="${m.id}" data-preset="premium" title="Véndela como calidad superior apoyándote en su confianza en ti">✨ Calidad Top</button>
                      <button class="gta-pill-btn" data-action="neg-preset" data-id="${m.id}" data-preset="fair">🤝 Justo</button>
                      <button class="gta-pill-btn" data-action="neg-preset" data-id="${m.id}" data-preset="push">💰 Apretar</button>
                      <button class="gta-pill-btn" data-action="neg-preset" data-id="${m.id}" data-preset="deal">🎁 Rebaja</button>
                    </div>
                    ${partialControlsHtml}
                    <div class="gta-preview-bubble">${formatRichChatText(previewLine, draft.qualityId)}</div>
                    <div class="neg-row">
                      <span>Lote:</span>
                      <select class="select-dark" style="max-width:190px;padding:3px 6px;font-size:0.72rem;border-color:${qD.color}" data-action="neg-lot" data-id="${m.id}">
                        ${inv
                          .map((l) => {
                            const sN = IC.Catalog.WEED_STRAINS[l.strainId]?.name;
                            const qN = IC.Catalog.WEED_QUALITIES[l.qualityId]?.stars || '';
                            const val = `${l.strainId}|${l.qualityId}`;
                            const sel = l.strainId === draft.strainId && l.qualityId === draft.qualityId ? 'selected' : '';
                            return `<option value="${val}" ${sel}>${esc(sN)} ${qN} (${IC.State.formatWeight(l.grams)})</option>`;
                          })
                          .join('')}
                      </select>
                    </div>
                    <div style="font-size:0.63rem;color:var(--text-muted)">No sabe la calidad (${qD.stars} ${esc(qD.name)}). Si pides más, se fía según su Confianza (${negDetails.clientTrust}/100).</div>
                    <div class="neg-row">
                      <span>Cantidad:</span>
                      <div class="stepper-grp">
                        <button class="step-btn" data-action="neg-grams" data-id="${m.id}" data-delta="-1">-1g</button>
                        <span class="step-val">${draft.grams}g</span>
                        <button class="step-btn" data-action="neg-grams" data-id="${m.id}" data-delta="1">+1g</button>
                      </div>
                    </div>
                    <div class="neg-row">
                      <span>Pedir (€):</span>
                      <div class="stepper-grp">
                        <button class="step-btn" data-action="neg-price" data-id="${m.id}" data-delta="-5">-5</button>
                        <button class="step-btn" data-action="neg-price" data-id="${m.id}" data-delta="-1">-1</button>
                        <span class="step-val" style="color:#4ade80">${draft.price}€</span>
                        <button class="step-btn" data-action="neg-price" data-id="${m.id}" data-delta="1">+1</button>
                        <button class="step-btn" data-action="neg-price" data-id="${m.id}" data-delta="5">+5</button>
                      </div>
                    </div>
                    <div class="neg-row">
                      <span>${isSwitch ? 'Prob. aceptar cambio:' : isPremium ? 'Prob. que confíe y pague:' : 'Prob. que acepte:'}</span>
                      <strong style="color:${chanceCol};font-family:var(--font-mono)">${chance}%</strong>
                    </div>
                    ${reasonsText ? `<div style="font-size:0.65rem;color:var(--text-muted);line-height:1.25">${esc(reasonsText)}</div>` : ''}
                    <div class="btn-row">
                      <button class="btn ${m.vetResult === 'trap' ? 'btn-danger' : 'btn-amber'} btn-sm" style="flex:1" data-action="send-offer" data-id="${m.id}">📤 ${m.isOutgoing ? 'Ofrecer' : 'Responder'} (${draft.price}€)</button>
                      <button class="btn btn-ghost btn-sm" data-action="phone-decline" data-id="${m.id}" title="${m.isOutgoing ? 'Cancelar oferta' : 'Contestar que no tienes'}">${m.isOutgoing ? 'Cancelar' : 'No tengo'}</button>
                      <button class="btn btn-danger btn-sm" data-action="phone-block" data-id="${m.id}" title="Bloquear contacto para siempre">🚫</button>
                    </div>
                  </div>
                `;
              }

              const uInfo = (IC.Actions.URGENCY_META && IC.Actions.URGENCY_META[m.urgency]) || { label: '😐 Neutral', color: '#94A3B8' };
              const cObj = (state.phone.contacts || []).find((c) => c.id === m.contactId);
              const cDeals = cObj ? cObj.deals || 0 : 0;
              const cTrust = cObj ? cObj.trust || 40 : 25;
              const wantsAnyPill =
                m.isOutgoing
                  ? '<span class="tag tag-amber" style="font-size:0.62rem">📤 Oferta tuya</span>'
                  : m.requestedStrainId === 'any'
                  ? '<span class="tag tag-green" style="font-size:0.62rem">🌿 Le da igual el tipo</span>'
                  : '';
              const relBadge =
                m.isReferral || cDeals === 0
                  ? `<span class="tag" style="font-size:0.62rem;color:#fca5a5;border-color:rgba(248,113,113,0.45)">👤 Nuevo · Conf. ${cTrust}</span>`
                  : `<span class="tag tag-blue" style="font-size:0.62rem">⭐ ${cDeals} pases · Conf. ${cTrust}</span>`;

              return `
                <div class="chat-bubble ${esc(m.status)}">
                  <div class="chat-head">
                    <div class="chat-head-with-sprite">
                      ${senderSprite}
                      <div>
                        <div class="chat-sender">${esc(m.sender)}</div>
                        <div class="mono-tag">${esc(m.roleTag || '')} · ${msgHora}</div>
                      </div>
                    </div>
                  </div>
                  <div class="inline-pair" style="gap:4px">
                    <span class="tag" style="font-size:0.62rem;color:${uInfo.color};border-color:${uInfo.color}">${uInfo.label}</span>
                    ${wantsAnyPill}
                    ${relBadge}
                    ${vetBadge}
                  </div>
                  ${threadHtml}
                  <div class="chat-meta">📍 ${esc(loc ? loc.name : '')} · 🕐 Cita ${meetHora}${minsUntil > 0 ? ` (en ${minsUntil}m)` : ''}</div>
                  ${vetBtn}
                  ${counterHtml}
                  ${negHtml}
                </div>
              `;
            } else if (m.kind === 'client_order' && m.status === 'accepted') {
              const here = state.street.location === m.locationId;
              const minsToMeet = m.meetAtV ? Math.max(0, m.meetAtV - vCurr) : 0;
              const ag = m.agreed || { strainId: m.requestedStrainId || 'og_kush', qualityId: 'neutra', grams: m.grams, price: m.payout };
              const agSt = IC.Catalog.WEED_STRAINS[ag.strainId]?.name || 'Hierba';
              const agQ = IC.Catalog.WEED_QUALITIES[ag.qualityId];
              actionsHtml = `
                <div class="chat-meta" style="color:#fde68a">✓ Acordado: ${ag.grams}g ${esc(agSt)} [${esc(agQ ? agQ.name : '')}] por ${ag.price}€ · 🕐 ${meetHora} ${minsToMeet > 0 ? `(en ${minsToMeet}m)` : '(¡Esperando!)'}</div>
                ${
                  here
                    ? `<span class="tag tag-green">¡Estás en ${esc(loc ? loc.name : '')}! Mira la escena</span>`
                    : `<button class="btn btn-amber btn-sm" data-action="travel-loc" data-id="${m.locationId}">🚶 Ir a ${esc(loc ? loc.name : '')} (+${IC.Actions.getTravelCostMins(state)}m${IC.Actions.getTravelEnergyCost(state, m.locationId) > 0 ? ` · -${IC.Actions.getTravelEnergyCost(state, m.locationId)}⚡` : ''})</button>`
                }
              `;
            } else if (m.kind === 'client_dispute' && m.status === 'unread') {
              const refundAmt = m.refundAmt || 3;
              const canRefund = state.cash >= refundAmt;
              actionsHtml = `
                <div class="neg-box" style="border-color:rgba(245,158,11,0.5)">
                  <div style="font-size:0.66rem;color:#fde68a">
                    ${m.wasRealScam ? '⚠ Realmente se dio cuenta de que la calidad era baja.' : '🤨 En realidad el trato fue justo — está paranoico. Elige cómo responder:'}
                  </div>
                  <div style="display:flex;flex-direction:column;gap:5px">
                    <button class="btn btn-secondary btn-sm" style="width:100%;text-align:left" data-action="resolve-dispute" data-id="${m.id}" data-choice="calm">
                      😌 Tranquilizar y explicar con calma (Labia + Conf.)
                    </button>
                    <button class="btn btn-green btn-sm" style="width:100%;text-align:left" data-action="resolve-dispute" data-id="${m.id}" data-choice="compensate" ${canRefund ? '' : 'disabled'}>
                      🎁 Compensar y devolver ${refundAmt}€ (+Confianza segura)
                    </button>
                    <div class="btn-row">
                      <button class="btn btn-danger btn-sm" style="flex:1" data-action="resolve-dispute" data-id="${m.id}" data-choice="tough">
                        🔥 Ponerse serio / Cortarle
                      </button>
                      <button class="btn btn-ghost btn-sm" data-action="phone-block" data-id="${m.id}" title="Bloquear contacto">🚫</button>
                    </div>
                  </div>
                </div>
              `;
            } else if (m.kind === 'side_errand' && m.status === 'unread') {
              const itemDef = IC.Catalog.CONTRABAND_CATALOG[m.itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
              const amtTxt = itemDef.unit === 'u' ? `${m.amount} uds` : IC.State.formatWeight(m.amount);
              const dangerPct = Math.round(IC.Actions.computeErrandDanger(state, m.baseDanger || 0.34) * 100);
              const durSecs = m.durationSecs || 55;
              const busyErrand = !!(state.street && state.street.activeErrand);
              const canDoErrand = !busyErrand && state.energy >= (m.energyCost || 18) && state.injuredUntil <= ts;
              actionsHtml = `
                <div class="chat-meta" style="color:${itemDef.color}">
                  🕶 ${esc(m.title || 'Golpe peligroso')} · Botín: <strong>${amtTxt} ${itemDef.icon} ${esc(itemDef.name)}</strong> (Tier ${itemDef.tier})
                </div>
                <div class="chat-meta" style="color:#fca5a5">
                  ⚠ Peligro de complicación: <strong>${dangerPct}%</strong> · ⏱ ${durSecs}s · -${m.energyCost}⚡ · +${m.heatGain}% 🚨
                </div>
                <div class="btn-row">
                  <button class="btn btn-danger btn-sm" style="flex:1" data-action="do-side-errand" data-id="${m.id}" ${canDoErrand ? '' : 'disabled'}>
                    ${busyErrand ? '⏳ Golpe en curso' : `🕶 Aceptar golpe (${durSecs}s)`}
                  </button>
                  <button class="btn btn-ghost btn-sm" data-action="phone-decline" data-id="${m.id}">Paso</button>
                </div>
              `;
            } else if (m.kind === 'side_errand' && m.status === 'accepted') {
              const activeE = state.street && state.street.activeErrand && state.street.activeErrand.msgId === m.id ? state.street.activeErrand : null;
              actionsHtml = activeE
                ? `<div class="chat-meta" style="color:#fca5a5">🕶 En marcha (${Math.round((activeE.danger || 0.34) * 100)}% riesgo) · <strong data-countdown="${activeE.endsAt}">${formatDuration(activeE.endsAt - ts)}</strong></div>`
                : `<span class="mono-tag" style="color:#fde68a">🕶 Ejecutando golpe...</span>`;
            } else if (m.kind === 'debt_repay' && m.status === 'unread') {
              actionsHtml = `
                <button class="btn btn-green btn-sm" style="width:100%" data-action="collect-client-debt" data-id="${m.id}">💶 Cobrar los ${m.payout}€ que te debía</button>
              `;
            } else if (m.kind === 'broker_flash' && m.status === 'unread') {
              actionsHtml = `
                <div class="chat-meta">✈ +${m.bonusPct}% en ${esc(m.destName)}</div>
                <div class="btn-row">
                  <button class="btn btn-green btn-sm" style="flex:1" data-action="phone-accept" data-id="${m.id}">✓ Activar +${m.bonusPct}%</button>
                  <button class="btn btn-ghost btn-sm" data-action="phone-decline" data-id="${m.id}">✕</button>
                </div>
              `;
            } else if (m.status === 'blocked') {
              actionsHtml = `<span class="mono-tag" style="color:#f87171">🚫 Contacto bloqueado</span>`;
            } else if (m.status === 'done') {
              actionsHtml = `<span class="mono-tag" style="color:#4ade80">✓ Trato cerrado</span>`;
            } else if (m.status === 'expired') {
              actionsHtml = `<span class="mono-tag">⌛ Pasó la hora y se fue</span>`;
            }

            const fallbackOfferedQ = m.agreed ? m.agreed.qualityId : m.qualityId || m.lastOfferedQualityId || '';
            const richBodyHtml =
              m.chatLog && m.chatLog.length > 0
                ? `<div class="chat-thread">${m.chatLog
                    .map((line) => `<div class="msg-line ${line.from}">${formatRichChatText(line.text, line.qualityId || (line.from === 'me' ? fallbackOfferedQ : ''))}</div>`)
                    .join('')}</div>`
                : `<p class="chat-text">${formatRichChatText(m.text, fallbackOfferedQ)}</p>`;

            return `
              <div class="chat-bubble ${esc(m.status)} ${isBoss ? 'boss' : ''}">
                <div class="chat-head">
                  <div class="chat-head-with-sprite">
                    ${senderSprite}
                    <div>
                      <div class="chat-sender">${esc(m.sender)}</div>
                      <div class="mono-tag">${esc(m.roleTag || '')} · ${msgHora}</div>
                    </div>
                  </div>
                </div>
                ${richBodyHtml}
                ${actionsHtml}
              </div>
            `;
          })
          .join('');

      // Botón rápido para iniciar una oferta proactiva al final de un chat con un contacto conocido
      const threadContact = (phone.contacts || []).find((c) => c.id === openChatMsgId);
      const hasOpenConv = threadMsgs.some(
        (x) => (x.kind === 'client_order' || x.kind === 'client_dispute') && (x.status === 'unread' || x.status === 'accepted')
      );
      if (threadContact && !threadContact.ghosted && !threadContact.blockedByPlayer && !hasOpenConv) {
        const cdRem = Math.max(0, (threadContact.cooldownUntilV || 0) - vCurr);
        const hasWeed = IC.State.getTotalGrams(state) > 0;
        const canPitch = hasWeed && cdRem <= 0;
        body.innerHTML += `
          <div style="margin-top:6px">
            <button class="btn btn-amber btn-sm" style="width:100%" data-action="start-outgoing-pitch" data-id="${esc(threadContact.id)}" ${canPitch ? '' : 'disabled'}>
              ${
                !hasWeed
                  ? '🎒 Sin hierba en mochila para ofrecer'
                  : cdRem > 0
                  ? `⏳ ${esc(threadContact.name.split(' ')[0])} acaba de hablar contigo (~${Math.ceil(cdRem / 60)}h)`
                  : `💬 Escribir a ${esc(threadContact.name.split(' ')[0])} y ofrecerle mercancía`
              }
            </button>
          </div>
        `;
      }
      body.scrollTop = prevScrollTop;
    } else if (app === 'contacts') {
      const list = phone.contacts || [];
      const uwList = phone.underworldContacts || [];
      const hasWeedNow = IC.State.getTotalGrams(state) > 0;
      const uwHtml =
        uwList.length > 0
          ? `
            <div style="font-size:0.68rem;font-weight:700;color:#fca5a5;letter-spacing:0.04em;padding:4px 4px 2px">
              🕶 CÍRCULO DELINCUENTE (${uwList.length}/${(IC.Catalog.UNDERWORLD_CONTACTS || []).length})
            </div>
            ${uwList
              .map((uw) => {
                const cdRem = Math.max(0, (uw.cooldownUntilV || 0) - vCurr);
                const cdLabel =
                  cdRem >= 1440
                    ? `Enfría ~${Math.ceil(cdRem / 1440)}d`
                    : cdRem > 0
                    ? `Enfría ~${Math.ceil(cdRem / 60)}h`
                    : 'Puede llamar';
                return `
                  <div class="chat-bubble boss" style="border-color:rgba(220,38,38,0.45)">
                    <div class="chat-head">
                      <div class="chat-head-with-sprite">
                        ${renderPersonSprite(uw.id, { size: 32, name: uw.name })}
                        <div>
                          <span class="chat-sender">${esc(uw.name)}</span>
                          <div class="mono-tag" style="color:#fca5a5">Avalado por ${esc(uw.vouchedByName || 'contacto')}</div>
                        </div>
                      </div>
                      <span class="tag ${cdRem > 0 ? '' : 'tag-red'}">${cdLabel}</span>
                    </div>
                    <p class="chat-text" style="color:var(--text-muted);font-size:0.71rem">${esc(uw.specialty || '')}</p>
                    <div class="chat-meta">Confianza ${uw.trust || 40}/100 · ${uw.jobsDone || 0} golpes</div>
                  </div>
                `;
              })
              .join('')}
          `
          : `
            <div class="chat-bubble" style="border-style:dashed;border-color:rgba(248,113,113,0.35)">
              <div class="chat-sender" style="font-size:0.74rem;color:#fca5a5">🕶 Círculo Delincuente (Bloqueado)</div>
              <p class="chat-text" style="color:var(--text-muted);font-size:0.7rem">
                Lleva la Confianza de tus clientes habituales a <strong>70+</strong> para que te avalen ante contactos serios del submundo (trabajos raros y peligrosos cada 3–4 días).
              </p>
            </div>
          `;
      body.innerHTML = `
        ${uwHtml}
        <div class="muted-sm" style="padding:4px 4px 2px">
          Tu agenda de clientes (${list.length} conocidos). Cuanta más Confianza tengan contigo, más creerán tu palabra al ofrecer calidad <strong>Buena</strong> o <strong>Top+</strong>.
        </div>
        ${list
          .map((c) => {
            const cdMins = Math.max(0, (c.cooldownUntilV || 0) - vCurr);
            const loc = IC.Catalog.STREET_LOCATIONS[c.locationId];
            const isDead = !!c.blockedByPlayer || !!c.ghosted;
            const trustVal = c.trust || 40;
            const trustLabel =
              trustVal >= 70
                ? '<span style="color:#facc15">★ Se fía para Top+</span>'
                : trustVal >= 48
                ? '<span style="color:#c084fc">● Acepta Buena</span>'
                : '<span style="color:#94a3b8">○ Aún desconfiado</span>';
            const statusTag = c.blockedByPlayer
              ? '<span class="tag tag-red">🚫 Bloqueado</span>'
              : c.ghosted
              ? '<span class="tag tag-red">🐀 Rompió trato</span>'
              : (c.owedToYou || 0) > 0
              ? `<span class="tag">Te debe ${c.owedToYou}€</span>`
              : cdMins > 0
              ? `<span class="tag">Espera ${Math.ceil(cdMins / 60)}h</span>`
              : '<span class="tag tag-green">Activo</span>';
            const kMeta = IC.Actions.getContactKnowledge(state, c.id, null);
            const canPitch = !isDead && cdMins <= 0 && hasWeedNow;
            return `
              <div class="chat-bubble ${isDead ? 'expired' : cdMins > 0 ? '' : 'accepted'}">
                <div class="chat-head">
                  <div class="chat-head-with-sprite">
                    ${renderPersonSprite(c.id, { size: 32, name: c.name })}
                    <span class="chat-sender">${esc(c.name)}</span>
                  </div>
                  ${statusTag}
                </div>
                <p class="chat-text" style="color:var(--text-muted)">${esc(c.relation)} · 📍 ${esc(loc ? loc.name : '')}</p>
                <div class="chat-meta"><strong style="color:${kMeta.color}">${kMeta.label}</strong> · Confianza ${trustVal}/100 (${trustLabel}) · ${c.deals || 0} pases</div>
                ${
                  c.liked && IC.Catalog.WEED_STRAINS[c.liked.strainId]
                    ? `<div class="chat-meta">💚 Le gustó tu <strong>${esc(IC.Catalog.WEED_STRAINS[c.liked.strainId].name)}</strong></div>`
                    : ''
                }
                ${
                  !isDead
                    ? `<button class="btn ${canPitch ? 'btn-amber' : 'btn-secondary'} btn-sm" style="width:100%;margin-top:3px" data-action="start-outgoing-pitch" data-id="${esc(c.id)}" ${canPitch ? '' : 'disabled'}>
                         ${!hasWeedNow ? '🎒 Sin hierba para ofrecer' : cdMins > 0 ? `⏳ Disponible en ~${Math.ceil(cdMins / 60)}h` : '💬 Escribir y ofrecer mercancía'}
                       </button>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      `;
    } else if (app === 'maps') {
      {
        const pinCoords = {
          piso: { left: '21%', top: '20%' },
          callejon: { left: '75%', top: '18%' },
          growshop: { left: '19%', top: '52%' },
          esquina: { left: '79%', top: '48%' },
          parque: { left: '49%', top: '64%' },
          trastero: { left: '25%', top: '85%' },
        };
        const travelCost = IC.Actions.getTravelCostMins(state);
        const totalSupplierDebt = Object.values(state.street.employers || {}).reduce((s, r) => s + (r.debt || 0), 0);
        const curLocId = state.street.location || 'piso';
        const curLoc = IC.Catalog.STREET_LOCATIONS[curLocId] || IC.Catalog.STREET_LOCATIONS.piso;

        const waitingByLoc = [];
        const mapPins = Object.values(IC.Catalog.STREET_LOCATIONS)
          .map((loc) => {
            const waiting = phone.messages.filter(
              (m) => m.kind === 'client_order' && m.status === 'accepted' && m.locationId === loc.id
            ).length;
            if (waiting > 0) waitingByLoc.push({ loc, count: waiting });
            const current = curLocId === loc.id;
            const pos = pinCoords[loc.id] || { left: '50%', top: '50%' };
            const eCost = IC.Actions.getTravelEnergyCost(state, loc.id);
            const hasAlert =
              waiting > 0 ||
              (loc.id === 'trastero' && (state.tutorialStep === 0 || totalSupplierDebt > 0));
            const cornerBadge = current
              ? '<span class="map-pin-badge you">TÚ</span>'
              : waiting > 0
              ? `<span class="map-pin-badge wait">${waiting}</span>`
              : loc.id === 'trastero' && state.tutorialStep === 0
              ? '<span class="map-pin-badge warn">!</span>'
              : loc.id === 'trastero' && totalSupplierDebt > 0
              ? '<span class="map-pin-badge warn">€</span>'
              : '';
            const shortName = state.era > 0 && loc.id === 'piso' ? 'La Sede' : loc.name.split(' /')[0];
            return `
              <button
                class="phone-map-pin ${current ? 'current' : waiting > 0 ? 'waiting' : hasAlert ? 'alert' : ''}"
                style="left:${pos.left};top:${pos.top}"
                data-action="travel-loc"
                data-id="${loc.id}"
                title="${current ? (activeTab !== 'sede' ? `Ver ${loc.name} ahora` : 'Ya estás aquí') : `Ir a ${loc.name} (+${travelCost} min${eCost > 0 ? ` · -${eCost}⚡` : ' · gratis'})`}"
              >
                <span class="map-pin-dot">
                  ${loc.icon}
                  ${cornerBadge}
                </span>
                <span class="map-pin-label">${esc(shortName)}</span>
              </button>
            `;
          })
          .join('');

        const streetEnergy = curLocId === 'piso' ? 4 : 2;
        const quickAlertsHtml =
          waitingByLoc.length > 0
            ? waitingByLoc
                .map(({ loc, count }) => {
                  const isHere = loc.id === curLocId;
                  return `
                    <button class="map-quick-alert" data-action="travel-loc" data-id="${loc.id}">
                      <span>👤 ${count} cita${count > 1 ? 's' : ''} en <strong>${esc(loc.name.split(' /')[0])}</strong></span>
                      <span class="tag tag-green" style="font-size:0.62rem">${isHere ? '👁 Ver' : `Ir +${travelCost}m`}</span>
                    </button>
                  `;
                })
                .join('')
            : state.tutorialStep === 0 && curLocId !== 'trastero'
            ? `<button class="map-quick-alert warn" data-action="travel-loc" data-id="trastero">
                 <span>📌 Tuerto te espera en <strong>Proveedores</strong></span>
                 <span class="tag" style="font-size:0.62rem">Ir +${travelCost}m</span>
               </button>`
            : '';

        body.innerHTML = `
          <div class="phone-map-canvas">
            <img class="phone-map-bg" src="assets/scene_mapa.jpg" alt="Mapa de la ciudad" />
            ${mapPins}
          </div>
          <div class="phone-map-footer">
            <div class="phone-map-status">
              <span>${curLoc.icon} Estás en <strong>${esc(curLoc.name.split(' /')[0])}</strong></span>
              <span class="mono-tag">+${travelCost}m · -${streetEnergy}⚡ (Piso 0⚡)</span>
            </div>
            ${quickAlertsHtml || '<div class="phone-map-hint">Toca un marcador en el mapa para desplazarte.</div>'}
          </div>
        `;
      }
    } else if (app === 'dealers') {
      const rows = Object.values(IC.Catalog.STREET_EMPLOYERS)
        .map((emp) => {
          const rel = state.street.employers[emp.id] || { trust: 0, debt: 0, stock: [] };
          const unlocked = state.respect >= emp.minRespect;
          const tier = IC.Catalog.getTrustTierInfo(rel.trust);
          const inAlmacen = state.street.location === 'trastero';
          return `
            <div class="chat-bubble ${unlocked ? 'accepted' : 'expired'}">
              <div class="chat-head">
                <div class="chat-head-with-sprite">
                  ${renderPersonSprite(emp.id, { size: 34, mood: rel.lastMood || 'neutral', name: emp.dealerName })}
                  <div>
                    <div class="chat-sender" style="color:${emp.color}">${esc(emp.dealerName)}</div>
                    <div class="mono-tag">${esc(emp.name.split(' (')[0])}</div>
                  </div>
                </div>
                <span class="tag" style="color:${unlocked ? tier.color : '#fca5a5'};border-color:${unlocked ? tier.color : '#dc2626'}">
                  ${unlocked ? `Conf. ${rel.trust}` : `🔒 ${emp.minRespect} Resp`}
                </span>
              </div>
              ${rel.debt > 0 ? `<div style="font-size:0.72rem;color:#fca5a5">⚠ Le debes ${rel.debt}€</div>` : `<div class="mono-tag">${tier.label} · ${tier.priceModLabel}</div>`}
              ${
                unlocked
                  ? inAlmacen
                    ? `<button class="btn btn-amber btn-sm" data-action="open-dealer" data-id="${emp.id}">🗣 Hablar ahora</button>`
                    : `<button class="btn btn-secondary btn-sm" data-action="travel-loc" data-id="trastero">🚶 Ir al Almacén (+15m)</button>`
                  : ''
              }
            </div>
          `;
        })
        .join('');
      body.innerHTML = rows;
    } else if (app === 'market') {
      const inv = state.street.inventory || [];
      const totalVal = inv.reduce(
        (s, l) => s + l.grams * IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId),
        0
      );
      const stockRows =
        inv.length === 0
          ? '<div class="muted-sm" style="margin:0">No llevas género encima ahora mismo.</div>'
          : inv
              .map((l) => {
                const st = IC.Catalog.WEED_STRAINS[l.strainId];
                const q = IC.Catalog.WEED_QUALITIES[l.qualityId];
                const ppg = IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);
                return `
                  <div class="phone-market-row" style="border-left:3px solid ${q.color}">
                    <div>
                      <strong style="font-size:0.75rem">${esc(st.name)}</strong>
                      <span style="font-size:0.65rem;color:${q.color};margin-left:4px">[${esc(q.short)}]</span>
                    </div>
                    <div class="mono-tag" style="color:#fde68a">${IC.State.formatWeight(l.grams)} · ~${(l.grams * ppg).toLocaleString('es-ES')}€</div>
                  </div>
                `;
              })
              .join('');

      const lineageOrder = ['indica', 'sativa', 'hibrida'];
      const priceGuide = lineageOrder
        .map((linId) => {
          const lin = IC.Catalog.WEED_LINEAGES[linId];
          const envTag = lin.preferredEnv === 'indoor' ? '🏠 Interior' : lin.preferredEnv === 'outdoor' ? '☀️ Exterior' : '⚖️ Interior / Exterior';
          const strainsInLin = Object.values(IC.Catalog.WEED_STRAINS).filter((s) => s.lineage === linId);
          return `
            <div style="font-size:0.68rem;font-weight:800;color:${lin.color};padding:6px 2px 2px;display:flex;justify-content:space-between">
              <span>${lin.icon} ${esc(lin.name)} (${strainsInLin.length})</span>
              <span style="opacity:0.8">${envTag}</span>
            </div>
            ${strainsInLin
              .map(
                (st) => `
                  <div class="phone-price-card" style="padding:5px 7px">
                    <div style="display:flex;justify-content:space-between;align-items:center">
                      <span style="font-weight:800;font-size:0.72rem;color:${st.leafColor}">${esc(st.name)}</span>
                      <span class="mono-tag" style="font-size:0.62rem">${st.prices.mala}/${st.prices.neutra}/${st.prices.buena}/${st.prices.excelente}€</span>
                    </div>
                  </div>
                `
              )
              .join('')}
          `;
        })
        .join('');

      body.innerHTML = `
        <div class="chat-bubble accepted">
          <div class="chat-head">
            <span class="chat-sender">📊 Resumen encima</span>
            <span class="tag tag-green">~${totalVal.toLocaleString('es-ES')}€</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px">${stockRows}</div>
        </div>
        <div class="muted-sm" style="padding:2px 2px 0;font-size:0.68rem">Tarifa de calle (€/g) para no malvender en chats:</div>
        ${priceGuide}
      `;
    } else {
      body.innerHTML = state.log
        .map(
          (entry) => `
          <div class="log-item ${esc(entry.type || 'info')}">
            <span class="log-time">${typeof entry.vMin === 'number' ? `Día ${IC.State.getVirtualDay(entry.vMin)} · ${IC.State.formatVirtualHM(entry.vMin)}` : formatClock(entry.ts)}</span>
            ${esc(entry.text)}
          </div>
        `
        )
        .join('');
    }
  }

  function renderBossSheetCard(state) {
    const eff = IC.State.getEffectiveStats(state);
    const statRowsHtml = Object.values(IC.Catalog.STATS_META)
      .map((st) => {
        const base = state.stats[st.id];
        const effective = eff[st.id];
        const bonus = effective - base;
        const req = IC.Actions.getStatUpgradeCost(state, st.id);
        const canBuy = base < 25 && state.cash >= req.cash && state.respect >= req.minRespect;
        const barPct = Math.min(100, Math.round((effective / 20) * 100));
        return `
          <div class="stat-row" title="${esc(st.desc)}">
            <div class="stat-row-name">${st.icon} ${esc(st.name.split(' /')[0])}</div>
            <div>
              <div class="progress-labels">
                <span class="stat-row-val">${base}${bonus > 0 ? `<small style="color:#4ade80">+${bonus}</small>` : ''}</span>
                <span>${req.cash.toLocaleString('es-ES')}€${req.minRespect > 0 ? ` · R≥${req.minRespect}` : ''}</span>
              </div>
              <div class="progress-bar" style="height:5px"><div class="progress-fill" style="width:${barPct}%"></div></div>
            </div>
            <button class="btn btn-amber btn-sm" data-action="upgrade-stat" data-id="${st.id}" ${canBuy ? '' : 'disabled'}>+1</button>
          </div>
        `;
      })
      .join('');

    return `
      <div class="card">
        <div class="boss-sheet-card">
          <div class="boss-sheet-portrait">
            <img src="assets/portrait_boss.jpg" alt="El Jefe" />
            <div class="boss-sheet-rank">${esc(IC.State.getPlayerRank(state.respect))}</div>
          </div>
          <div class="stat-rows">${statRowsHtml}</div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // PESTAÑA 1 (ERA 0): PIZARRA-MAPA EN TU PISO + PROVEEDORES CON SPRITES + ENCUENTROS
  // =========================================================================
  function renderPlantChamberVisual(state, envId, batch, vCurr) {
    const isIndoor = envId === 'indoor';
    const potsLvl = IC.Actions.getGrowEquipTier(state, 'pots').lvl;
    const lightsLvl = IC.Actions.getGrowEquipTier(state, 'lights').lvl;
    const soilLvl = IC.Actions.getGrowEquipTier(state, 'soil').lvl;
    const canLvl = IC.Actions.getGrowEquipTier(state, 'wateringCan').lvl;
    const dryInfo = IC.Actions.getGrowDryingUpgrade(state, envId);
    const st = batch ? IC.Catalog.WEED_STRAINS[batch.strainId] || IC.Catalog.WEED_STRAINS.og_kush : null;
    const budColor = st ? st.leafColor : '#4ade80';
    const lineage = st ? st.lineage : 'hibrida';

    const durV = batch ? Math.max(1, batch.durationVMins || 2880) : 1;
    const pct = batch
      ? batch.status === 'growing'
        ? IC.State.clamp(Math.round(((batch.progressV || 0) / durV) * 100), 0, 100)
        : 100
      : 0;
    const hyd = batch ? IC.State.clamp(Math.round(batch.hydration || 0), 0, 100) : 100;
    const isDry = batch && batch.status === 'growing' && hyd < 30;
    const disId = batch ? batch.diseaseId : null;

    const phase = IC.State.getDayPhase(vCurr);
    const lightGlow = lightsLvl >= 3 ? '#c084fc' : lightsLvl === 2 ? '#a855f7' : '#f59e0b';
    const backdropSvg = isIndoor
      ? `
        <rect width="380" height="310" fill="#131216"/>
        <polygon points="0,0 56,36 56,262 0,310" fill="#1f1e26" stroke="#2f2e3a" stroke-width="1.5"/>
        <polygon points="380,0 324,36 324,262 380,310" fill="#1f1e26" stroke="#2f2e3a" stroke-width="1.5"/>
        <rect x="56" y="36" width="268" height="226" fill="#18171f" stroke="#2c2b36" stroke-width="1.5"/>
        <polygon points="0,310 56,262 324,262 380,310" fill="#100f14"/>
        <polygon points="118,46 262,46 318,262 62,262" fill="${lightGlow}" opacity="${lightsLvl >= 2 ? '0.14' : '0.09'}"/>
        <line x1="138" y1="0" x2="138" y2="36" stroke="#52525b" stroke-width="2"/>
        <line x1="242" y1="0" x2="242" y2="36" stroke="#52525b" stroke-width="2"/>
        <rect x="112" y="34" width="156" height="14" rx="4" fill="#27272a" stroke="#09090b" stroke-width="2"/>
        <rect x="122" y="44" width="136" height="5" rx="2" fill="${lightGlow}"/>
        <circle cx="88" cy="68" r="14" fill="#0f0f13" stroke="#3f3f46" stroke-width="2"/>
        <circle cx="88" cy="68" r="6" fill="#27272a"/>
        ${
          dryInfo.lvl >= 1
            ? `<rect x="272" y="198" width="46" height="60" rx="5" fill="#23232b" stroke="${dryInfo.lvl >= 2 ? '#facc15' : '#60a5fa'}" stroke-width="1.8"/>
               <rect x="278" y="206" width="34" height="20" rx="2" fill="#0f172a"/>
               <circle cx="295" cy="242" r="9" fill="#18181b" stroke="#52525b" stroke-width="1.5"/>
               <text x="295" y="219" text-anchor="middle" font-size="9" fill="#93c5fd">${dryInfo.lvl >= 2 ? 'CURA' : 'SECA'}</text>`
            : ''
        }
      `
      : `
        <rect width="380" height="310" fill="${phase.id === 'noche' || phase.id === 'madrugada' ? '#0e1726' : '#1b2b26'}"/>
        <circle cx="310" cy="54" r="22" fill="${phase.id === 'noche' || phase.id === 'madrugada' ? '#e2e8f0' : '#facc15'}" opacity="0.75"/>
        <path d="M 0 218 Q 95 190 190 212 Q 290 192 380 215 L 380 310 L 0 310 Z" fill="#141e17"/>
        <path d="M 0 245 Q 190 232 380 248 L 380 310 L 0 310 Z" fill="#1f1914"/>
        ${
          soilLvl >= 3
            ? `<path d="M 28 248 L 48 64 L 190 26 L 332 64 L 352 248" fill="rgba(186,230,253,0.06)" stroke="rgba(186,230,253,0.35)" stroke-width="2.2"/>`
            : soilLvl === 2
            ? `<path d="M 16 32 Q 190 58 364 32" fill="none" stroke="#4d7c0f" stroke-width="5" stroke-dasharray="10 6" opacity="0.7"/>`
            : ''
        }
        ${
          dryInfo.lvl >= 1
            ? `<line x1="42" y1="84" x2="42" y2="250" stroke="#5c4028" stroke-width="5"/>
               <line x1="338" y1="84" x2="338" y2="250" stroke="#5c4028" stroke-width="5"/>
               <path d="M 42 96 Q 190 118 338 96" fill="none" stroke="#d4a373" stroke-width="2.6"/>`
            : ''
        }
      `;

    const potFill = potsLvl >= 3 ? '#1e3a5f' : potsLvl === 2 ? '#27272a' : '#7c3f23';
    const potStroke = potsLvl >= 3 ? '#38bdf8' : potsLvl === 2 ? '#52525b' : '#431f0f';
    const soilColor = isDry ? '#6b533b' : '#2e2015';
    const potSvg = isIndoor
      ? `
        <path d="M 136 226 L 244 226 L 232 288 L 148 288 Z" fill="${potFill}" stroke="${potStroke}" stroke-width="2.5"/>
        <ellipse cx="190" cy="226" rx="54" ry="11" fill="${soilColor}" stroke="${potStroke}" stroke-width="2"/>
        ${potsLvl >= 3 ? '<rect x="168" y="250" width="44" height="12" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="1"/><text x="190" y="259" text-anchor="middle" font-size="7" fill="#38bdf8">HIDRO</text>' : ''}
      `
      : `
        <ellipse cx="190" cy="252" rx="68" ry="16" fill="${soilColor}" stroke="#3b2a1a" stroke-width="2"/>
        <ellipse cx="190" cy="250" rx="52" ry="10" fill="${isDry ? '#7c6248' : '#24180f'}"/>
      `;

    const baseY = isIndoor ? 226 : 248;
    const leafMain = disId === 'carencia' ? '#ca8a04' : isDry ? '#65a30d' : '#22c55e';
    const leafDark = disId === 'carencia' ? '#854d0e' : '#15803d';
    const droop = isDry ? 10 : 0;

    let plantSvg = '';
    if (!batch) {
      plantSvg = `<text x="190" y="${baseY - 26}" text-anchor="middle" font-size="11" fill="#94a3b8" opacity="0.75">Maceta lista · Elige una semilla</text>`;
    } else if (batch.status === 'drying' || batch.status === 'ready_bag') {
      const hangY = isIndoor ? 104 : 108;
      const readyGlow = batch.status === 'ready_bag' ? 'filter:drop-shadow(0 0 8px #4ade80)' : '';
      plantSvg = `
        <path d="M 78 ${hangY} Q 190 ${hangY + 14} 302 ${hangY}" fill="none" stroke="${isIndoor ? '#94a3b8' : '#d4a373'}" stroke-width="2.5"/>
        ${[122, 168, 212, 258]
          .map(
            (bx, idx) => `
            <g style="${readyGlow}">
              <line x1="${bx}" y1="${hangY + (idx === 1 || idx === 2 ? 7 : 4)}" x2="${bx}" y2="${hangY + 58}" stroke="#5c4b2c" stroke-width="3"/>
              <ellipse cx="${bx}" cy="${hangY + 42}" rx="12" ry="18" fill="${budColor}" stroke="#09090b" stroke-width="1.6"/>
              <ellipse cx="${bx - 7}" cy="${hangY + 56}" rx="9" ry="12" fill="${leafDark}" stroke="#09090b" stroke-width="1.4"/>
              <ellipse cx="${bx + 7}" cy="${hangY + 56}" rx="9" ry="12" fill="${budColor}" stroke="#09090b" stroke-width="1.4"/>
            </g>`
          )
          .join('')}
        <text x="190" y="210" text-anchor="middle" font-size="11" fill="${batch.status === 'ready_bag' ? '#4ade80' : '#fde68a'}" font-weight="700">
          ${batch.status === 'ready_bag' ? '✨ ¡Cogollos curados y listos!' : `${dryInfo.current.icon} Secando boca abajo...`}
        </text>
      `;
    } else {
      const stretch = lineage === 'sativa' ? 1.18 : lineage === 'indica' ? 0.88 : 1.0;
      if (pct < 20) {
        plantSvg = `
          <path d="M 190 ${baseY} Q 189 ${baseY - 18} 190 ${baseY - 28}" fill="none" stroke="#4ade80" stroke-width="3.5" stroke-linecap="round"/>
          <ellipse cx="180" cy="${baseY - 28 + droop * 0.3}" rx="10" ry="5" transform="rotate(-22 180 ${baseY - 28})" fill="${leafMain}" stroke="#09090b" stroke-width="1.3"/>
          <ellipse cx="200" cy="${baseY - 28 + droop * 0.3}" rx="10" ry="5" transform="rotate(22 200 ${baseY - 28})" fill="${leafMain}" stroke="#09090b" stroke-width="1.3"/>
        `;
      } else if (pct < 40) {
        const h = Math.round(62 * stretch);
        plantSvg = `
          <path d="M 190 ${baseY} Q 188 ${baseY - h * 0.5} 190 ${baseY - h}" fill="none" stroke="${leafDark}" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M 190 ${baseY - h * 0.55} Q 162 ${baseY - h * 0.7 + droop} 148 ${baseY - h * 0.5 + droop} Q 168 ${baseY - h * 0.45 + droop} 190 ${baseY - h * 0.55}" fill="${leafMain}" stroke="#09090b" stroke-width="1.4"/>
          <path d="M 190 ${baseY - h * 0.55} Q 218 ${baseY - h * 0.7 + droop} 232 ${baseY - h * 0.5 + droop} Q 212 ${baseY - h * 0.45 + droop} 190 ${baseY - h * 0.55}" fill="${leafMain}" stroke="#09090b" stroke-width="1.4"/>
          <path d="M 190 ${baseY - h} Q 172 ${baseY - h - 18} 164 ${baseY - h - 4} Q 178 ${baseY - h} 190 ${baseY - h}" fill="${leafMain}" stroke="#09090b" stroke-width="1.3"/>
          <path d="M 190 ${baseY - h} Q 208 ${baseY - h - 18} 216 ${baseY - h - 4} Q 202 ${baseY - h} 190 ${baseY - h}" fill="${leafMain}" stroke="#09090b" stroke-width="1.3"/>
          <ellipse cx="190" cy="${baseY - h - 10}" rx="5" ry="12" fill="${leafMain}" stroke="#09090b" stroke-width="1.3"/>
        `;
      } else {
        const stageScale = pct < 65 ? 0.78 : pct < 88 ? 0.94 : 1.04;
        const h = Math.round(128 * stretch * stageScale);
        const topY = baseY - h;
        const showBuds = pct >= 65;
        const budSize = pct >= 88 ? 1.15 : 0.8;
        const trimmed = !!batch.trimmed;

        plantSvg = `
          <path d="M 190 ${baseY} Q 188 ${baseY - h * 0.5} 190 ${topY}" fill="none" stroke="${leafDark}" stroke-width="6.5" stroke-linecap="round"/>
          <path d="M 190 ${baseY - h * 0.35} Q 155 ${baseY - h * 0.46} 134 ${baseY - h * 0.52 + droop}" fill="none" stroke="${leafDark}" stroke-width="4" stroke-linecap="round"/>
          <path d="M 190 ${baseY - h * 0.35} Q 225 ${baseY - h * 0.46} 246 ${baseY - h * 0.52 + droop}" fill="none" stroke="${leafDark}" stroke-width="4" stroke-linecap="round"/>
          <path d="M 190 ${baseY - h * 0.65} Q 160 ${baseY - h * 0.78} 142 ${baseY - h * 0.82 + droop}" fill="none" stroke="${leafDark}" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M 190 ${baseY - h * 0.65} Q 220 ${baseY - h * 0.78} 238 ${baseY - h * 0.82 + droop}" fill="none" stroke="${leafDark}" stroke-width="3.4" stroke-linecap="round"/>
          <g fill="${leafMain}" stroke="#09090b" stroke-width="1.5">
            <path d="M 190 ${baseY - h * 0.25} Q 145 ${baseY - h * 0.35 + droop} 122 ${baseY - h * 0.2 + droop} Q 152 ${baseY - h * 0.14 + droop} 190 ${baseY - h * 0.25} Z"/>
            <path d="M 190 ${baseY - h * 0.25} Q 235 ${baseY - h * 0.35 + droop} 258 ${baseY - h * 0.2 + droop} Q 228 ${baseY - h * 0.14 + droop} 190 ${baseY - h * 0.25} Z"/>
            <path d="M 190 ${baseY - h * 0.5} Q 138 ${baseY - h * 0.65 + droop} 112 ${baseY - h * 0.52 + droop} Q 148 ${baseY - h * 0.4 + droop} 190 ${baseY - h * 0.5} Z"/>
            <path d="M 190 ${baseY - h * 0.5} Q 242 ${baseY - h * 0.65 + droop} 268 ${baseY - h * 0.52 + droop} Q 232 ${baseY - h * 0.4 + droop} 190 ${baseY - h * 0.5} Z"/>
            <path d="M 190 ${baseY - h * 0.75} Q 146 ${baseY - h * 0.92 + droop} 126 ${baseY - h * 0.8 + droop} Q 156 ${baseY - h * 0.68 + droop} 190 ${baseY - h * 0.75} Z"/>
            <path d="M 190 ${baseY - h * 0.75} Q 234 ${baseY - h * 0.92 + droop} 254 ${baseY - h * 0.8 + droop} Q 224 ${baseY - h * 0.68 + droop} 190 ${baseY - h * 0.75} Z"/>
            <path d="M 190 ${topY + 14} Q 170 ${topY - 12} 162 ${topY + 6} Q 176 ${topY + 14} 190 ${topY + 14} Z"/>
            <path d="M 190 ${topY + 14} Q 210 ${topY - 12} 218 ${topY + 6} Q 204 ${topY + 14} 190 ${topY + 14} Z"/>
          </g>
          ${
            showBuds && !trimmed && batch.status !== 'ready_harvest'
              ? `
                <g fill="${budColor}" stroke="#09090b" stroke-width="1.4">
                  <ellipse cx="190" cy="${topY + 4}" rx="${11 * budSize}" ry="${18 * budSize}"/>
                  <ellipse cx="144" cy="${baseY - h * 0.82}" rx="${9 * budSize}" ry="${13 * budSize}"/>
                  <ellipse cx="236" cy="${baseY - h * 0.82}" rx="${9 * budSize}" ry="${13 * budSize}"/>
                  <ellipse cx="136" cy="${baseY - h * 0.52}" rx="${9 * budSize}" ry="${12 * budSize}"/>
                  <ellipse cx="244" cy="${baseY - h * 0.52}" rx="${9 * budSize}" ry="${12 * budSize}"/>
                </g>
              `
              : ''
          }
          ${
            disId === 'arana_roja'
              ? `<g stroke="rgba(254,202,202,0.75)" stroke-width="1.2" fill="none">
                   <path d="M 140 ${baseY - h * 0.55} Q 165 ${baseY - h * 0.45} 188 ${baseY - h * 0.6}"/>
                   <path d="M 192 ${baseY - h * 0.75} Q 218 ${baseY - h * 0.65} 240 ${baseY - h * 0.8}"/>
                   <circle cx="164" cy="${baseY - h * 0.52}" r="3" fill="#ef4444"/><circle cx="220" cy="${baseY - h * 0.72}" r="3" fill="#ef4444"/>
                 </g>`
              : disId === 'oidio'
              ? `<g fill="rgba(241,245,249,0.75)">
                   <circle cx="152" cy="${baseY - h * 0.52}" r="5"/><circle cx="228" cy="${baseY - h * 0.54}" r="6"/>
                   <circle cx="190" cy="${topY + 12}" r="5"/><circle cx="164" cy="${baseY - h * 0.78}" r="4.5"/>
                 </g>`
              : ''
          }
        `;
      }
    }

    let snipOverlayHtml = '';
    if (batch && batch.status === 'ready_harvest' && !batch.trimmed) {
      const totalBuds = batch.totalBuds || 7;
      const snipped = Array.isArray(batch.snippedBuds) ? batch.snippedBuds : [];
      const budCoords = [
        { left: '50%', top: '26%', label: 'Cola central' },
        { left: '38%', top: '36%', label: 'Rama alta izq.' },
        { left: '62%', top: '36%', label: 'Rama alta der.' },
        { left: '33%', top: '50%', label: 'Rama media izq.' },
        { left: '67%', top: '50%', label: 'Rama media der.' },
        { left: '42%', top: '61%', label: 'Cogollo bajo izq.' },
        { left: '58%', top: '61%', label: 'Cogollo bajo der.' },
      ].slice(0, totalBuds);

      snipOverlayHtml = `
        <div class="grow-minigame-banner">✂️ Haz clic en cada cogollo para cortarlo (${snipped.length}/${totalBuds})</div>
        ${budCoords
          .map((pos, idx) => {
            if (snipped.includes(idx)) return '';
            return `
              <button
                class="snip-bud-btn"
                style="left:${pos.left};top:${pos.top};--bud-col:${budColor}"
                data-action="snip-bud"
                data-id="${envId}"
                data-bud="${idx}"
                title="✂️ Cortar ${pos.label}"
              >
                <span class="snip-bud-core">🌸</span>
              </button>
            `;
          })
          .join('')}
      `;
    }

    let waterCanHtml = '';
    if (batch && batch.status === 'growing') {
      const canColor = canLvl >= 3 ? '#38bdf8' : canLvl === 2 ? '#22c55e' : '#eab308';
      const needsW = hyd < 82;
      waterCanHtml = `
        <div class="grow-water-stream hidden" id="grow-water-stream">
          <span>💧</span><span>💧</span><span>💧</span><span>💧</span>
        </div>
        <div class="grow-pour-ring hidden" id="grow-pour-ring">
          <div class="grow-pour-fill" id="grow-pour-fill" style="width:0%"></div>
        </div>
        <div
          class="grow-watering-can ${needsW ? 'ready' : 'full'}"
          id="grow-watering-can"
          data-grow-env="${envId}"
          data-needs-water="${needsW ? '1' : '0'}"
          title="${needsW ? 'Arrastra esta regadera sobre la planta para regarla' : 'La tierra ya está húmeda'}"
        >
          <svg viewBox="0 0 64 48" width="58" height="44" aria-hidden="true">
            <path d="M 18 18 L 6 10 L 4 15 L 18 26 Z" fill="${canColor}" stroke="#09090b" stroke-width="2"/>
            <ellipse cx="4" cy="12" rx="3" ry="5" fill="#94a3b8" stroke="#09090b" stroke-width="1.5"/>
            <rect x="18" y="16" width="28" height="24" rx="5" fill="${canColor}" stroke="#09090b" stroke-width="2.2"/>
            <path d="M 46 20 Q 58 20 58 30 Q 58 38 46 38" fill="none" stroke="${canColor}" stroke-width="4" stroke-linecap="round"/>
            <ellipse cx="32" cy="17" rx="10" ry="3.5" fill="#0f172a"/>
          </svg>
          <span class="grow-can-hint">${needsW ? '💧 Arrastra sobre la planta' : '💧 Tierra húmeda'}</span>
        </div>
      `;
    }

    return `
      <div class="grow-chamber" id="grow-chamber" data-grow-env="${envId}">
        <svg class="grow-chamber-svg" viewBox="0 0 380 310" preserveAspectRatio="xMidYMid meet">
          ${backdropSvg}
          ${batch && (batch.status === 'drying' || batch.status === 'ready_bag') ? '' : potSvg}
          ${plantSvg}
        </svg>
        <div class="grow-plant-dropzone" id="grow-plant-dropzone"></div>
        ${snipOverlayHtml}
        ${waterCanHtml}
      </div>
    `;
  }

  function renderGrowRoomStage(state, ts, envId) {
    const vCurr = Math.floor(state.worldMinutes || 570);
    const grow = state.grow || { indoor: null, outdoor: null, seeds: {}, supplies: {}, upgrades: {} };
    const seedsMap = grow.seeds || {};
    const suppliesMap = grow.supplies || {};
    const env = IC.Catalog.GROW_ENVIRONMENTS[envId] || IC.Catalog.GROW_ENVIRONMENTS.indoor;
    const batch = grow[envId];
    const hasIndoor = IC.Actions.getGrowEquipTier(state, 'lights').lvl >= 1 || !!grow.indoor;
    const hasOutdoor = IC.Actions.getGrowEquipTier(state, 'soil').lvl >= 1 || !!grow.outdoor;
    const isAtShop = state.era >= 1 || state.street.location === 'growshop';
    const goShopMins = IC.Actions.getTravelCostMins(state);
    const goShopEn = IC.Actions.getTravelEnergyCost(state, 'growshop');
    const dryInfo = IC.Actions.getGrowDryingUpgrade(state, envId);
    const stages = IC.Catalog.GROW_STAGES || [];

    const selId = envId === 'indoor' ? selectedGrowIndoorStrain : selectedGrowOutdoorStrain;
    const validSel = IC.Catalog.WEED_STRAINS[selId] ? selId : envId === 'indoor' ? 'northern_lights' : 'colombian_gold';
    const selFert = envId === 'indoor' ? selectedGrowIndoorFert : selectedGrowOutdoorFert;
    const validFert = selFert && IC.Catalog.GROW_FERTILIZERS[selFert] && (suppliesMap[selFert] || 0) > 0 ? selFert : '';

    let controlsHtml = '';
    if (!batch) {
      const missingGear = IC.Actions.getMissingGrowGear(state, envId);
      if (missingGear.length > 0) {
        const reqIds = envId === 'indoor' ? ['lights', 'pots', 'wateringCan'] : ['soil', 'wateringCan'];
        const checklist = reqIds
          .map((eqId) => {
            const info = IC.Actions.getGrowEquipTier(state, eqId);
            const okEq = info.lvl >= 1;
            const t1 = info.def.tiers[1];
            return `<div style="font-size:0.76rem;color:${okEq ? '#4ade80' : '#fca5a5'}">${okEq ? '✅' : '❌'} ${info.def.icon} ${esc(t1.name)} ${okEq ? '' : `(${t1.cost}€)`}</div>`;
          })
          .join('');
        controlsHtml = `
          <div class="grow-ctrl-block">
            <h4 class="card-title" style="margin-bottom:6px">Falta equipo para plantar</h4>
            <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px">${checklist}</div>
            ${
              isAtShop
                ? `<button class="btn btn-amber btn-sm" style="width:100%" data-action="open-growshop" data-tab="equip">🏪 Comprar equipo en Grow Shop</button>`
                : `<button class="btn btn-amber btn-sm" style="width:100%" data-action="travel-loc" data-id="growshop">🚶 Ir al 🏪 Grow Shop (+${goShopMins}m${goShopEn > 0 ? ` · -${goShopEn}⚡` : ''})</button>`
            }
          </div>
        `;
      } else {
        const prev = IC.Actions.computeGrowPreview(state, envId, validSel, validFert);
        const fertOptions = Object.values(IC.Catalog.GROW_FERTILIZERS)
          .map((f) => {
            const cnt = suppliesMap[f.id] || 0;
            return `<option value="${f.id}" ${validFert === f.id ? 'selected' : ''} ${cnt <= 0 ? 'disabled' : ''}>${f.short} (${cnt} disp.)</option>`;
          })
          .join('');
        controlsHtml = `
          <div class="grow-ctrl-block">
            <h4 class="card-title" style="margin-bottom:8px">🌱 Plantar nueva semilla</h4>
            <label class="muted-sm" style="display:block;margin-bottom:3px">Variedad (25 tipos · 3 linajes):</label>
            <select class="select-dark" id="select-grow-${envId}" style="width:100%;margin-bottom:8px">
              ${renderStrainOptgroups(validSel, null, seedsMap)}
            </select>
            <label class="muted-sm" style="display:block;margin-bottom:3px">Fertilizante opcional (🔴/🔵/🟢):</label>
            <select class="select-dark" id="select-grow-fert-${envId}" style="width:100%;margin-bottom:8px">
              <option value="">Sin fertilizante (normal)</option>
              ${fertOptions}
            </select>
            <div style="font-size:0.74rem;color:${prev.match.color};margin-bottom:8px;line-height:1.35">${esc(prev.match.label)}</div>
            <div class="inline-pair" style="justify-content:space-between;margin-bottom:10px">
              <span class="mono-tag">Cosecha ~${prev.grams}g</span>
              <span class="mono-tag">🗓 ${formatVirtualDuration(prev.durationVMins)}</span>
              <span class="mono-tag">+${prev.heatGain}% 🚨</span>
            </div>
            ${
              prev.seedsOwned > 0
                ? `<button class="btn btn-green" style="width:100%" data-action="start-grow" data-id="${envId}">🌱 Plantar 1 semilla (tienes ${prev.seedsOwned})</button>`
                : isAtShop
                ? `<button class="btn btn-amber" style="width:100%" data-action="buy-grow-seed" data-id="${validSel}" data-qty="1">🏪 Comprar semilla (${prev.seedPrice}€)</button>`
                : `<button class="btn btn-amber" style="width:100%" data-action="travel-loc" data-id="growshop">🚶 Ir al 🏪 Grow Shop a comprar semillas</button>`
            }
          </div>
        `;
      }
    } else {
      const bSt = IC.Catalog.WEED_STRAINS[batch.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
      const bLin = IC.Catalog.WEED_LINEAGES[bSt.lineage] || IC.Catalog.WEED_LINEAGES.hibrida;
      const evalQ = IC.Actions.computeGrowExpectedQuality(state, batch, false);
      const qPrev = IC.Catalog.WEED_QUALITIES[evalQ.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;

      if (batch.status === 'growing') {
        const durV = Math.max(1, batch.durationVMins || 2880);
        const progV = IC.State.clamp(batch.progressV || 0, 0, durV);
        const pct = IC.State.clamp(Math.round((progV / durV) * 100), 0, 100);
        const remV = Math.max(0, (batch.endsAtV || vCurr + (durV - progV)) - vCurr);
        const stage = getGrowStageInfo(pct);
        const hyd = IC.State.clamp(Math.round(batch.hydration || 0), 0, 100);
        const care = IC.State.clamp(Math.round(batch.careScore || 70), 0, 100);
        const hydColor = hyd <= 22 ? '#ef4444' : hyd <= 45 ? '#f59e0b' : '#38bdf8';

        const disDef = batch.diseaseId ? IC.Catalog.GROW_DISEASES[batch.diseaseId] : null;
        const remDef = disDef ? IC.Catalog.GROW_REMEDIES[disDef.remedyId] : null;
        const hasRem = remDef && (suppliesMap[remDef.id] || 0) > 0;
        const appliedFert = batch.fertilizerId ? IC.Catalog.GROW_FERTILIZERS[batch.fertilizerId] : null;
        const availFerts = Object.values(IC.Catalog.GROW_FERTILIZERS).filter((f) => (suppliesMap[f.id] || 0) > 0);

        const phaseDots = stages
          .map((sg) => {
            const reached = pct >= sg.minPct;
            const isCur = sg.id === stage.id;
            return `<span class="grow-stage-pip ${isCur ? 'current' : reached ? 'done' : ''}" title="${esc(sg.name)}">${sg.icon}</span>`;
          })
          .join('');

        controlsHtml = `
          <div class="grow-ctrl-block">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
              <strong style="font-size:0.95rem;color:${bSt.leafColor}">${esc(bSt.name)}</strong>
              <span class="tag" style="color:${bLin.color};border-color:${bLin.color}">${bLin.icon} ${esc(bLin.name)}</span>
            </div>
            <div class="grow-stages-row" style="margin-bottom:6px">
              <div class="grow-stage-pips">${phaseDots}</div>
              <span style="font-size:0.72rem;font-weight:700">${stage.icon} ${esc(stage.name)}</span>
            </div>
            <div class="progress-wrap">
              <div class="progress-labels">
                <span>Maduración (~${batch.grams}g · ${pct}%)</span>
                <span data-vcountdown="${vCurr + remV}">${formatVirtualDuration(remV)}</span>
              </div>
              <div class="progress-bar"><div class="progress-fill green" data-vgrow-fill="${envId}" style="width:${pct}%"></div></div>
            </div>
            <div style="margin-top:10px">
              <div style="display:flex;justify-content:space-between;font-size:0.72rem;margin-bottom:3px">
                <span style="color:${hydColor};font-weight:700">💧 Humedad: ${hyd}%</span>
                <span>⭐ Cuidado: <strong>${care}%</strong></span>
              </div>
              <div class="progress-bar" style="height:6px"><div class="progress-fill" style="width:${hyd}%;background:${hydColor}"></div></div>
              <div class="muted-sm" style="margin:5px 0 0;font-size:0.69rem">
                ${hyd < 82 ? '💧 Arrastra la <strong>regadera</strong> sobre la planta a la izquierda para regarla.' : '✓ La tierra está bien húmeda por ahora.'}
              </div>
            </div>
            <div style="margin-top:8px;font-size:0.74rem">
              Calidad estimada tras secar: <strong style="color:${qPrev.color}">${qPrev.stars} ${esc(qPrev.name)}</strong>
            </div>
            ${
              appliedFert
                ? `<div style="font-size:0.71rem;color:${appliedFert.color};margin-top:6px">Fertilizante: <strong>${esc(appliedFert.name)}</strong></div>`
                : availFerts.length > 0
                ? `<div style="margin-top:8px">
                     <div class="muted-sm" style="margin:0 0 4px;font-size:0.68rem">Aplicar fertilizante (máx. 1):</div>
                     <div class="inline-pair" style="gap:5px">
                       ${availFerts
                         .map(
                           (f) =>
                             `<button class="gta-pill-btn" style="border-color:${f.color};color:${f.color}" data-action="apply-fert" data-id="${envId}" data-fert="${f.id}">${f.icon} ${f.id === 'fert_red' ? 'Rojo' : f.id === 'fert_blue' ? 'Azul' : 'Verde'} (${suppliesMap[f.id]})</button>`
                         )
                         .join('')}
                     </div>
                   </div>`
                : ''
            }
            ${
              disDef
                ? `<div class="grow-disease-alert" style="margin-top:10px">
                     <div style="font-size:0.73rem;color:#fecaca"><strong>${disDef.icon} ¡${esc(disDef.name)}!</strong> ${esc(disDef.desc)}</div>
                     ${
                       hasRem
                         ? `<button class="btn btn-green btn-sm" style="width:100%;margin-top:6px" data-action="treat-plant" data-id="${envId}">🩺 Curar con ${remDef.icon} ${esc(remDef.name)} (${suppliesMap[remDef.id]})</button>`
                         : isAtShop
                         ? `<button class="btn btn-danger btn-sm" style="width:100%;margin-top:6px" data-action="open-growshop" data-tab="supplies">🏪 Comprar ${remDef.icon} ${esc(remDef.name)} (${remDef.cost}€)</button>`
                         : `<button class="btn btn-danger btn-sm" style="width:100%;margin-top:6px" data-action="travel-loc" data-id="growshop">🚶 Ir al Grow Shop a por ${remDef.icon} ${esc(remDef.name)}</button>`
                     }
                   </div>`
                : ''
            }
          </div>
        `;
      } else if (batch.status === 'ready_harvest') {
        const snipped = Array.isArray(batch.snippedBuds) ? batch.snippedBuds.length : 0;
        const totalB = batch.totalBuds || 7;
        const trimmed = !!batch.trimmed;
        const wetQ = IC.Actions.computeGrowExpectedQuality(state, batch, true);
        const qWet = IC.Catalog.WEED_QUALITIES[wetQ.qualityId] || IC.Catalog.WEED_QUALITIES.mala;
        const dryHrs = Math.round((dryInfo.current.dryVMins || 720) / 60);
        const cutVerb = envId === 'outdoor' ? 'Colgar en' : 'Meter en';

        controlsHtml = `
          <div class="grow-ctrl-block">
            <h4 class="card-title" style="color:#facc15;margin-bottom:6px">✂️ ${esc(bSt.name)} — ¡Lista para cortar!</h4>
            ${
              !trimmed
                ? `<p class="card-desc">Usa las tijeras haciendo <strong>clic en los ${totalB} cogollos</strong> de la planta a la izquierda para recortarlos a mano (<strong>+5% Cuidado</strong> extra).</p>
                   <div class="progress-wrap" style="margin-bottom:8px">
                     <div class="progress-labels">
                       <span>Cogollos recortados</span>
                       <strong>${snipped} / ${totalB}</strong>
                     </div>
                     <div class="progress-bar"><div class="progress-fill" style="width:${Math.round((snipped / totalB) * 100)}%"></div></div>
                   </div>`
                : `<p class="card-desc" style="color:#86efac">✓ ¡Todos los cogollos cortados! Ahora sécalos para potenciar la calidad hasta <strong style="color:${qPrev.color}">${qPrev.stars} ${esc(qPrev.name)}</strong>.</p>
                   <div class="btn-row" style="flex-direction:column;gap:7px">
                     <button class="btn btn-amber" style="width:100%" data-action="cut-dry-plant" data-id="${envId}">
                       ${dryInfo.current.icon} ${cutVerb} ${esc(dryInfo.current.name)} (${dryHrs}h)
                     </button>
                     <button class="btn btn-ghost btn-sm" style="width:100%" data-action="cut-wet-plant" data-id="${envId}">
                       ⚡ Embolsar húmeda ya (baja a ${qWet.stars} ${esc(qWet.name)})
                     </button>
                   </div>`
            }
          </div>
        `;
      } else if (batch.status === 'drying') {
        const dStart = batch.dryStartV || vCurr;
        const dEnd = batch.dryEndV || vCurr + 600;
        const dPct = IC.State.clamp(Math.round(((vCurr - dStart) / Math.max(1, dEnd - dStart)) * 100), 0, 100);
        controlsHtml = `
          <div class="grow-ctrl-block">
            <h4 class="card-title" style="color:#f59e0b;margin-bottom:6px">${evalQ.dryDef.icon} Secando ${esc(bSt.name)}</h4>
            <div class="progress-wrap" style="margin-bottom:8px">
              <div class="progress-labels">
                <span>${esc(evalQ.dryDef.name)} (${dPct}%)</span>
                <span data-vcountdown="${dEnd}">${formatVirtualDuration(dEnd - vCurr)}</span>
              </div>
              <div class="progress-bar"><div class="progress-fill" data-vprogress-start="${dStart}" data-vprogress-end="${dEnd}" style="width:${dPct}%"></div></div>
            </div>
            <div class="muted-sm">Calidad esperada al terminar: <strong style="color:${qPrev.color}">${qPrev.stars} ${esc(qPrev.name)}</strong> (~${batch.grams}g).</div>
          </div>
        `;
      } else if (batch.status === 'ready_bag') {
        controlsHtml = `
          <div class="grow-ctrl-block">
            <h4 class="card-title" style="color:#4ade80;margin-bottom:6px">📦 ¡${esc(bSt.name)} curada y lista!</h4>
            <p class="card-desc">Cuidado final: <strong>${Math.round(batch.careScore || 70)}%</strong> · Calidad estimada: <strong style="color:${qPrev.color}">${qPrev.stars} ${esc(qPrev.name)}</strong> (~${batch.grams}g).</p>
            <button class="btn btn-green" style="width:100%" data-action="collect-grow" data-id="${envId}">📦 Recoger cosecha a la Mochila</button>
          </div>
        `;
      }
    }

    const eqSummary = [
      IC.Actions.getGrowEquipTier(state, 'wateringCan'),
      IC.Actions.getGrowEquipTier(state, 'pots'),
      IC.Actions.getGrowEquipTier(state, envId === 'indoor' ? 'lights' : 'soil'),
    ]
      .map((e) => `<span class="tag" style="font-size:0.64rem">${e.def.icon} ${esc(e.current.name)}</span>`)
      .join('');

    return `
      <div class="grow-room-shell">
        <div class="grow-room-topbar">
          <div class="inline-pair" style="gap:6px">
            <button class="btn btn-secondary btn-sm" data-action="close-grow-room">◀ Volver a ${state.era === 0 ? 'Tu Piso' : 'La Sede'}</button>
            ${hasIndoor ? `<button class="gta-pill-btn ${envId === 'indoor' ? 'active' : ''}" data-action="open-grow-room" data-id="indoor">🏠 Armario Interior</button>` : ''}
            ${hasOutdoor ? `<button class="gta-pill-btn ${envId === 'outdoor' ? 'active' : ''}" data-action="open-grow-room" data-id="outdoor">☀️ Parcela Exterior</button>` : ''}
          </div>
          <div class="inline-pair" style="gap:6px">
            ${
              isAtShop
                ? `<button class="btn btn-amber btn-sm" data-action="open-growshop" data-tab="supplies">🏪 Grow Shop</button>`
                : `<button class="btn btn-amber btn-sm" data-action="travel-loc" data-id="growshop">🚶 Ir al 🏪 Grow Shop (+${goShopMins}m${goShopEn > 0 ? ` · -${goShopEn}⚡` : ''})</button>`
            }
          </div>
        </div>

        <div class="grow-room-grid">
          <div class="grow-room-left">
            ${renderPlantChamberVisual(state, envId, batch, vCurr)}
            <div class="inline-pair" style="gap:5px;margin-top:8px">
              ${eqSummary}
              <span class="tag" style="font-size:0.64rem">${dryInfo.current.icon} ${esc(dryInfo.current.name)}</span>
            </div>
          </div>
          <div class="grow-room-right">
            ${controlsHtml}
          </div>
        </div>
      </div>
    `;
  }

  // Fase de crecimiento que toca según el % de maduración
  function getGrowStageInfo(pct) {
    const stages = IC.Catalog.GROW_STAGES;
    return stages.reduce((cur, s) => (pct >= s.minPct ? s : cur), stages[0]);
  }

  function renderEra0Esquina(state, ts) {
    if (openGrowRoomEnv) {
      return renderGrowRoomStage(state, ts, openGrowRoomEnv);
    }
    const st = state.street;
    const locId = st.location || 'piso';
    const locMeta = IC.Catalog.STREET_LOCATIONS[locId] || IC.Catalog.STREET_LOCATIONS.piso;
    const canIndep = state.cash >= 1800 && state.respect >= 45;
    const waitingHere = state.phone.messages.filter(
      (m) => m.kind === 'client_order' && m.status === 'accepted' && m.locationId === locId
    );

    const growObj = state.grow || { indoor: null, outdoor: null };
    const hasIndoorTent = IC.Actions.getGrowEquipTier(state, 'lights').lvl >= 1 || !!growObj.indoor;
    const hasOutdoorPlot = IC.Actions.getGrowEquipTier(state, 'soil').lvl >= 1 || !!growObj.outdoor;

    const sceneArt =
      locId === 'piso'
        ? hasIndoorTent
          ? 'assets/scene_piso.jpg'
          : 'assets/scene_piso_empty.jpg'
        : locMeta.art || 'assets/scene_piso_empty.jpg';
    const sceneVisual = `<img class="scene-stage-img" src="${sceneArt}" alt="${esc(locMeta.name)}" />`;

    const vCurr = Math.floor(state.worldMinutes || 570);
    const vPhase = IC.State.getDayPhase(vCurr);

    const getPlantPinBadge = (b, fallbackLabel) => {
      if (!b) return { icon: '🌿', text: fallbackLabel, color: '#4ade80' };
      if (b.diseaseId) return { icon: '🕷', text: '¡Plaga! Curar', color: '#ef4444' };
      if (b.status === 'ready_harvest') return { icon: '✂️', text: '¡Cortar cogollos!', color: '#facc15' };
      if (b.status === 'ready_bag') return { icon: '📦', text: '¡Cosecha lista!', color: '#4ade80' };
      if (b.status === 'drying') return { icon: '💨', text: 'Secando...', color: '#f59e0b' };
      if ((b.hydration || 0) <= 32) return { icon: '💧', text: `¡Regar! (${Math.round(b.hydration)}%)`, color: '#38bdf8' };
      const pct = Math.round(((b.progressV || 0) / Math.max(1, b.durationVMins || 1)) * 100);
      return { icon: '🌱', text: `${fallbackLabel} (${pct}%)`, color: '#c084fc' };
    };

    let hotspotsHtml = '';
    if (locId === 'piso') {
      const inBadge = getPlantPinBadge(growObj.indoor, 'Armario Interior');
      const outBadge = getPlantPinBadge(growObj.outdoor, 'Parcela Exterior');
      hotspotsHtml = `
        <button class="bldg-hotspot" style="left:19%;top:64%" data-action="rest-piso" title="Descansar 45 min virtuales (+25 Energía)">
          <div class="bldg-pin-card">
            <span class="bldg-lvl-shield">🛏</span>
            <span class="bldg-pin-name">Descansar (+25⚡ · 45m)</span>
          </div>
        </button>
        <button class="bldg-hotspot" style="left:19%;top:77%" data-action="sleep-morning" title="Dormir hasta las 09:00 del día siguiente (100% Energía, -10% Calor)">
          <div class="bldg-pin-card">
            <span class="bldg-lvl-shield" style="background:#38bdf8">🌙</span>
            <span class="bldg-pin-name">Dormir hasta 09:00</span>
          </div>
        </button>
        <button class="bldg-hotspot" style="left:45%;top:72%" data-action="stash-mattress" title="Esconder 50€ bajo el colchón (a salvo de redadas)">
          <div class="bldg-pin-card">
            <span class="bldg-lvl-shield" style="background:#22c55e">${st.mattressCash}€</span>
            <span class="bldg-pin-name">Escondite (+50€)</span>
          </div>
        </button>
        ${
          hasIndoorTent
            ? `<button class="bldg-hotspot" style="left:70%;top:54%" data-action="open-grow-room" data-id="indoor" title="Entrar dentro del Armario de Cultivo">
                 <div class="bldg-pin-card" style="border-color:${inBadge.color}">
                   <span class="bldg-lvl-shield" style="background:${inBadge.color};color:#0b0b0c">${inBadge.icon}</span>
                   <span class="bldg-pin-name">${esc(inBadge.text)}</span>
                 </div>
               </button>`
            : ''
        }
        ${
          hasOutdoorPlot
            ? `<button class="bldg-hotspot" style="left:87%;top:34%" data-action="open-grow-room" data-id="outdoor" title="Ir a tu Parcela de Cultivo Exterior">
                 <div class="bldg-pin-card" style="border-color:${outBadge.color}">
                   <span class="bldg-lvl-shield" style="background:${outBadge.color};color:#0b0b0c">☀️</span>
                   <span class="bldg-pin-name">${esc(outBadge.text)}</span>
                 </div>
               </button>`
            : ''
        }
      `;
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
            <span class="dealer-pin-name">Nico · Grow Shop</span>
            <span class="dealer-pin-sub">La Hoja Verde (Mostrador)</span>
            <span class="tag tag-green" style="font-size:0.62rem">🏪 Semillas · Luces · Fertilizantes</span>
          </div>
        </button>
      `;
    } else if (locId === 'trastero') {
      const dealerPositions = {
        tuerto: { left: '24%', top: '57%' },
        puerto: { left: '53%', top: '44%' },
        perros: { left: '79%', top: '60%' },
      };
      const dealerPinsHtml = Object.values(IC.Catalog.STREET_EMPLOYERS)
        .map((emp) => {
          const rel = st.employers[emp.id] || { trust: 0, debt: 0, stock: [] };
          const unlocked = state.respect >= emp.minRespect;
          const pos = dealerPositions[emp.id] || { left: '50%', top: '55%' };
          const tier = IC.Catalog.getTrustTierInfo(rel.trust);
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
                <span class="dealer-pin-sub">${esc(emp.name.split(' (')[0])}</span>
                ${
                  unlocked
                    ? `<div class="inline-pair" style="gap:4px">
                         <span class="tag" style="color:${tier.color};border-color:${tier.color};font-size:0.62rem">Conf. ${rel.trust} · ${tier.label}</span>
                         ${rel.debt > 0 ? `<span class="tag tag-red" style="font-size:0.62rem">Debe ${rel.debt}€</span>` : `<span class="mono-tag" style="font-size:0.62rem">${stockCount} lotes</span>`}
                       </div>`
                    : `<span class="tag tag-red" style="font-size:0.62rem">🔒 Requiere ${emp.minRespect} Respeto</span>`
                }
              </div>
            </button>
          `;
        })
        .join('');

      hotspotsHtml = dealerPinsHtml;
    } else {
      const clientCardsHtml = waitingHere
        .slice(0, 2)
        .map((m, idx) => {
          const ag = m.agreed || { strainId: m.requestedStrainId || 'og_kush', qualityId: 'neutra', grams: m.grams || 2, price: m.payout || 6 };
          const fullPrice = ag.price;
          const isShort = !m.isTrap && m.shortOffer && m.shortOffer < fullPrice;
          const owedDiff = isShort ? fullPrice - m.shortOffer : 0;
          const leftPos = idx === 0 ? '54%' : '26%';
          const ownedGrams = IC.State.getGramsOf(state, ag.strainId, ag.qualityId);
          const hasGrams = ownedGrams >= ag.grams;
          const stName = IC.Catalog.WEED_STRAINS[ag.strainId]?.name || 'Hierba';
          const qDef = IC.Catalog.WEED_QUALITIES[ag.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
          const meetHora = m.meetAtV ? IC.State.formatVirtualHM(m.meetAtV) : IC.State.formatVirtualHM(vCurr);
          const minsEarly = m.meetAtV ? Math.max(0, m.meetAtV - vCurr) : 0;
          const clientSprite = renderPersonSprite(m.contactId || m.sender, { size: 46, name: m.sender });

          if (minsEarly > 0) {
            return `
              <div class="scene-client-card" style="left:${leftPos};top:58%;border-color:var(--amber)">
                <div class="card-top">
                  <div class="chat-head-with-sprite">
                    ${clientSprite}
                    <strong style="color:#fde68a;font-size:0.84rem">⏳ ${esc(m.sender)}</strong>
                  </div>
                  <span class="tag">${meetHora}</span>
                </div>
                <div style="font-size:0.75rem;color:#e5dfd3">Llegaste pronto. ${esc(m.sender)} llega a las <strong>${meetHora}</strong> (en ${minsEarly} min virtuales).</div>
                ${
                  IC.Coop.getPresence(state)
                    ? '<div class="muted-sm" style="margin:0">En cooperativo el reloj corre para todos: 1 segundo = 1 minuto.</div>'
                    : `<button class="btn btn-amber btn-sm" style="width:100%" data-action="wait-meetup" data-id="${m.id}">⌚ Esperar hasta las ${meetHora} (+${minsEarly}m)</button>`
                }
              </div>
            `;
          }

          const minsLeft = m.expiresAtV ? Math.max(0, m.expiresAtV - vCurr) : 60;
          const dialogue = isShort
            ? `"Tío, solo llevo <strong>${m.shortOffer}€</strong> para los ${ag.grams}g de ${esc(stName)} (son ${fullPrice}€)... ¿te importa si te debo <strong>${owedDiff}€</strong>?"`
            : `"¿Traes los <strong>${ag.grams}g de ${esc(stName)}</strong>? Aquí tienes los <strong>${fullPrice}€</strong>."`;

          const actionBtns = !hasGrams
            ? `<button class="btn btn-amber btn-sm" data-action="travel-loc" data-id="trastero">Te falta esa variedad → Proveedores (+15m)</button>`
            : isShort
            ? `<div class="btn-row">
                 <button class="btn btn-amber btn-sm" style="flex:1" data-action="do-meetup" data-id="${m.id}" data-credit="1">🤝 Fiar (+${m.shortOffer}€ · debe ${owedDiff}€)</button>
                 <button class="btn btn-secondary btn-sm" style="flex:1" data-action="do-meetup" data-id="${m.id}" data-credit="0">✋ Solo ${fullPrice}€</button>
               </div>`
            : `<button class="btn btn-green btn-sm" style="width:100%" data-action="do-meetup" data-id="${m.id}" data-credit="0">🤝 Entregar ${ag.grams}g (+${fullPrice}€)</button>`;

          return `
            <div class="scene-client-card" style="left:${leftPos};top:58%;border-color:${qDef.color}">
              <div class="card-top">
                <div class="chat-head-with-sprite">
                  ${clientSprite}
                  <strong style="color:#4ade80;font-size:0.86rem">${esc(m.sender)}</strong>
                </div>
                <span class="tag tag-green">Espera ${minsLeft}m</span>
              </div>
              <div style="font-size:0.75rem;color:#e5dfd3">${dialogue}</div>
              ${actionBtns}
            </div>
          `;
        })
        .join('');

      hotspotsHtml = clientCardsHtml;
    }

    const travelHtml = st.travelingTo
      ? `<div class="travel-overlay">
           <span>🚶 Yendo a ${esc(IC.Catalog.STREET_LOCATIONS[st.travelingTo.locationId].name)}...</span>
           <span class="tag">+${st.travelingTo.virtualMinutesCost || 5} min en la ciudad</span>
         </div>`
      : '';

    const slots = IC.State.getSlots(state);
    const occupiedSlots = slots.map((s, idx) => ({ s, idx })).filter((x) => x.s && x.s.grams > 0);
    const backpackHtml =
      occupiedSlots.length === 0
        ? '<span class="muted-sm" style="margin:0">Tu mochila está vacía (0/9 slots). Haz clic en 📦 Proveedores en tu mapa para hablar con los contactos.</span>'
        : `<div class="backpack-strip">${occupiedSlots.map((x) => renderSlotChip(x.s)).join('')}</div>`;

    const tutPillHtml =
      state.tutorialStep === 0
        ? '<span class="tutorial-pill">📌 1/3: Abre 📱 Móvil → 🗺 Mapas, ve a Proveedores y habla con El Tuerto</span>'
        : state.tutorialStep === 1
        ? IC.Coop.isGuest()
          ? '<span class="tutorial-pill">📌 2/3: El anfitrión negocia el primer pase en su móvil</span>'
          : '<span class="tutorial-pill">📌 2/3: Abre 📱 Móvil → 💬 Mensajes, negocia y haz tu primer pase</span>'
        : state.tutorialStep === 2
        ? '<span class="tutorial-pill">📌 3/3: Abre 🗺 Mapas en tu móvil, vuelve a Proveedores y paga a El Tuerto</span>'
        : '';

    return `
      <div class="scene-stage phase-${locId === 'piso' || locId === 'growshop' ? 'noche' : vPhase.id}">
        ${sceneVisual}
        <div class="scene-vignette"></div>
        ${locId !== 'piso' && locId !== 'growshop' ? '<canvas class="rain-canvas" data-rain="1"></canvas>' : ''}
        <div class="stage-hud-overlay">
          <div class="stage-title-pill">
            <h2>${locMeta.icon} ${esc(locMeta.name.toUpperCase())}</h2>
            <span>${locId === 'piso' ? 'Tu cuarto clandestino: descansa, esconde billetes y usa 🗺 Mapas en tu 📱 Móvil para moverte.' : locId === 'trastero' ? 'Eres un tercero independiente: habla con cualquier proveedor desbloqueado para negociar, preguntar por género o pedir fiado.' : esc(locMeta.desc)}</span>
          </div>
          <div class="stage-actions-pill">
            ${state.era > 0 ? '<button class="btn btn-amber btn-sm" data-action="travel-loc" data-id="piso">🏛 Volver a La Sede</button>' : tutPillHtml}
          </div>
        </div>
        ${hotspotsHtml}
        ${travelHtml}
      </div>

      <div class="card">
        <div class="card-top">
          <h4 class="card-title">🎒 Tu Mochila (${IC.State.getOccupiedSlotCount(state)}/9 slots · ${IC.State.formatWeight(IC.State.getTotalGrams(state))})</h4>
          <div class="inline-pair">
            <button class="btn btn-amber btn-sm" data-action="open-backpack">🎒 Abrir / Dividir</button>
            <span class="tag" style="color:#EF4444;border-color:#EF4444">● Mala 2–3€</span>
            <span class="tag" style="color:#3B82F6;border-color:#3B82F6">● Neutra 3–6€</span>
            <span class="tag" style="color:#A855F7;border-color:#A855F7">● Buena 7–10€</span>
            <span class="tag" style="color:#FACC15;border-color:#FACC15">● Top+ 10–30€</span>
          </div>
        </div>
        ${backpackHtml}
      </div>

      <div class="street-hud-grid">
        <div class="card">
          <div class="card-top">
            <h4 class="card-title">🛏 Escondite en Tu Piso</h4>
            <span class="tag tag-green">Guardado: ${st.mattressCash.toLocaleString('es-ES')}€</span>
          </div>
          <p class="card-desc">El dinero escondido en <strong>Tu Piso</strong> no se pierde si hay redada. Llevas <strong>${st.dealsDone} pases</strong> completados.</p>
          <div class="btn-row">
            <button class="btn btn-secondary btn-sm" data-action="stash-mattress" ${locId !== 'piso' || state.cash < 50 ? 'disabled' : ''}>Esconder 50€</button>
            <button class="btn btn-green btn-sm" data-action="withdraw-mattress" ${locId !== 'piso' || st.mattressCash <= 0 ? 'disabled' : ''}>Sacar (${st.mattressCash}€)</button>
          </div>
        </div>

        <div class="card ${canIndep ? 'highlight-amber' : ''} ${state.era > 0 ? 'hidden' : ''}">
          <div class="card-top">
            <h4 class="card-title">🔥 Independizarte: Montar tu Propio Cártel</h4>
            <span class="tag ${canIndep ? 'tag-green' : ''}">${canIndep ? '¡LISTO!' : '1.800€ + 45 Resp'}</span>
          </div>
          <p class="card-desc">Cuando ahorres <strong>1.800€</strong> y ganes <strong>45 de Respeto</strong> trabajando en la calle, alquila tu primer Garito (900€) y empieza a reclutar a tu propia gente.</p>
          <div class="inline-pair">
            <input type="text" id="input-cartel-name" class="cartel-input" placeholder="Nombre de tu Cártel" value="Cártel del Sur" maxlength="28" />
            <button class="btn btn-amber btn-sm" data-action="found-cartel" ${canIndep ? '' : 'disabled'}>🔥 Fundar (900€)</button>
          </div>
        </div>
      </div>

      ${renderBossSheetCard(state)}
    `;
  }

  // =========================================================================
  // PESTAÑA 1 (ERA 1+): LA SEDE — DIORAMA INTERACTIVO ILUSTRADO
  // =========================================================================
  function renderTabSede(state, ts) {
    // Fuera de La Sede (citas con clientes, almacén...) se ve la calle en cualquier era
    if (state.era === 0 || state.street.location !== 'piso') return renderEra0Esquina(state, ts);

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
        const crew = state.henchmen.filter((h) => h.assignedBuilding === b.id);

        return `
          <button
            class="bldg-hotspot ${isSelected ? 'selected' : ''}"
            style="left:${pos.left};top:${pos.top}"
            data-action="select-building"
            data-id="${b.id}"
          >
            ${
              isUpgradingThis
                ? `<span class="bldg-upgrade-pill">🔨 Nv.${upg.targetLevel} · <span data-countdown="${upg.endsAt}">${formatDuration(upg.endsAt - ts)}</span></span>`
                : ''
            }
            <div class="bldg-pin-card ${isLocked ? 'locked-bldg' : ''}">
              <span class="bldg-lvl-shield ${isLocked ? 'locked-shield' : ''}">${isLocked ? '🔒' : `Nv.${lvl}`}</span>
              <span class="bldg-pin-name">${esc(b.name.split(' (')[0])}</span>
              ${
                crew.length > 0
                  ? `<span class="bldg-pin-crew">${crew.map((h) => `<img src="${ROLE_PORTRAIT_MAP[h.role]}" alt="${esc(h.name)}" />`).join('')}</span>`
                  : ''
              }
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
           >💵 +${vaultAmt.toLocaleString('es-ES')}€</button>`
        : '';

    const selB = IC.Catalog.BUILDINGS[selectedBuildingId] || IC.Catalog.BUILDINGS.garito;
    const selLvl = state.buildings[selB.id];
    const isLocked = selLvl === 0;
    const isMax = selLvl >= selB.maxLevel;
    const isUpgThis = upg && upg.buildingId === selB.id;
    const blockedByHq = !isLocked && selB.id !== 'garito' && selLvl >= state.buildings.garito;
    const cost = isLocked ? selB.unlockCost : isMax ? 0 : selB.upgradeCost(selLvl);
    const dur = isLocked || isMax ? 0 : selB.upgradeDuration(selLvl);
    const canUpgrade = !isMax && !upg && !blockedByHq && state.cash >= cost;
    const assignedHere = state.henchmen.filter((h) => h.assignedBuilding === selB.id);

    let selExtraHtml = '';
    if (selB.id === 'tapadera' && selLvl > 0) {
      selExtraHtml = `
        <div class="progress-wrap">
          <div class="progress-labels">
            <span>Caja Fuerte (${tapaderaRate.toLocaleString('es-ES')}€/h)</span>
            <span>${vaultAmt.toLocaleString('es-ES')}€ / ${vaultCap.toLocaleString('es-ES')}€</span>
          </div>
          <div class="progress-bar"><div class="progress-fill ${vaultPct >= 100 ? 'red' : 'green'}" style="width:${vaultPct}%"></div></div>
        </div>
        <button class="btn btn-green btn-sm" data-action="collect-vault" ${vaultAmt <= 0 ? 'disabled' : ''}>
          💵 Vaciar Caja Fuerte (+${vaultAmt.toLocaleString('es-ES')}€)
        </button>
      `;
    }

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

      if (openGrowRoomEnv) {
        return renderGrowRoomStage(state, ts, openGrowRoomEnv);
      }

      const labHtml =
        state.buildings.enfermeria >= 1
          ? (() => {
              const ab = state.lab && state.lab.activeBatch;
              const gramsOut = 10 + state.buildings.enfermeria * 5;
              const qCost = Math.round(IC.Catalog.getWholesaleCost(selectedLabStrainId, selectedLabQualityId, gramsOut) * 0.55);
              return `
                <div class="card highlight-amber">
                  <div class="card-top">
                    <h4 class="card-title">🧪 Procesado de Laboratorio (Forzar Variedad y Calidad)</h4>
                    <span class="tag">Lab Nv.${state.buildings.enfermeria}</span>
                  </div>
                  <p class="card-desc">Ahora produces y fuerzas tu propia calidad: Nv.1 Neutra (Azul), Nv.2 Buena (Morada), Nv.3+ Excelente+ (Amarilla).</p>
                  ${
                    ab
                      ? `<div class="progress-wrap">
                           <div class="progress-labels">
                             <span>Procesando ${ab.grams}g ${esc(IC.Catalog.WEED_STRAINS[ab.strainId]?.name)} (${esc(IC.Catalog.WEED_QUALITIES[ab.qualityId]?.name)})...</span>
                             <span data-countdown="${ab.endsAt}">${formatDuration(ab.endsAt - ts)}</span>
                           </div>
                           <div class="progress-bar"><div class="progress-fill green" data-progress-start="${ab.startedAt}" data-progress-end="${ab.endsAt}" style="width:${IC.State.clamp(Math.round(((ts - ab.startedAt) / Math.max(1, ab.endsAt - ab.startedAt)) * 100), 0, 100)}%"></div></div>
                         </div>`
                      : `<div class="inline-pair">
                           <select class="select-dark" id="select-lab-strain">
                             ${renderStrainOptgroups(selectedLabStrainId)}
                           </select>
                           <select class="select-dark" id="select-lab-quality">
                             ${Object.values(IC.Catalog.WEED_QUALITIES)
                               .map((q) => {
                                 const reqL = q.tier >= 3 ? 3 : q.tier >= 2 ? 2 : 1;
                                 return `<option value="${q.id}" ${selectedLabQualityId === q.id ? 'selected' : ''} ${state.buildings.enfermeria < reqL ? 'disabled' : ''}>${esc(q.name)} (${q.rangeLabel})${state.buildings.enfermeria < reqL ? ` · Lab Nv.${reqL}` : ''}</option>`;
                               })
                               .join('')}
                           </select>
                           <button class="btn btn-green btn-sm" data-action="start-lab" ${state.cash < qCost ? 'disabled' : ''}>🧪 Hierba ${gramsOut}g (${qCost}€)</button>
                         </div>
                         <div class="inline-pair" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-subtle)">
                           <span class="mono-tag">Drogas Tier 1–3:</span>
                           <select class="select-dark" id="select-lab-contra">
                             ${Object.values(IC.Catalog.CONTRABAND_CATALOG)
                               .filter((c) => c.labLevelReq <= 6)
                               .map((c) => {
                                 const locked = state.buildings.enfermeria < c.labLevelReq;
                                 return `<option value="${c.id}" ${selectedLabContraId === c.id ? 'selected' : ''} ${locked ? 'disabled' : ''}>${c.icon} ${esc(c.name)} (Tier ${c.tier}${locked ? ` · Lab Nv.${c.labLevelReq}` : ''})</option>`;
                               })
                               .join('')}
                           </select>
                           ${(() => {
                             const cDef = IC.Catalog.CONTRABAND_CATALOG[selectedLabContraId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
                             const cGrams = 15 + state.buildings.enfermeria * 10;
                             const cCost = Math.round(cGrams * cDef.baseValue * 0.42);
                             const cDisabled = state.buildings.enfermeria < cDef.labLevelReq || state.cash < cCost;
                             return `<button class="btn btn-amber btn-sm" data-action="start-contra-lab" ${cDisabled ? 'disabled' : ''}>⚗ Sintetizar ${cGrams}g (${cCost.toLocaleString('es-ES')}€)</button>`;
                           })()}
                         </div>`
                  }
                </div>
              `;
            })()
          : '';

      return `
      <div class="scene-stage phase-${IC.State.getDayPhase(state.worldMinutes || 570).id}">
        <img class="scene-stage-img" src="assets/scene_sede.jpg" alt="Diorama de La Sede" />
        <div class="scene-vignette"></div>
        <canvas class="rain-canvas" data-rain="1"></canvas>
        <div class="stage-hud-overlay">
          <div class="stage-title-pill">
            <h2>${esc(state.cartelName.toUpperCase())} — SEDE</h2>
            <span>Compra y sube tus 4 instalaciones haciendo clic sobre ellas · Producción: +${tonsRate} t/h</span>
          </div>
          <div class="stage-actions-pill">
            <button class="btn btn-green btn-sm" data-action="open-grow-room" data-id="indoor">🌿 Armario / Parcela</button>
            <span class="tag">Banda: ${state.henchmen.length}/${state.buildings.garito}</span>
          </div>
        </div>
        ${lootBubbleHtml}
        ${hotspotsHtml}
      </div>

      ${renderGrowCardHtml(state, ts)}
      ${labHtml}

      <div class="sede-lower-grid">
        <div class="card highlight-amber">
          <div class="card-top">
            <h4 class="card-title">${selB.icon} ${esc(selB.name)}</h4>
            <span class="level-badge">${isLocked ? 'Sin construir' : `Nv. ${selLvl} / ${selB.maxLevel}`}</span>
          </div>
          <p class="card-desc">${esc(selB.desc)}</p>
          <div class="card-meta">${esc(selB.effectText(selLvl))}</div>
          ${
            assignedHere.length > 0
              ? `<div class="inline-pair">${assignedHere
                  .map((h) => `<span class="tag tag-blue">${esc(h.name)}</span>`)
                  .join('')}</div>`
              : ''
          }
          ${selExtraHtml}
          <div class="card-footer">
            ${
              isMax
                ? '<span class="tag tag-green">★ Nivel Máximo</span>'
                : `<span class="mono-tag">${isLocked ? `Compra: ${cost.toLocaleString('es-ES')}€` : `Mejora: ${cost.toLocaleString('es-ES')}€ · ${formatDuration(dur)}`}</span>
                   <button class="btn btn-amber btn-sm" data-action="upgrade-building" data-id="${selB.id}" ${canUpgrade ? '' : 'disabled'}>
                     ${isLocked ? `Comprar (${cost.toLocaleString('es-ES')}€)` : blockedByHq ? 'Sube El Garito' : upg ? 'Obra en curso' : `Mejorar a Nv.${selLvl + 1}`}
                   </button>`
            }
          </div>
        </div>

        ${renderBossSheetCard(state)}
      </div>
    `;
  }

  // =========================================================================
  // PESTAÑA 2: LA CALLE (ERA 0) / TABLÓN DE ENCARGOS (ERA 1+)
  // =========================================================================
  function renderTabEncargos(state, ts) {
    if (state.era === 0) {
      const { def: empDef, rel: empRel } = IC.Actions.getActiveEmployer(state);
      const totalG = IC.State.getTotalGrams(state);

      let activeOverlay = `
        <div>
          <span class="stamp-amber">VENTA RÁPIDA ANÓNIMA · MENOS MARGEN Y MÁS CALOR</span>
          <h2 class="modal-title">Encargos — Liquidación rápida</h2>
          <p class="muted-sm" style="margin:4px 0 0;color:#dfd4c2">
            Llevas <strong>${IC.State.formatWeight(totalG)}</strong> en la mochila. Aquí sacas liquidez rápida (~72–78% del valor) a costa de más Calor; tus clientes del móvil pagan mucho mejor.
          </p>
        </div>
      `;

      if (state.activeJob) {
        const aj = state.activeJob;
        const total = Math.max(1, aj.endsAt - aj.startedAt);
        const pct = Math.min(100, Math.round(((ts - aj.startedAt) / total) * 100));
        activeOverlay = `
          <div>
            <span class="stamp-red">MOVIENDO MERCANCÍA</span>
            <h2 class="modal-title">${esc(aj.job.title)}</h2>
          </div>
          <div class="progress-wrap" style="max-width:520px">
            <div class="progress-labels" style="color:#fde68a">
              <span>Cobro neto: +${aj.job.effectiveReward}€</span>
              <span data-countdown="${aj.endsAt}">${formatDuration(aj.endsAt - ts)}</span>
            </div>
            <div class="progress-bar" style="height:10px">
              <div class="progress-fill" data-progress-start="${aj.startedAt}" data-progress-end="${aj.endsAt}" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      }

      const inv = state.street.inventory || [];
      const hustlesHtml = IC.Catalog.STREET_HUSTLES.map((h) => {
        const eligibleLots = inv.filter((l) => l.grams >= h.gramsNeeded);
        let curKey = selectedHustleLots[h.id];
        const validChoice =
          curKey === 'auto'
            ? totalG >= h.gramsNeeded
            : curKey && eligibleLots.some((l) => `${l.strainId}|${l.qualityId}` === curKey);
        if (!validChoice) {
          curKey = eligibleLots.length > 0 ? `${eligibleLots[0].strainId}|${eligibleLots[0].qualityId}` : 'auto';
          selectedHustleLots[h.id] = curKey;
        }

        const calc = IC.Actions.computeStreetHustlePayout(state, h, curKey);
        const canDo =
          !state.activeJob && !state.pendingEvent && state.injuredUntil <= ts && state.energy >= h.energyCost && calc.valid;

        const lotOptionsHtml =
          totalG < h.gramsNeeded
            ? `<option value="auto">Te faltan gramos (necesitas ${h.gramsNeeded}g)</option>`
            : [
                ...eligibleLots.map((l) => {
                  const sN = IC.Catalog.WEED_STRAINS[l.strainId]?.name || 'Hierba';
                  const qD = IC.Catalog.WEED_QUALITIES[l.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
                  const ppg = IC.Catalog.getStreetPricePerGram(l.strainId, l.qualityId);
                  const val = `${l.strainId}|${l.qualityId}`;
                  const pay = Math.round(h.gramsNeeded * ppg * (h.payoutMult || 1));
                  return `<option value="${val}" ${curKey === val ? 'selected' : ''}>${esc(sN)} [${esc(qD.short)} ${qD.stars}] · ${pay}€ (tienes ${IC.State.formatWeight(l.grams)})</option>`;
                }),
                ...(inv.length > 1 || eligibleLots.length === 0
                  ? [`<option value="auto" ${curKey === 'auto' ? 'selected' : ''}>🔀 Mezcla automática de mochila</option>`]
                  : []),
              ].join('');

        return `
          <div class="card media-card">
            <div class="media-card-art">
              <img src="${h.art}" alt="${esc(h.title)}" />
              <div class="media-art-overlay">
                <div style="display:flex;justify-content:space-between">
                  <span class="pin-tack"></span>
                  <span class="tag">🌿 ${h.gramsNeeded}g</span>
                </div>
                <h4 class="card-title">${esc(h.title)}</h4>
              </div>
            </div>
            <div class="media-card-body">
              <p class="card-desc">${esc(h.desc)}</p>
              <div style="display:flex;flex-direction:column;gap:4px">
                <span class="mono-tag" style="font-size:0.66rem">Hierba a mover:</span>
                <select class="select-dark" style="width:100%;font-size:0.74rem;border-color:${calc.color}" data-action="hustle-lot" data-id="${h.id}" ${totalG < h.gramsNeeded ? 'disabled' : ''}>
                  ${lotOptionsHtml}
                </select>
              </div>
              <div class="pill-stats-row">
                <span class="stat-pill amber">⏱ ${h.durationSecs}s</span>
                <span class="stat-pill">⚡ ${h.energyCost}</span>
                <span class="stat-pill green">💶 ${calc.valid ? `${calc.gross}€` : '--'}</span>
                <span class="stat-pill">★ +${calc.respect}</span>
                <span class="stat-pill red">🚨 +${h.baseHeat}%</span>
              </div>
              <div class="card-footer">
                <button class="btn btn-green btn-sm" style="width:100%" data-action="start-street" data-id="${h.id}" ${canDo ? '' : 'disabled'}>
                  ${calc.valid ? `Mover ${h.gramsNeeded}g de ${esc(calc.label)} (+${calc.gross}€)` : `Necesitas ${h.gramsNeeded}g en la mochila`}
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="scene-banner">
          <img src="assets/scene_board.jpg" alt="La Calle" />
          <div class="scene-banner-grad">${activeOverlay}</div>
        </div>
        <div class="cards-grid-3">${hustlesHtml}</div>
      `;
    }

    // Era 1+: Tablón de Encargos de Cártel
    let activeOverlay = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div>
          <span class="stamp-amber">TABLÓN DEL CÁRTEL</span>
          <h2 class="modal-title">Encargos Clandestinos</h2>
          <p class="muted-sm" style="margin:4px 0 0;color:#dfd4c2">Gana dinero, respeto y toneladas para tu almacén. Cada encargo cierra con una decisión narrativa.</p>
        </div>
        <button class="btn btn-secondary btn-sm" data-action="refresh-board" ${state.cash < 75 ? 'disabled' : ''}>
          ↻ Renovar (75€)
        </button>
      </div>
    `;

    if (state.activeJob) {
      const aj = state.activeJob;
      const total = Math.max(1, aj.endsAt - aj.startedAt);
      const pct = Math.min(100, Math.round(((ts - aj.startedAt) / total) * 100));
      activeOverlay = `
        <div>
          <span class="stamp-red">OPERACIÓN EN MARCHA</span>
          <h2 class="modal-title">${esc(aj.job.title)}</h2>
        </div>
        <div class="progress-wrap" style="max-width:540px">
          <div class="progress-labels" style="color:#fde68a">
            <span>Botín base: ${(aj.job.effectiveReward || aj.job.baseReward).toLocaleString('es-ES')}€</span>
            <span data-countdown="${aj.endsAt}">${formatDuration(aj.endsAt - ts)}</span>
          </div>
          <div class="progress-bar" style="height:10px">
            <div class="progress-fill" data-progress-start="${aj.startedAt}" data-progress-end="${aj.endsAt}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }

    const jobsHtml = state.boardJobs
      .map((job) => {
        const effDur = IC.Actions.computeEffectiveJobDuration(state, job);
        const effRew = IC.Actions.computeEffectiveJobReward(state, job, ts);
        const canStart =
          !state.activeJob && !state.pendingEvent && state.injuredUntil <= ts && state.energy >= job.energyCost;
        const art = JOB_ART_BY_CATEGORY[job.category] || 'assets/art_muelles.jpg';

        return `
          <div class="card media-card">
            <div class="media-card-art">
              <img src="${art}" alt="${esc(job.title)}" />
              <div class="media-art-overlay">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span class="pin-tack"></span>
                  <span class="tag">${esc(job.categoryLabel)}</span>
                </div>
                <h4 class="card-title">${esc(job.title)}</h4>
              </div>
            </div>
            <div class="media-card-body">
              <p class="card-desc">${esc(job.desc)}</p>
              <div class="pill-stats-row">
                <span class="stat-pill amber">⏱ ${formatDuration(effDur)}</span>
                <span class="stat-pill">⚡ ${job.energyCost}</span>
                <span class="stat-pill green">💵 ${effRew.toLocaleString('es-ES')}€+</span>
                <span class="stat-pill">+${job.tonsBonus || 0.2}t</span>
                <span class="stat-pill red">🚨 +${job.baseHeat}%</span>
              </div>
              <div class="card-footer">
                <button class="btn btn-amber" style="width:100%" data-action="start-job" data-id="${job.uid}" ${canStart ? '' : 'disabled'}>
                  Aceptar Contrato
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    const occupiedBp = IC.State.getSlots(state)
      .map((sl, idx) => ({ sl, idx }))
      .filter((x) => x.sl && x.sl.grams > 0);
    if (selectedCamoSlotIdx < 0 || !occupiedBp.some((x) => x.idx === selectedCamoSlotIdx)) {
      selectedCamoSlotIdx = occupiedBp.length > 0 ? occupiedBp[0].idx : -1;
    }
    const selCamoSlot = selectedCamoSlotIdx >= 0 ? IC.State.getSlots(state)[selectedCamoSlotIdx] : null;
    const camoMethod = IC.Catalog.CAMOUFLAGE_METHODS.find((m) => m.id === selectedCamoMethodId) || IC.Catalog.CAMOUFLAGE_METHODS[0];
    const camoPreview =
      selCamoSlot
        ? IC.Actions.computeCityDeliveryPreview(
            state,
            selectedCamoSlotIdx,
            Math.min(selCamoSlot.grams, camoMethod.maxGrams),
            selectedCamoMethodId,
            selectedCamoDistrictId,
            ts
          )
        : { valid: false };

    const activeDeliveriesHtml = (state.cityDeliveries || [])
      .map((del) => {
        const total = Math.max(1, del.endsAt - del.startedAt);
        const pct = Math.min(100, Math.round(((ts - del.startedAt) / total) * 100));
        return `
          <div class="progress-wrap">
            <div class="progress-labels">
              <span>${del.methodIcon} ${esc(del.methodName)} → <strong>${esc(del.districtName)}</strong> (${esc(del.amountText)} ${esc(del.itemName)} · +${del.payout.toLocaleString('es-ES')}€)</span>
              <span data-countdown="${del.endsAt}">${formatDuration(del.endsAt - ts)}</span>
            </div>
            <div class="progress-bar" style="height:7px"><div class="progress-fill green" data-progress-start="${del.startedAt}" data-progress-end="${del.endsAt}" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join('');

    const camoMethodsHtml = IC.Catalog.CAMOUFLAGE_METHODS.map((m) => {
      const isSel = m.id === selectedCamoMethodId;
      const isBest = m.bestDistricts.includes(selectedCamoDistrictId);
      return `
        <button class="camo-method-btn ${isSel ? 'selected' : ''}" data-action="select-camo-method" data-id="${m.id}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
            <strong>${m.icon} ${esc(m.name)}</strong>
            ${isBest ? '<span class="tag tag-green" style="font-size:0.6rem">Ideal aquí</span>' : ''}
          </div>
          <div class="mono-tag" style="font-size:0.65rem">Tope ${IC.State.formatWeight(m.maxGrams)} · Coste ${m.cost}€ · ×${m.payoutMult} · Riesgo ${Math.round(m.baseRisk * 100)}%</div>
        </button>
      `;
    }).join('');

    const disguisedCityPanel = `
      <div class="card highlight-amber">
        <div class="card-top">
          <div>
            <h4 class="card-title">🎭 Entregas Camufladas en la Ciudad (Grandes Cantidades)</h4>
            <p class="card-desc">En Era II+ mueves grandes lotes de hierba, cocaína, cristal o joyas por la ciudad usando disfraces y vehículos tapadera para evitar controles.</p>
          </div>
          <span class="tag">${(state.cityDeliveries || []).length}/3 en ruta</span>
        </div>
        ${activeDeliveriesHtml ? `<div style="display:flex;flex-direction:column;gap:6px">${activeDeliveriesHtml}</div>` : ''}
        <div class="inline-pair">
          <select class="select-dark" id="select-camo-slot" style="flex:1;min-width:190px">
            ${
              occupiedBp.length === 0
                ? '<option value="-1">Tu mochila está vacía (compra lotes o produce en Laboratorio)</option>'
                : occupiedBp
                    .map((x) => {
                      const lbl = IC.State.isContrabandSlot(x.sl)
                        ? `${IC.Catalog.CONTRABAND_CATALOG[x.sl.itemId]?.icon || ''} ${IC.Catalog.CONTRABAND_CATALOG[x.sl.itemId]?.name || 'Contrabando'}`
                        : `🌿 ${IC.Catalog.WEED_STRAINS[x.sl.strainId]?.name} [${IC.Catalog.WEED_QUALITIES[x.sl.qualityId]?.short}]`;
                      return `<option value="${x.idx}" ${x.idx === selectedCamoSlotIdx ? 'selected' : ''}>Slot #${x.idx + 1} · ${esc(lbl)} (${IC.State.formatSlotAmount(x.sl)})</option>`;
                    })
                    .join('')
            }
          </select>
          <select class="select-dark" id="select-camo-dist">
            ${IC.Catalog.DISTRICTS.map(
              (d) => `<option value="${d.id}" ${d.id === selectedCamoDistrictId ? 'selected' : ''}>📍 ${esc(d.name)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="camo-grid">${camoMethodsHtml}</div>
        <div class="card-footer">
          ${
            camoPreview.valid
              ? `<div class="pill-stats-row">
                   <span class="stat-pill amber">⏱ ${camoPreview.duration}s</span>
                   <span class="stat-pill green">💶 +${camoPreview.payout.toLocaleString('es-ES')}€</span>
                   <span class="stat-pill red">🚨 Riesgo ${Math.round(camoPreview.risk * 100)}%</span>
                   <span class="stat-pill">Gasto: ${camoPreview.cost}€</span>
                 </div>
                 <button class="btn btn-amber btn-sm" data-action="launch-city-delivery" ${state.cash < camoPreview.cost || (state.cityDeliveries || []).length >= 3 ? 'disabled' : ''}>
                   ${camoPreview.method.icon} Enviar ${esc(camoPreview.amountText)} (${camoPreview.cost}€)
                 </button>`
              : '<span class="muted-sm" style="margin:0">Carga hierba o drogas en tu mochila para lanzar un transporte camuflado.</span>'
          }
        </div>
      </div>
    `;

    return `
      <div class="scene-banner">
        <img src="assets/scene_board.jpg" alt="Tablón clandestino" />
        <div class="scene-banner-grad">${activeOverlay}</div>
      </div>
      ${disguisedCityPanel}
      <div class="cards-grid-3">${jobsHtml}</div>
    `;
  }

  // =========================================================================
  // PESTAÑA 3: TU BANDA
  // =========================================================================
  function renderTabBanda(state, ts) {
    if (!isTabUnlocked(state, 'banda')) {
      return `<div class="card highlight-amber"><h3 class="section-title">🔒 Tu Banda (Era II)</h3><p class="card-desc">Primero rompe con El Tuerto (por traición o ahorrando 1.800€ + 45 Respeto) para fundar tu propio cártel y empezar a reclutar gente.</p></div>`;
    }

    const maxSlots = state.buildings.garito;
    const totalPendingCash = state.henchmen.reduce((s, h) => s + Math.floor(h.pendingCash || 0), 0);
    const bpSlots = IC.State.getSlots(state);
    const occupiedBpSlots = bpSlots
      .map((sl, idx) => ({ sl, idx }))
      .filter((x) => x.sl && x.sl.grams > 0);

    const rosterHtml =
      state.henchmen.length === 0
        ? `<div class="card"><p class="card-desc">Todavía no has reclutado a nadie. Contrata abajo a tu primer trabajador (fíjate en su <strong>🧠 IQ</strong> y su fiabilidad) para entregarle gramos o kilos y que los venda por su cuenta.</p></div>`
        : `<div class="cards-grid-2">${state.henchmen
            .map((h) => {
              const role = IC.Catalog.HENCHMAN_ROLES[h.role];
              const trait = IC.Catalog.HENCHMAN_TRAITS[h.trait];
              const prof = IC.State.getHenchmanSalesProfile(h);
              const lowLoyalty = h.loyalty < 25;
              const portrait = ROLE_PORTRAIT_MAP[h.role] || 'assets/role_maton.jpg';
              const pendingCash = Math.floor(h.pendingCash || 0);

              let routeHtml = '';
              if (h.activeRoute) {
                const total = Math.max(1, h.activeRoute.endsAt - h.activeRoute.startedAt);
                const pct = Math.min(100, Math.round(((ts - h.activeRoute.startedAt) / total) * 100));
                routeHtml = `
                  <div class="progress-wrap">
                    <div class="progress-labels">
                      <span>${esc(h.activeRoute.title)} (+${h.activeRoute.reward}€)</span>
                      <span data-countdown="${h.activeRoute.endsAt}">${formatDuration(h.activeRoute.endsAt - ts)}</span>
                    </div>
                    <div class="progress-bar"><div class="progress-fill blue" data-progress-start="${h.activeRoute.startedAt}" data-progress-end="${h.activeRoute.endsAt}" style="width:${pct}%"></div></div>
                  </div>
                `;
              }

              // Bloque de venta autónoma de droga (puedes darle 1 kg y despreocuparte, cobrando cuando quieras)
              const compatibleSlots = occupiedBpSlots.filter(
                (x) =>
                  !h.stash ||
                  h.stash.grams <= 0 ||
                  (x.sl.strainId === h.stash.strainId && x.sl.qualityId === h.stash.qualityId)
              );

              let stashHtml = '<div class="muted-sm" style="margin:0">Sin mercancía asignada. Entrégale un lote (ej. 1 kg) de tu mochila y lo irá vendiendo solo.</div>';
              if (h.stash && h.stash.grams > 0) {
                const initG = Math.max(h.stash.grams, h.stash.initialGrams || h.stash.grams);
                const soldPct = Math.min(100, Math.round(((initG - h.stash.grams) / initG) * 100));
                stashHtml = `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                    ${renderWeedChip(h.stash.strainId, h.stash.qualityId, h.stash.grams)}
                    <button class="btn btn-ghost btn-sm" data-action="reclaim-worker-stash" data-id="${h.id}" title="Devolver sobrante a tu mochila">↩ Recoger</button>
                  </div>
                  <div class="progress-wrap">
                    <div class="progress-labels">
                      <span>Vendiendo (~${prof.gramsPerVHour}g/h · ${Math.round(prof.priceMult * 100)}% €/g)</span>
                      <span>${soldPct}% vendido</span>
                    </div>
                    <div class="progress-bar" style="height:6px"><div class="progress-fill green" style="width:${soldPct}%"></div></div>
                  </div>
                `;
              }

              const deliverControlsHtml =
                compatibleSlots.length === 0
                  ? `<div class="muted-sm" style="margin:0">${
                      occupiedBpSlots.length === 0
                        ? 'Tu mochila está vacía. Compra lotes abajo o procesa en Laboratorio.'
                        : 'Tu mochila no tiene la misma variedad que está vendiendo ahora (recoge su sobrante primero).'
                    }</div>`
                  : `
                    <div class="worker-deliver-row">
                      <select class="select-dark" id="worker-slot-${h.id}">
                        ${compatibleSlots
                          .map((x) => {
                            const sN = IC.Catalog.WEED_STRAINS[x.sl.strainId]?.name || 'Hierba';
                            const qN = IC.Catalog.WEED_QUALITIES[x.sl.qualityId]?.short || '';
                            return `<option value="${x.idx}">#${x.idx + 1} ${esc(sN)} [${esc(qN)}] (${IC.State.formatWeight(x.sl.grams)})</option>`;
                          })
                          .join('')}
                      </select>
                      <input type="number" class="bp-num-input" id="worker-amt-${h.id}" min="0.001" step="any" placeholder="Cant." />
                      <select class="select-dark" id="worker-unit-${h.id}" style="flex:0;min-width:54px">
                        <option value="g">g</option>
                        <option value="kg">kg</option>
                      </select>
                      <button class="btn btn-amber btn-sm" data-action="give-worker-drug" data-id="${h.id}">📦 Dar</button>
                      <button class="btn btn-secondary btn-sm" data-action="give-worker-all" data-id="${h.id}" title="Entregar todo el slot seleccionado">Todo</button>
                    </div>
                  `;

              return `
                <div class="card gang-card ${h.isLieutenant ? 'lieutenant' : ''} ${lowLoyalty ? 'highlight-red' : ''}">
                  <div class="gang-card-top">
                    <div class="gang-portrait">
                      <img src="${portrait}" alt="${esc(h.name)}" />
                      <div class="gang-role-strip">${esc(role.name)}</div>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:6px">
                      <div class="card-top">
                        <h4 class="card-title">${esc(h.name)}</h4>
                        <button class="btn btn-ghost btn-sm" data-action="dismiss-henchman" data-id="${h.id}">✕</button>
                      </div>
                      <div class="inline-pair">
                        <span class="iq-badge" style="--iq-col:${prof.iqColor}">🧠 IQ ${prof.iq} · ${esc(prof.iqTierLabel)}</span>
                        <span class="tag" style="color:${prof.reliabilityColor};border-color:${prof.reliabilityColor}">${esc(prof.reliabilityLabel)}</span>
                        ${h.isLieutenant ? '<span class="tag tag-green">★ LUGARTENIENTE</span>' : `<span class="mono-tag">${h.completedJobs}/10</span>`}
                      </div>
                      <p class="card-desc"><strong>${esc(trait.name)}:</strong> ${Math.round(prof.priceMult * 100)}% precio/g · ${prof.gramsPerVHour}g/h · ${esc(role.bonusDesc)}</p>
                    </div>
                  </div>

                  <div class="gang-card-body">
                    <div class="worker-sales-box">
                      <div class="worker-cash-strip">
                        <div>
                          <div style="font-size:0.72rem;color:#bbf7d0">💶 Recaudado listo para cobrar</div>
                          <strong style="font-family:var(--font-mono);font-size:1rem;color:#4ade80">${pendingCash.toLocaleString('es-ES')}€</strong>
                          <span class="mono-tag" style="margin-left:6px">(Movido: ${IC.State.formatWeight(h.totalSoldGrams || 0)})</span>
                        </div>
                        <button class="btn btn-green btn-sm" data-action="collect-worker-cash" data-id="${h.id}" ${pendingCash < 1 ? 'disabled' : ''}>
                          💶 Cobrar
                        </button>
                      </div>
                      ${stashHtml}
                      ${deliverControlsHtml}
                    </div>

                    <div class="progress-wrap">
                      <div class="progress-labels">
                        <span>Lealtad ${lowLoyalty ? '⚠ ¡RIESGO TRAICIÓN!' : ''}</span>
                        <span>${h.loyalty} / 100</span>
                      </div>
                      <div class="progress-bar">
                        <div class="progress-fill ${lowLoyalty ? 'red' : h.loyalty >= 60 ? 'green' : ''}" style="width:${h.loyalty}%"></div>
                      </div>
                    </div>
                    ${routeHtml}
                    <div class="card-footer">
                      <select class="select-dark" data-action="assign-building" data-id="${h.id}" ${h.activeRoute ? 'disabled' : ''}>
                        <option value="" ${!h.assignedBuilding ? 'selected' : ''}>En reserva</option>
                        ${Object.values(IC.Catalog.BUILDINGS)
                          .filter((b) => state.buildings[b.id] > 0)
                          .map(
                            (b) =>
                              `<option value="${b.id}" ${h.assignedBuilding === b.id ? 'selected' : ''}>${esc(b.name.split(' (')[0])}</option>`
                          )
                          .join('')}
                      </select>
                      <div class="btn-row">
                        <button class="btn btn-amber btn-sm" data-action="send-route" data-id="${h.id}" ${h.activeRoute ? 'disabled' : ''}>
                          ${h.isLieutenant ? 'Auto-Ruta' : 'Ruta'}
                        </button>
                        <button class="btn btn-secondary btn-sm" data-action="pay-bonus" data-id="${h.id}" ${state.cash < 200 || h.loyalty >= 100 ? 'disabled' : ''}>
                          +200€
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}</div>`;

    const candidatesHtml = state.recruitPool
      .map((c) => {
        const role = IC.Catalog.HENCHMAN_ROLES[c.role];
        const trait = IC.Catalog.HENCHMAN_TRAITS[c.trait];
        const prof = IC.State.getHenchmanSalesProfile(c);
        const portrait = ROLE_PORTRAIT_MAP[c.role] || 'assets/role_maton.jpg';
        const canHire = state.henchmen.length < maxSlots && state.cash >= c.cost;

        return `
          <div class="card media-card">
            <div class="media-card-art" style="height:170px">
              <img src="${portrait}" alt="${esc(c.name)}" style="object-position:top center" />
              <div class="media-art-overlay">
                <div style="display:flex;justify-content:space-between;gap:4px">
                  <span class="tag">${esc(role.name)}</span>
                  <span class="iq-badge" style="--iq-col:${prof.iqColor}">🧠 IQ ${prof.iq}</span>
                </div>
                <h4 class="card-title">${esc(c.name)}</h4>
              </div>
            </div>
            <div class="media-card-body">
              <div class="inline-pair">
                <span class="tag tag-blue">${esc(trait.name)}</span>
                <span class="tag" style="color:${prof.reliabilityColor};border-color:${prof.reliabilityColor}">${esc(prof.reliabilityLabel)}</span>
                <span class="mono-tag">${Math.round(prof.priceMult * 100)}% €/g · ${prof.gramsPerVHour}g/h</span>
              </div>
              <p class="card-desc">${esc(role.bonusDesc)}</p>
              <p class="muted-sm" style="margin:0"><em>${esc(trait.desc)}</em></p>
              <div class="card-footer">
                <span class="stat-pill green">${c.cost.toLocaleString('es-ES')}€</span>
                <button class="btn btn-amber btn-sm" data-action="recruit-henchman" data-id="${c.id}" ${canHire ? '' : 'disabled'}>
                  ${state.henchmen.length >= maxSlots ? 'Cupo lleno' : 'Reclutar'}
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    const bulk100 = Math.max(20, Math.round(IC.Catalog.getWholesaleCost(selectedBulkStrainId, selectedBulkQualityId, 100) * 0.85));
    const bulk500 = Math.max(20, Math.round(IC.Catalog.getWholesaleCost(selectedBulkStrainId, selectedBulkQualityId, 500) * 0.78));
    const bulk1kg = Math.max(20, Math.round(IC.Catalog.getWholesaleCost(selectedBulkStrainId, selectedBulkQualityId, 1000) * 0.72));

    return `
      <section>
        <div class="section-header">
          <div>
            <h2 class="section-title">Tu Banda (${state.henchmen.length} / ${maxSlots} huecos)</h2>
            <p class="section-sub">Reparte mercancía (gramos o kilos) a tus trabajadores: ellos la venden solos maximizando el precio según su <strong>🧠 IQ</strong> y tú cobras cuando quieras.</p>
          </div>
          <div class="btn-row">
            <button class="btn btn-secondary btn-sm" data-action="open-backpack">🎒 Mochila (${IC.State.formatWeight(IC.State.getTotalGrams(state))})</button>
            ${
              totalPendingCash >= 1
                ? `<button class="btn btn-green btn-sm" data-action="collect-all-worker-cash">💶 Cobrar Todo (+${totalPendingCash.toLocaleString('es-ES')}€)</button>`
                : ''
            }
          </div>
        </div>
        ${rosterHtml}
      </section>

      <div class="card highlight-amber">
        <div class="card-top">
          <div>
            <h4 class="card-title">📦 Abastecimiento Mayorista para tu Banda (Kilos a tu Mochila)</h4>
            <p class="card-desc">Compra lotes grandes directos a tu mochila (9 slots stackeables infinito) para dividirlos o entregarle 1 kg a un trabajador y despreocuparte.</p>
          </div>
        </div>
        <div class="inline-pair">
          <select class="select-dark" id="select-bulk-strain">
            ${renderStrainOptgroups(selectedBulkStrainId)}
          </select>
          <select class="select-dark" id="select-bulk-quality">
            ${Object.values(IC.Catalog.WEED_QUALITIES)
              .map((q) => `<option value="${q.id}" ${selectedBulkQualityId === q.id ? 'selected' : ''}>${esc(q.name)} (${q.rangeLabel})</option>`)
              .join('')}
          </select>
          <button class="btn btn-green btn-sm" data-action="buy-bulk-drug" data-grams="100" ${state.cash < bulk100 ? 'disabled' : ''}>+100g (${bulk100.toLocaleString('es-ES')}€)</button>
          <button class="btn btn-green btn-sm" data-action="buy-bulk-drug" data-grams="500" ${state.cash < bulk500 ? 'disabled' : ''}>+500g (${bulk500.toLocaleString('es-ES')}€)</button>
          <button class="btn btn-amber btn-sm" data-action="buy-bulk-drug" data-grams="1000" ${state.cash < bulk1kg ? 'disabled' : ''}>+1 kg (${bulk1kg.toLocaleString('es-ES')}€)</button>
        </div>
      </div>

      <section>
        <div class="section-header">
          <div><h2 class="section-title">Reclutamiento Callejero</h2></div>
          <button class="btn btn-secondary btn-sm" data-action="refresh-candidates" ${state.cash < 100 ? 'disabled' : ''}>↻ Renovar (100€)</button>
        </div>
        <div class="cards-grid-3">${candidatesHtml}</div>
      </section>
    `;
  }

  // =========================================================================
  // PESTAÑA 4: LA COMISARÍA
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
              ${active ? 'EN NÓMINA' : unlocked ? `Garito Nv.${c.requiredHq}` : `Requiere Nv.${c.requiredHq}`}
            </span>
          </div>
          <p class="card-desc">${esc(c.benefit)}</p>
          <div class="card-meta">
            ${
              active
                ? `Cobertura: <strong data-countdown="${until}">${formatDuration(until - ts)}</strong> · <span style="color:#fca5a5">+15% Calor si caduca</span>`
                : `Soborno: <strong>${c.cost.toLocaleString('es-ES')}€ / ${c.durationLabel}</strong>`
            }
          </div>
          <div class="card-footer">
            <span class="mono-tag">${c.cost.toLocaleString('es-ES')}€</span>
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
            <span class="level-badge">${op.cost.toLocaleString('es-ES')}€</span>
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
  // PESTAÑA 5: MAPA Y FACCIONES (ERA 2+)
  // =========================================================================
  function renderTabMapa(state, ts) {
    if (!isTabUnlocked(state, 'mapa')) {
      return `<div class="card highlight-amber"><h3 class="section-title">🔒 Mapa de la Ciudad y Facciones (Era III)</h3><p class="card-desc">Sube <strong>El Garito a Nivel 2</strong> (o alcanza <strong>40 de Respeto</strong>) para disputar los 6 distritos a las 4 facciones de la ciudad.</p></div>`;
    }

    let dailyTaxSum = 0;
    const mapPinsHtml = IC.Catalog.DISTRICTS.map((d) => {
      const pos = DISTRICT_POSITIONS[d.id];
      const ctrl = state.districtControl[d.id] || 0;
      const faction = IC.Catalog.FACTIONS[d.faction];
      dailyTaxSum += Math.round((d.maxDailyTax * ctrl) / 100);
      const isSelected = selectedDistrictId === d.id;

      const precintado =
        state.police.activeEffects.precintar &&
        state.police.activeEffects.precintar.factionId === d.faction &&
        state.police.activeEffects.precintar.endsAt > ts;
      const captura =
        state.police.activeEffects.orden_captura &&
        state.police.activeEffects.orden_captura.factionId === d.faction &&
        state.police.activeEffects.orden_captura.endsAt > ts;

      const r = 23;
      const circ = 2 * Math.PI * r;
      const dashOffset = circ - (ctrl / 100) * circ;

      return `
        <button class="map-pin ${isSelected ? 'selected' : ''}" style="left:${pos.left};top:${pos.top}" data-action="select-district" data-id="${d.id}">
          ${captura ? '<span class="map-pin-alert">🎯 CAPTURA</span>' : precintado ? '<span class="map-pin-alert">🚧 PRECINTADO</span>' : ''}
          <div class="map-ring-wrap">
            <svg class="map-ring-svg" viewBox="0 0 56 56">
              <circle cx="28" cy="28" r="${r}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="5"></circle>
              <circle cx="28" cy="28" r="${r}" fill="none" stroke="${faction.color}" stroke-width="5" stroke-dasharray="${circ}" stroke-dashoffset="${dashOffset}" stroke-linecap="round"></circle>
            </svg>
            <span class="map-ring-pct">${ctrl}%</span>
          </div>
          <span class="map-pin-label">${esc(d.name)}</span>
        </button>
      `;
    }).join('');

    const selD = IC.Catalog.DISTRICTS.find((d) => d.id === selectedDistrictId) || IC.Catalog.DISTRICTS[0];
    const selCtrl = state.districtControl[selD.id] || 0;
    const selFaction = IC.Catalog.FACTIONS[selD.faction];
    const selDaily = Math.round((selD.maxDailyTax * selCtrl) / 100);
    const disabledAll = selCtrl >= 100 || state.injuredUntil > ts;
    const nextTaxIn = Math.max(1, 86400 - ((ts - state.lastTaxTs) % 86400));

    const factionsHtml = Object.values(IC.Catalog.FACTIONS)
      .map((f) => {
        const val = state.factions[f.id] || 0;
        const st = affinityDescriptor(val);
        const pct = Math.round(((val + 100) / 200) * 100);
        const fantasmaBtn =
          f.id === 'fantasmas'
            ? `<button class="btn btn-green btn-sm" style="width:100%" data-action="fantasmas-clean" ${val >= 15 && state.cash >= 450 && state.heat > 0 ? '' : 'disabled'}>Borrar -25% Calor (450€)</button>`
            : '';

        return `
          <div class="card">
            <div class="card-top">
              <div><h4 class="card-title" style="color:${f.color}">${esc(f.name)}</h4><span class="muted-sm">${esc(f.archetype)}</span></div>
              <span class="tag ${st.cls}">${st.label} (${val > 0 ? '+' : ''}${val})</span>
            </div>
            <p class="card-desc">${esc(f.desc)}</p>
            <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${f.color}"></div></div>
            ${fantasmaBtn ? `<div class="card-footer">${fantasmaBtn}</div>` : ''}
          </div>
        `;
      })
      .join('');

    return `
      <div class="scene-stage phase-${IC.State.getDayPhase(state.worldMinutes || 570).id}">
        <img class="scene-stage-img" src="assets/scene_mapa.jpg" alt="Mapa de la ciudad" />
        <div class="scene-vignette"></div>
        <canvas class="rain-canvas" data-rain="1"></canvas>
        <div class="stage-hud-overlay">
          <div class="stage-title-pill">
            <h2>MAPA DE DOMINIO CRIMINAL</h2>
            <span>Impuesto diario: ${dailyTaxSum.toLocaleString('es-ES')}€/día · Cobro en <strong data-countdown="${ts + nextTaxIn}">${formatDuration(nextTaxIn)}</strong></span>
          </div>
          <div class="stage-actions-pill">
            <button class="btn btn-green btn-sm" data-action="collect-tax" ${state.pendingDistrictTax <= 0 ? 'disabled' : ''}>
              💵 Cobrar (${Math.floor(state.pendingDistrictTax).toLocaleString('es-ES')}€)
            </button>
          </div>
        </div>
        ${mapPinsHtml}
      </div>

      <div class="card highlight-amber">
        <div class="card-top">
          <div><h4 class="card-title">📍 ${esc(selD.name)}</h4><p class="card-desc">${esc(selD.desc)}</p></div>
          <span class="tag" style="color:${selFaction.color}">${esc(selFaction.name)}</span>
        </div>
        <div class="progress-wrap">
          <div class="progress-labels">
            <span>Control: <strong>${selCtrl}%</strong></span>
            <span>Impuesto: ${selDaily.toLocaleString('es-ES')}€ / ${selD.maxDailyTax.toLocaleString('es-ES')}€ día</span>
          </div>
          <div class="progress-bar"><div class="progress-fill green" style="width:${selCtrl}%"></div></div>
        </div>
        <div class="card-footer">
          <div class="btn-row">
            <button class="btn btn-secondary btn-sm" data-action="expand-district" data-id="${selD.id}" data-mode="negociar" ${disabledAll || state.energy < 12 || state.cash < 350 ? 'disabled' : ''}>🤝 Negociar (12⚡ 350€)</button>
            <button class="btn btn-amber btn-sm" data-action="expand-district" data-id="${selD.id}" data-mode="presionar" ${disabledAll || state.energy < 18 || state.cash < 150 ? 'disabled' : ''}>🕵 Presionar (18⚡ 150€)</button>
            <button class="btn btn-danger btn-sm" data-action="expand-district" data-id="${selD.id}" data-mode="golpe" ${disabledAll || state.energy < 24 ? 'disabled' : ''}>⚔ Golpe (24⚡)</button>
          </div>
        </div>
      </div>

      <div class="cards-grid-4">${factionsHtml}</div>
    `;
  }

  // =========================================================================
  // PESTAÑA 6: RUTAS GLOBALES — MODO EL PATRÓN (AVIONETAS Y NARCOSUBMARINOS)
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
            Sube <strong>El Garito a Nivel 3</strong> (o alcanza <strong>90 de Respeto</strong>) para desbloquear la exportación intercontinental de <strong>toneladas</strong> en Lanchas Rápidas, Avionetas Cessna, Contenedores y <strong>Narcosubmarinos Artesanales</strong> hacia Miami, Nueva York, Madrid/Galicia, Róterdam, Ciudad de México y Tokio.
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
            <span class="tag ${unlocked ? 'tag-green' : ''}">${unlocked ? `${v.capacityTons} t` : `🔒 ${v.unlockCost.toLocaleString('es-ES')}€`}</span>
          </div>
          <p class="card-desc">${esc(v.desc)}</p>
          <div class="pill-stats-row">
            <span class="stat-pill amber">⏱ ~${v.durationSecs}s</span>
            <span class="stat-pill">Gasto: ${v.runCost.toLocaleString('es-ES')}€</span>
            <span class="stat-pill red">Riesgo base ${Math.round(v.baseRisk * 100)}%</span>
          </div>
          ${
            !unlocked
              ? `<div class="card-footer">
                   <button class="btn btn-amber btn-sm" style="width:100%" data-action="unlock-vehicle" data-id="${v.id}" ${state.cash < v.unlockCost ? 'disabled' : ''}>
                     Comprar ${v.icon} (${v.unlockCost.toLocaleString('es-ES')}€)
                   </button>
                 </div>`
              : ''
          }
        </div>
      `;
    }).join('');

    return `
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
        <div class="stage-hud-overlay">
          <div class="stage-title-pill">
            <h2>✈ RADAR DE EXPORTACIÓN INTERNACIONAL</h2>
            <span>Almacén: <strong>${state.exports.tonsStock.toFixed(2)} t</strong> (+${IC.State.getHourlyTonsProduction(state)} t/h) · Envíos en curso: ${state.exports.activeShipments.length}/3</span>
          </div>
          <div class="stage-actions-pill">
            <button class="btn btn-secondary btn-sm" data-action="buy-tons" data-id="1" ${state.cash < 4200 ? 'disabled' : ''}>+1 t (4.200€)</button>
            <button class="btn btn-amber btn-sm" data-action="buy-tons" data-id="5" ${state.cash < 21000 ? 'disabled' : ''}>+5 t (21.000€)</button>
          </div>
        </div>
        <div class="origin-beacon" style="left:${(orig.x / 1000) * 100}%;top:${(orig.y / 500) * 100}%" title="Tu Cártel"></div>
        ${destPinsHtml}
        ${movingBlipsHtml}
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
          <span class="tag tag-green">${selDest.pricePerTon.toLocaleString('es-ES')}€ / tonelada</span>
        </div>
        <div class="pill-stats-row">
          <span class="stat-pill amber">Transporte: ${selVeh.icon} ${esc(selVeh.name)} (${selVeh.capacityTons} t)</span>
          <span class="stat-pill green">Cobro estimado: ${estPayout.toLocaleString('es-ES')}€${prefMult > 1 ? ' (+10% ruta ideal)' : ''}</span>
          <span class="stat-pill red">Riesgo Aduana/Radar: ${Math.round(estRisk * 100)}%</span>
          <span class="stat-pill">Logística: ${selVeh.runCost.toLocaleString('es-ES')}€</span>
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

  function renderActiveTab(state, now) {
    const ts = now || IC.State.nowSec();
    const container = document.getElementById('tab-content');
    if (activeTab === 'sede') container.innerHTML = renderTabSede(state, ts);
    else if (activeTab === 'encargos') container.innerHTML = renderTabEncargos(state, ts);
    else if (activeTab === 'banda') container.innerHTML = renderTabBanda(state, ts);
    else if (activeTab === 'comisaria') container.innerHTML = renderTabComisaria(state, ts);
    else if (activeTab === 'mapa') container.innerHTML = renderTabMapa(state, ts);
    else if (activeTab === 'exportar') container.innerHTML = renderTabExportar(state, ts);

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
      baseStrip.textContent = `Cargamento en juego: ${pending.exportShipment.tons} t · Valor total: ${pending.exportShipment.payout.toLocaleString('es-ES')}€`;
    } else if (pending.eventId === 'traicion_tuerto') {
      baseStrip.textContent = 'PUNTO DE INFLEXIÓN: Sobrevive para romper con El Tuerto y fundar tu propio Cártel.';
    } else {
      baseStrip.textContent = `Botín base: +${(pending.baseReward || 0).toLocaleString('es-ES')}€ · Calor base: +${pending.baseHeat || 0}%`;
    }

    const optsHost = document.getElementById('event-options');
    let anyUnlocked = false;
    const buttons = ev.options.map((opt) => {
      const ok = opt.check(state, eff, ts);
      if (ok) anyUnlocked = true;
      const fxParts = [];
      if (opt.effects.cash) {
        fxParts.push(opt.effects.cash > 0 ? `+${opt.effects.cash.toLocaleString('es-ES')}€` : `-${Math.abs(opt.effects.cash).toLocaleString('es-ES')}€`);
      }
      if (opt.effects.tons) fxParts.push(`+${opt.effects.tons} t`);
      if (opt.effects.unlockCartel) fxParts.push('🔥 Funda tu Cártel');
      if (opt.effects.exportOutcome === 'full') fxParts.push('100% del cargamento');
      if (opt.effects.exportOutcome === 'partial') fxParts.push('80% del cargamento');
      if (opt.effects.exportOutcome === 'half') fxParts.push('50% del cargamento');
      if (opt.effects.moral) fxParts.push(`${opt.effects.moral > 0 ? '+' : ''}${opt.effects.moral} Moral`);
      if (opt.effects.respect) fxParts.push(`+${opt.effects.respect} Resp`);
      if (opt.effects.heat) fxParts.push(`+${opt.effects.heat}% Calor`);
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
    if (summary.vaultAdded >= 1) items.push(`🏪 Caja Tapadera: +${Math.floor(summary.vaultAdded).toLocaleString('es-ES')}€`);
    if (summary.tonsProduced > 0) items.push(`📦 Producción del cártel: +${summary.tonsProduced} t`);
    if (summary.heatReduced > 0) items.push(`❄ Calor reducido: -${summary.heatReduced}%`);
    if (summary.buildingCompleted) items.push(`🏛 Obra terminada: ${summary.buildingCompleted}`);
    if (summary.exportsCompleted > 0) items.push(`✈ ${summary.exportsCompleted} exportación(es) completadas: +${summary.exportsCash.toLocaleString('es-ES')}€`);
    if (summary.jobReady) items.push(`📋 Encuentro listo: "${summary.jobReady}"`);
    if (summary.routesCompleted > 0) items.push(`👥 Sicarios completaron ${summary.routesCompleted} ruta(s): +${summary.routesCash.toLocaleString('es-ES')}€`);
    if (summary.workerSalesCash > 0) items.push(`📦 Tus trabajadores vendieron ${IC.State.formatWeight(summary.workerSalesGrams)} por +${summary.workerSalesCash.toLocaleString('es-ES')}€ (listos para cobrar en Tu Banda)`);
    if (summary.promotions.length > 0) items.push(`★ Lugartenientes ascendidos: ${summary.promotions.join(', ')}`);
    if (summary.taxAccrued > 0) items.push(`🗺 Impuestos territoriales: +${summary.taxAccrued.toLocaleString('es-ES')}€`);
    if (summary.bribesExpired.length > 0) items.push(`⚠ Sobornos caducados (+15% Calor): ${summary.bribesExpired.join(', ')}`);
    if (summary.betrayals.length > 0) summary.betrayals.forEach((b) => items.push(`🗡 ${b}`));
    if (summary.raidTriggered) items.push(`🚨 ¡REDADA AUTOMÁTICA! Perdiste ${summary.raidTriggered.lostCash.toLocaleString('es-ES')}€ (40%).`);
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
          const envId = el.getAttribute('data-vgrow-fill');
          const b = state.grow[envId];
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

  function selectDistrict(id, state) {
    selectedDistrictId = id;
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

  function triggerPhoneBuzz() {
    ['burner-phone', 'btn-toggle-phone'].forEach((elId) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.classList.remove('buzzing');
      void el.offsetWidth;
      el.classList.add('buzzing');
      setTimeout(() => el.classList.remove('buzzing'), 550);
    });
  }

  function togglePhoneDrawer(forceOpen) {
    const drawer = document.getElementById('burner-phone');
    if (!drawer) return;
    if (typeof forceOpen === 'boolean') {
      drawer.classList.toggle('hidden', !forceOpen);
    } else {
      drawer.classList.toggle('hidden');
    }
    if (drawer.classList.contains('hidden')) hideWeedTooltip();
  }

  function updateNegotiationDraft(state, msgId, patch) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg) return;
    const d = getOrInitDraft(state, msg);
    if (!d) return;
    const inv = state.street.inventory || [];

    if (patch.preset) {
      if (patch.preset === 'requested') {
        const reqS = msg.requestedStrainId || 'og_kush';
        const match = inv.find((l) => l.strainId === reqS);
        if (match) {
          d.strainId = match.strainId;
          d.qualityId = match.qualityId;
          d.grams = Math.max(1, Math.min(match.grams, msg.requestedGrams || 2));
          d.price = d.grams * IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId);
          d.pitchTone = (IC.Catalog.WEED_QUALITIES[d.qualityId]?.tier || 0) >= 2 ? 'premium' : 'normal';
        }
      } else if (patch.preset === 'alt') {
        const reqS = msg.requestedStrainId || 'og_kush';
        const others = inv.filter((l) => l.strainId !== d.strainId || l.qualityId !== d.qualityId);
        const alt = others.find((l) => l.strainId !== reqS) || others[0] || inv[0];
        if (alt) {
          d.strainId = alt.strainId;
          d.qualityId = alt.qualityId;
          d.grams = Math.max(1, Math.min(alt.grams, msg.requestedGrams || 2));
          d.price = d.grams * IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId);
          d.pitchTone = (IC.Catalog.WEED_QUALITIES[d.qualityId]?.tier || 0) >= 2 ? 'premium' : 'normal';
        }
      } else if (patch.preset === 'premium') {
        d.pitchTone = d.pitchTone === 'premium' ? 'normal' : 'premium';
        const qTier = IC.Catalog.WEED_QUALITIES[d.qualityId]?.tier || 0;
        if (d.pitchTone === 'premium') {
          const targetUnit =
            qTier >= 2
              ? IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId)
              : IC.Catalog.getStreetPricePerGram(d.strainId, 'buena');
          d.price = Math.max(2, d.grams * targetUnit);
        } else {
          d.price = Math.max(2, d.grams * IC.Catalog.getStreetPricePerGram(d.strainId, 'neutra'));
        }
      } else if (patch.preset === 'fair') {
        const qTier = IC.Catalog.WEED_QUALITIES[d.qualityId]?.tier || 0;
        d.pitchTone = qTier >= 2 ? 'premium' : 'normal';
        d.price = Math.max(2, d.grams * IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId));
      } else if (patch.preset === 'push') {
        const fair = d.grams * IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId);
        d.price = Math.max(fair + 1, Math.round(fair * 1.2));
      } else if (patch.preset === 'deal') {
        const fair = d.grams * IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId);
        d.price = Math.max(2, Math.round(fair * 0.85));
      } else if (patch.preset === 'short-lie') {
        d.shortMode = 'white_lie';
      } else if (patch.preset === 'short-reserved') {
        d.shortMode = 'reserved';
      }
    }

    if (patch.lotVal) {
      const [strainId, qualityId] = patch.lotVal.split('|');
      d.strainId = strainId;
      d.qualityId = qualityId;
      const lot = inv.find((l) => l.strainId === strainId && l.qualityId === qualityId);
      if (lot) {
        d.grams = Math.min(d.grams, lot.grams);
        d.price = d.grams * IC.Catalog.getStreetPricePerGram(strainId, qualityId);
        d.pitchTone = (IC.Catalog.WEED_QUALITIES[qualityId]?.tier || 0) >= 2 ? 'premium' : 'normal';
      }
    }
    if (typeof patch.deltaGrams === 'number') {
      const lot = inv.find((l) => l.strainId === d.strainId && l.qualityId === d.qualityId);
      const maxG = lot ? lot.grams : 1;
      const nextG = IC.State.clamp(d.grams + patch.deltaGrams, 1, maxG);
      if (nextG !== d.grams) {
        d.grams = nextG;
        d.price = d.grams * IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId);
      }
    }
    if (typeof patch.deltaPrice === 'number') {
      d.price = Math.max(1, d.price + patch.deltaPrice);
    }
    renderPhone(state, IC.State.nowSec());
  }

  function getNegotiationDraft(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    return msg ? getOrInitDraft(state, msg) : null;
  }

  function renderBackpackModal(state) {
    const modal = document.getElementById('modal-backpack');
    const body = document.getElementById('backpack-modal-body');
    if (!modal || !body) return;

    const slots = IC.State.getSlots(state);
    const used = IC.State.getOccupiedSlotCount(state);
    const totalG = IC.State.getTotalBackpackUnits(state);
    const hasEmpty = used < IC.State.BACKPACK_SLOTS;
    const totalValue = slots.reduce(
      (sum, sl) => sum + (sl && sl.grams > 0 ? sl.grams * IC.State.getSlotUnitValue(sl) : 0),
      0
    );

    const countEl = document.getElementById('bp-slot-count');
    const weightEl = document.getElementById('bp-total-weight');
    if (countEl) countEl.textContent = `${used}/9 slots`;
    if (weightEl) weightEl.textContent = IC.State.formatWeight(totalG);

    if (selectedBackpackSlot < 0 || !slots[selectedBackpackSlot]) {
      selectedBackpackSlot = slots.findIndex((s) => s && s.grams > 0);
    }

    const gridHtml = slots
      .map((sl, idx) => {
        const numStr = String(idx + 1).padStart(2, '0');
        if (!sl || sl.grams <= 0) {
          return `
            <div class="bp-slot empty" title="Compartimento ${numStr} libre">
              <span class="bp-slot-num">${numStr}</span>
              <span class="bp-empty-plus">+</span>
            </div>
          `;
        }
        if (IC.State.isContrabandSlot(sl)) {
          const item = IC.Catalog.CONTRABAND_CATALOG[sl.itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
          const isSel = selectedBackpackSlot === idx;
          return `
            <button
              class="bp-slot occupied ${isSel ? 'selected' : ''}"
              style="--q-color:${item.color};--q-bg:${item.bg}"
              data-action="select-bp-slot"
              data-id="${idx}"
            >
              <span class="bp-slot-num">${numStr}</span>
              <span class="bp-slot-qdot" style="background:${item.color}" title="Tier ${item.tier}"></span>
              <div class="bp-slot-art">${renderContrabandIconSvg(sl.itemId, 40)}</div>
              <div class="bp-slot-footer">
                <div class="bp-slot-name">${esc(item.name)}</div>
                <div class="bp-slot-weight-row">
                  <span class="bp-weight-pill">${IC.State.formatSlotAmount(sl)}</span>
                  <span class="bp-val-mini">~${(sl.grams * item.baseValue).toLocaleString('es-ES')}€</span>
                </div>
              </div>
            </button>
          `;
        }
        const st = IC.Catalog.WEED_STRAINS[sl.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
        const q = IC.Catalog.WEED_QUALITIES[sl.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
        const ppg = IC.Catalog.getStreetPricePerGram(sl.strainId, sl.qualityId);
        const isSel = selectedBackpackSlot === idx;
        return `
          <button
            class="bp-slot occupied ${isSel ? 'selected' : ''}"
            style="--q-color:${q.color};--q-bg:${q.bg}"
            data-action="select-bp-slot"
            data-id="${idx}"
          >
            <span class="bp-slot-num">${numStr}</span>
            <span class="bp-slot-qdot" style="background:${q.color}" title="${esc(q.name)}"></span>
            <div class="bp-slot-art">${renderWeedIconSvg(sl.strainId, sl.qualityId, 40)}</div>
            <div class="bp-slot-footer">
              <div class="bp-slot-name">${esc(st.name)}</div>
              <div class="bp-slot-weight-row">
                <span class="bp-weight-pill">${IC.State.formatWeight(sl.grams)}</span>
                <span class="bp-val-mini">~${(sl.grams * ppg).toLocaleString('es-ES')}€</span>
              </div>
            </div>
          </button>
        `;
      })
      .join('');

    let inspectorHtml = `
      <div class="bp-inspector bp-inspector-empty">
        <div style="font-size:2rem;opacity:0.6">🎒</div>
        <strong style="color:#fde68a;font-size:0.9rem">Mochila Clandestina</strong>
        <p class="muted-sm" style="margin:0;text-align:center">
          9 compartimentos con <strong>stack infinito</strong>. Al pasar de 999g se convierte automáticamente en <strong>kg</strong>. Selecciona cualquier bolsa para dividirla o juntarla.
        </p>
      </div>
    `;

    const sel = selectedBackpackSlot >= 0 ? slots[selectedBackpackSlot] : null;
    if (sel && sel.grams > 0) {
      const isContra = IC.State.isContrabandSlot(sel);
      const itemDef = isContra ? IC.Catalog.CONTRABAND_CATALOG[sel.itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank : null;
      const st = !isContra ? IC.Catalog.WEED_STRAINS[sel.strainId] || IC.Catalog.WEED_STRAINS.og_kush : null;
      const q = !isContra ? IC.Catalog.WEED_QUALITIES[sel.qualityId] || IC.Catalog.WEED_QUALITIES.neutra : null;
      const accentCol = isContra ? itemDef.color : q.color;
      const accentBg = isContra ? itemDef.bg : q.bg;
      const titleStr = isContra ? itemDef.name : st.name;
      const badgeStr = isContra ? `Tier ${itemDef.tier} · Contrabando` : `${q.stars} ${q.name}`;
      const ppg = IC.State.getSlotUnitValue(sel);
      const unitStr = isContra ? itemDef.unit : 'g';
      const dupCount = slots.filter((s) =>
        isContra
          ? IC.State.isContrabandSlot(s) && s.itemId === sel.itemId
          : s && !IC.State.isContrabandSlot(s) && s.strainId === sel.strainId && s.qualityId === sel.qualityId
      ).length;
      const remGrams = sel.grams % 1000;
      const wholeKgs = Math.floor(sel.grams / 1000);
      const canSplit = hasEmpty && sel.grams >= 2;

      inspectorHtml = `
        <div class="bp-inspector" style="--q-color:${accentCol};--q-bg:${accentBg}">
          <div class="bp-insp-hero">
            <div class="bp-insp-icon">${isContra ? renderContrabandIconSvg(sel.itemId, 52) : renderWeedIconSvg(sel.strainId, sel.qualityId, 52)}</div>
            <div style="min-width:0;flex:1">
              <div class="mono-tag" style="font-size:0.65rem">COMPARTIMENTO #${String(selectedBackpackSlot + 1).padStart(2, '0')}</div>
              <div class="bp-insp-title">${esc(titleStr)}</div>
              <div style="display:flex;align-items:center;gap:6px;margin-top:3px;flex-wrap:wrap">
                <span class="tag" style="color:${accentCol};border-color:${accentCol}">${esc(badgeStr)}</span>
                <span class="mono-tag">${ppg}€/${unitStr}</span>
              </div>
            </div>
          </div>

          <div class="bp-insp-metrics">
            <div class="bp-metric-box">
              <span class="mono-tag">CANTIDAD</span>
              <strong style="color:#fde68a;font-size:1rem">${IC.State.formatSlotAmount(sel)}</strong>
              ${!isContra && sel.grams > 999 ? `<small class="mono-tag">${sel.grams.toLocaleString('es-ES')}g</small>` : ''}
            </div>
            <div class="bp-metric-box">
              <span class="mono-tag">VALOR EST.</span>
              <strong style="color:#4ade80;font-size:1rem">${(sel.grams * ppg).toLocaleString('es-ES')}€</strong>
            </div>
          </div>

          ${
            isContra && state.era === 0
              ? `<div class="muted-sm" style="margin:0;color:#fde68a;font-size:0.72rem">💡 Aún no tienes compradores propios para ${esc(titleStr)}: llévaselo a un cártel en <strong>📦 Proveedores</strong> para que ellos lo distribuyan.</div>`
              : ''
          }

          <div class="bp-insp-section">
            <div class="mono-tag" style="margin-bottom:6px">DIVISIÓN RÁPIDA</div>
            <div class="btn-row">
              <button class="btn btn-amber btn-sm" style="flex:1" data-action="bp-split-half" data-id="${selectedBackpackSlot}" ${canSplit ? '' : 'disabled'}>
                ÷2 Mitad (${IC.State.formatSlotAmount({ ...sel, grams: Math.floor(sel.grams / 2) })})
              </button>
              ${
                unitStr === 'g' && sel.grams > 1000
                  ? `<button class="btn btn-secondary btn-sm" style="flex:1" data-action="bp-split-kg" data-id="${selectedBackpackSlot}" ${canSplit ? '' : 'disabled'}>
                       ${remGrams > 0 ? `⚖ ${wholeKgs}kg / ${remGrams}g` : '📦 Sacar 1 kg'}
                     </button>`
                  : ''
              }
            </div>
          </div>

          <div class="bp-insp-section">
            <div class="mono-tag" style="margin-bottom:6px">SEPARAR CANTIDAD EXACTA</div>
            <div class="bp-split-form">
              <input type="number" id="bp-split-amount" class="bp-num-input" min="0.001" step="any" placeholder="Ej: 5" ${canSplit ? '' : 'disabled'} />
              <select id="bp-split-unit" class="select-dark" ${canSplit ? '' : 'disabled'}>
                <option value="g">${unitStr === 'u' ? 'uds' : 'g'}</option>
                ${unitStr === 'g' ? '<option value="kg">kg</option>' : ''}
              </select>
              <button class="btn btn-amber btn-sm" style="flex:1" data-action="bp-split-custom" data-id="${selectedBackpackSlot}" ${canSplit ? '' : 'disabled'}>
                ✂ Separar
              </button>
            </div>
            ${!hasEmpty ? '<div class="muted-sm" style="margin:5px 0 0;color:#fca5a5;font-size:0.7rem">9/9 llenos: junta stacks iguales para hacer hueco.</div>' : ''}
          </div>

          <div class="btn-row" style="margin-top:auto">
            ${
              dupCount > 1
                ? `<button class="btn btn-green btn-sm" style="flex:1" data-action="bp-merge-slot" data-id="${selectedBackpackSlot}">🔗 Juntar iguales (${dupCount})</button>`
                : ''
            }
            ${
              state.era >= 1
                ? `<button class="btn btn-green btn-sm" style="flex:1" data-action="bp-go-banda">👥 Repartir a Banda</button>`
                : ''
            }
          </div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="bp-case-layout">
        <div class="bp-leather-tray">
          <div class="backpack-grid">${gridHtml}</div>
          <div class="bp-tray-footer">
            <span class="mono-tag">Espacio: <strong>${used}/9</strong> · Stack ∞</span>
            <span class="mono-tag">Valor total mochila: <strong style="color:#4ade80">${totalValue.toLocaleString('es-ES')}€</strong></span>
          </div>
        </div>
        ${inspectorHtml}
      </div>
    `;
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
  }

  function renderDealerModal(state, empId, speakNow) {
    const modal = document.getElementById('modal-dealer');
    const body = document.getElementById('dealer-modal-body');
    if (!modal || !body) return;

    const id = empId || activeDealerId || 'tuerto';
    activeDealerId = id;
    const { def, rel } = IC.Actions.getDealerState(state, id);
    const vCurr = Math.floor(state.worldMinutes || 570);
    const tier = IC.Catalog.getTrustTierInfo(rel.trust);
    const eff = IC.State.getEffectiveStats(state);
    const maxCreditLimit = tier.maxCreditValue + Math.max(0, eff.labia - 3) * 8;
    const restockDay = IC.State.getVirtualDay(rel.nextRestockV || 1440);
    const restockHM = IC.State.formatVirtualHM(rel.nextRestockV || 1440);
    const stockList = Array.isArray(rel.stock) ? rel.stock : [];

    let selSlot = stockList.find((s) => s.slotId === selectedDealerSlotId && s.stockGrams > 0);
    if (!selSlot) {
      selSlot = stockList.find((s) => s.stockGrams > 0) || stockList[0] || null;
      selectedDealerSlotId = selSlot ? selSlot.slotId : null;
    }

    const invItemsHtml =
      stockList.length === 0
        ? '<div class="muted-sm">Ahora mismo no tiene género en el mostrador.</div>'
        : stockList
            .map((sl) => {
              if (IC.State.isContrabandSlot(sl)) {
          const item = IC.Catalog.CONTRABAND_CATALOG[sl.itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
          const isSel = selectedBackpackSlot === idx;
          return `
            <button
              class="bp-slot occupied ${isSel ? 'selected' : ''}"
              style="--q-color:${item.color};--q-bg:${item.bg}"
              data-action="select-bp-slot"
              data-id="${idx}"
            >
              <span class="bp-slot-num">${numStr}</span>
              <span class="bp-slot-qdot" style="background:${item.color}" title="Tier ${item.tier}"></span>
              <div class="bp-slot-art">${renderContrabandIconSvg(sl.itemId, 40)}</div>
              <div class="bp-slot-footer">
                <div class="bp-slot-name">${esc(item.name)}</div>
                <div class="bp-slot-weight-row">
                  <span class="bp-weight-pill">${IC.State.formatSlotAmount(sl)}</span>
                  <span class="bp-val-mini">~${(sl.grams * item.baseValue).toLocaleString('es-ES')}€</span>
                </div>
              </div>
            </button>
          `;
        }
        const st = IC.Catalog.WEED_STRAINS[sl.strainId] || IC.Catalog.WEED_STRAINS.og_kush;
              const q = IC.Catalog.WEED_QUALITIES[sl.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
              const isSel = selSlot && selSlot.slotId === sl.slotId;
              const unit5 = IC.Catalog.getDealerOfferPrice(sl.strainId, sl.qualityId, 5, rel.trust);
              const perG = (unit5 / 5).toFixed(1).replace('.0', '');
              const empty = sl.stockGrams <= 0;
              return `
                <button
                  class="dealer-inv-item ${isSel ? 'selected' : ''} ${empty ? 'empty-item' : ''}"
                  style="--q-color:${q.color};--q-bg:${q.bg}"
                  data-action="dealer-select-slot"
                  data-id="${sl.slotId}"
                >
                  <div style="display:flex;align-items:center;gap:8px">
                    <span class="weed-bag-icon">${renderWeedIconSvg(sl.strainId, sl.qualityId)}</span>
                    <div>
                      <div style="font-weight:800;font-size:0.84rem">${esc(st.name)} <span style="font-size:0.65rem;color:${(IC.Catalog.WEED_LINEAGES[st.lineage] || {}).color || '#4ade80'}">${(IC.Catalog.WEED_LINEAGES[st.lineage] || {}).icon || ''}</span></div>
                      <div style="font-size:0.7rem;color:${q.color}">${q.stars} ${esc(q.name)} · ~${perG}€/g</div>
                    </div>
                  </div>
                  <div style="text-align:right">
                    <div class="hotspot-stock-pill" style="margin:0">${empty ? 'Agotado' : `Stock: ${IC.State.formatWeight(sl.stockGrams)}`}</div>
                    <div class="mono-tag" style="margin-top:2px;font-size:0.65rem">5g = ${unit5}€</div>
                  </div>
                </button>
              `;
            })
            .join('');

    const visibleStrains = new Set(stockList.filter((s) => s.stockGrams > 0).map((s) => s.strainId));
    const missingStrains = Object.values(IC.Catalog.WEED_STRAINS).filter((s) => !visibleStrains.has(s.id));
    if (!selectedDealerAskStrain || visibleStrains.has(selectedDealerAskStrain) || !IC.Catalog.WEED_STRAINS[selectedDealerAskStrain]) {
      selectedDealerAskStrain = missingStrains[0] ? missingStrains[0].id : '';
    }
    const backroomHtml =
      missingStrains.length === 0
        ? '<span class="muted-sm" style="margin:0">Ya tiene todas las variedades sobre la mesa.</span>'
        : `<div class="dealer-backroom-row" style="align-items:center">
             <select class="select-dark" id="dealer-ask-select" style="flex:1;min-width:155px;font-size:0.74rem">
               ${renderStrainOptgroups(selectedDealerAskStrain, (s) => !visibleStrains.has(s.id))}
             </select>
             <button class="btn btn-secondary btn-sm" data-action="dealer-ask-strain" data-id="${esc(selectedDealerAskStrain)}">🔍 Preguntar trastienda</button>
           </div>`;

    const isTut0 = state.tutorialStep === 0 && def.id === 'tuerto';
    let tradeBoxHtml = '<div class="muted-sm" style="margin:0">Selecciona un lote con stock a la izquierda para negociar.</div>';

    if (selSlot && selSlot.stockGrams > 0) {
      const g = Math.max(1, Math.min(selSlot.stockGrams, dealerOrderGrams || 5));
      dealerOrderGrams = g;
      const stN = IC.Catalog.WEED_STRAINS[selSlot.strainId]?.name || 'Hierba';
      const qD = IC.Catalog.WEED_QUALITIES[selSlot.qualityId] || IC.Catalog.WEED_QUALITIES.neutra;
      const buyCost = IC.Catalog.getDealerOfferPrice(selSlot.strainId, selSlot.qualityId, g, rel.trust);
      const creditFee = tier.tier >= 2 ? 1.06 : 1.15;
      const creditCost = isTut0 && g === 5 ? 12 : Math.max(g * 2, Math.round(buyCost * creditFee));
      const wouldExceed = !isTut0 && (rel.debt || 0) + creditCost > maxCreditLimit;

      const qtyBtns = [1, 5, 10, 20]
        .filter((n) => n <= selSlot.stockGrams || n === 1)
        .map(
          (n) =>
            `<button class="gta-pill-btn ${g === Math.min(n, selSlot.stockGrams) ? 'active' : ''}" data-action="dealer-qty" data-grams="${Math.min(n, selSlot.stockGrams)}">${Math.min(n, selSlot.stockGrams)}g</button>`
        )
        .join('');

      tradeBoxHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
          <strong style="color:${qD.color};font-size:0.84rem">${esc(stN)} [${esc(qD.name)}] · ${g}g</strong>
          <div class="inline-pair" style="gap:4px">
            ${qtyBtns}
            <button class="gta-pill-btn ${g === selSlot.stockGrams ? 'active' : ''}" data-action="dealer-qty" data-grams="${selSlot.stockGrams}">Todo (${IC.State.formatWeight(selSlot.stockGrams)})</button>
          </div>
        </div>
        ${
          isTut0
            ? `<button class="btn btn-amber" style="width:100%" data-action="dealer-credit" data-id="${selSlot.slotId}" data-grams="5">
                 📌 Pedir 5g fiados de inicio (+12€ deuda · plazo 24h)
               </button>`
            : `<div class="btn-row">
                 <button class="btn btn-green btn-sm" style="flex:1" data-action="dealer-buy" data-id="${selSlot.slotId}" data-grams="${g}" ${state.cash < buyCost ? 'disabled' : ''}>
                   💵 Comprar ${g}g (${buyCost}€)
                 </button>
                 <button class="btn ${wouldExceed ? 'btn-danger' : 'btn-amber'} btn-sm" style="flex:1" data-action="dealer-credit" data-id="${selSlot.slotId}" data-grams="${g}" title="Límite actual según tu confianza: ${maxCreditLimit}€">
                   🤝 Pedir fiado (${creditCost}€ · ${tier.creditHours}h)
                 </button>
               </div>
               <div class="muted-sm" style="margin:0;font-size:0.7rem">
                 ${
                   wouldExceed
                     ? `<span style="color:#fca5a5">⚠ Supera tu límite de confianza (${maxCreditLimit}€). Si insistes lo rechazará y bajará tu confianza.</span>`
                     : `Límite fiado con ${esc(def.dealerName)}: <strong>${maxCreditLimit}€</strong> · Pagar antes del plazo sube mucho la confianza.`
                 }
               </div>`
        }
      `;
    }

    let debtBoxHtml = '';
    if ((rel.debt || 0) > 0) {
      const overdue = (rel.debtDueAtV || 0) > 0 && vCurr >= rel.debtDueAtV;
      const dueDay = rel.debtDueAtV ? IC.State.getVirtualDay(rel.debtDueAtV) : 0;
      const dueHM = rel.debtDueAtV ? IC.State.formatVirtualHM(rel.debtDueAtV) : '';
      const minsLeft = rel.debtDueAtV ? Math.max(0, rel.debtDueAtV - vCurr) : 0;
      debtBoxHtml = `
        <div class="dealer-action-box" style="border-color:${overdue ? 'var(--red)' : 'var(--amber)'}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <div>
              <strong style="color:${overdue ? '#fca5a5' : '#fde68a'};font-size:0.82rem">
                ${overdue ? '🚨 DEUDA VENCIDA' : '⏳ Deuda pendiente'}: ${rel.debt}€
              </strong>
              <div class="mono-tag" style="font-size:0.68rem">
                ${overdue ? 'Plazo superado — paga ya para recuperar trato' : `Plazo: Día ${dueDay} ${dueHM} (${Math.ceil(minsLeft / 60)}h restantes)`}
              </div>
            </div>
            <button class="btn btn-green btn-sm" data-action="dealer-pay-debt" data-id="${def.id}" ${state.cash < 1 ? 'disabled' : ''}>
              💶 Pagar (${Math.min(Math.floor(state.cash), rel.debt)}€)
            </button>
          </div>
        </div>
      `;
    }

    // Entrega de otras drogas / joyas al cártel para que su red las distribuya
    const contraSlots = IC.State.getContrabandSlots(state);
    const cartelDeliverHtml =
      contraSlots.length === 0
        ? ''
        : `
          <div class="dealer-action-box" style="border-color:rgba(168,85,247,0.55)">
            <div style="font-size:0.76rem;font-weight:800;color:#e9d5ff">📤 Entregar mercancía para que la distribuya este cártel</div>
            <div class="muted-sm" style="margin:0;font-size:0.68rem">Aún no tienes compradores propios para esto: dáselo a ${esc(def.dealerName)} y cobra al instante (+Confianza).</div>
            ${contraSlots
              .map((x) => {
                const it = IC.Catalog.CONTRABAND_CATALOG[x.sl.itemId];
                if (!it) return '';
                const pay = IC.Actions.getCartelContrabandOffer(def.id, x.sl.itemId, x.sl.grams, rel.trust);
                const pref = it.preferredCartel === def.id;
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                    <span style="font-size:0.74rem">${it.icon} <strong>${esc(it.name)}</strong> (${IC.State.formatSlotAmount(x.sl)})${pref ? ' <span class="tag tag-green" style="font-size:0.6rem">★ +20%</span>' : ''}</span>
                    <button class="btn btn-green btn-sm" data-action="dealer-deliver-contra" data-id="${x.idx}">📤 Entregar (+${pay.toLocaleString('es-ES')}€)</button>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;

    body.innerHTML = `
      <div class="modal-header-row" style="margin-bottom:10px">
        <div>
          <span class="stamp-amber" style="margin-bottom:2px">TRATO INDEPENDIENTE · ${esc(def.name.toUpperCase())}</span>
          <h2 class="modal-title" style="color:${def.color};font-size:1.25rem">${esc(def.dealerName)}</h2>
        </div>
        <div class="inline-pair">
          <span class="mono-tag">Tu efectivo: <strong style="color:#4ade80">${Math.floor(state.cash).toLocaleString('es-ES')}€</strong></span>
          <button class="btn btn-ghost btn-sm" data-action="close-dealer">✕</button>
        </div>
      </div>

      <div class="dealer-split">
        <div class="dealer-inv-pane">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:0.84rem;color:#fde68a">📦 Inventario del Proveedor</strong>
            <span class="mono-tag" style="font-size:0.66rem">Recarga: D${restockDay} ${restockHM}</span>
          </div>
          <div class="dealer-inv-grid">${invItemsHtml}</div>
          <div style="border-top:1px dashed var(--border-subtle);padding-top:8px;margin-top:auto">
            <div class="muted-sm" style="margin:0 0 5px;font-size:0.72rem">¿Un cliente te pide algo que no está en la mesa? Pregúntale:</div>
            ${backroomHtml}
          </div>
        </div>

        <div class="dealer-talk-pane" style="--dealer-col:${def.color}">
          <div class="dealer-portrait-stage">
            <div id="dealer-active-sprite-wrap">
              ${renderPersonSprite(def.id, { size: 86, mood: rel.lastMood || 'neutral', name: def.dealerName })}
            </div>
            <div style="flex:1;display:flex;flex-direction:column;gap:5px">
              <div style="font-weight:800;font-size:0.9rem">${esc(def.dealerName)}</div>
              <div class="mono-tag" style="font-size:0.7rem">${esc(def.dealerTitle || def.name)}</div>
              <div class="progress-wrap">
                <div class="progress-labels">
                  <span style="color:${tier.color}">Confianza: <strong>${rel.trust}/100 (${tier.label})</strong></span>
                </div>
                <div class="progress-bar" style="height:6px">
                  <div class="progress-fill" style="width:${rel.trust}%;background:${tier.color}"></div>
                </div>
              </div>
              <span class="tag" style="width:fit-content;color:${tier.color};border-color:${tier.color}">${tier.priceModLabel}</span>
            </div>
          </div>

          <div class="dealer-speech-box" id="dealer-speech-text">
            "${formatRichChatText(rel.lastDialogue || def.greeting || '¿Qué necesitas?')}"
          </div>

          ${debtBoxHtml}
          ${cartelDeliverHtml}

          <div class="dealer-action-box">
            ${tradeBoxHtml}
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');

    if (speakNow && IC.FX && IC.FX.triggerSpriteTalk) {
      const spriteEl = modal.querySelector('#dealer-active-sprite-wrap .npc-sprite-frame');
      IC.FX.triggerSpriteTalk(spriteEl, def.id, rel.lastDialogue || def.greeting || '¿Qué necesitas?', def.dealerName);
    }
  }

  function renderGrowShopModal(state) {
    const modal = document.getElementById('modal-growshop');
    const body = document.getElementById('growshop-modal-body');
    if (!modal || !body) return;

    const grow = state.grow || { seeds: {}, supplies: {}, upgrades: {} };
    const seeds = grow.seeds || {};
    const supplies = grow.supplies || {};
    const tab = activeGrowShopTab || 'supplies';

    const tabsHtml = `
      <div class="growshop-tabs">
        <button class="gta-pill-btn ${tab === 'supplies' ? 'active' : ''}" data-action="growshop-tab" data-id="supplies">🧪 Fertilizantes y Remedios</button>
        <button class="gta-pill-btn ${tab === 'seeds' ? 'active' : ''}" data-action="growshop-tab" data-id="seeds">🌱 Semillas (25)</button>
        <button class="gta-pill-btn ${tab === 'equip' ? 'active' : ''}" data-action="growshop-tab" data-id="equip">🛠 Equipo y Secado</button>
        <span class="tag tag-green" style="margin-left:auto">💵 ${Math.floor(state.cash).toLocaleString('es-ES')}€</span>
      </div>
    `;

    let contentHtml = '';
    if (tab === 'supplies') {
      const fertCards = ['fert_red', 'fert_blue', 'fert_green']
        .map((fid) => {
          const f = IC.Catalog.GROW_FERTILIZERS[fid];
          const owned = supplies[fid] || 0;
          return `
            <div class="growshop-card" style="border-top:3px solid ${f.color}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <strong style="color:${f.color};font-size:0.82rem">${esc(f.name)}</strong>
                <span class="mono-tag">Tienes: ${owned}</span>
              </div>
              <p class="muted-sm" style="margin:5px 0 8px;font-size:0.71rem">${esc(f.desc)}</p>
              <button class="btn btn-amber btn-sm" style="width:100%" data-action="buy-grow-supply" data-id="${f.id}" ${state.cash < f.cost ? 'disabled' : ''}>
                ${f.icon} Comprar bote (${f.cost}€)
              </button>
            </div>
          `;
        })
        .join('');

      const remCards = Object.values(IC.Catalog.GROW_REMEDIES)
        .map((r) => {
          const owned = supplies[r.id] || 0;
          return `
            <div class="growshop-card" style="border-left:3px solid ${r.color}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <strong style="color:${r.color};font-size:0.8rem">${r.icon} ${esc(r.name)}</strong>
                <span class="mono-tag">Tienes: ${owned}</span>
              </div>
              <p class="muted-sm" style="margin:4px 0 7px;font-size:0.7rem">${esc(r.desc)}</p>
              <button class="btn btn-secondary btn-sm" style="width:100%" data-action="buy-grow-supply" data-id="${r.id}" ${state.cash < r.cost ? 'disabled' : ''}>
                Comprar (${r.cost}€)
              </button>
            </div>
          `;
        })
        .join('');

      contentHtml = `
        <div class="growshop-section-title">🧪 3 Fertilizantes (Rojo = barato/+cantidad · Azul = rápido · Verde = caro/+calidad)</div>
        <div class="growshop-grid-3">${fertCards}</div>
        <div class="growshop-section-title" style="margin-top:12px">🩺 Productos contra Plagas y Enfermedades</div>
        <div class="growshop-grid-3">${remCards}</div>
      `;
    } else if (tab === 'seeds') {
      const groupsHtml = ['indica', 'sativa', 'hibrida']
        .map((linId) => {
          const lin = IC.Catalog.WEED_LINEAGES[linId];
          const envTag = lin.preferredEnv === 'indoor' ? '🏠 Interior' : lin.preferredEnv === 'outdoor' ? '☀️ Exterior' : '⚖️ Interior / Exterior';
          const list = Object.values(IC.Catalog.WEED_STRAINS).filter((s) => s.lineage === linId);
          return `
            <div class="growshop-section-title" style="color:${lin.color};margin-top:8px">
              ${lin.icon} ${esc(lin.name)} (${list.length}) — ${envTag}
            </div>
            <div class="growshop-seed-grid">
              ${list
                .map((st) => {
                  const p1 = IC.Catalog.getSeedPrice(st.id);
                  const p3 = Math.round(p1 * 3 * 0.9);
                  const owned = seeds[st.id] || 0;
                  return `
                    <div class="growshop-seed-row">
                      <div>
                        <strong style="font-size:0.76rem;color:${st.leafColor}">${esc(st.name)}</strong>
                        <div class="mono-tag" style="font-size:0.63rem">${st.prices.neutra}–${st.prices.excelente}€/g · Tienes: <strong style="color:#4ade80">${owned}</strong></div>
                      </div>
                      <div class="inline-pair" style="gap:4px">
                        <button class="btn btn-green btn-sm" style="padding:3px 7px;font-size:0.68rem" data-action="buy-grow-seed" data-id="${st.id}" data-qty="1" ${state.cash < p1 ? 'disabled' : ''}>+1 (${p1}€)</button>
                        <button class="btn btn-amber btn-sm" style="padding:3px 7px;font-size:0.68rem" data-action="buy-grow-seed" data-id="${st.id}" data-qty="3" ${state.cash < p3 ? 'disabled' : ''}>+3 (${p3}€)</button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `;
        })
        .join('');
      contentHtml = `<div class="growshop-scroll-area">${groupsHtml}</div>`;
    } else {
      const eqCards = Object.keys(IC.Catalog.GROW_EQUIPMENT)
        .map((eqId) => {
          const info = IC.Actions.getGrowEquipTier(state, eqId);
          return `
            <div class="growshop-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <strong style="font-size:0.8rem">${info.def.icon} ${esc(info.def.category)}</strong>
                <span class="tag ${info.next ? '' : 'tag-green'}">Nv.${info.lvl}/${info.def.tiers.length - 1}</span>
              </div>
              <div style="font-size:0.74rem;color:#fde68a;margin-top:4px">${esc(info.current.name)}</div>
              <p class="muted-sm" style="margin:3px 0 8px;font-size:0.68rem">${esc(info.current.desc)}</p>
              ${
                info.next
                  ? `<button class="btn btn-amber btn-sm" style="width:100%" data-action="buy-grow-equip" data-id="${eqId}" ${state.cash < info.next.cost ? 'disabled' : ''}>
                       ⬆ ${esc(info.next.name)} (${info.next.cost}€)
                     </button>
                     <div style="font-size:0.64rem;color:#86efac;margin-top:3px">${esc(info.next.desc)}</div>`
                  : '<span class="tag tag-green" style="width:100%;justify-content:center">✓ Equipo al máximo</span>'
              }
            </div>
          `;
        })
        .join('');

      const dryCards = ['indoor', 'outdoor']
        .map((envId) => {
          const dInfo = IC.Actions.getGrowDryingUpgrade(state, envId);
          const env = IC.Catalog.GROW_ENVIRONMENTS[envId];
          return `
            <div class="growshop-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <strong style="font-size:0.8rem;color:${env.color}">${env.icon} Secado ${envId === 'indoor' ? 'Interior' : 'Exterior'}</strong>
                <span class="tag ${dInfo.next ? '' : 'tag-green'}">Nv.${dInfo.lvl}/2</span>
              </div>
              <div style="font-size:0.74rem;color:#fde68a;margin-top:4px">${dInfo.current.icon} ${esc(dInfo.current.name)}</div>
              <p class="muted-sm" style="margin:3px 0 8px;font-size:0.68rem">${esc(dInfo.current.desc)}</p>
              ${
                dInfo.next
                  ? `<button class="btn btn-amber btn-sm" style="width:100%" data-action="upgrade-grow-drying" data-id="${envId}" ${state.cash < dInfo.next.cost ? 'disabled' : ''}>
                       ⬆ ${dInfo.next.icon} ${esc(dInfo.next.name)} (${dInfo.next.cost}€)
                     </button>
                     <div style="font-size:0.64rem;color:#86efac;margin-top:3px">${esc(dInfo.next.desc)}</div>`
                  : '<span class="tag tag-green" style="width:100%;justify-content:center">✓ Secado al máximo</span>'
              }
            </div>
          `;
        })
        .join('');

      contentHtml = `
        <div class="growshop-scroll-area">
          <div class="growshop-section-title">🛠 Regaderas, Macetas, Luces e Instalaciones</div>
          <div class="growshop-grid-2">${eqCards}${dryCards}</div>
        </div>
      `;
    }

    body.innerHTML = `${tabsHtml}${contentHtml}`;
    modal.classList.remove('hidden');
  }

  function openGrowShopModal(state, tab) {
    if (state.era === 0 && state.street.location !== 'growshop') {
      showToast('Ve primero al 🏪 Grow Shop en tu mapa del móvil para comprar.', 'error');
      return;
    }
    if (tab) activeGrowShopTab = tab;
    renderGrowShopModal(state);
    if (IC.FX && IC.FX.playVoiceSpeech) {
      IC.FX.playVoiceSpeech('nico_growshop', 'Buenas crack, ¿qué necesitas para las plantas hoy?', 'Nico');
    }
  }

  function closeGrowShopModal() {
    const modal = document.getElementById('modal-growshop');
    if (modal) modal.classList.add('hidden');
  }

  function setGrowShopTab(state, tab) {
    activeGrowShopTab = tab || 'supplies';
    renderGrowShopModal(state);
  }

  function openDealerModal(state, empId) {
    const { def } = IC.Actions.getDealerState(state, empId);
    if (state.respect < def.minRespect) {
      showToast(`Necesitas al menos ${def.minRespect} de Respeto para hablar con ${def.dealerName}.`, 'error');
      return;
    }
    selectedDealerSlotId = null;
    dealerOrderGrams = 5;
    renderDealerModal(state, empId, true);
  }

  function closeDealerModal() {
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

  function showIphoneNotification(msg) {
    if (!msg) return;
    const drawer = document.getElementById('burner-phone');
    const phoneOpen = drawer && !drawer.classList.contains('hidden');
    const host = document.getElementById(phoneOpen ? 'iphone-inscreen-notif' : 'iphone-banner-host');
    if (!host) return;

    const island = document.getElementById('iphone-dynamic-island');
    if (island) {
      island.classList.add('pulse');
      setTimeout(() => island.classList.remove('pulse'), 1400);
    }

    const threadKey = getChatThreadKey(msg);
    const snippet = (msg.text || '').length > 64 ? `${msg.text.slice(0, 64)}…` : msg.text || '';
    const el = document.createElement('button');
    el.className = 'iphone-push-banner';
    el.dataset.action = 'open-notif-chat';
    el.dataset.id = threadKey;
    el.innerHTML = `
      <div class="iphone-push-avatar">
        ${renderPersonSprite(threadKey, { size: 42, name: msg.sender })}
        <span class="iphone-push-appbadge">💬</span>
      </div>
      <div class="iphone-push-body">
        <div class="iphone-push-top">
          <span class="iphone-push-sender">${esc(msg.sender)}</span>
          <span class="iphone-push-now">ahora</span>
        </div>
        <div class="iphone-push-text">${esc(snippet)}</div>
      </div>
    `;
    host.prepend(el);
    while (host.children.length > 2) {
      host.lastElementChild.remove();
    }
    setTimeout(() => {
      if (!el.isConnected) return;
      el.classList.add('closing');
      setTimeout(() => el.remove(), 260);
    }, 5600);
  }

  function showIphonePlantReminder(alert) {
    if (!alert) return;
    const drawer = document.getElementById('burner-phone');
    const phoneOpen = drawer && !drawer.classList.contains('hidden');
    const host = document.getElementById(phoneOpen ? 'iphone-inscreen-notif' : 'iphone-banner-host');
    if (!host) return;

    const island = document.getElementById('iphone-dynamic-island');
    if (island) {
      island.classList.add('pulse');
      setTimeout(() => island.classList.remove('pulse'), 1400);
    }

    const el = document.createElement('button');
    el.className = 'iphone-push-banner';
    el.dataset.action = 'go-to-grow';
    el.innerHTML = `
      <div class="iphone-push-avatar" style="width:42px;height:42px;border-radius:10px;background:rgba(22,101,52,0.45);border:1px solid rgba(74,222,128,0.5);display:flex;align-items:center;justify-content:center;font-size:1.35rem;flex-shrink:0">
        ${alert.icon || '🌱'}
      </div>
      <div class="iphone-push-body">
        <div class="iphone-push-top">
          <span class="iphone-push-sender">${esc(alert.title || 'Recordatorio de Cultivo')}</span>
          <span class="iphone-push-now">ahora</span>
        </div>
        <div class="iphone-push-text">${esc(alert.text || '')}</div>
      </div>
    `;
    host.prepend(el);
    while (host.children.length > 2) {
      host.lastElementChild.remove();
    }
    setTimeout(() => {
      if (!el.isConnected) return;
      el.classList.add('closing');
      setTimeout(() => el.remove(), 260);
    }, 6400);
  }

  function openPhoneChat(state, threadKey) {
    openChatMsgId = threadKey;
    const unreadIds = [];
    (state.phone.messages || []).forEach((m) => {
      if (getChatThreadKey(m) === threadKey && m.kind === 'boss_note' && m.status === 'unread') {
        unreadIds.push(m.id);
      }
    });
    unreadIds.forEach((id) => {
      IC.Actions.markMessageRead(state, id);
      const m = state.phone.messages.find((x) => x.id === id);
      if (m) m.status = 'read';
    });
    state.phone.activeApp = 'chats';
    renderPhone(state, IC.State.nowSec());
    const body = document.getElementById('phone-screen-body');
    if (body) body.scrollTop = body.scrollHeight;
  }

  function closePhoneChat(state) {
    openChatMsgId = null;
    renderPhone(state, IC.State.nowSec());
  }

  IC.View = {
    renderAll,
    renderHeader,
    renderActiveTab,
    renderLog,
    renderPhone,
    showIphoneNotification,
    showIphonePlantReminder,
    openPhoneChat,
    closePhoneChat,
    renderBackpackModal,
    openBackpackModal,
    closeBackpackModal,
    selectBackpackSlot,
    renderDealerModal,
    openDealerModal,
    closeDealerModal,
    renderGrowShopModal,
    openGrowShopModal,
    closeGrowShopModal,
    setGrowShopTab,
    openGrowRoom: (state, envId) => {
      openGrowRoomEnv = envId || 'indoor';
      renderHeader(state, IC.State.nowSec());
      renderActiveTab(state, IC.State.nowSec());
    },
    closeGrowRoom: (state) => {
      openGrowRoomEnv = null;
      renderHeader(state, IC.State.nowSec());
      renderActiveTab(state, IC.State.nowSec());
    },
    getOpenGrowRoom: () => openGrowRoomEnv,
    selectDealerSlot,
    setDealerOrderGrams,
    getActiveDealerId: () => activeDealerId,
    triggerPhoneBuzz,
    togglePhoneDrawer,
    showWeedTooltip,
    positionWeedTooltip,
    hideWeedTooltip,
    updateNegotiationDraft,
    getNegotiationDraft,
    setLabStrain: (s) => { selectedLabStrainId = s; },
    setLabQuality: (q) => { selectedLabQualityId = q; },
    setLabContra: (c) => { selectedLabContraId = c; },
    getLabSelection: () => ({ strainId: selectedLabStrainId, qualityId: selectedLabQualityId, contraId: selectedLabContraId }),
    setGrowStrain: (envId, s) => {
      if (envId === 'indoor') selectedGrowIndoorStrain = s;
      else selectedGrowOutdoorStrain = s;
    },
    getGrowStrain: (envId) => (envId === 'indoor' ? selectedGrowIndoorStrain : selectedGrowOutdoorStrain),
    setGrowFert: (envId, f) => {
      if (envId === 'indoor') selectedGrowIndoorFert = f;
      else selectedGrowOutdoorFert = f;
    },
    getGrowFert: (envId) => (envId === 'indoor' ? selectedGrowIndoorFert : selectedGrowOutdoorFert),
    setDealerAskStrain: (s) => { selectedDealerAskStrain = s; },
    getDealerAskStrain: () => selectedDealerAskStrain,
    setCamoSlot: (idx) => { selectedCamoSlotIdx = Number(idx); },
    setCamoMethod: (m) => { selectedCamoMethodId = m; },
    setCamoDistrict: (d) => { selectedCamoDistrictId = d; },
    getCamoSelection: () => ({ slotIdx: selectedCamoSlotIdx, methodId: selectedCamoMethodId, districtId: selectedCamoDistrictId }),
    setBulkStrain: (s) => { selectedBulkStrainId = s; },
    setBulkQuality: (q) => { selectedBulkQualityId = q; },
    getBulkSelection: () => ({ strainId: selectedBulkStrainId, qualityId: selectedBulkQualityId }),
    setHustleLotSelection: (hustleId, val) => { selectedHustleLots[hustleId] = val; },
    getHustleLotSelection: (hustleId) => selectedHustleLots[hustleId] || 'auto',
    renderEventModal,
    showOfflineModal,
    showToast,
    updateCountdownsInPlace,
    setTab,
    selectBuilding,
    selectDistrict,
    selectExportDest,
    selectExportVehicle,
    getSelectedExportDest: () => selectedExportDestId,
    getSelectedExportVehicle: () => selectedExportVehicleId,
    getSelectedPoliceOpFaction: () => selectedPoliceOpFaction,
    setSelectedPoliceOpFaction: (fid) => { selectedPoliceOpFaction = fid; },
  };
})(window);
