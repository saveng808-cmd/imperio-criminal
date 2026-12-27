// Imperio Criminal — data/trade.js
// El oficio de cada jugador: cómo se llama, qué cuenta para él, qué te da y lo que te dicen. Las reglas, en core/trade.js.
// Los nombres valen para cualquiera: no dicen si es él o ella.
//   {item} de qué te encargas    {who} quién lo dice    {n} cuántos    {g} cuánto género

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // art: el dibujo de su oficio en Tu gente (ui/crew.js), o el del marcador si empieza por «i-»
  // item: detrás de «me encargo de…»     how: con qué sube
  const TRADES = {
    jefe: {
      name: 'Al mando', art: 'i-corona', item: 'llevar a la gente', short: 'Llevar a la gente',
      how: 'Sube hablando con tu gente, contestando a lo que te piden, pasando revista y contratando.',
    },
    jardinero: {
      name: 'Con las plantas', art: 'regadera', item: 'las plantas', short: 'Cuidar las plantas',
      how: 'Sube plantando, regando, curando y recogiendo tú.',
    },
    chaval: {
      name: 'En la calle', art: 'bolsita', item: 'vender en persona', short: 'Vender en persona',
      how: 'Sube cada vez que vendes en persona o cierras un apaño.',
    },
    conductor: {
      name: 'En la carretera', art: 'volante', item: 'llevar la carga', short: 'Llevar la carga',
      how: 'Sube cada vez que llevas tú un viaje.',
    },
    maton: {
      name: 'Dando la cara', art: 'puno', item: 'dar la cara', short: 'Dar la cara',
      how: 'Sube cobrando deudas, haciendo la ronda y peleando por los barrios.',
    },
    contable: {
      name: 'Con los números', art: 'calculadora', item: 'las cuentas', short: 'Llevar las cuentas',
      how: 'Sube cada vez que cuadras tú la caja.',
    },
    quimico: {
      name: 'En el laboratorio', art: 'matraz', item: 'hacer los lotes', short: 'Hacer los lotes',
      how: 'Sube en las clases de El Profesor, haciendo lotes en tu mesa y repasando los de tu gente.',
    },
  };

  const LEVELS = ['', 'Primeros días', 'Se te da bien', 'Con oficio', 'De los mejores', 'Nadie lo hace como tú'];

  // Llevas días haciendo sobre todo esto: te proponen que sea lo tuyo
  const MUCHO = {
    jefe: ['Últimamente estás en todo: que si uno, que si otro. Dedícate a llevar a la gente, que se te da bien.', 'La gente ya te pregunta a ti antes de hacer nada. Igual lo tuyo es estar al mando.'],
    jardinero: ['Llevas días con las manos llenas de tierra. ¿Y si las plantas son lo tuyo?', 'Cada vez que te busco estás regando. Oye, que a lo mejor lo tuyo son las plantas.'],
    chaval: ['Te pasas el día en la calle con los clientes. Igual lo tuyo es vender en persona.', 'Medio barrio te compra a ti y no a los chavales. ¿Por qué no te dedicas a eso?'],
    conductor: ['Ya te conocen en todas las gasolineras. Lo tuyo es la carretera.', 'Entre viaje y viaje casi no te vemos. ¿Y si te dedicas a llevar la carga?'],
    maton: ['Cuando vas tú, la gente paga. Igual lo tuyo es dar la cara.', 'Los chavales preguntan si vas a pasar hoy. Dedícate a dar la cara, que se nota.'],
    contable: ['Contigo la caja cuadra siempre. ¿Y si te quedas tú con las cuentas?', 'Te he visto sonreír mirando una suma. Lo tuyo son los números.'],
    quimico: ['Pasas más horas en el laboratorio que en la calle. ¿Y si te dedicas a hacer los lotes?', 'Últimamente hueles a farmacia. Lo digo como algo bueno: lo tuyo es el laboratorio.'],
  };

  // La banda no llega a todo. Lo dice quien más lo nota
  const FALTA = {
    jardinero: [
      ['Voy de una planta a otra y no llego. Hay {n} sitios que se me quedan sin atender.', '¿Me echas una mano o buscamos a alguien?'],
      ['Son demasiadas plantas para mí. A {n} no llego ni corriendo.', 'O me ayudas tú o hace falta más gente.'],
    ],
    chaval: [
      ['Tenemos {g} en el almacén y no damos abasto para venderlo.', '¿Bajas tú también a la calle o metemos a alguien más?'],
      ['Entra más de lo que vendemos. Hay {g} esperando.', 'Si no bajas a echar una mano, hace falta otra persona.'],
    ],
  };

  const PIDE = {
    jefe: ['{who} dice que si llevas tú a la gente.'],
    jardinero: ['{who} dice que si te encargas tú de las plantas.'],
    chaval: ['{who} dice que si vendes tú en persona, que se te da bien.'],
    conductor: ['{who} dice que si llevas tú la carga a otros barrios.'],
    maton: ['{who} dice que si das tú la cara cuando haga falta.'],
    contable: ['{who} dice que si te quedas tú con las cuentas.'],
    quimico: ['{who} dice que si te encargas tú del laboratorio.'],
  };

  // Lo que contestas y lo que te dicen
  const SAY = {
    si: ['Pues sí, me dedico a eso.', 'Venga, es lo mío.', 'Hecho. Me pongo con ello.'],
    no: ['De momento sigo como estoy.', 'No, estoy bien así.', 'Ya veremos. Por ahora, no.'],
    ayudo: ['Yo te echo una mano.', 'Voy yo también, tranquilidad.', 'Me pongo contigo.'],
    busco: ['Voy a buscar a alguien.', 'Tienes razón. Hace falta más gente.'],
    aguanta: ['Toca aguantar un poco más.', 'Ahora no puede ser. Aguanta.'],
  };
  const BACK = {
    si: ['Así me gusta. Cada cual a lo que se le da bien.', 'Bien pensado. Lo demás ya saldrá.'],
    no: ['Como veas. Era por decir algo.', 'Vale, vale. Tú sabrás.'],
    ayudo: ['¡Menos mal! Entre dos se nota.', 'Se agradece de verdad.'],
    busco: ['Perfecto. Cuanto antes, mejor.', 'Vale. Yo aguanto hasta que venga.'],
    aguanta: ['Pues nada. Haré lo que pueda.', 'Ya. Siempre igual.'],
  };

  IC.TradeData = { TRADES, LEVELS, MUCHO, FALTA, PIDE, SAY, BACK };
})(window);
