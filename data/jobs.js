// Imperio Criminal — data/jobs.js
// Los encargos por momentos: qué trabajos hay, quién los da y qué puede pasar en cada uno. Las reglas están
// en core/jobs.js. Para añadir uno: un momento de entrada, otro de final y su ficha en JOBS. Los giros de
// en medio (TWISTS) son compartidos: cada encargo dice de qué tipo son los suyos.
//
//   o(habilidad, texto, suerte, sale, falla)   opción con tirada. suerte = probabilidad con el nivel de referencia
//   s(texto, resultado)                        opción segura, sin tirada
//   r(texto, parte, alerta, más)               resultado. parte = trozo del pago que te llevas (1 = todo)
//   más: mins, energy, cash, heat, respect, moral, tons, factions, hurt, end

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Fallar hace ruido: con dos fallos ya se nota mucho, y con otro más salen a por ti
  const NOISE = 1.75;
  const o = (stat, label, base, win, lose) => ({ stat, label, base, win, lose: Object.assign({}, lose, { alert: Math.round(lose.alert * (lose.alert > 0 ? NOISE : 1)) }) });
  const s = (label, win) => ({ label, sure: true, win });
  const r = (text, loot, alert, more) => Object.assign({ text, loot: loot || 0, alert: alert || 0 }, more);

  // Gente que solo sale en los encargos (sus caras están en data/faces.js)
  const PEOPLE = {
    op_paraguas: 'El del paraguas',
    op_vecina: 'La vecina del segundo',
    op_vigilante: 'El vigilante',
    op_chispa: 'Chispa',
    op_perro: 'Uno de Los Perros',
    op_fermin: 'Fermín',
    op_chaval: 'Un chaval sin carné',
    op_borracho: 'Un cliente con muchas copas',
    op_rubia: 'La que reparte',
    op_casero: 'El casero',
    op_camionero: 'El conductor',
    op_emisario: 'El emisario de La Firma',
    op_chivato: 'El que habla de más',
    op_estibadora: 'La jefa de turno',
    op_portero: 'El portero',
    op_patrulla: 'El agente del control',
  };

  // =========================================================================
  // GIROS: lo que se tuerce a mitad. in = en qué tipo de encargo puede salir
  // =========================================================================
  const TWISTS = {
    perro: {
      in: ['dentro'],
      text: 'Un perro enorme se levanta detrás de la reja. No ladra. Todavía.',
      opts: [
        o('astucia', 'Quedarte quieto hasta que se aburra', 0.62, r('Te huele, bosteza y se vuelve a tumbar. Pasas a su lado de puntillas.', 0, -4, { mins: 4 }), r('Ladra como si le pagaran por hacerlo. Se enciende una luz.', 0, 28)),
        o('fuerza', 'Saltar la reja antes de que llegue', 0.55, r('Caes al otro lado con medio segundo de ventaja.', 0, 6, { energy: -4 }), r('Llega antes que tú. Te quedas sin un trozo de pantalón y con una buena marca.', 0, 14, { hurt: true })),
        s('Darle tu bocadillo', r('Mueve el rabo. Tú te quedas sin cenar.', 0, 5, { energy: -8 })),
      ],
    },
    vecina: {
      in: ['calle', 'dentro', 'coche'],
      who: 'op_vecina',
      text: 'Se enciende una luz en el segundo piso. Una mujer en bata se asoma: «¿Quién anda ahí a estas horas?».',
      opts: [
        o('labia', 'Decirle que eres el del gas', 0.55, r('«Pues ya era hora, llevo una semana llamando». Cierra la ventana.', 0, -3), r('«¿A estas horas?». Ya tiene el teléfono en la mano.', 0, 26)),
        o('astucia', 'Pegarte a la pared y no respirar', 0.6, r('Mira un rato, murmura algo del barrio y apaga.', 0, 2, { mins: 5 }), r('Pisas una lata. Claro que pisas una lata.', 0, 22)),
        s('Acabar deprisa, que mire lo que quiera', r('Te ha visto la cara. Y tiene buena memoria.', 0, 18)),
      ],
    },
    linterna: {
      in: ['dentro', 'muelle'],
      who: 'op_vigilante',
      text: 'Una linterna dobla la esquina. El vigilante no tenía que pasar hasta dentro de media hora.',
      opts: [
        o('astucia', 'Meterte detrás de unas cajas', 0.6, r('La luz pasa por encima de tu cabeza y sigue.', 0, 3, { mins: 6 }), r('La luz se para justo en tus zapatos.', 0, 28)),
        o('labia', 'Saludarle como si trabajaras aquí', 0.5, r('«Ah, ¿tú eres el nuevo?». Le dices que sí. Hasta te da un caramelo.', 0, -8), r('«¿Y tu acreditación?». Buena pregunta.', 0, 25)),
        s('Invitarle a un café', r('Coge el billete y mira la hora. «Yo por aquí ya he pasado».', 0, 2, { cash: -15 })),
      ],
    },
    sirena: {
      in: ['calle', 'coche', 'puerta', 'muelle'],
      text: 'Una sirena a dos calles. Puede que no sea por ti.',
      opts: [
        o('astucia', 'Escuchar hacia dónde va', 0.62, r('Se aleja. Una pelea en otro sitio, seguramente.', 0, -10), r('Se acercaba. Cuando te das cuenta ya hay luces azules en los cristales.', 0, 26)),
        o('fuerza', 'Correr hasta el portal de al lado y esperar', 0.58, r('Pasan de largo sin mirar. Vuelves a salir sin aliento.', 0, 0, { energy: -5, mins: 5 }), r('Alguien corriendo de noche llama la atención. Mucho.', 0, 20, { energy: -5 })),
        s('Seguir a lo tuyo', r('No pasa nada. Pero han mirado hacia aquí.', 0, 15)),
      ],
    },
    chispa: {
      in: ['calle', 'dentro', 'coche', 'puerta', 'muelle', 'timba'],
      who: 'op_chispa',
      text: 'Chispa había venido a echarte una mano y se ha quedado blanco. «Nos han visto. Te lo juro. Vámonos ya».',
      opts: [
        o('labia', 'Hablarle bajito hasta que se calme', 0.58, r('Respira hondo tres veces. «Vale. Vale. ¿Qué cojo?». Trabaja por dos.', 0.1, -3), r('Sale corriendo y se lleva por delante un cubo de basura.', 0, 24)),
        o('fuerza', 'Mandarlo a casa y hacerlo tú solo', 0.62, r('Se va aliviado. Tú acabas con la espalda rota, pero acabas.', 0, 0, { energy: -8 }), r('Tardas el doble, y cada minuto aquí se nota.', 0, 16, { energy: -10, mins: 12 })),
        s('Darle algo y que se vaya contento', r('Se marcha silbando con su parte.', -0.15, 0)),
      ],
    },
    siguen: {
      in: ['calle', 'cobro'],
      text: 'Llevas tres esquinas oyendo los mismos pasos detrás.',
      opts: [
        o('astucia', 'Dar dos vueltas a la manzana', 0.6, r('A la segunda vuelta ya no suena nadie más que tú.', 0, -4, { mins: 8 }), r('A la segunda vuelta son dos.', 0, 22, { mins: 8 })),
        o('fuerza', 'Girarte y preguntarle qué quiere', 0.55, r('Un chaval con capucha. Balbucea algo de la hora y se larga.', 0, 0, { respect: 1 }), r('Quería tu cartera. Se la quitas de la mano, pero te deja el labio partido.', 0, 12, { hurt: true })),
        s('Meterte en un bar hasta que se canse', r('Un café larguísimo. Cuando sales no hay nadie.', 0, 3, { mins: 25, cash: -2 })),
      ],
    },
    candado: {
      in: ['dentro'],
      text: 'En la puerta hay un candado que no estaba en el plan.',
      opts: [
        o('fuerza', 'Arrancarlo de un tirón', 0.55, r('Cede a la primera. Estaba más viejo que tú.', 0, 7), r('Suena como una campana. Dos veces.', 0, 25)),
        o('astucia', 'Buscar la llave donde la dejaría cualquiera', 0.6, r('Debajo de la maceta. La gente es así.', 0, 0, { mins: 4 }), r('Debajo de la maceta solo hay tierra. Y ya llevas un rato agachado.', 0, 14, { mins: 12 })),
        s('Dar toda la vuelta y entrar por detrás', r('Barro hasta las rodillas, pero entras.', 0, 8, { mins: 15, energy: -5 })),
      ],
    },
    camara: {
      in: ['dentro', 'muelle'],
      text: 'Han puesto una cámara nueva justo encima de la puerta. El piloto rojo parpadea.',
      opts: [
        o('astucia', 'Contar cuánto tarda en girar', 0.6, r('Once segundos. Te sobran tres.', 0, 0, { mins: 5 }), r('Once segundos. Tardas doce.', 0, 24)),
        o('labia', 'Pasar por debajo saludando', 0.45, r('Nadie sospecha de alguien que saluda.', 0, -5), r('Quien mira las pantallas no conoce a nadie con tu cara.', 0, 26)),
        s('Subirte la capucha y agachar la cabeza', r('Sales en el vídeo. De espaldas y borroso, pero sales.', 0, 14)),
      ],
    },
    rival: {
      in: ['calle', 'puerta', 'cobro', 'muelle'],
      who: 'op_perro',
      text: '«Esta calle es de Los Perros. ¿Y tú de quién eres?». Son dos y no tienen prisa.',
      opts: [
        o('labia', 'Decirle dos nombres que conozca', 0.55, r('Se miran. «Haberlo dicho antes». Hasta te abren paso.', 0, 0, { factions: { perros: 2 } }), r('Uno de los nombres no era buena idea.', -0.2, 14)),
        o('fuerza', 'Aguantarles la mirada', 0.5, r('El primero en apartarla es él. Se va a contar que no te achicas.', 0, 4, { respect: 2 }), r('Aguantas la mirada. El puñetazo, no tanto.', -0.2, 12, { hurt: true })),
        s('Pagarles el paso', r('Cuentan el dinero delante de ti. Te vas con mal sabor de boca.', 0, 0, { cash: -20 })),
      ],
    },
    movil: {
      in: ['dentro', 'timba', 'cobro'],
      text: 'Te suena el móvil en el peor momento posible. Es tu madre.',
      opts: [
        o('astucia', 'Apagarlo dentro del bolsillo', 0.65, r('Dos segundos eternos. Nadie se ha girado.', 0, 2), r('En vez de apagarlo, pones el altavoz. «¿Has cenado? ¿Me oyes? ¿Has cenado?».', 0, 22)),
        o('labia', 'Contestar: «Sí, mamá, ya he cenado»', 0.58, r('Nadie desconfía de alguien que habla con su madre. Se relajan.', 0, -10), r('Quiere saber con quién estás, qué has cenado y si te has abrigado.', 0, 17, { mins: 9 })),
      ],
    },
    rueda: {
      in: ['coche'],
      text: 'El coche empieza a cojear. Rueda pinchada.',
      opts: [
        o('conduccion', 'Seguir con ella así, muy despacio', 0.55, r('Llegas echando chispas, pero llegas.', 0, 5), r('La llanta deja un surco por toda la avenida. Discreto no es.', 0, 22)),
        o('fuerza', 'Cambiarla en dos minutos', 0.6, r('Dos minutos y medio. En un taller te contrataban.', 0, 0, { energy: -5, mins: 5 }), r('Un tornillo no sale. No sale. No sale.', 0, 14, { energy: -7, mins: 18 })),
        s('Parar y hacerlo con calma', r('Un señor se ofrece a ayudarte. Y a mirarlo todo.', 0, 12, { mins: 20 })),
      ],
    },
    gasolina: {
      in: ['coche'],
      text: 'La aguja del depósito lleva tres calles por debajo de cero.',
      opts: [
        o('conduccion', 'Apagar en las bajadas y rezar', 0.6, r('Entras en la última recta con el motor apagado y en silencio. Perfecto, en realidad.', 0, -5), r('Se para en mitad de un cruce. Te toca empujar delante de todo el mundo.', 0, 20, { energy: -8 })),
        o('labia', 'Pedirle un poco a un taxista', 0.55, r('«Anda, toma, que a mí también me ha pasado».', 0, 0, { mins: 6 }), r('Te hace tantas preguntas que acabas inventándote una boda.', 0, 14, { mins: 12 })),
        s('Parar en la gasolinera de la esquina', r('Pagas, sonríes a la cámara y sigues.', 0, 9, { cash: -10, mins: 8 })),
      ],
    },
    control: {
      in: ['ruta'],
      who: 'op_patrulla',
      text: 'Han montado un control en plena entrega. Tres coches por delante y el maletero cargado.',
      opts: [
        o('conduccion', 'Salirte por la vía de servicio', 0.55, r('Un giro limpio, sin acelerar. Nadie levanta la vista.', 0.15, 0, { respect: 2 }), r('Una moto sale detrás de ti. La pierdes en el polígono, pero ya han dado el aviso.', 0, 30)),
        o('labia', 'Bajar la ventanilla el primero', 0.5, r('Le das los papeles y las buenas noches. Te deja pasar sin abrir el maletero.', 0.1, -5), r('«Abra atrás, por favor». Sales de esta, pero dejando la mitad.', -0.35, 18)),
        o('fuerza', 'Pisar a fondo y atravesar la valla', 0.45, r('Vuelan trozos de valla. Nadie se esperaba eso.', 0.1, 22, { heat: 8 }), r('La valla aguanta más de lo que parecía. El coche, menos.', -0.2, 35, { hurt: true, heat: 10 })),
      ],
    },
    furgoneta: {
      in: ['ruta', 'muelle'],
      text: 'En la cuneta hay una furgoneta averiada. Lleva el sello de Los del Puerto y no hay nadie dentro.',
      opts: [
        o('fuerza', 'Pasar la carga a tu coche', 0.55, r('Media carga en diez minutos. En el puerto van a preguntar quién ha sido.', 0.5, 15, { tons: 0.4, moral: -10, factions: { puerto: -18 }, energy: -6 }), r('Vuelve el conductor con la grúa. Sales de allí con las manos vacías y la cara vista.', 0, 25, { factions: { puerto: -12 } })),
        o('astucia', 'Venderle el sitio a Los Fantasmas', 0.45, r('Una llamada de veinte segundos. El dinero llega antes de que cuelgues.', 0.35, 4, { factions: { fantasmas: 10 }, respect: 3 }), r('Ya lo sabían. Y ahora saben también dónde estás tú.', 0, 14)),
        s('Avisar a los del Puerto', r('Llegan en cinco minutos. Te dan la mano, uno detrás de otro.', 0.1, 0, { moral: 8, factions: { puerto: 14 }, mins: 10 })),
      ],
    },
    cuota: {
      in: ['barrio'],
      who: 'op_perro',
      text: 'Dos de Los Perros han entrado en tu territorio a pedir cuota. A plena luz.',
      opts: [
        o('fuerza', 'Sacarlos tú mismo', 0.55, r('Salen volando sobre la acera. Aquí nadie vuelve a pedir cuota.', 0.1, 12, { respect: 6, factions: { perros: -10 } }), r('Eran tres. El tercero estaba detrás.', 0, 16, { hurt: true, factions: { perros: -5 } })),
        o('labia', 'Sentarte a hablar de esquinas', 0.5, r('Dos cafés y un mapa en una servilleta. Se van contentos.', 0, 0, { moral: 5, factions: { perros: 9 }, respect: 3, mins: 10 }), r('«¿Hablar? A hablar se va al bar». Rompen un cristal al salir.', -0.1, 18)),
        s('Darles algo y ganar tiempo', r('Cogen el sobre. Volverán, claro.', 0, 0, { cash: -30, respect: -2 })),
      ],
    },
    borracho: {
      in: ['puerta'],
      who: 'op_borracho',
      text: 'Lleva tres horas diciendo que es íntimo del dueño. Quiere entrar. Con el vaso en la mano.',
      opts: [
        o('labia', 'Pedirle que te cuente cómo se conocieron', 0.6, r('Empieza en 1987. A los diez minutos él mismo pide un taxi.', 0.15, -5, { mins: 10 }), r('Se ofende, se quita la chaqueta y se le cae el vaso encima de tres personas.', 0, 20)),
        o('fuerza', 'Acompañarle a la esquina del brazo', 0.6, r('Va encantado. Cree que sois amigos.', 0.15, 2), r('Se tira al suelo y grita que le estás matando. Hay móviles grabando.', 0, 24)),
        s('Dejarle pasar y que sea lo que Dios quiera', r('Dentro se oye un vaso. Y otro. Sergio te mira.', -0.15, 6)),
      ],
    },
    trampas: {
      in: ['timba'],
      who: 'op_rubia',
      text: 'Has visto dos veces el mismo as de picas. La que reparte sabe que lo has visto.',
      opts: [
        o('astucia', 'Callarte y apostar cuando reparta otro', 0.58, r('Dos manos tontas y una muy buena. Ella te guiña un ojo.', 0.25, 0), r('Repartía ella todas. Te das cuenta tarde.', -0.2, 6)),
        o('labia', 'Pedir baraja nueva con una broma', 0.55, r('Se ríe toda la mesa. La baraja cambia y tu suerte también.', 0.2, -3), r('No se ríe nadie. El de la puerta se ha levantado.', 0, 25)),
        s('Seguir jugando poco', r('Pierdes despacio, que también es un arte.', -0.1, 0)),
      ],
    },
  };

  // =========================================================================
  // LA HUIDA: cuando la alerta llega al tope. Los despistas o te pillan
  // =========================================================================
  const CHASE = {
    text: 'Se acabó. Luces azules en las dos puntas de la calle y alguien señalándote. O sales ahora o no sales.',
    opts: [
      o('fuerza', 'Correr', 0.5, r('Una valla, un patio, una azotea y tres calles más. Cuando paras solo se oye tu respiración.', 0, 0, { end: 'escaped', energy: -10 }), r('Corres bien, pero el otro venía por la calle de atrás.', 0, 0, { end: 'caught' })),
      o('conduccion', 'Saltar al coche', 0.5, r('Arranca a la primera. Dos cruces, luces apagadas y a casa por el camino largo.', 0, 0, { end: 'escaped' }), r('Se te cala. Golpean el cristal con la linterna.', 0, 0, { end: 'caught' })),
      o('astucia', 'Desaparecer donde nadie mira', 0.5, r('Media hora dentro de un contenedor de cartón. Hueles fatal, pero eres libre.', 0, 0, { end: 'escaped', mins: 30 }), r('Miran en el primer sitio. Siempre miran en el primer sitio.', 0, 0, { end: 'caught' })),
      s('Soltarlo todo y levantar las manos', r('«Buena decisión», dice el agente. No suena a cumplido.', 0, 0, { end: 'surrender' })),
    ],
  };

  // =========================================================================
  // ENTRADAS, FINALES Y TENTACIONES
  // =========================================================================
  const MOMENTS = {
    // --- El paquete del puente ---
    paquete_1: {
      who: 'op_paraguas',
      text: 'El del paraguas está donde dijo El Tuerto. Mira a los dos lados antes de hablar: «Llegas tarde».',
      opts: [
        o('labia', 'Decirle que te manda El Tuerto y sonreír', 0.6, r('Se le relaja la cara. Te da la caja y hasta te tapa con el paraguas.', 0.45, 0), r('«Aquí nadie conoce a ningún tuerto». Tarda un cuarto de hora en fiarse.', 0.25, 16, { mins: 12 })),
        o('astucia', 'Mirar desde lejos si ha venido solo', 0.58, r('Solo y con prisa. Te acercas cuando ya mira el reloj y no regatea.', 0.5, -4, { mins: 6 }), r('Se cansa de esperar, deja la caja en el suelo y se va. La ve medio puente.', 0.35, 18)),
        s('Coger la caja y andando', r('Ni buenas noches. La caja pesa más de lo que parece.', 0.3, 8)),
      ],
    },
    paquete_2: {
      who: 'op_camionero',
      text: 'Una furgoneta blanca espera con el motor en marcha al final de la bajada. «La caja», dice el conductor, sin bajar el cristal del todo.',
      opts: [
        o('labia', 'Primero el dinero, luego la caja', 0.52, r('Se ríe, pero te lo pasa por la rendija. Un poco de más, por la cara.', 0.75, 0), r('Se la queda sin contar nada. «Tu jefe ya te dará lo tuyo».', 0.2, 12)),
        o('astucia', 'Fijarte en la matrícula y decirla en voz alta', 0.56, r('Se pone serio y te paga hasta el último euro. Y no vuelve a tutearte.', 0.65, 3, { respect: 1 }), r('No le ha hecho ninguna gracia.', 0.25, 20)),
        s('Dar la caja y coger lo que te den', r('Un sobre finito. Podría ser peor.', 0.3, 0)),
      ],
    },

    // --- Un coche que no arranca ---
    coche_1: {
      text: 'El coche está donde dijo Rubén, con dos dedos de polvo y una multa en el cristal. La llave entra. El motor no quiere.',
      opts: [
        o('conduccion', 'Escucharlo y volver a intentarlo con cariño', 0.6, r('A la tercera ronronea. Era solo que nadie le hablaba bien.', 0.4, 0), r('Suena como una vaca triste. En toda la calle.', 0.15, 20)),
        o('fuerza', 'Empujarlo cuesta abajo y saltar dentro', 0.52, r('Arranca a mitad de la bajada. De película.', 0.5, 5, { energy: -6 }), r('La cuesta se acaba antes de que arranque. Vuelta a empujar.', 0.15, 15, { energy: -10, mins: 10 })),
        s('Llamar a Rubén para que te lo explique', r('Un cuarto de hora con el altavoz puesto. Arranca.', 0.25, 6, { mins: 15 })),
      ],
    },
    coche_2: {
      text: 'Quedan seis calles hasta el taller. Los semáforos están en ámbar y hay una patrulla aparcada delante de la churrería.',
      opts: [
        o('conduccion', 'Pasar despacio, como quien vuelve de currar', 0.56, r('Ni levantan la vista del chocolate.', 0.75, 0), r('Se te apaga justo delante. Te miran los dos a la vez.', 0.2, 34)),
        o('astucia', 'Dar la vuelta por el polígono', 0.6, r('Diez minutos más y ni un alma. Rubén ya tiene la persiana subida.', 0.6, -5, { mins: 12 }), r('Te pierdes. Llegas cuando ya hay gente en la calle.', 0.35, 14, { mins: 25 })),
        s('Dejarlo a tres calles y que vaya él', r('Rubén refunfuña y te paga menos. Es justo.', 0.3, 0)),
      ],
    },

    // --- Las cosas de Yoli ---
    trastero_1: {
      text: 'El trastero 14 está al fondo del pasillo. Yoli jura que las cosas son suyas. El cerrojo no opina lo mismo.',
      opts: [
        o('fuerza', 'Empujar la puerta hasta que se rinda', 0.55, r('Se rinde. Dentro huele a naftalina y a discusión.', 0.35, 6), r('La puerta se rinde. La bisagra lo cuenta a gritos.', 0.3, 24)),
        o('astucia', 'Esperar a que salga otro y colarte', 0.6, r('Un señor con una bici te sujeta la puerta y todo.', 0.4, -3, { mins: 10 }), r('El señor de la bici pregunta en qué trastero estás. Te equivocas de número.', 0.25, 16, { mins: 10 })),
        s('Pasar por el hueco de arriba', r('Entras. Con más telarañas de las que quisieras.', 0.25, 8, { energy: -5 })),
      ],
    },
    trastero_2: {
      text: 'Dentro está todo: sus cajas, la tele y una maleta de la que nadie te había hablado.',
      opts: [
        o('fuerza', 'Cargar con todo de una vez', 0.5, r('Pareces una mudanza con piernas, pero sale todo.', 0.75, 6, { energy: -6 }), r('La tele decide bajar las escaleras por su cuenta.', 0.25, 26)),
        o('astucia', 'Coger solo lo de la lista', 0.62, r('Ordenado y rápido. No parece que haya entrado nadie.', 0.55, -6), r('La lista decía «caja azul». Hay seis cajas azules.', 0.35, 14, { mins: 14 })),
        s('Las cajas y fuera', r('La tele se queda. Yoli lo entenderá, o no.', 0.3, 0)),
      ],
    },
    trastero_3: {
      text: 'La maleta pesa y suena a cosa buena. Fuera se oyen voces en el pasillo.',
      opts: [
        o('astucia', 'Abrirla aquí mismo', 0.48, r('Relojes. Un montón de relojes. Te guardas los que andan.', 0.6, 8), r('Está llena de tenedores. Y las voces ya están en la puerta.', 0, 40)),
        o('fuerza', 'Echártela al hombro y salir andando', 0.45, r('Saludas a los del pasillo con la barbilla. Se apartan.', 0.7, 10, { energy: -6 }), r('El asa se rompe. El ruido llega hasta la calle.', 0, 42)),
        s('Dejarla donde está', r('No era tuya ni de Yoli. A veces eso también cuenta.', 0, 0, { moral: 2 })),
      ],
    },

    // --- Una cuenta sin pagar ---
    cobro_1: {
      who: 'op_fermin',
      text: 'Fermín debe tres meses de cañas en el bar de Carla. Te ve venir y de pronto le interesa muchísimo un escaparate de lámparas.',
      opts: [
        o('labia', 'Preguntarle por las lámparas', 0.6, r('Hablas de bombillas dos minutos. Al tercero saca él el tema.', 0.4, 0), r('«Yo a Carla le pagué. Creo. Pregúntale». Vas y vienes.', 0.2, 10, { mins: 15 })),
        o('fuerza', 'Ponerte entre él y la calle', 0.55, r('Mira a la izquierda, mira a la derecha y suspira.', 0.45, 8), r('Se te escurre por debajo del brazo. Está en forma, el tío.', 0.1, 18, { energy: -6 })),
        s('Decirle a lo que vienes', r('«Hombre, justo iba a ir yo». Ya.', 0.25, 0)),
      ],
    },
    cobro_2: {
      who: 'op_fermin',
      text: 'Abre la cartera. Hay algo dentro, pero también la foto de dos crías con el uniforme del cole.',
      opts: [
        o('labia', 'Que pague la mitad hoy y ponerle fecha al resto', 0.6, r('Lo apunta en la mano. Te da las gracias, y lo dice de verdad.', 0.65, 0, { moral: 4 }), r('Te cuenta su vida entera. Acabas sujetándole la bolsa de la compra.', 0.3, 0, { moral: 3, mins: 15 })),
        o('fuerza', 'Quitarle la cartera de la mano', 0.6, r('No dice nada. Eso es lo peor.', 0.85, 10, { moral: -6, heat: 2 }), r('Grita. Sale el de las lámparas con una escoba.', 0.2, 30, { moral: -6 })),
        s('Coger un billete y perdonarle el resto', r('Carla no va a estar contenta. Él sí.', 0.3, 0, { moral: 6 })),
      ],
    },

    // --- La puerta del garito ---
    puerta_1: {
      who: 'op_chaval',
      text: '«Tengo dieciocho. Me he dejado el carné en casa». Detrás hay otros cinco que también se lo han dejado en casa.',
      opts: [
        o('labia', 'Preguntarle en qué año nació', 0.62, r('Se pone a restar. Los otros cinco ya se están yendo.', 0.35, 0), r('Se lo sabía. Y ahora la cola entera se ríe de ti.', 0.2, 10)),
        o('fuerza', 'Cruzarte de brazos y no decir nada', 0.6, r('Quince segundos de silencio. Se van a por una hamburguesa.', 0.35, 2), r('Te hacen una foto. Y luego otra con flash.', 0.2, 13)),
        s('Mandarlos al bar de enfrente', r('El de enfrente te saluda con un dedo.', 0.25, 4)),
      ],
    },
    puerta_2: {
      text: 'Hora de cerrar. Dos tipos se empujan en la acera y ya se ha hecho el corro.',
      opts: [
        o('fuerza', 'Meterte en medio', 0.54, r('Uno en cada mano. Se acabó la pelea y medio barrio lo ha visto.', 0.75, 5, { respect: 2 }), r('Te llevas el que no iba para ti.', 0.3, 18, { hurt: true })),
        o('labia', 'Gritar que alguien se lleva el coche rojo', 0.56, r('Los dos tenían coche rojo. Nunca falla.', 0.7, 0), r('Nadie tiene coche rojo. El corro crece.', 0.3, 20)),
        s('Bajar la persiana y dejarlos fuera', r('Lo que pasa en la acera es de la acera.', 0.4, 12)),
      ],
    },

    // --- Ojos en la esquina ---
    vigilar_1: {
      text: 'Hora y media en la esquina, silbando si ves algo raro. A los diez minutos aparca un coche gris con dos dentro. No se baja nadie.',
      opts: [
        o('astucia', 'Mirarlos en el reflejo de un escaparate', 0.62, r('Uno se está comiendo un bocadillo y el otro llora. No son policías: es una ruptura.', 0.45, -5), r('Te han visto mirarlos. Ahora os miráis todos.', 0.25, 16)),
        o('labia', 'Acercarte a pedirles fuego', 0.55, r('No fuman, pero te cuentan que esperan a su hermana. Tranquilo.', 0.5, 0), r('No fuman. Y tú tampoco, se te nota.', 0.2, 18)),
        s('Silbar por si acaso', r('El Tuerto retrasa todo media hora. No está contento, pero está a salvo.', 0.25, 0, { mins: 20 })),
      ],
    },
    vigilar_2: {
      text: 'Llega la furgoneta de El Tuerto. Mientras descargan, una patrulla gira al fondo de la calle, sin prisa.',
      opts: [
        o('labia', 'Ir a preguntarles por una calle que no existe', 0.54, r('Cinco minutos mirando un mapa los tres juntos. Detrás, la furgoneta se va.', 0.75, 0, { respect: 1 }), r('Te mandan al otro lado de la ciudad y siguen hacia la furgoneta.', 0.25, 26)),
        o('astucia', 'Silbar y ponerte a recoger cartones', 0.58, r('Persiana abajo, calle vacía y un cartonero. Pasan sin mirar.', 0.65, -3), r('Silbas tarde. Se ha caído una caja en la acera.', 0.3, 24)),
        s('Silbar fuerte y largarte', r('Lo ha oído todo el barrio. También ellos.', 0.4, 14)),
      ],
    },

    // --- Timba en la trastienda ---
    timba_1: {
      who: 'op_rubia',
      text: 'Seis sillas, una bombilla y un cenicero lleno. «Aquí no se fía ni se llora», dice la que reparte. Llevas dos parejas.',
      opts: [
        o('astucia', 'Contar qué ha salido y subir', 0.56, r('Las cuentas salen. El de la corbata tira las cartas.', 0.45, 0), r('Las cuentas salían. Pero el de la corbata tenía un trío.', -0.1, 0)),
        o('labia', 'Subir hablando de tu perro', 0.52, r('Nadie sabe si vas de farol o si tienes perro. Se retiran.', 0.5, 0), r('No tienes perro, y se te nota en todo.', -0.1, 4)),
        s('Ver qué hacen los demás', r('Una mano tranquila. Recoges lo justo.', 0.2, 0, { mins: 8 })),
      ],
    },
    timba_2: {
      text: 'Última mano. Quedáis dos y en la mesa hay más dinero que en todo el mes.',
      opts: [
        o('labia', 'Ponerlo todo sin mirarle', 0.48, r('Tarda un minuto entero. Tira las cartas y suelta un taco.', 0.8, 0, { respect: 1 }), r('Lo ve. Tenías que haberle mirado.', -0.3, 0)),
        o('astucia', 'Esperar a que se toque la oreja', 0.55, r('Se la toca. Va de farol. Recoges con las dos manos.', 0.65, 0), r('Se la toca porque le pica.', -0.2, 0)),
        s('Repartir la mesa entre los dos', r('Se dan la mano. Nadie gana mucho y nadie se enfada.', 0.35, 0)),
      ],
    },
    timba_3: {
      who: 'op_portero',
      text: '«Doble o nada», dice el dueño, y pone las llaves de la caja encima de la mesa. El de la puerta echa el cerrojo.',
      opts: [
        o('astucia', 'Aceptar, pero con tu baraja', 0.48, r('El siete de copas. Nunca lo has querido tanto.', 0.8, 5), r('El siete de copas. De él.', -0.8, 0)),
        o('labia', 'Hacerle reír y pedir la cuenta', 0.62, r('Se ríe, quita el cerrojo y te invita a la última.', 0.1, 0, { respect: 1 }), r('No se ríe. «Un cachito se queda para la casa».', -0.3, 5)),
        s('Levantarte y dar las gracias', r('Te dejan salir. Despacio, pero te dejan.', 0, 0)),
      ],
    },

    // --- Una mudanza con prisa ---
    mudanza_1: {
      text: 'El amigo de Lolo se muda hoy. El casero se entera mañana. De momento hay un sofá, un quinto sin ascensor y tú.',
      opts: [
        o('fuerza', 'Bajar el sofá a pulso', 0.56, r('Cinco pisos, ni un rasguño. Lolo aplaude desde el portal.', 0.5, 0, { energy: -6 }), r('En el tercero el sofá decide quedarse a vivir.', 0.2, 14, { energy: -8, mins: 15 })),
        o('astucia', 'Desmontarlo todo antes de bajar nada', 0.6, r('Quince tornillos en el bolsillo y todo cabe en el ascensor de los vecinos.', 0.45, -3, { mins: 10 }), r('Te sobran seis piezas. Eso no puede ser bueno.', 0.3, 5, { mins: 20 })),
        s('Hacer muchos viajes pequeños', r('Muchos. Muchísimos.', 0.3, 5, { energy: -7, mins: 20 })),
      ],
    },
    mudanza_2: {
      who: 'op_casero',
      text: 'La furgo está llena y el casero acaba de entrar en la calle. Reconoce la lámpara antes que a nadie.',
      opts: [
        o('conduccion', 'Arrancar con la puerta abierta', 0.54, r('Se cae una almohada. Todo lo demás llega entero.', 0.7, 6), r('Se cae la lavadora. En mitad de la calle.', 0.2, 28)),
        o('labia', 'Darle la enhorabuena por el piso nuevo', 0.5, r('Se queda tan confundido que os sujeta la puerta.', 0.75, -4), r('«¿Qué piso nuevo?». Ya está llamando a alguien.', 0.3, 22)),
        s('Dejarle la lámpara de regalo', r('Se queda con la lámpara y con la palabra en la boca.', 0.35, 3)),
      ],
    },

    // --- La furgo del pan ---
    pan_1: {
      who: 'toni_panadero',
      text: '«Me he dormido. Catorce bares esperando y la ITV caducó en marzo. ¿Tú conduces?». Las llaves ya van por el aire.',
      opts: [
        o('conduccion', 'Hacer la ruta por las calles estrechas', 0.6, r('Un dedo por cada lado y el retrovisor plegado. Ocho bares en veinte minutos.', 0.5, 0), r('Un dedo por un lado. Por el otro, un macetero.', 0.25, 14)),
        o('astucia', 'Ordenar los bares antes de salir', 0.62, r('Con la lista bien puesta, todo queda de camino.', 0.45, -3, { mins: 6 }), r('Uno ha cambiado de dueño, de nombre y de calle.', 0.3, 6, { mins: 18 })),
        s('Ir por la avenida, como siempre', r('Atasco. El pan se enfría y los bares llaman.', 0.25, 5, { mins: 15 })),
      ],
    },
    pan_2: {
      text: 'Queda el último bar, y en la puerta hay un municipal mirando pegatinas de la ITV.',
      opts: [
        o('conduccion', 'Aparcar con la pegatina pegada a la pared', 0.56, r('Ni un centímetro. No hay nada que mirar.', 0.6, 0), r('Rozas la pared. Ahora mira la pegatina y la pintura.', 0.25, 24)),
        o('labia', 'Ofrecerle una barra recién hecha', 0.58, r('Todavía quema. Se la come de pie, mirando a otro lado.', 0.65, -5), r('Es celíaco.', 0.3, 18)),
        s('Llevar los sacos andando desde lejos', r('Llegas blanco de harina y sin brazos.', 0.4, 0, { energy: -8 })),
      ],
    },

    // --- Brutus ---
    brutus_1: {
      text: 'Brutus te espera sentado en la puerta de Marga. Ha visto el transportín, te ha visto a ti y ha decidido que hoy no.',
      opts: [
        o('fuerza', 'Tirar de la correa', 0.52, r('Gana el que tiene los pulgares. Por poco.', 0.5, 3, { energy: -5 }), r('Te pasea él a ti. Dos calles enteras, delante de todo el barrio.', 0.2, 18, { energy: -7 })),
        o('labia', 'Decirle que vais al parque', 0.6, r('Mueve el rabo. Te sientes fatal, pero camina.', 0.45, 0), r('No se lo cree. Ya le hicieron eso el año pasado.', 0.2, 6, { mins: 15 })),
        s('Comprarle un hueso por el camino', r('Te sigue a ti, al hueso y a tu cartera.', 0.35, 0, { cash: -4 })),
      ],
    },
    brutus_2: {
      text: 'Ya se ve el veterinario. Brutus también lo ve. En la acera de enfrente hay un gato, muy tranquilo, lavándose una pata.',
      opts: [
        o('astucia', 'Entrar por la puerta de atrás', 0.6, r('Cuando se da cuenta ya está encima de la báscula.', 0.6, 0), r('La puerta de atrás da al patio del gato.', 0.3, 22)),
        o('fuerza', 'Cogerlo en brazos y entrar corriendo', 0.52, r('Cincuenta kilos de perro mirándote con respeto.', 0.75, 4, { energy: -7 }), r('Acabáis los dos en el suelo. El gato ni se ha movido.', 0.3, 15, { hurt: true })),
        s('Pedirle al veterinario que salga', r('Sale. Lo pincha en la calle y se cobra el paseo.', 0.35, 0)),
      ],
    },

    // --- Rifas para un jamón ---
    rifa_1: {
      text: 'Doscientas papeletas, un boli y la foto de un jamón. Pili jura que el jamón existe. Más o menos.',
      opts: [
        o('labia', 'Ir puerta por puerta con la mejor sonrisa', 0.6, r('A la tercera puerta ya hablas del jamón como si fuera de la familia.', 0.5, 0), r('«¿Es para el viaje de fin de curso? ¿De qué colegio?». Dices uno que cerró hace años.', 0.2, 16)),
        o('astucia', 'Ponerte a la salida del mercado', 0.6, r('La gente con hambre compra jamones. Hasta los de papel.', 0.5, 2), r('Había otra mujer vendiendo rifas. Para otro jamón.', 0.25, 14)),
        s('Vendérselas a los de siempre', r('Te compran por no discutir.', 0.3, 0)),
      ],
    },
    rifa_2: {
      who: 'op_vecina',
      text: '«Yo compré veinte el año pasado y aquí no le tocó a nadie. Quiero ver el jamón». Se está formando cola detrás de ella.',
      opts: [
        o('labia', 'Decirle que este año está más grande', 0.52, r('Se lo describes tan bien que compra otras veinte.', 0.75, 0), r('Se ríe toda la cola. De ti.', 0.25, 20)),
        o('astucia', 'Devolverle lo de una papeleta, bien alto', 0.58, r('«Aquí la gente es honrada». La cola compra el doble.', 0.65, -4), r('Ahora toda la cola quiere que le devuelvas una.', 0.2, 10)),
        s('Recoger el boli y seguir en otra calle', r('Las que quedan, para mañana.', 0.35, 4)),
      ],
    },

    // --- VENTA RÁPIDA (lo que llevas en la bolsa) ---
    parque_1: {
      text: 'Un banco con cuatro chavales, una pareja con perro y un señor que da de comer a las palomas. No conoces a nadie.',
      opts: [
        o('labia', 'Acercarte como quien pide la hora', 0.6, r('Uno lleva reloj y ganas de comprar.', 0.55, 4), r('Te dan la hora. Y luego se cambian de banco.', 0.2, 16)),
        o('astucia', 'Sentarte y esperar a que vengan', 0.62, r('Tardan, pero vienen ellos. Así es más fácil.', 0.5, -3, { mins: 14 }), r('Solo vienen las palomas.', 0.15, 6, { mins: 14 })),
        s('Venderle solo al que te suena de vista', r('Poco, pero sin líos.', 0.3, 3)),
      ],
    },
    parque_2: {
      text: 'Se ha corrido la voz y vienen dos más. El señor de las palomas ha dejado de echar migas.',
      opts: [
        o('astucia', 'Llevártelos detrás del pilar, de uno en uno', 0.6, r('Dos apretones de manos y te quedas sin nada en la bolsa.', 0.6, 0), r('El señor de las palomas también se ha cambiado de sitio.', 0.3, 24)),
        o('labia', 'Subir un poco el precio, que hay cola', 0.5, r('Protestan. Pagan.', 0.75, 4), r('Protestan y se van a otro lado.', 0.2, 8)),
        s('Uno rápido y te vas', r('El segundo se queda con las ganas.', 0.3, 3)),
      ],
    },
    bici_1: {
      text: 'Una bici prestada, una mochila de reparto y nueve portales apuntados en la mano.',
      opts: [
        o('conduccion', 'Ir por la acera, entre la gente', 0.58, r('Timbre, sonrisa y siguiente portal. Pareces de verdad del reparto.', 0.55, 3), r('Casi atropellas a un carrito de bebé. Te gritan el nombre de la empresa.', 0.3, 18)),
        o('astucia', 'Subir solo donde haya dos salidas', 0.62, r('Menos portales, pero ninguno te da un susto.', 0.45, -4), r('La segunda salida estaba en obras.', 0.25, 13, { mins: 10 })),
        s('Empezar por los de siempre', r('Tres portales tranquilos.', 0.3, 2)),
      ],
    },
    bici_2: {
      who: 'op_vecina',
      text: 'En el último portal te abre una señora. «¿Tú no eres muy mayor para repartir pizzas?».',
      opts: [
        o('labia', 'Decirle que es para pagarte la carrera', 0.6, r('Te da una mandarina y te aguanta la puerta. El cliente es su nieto.', 0.6, -4), r('«¿Qué carrera?». Dices tres distintas.', 0.25, 20)),
        o('conduccion', 'Pedirle perdón y salir pedaleando', 0.58, r('El del cuarto te lo recoge en la esquina. Vendido igual.', 0.5, 4), r('La cadena se sale justo en el bordillo.', 0.25, 14, { energy: -5 })),
        s('Dejarlo para otro día', r('El del cuarto escribe, enfadado. Que baje él.', 0.2, 0)),
      ],
    },
    after_1: {
      who: 'op_portero',
      text: '«¿Tú eres el que trae lo de esta noche? Te imaginaba más alto». El portero no se aparta.',
      opts: [
        o('labia', 'Decirle que lo bueno viene en frasco pequeño', 0.58, r('Se ríe con la barriga. «Pasa. Al fondo, a la derecha».', 0.5, 0), r('Se lo han dicho cuatro veces esta noche.', 0.2, 12, { mins: 10 })),
        o('fuerza', 'Apartarlo con el hombro', 0.5, r('Se aparta. Dentro ya saben que has llegado.', 0.6, 8, { respect: 1 }), r('No se aparta. Es como empujar una nevera.', 0.15, 20)),
        s('Dárselo a él y que lo mueva dentro', r('Se queda una parte por las molestias.', 0.35, 0)),
      ],
    },
    after_2: {
      text: 'En el baño del fondo hay cola, y no es para el baño. Alguien ha encendido la luz de golpe.',
      opts: [
        o('astucia', 'Esperar a que vuelva la música', 0.6, r('Vuelve la música, vuelve la oscuridad y se va lo que quedaba.', 0.6, 0, { mins: 8 }), r('No vuelve. Es que han llamado a alguien.', 0.25, 26)),
        o('labia', 'Hacer dos grupos y cobrar por adelantado', 0.52, r('Nadie se queja. A esa hora nadie se queja de nada.', 0.75, 6), r('Todos juran que han pagado. No han pagado todos.', 0.3, 12)),
        s('Salir por la puerta de atrás', r('Lo vendido, vendido está.', 0.2, 0)),
      ],
    },

    // --- GOLPES DEL SUBMUNDO ---
    desguace_1: {
      text: 'El coche está en la tercera fila, debajo de otros dos. El maletero no se abre y la prensa arranca a las seis.',
      opts: [
        o('fuerza', 'Hacer palanca con lo que haya', 0.52, r('Salta la cerradura. Dentro, bolsas con hielo derretido.', 0.5, 6), r('Se mueve el coche de arriba. Se te para el corazón.', 0.35, 24)),
        o('astucia', 'Entrar por el asiento de atrás', 0.58, r('Un asiento fuera y brazo largo. Sin un ruido.', 0.5, -3, { mins: 6 }), r('Entras tú. Lo de salir es otra historia.', 0.35, 14, { mins: 15 })),
        s('Pedirle la llave a Beto', r('Te la da. Y se apunta el favor.', 0.35, 4, { mins: 10 })),
      ],
    },
    desguace_2: {
      text: 'Doble fondo en el salpicadero y una pegatina de «precintado». Alguien ha dejado un termo de café encima. Caliente.',
      opts: [
        o('astucia', 'Volver a poner la pegatina al salir', 0.52, r('Queda mejor que antes. Nadie sabrá nunca que has estado.', 0.6, -4), r('Se te pega a la manga. Te la llevas puesta.', 0.4, 24)),
        o('conduccion', 'Llevarte el coche entero', 0.45, r('Sale rodando con las luces apagadas. Ya lo desmontarás.', 0.8, 10), r('Tres ruedas. Tenía tres ruedas.', 0.3, 34)),
        s('Arrancar lo que se pueda y fuera', r('Te dejas algo dentro, pero estás fuera.', 0.4, 12)),
      ],
    },
    after_mdma: {
      who: 'op_borracho',
      text: 'El DJ tiembla en el callejón de atrás. «Llévatelo ya. O no. Es que no sé si fiarme».',
      opts: [
        o('labia', 'Decirle que respire y que tú te encargas', 0.58, r('Te lo da todo y te abraza. Fuerte.', 0.6, 0), r('Se arrepiente dos veces. A la tercera ya hay gente mirando.', 0.35, 22)),
        o('fuerza', 'Quitárselo de la mano y ya', 0.55, r('Ni se entera. O eso parece.', 0.55, 8), r('Se pone a gritar que le roban.', 0.35, 30)),
        s('Coger la mitad y dejarle tranquilo', r('Le guardas el secreto. Él te guarda la mitad.', 0.4, 2)),
      ],
    },
    piso_1: {
      text: 'Tercero izquierda. Los dueños están de vacaciones y el portero está viendo el partido. En el rellano hay una alarma con lucecitas.',
      opts: [
        o('astucia', 'Escuchar la puerta y esperar al gol', 0.56, r('¡Gol! Nadie oye nada durante veinte segundos.', 0.5, -2), r('Fuera de juego. Silencio total justo cuando empujas.', 0.35, 26)),
        o('labia', 'Subir con flores y llamar a la vecina', 0.52, r('«Son para la del tercero». Te abre el portal y te aguanta el ramo.', 0.5, 0), r('La vecina quiere saber quién manda flores a una casada.', 0.35, 20)),
        s('Subir por el patio de luces', r('Cuatro pisos de tuberías. Por lo menos no hay cámaras.', 0.4, 8, { energy: -10 })),
      ],
    },
    piso_2: {
      text: 'El joyero está en el cajón de los calcetines. Como siempre. Debajo hay una carta de amor que no es del marido.',
      opts: [
        o('astucia', 'Cogerlo todo y dejar el cajón perfecto', 0.55, r('Tardarán meses en darse cuenta.', 0.6, -4), r('Se te cae un gemelo por las escaleras. Rebota piso a piso.', 0.4, 26)),
        o('fuerza', 'Llevarte también la caja fuerte', 0.42, r('Pesa como un muerto, pero algo suena dentro.', 0.95, 12, { energy: -10 }), r('No cabe por la puerta. ¿Cómo la metieron?', 0.3, 32, { energy: -10 })),
        s('Coger el joyero y salir por donde has venido', r('La carta se queda. Hay cosas que no se tocan.', 0.45, 8)),
      ],
    },
    nave_1: {
      text: 'La redada fue ayer. Queda cinta en la puerta, olor a quemado y un coche negro aparcado donde no debería haber nadie.',
      opts: [
        o('astucia', 'Rodear la nave antes de acercarte', 0.56, r('El coche está vacío. El motor, frío. Adelante.', 0.5, -5, { mins: 8 }), r('El coche no estaba vacío.', 0.35, 28)),
        o('fuerza', 'Entrar por el tejado', 0.52, r('Una plancha suelta y un salto. Caes de pie.', 0.55, 4, { energy: -7 }), r('La plancha suelta era la que pisabas.', 0.35, 14, { hurt: true })),
        s('Entrar por la puerta, deprisa', r('La cinta se te pega al zapato.', 0.4, 14)),
      ],
    },
    nave_2: {
      text: 'Está donde dijo Vero: dentro del extintor. Pero hay cuatro extintores, y una radio de policía sonando en la oficina.',
      opts: [
        o('astucia', 'Pesarlos con la mano', 0.56, r('El tercero pesa raro. Era ese.', 0.6, 0), r('El tercero pesa raro porque funciona. Todo blanco.', 0.35, 26)),
        o('fuerza', 'Llevarte los cuatro', 0.5, r('Cuatro viajes, cuatro extintores y uno con premio.', 0.65, 8, { energy: -9 }), r('Uno rueda por la nave entera. Muy despacio. Muy alto.', 0.35, 28, { energy: -9 })),
        s('Coger el primero que suene a hueco', r('Había algo. No todo.', 0.4, 6)),
      ],
    },
    club_1: {
      who: 'op_portero',
      text: 'El club abre en una hora y la inspección llega en media. En la puerta de atrás hay un hombre que no te esperaba.',
      opts: [
        o('labia', 'Decirle que vienes por lo de las tuberías', 0.55, r('«¡Por fin!». Te enseña el camino y todo.', 0.5, -3), r('Te pide que le arregles el grifo de verdad.', 0.35, 14, { mins: 20 })),
        o('astucia', 'Entrar con los del hielo', 0.55, r('Un saco al hombro y nadie te mira la cara.', 0.55, 0, { energy: -4 }), r('Los del hielo se conocen todos. Tú no.', 0.35, 22)),
        s('Esperar a que salga a fumar', r('Fuma mucho. Menos mal.', 0.4, 5, { mins: 12 })),
      ],
    },
    club_2: {
      text: 'Lo tienes. En la sala ya se oyen carpetas, tacones y un «buenas tardes, somos de la inspección».',
      opts: [
        o('labia', 'Salir por delante dando las buenas tardes', 0.5, r('Te firman un papel y todo. Lo guardas de recuerdo.', 0.7, -5), r('«¿Y usted quién es?». Hay una carpeta para eso.', 0.35, 30)),
        o('conduccion', 'Bajar al garaje y salir con la furgo del hielo', 0.52, r('Sales marcha atrás, goteando y silbando.', 0.65, 4), r('La puerta del garaje va despacio. Muy despacio.', 0.35, 26)),
        s('Salir por la ventana del baño', r('Alta, estrecha y encima de un contenedor. Pero ventana.', 0.45, 8, { energy: -6 })),
      ],
    },
    maletero_1: {
      text: 'Un coche robado en la entrada del desguace y un empleado nuevo que se toma el trabajo muy en serio.',
      opts: [
        o('labia', 'Pedirle que te enseñe la grúa', 0.58, r('Le hace una ilusión tremenda. El coche se queda solo.', 0.5, 0, { mins: 8 }), r('«La grúa está prohibida a los clientes». Te acompaña a la salida. Vuelta a entrar.', 0.35, 17, { mins: 12 })),
        o('astucia', 'Cambiar la etiqueta del coche por otra', 0.56, r('Ahora va a la fila de los pendientes. A la tuya.', 0.55, -3), r('Ha cogido la etiqueta de la excavadora.', 0.35, 20)),
        s('Esperar a que se vaya a comer', r('Come en quince minutos exactos.', 0.4, 5, { mins: 25 })),
      ],
    },

    // --- ERA II: LA RUTA DEL PUENTE ---
    ruta_1: {
      text: 'Dos furgonetas sin matrícula y media hora hasta el cambio de turno. El segundo conductor es primo de alguien.',
      opts: [
        o('conduccion', 'Ir tú delante y marcar el ritmo', 0.58, r('Ni rápido ni lento. Parecéis dos repartos más.', 0.4, 0), r('El primo se despista en la rotonda. Da tres vueltas.', 0.25, 18)),
        o('labia', 'Repasar el plan con el primo antes de salir', 0.58, r('Lo repite todo de memoria. Hasta los semáforos.', 0.4, -5, { mins: 8 }), r('Tenía una pregunta. Y otra. Y otra.', 0.3, 8, { mins: 18 })),
        s('Meterlo todo en una sola furgoneta', r('Va tan cargada que casi roza el suelo.', 0.3, 12)),
      ],
    },
    ruta_2: {
      text: 'Al otro lado del puente os esperan con la persiana a medio subir. Ha salido el sol antes de lo que decía el plan.',
      opts: [
        o('conduccion', 'Entrar marcha atrás y a la primera', 0.56, r('Un solo gesto y la persiana abajo. Cobras en billetes nuevos.', 0.7, 0, { respect: 2 }), r('A la cuarta entra. Ya hay gente en la parada del autobús.', 0.35, 26)),
        o('fuerza', 'Descargar a pulso en la esquina', 0.54, r('Una cadena de manos y cinco minutos.', 0.65, 6, { energy: -7 }), r('Una caja se abre en la acera.', 0.35, 26)),
        s('Dejar una furgoneta y volver mañana', r('Media carga hoy. Medio pago hoy.', 0.35, 0)),
      ],
    },

    // --- ERA II: EXPRÉS EN LOS MUELLES ---
    muelle_1: {
      who: 'op_estibadora',
      text: '«Muelle siete. Doce cajas. Tenéis hasta que suene el turno». La jefa no levanta la vista de la carpeta.',
      opts: [
        o('labia', 'Preguntarle por su equipo de los domingos', 0.55, r('Ganaron. Os deja la carretilla y os señala el atajo.', 0.45, -5, { factions: { puerto: 3 } }), r('Perdieron. Siete a cero.', 0.25, 8, { mins: 10 })),
        o('fuerza', 'Cargar las doce sin parar', 0.56, r('Doce. Con la última suena el turno.', 0.5, 0, { energy: -8 }), r('En la nueve te falla la espalda. En la diez, la caja.', 0.3, 17, { energy: -10 })),
        s('Coger las que den tiempo', r('Siete. Las otras cinco se quedan mirando el mar.', 0.3, 0)),
      ],
    },
    muelle_2: {
      text: 'Hay luces azules al final del espigón. No vienen, pero tampoco se van.',
      opts: [
        o('conduccion', 'Salir entre los contenedores sin luces', 0.54, r('Izquierda, derecha, izquierda. Sales por donde entran los trenes.', 0.7, 0), r('Un contenedor que ayer no estaba.', 0.3, 30)),
        o('astucia', 'Dejar que miren un coche vacío', 0.55, r('Se acercan todos al coche equivocado. Tenéis cuatro minutos y os sobran dos.', 0.75, -4), r('Uno se ha quedado atrás. El listo.', 0.35, 26)),
        s('Repartir la carga y salir por separado', r('Sale casi todo.', 0.4, 5)),
      ],
    },

    // --- ERA II: INTERCAMBIO EN EL PUERTO ---
    trato_1: {
      who: 'op_camionero',
      text: 'El intermediario suda en pleno diciembre. «Dijisteis que vendría uno. Sois tres».',
      opts: [
        o('labia', 'Mandar a los tuyos al coche y sonreír', 0.56, r('Se seca la frente. Ahora sí abre la caja.', 0.45, -5), r('Se fía todavía menos. Quiere cambiar de sitio.', 0.25, 12, { mins: 15 })),
        o('astucia', 'Fijarte en qué mira todo el rato', 0.55, r('Mira al reloj, no a la calle. Tiene más prisa que tú, así que baja el precio.', 0.55, 0), r('Miraba a alguien detrás de ti.', 0.25, 22)),
        s('Cerrar rápido con lo que hay', r('Sin preguntas y sin descuento.', 0.3, 3)),
      ],
    },
    trato_2: {
      who: 'op_estibadora',
      text: 'Los del Puerto han visto el intercambio. No les molesta que lo hagas. Les molesta que no hayas avisado.',
      opts: [
        o('labia', 'Ofrecerles una parte y las gracias', 0.6, r('Se dan la mano por encima de las cajas. La próxima vez, avisas.', 0.6, 0, { moral: 5, factions: { puerto: 8 } }), r('Quieren una parte más grande.', 0.35, 6, { factions: { puerto: -3 } })),
        o('fuerza', 'Decirles que se aparten', 0.48, r('Se apartan. Apuntan la matrícula.', 0.9, 14, { moral: -6, factions: { puerto: -14 }, respect: 3 }), r('En el puerto no se aparta nadie.', 0.25, 25, { hurt: true, factions: { puerto: -10 } })),
        s('Pagar lo que pidan', r('Lo cuentan dos veces. Es su muelle.', 0.4, 0, { factions: { puerto: 4 } })),
      ],
    },

    // --- ERA II: CITA EN EL RESERVADO ---
    cita_1: {
      who: 'op_emisario',
      text: '«Hay un local que molesta en la subasta. Nos gustaría que dejara de molestar. Sin ruido». No ha tocado la copa.',
      opts: [
        o('labia', 'Pedirle el doble con cara de aburrido', 0.52, r('Le sale media sonrisa. Escribe otra cifra.', 0.45, 0), r('Mira el reloj. La cifra baja.', 0.2, 5)),
        o('astucia', 'Preguntar quién gana con esa subasta', 0.55, r('Silencio. Ahora sabe que lo sabes, y eso también se paga.', 0.45, 0, { respect: 2 }), r('No le gustan las preguntas.', 0.2, 12)),
        s('Aceptar sin más', r('Desliza un sobre por debajo de la servilleta.', 0.3, 0)),
      ],
    },
    cita_2: {
      text: 'El local es una casa de comidas. Doce mesas, un dueño de setenta años y un menú escrito a mano.',
      opts: [
        o('astucia', 'Que le caigan encima tres inspecciones', 0.55, r('Cerrado por papeleo en dos días. La Firma manda una caja de vino.', 0.75, 0, { moral: -4, factions: { firma: 9 }, respect: 3 }), r('Tiene todo en regla. Hasta el extintor.', 0.25, 14, { factions: { firma: -3 } })),
        o('fuerza', 'Destrozarlo de madrugada', 0.52, r('No queda un plato entero. La Firma dijo «sin ruido».', 0.65, 22, { moral: -12, heat: 6, factions: { firma: -5 } }), r('El dueño dormía dentro. Con una escopeta de caza.', 0.2, 30, { moral: -10, hurt: true })),
        o('labia', 'Contárselo al dueño y buscarle otra salida', 0.55, r('Vende bien, a otro y antes de tiempo. Te guarda mesa para siempre.', 0.35, 0, { moral: 12, factions: { puerto: 7, firma: -8 }, respect: 5 }), r('No te cree. Pero La Firma se entera de que has ido.', 0.1, 6, { moral: 6, factions: { firma: -8 } })),
      ],
    },

    // --- ERA II: FILTRACIONES EN EL BARRIO ---
    chivato_1: {
      text: 'Alguien está contando tus horarios. Tienes tres nombres y un bar donde se juntan los tres.',
      opts: [
        o('astucia', 'Contarle a cada uno una hora distinta', 0.58, r('A las once aparece quien no debía. Ya sabes cuál de los tres es.', 0.45, 0, { mins: 10 }), r('Se lo han contado entre ellos. Aparecen todos, a todas horas.', 0.2, 12, { mins: 15 })),
        o('labia', 'Invitar a una ronda y escuchar', 0.56, r('A la tercera copa hay uno que sabe demasiado.', 0.45, 0, { mins: 12 }), r('El que más sabe eres tú, y se te ha escapado algo.', 0.2, 14)),
        s('Preguntar a la dueña del bar', r('Te lo dice sin mirarte. Quiere algo a cambio.', 0.3, 0, { cash: -10 })),
      ],
    },
    chivato_2: {
      who: 'op_chivato',
      text: 'Tiene diecinueve años y una moto nueva que no puede pagar. «Me dijeron que solo era decir la hora».',
      opts: [
        o('labia', 'Ofrecerle un sueldo para que trabaje para ti', 0.58, r('Llora un poco. Mañana les dará la hora que tú digas.', 0.6, 0, { moral: 8, factions: { fantasmas: 7 }, respect: 3 }), r('Dice que sí. Con los ojos dice que no.', 0.3, 12, { moral: 4 })),
        o('fuerza', 'Que se entere todo el barrio', 0.58, r('Nadie vuelve a decir una hora en voz alta.', 0.65, 16, { moral: -12, respect: 8, heat: 5 }), r('Se ha juntado gente. No de tu lado.', 0.25, 30, { moral: -10 })),
        o('astucia', 'Usarlo de cebo', 0.5, r('Los Perros van donde no era. Tú también, pero con más gente.', 0.95, 8, { respect: 5, tons: 0.2, factions: { perros: -8 } }), r('Los Perros van donde no era. Tú tampoco estabas donde debías.', 0.25, 20)),
      ],
    },

    // --- ERA II: ASALTO A UN ALIJO ---
    asalto_1: {
      text: 'Un almacén de los rivales, dos hombres jugando a las cartas en la puerta y una ventana que nunca cierran.',
      opts: [
        o('astucia', 'Entrar por la ventana', 0.56, r('Estás dentro antes de que acaben la mano.', 0.45, 0), r('Un gato. Un gato enorme y muy ofendido.', 0.3, 22)),
        o('fuerza', 'Ir directo a por los de la puerta', 0.52, r('Se quedan con las cartas en la mano. Uno llevaba póker, pobre.', 0.5, 10, { moral: -4, respect: 2 }), r('El de la izquierda era boxeador.', 0.25, 20, { hurt: true })),
        s('Esperar a que uno se duerma', r('Se duermen los dos. Sobre las cinco.', 0.35, 0, { mins: 40 })),
      ],
    },
    asalto_2: {
      text: 'Hay más de lo que decían. No cabe todo en el coche y ya se oyen motores en la carretera.',
      opts: [
        o('conduccion', 'Cargar hasta arriba y salir sin frenos', 0.52, r('Las curvas las toma el coche solo. Llegáis todos.', 0.85, 10, { tons: 0.2 }), r('Media carga se queda en la primera curva.', 0.35, 26)),
        o('astucia', 'Coger lo pequeño y caro', 0.6, r('Dos bolsas y ni una huella. Tardarán una semana en contarlo.', 0.65, -5), r('Lo pequeño y caro estaba cerrado con llave.', 0.35, 12, { mins: 12 })),
        s('Llenar medio coche y largarte', r('Lo otro ya lo echarán de menos ellos.', 0.4, 4)),
      ],
    },
    asalto_3: {
      text: 'En la oficina hay una caja fuerte entreabierta. Los motores ya están en el camino de tierra.',
      opts: [
        o('fuerza', 'Llevártela como esté', 0.45, r('Entre dos cabe en el asiento de atrás. Con cinturón.', 0.6, 14, { energy: -8 }), r('Pesa más que el coche. Cuando salís, ya están en la verja.', 0, 45, { energy: -8 })),
        o('astucia', 'Meter la mano y coger lo que toques', 0.55, r('Un fajo y un cuaderno con nombres. El cuaderno vale más.', 0.4, 8, { respect: 3 }), r('Se cierra. Casi con tu mano dentro.', 0, 24)),
        s('Ni mirarla', r('Los motores llegan. Vosotros ya no estáis.', 0, 0)),
      ],
    },
  };

  // =========================================================================
  // LAS FICHAS. hours en horas (pasar de 24 es seguir de madrugada). kinds = tipos de giro que le tocan
  // =========================================================================
  const JOBS = {
    // --- ERA I ---
    paquete: { era: 0, giver: 'tuerto', giverName: 'El Tuerto', title: 'El paquete del puente', zone: 'parque', hours: [17, 25], pay: 60, energy: 14, heat: 5, respect: 1, start: 'paquete_1', end: 'paquete_2', kinds: ['calle'], stats: ['labia', 'astucia'], brief: 'Un hombre con paraguas te da una caja debajo del puente. La llevas a una furgoneta. No la abras y no preguntes.' },
    vigilar: { era: 0, giver: 'tuerto', giverName: 'El Tuerto', title: 'Ojos en la esquina', zone: 'esquina', hours: [18, 26], pay: 46, energy: 10, heat: 3, respect: 1, start: 'vigilar_1', end: 'vigilar_2', kinds: ['calle'], stats: ['astucia', 'labia'], mins: 25, brief: 'Hora y media mirando la calle mientras descargan. Si ves algo raro, silbas. Si no ves nada, también cobras.' },
    coche: { era: 0, giver: 'ruben_taller', giverName: 'Rubén', title: 'Un coche que no arranca', zone: 'parque', hours: [22, 29], pay: 85, energy: 18, heat: 7, respect: 2, start: 'coche_1', end: 'coche_2', kinds: ['coche'], stats: ['conduccion', 'astucia'], brief: 'Rubén necesita un coche en su taller antes de que amanezca. El dueño está de acuerdo. El del banco, no.' },
    trastero: { era: 0, giver: 'yoli_super', giverName: 'Yoli', title: 'Las cosas de Yoli', zone: 'trastero', hours: [19, 28], pay: 90, energy: 20, heat: 8, respect: 2, start: 'trastero_1', end: 'trastero_2', greed: 'trastero_3', kinds: ['dentro'], stats: ['fuerza', 'astucia'], brief: 'Su ex no le devuelve sus cajas. Ni la tele. Están en un trastero, y ella no tiene llave.' },
    cobro: { era: 0, giver: 'carla_bar', giverName: 'Carla', title: 'Una cuenta sin pagar', zone: 'esquina', hours: [12, 22], pay: 65, energy: 12, heat: 3, respect: 1, start: 'cobro_1', end: 'cobro_2', kinds: ['cobro'], stats: ['labia', 'fuerza'], brief: 'Fermín debe tres meses de cañas y cruza de acera cuando la ve. A ti no te conoce.' },
    puerta: { era: 0, giver: 'sergio_pub', giverName: 'Sergio', title: 'La puerta del garito', zone: 'callejon', art: 'puerta', hours: [22, 28], pay: 80, energy: 20, heat: 4, respect: 2, start: 'puerta_1', end: 'puerta_2', kinds: ['puerta'], stats: ['fuerza', 'labia'], mins: 40, brief: 'El portero está con fiebre. Unas horas en la puerta y que no se mate nadie.' },
    timba: { era: 0, giver: 'nacho_poligono', giverName: 'Nacho', title: 'Timba en la trastienda', zone: 'callejon', art: 'after', hours: [21, 28], pay: 105, stake: 25, energy: 12, heat: 4, respect: 1, start: 'timba_1', end: 'timba_2', greed: 'timba_3', kinds: ['timba'], stats: ['astucia', 'labia'], mins: 25, brief: 'Te guardan una silla. Pones 25 € para sentarte y lo que saques es tuyo.' },
    mudanza: { era: 0, giver: 'lolo_fruta', giverName: 'Lolo', title: 'Una mudanza con prisa', zone: 'trastero', hours: [9, 20], pay: 62, energy: 20, heat: 3, respect: 1, start: 'mudanza_1', end: 'mudanza_2', kinds: ['coche'], stats: ['fuerza', 'conduccion'], mins: 20, brief: 'A un amigo de Lolo lo echan mañana. Quiere estar fuera hoy, y que el casero se entere por la tarde.' },
    pan: { era: 0, giver: 'toni_panadero', giverName: 'Toni', title: 'La furgo del pan', zone: 'esquina', hours: [7, 14], pay: 52, energy: 12, heat: 2, respect: 1, start: 'pan_1', end: 'pan_2', kinds: ['coche'], stats: ['conduccion', 'labia'], mins: 18, brief: 'Toni se ha dormido y hay catorce bares esperando el pan. La furgoneta tampoco está para que la mire nadie.' },

    brutus: { era: 0, giver: 'marga_barrio', giverName: 'Marga', title: 'Brutus tiene cita', zone: 'parque', hours: [10, 19], pay: 55, energy: 16, heat: 2, respect: 1, start: 'brutus_1', end: 'brutus_2', kinds: ['calle'], stats: ['fuerza', 'labia'], brief: 'El perro de Marga pesa más que tú y hoy le toca veterinario. Él ya lo sabe.' },
    rifa: { era: 0, giver: 'pili_kiosco', giverName: 'Pili', title: 'Rifas para un jamón', zone: 'esquina', hours: [11, 21], pay: 58, energy: 12, heat: 3, respect: 1, start: 'rifa_1', end: 'rifa_2', kinds: ['calle'], stats: ['labia', 'astucia'], brief: 'Doscientas papeletas y la foto de un jamón. Todo lo que vendas de más, para ti.' },

    // --- VENTA RÁPIDA: siempre disponible. El pago sale de lo que lleves en la bolsa ---
    vender_parque: { quick: true, era: 0, title: 'Venta suelta en el parque', zone: 'parque', hours: [10, 26], grams: 2, mult: 0.72, energy: 12, heat: 5, respect: 1, start: 'parque_1', end: 'parque_2', kinds: [], stats: ['labia', 'astucia'], brief: 'A desconocidos, de pie y deprisa. Pagan menos que tus clientes del móvil.' },
    reparto_bici: { quick: true, era: 0, title: 'Reparto en bici', zone: 'esquina', hours: [12, 24], grams: 5, mult: 0.75, energy: 18, heat: 8, respect: 1, start: 'bici_1', end: 'bici_2', kinds: ['calle'], stats: ['conduccion', 'labia'], brief: 'De portal en portal con una mochila de comida a domicilio.' },
    after_clandestino: { quick: true, era: 0, title: 'Lo de esta noche en el garito', zone: 'callejon', art: 'after', hours: [23, 30], grams: 10, mult: 0.78, energy: 24, heat: 11, respect: 2, start: 'after_1', end: 'after_2', kinds: ['puerta'], stats: ['labia', 'fuerza'], brief: 'Diez gramos de golpe en un sitio sin ventanas. Dinero rápido y mucho ruido.' },

    // --- GOLPES: llegan por mensaje. Lo que te llevas es mercancía ---
    errand_desguace_lean: { errand: true, art: 'desguace', place: 'El desguace', start: 'maletero_1', end: 'desguace_1', kinds: ['dentro'], stats: ['astucia', 'fuerza'] },
    errand_desguace_coca: { errand: true, art: 'desguace', place: 'El desguace', start: 'desguace_1', end: 'desguace_2', kinds: ['dentro'], stats: ['astucia', 'fuerza'] },
    errand_cerrajero_mdma: { errand: true, art: 'after', place: 'Detrás del after', start: 'after_1', end: 'after_mdma', kinds: ['calle'], stats: ['labia', 'fuerza'] },
    errand_cerrajero_joyas: { errand: true, art: 'fachada', place: 'Tercero izquierda', start: 'piso_1', end: 'piso_2', kinds: ['dentro'], stats: ['astucia', 'labia'] },
    errand_quimica_cristal: { errand: true, art: 'nave', place: 'La nave del polígono', start: 'nave_1', end: 'nave_2', kinds: ['dentro'], stats: ['astucia', 'fuerza'] },
    errand_guante_sint: { errand: true, art: 'after', place: 'El club', start: 'club_1', end: 'club_2', kinds: ['dentro'], stats: ['labia', 'astucia'] },

    // --- ERA II EN ADELANTE ---
    ruta_puente: { era: 1, category: 'ruta', giver: 'op_camionero', giverName: 'Tu gente', title: 'Contrabando por El Puente', zone: 'parque', hours: [20, 30], pay: 760, tons: 0.4, energy: 15, heat: 10, respect: 5, start: 'ruta_1', end: 'ruta_2', kinds: ['ruta'], stats: ['conduccion', 'labia'], brief: 'Dos furgonetas sin matrícula tienen que cruzar antes del cambio de turno.' },
    muelle: { era: 1, category: 'ruta', giver: 'puerto', giverName: 'Los del Puerto', title: 'Exprés en los muelles', place: 'Los muelles', art: 'muelles', hours: [18, 30], pay: 900, tons: 0.55, energy: 20, heat: 12, respect: 5, start: 'muelle_1', end: 'muelle_2', kinds: ['muelle', 'ruta'], stats: ['conduccion', 'fuerza'], brief: 'Cajas selladas desde la zona industrial hasta el muelle siete, antes de que suene el turno.' },
    trato: { era: 1, category: 'trato', giver: 'puerto', giverName: 'Los del Puerto', title: 'Intercambio en el puerto', place: 'Los muelles', art: 'muelles', hours: [16, 28], pay: 820, tons: 0.5, energy: 18, heat: 10, respect: 5, start: 'trato_1', end: 'trato_2', kinds: ['muelle'], stats: ['labia', 'astucia'], brief: 'Un intermediario nervioso y un lote con mucho margen. Que no se ponga más nervioso.' },
    cita: { era: 1, category: 'trato', giver: 'op_emisario', giverName: 'La Firma', title: 'Cita en el reservado', place: 'Un reservado sin nombre', art: 'reservado', hours: [13, 26], pay: 980, tons: 0.4, energy: 18, heat: 8, respect: 6, start: 'cita_1', end: 'cita_2', kinds: ['barrio'], stats: ['labia', 'astucia'], brief: 'Alguien con traje quiere pedirte algo que no va a poner por escrito.' },
    chivato: { era: 1, category: 'sucio', giver: 'op_portero', giverName: 'Tu gente', title: 'Alguien habla demasiado', zone: 'callejon', hours: [17, 28], pay: 820, tons: 0.25, energy: 20, heat: 13, respect: 6, start: 'chivato_1', end: 'chivato_2', kinds: ['barrio'], stats: ['astucia', 'labia'], brief: 'Tus horarios corren por el barrio. Hay que saber quién, y luego decidir qué haces.' },
    asalto: { era: 1, category: 'sucio', giver: 'op_portero', giverName: 'Tu gente', title: 'Asalto a un alijo rival', zone: 'trastero', hours: [22, 30], pay: 1150, tons: 0.6, energy: 26, heat: 17, respect: 7, start: 'asalto_1', end: 'asalto_2', greed: 'asalto_3', kinds: ['barrio', 'muelle'], stats: ['fuerza', 'astucia'], brief: 'Un almacén que no es tuyo, dos guardias y un coche. Cuanto más cargues, más pesa.' },
  };

  IC.JobsData = { JOBS, MOMENTS, TWISTS, CHASE, PEOPLE, make: { o, s, r } }; // make: para data/war.js
})(window);
