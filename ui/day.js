// Imperio Criminal — ui/day.js
// El parte de la mañana y los retos entre jugadores, tal como se ven en el chat: la tarjeta con lo que hizo cada uno, el
// marcador y la lista de retos. Cómo se cuenta todo está en core/day.js; las frases, en data/talk.js; los estilos, en day.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;
  const { euros, weight } = IC.Tell;
  const D = IC.TalkData;

  const CUP = '<svg class="ph-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.5H5c0 3 1 4.5 3.3 4.8M16 5.5h3c0 3-1 4.5-3.3 4.8M12 13v3.5M8.5 20h7M10 16.5h4V20h-4z"/></svg>';
  const upper = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const colorOf = (t, id) => IC.TalkUI.toneOf(t, id);
  const personOf = (t, r) => t.people.find((p) => p.id === r.id) || { name: r.name, c: 0 };

  // La corona de quien ganó el último reto
  const crown = (on) => (on ? '<i class="dy-crown" title="Ganó el último reto">👑</i>' : '');
  const badge = () => `<span class="ph-banner-ico dy-badge">${CUP}</span>`;

  // =========================================================================
  // EL PARTE DE LA MAÑANA
  // =========================================================================
  // Lo más importante que hizo alguien, en pocas palabras
  function deeds(r) {
    const count = (k, one, many) => (r[k] > 0 ? `${r[k]} ${r[k] === 1 ? one : many}` : '');
    return [
      count('n', 'cliente', 'clientes'),
      r.g > 0 ? weight(r.g) : '',
      count('jobs', 'encargo', 'encargos'),
      r.crop > 0 ? `cosecha de ${weight(r.crop)}` : '',
      r.buy > 0 ? `${weight(r.buy)} comprados` : '',
      count('bags', 'bolsa hecha', 'bolsas hechas'),
      count('water', 'riego', 'riegos'),
      count('fine', 'multa', 'multas'),
    ]
      .filter(Boolean)
      .slice(0, 3)
      .join(' · ');
  }

  // Cómo quedó el reto de ayer
  function result(t, duel) {
    const { score, win, wins, chore } = duel;
    const { name } = D.DARES[duel.k];
    const pair = IC.Day.KINDS[duel.k].pair(score[0].n, score[1].n);
    const who = (id) => (id === t.me ? 'Tú' : score.find((s) => s.id === id).name);
    const tally = wins.length === 2 && wins.some((w) => w.n > 0) ? wins.slice().sort((a, b) => b.n - a.n) : null;
    return `
      <div class="dy-end ${win === t.me ? 'won' : ''}">
        ${CUP}
        <p><b>${win ? (win === t.me ? '¡Ganas el reto!' : `${esc(who(win))} gana el reto`) : 'Empate en el reto'}</b>
        ${esc(upper(name))}: ${pair}.${chore ? ` ${esc(chore.id === t.me ? D.CHORES[chore.k].mine : D.CHORES[chore.k].due.replace('{who}', chore.who))}` : ''}${tally ? ` <span>${tally[0].n === tally[1].n ? `Vais empatados a ${tally[0].n}.` : `En total: ${esc(who(tally[0].id).replace('Tú', 'tú'))} ${tally[0].n}, ${esc(who(tally[1].id).replace('Tú', 'tú'))} ${tally[1].n}.`}</span>` : ''}</p>
      </div>`;
  }

  function card(t, m) {
    const p = m.p;
    return `
      <section class="dy-card" data-key="m${m.n}" aria-label="Parte del día ${p.d}">
        <header>Parte del día ${p.d}</header>
        ${p.rows
          .map(
            (r) => `
          <div class="dy-row" data-key="${r.id}">
            ${IC.TalkUI.disc(personOf(t, r), 36)}
            <span><strong>${r.id === t.me ? 'Tú' : esc(r.name)}</strong><small>${deeds(r) || 'Un día tranquilo'}</small></span>
            ${r.cash > 0 ? `<b>+${euros(r.cash)}</b>` : ''}
          </div>`
          )
          .join('')}
        ${p.duel ? result(t, p.duel) : ''}
        <footer>${p.g > 0 ? `Tenéis ${weight(p.g)} y ${euros(p.cash)}.` : `Tenéis ${euros(p.cash)} y nada para vender.`}</footer>
      </section>`;
  }

  // =========================================================================
  // LOS RETOS
  // =========================================================================
  // El marcador, en una línea: «Tú 84 €, Leo 60 €». '' si no hay reto en marcha o no va contigo
  function short(state) {
    const now = IC.Day.view(state);
    const view = IC.Coop.getPresence(state);
    if (!now || !now.k || !view) return '';
    const { unit } = IC.Day.KINDS[now.k];
    const nameOf = (id) => {
      const p = view.players.find((x) => x.id === id);
      return !p ? 'Alguien' : p.you ? 'Tú' : p.name;
    };
    return now.score.map((s) => `${nameOf(s.id)} ${unit(s.n)}`).join(', ');
  }

  // Encima de la conversación en la que se ha lanzado
  function strip(t, now) {
    if (!now || !now.k || now.at !== IC.Talk.keyOf(t.me, t.to)) return '';
    const { unit } = IC.Day.KINDS[now.k];
    const top = now.score[0].n > now.score[1].n;
    return `
      <div class="dy-strip" data-key="dy-strip">
        ${CUP}
        <span class="dy-what"><b>${esc(upper(D.DARES[now.k].name))}</b><small>Hasta las 9:00</small></span>
        <span class="dy-score">${now.score.map((s, i) => `<span class="${top && !i ? 'top' : ''}" style="--c:${colorOf(t, s.id)}"><small>${s.id === t.me ? 'Tú' : esc((t.people.find((p) => p.id === s.id) || { name: 'Alguien' }).name)}</small><b>${unit(s.n)}</b></span>`).join('')}</span>
      </div>`;
  }

  // A qué se le puede retar. Al tocar uno se manda la frase entera
  function dares(state, t, now) {
    const both = t.group ? [] : [t.me, t.to].map((id) => ({ id, n: now.wins[id] || 0 }));
    const tally = both.some((w) => w.n > 0) ? `Retos ganados: tú ${both[0].n}, ${esc(t.name)} ${both[1].n}` : 'Se cuenta desde que acepte hasta las 9:00';
    return `
      <div class="dy-dares" data-key="dy-dares">
        <p><b>¿A qué ${t.group ? 'los' : 'le'} retas?</b><small>${t.group && !both.length ? 'Juega quien acepte, hasta las 9:00' : tally}</small></p>
        ${IC.Day.kinds(state).map((k) => `<button type="button" data-tk="say" data-key="${k}" data-k="reto" data-r="${k}" data-x="${esc(IC.Day.askText(state, k))}">${esc(D.DARES[k].label)}</button>`).join('')}
      </div>`;
  }

  IC.DayUI = { CUP, crown, badge, card, short, strip, dares };
})(window);
