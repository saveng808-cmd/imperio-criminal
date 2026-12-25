// Imperio Criminal — data/door.js
// Quien llama a tu puerta: a la de Tu Piso en la Era I y a la del local desde la Era II. Se escriben con las mismas
// palabras que los encuentros de la calle (están explicadas en data/barrio.js) y las reglas son las de core/barrio.js.
//   era 0 = en Tu Piso     era 1 = en el local
// Antes de abrir no se sabe quién es. Si no abres, se cansan y se van.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  Object.assign(IC.BarrioData.PEOPLE, {
    pt_escalera: 'El presidente de la escalera',
    pt_contador: 'La del contador',
    pt_comunidad: 'La presidenta de la comunidad',
    pt_luz: 'El técnico de la luz',
    pt_curro: 'Una que busca trabajo',
    pt_camion: 'El del camión',
    pt_agentes: 'Dos agentes',
    pt_bar: 'La del bar de enfrente',
    op_vecina: 'La vecina del segundo',
    op_casero: 'El casero',
    pt_reparto: 'Una repartidora',
    pt_piano: 'La del cuarto',
    pt_censo: 'El del censo',
    pt_novia: 'Una con prisa',
    pt_cafe: 'La de las máquinas de café',
    pt_botones: 'Una clienta de toda la vida',
  });

  const DOOR = {
    // =========================================================================
    // TU PISO
    // =========================================================================
    piano: {
      w: 3, every: 12, era: 0, not: 'piano', hours: [10, 21], who: 'pt_piano',
      say: ['Hola, soy del cuarto. Tengo un piano en tu rellano. No sube, no baja y el del camión se ha ido a comer. ¿Tienes un momento?', 'Perdona. ¿Ves este piano? Hace una hora parecía buena idea. ¿Me echas una mano?'],
      opts: [
        { id: 'subir', label: 'Subirlo entre los dos', stat: 'fuerza', base: 0.48, energy: 14, win: { mark: 'piano', respect: 2, heat: -3, later: { id: 'piano2', in: [1800, 3600] }, say: ['¡Arriba! He oído crujir algo. Dime que era el piano.'] }, lose: { mark: 'piano', heat: 2, later: { id: 'piano2', in: [1800, 3600] }, say: ['Ha subido. También ha tocado una canción entera él solo, escalón por escalón. Sale media escalera a mirar.'] } },
        { id: 'casa', label: 'Que pase la noche en tu casa', win: { mark: 'piano', energy: 6, later: { id: 'piano2', in: [1800, 3600] }, say: ['¿De verdad? ¡Gracias! No lo toques después de las once. Bueno, ni antes, que está sin afinar.'] } },
        { id: 'no', label: 'Tienes la espalda mal', win: { heat: 2, say: ['Ya. Pues hasta mañana habrá que saltar por encima. Te aviso por si vuelves con las manos llenas.'] } },
      ],
    },
    piano2: {
      w: 0, door: true, era: 0, hours: [10, 21], who: 'pt_piano',
      say: ['Soy la del piano. Ya está afinado y mañana toco en el patio para toda la escalera. He dicho que es gracias a ti. ¿Vienes?'],
      opts: [
        { id: 'ir', label: 'Bajar un rato', mins: 45, win: { energy: 18, trustAll: 2, heat: -4, say: ['El del segundo ha pedido silencio. El del segundo, que nunca calla. Has dormido la siesta mejor de tu vida en una silla plegable.'], tell: true } },
        { id: 'ventana', label: 'Escucharlo desde la ventana', win: { energy: 8, heat: -2, say: ['Con la ventana abierta se lleva el olor y trae música. Los dos salís ganando.'], tell: true } },
      ],
    },
    censo: {
      w: 3, every: 9, era: 0, hours: [10, 20], who: 'pt_censo',
      say: ['Censo municipal. ¿Cuántas personas viven aquí? ¿Y cuántas plantas? Lo de las plantas es una pregunta nueva.', 'Buenas. Es para el censo. ¿Nombre, edad y por qué hay tanta luz a las cuatro de la mañana? Eso último es curiosidad mía.'],
      opts: [
        { id: 'lectura', label: 'Te gusta leer de noche', stat: 'labia', base: 0.52, win: { heat: -3, say: ['¡A mí también! ¿Qué está leyendo? No me lo diga, que me lo destripa. Pues ya está. Una persona. Lectora.'] }, lose: { heat: 4, say: ['¿A oscuras no se puede? Ya. Apunto «mil vatios de lectura».'] } },
        { id: 'siete', label: 'Decirle que vivís siete', stat: 'astucia', base: 0.5, win: { cash: 'p', say: ['¿Siete? Pues les corresponde la ayuda de familia numerosa. Son {p} €. Firme aquí por los siete.'] }, lose: { heat: 3, say: ['Siete. ¿Y dónde duermen? ¿Podría verlos? ¿A alguno?'] } },
        { id: 'cafe', label: 'Invitarle a un café en el rellano', mins: 12, win: { heat: -2, patrol: true, say: ['Llevo nueve portales y es el primer café. Mire, yo no le he dicho nada, pero hay un coche azul que hace este mismo recorrido.'] } },
      ],
    },

    olor_piso: {
      w: 4, every: 5, era: 0, hours: [10, 22], who: 'pt_escalera',
      say: ['Hemos hecho una reunión en la escalera por lo del olor. Hemos votado y ha salido tu puerta. Por unanimidad.', 'Huele a monte. En un tercero. Yo no digo nada, solo que el monte está a cuarenta kilómetros.'],
      opts: [
        { id: 'incienso', label: 'Es incienso', stat: 'labia', base: 0.5, win: { heat: -2, say: ['Ah. Mi cuñada hace yoga y huele igual. Ahora entiendo lo de mi cuñada.'] }, lose: { heat: 6, say: ['Incienso. Lo pongo en el acta tal cual, con la cara que has puesto.'] } },
        { id: 'pagar', label: 'Poner un ambientador en cada rellano', cost: 'p', win: { heat: -5, say: ['Pino. Bueno. Al menos es un monte distinto.'] } },
        { id: 'no', label: 'Ya lo hablaremos', win: { heat: 3, say: ['En la próxima reunión. Es el jueves. Eres el punto uno.'] } },
      ],
    },
    contador: {
      w: 3, every: 6, era: 0, hours: [9, 19], who: 'pt_contador',
      say: ['Vengo a leer el contador. Da más vueltas que una noria. ¿Tienes algo enchufado?', 'En este bloque gastáis lo normal, menos en esta puerta. Aquí gastáis como un karaoke.'],
      opts: [
        { id: 'frio', label: 'Es que siempre tienes frío', stat: 'labia', base: 0.48, win: { heat: -1, say: ['Uy, como mi madre. Pues abrígate, que esto es un disparate.'] }, lose: { pay: 'p', say: ['En agosto también, por lo que veo. Son {p} € de regularización.'] } },
        { id: 'pagar', label: 'Pagar los {p} € y que no apunte nada', cost: 'p', win: { heat: -3, say: ['Lectura estimada, entonces. Se estima muy poquito.'] } },
        { id: 'no', label: 'Decirle que vuelva otro día', win: { heat: 4, say: ['Vuelvo el jueves. Con un compañero, que él sabe más de norias.'] } },
      ],
    },
    pizza: {
      w: 3, every: 5, era: 0, hours: [13, 24], who: 'pt_reparto',
      say: ['Una familiar de cuatro quesos para Ramón. ¿Ramón?', 'Traigo una barbacoa con extra de todo. A nombre de Ramón. Dice que la puerta del ruido.', 'Una familiar para Ramón. Y me ha dicho por teléfono que no tiene suelto. ¿Eres Ramón?'],
      opts: [
        { id: 'ramon', label: 'Sí, soy Ramón', stat: 'labia', base: 0.55, win: { energy: 24, say: ['Ya está pagada. ¡Que aproveche, Ramón!', 'Pues por teléfono tienes otra voz. ¡Que aproveche!'] }, lose: { respect: -1, say: ['Ramón es mi tío. Buen intento.', 'Ramón tiene bigote. Y deudas. No eres Ramón.'] } },
        { id: 'comprar', label: 'No, pero te la compro', cost: 'p', win: { energy: 24, say: ['Hecho. A Ramón le digo que se ha caído. Total, siempre se queja.'] } },
        { id: 'no', label: 'Es el de arriba', win: { heat: -1, say: ['Gracias. Cuarta vez este mes. Que ponga su nombre en el buzón, por favor.', 'Otro piso más. Ramón, algún día nos veremos las caras.'] } },
      ],
    },
    visita: {
      w: 3, every: 4, era: 0, hours: [17, 24], who: 'contacto',
      say: ['He visto luz. ¿Puedo sentarme diez minutos? He discutido en casa por un táper.', 'Perdona que suba sin avisar. Es que abajo hace frío y arriba estás tú.'],
      opts: [
        { id: 'pasa', label: 'Que pase y se quede un rato', mins: 40, win: { bond: 10, facts: true, energy: 4, say: ['No sabes la falta que me hacía. Tienes una planta preciosa, por cierto. Muy alta.'] } },
        { id: 'poco', label: 'Diez minutos', mins: 10, win: { bond: 5, say: ['Diez justos. Ya se me ha pasado. Era un táper buenísimo, que conste.'] } },
        { id: 'no', label: 'Ahora no es buen momento', win: { bond: -4, say: ['Ya. Bueno. Me doy otra vuelta a la manzana.'] } },
      ],
    },
    vecina_sal: {
      w: 2, every: 6, era: 0, hours: [10, 21], who: 'op_vecina',
      say: ['¿Tienes sal? Bueno, no necesito sal. Es que desde mi ventana he visto una cosa y no quería decirlo en el portal.', 'Vengo a por un huevo. No es verdad. Vengo a contarte lo del coche de esta mañana, pero el huevo también me viene bien.'],
      opts: [
        { id: 'cafe', label: 'Pase y me lo cuenta', mins: 15, win: { patrol: true, heat: -2, say: ['Todos los días a la misma hora, el mismo coche. Lo apunto porque no duermo. Toma, copia.'] } },
        { id: 'sal', label: 'Darle la sal', win: { heat: -1, say: ['Pues ahora tengo dos paquetes. Otro día te lo cuento.'] } },
      ],
    },

    // =========================================================================
    // EL LOCAL
    // =========================================================================
    olor_local: {
      w: 4, every: 6, era: 1, hours: [10, 21], who: 'pt_comunidad',
      say: ['¿Ustedes aquí dentro qué hacen exactamente? Porque huele a campo. Y el campo no está en esta calle.', 'Mi terraza da a su patio. Mis geranios están rarísimos. Están contentos.'],
      opts: [
        { id: 'hierbas', label: 'Vendemos plantas aromáticas', stat: 'labia', base: 0.5, win: { heat: -3, say: ['¿Tienen albahaca? Pues un día bajo. Avísenme cuando haya albahaca.'] }, lose: { heat: 6, say: ['Pues me va a enseñar una. ¿No? Ya. Ya me parecía a mí.'] } },
        { id: 'pagar', label: 'Pagar los filtros de todo el patio', cost: 'p', win: { heat: -7, trustAll: 2, say: ['Oiga, qué maravilla. Vuelve a oler a fritanga, como toda la vida.'] } },
        { id: 'no', label: 'Será el vecino', win: { heat: 4, say: ['El vecino soy yo.'] } },
      ],
    },
    luz_local: {
      w: 3, every: 7, era: 1, hours: [9, 18], who: 'pt_luz',
      say: ['Este local gasta lo mismo que un cine. ¿Proyectan algo?', 'Vengo por el consumo. Mis compañeros han hecho una porra: panadería o peluquería.'],
      opts: [
        { id: 'orquideas', label: 'Criamos orquídeas', stat: 'labia', base: 0.48, win: { heat: -3, respect: 1, say: ['¡Orquídeas! Nadie había puesto orquídeas. Se queda el bote sin dueño.'] }, lose: { pay: 'p', heat: 2, say: ['¿Y el ruido? ¿Las orquídeas roncan? Son {p} € de recargo.'] } },
        { id: 'pagar', label: 'Que lea el contador con los ojos cerrados', cost: 'p', win: { heat: -4, say: ['Lectura a oscuras. Me sale el consumo de una mercería.'] } },
        { id: 'chapuza', label: 'Enseñarle un cable suelto y echarle la culpa', stat: 'astucia', base: 0.5, win: { say: ['¡Una fuga! Pobre gente, llevan meses pagando de más. Les devuelvo {p} €.'], cash: 'p' }, lose: { heat: 5, say: ['Ese cable es de una bicicleta estática.'] } },
      ],
    },
    curro: {
      w: 3, every: 6, era: 1, hours: [9, 21], who: 'pt_curro',
      say: ['Busco trabajo. Sé conducir, callarme y hacer paella para treinta. Nunca las tres cosas a la vez.', 'Me han dicho que aquí se paga los viernes. Hoy es buen día para empezar.'],
      opts: [
        { id: 'paella', label: 'Que lo demuestre con la paella', cost: 'p', mins: 60, win: { crew: 6, energy: 12, say: ['Se la han comido hasta los del desguace. Uno ha llorado con el arroz de abajo.'] } },
        { id: 'puerta', label: 'Un par de noches vigilando la calle', cost: 'p2', win: { heat: -6, patrol: true, later: { id: 'curro2', p: 0.7, in: [2400, 4200] }, say: ['Dos noches sin pestañear. Le he apuntado a qué hora pasan los de azul.'] } },
        { id: 'no', label: 'Ahora no hay sitio', win: { say: ['Le dejo el número. Y la receta, por si se arrepiente.'] } },
      ],
    },
    sillas: {
      w: 3, every: 12, era: 1, not: 'sillas', hours: [9, 21], who: 'pt_novia',
      say: ['¿Esto es un almacén de sillas? Me caso el sábado y me faltan cuarenta. Las pago ahora mismo: {p} €. ¿Por qué me mira así?', 'Me han dicho que aquí tienen sillas. Necesito cuarenta para el sábado. Doy {p} €. Es un almacén de sillas, ¿no?'],
      opts: [
        { id: 'vender', label: 'Sacarle las cuarenta', mins: 30, win: { cash: 'p', heat: -5, mark: 'sillas', later: { id: 'sillas2', in: [2800, 4600] }, say: ['Es la primera venta de la historia de tu almacén de sillas. Tu gente lo ha celebrado de pie, claro.'], tell: true } },
        { id: 'alquilar', label: 'Mejor, alquiladas', stat: 'labia', base: 0.5, win: { cash: 'p', heat: -5, mark: 'sillas', later: { id: 'sillas2', in: [2800, 4600] }, say: ['¿Y luego se las devuelvo? ¡Mucho mejor! ¿Qué hago yo con cuarenta sillas de casada?'] }, lose: { heat: 2, say: ['Un almacén de sillas que no quiere vender sillas. Qué cosa más rara. Voy a contárselo a todo el mundo.'] } },
        { id: 'no', label: 'Están todas reservadas', win: { heat: 1, say: ['¿Todas? ¿Las cuarenta? ¿Para quién? Bueno. Se sentarán en el césped.'] } },
      ],
    },
    sillas2: {
      w: 0, door: true, era: 1, hours: [10, 22], who: 'pt_novia',
      say: ['¡Soy la de la boda! Le traigo las sillas y media tarta. Nadie se cayó y mi tía bailó encima de una. ¿Cuál? Esa. La que cojea.'],
      opts: [
        { id: 'tarta', label: 'Que pase, y a merendar', mins: 25, win: { crew: 6, energy: 10, say: ['Tu gente ha dejado el plato como si fuera nuevo. Dicen que habría que alquilar más sillas.'], tell: true } },
        { id: 'fama', label: 'Pedirle que hable bien del almacén', win: { heat: -7, respect: 2, say: ['Ya lo he hecho. En el ayuntamiento no paran de recomendarlos. Ahora sí que son un almacén de sillas.'] } },
      ],
    },
    cafetera: {
      w: 3, every: 12, era: 1, not: 'cafetera', hours: [9, 19], who: 'pt_cafe',
      say: ['Vengo a ponerles una máquina de café. Son {p} € y cambia vidas. ¿Cuánta gente trabaja aquí? ¿Y duermen?', 'En esta calle solo ustedes no tienen máquina de café. Se nota desde fuera, por las caras. {p} € y se la dejo enchufada.'],
      opts: [
        { id: 'buena', label: 'La buena, por {p} €', cost: 'p', win: { mark: 'cafetera', crew: 8, energy: 10, say: ['Hay cola delante de la máquina. Nadie habla. Solo se oye el chorrito. Es lo más parecido a la paz que has visto aquí.'], tell: true } },
        { id: 'regatear', label: 'La de segunda mano, por {p2} €', stat: 'labia', base: 0.55, cost: 'p2', win: { mark: 'cafetera', crew: 5, say: ['Hace un ruido como de avión, pero el café sale. Tu gente le ha puesto nombre: Conchi.'], tell: true }, lose: { mark: 'cafetera', crew: 1, say: ['El café sale. Por abajo. Hay que poner un cubo.'], tell: true } },
        { id: 'no', label: 'Aquí se bebe agua', win: { crew: -2, say: ['Lo respeto. Pero dígaselo usted a ellos, que están todos mirándome la furgoneta.'] } },
      ],
    },
    botones: {
      w: 3, every: 10, era: 1, hours: [10, 20], who: 'pt_botones',
      say: ['Buenas tardes. Quería seis botones de nácar, como siempre. ¿Y Herminia? ¿Está en la trastienda?', 'Vengo a por la cremallera que encargué. En marzo. No recuerdo de qué año.'],
      opts: [
        { id: 'buscar', label: 'Buscar en los cajones viejos', mins: 15, win: { heat: -4, trustAll: 2, respect: 1, say: ['Al fondo del último cajón, en una cajita, están los suyos. Con su nombre. Tu gente se ha quedado sin palabras.'], tell: true } },
        { id: 'silla', label: 'Sacarle una silla y un café', mins: 20, win: { crew: 3, heat: -3, say: ['Se está muy bien aquí. Huele como olía mi marido los domingos. Volveré el jueves.'] } },
        { id: 'explicar', label: 'Explicarle que ya no es una mercería', stat: 'labia', base: 0.5, win: { heat: -2, say: ['¿Sillas? Pues también me hacía falta una silla, mire usted.'] }, lose: { heat: 3, say: ['¿Cómo que no? ¿Y entonces qué es? ¿Qué hay ahí detrás? ¿Quién es ese señor con guantes?'] } },
      ],
    },
    curro2: {
      w: 0, door: true, era: 1, hours: [9, 22], who: 'pt_curro',
      say: ['Pasaba por aquí. He encontrado sitio en un restaurante, y es gracias a usted. Bueno, y a la paella. Traigo para la gente.'],
      opts: [
        { id: 'comer', label: 'Que pase todo el mundo a comer', mins: 30, win: { crew: 5, energy: 15, say: ['Repitan, repitan, que en el restaurante no me dejan hacerla así.'] } },
        { id: 'suerte', label: 'Desearle suerte', win: { respect: 2, say: ['Si algún día necesita una mesa sin reserva, ya sabe.'] } },
      ],
    },
    tierra: {
      w: 3, every: 6, era: 1, hours: [8, 21], who: 'pt_camion',
      say: ['Llevo veinte sacos de abono que no salen en ningún papel. {p} € y los descargo yo.', 'Me han cancelado un pedido de un vivero y no pienso volver con los sacos. {p} €, todo.'],
      opts: [
        { id: 'comprar', label: 'Quedarse con todo', cost: 'p', win: { supply: ['fert_green', 4], say: ['Listo. Si alguien pregunta, son para el césped. ¿No tienen césped? Pues tendrán.'] } },
        { id: 'regatear', label: 'Ofrecerle {p2} €', stat: 'labia', base: 0.5, cost: 'p2', win: { supply: ['fert_green', 4], say: ['Me hace un roto, pero me ahorro la vuelta. Hecho.'] }, lose: { supply: ['fert_green', 1], say: ['Por eso le dejo un saco. Uno. El que está abierto.'] } },
        { id: 'no', label: 'No hace falta nada', win: { say: ['Pues me los llevo a la playa. No preguntes.'] } },
      ],
    },
    rutina: {
      w: 4, every: 5, era: 1, hours: [9, 22], who: 'pt_agentes',
      say: ['Buenas tardes. Es una visita de rutina. ¿Les importa que echemos un vistazo?', 'Nos han llamado por un ruido. O por un olor. Mi compañero lo ha apuntado con mala letra.'],
      opts: [
        { id: 'pasen', label: 'Adelante, está todo recogido', stat: 'astucia', base: 0.46, win: { heat: -9, say: ['Muchas sillas. Muy bien todo. Y qué fresquito se está. Buenas tardes.'] }, lose: { heat: 8, say: ['¿Y esa puerta que zumba? La nevera. Ya. Volveremos a por un refresco.'] } },
        { id: 'papel', label: '¿Traen un papel?', stat: 'labia', base: 0.52, win: { heat: -3, respect: 1, say: ['Mi compañero dice que lo tiene en el coche. El coche está en el taller. Buenas tardes.'] }, lose: { heat: 5, say: ['Lo traeremos. Y uno grande.'] } },
        { id: 'pagar', label: 'Una donación para la cena de Navidad', cost: 'p', win: { heat: -8, moral: -2, say: ['Este año hay postre. Aquí no se oye nada, ¿verdad? Nada de nada.'] } },
      ],
    },
    rival_local: {
      w: 3, every: 8, not: 'socio_calle', era: 1, hours: [11, 23], who: 'rival', gone: 'Cuando te asomas, ya se ha ido.',
      say: {
        ba_toni: ['Mírate. Antes nos peleábamos por una acera y ahora tienes hasta felpudo.'],
        ba_yoli: ['Cariño, qué sitio más mono. ¿Te acuerdas de cuando te robaba los clientes? Qué tiempos.'],
        ba_cuco: ['Vengo a plantarte cara. Bueno, no. Vengo a pedirte trabajo. Pero iba a plantarte cara.'],
      },
      opts: [
        { id: 'trabajo', label: 'Darle la acera de siempre, con sueldo', cost: 'p', win: { mark: 'socio_calle', respect: 3, crew: 2, later: { id: 'rival_aviso', in: [1800, 3600] }, say: ['¿Mi acera? ¿Pagada? Si llego a saberlo, me rindo antes.'] } },
        { id: 'comer', label: 'Invitar a comer y contar batallas', mins: 40, win: { respect: 2, crew: 3, say: ['Tu gente se ha reído muchísimo. Casi todo era mentira, pero daba gusto oírlo.'] } },
        { id: 'puerta', label: 'Recordarle quién ganó', win: { respect: 1, heat: 2, say: ['Ya. Bueno. Las aceras dan muchas vueltas.'] } },
      ],
    },
    rival_aviso: {
      w: 0, door: true, era: 1, hours: [9, 24], who: 'rival',
      say: {
        ba_toni: ['Había dos en un coche mirando tu puerta desde las seis. Les he preguntado la hora cuarenta veces. Se han ido.'],
        ba_yoli: ['Unos de comisaría preguntaban por ti en el bar, cariño. Les he contado mi vida entera. No han vuelto.'],
        ba_cuco: ['Ha venido uno con placa y le he dicho que esto es una mercería. Luego me ha pedido un botón. Se lo he vendido.'],
      },
      opts: [
        { id: 'gracias', label: 'Darle las gracias', win: { heat: -10, say: ['Para eso estamos. Quién me lo iba a decir a mí.'] } },
        { id: 'premio', label: 'Una propina y las gracias', cost: 'p', win: { heat: -10, respect: 3, patrol: true, say: ['Y me he quedado con sus horarios. Toma, de regalo.'] } },
      ],
    },
    paquete: {
      w: 2.5, every: 7, era: 1, hours: [9, 20], who: 'pt_reparto',
      say: ['Paquete para el 14. Esto es el 14, ¿no? Firme aquí, que tengo el camión en doble fila.', 'Traigo esto para el 14. Pesa como un muerto y no pienso volver a cargarlo. ¿Es aquí?'],
      opts: [
        { id: 'firmar', label: 'Firmar y quedártelo', stat: 'astucia', base: 0.52, win: { cash: 'p', moral: -3, say: ['Eran doce freidoras. Se venden solas: {p} €.'], tell: true }, lose: { heat: 5, say: ['Eran cuarenta kilos de pienso para loros. Y el del 14 tiene una cámara en la puerta.'], tell: true } },
        { id: 'decir', label: 'Es dos puertas más allá', win: { heat: -2, respect: 1, say: ['Gracias. Es la primera vez en el día que alguien me dice la verdad.'] } },
      ],
    },
    alquiler: {
      w: 2.5, every: 9, era: 1, hours: [10, 20], who: 'op_casero',
      say: ['Vengo por el alquiler. Sube {p} €. No es nada personal: es que he visto entrar un sofá nuevo.', 'He hecho cuentas y salgo perdiendo. No sé con quién, pero salgo perdiendo. Son {p} € más.'],
      opts: [
        { id: 'pagar', label: 'Pagarle los {p} €', cost: 'p', win: { heat: -2, say: ['Da gusto. Los de antes pagaban en macetas.'] } },
        { id: 'gotera', label: 'Recordarle la gotera', stat: 'astucia', base: 0.52, win: { respect: 2, say: ['¿Qué gotera? Ah. Esa gotera. Pues… lo dejamos como estaba, ¿no?'] }, lose: { pay: 'p2', say: ['La gotera es del vecino. El alquiler, no. Y ahora son {p2} €.'] } },
        { id: 'labia', label: 'Contarle que el sofá es de cartón', stat: 'labia', base: 0.44, win: { crew: 2, say: ['¿De cartón? Pobre gente. Quédense tranquilos este mes.'] }, lose: { pay: 'p2', say: ['Me he sentado. De cartón no es. Son {p2} €, por la gracia.'] } },
      ],
    },
    verbena: {
      w: 2.5, every: 8, era: 1, hours: [12, 21], who: 'pt_bar',
      say: ['Esta noche hay verbena en la calle y nos falta un enchufe. Uno gordo. ¿Nos dejáis el vuestro?', 'Tenemos orquesta, tenemos sillas y tenemos tortilla. Nos falta la luz. ¿Tiramos un cable desde aquí?'],
      opts: [
        { id: 'si', label: 'Todo el que haga falta', win: { crew: 4, heat: 3, trustAll: 2, say: ['Tu gente ha bailado hasta las cuatro. El más serio, subido a una mesa.'], tell: true } },
        { id: 'barra', label: 'Y la barra la ponemos nosotros', cost: 'p', win: { crew: 7, respect: 6, heat: 5, say: ['Barra libre. Ha venido gente de barrios que no existen. Mañana todo el mundo sabrá quién la puso.'], tell: true } },
        { id: 'no', label: 'Mejor que no miren mucho el cuadro de luz', win: { crew: -2, say: ['Pues con velas y una guitarra. Tu gente mira por la ventana con mucha pena.'], tell: true } },
      ],
    },
    apagon: {
      w: 2, every: 10, era: 1, hours: [16, 23], who: '', name: 'Se va la luz', tell: true, gone: 'Vuelve la luz sin que nadie haya encontrado las velas.',
      say: ['Se va la luz en toda la manzana. Dentro se paran todos los ventiladores a la vez. Nadie sabía que hacían tanto ruido.', 'Un chispazo, un «¡uy!» y toda la manzana a oscuras. Alguien de los tuyos pregunta si ha sido él.'],
      opts: [
        { id: 'generador', label: 'Alquilar un generador', cost: 'p', win: { crew: 3, respect: 2, say: ['Es la única ventana con luz de toda la calle. Los vecinos bajan a cargar el móvil y se llevan un café.'], tell: true } },
        { id: 'farola', label: 'Enganchar el cable a la farola de al lado', stat: 'astucia', base: 0.5, win: { respect: 2, say: ['Funciona. Tu gente aplaude. La farola parpadea un poco, como si guiñara un ojo.'], tell: true }, lose: { heat: 7, say: ['Se apaga también la calle de al lado. Y la otra. Vienen a ver qué ha pasado.'], tell: true } },
        { id: 'velas', label: 'Velas y paciencia', mins: 60, win: { crew: 3, energy: -6, say: ['Una hora a oscuras contando historias. Sale que dos de los tuyos fueron al mismo colegio.'], tell: true } },
      ],
    },
    antiguo: {
      w: 3, every: 5, era: 1, hours: [11, 23], who: 'contacto',
      say: ['¡Qué local! ¿Te acuerdas de mí? Yo te compraba en La Esquina, cuando ibas a todas partes con una mochila.', 'He traído pasteles. Es que cuento por ahí que te conozco y nadie me cree.'],
      opts: [
        { id: 'pasa', label: 'Enseñarle el sitio', mins: 15, win: { bond: 8, respect: 2, say: ['Se lo pienso contar a todo el mundo. Sin decir dónde, claro. Ni qué. Ni quién.'] } },
        { id: 'foto', label: 'Merendar todos juntos', mins: 30, win: { bond: 5, crew: 4, energy: 8, say: ['Tu gente ha acabado con los pasteles en cuatro minutos. Me alegro de verte así.'] } },
        { id: 'no', label: 'Ahora no puedes parar', win: { bond: -2, say: ['Claro, claro. Ya no estamos en La Esquina. Te dejo los pasteles.'] } },
      ],
    },
  };
  Object.keys(DOOR).forEach((id) => (DOOR[id].door = true));
  Object.assign(IC.BarrioData.EVENTS, DOOR);
})(window);
