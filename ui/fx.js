// Imperio Criminal — ui/fx.js
// Efectos visuales (lluvia noir en canvas, popups flotantes) y audio sintetizado Web Audio.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  let audioCtx = null;
  let muted = false;
  let rainRaf = null;
  let rainOn = null; // { canvas, resize } de la lluvia que está cayendo

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  // Una nota suelta: el compás y los aciertos de los minijuegos
  function note(freq, ms, type, volume) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume || 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + ms / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + ms / 1000 + 0.02);
  }

  function playSfx(kind) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      if (kind === 'click') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.05);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (kind === 'cash') {
        [880, 1320].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.06);
          gain.gain.setValueAtTime(0.09, now + idx * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.06);
          osc.stop(now + idx * 0.06 + 0.19);
        });
      } else if (kind === 'stamp') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (kind === 'upgrade') {
        [440, 554, 659].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.07);
          gain.gain.setValueAtTime(0.07, now + idx * 0.07);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.07);
          osc.stop(now + idx * 0.07 + 0.23);
        });
      } else if (kind === 'knock') {
        // Tres golpes en una puerta de madera
        [0, 0.17, 0.34].forEach((t, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(190 - i * 12, now + t);
          osc.frequency.exponentialRampToValueAtTime(70, now + t + 0.07);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.setValueAtTime(0.16, now + t);
          gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.09);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + t);
          osc.stop(now + t + 0.1);
        });
      } else if (kind === 'hum') {
        // Un mensaje que se ha mandado solo: un toque suave
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(150, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (kind === 'buzz' || kind === 'ring') {
        // Vibración / notificación de móvil desechable. 'ring', dos veces y más fuerte: te ha escrito otro jugador
        const loud = kind === 'ring';
        (loud ? [0, 0.14, 0.5, 0.64] : [0, 0.14]).forEach((offset) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(145, now + offset);
          gain.gain.setValueAtTime(loud ? 0.09 : 0.06, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.11);
        });
      } else if (kind === 'alert') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.linearRampToValueAtTime(760, now + 0.22);
        osc.frequency.linearRampToValueAtTime(480, now + 0.44);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.5);
      } else if (kind === 'siren') {
        // Sirena corta y lejana: asoma una patrulla
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const far = ctx.createBiquadFilter();
        far.type = 'lowpass';
        far.frequency.setValueAtTime(900, now);
        osc.type = 'triangle';
        [0, 0.5, 1].forEach((t) => {
          osc.frequency.setValueAtTime(610, now + t);
          osc.frequency.linearRampToValueAtTime(860, now + t + 0.25);
          osc.frequency.linearRampToValueAtTime(610, now + t + 0.5);
        });
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.4);
        gain.gain.linearRampToValueAtTime(0.0001, now + 1.5);
        osc.connect(far);
        far.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.5);
      } else if (kind === 'snip') {
        // Tijeretazo metálico limpio al cortar un cogollo
        const len = Math.floor(ctx.sampleRate * 0.055);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(3600, now);
        hp.Q.setValueAtTime(3.2, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        src.connect(hp);
        hp.connect(g);
        g.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.06);
        const ping = ctx.createOscillator();
        const pg = ctx.createGain();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(2200, now);
        ping.frequency.exponentialRampToValueAtTime(1100, now + 0.04);
        pg.gain.setValueAtTime(0.045, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        ping.connect(pg);
        pg.connect(ctx.destination);
        ping.start(now);
        ping.stop(now + 0.05);
      } else if (kind === 'drop') {
        // Un cogollo cayendo en el plato de la báscula
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(190 + Math.random() * 60, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.06);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.075);
      } else if (kind === 'water') {
        // Gotas y chorrito suave de regadera
        [0, 0.055, 0.11].forEach((off, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const baseF = 520 + idx * 140 + Math.random() * 90;
          osc.frequency.setValueAtTime(baseF, now + off);
          osc.frequency.exponentialRampToValueAtTime(baseF * 1.45, now + off + 0.045);
          gain.gain.setValueAtTime(0.04, now + off);
          gain.gain.exponentialRampToValueAtTime(0.001, now + off + 0.05);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + off);
          osc.stop(now + off + 0.055);
        });
      }
    } catch (_) {}
  }

  // Síntesis de voz estilo Animal Crossing ("Animalese") con formantes vocálicos reales (F1+F2),
  // cadencia rápida y timbre único por personaje (grave tipo Tom Nook hasta agudo tipo Canela).
  let activeVoiceStoppers = [];

  const VOWEL_FORMANTS = {
    a: [780, 1320],
    e: [520, 1980],
    i: [330, 2350],
    o: [490, 920],
    u: [350, 740],
  };

  function stopVoiceSpeech() {
    while (activeVoiceStoppers.length > 0) {
      const fn = activeVoiceStoppers.pop();
      try {
        fn();
      } catch (_) {}
    }
  }

  function getAnimaleseBasePitch(seedStr, nameHint) {
    const prof =
      IC.Portraits && IC.Portraits.getVoiceProfile
        ? IC.Portraits.getVoiceProfile(seedStr, nameHint)
        : { pitch: 135, wave: 'sawtooth' };
    // Mapeamos el pitch base (85..245Hz) al rango característico de Animal Crossing:
    // Voces graves (~255-350Hz tipo Tom Nook/gruñón), medias (~360-480Hz), agudas (~520-670Hz tipo Canela)
    const norm = Math.max(0, Math.min(1, ((prof.pitch || 135) - 85) / 160));
    const basePitch = 255 + norm * 390;
    const formantShift = 1.35 + norm * 0.55;
    const speedMs = 58 - norm * 10; // Agudos hablan un pelín más rápido
    return { basePitch, formantShift, speedMs, norm };
  }

  function buildPhonemeTokens(textOrCount, seedStr) {
    if (typeof textOrCount === 'string' && textOrCount.trim().length > 0) {
      const clean = textOrCount
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w\s?!.,]/g, ' ')
        .trim();
      const tokens = [];
      let prevWasSpace = false;
      for (let i = 0; i < clean.length && tokens.length < 24; i++) {
        const ch = clean[i];
        if (ch === ' ' || ch === ',' || ch === '.') {
          if (!prevWasSpace && tokens.length > 0) {
            tokens.push({ pause: ch === '.' || ch === ',' ? 0.065 : 0.028 });
            prevWasSpace = true;
          }
          continue;
        }
        prevWasSpace = false;
        if (ch === '?' || ch === '!') {
          if (tokens.length > 0 && !tokens[tokens.length - 1].pause) {
            tokens[tokens.length - 1].punct = ch;
          }
          continue;
        }
        if (VOWEL_FORMANTS[ch]) {
          tokens.push({ vowel: ch, consonant: false });
        } else if (/[a-z]/.test(ch)) {
          // Consonante: si la siguiente es vocal, la fusionamos como sílaba (CV)
          const next = clean[i + 1];
          if (next && VOWEL_FORMANTS[next]) {
            tokens.push({ vowel: next, consonant: ch });
            i++;
          } else {
            const vKeys = ['a', 'e', 'i', 'o', 'u'];
            const v = vKeys[(ch.charCodeAt(0) + i) % 5];
            tokens.push({ vowel: v, consonant: ch });
          }
        }
      }
      if (tokens.length > 0) return tokens;
    }

    const count = Math.max(4, Math.min(18, typeof textOrCount === 'number' ? textOrCount : 8));
    const seed = String(seedStr || 'npc');
    const vKeys = ['a', 'e', 'i', 'o', 'u'];
    const cKeys = ['b', 'p', 't', 'k', 'm', 'l', 'n', 's'];
    const tokens = [];
    for (let i = 0; i < count; i++) {
      const h = (seed.charCodeAt(i % seed.length) + i * 31) & 255;
      tokens.push({ vowel: vKeys[h % 5], consonant: cKeys[(h >> 3) % cKeys.length] });
      if (i > 0 && i % 4 === 3 && i < count - 1) tokens.push({ pause: 0.035 });
    }
    return tokens;
  }

  function playVoiceSpeech(seedStr, textOrSyllables, nameHint) {
    const ctx = ensureAudio();
    if (!ctx) return 0;
    stopVoiceSpeech();

    const tokens = buildPhonemeTokens(textOrSyllables, seedStr);
    const { basePitch, formantShift, speedMs } = getAnimaleseBasePitch(seedStr, nameHint);
    const step = speedMs / 1000;
    let cursor = ctx.currentTime + 0.01;
    const stoppers = [];

    // Buffer breve de ruido blanco reutilizable para consonantes tipo Animalese
    const noiseLen = Math.floor(ctx.sampleRate * 0.02);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let j = 0; j < noiseLen; j++) nd[j] = (Math.random() * 2 - 1) * (1 - j / noiseLen);

    try {
      tokens.forEach((tk, idx) => {
        if (tk.pause) {
          cursor += tk.pause;
          return;
        }
        const t0 = cursor;
        const dur = step * 0.92;
        const formants = VOWEL_FORMANTS[tk.vowel] || VOWEL_FORMANTS.a;

        // Melodía juguetona y natural: pequeñas subidas/bajadas + entonación al final si hay ? o !
        const melodyStep = [0.97, 1.04, 1.0, 1.08, 0.94, 1.03][(idx + (seedStr || '').length) % 6];
        let pitch = basePitch * melodyStep;
        let endPitch = pitch * 0.95;
        if (tk.punct === '?') {
          endPitch = pitch * 1.24;
        } else if (tk.punct === '!') {
          pitch *= 1.1;
          endPitch = pitch * 1.14;
        }

        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        osc.type = 'sawtooth';
        sub.type = 'triangle';

        // Rebote característico Animalese (sube rápido al ataque y redondea)
        osc.frequency.setValueAtTime(pitch * 0.92, t0);
        osc.frequency.exponentialRampToValueAtTime(pitch * 1.06, t0 + dur * 0.35);
        osc.frequency.exponentialRampToValueAtTime(Math.max(120, endPitch), t0 + dur);

        sub.frequency.setValueAtTime(pitch * 0.92, t0);
        sub.frequency.exponentialRampToValueAtTime(pitch * 1.06, t0 + dur * 0.35);
        sub.frequency.exponentialRampToValueAtTime(Math.max(120, endPitch), t0 + dur);

        // Dos filtros formantes paralelos (F1 y F2) para pronunciar las vocales (a/e/i/o/u)
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(Math.min(5000, formants[0] * formantShift), t0);
        f1.Q.setValueAtTime(4.2, t0);

        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(Math.min(6200, formants[1] * formantShift), t0);
        f2.Q.setValueAtTime(5.2, t0);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.001, t0);
        masterGain.gain.linearRampToValueAtTime(0.11, t0 + 0.009);
        masterGain.gain.setValueAtTime(0.095, t0 + dur * 0.65);
        masterGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

        osc.connect(f1);
        osc.connect(f2);
        sub.connect(f1);
        f1.connect(masterGain);
        f2.connect(masterGain);
        masterGain.connect(ctx.destination);

        osc.start(t0);
        sub.start(t0);
        osc.stop(t0 + dur + 0.01);
        sub.stop(t0 + dur + 0.01);

        stoppers.push(() => {
          osc.stop();
          sub.stop();
        });

        // Consonante corta (toque percusivo/aire al inicio de sílaba)
        if (tk.consonant) {
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = noiseBuf;
          const nFilt = ctx.createBiquadFilter();
          nFilt.type = 'bandpass';
          nFilt.frequency.setValueAtTime(tk.consonant === 's' || tk.consonant === 'f' ? 3800 : 1800, t0);
          nFilt.Q.setValueAtTime(2.0, t0);
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.028, t0);
          nGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.016);
          nSrc.connect(nFilt);
          nFilt.connect(nGain);
          nGain.connect(ctx.destination);
          nSrc.start(t0);
          nSrc.stop(t0 + 0.018);
          stoppers.push(() => nSrc.stop());
        }

        cursor += step;
      });
    } catch (_) {}

    activeVoiceStoppers = stoppers;
    return Math.round((cursor - ctx.currentTime) * 1000) + 120;
  }

  function triggerSpriteTalk(selectorOrEl, seedStr, textOrSyllables, nameHint) {
    const dur = playVoiceSpeech(seedStr, textOrSyllables || 8, nameHint) || 520;
    const el =
      typeof selectorOrEl === 'string'
        ? document.querySelector(selectorOrEl)
        : selectorOrEl;
    if (el) {
      el.classList.add('talking');
      clearTimeout(el._talkTimer);
      el._talkTimer = setTimeout(() => {
        el.classList.remove('talking');
      }, Math.max(380, dur));
    }
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function spawnFloatingText(text, kind, anchorEl) {
    const el = document.createElement('div');
    el.className = `float-pop ${kind || 'amber'}`;
    el.textContent = text;
    let x = window.innerWidth * 0.5;
    let y = window.innerHeight * 0.32;
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      x = r.left + r.width * 0.5;
      y = r.top + r.height * 0.25;
    }
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function startRainOnCanvas(canvas) {
    if (canvas && rainRaf && rainOn && rainOn.canvas === canvas) return; // Ya está lloviendo ahí
    if (rainRaf) {
      cancelAnimationFrame(rainRaf);
      rainRaf = null;
    }
    rainOn = null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drops = [];
    const hard = canvas.dataset.rain === 'fuerte'; // Hoy diluvia (core/fest.js)
    const COUNT = hard ? 210 : 65;
    const slant = hard ? 4.6 : 2.4;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = Math.round(rect.width);
      canvas.height = Math.round(rect.height);
      if (drops.length === 0) {
        for (let i = 0; i < COUNT; i++) {
          drops.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            len: (hard ? 20 : 10) + Math.random() * 14,
            speed: (hard ? 13 : 5) + Math.random() * 6,
            alpha: (hard ? 0.2 : 0.1) + Math.random() * 0.18,
          });
        }
      }
    }

    resize();
    rainOn = { canvas, resize };

    function frame() {
      if (!document.body.contains(canvas)) {
        rainRaf = null;
        return;
      }
      if (!drops.length) resize(); // Al empezar podía estar todavía tapada por el menú
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        ctx.strokeStyle = `rgba(220, 210, 190, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - slant, d.y + d.len);
        ctx.stroke();

        d.x -= slant / 2;
        d.y += d.speed;
        if (d.y > canvas.height) {
          d.y = -d.len;
          d.x = Math.random() * (canvas.width + 60);
        }
      }
      rainRaf = requestAnimationFrame(frame);
    }

    rainRaf = requestAnimationFrame(frame);
  }

  // Al girar el móvil o cambiar el tamaño de la ventana, la lluvia se ajusta
  global.addEventListener('resize', () => rainOn && rainOn.resize());

  IC.FX = {
    playSfx,
    note,
    playVoiceSpeech,
    stopVoiceSpeech,
    triggerSpriteTalk,
    toggleMute,
    isMuted,
    spawnFloatingText,
    startRainOnCanvas,
  };
})(window);
