// Imperio Criminal — ui/chatfx.js
// El movimiento de los chats del móvil: los mensajes nuevos salen de su esquina con un saltito y los de antes ni se mueven.
// Es a propósito muy poca cosa: lo que se escribe letra a letra es lo que te dicen cara a cara (ui/typer.js).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const calm = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const SPRING = 'cubic-bezier(0.3, 1.35, 0.6, 1)';

  function pop(el, delay) {
    const me = el.classList.contains('me');
    const bubble = el.classList.contains('ph-msg');
    const transformOrigin = bubble ? (me ? '100% 100%' : '0% 100%') : '50% 100%';
    const transform = bubble ? `translateY(${me ? 16 : 8}px) scale(0.86)` : 'translateY(8px)';
    el.animate([{ opacity: 0, transform, transformOrigin }, { opacity: 1, offset: 0.5 }, { opacity: 1, transform: 'none', transformOrigin }], { duration: 260, delay: delay || 0, easing: SPRING, fill: 'backwards' });
  }

  const bubbles = (root) => Array.from(root.querySelectorAll('.ph-thread > .ph-msg:not(.ph-typing), .ph-thread > .ph-note, .ph-thread > .ph-card'));
  const says = (el) => el.textContent;

  // Lo que había antes de repintar (ui/phone.js)
  function before(root) {
    const row = root.querySelector('.ph-row');
    return { list: bubbles(root).map(says), typing: !!root.querySelector('.ph-typing'), row: row ? row.dataset.id : '' };
  }

  function after(root, was, sameView) {
    if (!sameView || calm.matches) return;
    const list = bubbles(root);
    if (list.length) {
      // Los que están detrás del último que ya había
      const last = was.list.length ? list.map(says).lastIndexOf(was.list[was.list.length - 1]) : -1;
      const fresh = last >= 0 ? list.slice(last + 1) : list.length > was.list.length ? list.slice(-1) : [];
      fresh.slice(-6).forEach((el, i) => pop(el, i * 110));
      const dots = root.querySelector('.ph-thread > .ph-typing');
      if (dots && !was.typing) pop(dots, 160);
    }
    // En la lista, la conversación que sube arriba
    const row = root.querySelector('.ph-row');
    if (row && was.row && row.dataset.id !== was.row) row.animate([{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: SPRING });
  }

  IC.ChatFx = { before, after };
})(window);
