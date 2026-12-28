// Imperio Criminal — ui/typer.js
// La máquina de escribir: lo que te dice alguien cara a cara (en el trato, en la tienda, en un control, en un encargo...) se va
// escribiendo. En los chats del móvil no: ahí los mensajes llegan enteros (ui/chatfx.js).
// El texto está en su sitio desde el principio y solo se tapa lo que falta con un resaltado transparente: nada se mueve mientras se
// escribe, los botones funcionan desde el primer momento y quien no ve la pantalla lo recibe entero. Estilo, en styles.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Dónde habla la gente. Una pantalla nueva en la que alguien hable solo tiene que añadirse aquí
  const WHERE = [
    '.deal-bubble', '.hg-bubble', '.gs-say', '.op-text', '.bt', '.pl-alert-say p', '.br-say:not(:has(.bt))', '.lv-say:not(.ph-typing, :has(.bt))',
    '.mt-say:not(.ph-typing)', '.wr-ask-say', '.cw-talk p:not(.me)',
  ].join(',');
  const HIDE = 'ic-hide';
  const PACE = 46; // letras por segundo
  const MOST = 3000; // lo que tarda como mucho todo lo que se dice de una vez

  const calm = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const can = !!(global.CSS && CSS.highlights && global.Highlight && global.MutationObserver);

  const jobs = new Map(); // texto -> { el, t0, pace }
  let seen = new Set(); // Lo que ya estaba dicho
  let raf = 0;

  // Lo que va desde la letra n hasta el final
  function restOf(el, n) {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let first = null;
    let last = null;
    let left = n;
    let at = 0;
    while (walk.nextNode()) {
      const node = walk.currentNode;
      if (!first && left < node.length) {
        first = node;
        at = left;
      }
      left -= node.length;
      last = node;
    }
    if (!first) return null;
    const r = new Range();
    r.setStart(first, at);
    r.setEnd(last, last.length);
    return r;
  }

  function frame() {
    raf = 0;
    const now = performance.now();
    const hidden = [];
    jobs.forEach((j, text) => {
      const n = Math.max(0, Math.floor(((now - j.t0) / 1000) * j.pace));
      const rest = j.el.isConnected && n < text.length ? restOf(j.el, n) : null;
      if (rest) hidden.push(rest);
      else jobs.delete(text);
    });
    if (hidden.length) CSS.highlights.set(HIDE, new Highlight(...hidden));
    else CSS.highlights.delete(HIDE);
    if (jobs.size) raf = requestAnimationFrame(frame);
  }

  // La misma frase con otra hora u otra cifra no se vuelve a decir
  function almost(text) {
    for (const old of seen) {
      const need = Math.min(old.length, text.length) * 0.6;
      let i = 0;
      while (i < old.length && old[i] === text[i]) i++;
      if (i >= need && i > 6) return true;
    }
    return false;
  }

  function scan() {
    const said = new Set();
    let wait = 0; // Si dice varias cosas, una detrás de otra
    let news = false;
    let pace = 0;
    const list = [];
    document.querySelectorAll(WHERE).forEach((el) => {
      if (el.closest('.hidden')) return;
      const text = el.textContent;
      if (!text.trim() || said.has(text)) return;
      said.add(text);
      const j = jobs.get(text);
      if (j) {
        // La pantalla se ha repintado a media frase: sigue por donde iba
        if (j.el !== el) news = true;
        j.el = el;
        wait = Math.max(wait, j.t0 + (text.length / j.pace) * 1000 - performance.now());
        return;
      }
      if (seen.has(text) || text.length < 8 || calm.matches || almost(text)) return;
      list.push([el, text]);
    });
    if (list.length) pace = Math.max(PACE, list.reduce((n, x) => n + x[1].length, 0) / (MOST / 1000));
    list.forEach(([el, text], i) => {
      jobs.set(text, { el, t0: performance.now() + wait + 90, pace });
      // Las viñetas saltan cuando les toca (ui/beats.js)
      if (el.classList.contains('bt') && el.animate) el.animate([{ opacity: 0, scale: 0.8, translate: '0 12px' }, { opacity: 1, scale: 1, translate: '0 0' }], { id: 'bt-in', duration: 260, delay: wait, easing: 'cubic-bezier(0.34, 1.45, 0.64, 1)', fill: 'backwards' });
      wait += (text.length / pace) * 1000 + 140;
      news = true;
    });
    seen = said;
    if (!news) return;
    if (raf) cancelAnimationFrame(raf);
    frame(); // Antes de que se llegue a ver entero
  }

  function finish() {
    if (!jobs.size) return;
    jobs.forEach((j) => j.el.getAnimations && j.el.getAnimations().forEach((a) => a.id === 'bt-in' && a.finish()));
    jobs.clear();
    CSS.highlights.delete(HIDE);
  }

  if (can) {
    new MutationObserver(scan).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    // Quien tiene prisa toca donde sea y sale entero
    document.addEventListener('pointerdown', finish, true);
    document.addEventListener('keydown', finish, true);
  }

  IC.Typer = { finish, busy: () => jobs.size };
})(window);
