// Imperio Criminal — data/own.js
// Lo que haces tú en vez de mandarlo: llevar un viaje, ir a cobrar a quien debe y cuadrar la caja. Reglas en core/own.js.
//
// Los momentos usan las piezas de data/jobs.js (o = con tirada, s = segura, r = resultado). En un viaje, la «parte» es de
// lo que pagan por la carga; en un cobro, de lo que te deben. Los textos valen para cualquiera, sea él o ella.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { o, s, r } = IC.JobsData.make;

  // =========================================================================
  // EN LA CARRETERA: lo que pasa por el camino. Aquí se decide cuánta carga llega bien
  // =========================================================================
  const ROAD = {
    ruta_atasco: {
      in: ['carretera'],
      text: 'Atasco en la entrada. Tres filas quietas, un sol que pega de frente y la carga detrás.',
      opts: [
        o('conduccion', 'Colarte por el carril de servicio', 0.56, r('Dos curvas, un bache y sales por delante de todo el mundo.', 0.58, 3), r('El carril acaba en una obra. Los obreros te aplauden.', 0.46, 14, { mins: 20 })),
        o('astucia', 'Salirte y cruzar por el polígono', 0.6, r('Ni un alma. Llegas antes que la radio.', 0.58, -4), r('Todas las calles se llaman igual. Das tres vueltas a la misma nave.', 0.48, 8, { mins: 25 })),
        s('Esperar con las manos en el volante', r('Una hora escuchando anuncios. La carga, intacta.', 0.52, 5, { mins: 30 })),
      ],
    },
    ruta_golpe: {
      in: ['carretera'],
      who: 'op_borracho',
      text: 'Un coche te da por detrás en un semáforo. Es un golpecito, pero su dueño ya baja con los papeles en la mano.',
      opts: [
        o('labia', 'Decirle que no ha sido nada', 0.58, r('«¡Qué gente más maja hay todavía!». Se va contentísimo.', 0.57, 0), r('Insiste en hacer el parte. Y en abrir el maletero para ver el daño.', 0.44, 20)),
        o('conduccion', 'Arrancar en cuanto se ponga en verde', 0.55, r('Cuando levanta la vista del papel, ya no estás.', 0.57, 4), r('Se queda en mitad de la calle gritando tu matrícula.', 0.48, 22)),
        s('Hacer el parte con toda la calma', r('Letra bonita, sonrisa y media hora perdida.', 0.52, 6, { mins: 25 })),
      ],
    },
    ruta_moto: {
      in: ['carretera'],
      text: 'Una moto lleva cuatro calles detrás de ti. Gira cuando giras y frena cuando frenas.',
      opts: [
        o('conduccion', 'Despistarla en la rotonda', 0.55, r('Tres vueltas y una salida a última hora. Ya no está.', 0.6, 2), r('Te mareas tú antes que la moto. Una caja se abre atrás.', 0.38, 14)),
        o('fuerza', 'Parar en seco y bajarte', 0.52, r('Se lo piensa, da la vuelta y se va. Sin una palabra.', 0.6, 5), r('No venía sola. Se llevan lo que tenían más a mano.', 0.3, 12, { hurt: true })),
        s('Pararte al lado de una comisaría', r('Nadie te sigue hasta ahí. Tú tampoco te quedas mucho.', 0.5, 14)),
      ],
    },
    ruta_bache: {
      in: ['carretera'],
      text: 'Un bache como una piscina. Algo ha crujido detrás y empieza a oler por todo el coche.',
      opts: [
        o('astucia', 'Taparlo con lo que lleves a mano', 0.6, r('Una manta, dos bolsas y un ambientador de pino. Listo.', 0.58, -2), r('Ahora huele a lo mismo, pero con pino.', 0.46, 16)),
        o('fuerza', 'Recolocar toda la carga en un arcén', 0.58, r('Diez minutos de tetris. No se vuelve a mover.', 0.59, 3, { energy: -5 }), r('Se te cae una caja. Rueda cuesta abajo, claro.', 0.42, 8, { energy: -7 })),
        s('Bajar las ventanillas y seguir', r('Pasas frío, pero corre el aire.', 0.52, 11)),
      ],
    },
  };

  // Al llegar: con esto se cierra el viaje
  const ARRIVE = {
    llega_nave: {
      who: 'op_camionero',
      text: 'Una persiana a medio subir. Alguien te hace señas para que metas el coche entero. «Venga, que se enfría».',
      opts: [
        o('labia', 'Contarlo juntos antes de descargar', 0.58, r('Sale justo. Te pagan sin una queja y con apretón de manos.', 0.5, 0), r('«¿No te fías?». Se ofende y te regatea hasta el último paquete.', 0.26, 6)),
        o('astucia', 'Dejar el coche de cara a la salida', 0.6, r('No hace falta, pero se dan cuenta. Pagan rápido.', 0.46, -5), r('Les parece raro. Tardan un siglo en contar.', 0.32, 10, { mins: 15 })),
        s('Descargar, cobrar y fuera', r('Dos palabras y un sobre. Algo menos de lo hablado.', 0.36, 3)),
      ],
    },
    llega_bar: {
      who: 'op_rubia',
      text: 'Es un bar cerrado, con las sillas encima de las mesas. La que reparte te pone un café y mira la carga.',
      opts: [
        o('labia', 'Hablar un rato y dejar que se confíe', 0.6, r('Acabáis hablando de su madre. Te paga lo tuyo y te invita al café.', 0.5, -3, { mins: 10 }), r('Hablas demasiado. Sabe que tienes prisa y baja el precio.', 0.27, 3)),
        o('fuerza', 'Poner la carga encima de la barra, de un golpe', 0.54, r('Se ríe. «Así me gusta». Billetes contados y a casa.', 0.49, 4), r('Se rompen dos vasos. Te los descuenta. Y el café.', 0.28, 8)),
        s('Aceptar lo que diga la báscula', r('Su báscula siempre pesa menos. Lo sabe todo el mundo.', 0.36, 0)),
      ],
    },
    llega_parking: {
      text: 'Segunda planta de un aparcamiento. Un coche hace luces: una larga y dos cortas. Es ahí.',
      opts: [
        o('conduccion', 'Ponerte puerta con puerta y no bajarte', 0.6, r('Todo pasa de una ventanilla a otra en un minuto. Limpísimo.', 0.5, -4), r('Rozas una columna. La alarma de al lado se vuelve loca.', 0.3, 18)),
        o('astucia', 'Dar una vuelta antes, por si hay alguien más', 0.6, r('Está limpio. Te lo agradecen: son de los tuyos en eso.', 0.48, -5, { mins: 8 }), r('Tantas vueltas ponen nervioso a cualquiera. Casi se van.', 0.32, 8)),
        s('Aparcar al lado y abrir el maletero', r('Rápido y sin arte. Pagan casi todo.', 0.37, 5)),
      ],
    },
  };

  // =========================================================================
  // A COBRAR: quien debe a tus chavales. kind = cómo se lo toma
  // =========================================================================
  const DEBT = {
    olvido_1: {
      who: 'yo',
      text: 'Te abre en zapatillas y se le cambia la cara. «Ay. Que lo de la semana pasada no lo pagué, ¿verdad?».',
      opts: [
        o('labia', 'Quitarle hierro y recordarle cuánto es', 0.66, r('«Qué vergüenza». Ya está buscando la cartera.', 0.5, 0), r('Se lía a contarte su semana entera. Con detalles.', 0.2, 4, { mins: 15 })),
        o('astucia', 'Preguntar si hoy era día de cobro', 0.6, r('Era hoy. Saca los billetes del bote de las galletas.', 0.55, 0), r('Era ayer. Ya no queda casi nada.', 0.25, 2)),
        s('Decir que vienes a por lo tuyo', r('Te da lo que lleva encima y promete buscar el resto.', 0.35, 3, { moral: -1 })),
      ],
    },
    evita_1: {
      who: 'yo',
      text: 'La mirilla se oscurece y se vuelve a aclarar. Hay alguien detrás de la puerta sin respirar.',
      opts: [
        o('astucia', 'Hacer que te vas y esperar en el rellano', 0.6, r('A los dos minutos sale con la basura. «Anda, hola».', 0.5, 0, { mins: 5 }), r('Tiene más paciencia que tú. Y televisión.', 0.15, 5, { mins: 25 })),
        o('labia', 'Hablarle a la puerta como si nada', 0.55, r('Le cuentas lo del recargo y la puerta se abre sola.', 0.5, 0), r('La puerta no contesta. El del segundo, sí.', 0.18, 12)),
        o('fuerza', 'Llamar hasta que tiemble el marco', 0.56, r('«¡Ya va, ya va!». Mano por la rendija y billetes en la mano.', 0.55, 9, { moral: -2 }), r('Sale todo el rellano menos quien tenía que salir.', 0.15, 20)),
      ],
    },
    bravo_1: {
      who: 'yo',
      text: 'Abre la puerta de par en par y se cruza de brazos. «¿Y qué vas a hacer si no te pago?».',
      opts: [
        o('fuerza', 'No contestar y dar un paso', 0.54, r('Da otro hacia atrás. Se acabó la obra de teatro.', 0.55, 4, { moral: -2 }), r('Te cierra la puerta en las narices. Literalmente.', 0.1, 14, { hurt: true })),
        o('labia', 'Recordarle quién le va a servir mañana', 0.6, r('Se lo piensa. Nadie más en el barrio le fía.', 0.5, 0), r('«Hay más gente vendiendo». Y tiene una lista.', 0.15, 6)),
        s('Sentarte en la escalera a esperar', r('Aguanta media hora. Luego empieza a preocuparse por los vecinos.', 0.35, 8, { mins: 30 })),
      ],
    },
    cobro_plazos: {
      who: 'yo',
      text: '«Todo hoy no puedo. Te doy una parte y el resto, cuando cobre». Lo dice mirando al suelo.',
      opts: [
        o('labia', 'Que llame a alguien y lo junte ahora', 0.56, r('Una llamada a su hermana y diez minutos. Está todo.', 0.55, 0, { mins: 10 }), r('Su hermana no le coge el teléfono. Tampoco se fía.', 0.2, 3)),
        o('astucia', 'Aceptar una cosa de valor en prenda', 0.58, r('Un reloj que no va, pero la prisa por recuperarlo sí. Mañana paga.', 0.5, 0), r('Es una tostadora. Te llevas una tostadora.', 0.25, 2)),
        s('Coger la parte y dejarlo en paz', r('Te lo agradece con un abrazo rarísimo.', 0.3, -3, { moral: 2 })),
      ],
    },
    cobro_familia: {
      who: 'yo',
      text: 'Desde la cocina, una voz mayor: «¿Quién es? ¿Es del trabajo? Dile que pase, que hay croquetas».',
      opts: [
        o('labia', 'Pasar y hacerte del trabajo', 0.6, r('Seis croquetas y el dinero dentro de una servilleta. Buen día.', 0.55, -4, { energy: 6, mins: 15 }), r('Te preguntan por el jefe, por el convenio y por las vacaciones.', 0.25, 4, { mins: 25 })),
        o('astucia', 'Decir bajito que mejor lo arregláis fuera', 0.62, r('Sale al rellano y paga lo que sea por que no entres.', 0.52, 0), r('«¿Qué cuchicheáis?». Ahora sois tres.', 0.25, 8)),
        s('Coger lo que lleve en el bolsillo y despedirte', r('«¡Qué educación!», dice la voz de la cocina.', 0.35, 0)),
      ],
    },
  };

  Object.assign(IC.JobsData.TWISTS, ROAD);
  Object.assign(IC.JobsData.MOMENTS, ARRIVE, DEBT);

  IC.OwnData = {
    ARRIVE: Object.keys(ARRIVE),
    ENDS: ['cobro_plazos', 'cobro_familia'],
    KINDS: { olvido: 'Se le ha olvidado', evita: 'No abre la puerta', bravo: 'Dice que no paga' },
    // Quien le vende te avisa. {who} quién debe, {n} cuánto
    TELL: {
      olvido: ['{who} se llevó lo suyo la semana pasada y se le ha olvidado pagar. Son {n}.'],
      evita: ['{who} me debe {n} y cada vez que voy hace como que no hay nadie en casa.'],
      bravo: ['{who} me debe {n} y dice que no piensa pagar. Así, a la cara.'],
    },
    ASK: ['¿Qué hacemos?', '¿Vas tú?', 'Tú dirás.'],
    SAY: { voy: ['Voy yo.', 'Dame la dirección, que me acerco.'], mando: ['Mando a {maton}.', 'Que vaya {maton}.'], perdono: ['Déjalo correr. Que se quede en paz.', 'No pasa nada. Perdonado.'] },
    BACK: { voy: ['Vale. Ten cuidado.'], mando: ['Con {maton} en la puerta se acuerda cualquiera.'], perdono: ['¿En serio? Bueno, se lo digo. Se va a alegrar.'] },
    // Lo que cuenta quien has mandado
    DONE: { bien: ['Cobrado: {n} de {who}. No ha hecho falta ni hablar.', '{who} ha pagado los {n}. Muy amable, además.'], medio: ['A {who} solo le he sacado {n}. Más no había.'], mal: ['{who} no estaba. O eso ponía en un papel en la puerta.'] },
    // Al volver de un viaje o de un cobro
    HOME: { bien: ['Todo entregado y todo cobrado.', 'Ida y vuelta, y ni un rasguño.'], medio: ['Parte se ha quedado por el camino.'], vuelta: ['Das media vuelta. La carga vuelve contigo.'] },
    PAID: { bien: ['«Ya está. Y perdona, de verdad».', '«Toma. Estamos en paz, ¿no?».'], medio: ['«Es lo que tengo. No me mires así».'], nada: ['La puerta se cierra. Otro día será.'] },
  };
})(window);
