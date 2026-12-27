// Imperio Criminal — core/gun.js
// El pulso y la pistola: lo que te roban en «Un negocio seguro», lo que da la habilidad de armas y llevar la tuya encima.
// Las dos historias están en data/quests.js, los entrenos en core/skills.js y el cajón de la ficha en ui/skills.js.
//
// state.quests.marks.pulso   ya sabéis practicar (de toda la partida)
// state.own.gun              la tuya: { have: la tienes, on: la llevas encima }
// Nunca se dispara a nadie: sirve para que no te tiemble la mano y para que se lo piensen dos veces.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const COST = 400;
  const BAG = [30, 60, 120, 240]; // Lo que llevas a la nave, según la era
  const PURSE = [60, 250, 500, 900]; // Lo más que pueden quitarte en dinero
  const fail = (message) => ({ ok: false, message });
  const money = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
  const clamp = IC.State.clamp;

  const open = (state) => !!(state.quests && state.quests.marks && state.quests.marks.pulso);
  const mine = (state) => (state.own && state.own.gun) || { have: false, on: false };
  const have = (state) => !!mine(state).have;
  const on = (state) => have(state) && !!mine(state).on;
  const over = (lvl) => clamp((lvl || 3) - 3, 0, 7);
  const lvlOf = (state) => (open(state) ? over(state.stats.armas) : 0);

  // =========================================================================
  // LO QUE DA CADA NIVEL
  // =========================================================================
  const calmAt = (lvl) => over(lvl) * 0.08;
  const dodgeAt = (lvl) => over(lvl) * 0.06;
  const helpAt = (lvl) => 0.06 + over(lvl) * 0.01;
  const roundAt = (lvl) => over(lvl) * 30;

  // Cuánto te estorba la alerta: 1 es lo normal
  const nerves = (state) => 1 - Math.min(0.7, lvlOf(state) * 0.08 + (IC.Quests.perk(state, 'pulso') ? 0.1 : 0));
  // Llevarla ayuda donde hay que dar la cara: en los barrios y cobrando
  const help = (state, op) => (on(state) && !op.chase && (op.war || (op.own && op.own.kind === 'cobro')) ? helpAt(state.stats.armas) : 0);
  const note = (state, op) => (help(state, op) ? `Llevas la pistola: +${Math.round(help(state, op) * 100)} % en todo.` : '');
  const dodge = (state) => Math.random() < lvlOf(state) * 0.06;
  const roundMins = (state) => lvlOf(state) * 30;

  // =========================================================================
  // EL ROBO: nunca más que la bolsa y un pellizco de la caja. keep: qué parte salvas (de 0 a 1)
  // =========================================================================
  function rob(state, keep, half) {
    const saved = clamp(keep || 0, 0, 1) * 0.8;
    const era = Math.min(3, state.era || 0);
    const lots = IC.Stash.lots(state, 'home').slice().reverse(); // Primero, lo que menos vale
    const all = lots.reduce((n, l) => n + Math.floor(l.grams), 0);
    // Con poca hierba en casa, como mucho un tercio
    let left = Math.floor(Math.min(BAG[era], all / 3) * (half ? 0.5 : 1) * (1 - saved));
    let grams = 0;
    lots.forEach((l) => {
      const n = Math.min(left, Math.floor(l.grams));
      if (n > 0 && IC.Stash.take(state, l.strainId, l.qualityId, n, 'home')) {
        grams += n;
        left -= n;
      }
    });
    const cash = Math.floor(Math.min(PURSE[era], Math.max(0, state.cash) * 0.08) * (1 - saved));
    const text = [grams ? `${grams} g` : '', cash ? `${money(cash)} €` : ''].filter(Boolean).join(' y ');
    return { grams, cash, text };
  }

  // =========================================================================
  // LA TUYA
  // =========================================================================
  const give = (state) => void ((state.own || (state.own = { tripV: 0 })).gun = { have: true, on: false });

  function buy(state) {
    if (!open(state)) return fail('Todavía no conoces a nadie que te la venda.');
    if (have(state)) return fail('Ya tienes una.');
    // Mientras Salud no os la ofrezca, no hay nada que comprar
    if (!IC.Quests.perk(state, 'pulso')) return fail('Antes, acaba lo que has empezado con Salud.');
    if (state.cash < COST) return fail(`Necesitas ${COST} €.`);
    state.cash -= COST;
    give(state);
    IC.State.addLog(state, `Salud te vende una pistola vieja por ${COST} €. Se queda en el cajón.`, 'info');
    IC.Tell.say(state, 'arma', { cash: COST });
    IC.State.saveState(state);
    return { ok: true, message: 'Es tuya. De momento, en el cajón.' };
  }

  function carry(state, yes) {
    if (!have(state)) return fail('No tienes ninguna.');
    if (state.op || state.policeStop) return fail('Ahora no es el momento.');
    state.own.gun.on = !!yes;
    IC.State.saveState(state);
    return { ok: true, message: yes ? 'La llevas encima. Que no te paren.' : 'Al cajón. Donde mejor está.' };
  }

  // Te pillan con ella encima (core/police.js)
  function seized(state) {
    if (!on(state)) return false;
    state.own.gun = { have: false, on: false };
    IC.State.addLog(state, 'Llevabas la pistola encima: te la quitan, y la multa es el doble.', 'danger');
    IC.Tell.say(state, 'arma-fuera', {});
    return true;
  }

  Object.assign(IC.Actions, { gunBuy: buy, gunCarry: carry });
  IC.Gun = { COST, open, have, on, calmAt, dodgeAt, helpAt, roundAt, nerves, help, note, dodge, roundMins, rob, give, seized };
})(window);
