// Imperio Criminal — ui/media.js
// Lo que se manda por el chat además de texto: fotos (un cogollo, la báscula, un porro, toda la mochila), audios y ubicaciones.
// Las fotos se componen con los cogollos de ui/plants.js sobre los fondos del juego; los estilos están en phone.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  const hash = (str) => IC.State.hashString(String(str));
  const strainOf = (id) => (IC.Catalog.WEED_STRAINS[id] ? id : 'og_kush');
  const qualityOf = (id) => (IC.Catalog.WEED_QUALITIES[id] ? id : 'neutra');
  const grams = (n) => Math.max(1, Math.floor(Number(n) || 1));

  // El dibujo grande de un cogollo pesa mucho: se guarda como imagen y en el chat solo va el enlace
  const urls = new Map();
  function budUrl(strainId, qualityId, size) {
    const key = `${strainId}|${qualityId}|${size}`;
    if (!urls.has(key)) {
      const svg = IC.Plants.renderBudIcon(strainId, qualityId, size).trim();
      urls.set(key, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
    }
    return urls.get(key);
  }
  const bud = (s, q, size, style) => `<img class="ph-bud" src="${budUrl(s, q, size)}" width="${size}" height="${size}" alt="" style="${style || ''}" />`;

  // Un montoncito: el mismo cogollo girado y a distinto tamaño, siempre igual para la misma foto
  function pile(s, q, n, seed, size) {
    let out = '';
    for (let i = 0; i < n; i++) {
      const h = hash(`${seed}|${i}`);
      const x = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2;
      out += bud(s, q, size, `--x:${Math.round(x * size * 0.62)}px;--y:${(i % 2) * -9 + (h % 7)}px;--r:${(h % 70) - 35}deg;--z:${0.88 + (h % 20) / 100}`);
    }
    return `<span class="ph-pile">${out}</span>`;
  }

  const JOINT = `
    <svg class="ph-joint" viewBox="0 0 150 90" aria-hidden="true">
      <ellipse cx="76" cy="66" rx="56" ry="19" fill="#23262a" stroke="#050505" stroke-width="3"/>
      <ellipse cx="76" cy="62" rx="44" ry="12.500" fill="#0f1113" stroke="#050505" stroke-width="2"/>
      <path d="M50 64q8-5 17-2t15 1q-4 6-16 6t-16-5z" fill="#6f6a62"/>
      <path d="M58 58 124 27q5-1 6 3 1 3-2 5L64 66q-6 0-6-8z" fill="#efe6d2" stroke="#050505" stroke-width="2.600" stroke-linejoin="round"/>
      <path d="m107 35 17-8q5-1 6 3 1 3-2 5l-17 8.500z" fill="#c79a52" stroke="#050505" stroke-width="2.200" stroke-linejoin="round"/>
      <path d="M72 55l24-11.500M74 60l20-9.500" stroke="#b7ab92" stroke-width="1.400" fill="none"/>
      <circle cx="60" cy="62" r="5.500" fill="#ff8a2b" stroke="#050505" stroke-width="2"/><circle cx="59" cy="61" r="2.200" fill="#ffe3a0"/>
      <path class="ph-smoke" d="M58 54C48 44 66 38 56 27S62 12 54 3" fill="none" stroke="#e9e4da" stroke-width="3.200" stroke-linecap="round" opacity=".55"/>
    </svg>`;

  // pic: { k: 'bud' | 'scale' | 'joint' | 'menu', s, q, g, lots }. Nada de aquí se pinta sin pasar por el catálogo
  function photo(pic, mine) {
    if (pic.k === 'menu') {
      const lots = (Array.isArray(pic.lots) ? pic.lots : []).slice(0, 9);
      const cells = lots
        .map(([s, q, unit]) => {
          const id = strainOf(s);
          const ql = qualityOf(q);
          return `<span style="--q:${IC.Catalog.WEED_QUALITIES[ql].color}">${bud(id, ql, 58)}<b>${esc(IC.Catalog.WEED_STRAINS[id].name)}</b><i>${grams(unit)} €/g</i></span>`;
        })
        .join('');
      return `<span class="ph-photo is-menu ${lots.length === 2 || lots.length === 4 ? 'two' : ''}">${cells}</span>`;
    }
    const s = strainOf(pic.s);
    const q = qualityOf(pic.q);
    const g = grams(pic.g);
    const seed = `${s}|${q}|${g}`;
    const alt = `Foto: ${IC.Catalog.WEED_STRAINS[s].name}`;
    const shot = pic.k === 'scale' ? 'scale' : pic.k === 'joint' ? 'joint' : mine ? ['one', 'zip', 'scale'][hash(seed) % 3] : 'one';
    const inner =
      shot === 'scale'
        ? `<span class="ph-scale">${pile(s, q, Math.min(5, g), seed, g > 3 ? 54 : 64)}<em><b>${g},0</b> g</em></span>`
        : shot === 'zip'
        ? `<span class="ph-zip" style="--q:${IC.Catalog.WEED_QUALITIES[q].color}">${pile(s, q, Math.min(4, Math.max(2, g)), seed, 72)}</span>`
        : shot === 'joint'
        ? `${JOINT}${bud(s, q, 58, 'position:absolute;left:12px;bottom:6px')}`
        : bud(s, q, 140, `--r:${(hash(seed) % 50) - 25}deg`);
    return `<span class="ph-photo is-${shot} ${mine ? 'mine' : `at-${hash(seed) % 2}`}" role="img" aria-label="${esc(alt)}">${inner}</span>`;
  }

  // --- AUDIOS ---
  // Hay gente que lo manda todo por audio y gente que no manda ni uno. Sale de la persona y la frase, así que no cambia
  function isVoice(who, text, v) {
    if (!text || text.length < 48) return false;
    const talker = hash(`${who}|audios`) % 100 < 30;
    return hash(`${who}|${text}|${v}`) % 100 < (talker ? 60 : 6);
  }

  const secondsOf = (text) => Math.max(2, Math.round(text.length / 21));

  function voice(who, name, text, html) {
    const secs = secondsOf(text);
    const bars = Array.from({ length: 30 }, (_, i) => `<i style="height:${18 + (hash(`${text.length}|${who}|${i}`) % 82)}%"></i>`).join('');
    return `
      <button class="ph-voice" data-action="ph-voice" data-who="${esc(who)}" data-name="${esc(name)}" aria-label="Escuchar el audio">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="play" d="M8 5v14l11-7z"/><path class="stop" d="M7 6h4v12H7zM13 6h4v12h-4z"/></svg>
        <span>${bars}</span><time>0:${String(Math.min(59, secs)).padStart(2, '0')}</time>
      </button>
      <span class="ph-script">${html}</span>`;
  }

  // La voz solo sabe decir frases cortas, así que el audio se dice a trozos hasta acabarlo
  let voiceTimer = 0;
  function playVoice(btn) {
    const on = btn.classList.contains('playing');
    document.querySelectorAll('.ph-voice.playing').forEach((b) => b.classList.remove('playing'));
    clearTimeout(voiceTimer);
    if (!IC.FX) return;
    IC.FX.stopVoiceSpeech();
    if (on) return;
    const text = btn.parentElement.querySelector('.ph-script').textContent;
    const parts = text.match(/.{1,30}(?:\s|$)/g) || [text];
    const slot = (secondsOf(text) * 1000) / parts.length;
    btn.style.setProperty('--ms', `${Math.round(slot * parts.length)}ms`);
    btn.classList.add('playing');
    const next = (i) => {
      if (i >= parts.length) return btn.classList.remove('playing');
      if (!document.querySelector('.ph-voice')) return; // Se ha salido del chat
      IC.FX.playVoiceSpeech(btn.dataset.who, parts[i], btn.dataset.name);
      voiceTimer = setTimeout(() => next(i + 1), slot);
    };
    next(0);
  }

  // --- UBICACIÓN ---
  const SPOTS = { esquina: [52, 72], callejon: [27, 47], parque: [63, 50], trastero: [17, 78], piso: [66, 84], growshop: [38, 30], gimnasio: [70, 82] };
  function place(locationId) {
    const loc = IC.Catalog.STREET_LOCATIONS[locationId];
    if (!loc) return '';
    const [x, y] = SPOTS[locationId] || [50, 50];
    return `<button class="ph-place" data-action="phone-tab" data-id="maps"><span style="background-position:${x}% ${y}%"><svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 29C18.500 20.500 22 15.500 22 11A10 10 0 0 0 2 11c0 4.500 3.500 9.500 10 18z"/><circle cx="12" cy="11" r="3.800"/></svg></span><strong>${esc(loc.name.split(' /')[0])}</strong><small>Ver en el mapa</small></button>`;
  }

  IC.Media = { photo, budUrl, isVoice, voice, playVoice, place };
})(window);
