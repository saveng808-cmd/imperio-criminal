// Imperio Criminal — ui/swipe.js
// Gestos con el dedo (o con el ratón): el móvil se guarda deslizándolo a un lado desde cualquier parte. En la pantalla de
// inicio vale también hacia arriba o hacia abajo, y con la cabecera y la fila de botones de abajo. El borde de abajo del
// todo es del teléfono de verdad: ahí manda su propio gesto, así que nada puede depender de esa franja. Los avisos se quitan
// arrastrándolos a un lado o hacia arriba. Estilos en phone.css.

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
    const free = !!t.closest('.ph-app.still');
    return { el: phone, kind: 'phone', side: !slides(t, phone), up: free || !!t.closest('.ph-homebar, .ph-dock'), down: free || !!t.closest('.ph-status, .ph-head') };
  }

  // Si lo que tocas se desliza de lado por su cuenta, se le deja
  function slides(t, top) {
    for (let e = t; e && e !== top; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
    return false;
  }

  // En el inicio, si cabe todo sin bajar, el dedo es entero para guardar el móvil (phone.css)
  function fit() {
    const app = document.getElementById('phone-screen-body');
    const box = app && app.querySelector('.ph-scroll');
    if (app) app.classList.toggle('still', !!box && box.clientHeight > 0 && app.classList.contains('is-home') && box.scrollHeight <= box.clientHeight + 1);
  }

  function down(e) {
    if (d || e.button > 0 || !e.isPrimary) return;
    const w = what(e.target);
    if (w) d = Object.assign(w, { x: e.clientX, y: e.clientY, dx: 0, dy: 0, axis: '', t: e.timeStamp, id: e.pointerId, trail: [[e.timeStamp, e.clientX, e.clientY]] });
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
      if (d.kind === 'phone' && !(d.axis === 'x' ? d.side && Math.abs(d.dx) > Math.abs(d.dy) * 1.3 : d.dy < 0 ? d.up : d.down)) {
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
      if (!d.sign) d.sign = Math.sign(d.axis === 'x' ? d.dx : d.dy);
      const n = only(d.axis === 'x' ? d.dx : d.dy, d.sign);
      d.el.style.translate = d.axis === 'x' ? `${n}px 0` : `0 ${n}px`;
      d.el.style.scale = String(1 - Math.min(0.12, Math.abs(n) / 2600));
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
    const quick = Math.abs(n) / Math.max(16, e.timeStamp - g.t) > FAST / 2; // El tirón cuenta si todo el gesto ha sido rápido
    const cancelled = e.type === 'pointercancel';
    if (g.kind === 'note') {
      const good = g.axis === 'x' || n < 0;
      const far = Math.abs(n) > BANNER[g.axis] || (quick && Math.abs(speed) > FAST && speed * n > 0);
      if (cancelled || !good || !far) return leave(g.el);
      return leave(g.el, { translate: g.axis === 'x' ? `${Math.sign(n) * 420}px 0` : '0 -120px', opacity: '0' }, () => g.el.remove());
    }
    const { sign } = g;
    const far = n * sign > (g.axis === 'x' ? 90 : 110) || (quick && n * sign > 24 && speed * sign > FAST);
    if (cancelled || !far) return leave(g.el);
    if (IC.FX) IC.FX.playSfx('click');
    leave(g.el, { translate: g.axis === 'x' ? `${sign * 460}px 0` : `0 ${sign * window.innerHeight}px`, scale: '0.88', opacity: '0.4' }, () => IC.Phone.toggle(false));
  }

  window.addEventListener('resize', fit);
  IC.Swipe = { fit };

  document.addEventListener('pointerdown', down, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
})(window);
