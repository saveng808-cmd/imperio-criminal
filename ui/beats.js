// Imperio Criminal — ui/beats.js
// Leer como en un cómic: parte un texto en viñetas cortas (lo que se cuenta, en cartelas; lo que alguien dice entre «», en
// bocadillos) y cambia las consecuencias por un dibujo con su número. Los textos de data/ se escriben igual que siempre.
// Las viñetas salen una detrás de otra con ui/typer.js. Estilos en beats.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const esc = (s) => IC.View.util.esc(s).replace(/(\d) (€|g|kg|%|min)(?![\wáéíóú])/g, '$1\u00a0$2');

  const SHORT = 58; // Dos frases que juntas no pasan de aquí van en la misma viñeta
  const MOST = 4;

  const sentences = (t) => t.split(/(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9])/).filter((x) => x.trim());
  // Junta las que se quedan en nada
  function pack(list) {
    const out = [];
    list.forEach((s) => {
      const last = out[out.length - 1];
      if (last && last.length + s.length < SHORT) out[out.length - 1] = `${last} ${s}`;
      else out.push(s);
    });
    return out;
  }

  // Solo es un bocadillo si la cita va suelta (empieza la frase o viene tras dos puntos) y con ella acaba la frase
  function split(text) {
    const out = [];
    const tell = (t) => pack(sentences(t.trim())).forEach((x) => out.push({ text: x }));
    let rest = String(text || '').trim();
    let kept = '';
    while (rest) {
      const m = rest.match(/«([^»]*)»([.,;:]?)/);
      if (!m) break;
      const before = kept + rest.slice(0, m.index);
      const after = rest.slice(m.index + m[0].length);
      const alone = /(^|[:.!?…]\s*)$/.test(before) && (!after.trim() || (m[2] !== ',' && /^\s+[A-ZÁÉÍÓÚÑ¿¡«0-9]/.test(after)));
      if (alone) {
        if (before.trim()) tell(before);
        pack(sentences(m[1])).forEach((x) => out.push({ text: x, talk: true }));
        kept = '';
      } else kept = before + m[0];
      rest = after;
    }
    if ((kept + rest).trim()) tell(kept + rest);
    // Demasiadas: se juntan las dos seguidas más cortas del mismo tipo
    while (out.length > MOST) {
      let at = -1;
      for (let i = 0; i + 1 < out.length; i++) if (!out[i].talk === !out[i + 1].talk && (at < 0 || out[i].text.length + out[i + 1].text.length < out[at].text.length + out[at + 1].text.length)) at = i;
      if (at < 0) break;
      out.splice(at, 2, { text: `${out[at].text} ${out[at + 1].text}`, talk: out[at].talk });
    }
    return out;
  }

  // all: todo lo dice alguien, aunque no lleve comillas
  const html = (text, all) =>
    split(text)
      .map((b, i) => `<p class="bt${b.talk || all ? ' talk' : ''}" data-key="b${i}${esc(b.text.slice(0, 12))}">${esc(b.text)}</p>`)
      .join('');

  // =========================================================================
  // LAS CONSECUENCIAS, CON DIBUJOS
  // =========================================================================
  const hud = (n) => IC.HudUI.icon(n);
  const thing = (n) => `<i class="dl-i d-${n}" aria-hidden="true"></i>`;
  const KINDS = [
    [/de alerta/, () => thing('ojo')],
    [/de energía/, () => hud('rayo')],
    [/de calor/, () => hud('sirena')],
    [/de respeto/, () => hud('corona')],
    [/\d min/, () => hud('reloj')],
    [/calabozo|multa/i, () => hud('placa')],
    [/escapas/, () => hud('zapatilla')],
    [/ t( |$)/, () => hud('cajas')],
    [/€|botín/, () => hud('fajo')],
    [/^[+−]\d+ con /, () => hud('bandera')],
    [/avanzas|le ganas|salvas|aguant|retroced|pierdes un|cedéis|de contr/, () => hud('brujula')],
  ];
  // Del texto entero, solo lo que cuenta: «avanzas un 55 %» se queda en +55 %
  function brief(c) {
    const with_ = c.text.match(/^([+−]\d+) con (.*)$/);
    if (with_) return `${with_[1]} ${with_[2]}`;
    if (/herida/.test(c.text)) return 'Herida';
    if (/calabozo/.test(c.text)) return 'Calabozo';
    if (/escapas/.test(c.text)) return 'Escapas';
    const n = c.text.match(/^[^\d+−]{0,24}([+−]?)(\d[\d.,]*)\s*(%|€|min|t(?= |$))?/);
    if (!n || /la multa/.test(c.text)) return c.text;
    const sign = n[1] || (/^pagas|pierdes|retroced|cedéis/.test(c.text) ? '−' : '+');
    return `${sign}${n[2]}${n[3] ? `\u00a0${n[3]}` : ''}`;
  }
  const picOf = (c) => (KINDS.find((k) => k[0].test(c.text)) || [])[1];
  // full: con todas sus letras (al acabar); si no, solo el número, y el texto para quien no ve la pantalla
  function fx(list, full) {
    return list
      .map((c) => {
        const pic = picOf(c);
        return `<li class="${c.tone || ''}" title="${esc(c.text)}">${pic ? pic() : ''}${full ? esc(c.text) : `<span aria-hidden="true">${esc(brief(c))}</span><span class="hd-sr">${esc(c.text)}</span>`}</li>`;
      })
      .join('');
  }

  IC.Beats = { split, html, fx };
})(window);
