// Imperio Criminal — data/climb.js
// El camino de la Era II: las metas con sus premios y cómo se cierra el capítulo cuando das el salto a la ciudad.
// Las reglas están en core/climb.js y la pantalla en ui/climb.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // who = quién te da el premio     how = cómo se consigue     say = lo que te dice al dártelo
  // La última no se cobra: es dar el salto a la siguiente era.
  const GOALS = [
    {
      id: 'jardin', who: 'nico_growshop', name: 'Nico', title: 'Que otro riegue', need: 1,
      how: 'Contrata a un jardinero, ponlo al cargo de una habitación y espera a que te embolse su primera cosecha.',
      prize: '3 abonos completos y 2 semillas de las caras', opens: 'Cada habitación puede tener quien la cuide',
      say: 'Yo llevo quince años en esto y todavía riego yo. Y tú, ahí, mirando cómo riega otro. Toma, anda.',
    },
    {
      id: 'calle', who: 'el_pirri', name: 'El Pirri', title: 'Medio kilo sin bajar a la calle', need: 500, unit: 'g',
      how: 'Que tu gente venda 500 g: los chavales, a tus contactos y en el barrio; los repartidores, en los demás barrios.',
      prize: '300 €', opens: 'Lo que vende tu gente también da respeto',
      say: 'Medio kilo y tú sin levantarte de la silla. Esto es lo que te decía yo. Toma, de alguien que me debía un favor.',
    },
    {
      id: 'coche', who: 'beto_desguace', name: 'Beto', title: 'Un coche que no cante', need: 1,
      how: 'Compra el primer coche de la empresa en Banda, en la sección Negocios.',
      prize: 'Matrículas limpias para todos tus coches', opens: 'Con más maletero, El Pirri trae negocios más grandes',
      say: 'Bonito coche. Yo no he visto nada, no me cuentes nada, y estas matrículas te las has encontrado en la calle.',
    },
    {
      id: 'labo', who: '', name: 'El Pirri', title: 'Algo más que hierba', need: 3,
      how: 'Compra el laboratorio, contrata a un químico y que saque tres lotes.',
      prize: '8 cajas de material', opens: 'Hay socios de fuera que solo quieren esto',
      say: 'Tres lotes y todavía tengo las dos cejas. He pedido material de más, no le digas a nadie cómo.',
    },
    {
      id: 'kilo', who: 'el_pirri', name: 'El Pirri', title: 'Un kilo para gente de fuera', need: 1000, unit: 'g',
      how: 'Entrega 1 kg entre los negocios que te trae El Pirri. Lo del laboratorio también cuenta, por lo que vale.',
      prize: 'Tus socios se fían más de ti', opens: 'Pedirán cantidades más grandes',
      say: 'Un kilo entero. Me han llamado tres personas para preguntar quién eres. He dicho que depende de quién pregunte.',
    },
    { id: 'salto', who: '', name: '', title: 'Dar el salto a la ciudad', need: 1, how: '', prize: '', opens: '', say: '' },
  ];

  // Lo que se cuenta al cerrar la era, según cómo os habéis llevado El Pirri y tú
  const CHAPTER = {
    title: 'El barrio se te ha quedado pequeño',
    text: {
      bien: 'El Pirri ha dejado las llaves de su coche encima de la mesa y te ha dado un abrazo de los que crujen. Dice que tú ya no necesitas que nadie te lleve la agenda.',
      normal: 'El Pirri recoge su libreta, se pone la chaqueta y te da la mano sin decir gran cosa. Se queda mirando el local un momento más de lo normal.',
      mal: 'El Pirri y tú habéis tenido vuestros más y vuestros menos. Aun así, se ha quedado hasta el último día y hoy se despide de toda tu gente, uno por uno.',
    },
    next: 'Empieza la Era III: se abre el mapa. Cuatro bandas se reparten la ciudad y ya saben cómo te llamas. Los negocios de fuera siguen: ahora te los llevará tu propia gente.',
  };

  IC.ClimbData = { GOALS, CHAPTER };
})(window);
