// Imperio Criminal — data/training.js
// Los textos de los minijuegos de entrenar: cómo se juega cada uno y lo que se oye mientras tanto.
// Los minijuegos están en ui/traingames.js y las reglas en core/skills.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // how: cómo se juega. pad: lo que pone en el botón de abajo (sin él, se toca en el dibujo). key: con el teclado
  // unit: qué se va contando
  const PLAY = {
    pesas: {
      how: 'Mantén pulsado para levantar la barra y suelta cuando llegue a la franja verde.',
      pad: 'Mantén pulsado', key: 'O mantén la barra espaciadora', unit: ['repetición', 'repeticiones'],
    },
    flexiones: {
      how: 'Pulsa todo lo rápido que puedas para subir. Si paras, te caes.',
      pad: '¡Dale, dale!', key: 'O machaca la barra espaciadora', unit: ['flexión', 'flexiones'],
    },
    canas: {
      how: 'Te las lanzan por la barra. Pulsa justo cuando la jarra pase por el posavasos.',
      pad: 'Coger la caña', key: 'O la barra espaciadora', unit: ['caña al vuelo', 'cañas al vuelo'],
    },
    vecinos: {
      how: 'Toca a cada vecino cuando el círculo llegue a su cara. Cada acierto te quita minutos de charla.',
      key: 'O la barra espaciadora, que contesta al primero',
    },
    volante: {
      how: 'Mantén pulsado a un lado o al otro para girar y no te salgas de la línea clara.',
      pad: ['Izquierda', 'Derecha'], key: 'O las flechas del teclado', unit: ['tramo limpio', 'tramos limpios'],
    },
    motor: {
      how: 'La llave da vueltas sola. Pulsa cuando pase por la parte verde para apretar.',
      pad: 'Apretar', key: 'O la barra espaciadora', unit: ['tuerca', 'tuercas'],
    },
    ajedrez: {
      how: 'Fíjate por qué casillas pasa el caballo y repite el camino.',
      key: 'O muévete con el tabulador y pulsa Intro', unit: ['jugada', 'jugadas'],
    },
    latas: {
      how: 'Mantén pulsado para apuntar y suelta cuando la mira esté encima de la lata. Si esperas mucho, tiembla.',
      pad: 'Mantén y suelta', key: 'O mantén la barra espaciadora', unit: ['lata', 'latas'],
    },
    pulso: {
      how: 'Mantén pulsado para coger aire y suelta cuando el círculo llegue a la franja verde.',
      pad: 'Coger aire', key: 'O mantén la barra espaciadora', unit: ['respiración', 'respiraciones'],
    },
    libreta: {
      how: 'Haz la cuenta y pulsa cuando se encienda el resultado bueno.',
      pad: 'Ese', key: 'O la barra espaciadora', unit: ['cuenta cuadrada', 'cuentas cuadradas'],
    },
  };

  // Lo que sueltan los vecinos cuando les sigues la conversación
  const GOSSIP = [
    '¿Te has enterado de lo del tercero?',
    'A mí no me gusta hablar, pero…',
    'El del bajo no paga la comunidad desde marzo.',
    'Ayer había un coche parado ahí dos horas. Sin bajarse nadie.',
    'Mi hijo dice que vuelve en Navidad. Eso dijo el año pasado.',
    'Tú eres de buena familia, se te nota.',
    'Con esta humedad me duele hasta el apellido.',
    'La del kiosco lo sabe todo. Pregúntale a ella.',
    'Van a subir el alquiler otra vez, ya verás.',
    'Yo de noche oigo cosas y me doy la vuelta.',
    'Antes esta calle era otra cosa.',
    'Ese perro es más listo que su dueño.',
    'Si ves a mi marido, no me has visto.',
    'La patrulla pasa siempre cuando no hace falta.',
    'A tu edad yo ya tenía dos trabajos.',
    'Han abierto otra casa de apuestas. La tercera.',
    'Se casa la nieta del portero, ¿con quién dirás?',
    'Come algo, que estás en los huesos.',
    'El ascensor lleva así desde que lo pusieron.',
    'Dicen que el del segundo se va. De noche y sin avisar.',
  ];

  // Lo que se ve al acertar o fallar. Cada minijuego puede tener los suyos
  const SHOUTS = {
    perfect: ['¡Clavado!', '¡Perfecto!', '¡De libro!'],
    good: ['Bien', 'Vale', 'Dentro'],
  };

  // El resumen del final, según lo fino que hayas ido
  const ENDINGS = {
    pesas: ['Bajas la barra y te tiemblan los brazos. Buena señal.', 'Ni una repetición floja. Te miran desde la otra punta de la sala.'],
    flexiones: ['Te quedas boca abajo en el suelo, contando latidos.', 'Del tirón. El vecino de abajo debe de pensar que te mudas.'],
    canas: ['Sales del bar con más amigos que al entrar.', 'No se te ha escapado ni una. Aquí ya te llaman por tu nombre.'],
    vecinos: ['Os despedís tres veces, como manda la costumbre.', 'Te lo han contado todo, y sin preguntar.'],
    volante: ['Dejas el coche donde estaba. Nadie ha visto nada.', 'Ni un bandazo. El coche parecía otro.'],
    motor: ['Arranca a la tercera y suena casi bien.', 'Arranca a la primera. Suena como nuevo.'],
    ajedrez: ['El viejo recoge las piezas sin decir nada. Eso es que le ha gustado.', 'Le has visto venir en todas. Mañana quiere la revancha.'],
    latas: ['Recoges las latas. Alguna sigue entera, y se le nota orgullosa.', 'No queda una en pie. Salud asiente, que en ella es un aplauso.'],
    pulso: ['La moneda se cae al final. La próxima, menos.', 'La moneda ni se ha enterado.'],
    libreta: ['Las cuentas cuadran. Más o menos.', 'Al céntimo. Así da gusto.'],
  };

  IC.TrainData = { PLAY, GOSSIP, SHOUTS, ENDINGS };
})(window);
