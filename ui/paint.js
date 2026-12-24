// Imperio Criminal — ui/paint.js
// Pone al día un trozo de pantalla cambiando solo lo que ha cambiado. Lo demás ni se toca: un botón sigue siendo el
// mismo de un minuto al siguiente, así que no parpadea y no se pierde el clic de quien lo está pulsando.
// Para lo que se repinta con el reloj, siempre esto en lugar de innerHTML.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Dos piezas son la misma si son del mismo tipo y, en los botones, si hacen lo mismo; en los retratos, si es la misma cara.
  // data-key separa las que se parecen pero no lo son (por ejemplo, dos clientes en el mismo sitio)
  const NAMES = ['id', 'data-key', 'data-action', 'data-menu', 'data-id', 'data-sprite-seed'];
  const alike = (a, b) =>
    a.nodeName === b.nodeName && (a.nodeType !== 1 || (a.classList[0] === b.classList[0] && NAMES.every((n) => a.getAttribute(n) === b.getAttribute(n))));

  function patch(a, b, quiet) {
    if (a.nodeType !== 1) {
      if (a.data !== b.data) a.data = b.data;
      return;
    }
    const field = a.nodeName === 'SELECT' || a.nodeName === 'INPUT';
    if (field && quiet && a === document.activeElement) return; // Lo estás usando
    const was = a.getAttribute('value');
    // Un lienzo lleva la cuenta de su propio tamaño: tocárselo lo borra
    if (a.nodeName !== 'CANVAS') {
      const talking = a.classList.contains('talking') ? ' talking' : ''; // Quien está hablando sigue hasta que acaba (ui/fx.js)
      for (const { name, value } of b.attributes) {
        const v = name === 'class' ? value + talking : value;
        if (a.getAttribute(name) !== v) a.setAttribute(name, v);
      }
      for (const { name } of Array.from(a.attributes)) if (!b.hasAttribute(name)) a.removeAttribute(name);
    }
    kids(a, b, quiet);
    if (a.nodeName === 'SELECT') a.value = b.value;
    else if (field) {
      a.checked = b.checked;
      if (was !== b.getAttribute('value')) a.value = b.value; // Lo que estabas escribiendo se queda
    }
  }

  function kids(a, b, quiet) {
    const left = new Set(a.childNodes);
    const fresh = Array.from(b.childNodes);
    const same = fresh.map((n) => {
      for (const o of left) {
        if (!alike(o, n)) continue;
        left.delete(o);
        return o;
      }
      return null;
    });
    left.forEach((o) => a.removeChild(o));
    let at = a.firstChild;
    fresh.forEach((n, i) => {
      const o = same[i];
      if (!o) {
        a.insertBefore(n, at);
        return;
      }
      if (o === at) at = at.nextSibling;
      else a.insertBefore(o, at);
      patch(o, n, quiet);
    });
  }

  // quiet: lo pide el reloj, no algo que acabas de hacer. Entonces el desplegable que tengas abierto no se toca
  function into(el, html, quiet) {
    const t = document.createElement('template');
    t.innerHTML = html;
    kids(el, t.content, !!quiet);
  }

  IC.Paint = { into };
})(window);
