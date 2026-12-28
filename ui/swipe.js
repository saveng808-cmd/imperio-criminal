// Imperio Criminal — ui/swipe.js
// Gestos con el dedo (o con el ratón): el móvil se guarda empujándolo hacia arriba desde la barra de abajo o tirando de su
// cabecera hacia abajo, y los avisos se quitan arrastrándolos a un lado o hacia arriba. Estilos en phone.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const START = 9; // Lo que hay que mover para que deje de ser un toque
  const FAST = 0.45; // px por milisegundo: un tirón corto y rápido también vale
  const BANNER = { x: 80, y: 34 };
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let d = null; // { el, kind, x, y, dx, dy, axis, id, trail }

  function what(t) {
    if (!t.closest) return null;
    const note = t.closest('.ph-banner');
    if (note) return { el: note, kind: 'note' };
    const phone = document.getElementById('burner-phone');
    if (!phone || !phone.contains(t) || t.closest('input, textarea, select')) return null;
    if (t.closest('.ph-homebar')) return { el: phone, kind: 'up' };
    if (t.closest('.ph-status, .ph-head')) return { el: phone, kind: 'down' };
    return null;
  }

  function down(e) {
    if (d || e.button > 0 || !e.isPrimary) return;
    const w = what(e.target);
    if (w) d = Object.assign(w, { x: e.clientX, y: e.clientY, dx: 0, dy: 0, axis: '', id: e.pointerId, trail: [[e.timeStamp, e.clientX, e.clientY]] });
  }

  // Hacia donde no toca, apenas cede
  const only = (n, sign) => (n * sign > 0 ? n : n * 0.12);

  function move(e) {
    if (!d || e.pointerId !== d.id) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (!d.axis) {
      if (Math.hypot(d.dx, d.dy) < START) return;
      d.axis = Math.abs(d.dx) > Math.abs(d.dy) ? 'x' : 'y';
      if (d.kind !== 'note' && d.axis === 'x') {
        d = null;
        return;
      }
      try {
        d.el.setPointerCapture(d.id);
      } catch (err) {
        /* El dedo ya no está */
      }
      d.el.classList.add('dragging');
    }
    d.trail.push([e.timeStamp, e.clientX, e.clientY]);
    if (d.trail.length > 6) d.trail.shift();
    if (d.kind === 'note') {
      d.el.style.translate = d.axis === 'x' ? `${d.dx}px 0` : `0 ${only(d.dy, -1)}px`;
      d.el.style.opacity = String(Math.max(0.25, 1 - Math.abs(d.axis === 'x' ? d.dx : Math.min(0, d.dy)) / 260));
    } else {
      const y = only(d.dy, d.kind === 'up' ? -1 : 1);
      d.el.style.translate = `0 ${y}px`;
      d.el.style.scale = String(1 - Math.min(0.12, Math.abs(y) / 2600));
    }
  }

  // Sale volando hacia donde iba, o vuelve a su sitio
  function leave(el, to, then) {
    const clean = () => {
      el.classList.remove('dragging');
      ['translate', 'scale', 'opacity'].forEach((p) => (el.style[p] = ''));
    };
    const from = { translate: el.style.translate || '0 0', scale: el.style.scale || '1', opacity: el.style.opacity || '1' };
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      if (then) then();
      clean();
    };
    if (calm() || document.hidden) return end();
    el.animate([from, to || { translate: '0 0', scale: '1', opacity: '1' }], { duration: to ? 190 : 220, easing: to ? 'ease-in' : 'cubic-bezier(0.22, 1, 0.36, 1)' }).onfinish = end;
    setTimeout(end, 320); // Por si el navegador para la animación
  }

  function up(e) {
    if (!d || e.pointerId !== d.id) return;
    const g = d;
    d = null;
    if (!g.axis) return; // Solo ha sido un toque
    // Al soltar llega un clic: no era para pulsar nada
    const eat = (c) => {
      c.stopPropagation();
      c.preventDefault();
    };
    window.addEventListener('click', eat, true);
    setTimeout(() => window.removeEventListener('click', eat, true), 60);

    const first = g.trail[0];
    const last = g.trail[g.trail.length - 1];
    const i = g.axis === 'x' ? 1 : 2;
    const rest = e.timeStamp - last[0] > 90; // Lo ha dejado quieto antes de soltar
    const speed = rest ? 0 : (last[i] - first[i]) / Math.max(16, last[0] - first[0]);
    const n = g.axis === 'x' ? g.dx : g.dy;
    const cancelled = e.type === 'pointercancel';
    if (g.kind === 'note') {
      const good = g.axis === 'x' || n < 0;
      const far = Math.abs(n) > BANNER[g.axis] || (Math.abs(speed) > FAST && speed * n > 0);
      if (cancelled || !good || !far) return leave(g.el);
      return leave(g.el, { translate: g.axis === 'x' ? `${Math.sign(n) * 420}px 0` : '0 -120px', opacity: '0' }, () => g.el.remove());
    }
    const sign = g.kind === 'up' ? -1 : 1;
    const far = n * sign > 110 || (n * sign > 24 && speed * sign > FAST);
    if (cancelled || !far) return leave(g.el);
    if (IC.FX) IC.FX.playSfx('click');
    leave(g.el, { translate: `0 ${sign * window.innerHeight}px`, scale: '0.88', opacity: '0.4' }, () => IC.Phone.toggle(false));
  }

  document.addEventListener('pointerdown', down, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
})(window);
