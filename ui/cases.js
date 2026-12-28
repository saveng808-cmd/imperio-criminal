// Imperio Criminal — ui/cases.js
// La ventana de «¿quién ha sido?»: las seis caras, quién vio algo y el botón de acusar. La abre ui/quests.js.
// Las reglas están en core/cases.js, los textos en data/cases.js y los estilos en cases.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.CaseData;

  const esc = (s) => IC.View.util.esc(s);
  const { bar, money, portrait } = IC.RoadUI.kit;
  const FACE = 132;
  const X = '<svg viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M14 16C38 38 62 64 86 85"/><path pathLength="1" d="M85 15C62 40 37 62 15 86"/></svg>';

  const doIt = (uid, k, more, inside) => `<button data-action="quest-do" data-id="${esc(uid)}" data-k="${k}" ${more}>${inside}</button>`;

  // --- LAS CARAS ---
  function face(uid, f) {
    const pic = IC.Portraits.renderFace(f.face, { size: FACE, mood: f.no ? 'angry' : 'neutral' });
    const inside = `<span class="cs-pic">${pic}${X}</span><span class="cs-name">${esc(f.name)}</span>`;
    if (f.no) return `<div class="cs-face out no" data-key="f${f.i}">${inside}<small>No era</small></div>`;
    return doIt(uid, `out:${f.i}`, `class="cs-face${f.out ? ' out' : ''}" data-key="f${f.i}" aria-pressed="${f.out}" aria-label="${f.out ? `Volver a tener en cuenta a ${esc(f.name)}` : `Descartar a ${esc(f.name)}`}"`, inside);
  }

  // --- QUIÉN VIO ALGO ---
  function witness(uid, w) {
    const pic = portrait(w.who.id, w.who.name, 56);
    if (w.got) return `<li class="got" data-key="w${w.i}" data-w="${w.i}">${pic}<div><strong>${esc(w.who.name)}</strong><p>${esc(w.say)}</p></div></li>`;
    const where = [w.zoneName ? `En ${w.zoneName}` : '', w.hours].filter(Boolean).join(', ');
    let btn;
    // Con la hora equivocada no merece la pena ir
    if (w.away && !w.hour) btn = `<button class="btn btn-secondary" data-action="travel-loc" data-id="${esc(w.away)}">Ir a ${esc(w.zoneName)}</button>`;
    else if (w.why) btn = '';
    else btn = doIt(uid, `ask:${w.i}`, 'class="btn btn-secondary"', w.cost ? `Preguntar por ${money(w.cost)} €` : 'Preguntar');
    const small = `${where.charAt(0).toUpperCase()}${where.slice(1)}.${w.cost && !(btn && !w.away) ? ` Pide ${money(w.cost)} €.` : ''}${w.why && !w.away && !w.hour ? ` ${w.why}.` : ''}`;
    return `<li data-key="w${w.i}" data-w="${w.i}">${pic}<div><strong>${esc(w.who.name)}</strong><small>${esc(small)}</small></div>${btn}</li>`;
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  function body(q) {
    const c = q.step.caso;
    const T = D.TEXT;
    const one = c.one >= 0 && c.seen.some((w) => w.got) ? c.faces[c.one] : null;
    const how = c.miss ? T.last : one ? T.sure : !c.seen.some((w) => w.got) ? T.none : T.how;
    return `
      <header class="cs-top">
        <div class="ms-win-face">${portrait(q.who.id, q.who.name, 96)}</div>
        <div>
          <p class="ms-win-who">${esc(q.who.name)}</p>
          <h2 id="quest-title">${esc(q.title)}</h2>
          <div class="ms-speech">${q.lines.map((t) => IC.Beats.html(t, true)).join('')}</div>
        </div>
      </header>
      <div class="ms-win-main cs-body">
        <section class="cs-line" aria-label="Las seis caras">${c.faces.map((f) => face(q.uid, f)).join('')}</section>
        <section class="cs-seen">
          <h3>Quién vio algo</h3>
          <div class="rd-count">${bar(q.step.bar.p)}<strong>${esc(q.step.bar.text)}</strong></div>
          <ul>${c.seen.map((w) => witness(q.uid, w)).join('')}</ul>
        </section>
      </div>
      <footer class="cs-foot${one ? ' ready' : ''}">
        <p>${esc(how)}</p>
        <div class="ms-win-btns">
          ${one ? doIt(q.uid, `ha:${one.i}`, 'class="btn btn-amber" data-key="ha"', `Ha sido ${esc(one.name)}`) : ''}
          <button class="btn btn-secondary" data-action="quest-close">Ahora no</button>
        </div>
      </footer>`;
  }

  // Al acabar, la cara de quien ha sido debajo de lo que te cuentan
  const culprit = (x) => (x ? `<figure class="cs-who">${IC.Portraits.renderFace(x.face, { size: 84 })}<figcaption>Ha sido <strong>${esc(x.name)}</strong></figcaption></figure>` : '');

  // Lo que se puede hacer ahora mismo en un caso ('' si nada)
  function ready(c) {
    const w = c.seen.find((x) => !x.got && !x.why);
    return w ? `${w.who.name} vio algo` : c.all ? 'Ya te lo han contado todo. ¿Quién ha sido?' : '';
  }

  // Quien te acaba de contar algo lo dice en voz alta. false si no hay nadie nuevo
  let heard = { uid: '', got: [] };
  function speak(root, uid, c) {
    const got = c.seen.filter((w) => w.got).map((w) => w.i);
    const fresh = heard.uid === uid ? c.seen.find((w) => w.got && !heard.got.includes(w.i)) : null;
    heard = { uid, got };
    if (!fresh) return false;
    if (IC.FX && IC.FX.triggerSpriteTalk) IC.FX.triggerSpriteTalk(root.querySelector(`.cs-seen li[data-w="${fresh.i}"] .npc-sprite-frame`), fresh.who.id, fresh.say, fresh.who.name);
    return true;
  }

  IC.CasesUI = { body, culprit, ready, speak };
})(window);
