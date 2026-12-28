// Imperio Criminal — core/verdict.js
// Qué tal estaba: cuándo te cuenta un cliente lo que le ha parecido lo que le vendiste, y qué puede decir según el rato que
// ha pasado. Unos te escriben nada más probarla, otros esa noche, otros al día siguiente y otros a los días.
// La opinión en sí se decide al vender (core/actions.js) y se manda desde core/tick.js. Las frases, en data/voices.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const DAY = 1440;

  const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const hour = (v) => (((v % DAY) + DAY) % DAY) / 60;
  const dayOf = (v) => Math.floor((v - 240) / DAY); // El día empieza a las cuatro, como en el resto del juego
  // A estas horas no te escribe nadie para contarte esto: ya te lo dirá por la mañana
  const wake = (v) => (hour(v) >= 2 && hour(v) < 9.5 ? Math.floor(v / DAY) * DAY + between(570, 780) : v);
  const nextDay = (v, days) => (dayOf(v) + days) * DAY + between(600, 900);

  // fb: lo que va a opinar { type, missing, why, grams }. Devuelve el minuto en que te lo dirá
  function plan(contact, fb, v) {
    // Lo que se ve en la báscula se sabe en cuanto se llega a casa
    if (fb.missing || fb.type === 'gift') return wake(v + between(20, 60));
    // Quien se siente estafado no espera a mañana, pero a quien no entiende se lo tiene que decir un amigo
    if (fb.type === 'real_scam') return wake(v + (contact.weedKnowledge === 'novato' ? between(150, 420) : between(40, 200)));
    const r = Math.random();
    if (r < 0.3) return wake(v + between(35, 85));
    if (r < 0.62) return wake(v + between(170, 420));
    // A los días solo opina a quien aún le queda
    if (r > 0.86 && fb.grams >= 3 && IC.People.peek(contact, v).daysLeft > 2.5) return nextDay(v, 2);
    return nextDay(v, 1);
  }

  // Lo que se puede decir ahora sin que chirríe. Cada marca es un hueco que no escribe nada: la frase que lleve una que no toca,
  // no sale. Se mira al mandarlo, y no al vender, porque puede haberse retrasado si estabais hablando de otra cosa
  function marks(state, fb, v) {
    const sold = fb.soldAtV === undefined ? fb.dueAtV - 32 : fb.soldAtV; // Las que estaban de camino en partidas de antes
    const gone = v - sold;
    const fest = IC.Fest.on(state, v);
    const yes = (x) => (x ? '' : undefined);
    return {
      ya: yes(gone <= 110),
      rato: yes(gone >= 150),
      hoy: yes(gone >= 150 && dayOf(v) === dayOf(sold)),
      tarde: yes(dayOf(v) === dayOf(sold) && gone >= 180 && hour(sold) < 17 && (hour(v) >= 18 || hour(v) < 4)),
      anoche: yes(dayOf(v) > dayOf(sold) && gone >= 660 && hour(v) >= 9),
      dias: yes(gone >= 44 * 60),
      primera: yes(fb.first),
      otra: yes(fb.again),
      poca: yes(fb.grams <= 1),
      mucha: yes(fb.grams >= 10),
      calor: yes(fest && fest.id === 'calor'),
      lluvia: yes(fest && fest.id === 'lluvia'),
    };
  }

  // Casi siempre dice algo de ese momento; el resto, lo de siempre
  function words(state, contact, fb, v, key, vars) {
    const all = Object.assign({}, vars, marks(state, fb, v));
    const now = Math.random() < 0.65 ? IC.Voice.say(contact, `${key === 'gusta_top' && Math.random() < 0.5 ? 'gusta' : key}_cuando`, all) : '';
    return now || IC.Voice.say(contact, key, all);
  }

  IC.Verdict = { plan, marks, words };
})(window);
