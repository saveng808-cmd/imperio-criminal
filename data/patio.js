// Imperio Criminal — data/patio.js
// El Patio, la red social del barrio: qué publica cada uno, qué comentan los demás y qué puedes contestar tú.
// Quién publica y cuándo lo decide core/patio.js, siempre a partir de lo que pasa de verdad en la partida.
//
// Como lo lee todo el barrio, nadie llama a las cosas por su nombre: es té, son hierbas para la espalda, es incienso.
//
// Huecos:  {o} o/a según quien habla   {sitio} un sitio del mapa   {hora} {desde} {hasta} horas   {que} lo que hay hoy
//          {vars} lo que ha llegado    {otro} la otra persona      {L} su inicial   {var} una variedad   {n} un nombre
// A quien juega nunca se le supone si es hombre o mujer.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // =========================================================================
  // LOS CLIENTES. Cada uno con su voz (data/voices.js)
  // =========================================================================
  const CLIENTS = {
    // Se queda sin nada y tiene con qué pagar
    acaba: {
      all: [
        'Cajón de arriba: nada. Cajón de abajo: pilas. No me sirven.',
        'He buscado en todos los abrigos. Han salido tres euros y ninguna alegría.',
        'Se me ha acabado lo que se me acaba siempre.',
        'Aviso: si me veis de mal humor, es que el tarro está vacío.',
        'Hoy toca ver la película entera y enterarme del final. Qué desgracia.',
        'Reserva de emergencia: usada. La emergencia era un martes.',
        'El tarro suena a hueco. Le he puesto nombre: Tarro.',
      ],
      joven: [
        'Se me ha acabado el té. El té, he dicho. No me miréis así.',
        'Busco a alguien que venda orégano a domicilio. Es para una pizza. Una pizza muy triste.',
        'Nivel de relajación en casa: cero. Se aceptan ideas por privado.',
      ],
      barrio: [
        'Ni una infusión en casa y mañana madrugo. Así no se puede.',
        'La caja de las hierbas, vacía. El que sepa algo, que me diga.',
        'Hoy ceno mirando la caja vacía. Con eso lo digo todo.',
      ],
      mayor: [
        'Se me han terminado las hierbas para la espalda. Agradecería noticias de quien me las consigue.',
        'Buenas a todos. El tarro de la cocina está vacío. Un saludo.',
        'La espalda bien, gracias. Lo que falta es lo de la espalda.',
      ],
      fino: [
        'Me he quedado sin «incienso». Las comillas son mías.',
        'Necesito reponer cierto artículo de la despensa. Discreción, por favor.',
        'Nada en el cajón de arriba. Quien tenga que entenderlo, que lo entienda.',
      ],
      majo: [
        'Se me ha acabado lo de dormir. Si alguien tiene ovejas para contar, que me las preste.',
        'Tarro vacío y toda la noche por delante. Un abrazo a quien me entienda.',
        'Hoy me toca manzanilla. De la de verdad. Qué pena más grande.',
      ],
      seco: ['Vacío.', 'Queda cero.', 'Busco. Quien sabe, sabe.'],
      noche: [
        'Noche larga y caja vacía. Mala combinación.',
        'Se ha acabado antes que la música. Fallo mío.',
        'Quedan seis horas de noche y nada que las acompañe.',
      ],
      dos: ['A los dos se nos ha acabado a la vez. Siempre nos pasa.', 'Uno dice que quedaba. El otro dice que no. No queda.', 'Tarro vacío por duplicado.'],
    },
    // Hoy ha cobrado
    cobro: {
      all: ['Ha llegado la nómina. Nos hemos abrazado. Se va mañana.', 'Hoy pago yo. Que conste, porque no se va a repetir en un mes.', 'Día de cobro. Por unas horas soy una persona con futuro.', 'He mirado la cuenta dos veces. La segunda, por gusto.'],
      joven: ['Ha entrado la nómina. Duración estimada: el fin de semana.', 'Soy ric{o} hasta el martes.'],
      barrio: ['Cobrado. Pagado el alquiler, la luz y el agua. Quedan veinte euros y muchas ganas.', 'Día de cobro. El único mensaje del banco que leo con gusto.'],
      mayor: ['Hoy me han pagado. Voy a tomarme un café sin mirar el precio.', 'Cuentas hechas y todo en su sitio. Da gusto empezar así.'],
      fino: ['Cerrado el mes. Me merezco un detalle y no pienso dar explicaciones.', 'Factura cobrada. Esta noche, champán. O algo parecido.'],
      majo: ['Ha entrado la nómina. Lo primero han sido flores. Lo segundo ya veremos.', '¡He cobrado! Que alguien me quite la tarjeta de las manos.'],
      seco: ['Cobrado.', 'Hay dinero.'],
      noche: ['He cobrado. La noche se ha enterado antes que el banco.', 'Cobrado en billetes y en excusas. Más en billetes, por una vez.'],
      dos: ['Hemos cobrado. Uno ya se lo ha gastado. El otro le mira.', 'Dos nóminas y un mismo plan.'],
    },
    // Lo de hoy le ha gustado. Nadie dice de qué habla
    contento: {
      all: ['Recomiendo mucho una cosa que no puedo decir de alguien que no puedo nombrar.', 'A quien corresponda: muy bien. Muy, muy bien.', 'He probado muchas cosas en este barrio. La de hoy se queda.', 'He soñado con un campo muy verde. No digo más.'],
      joven: ['No sé quién cuida así las cosas, pero le pongo cinco estrellas.', 'Lo de hoy, otro nivel. No voy a decir de qué hablo.'],
      barrio: ['Por fin alguien en este barrio que hace bien su trabajo. Y no es el del gas.', 'He descansado como hacía meses. Quien lo ha hecho posible ya lo sabe.'],
      mayor: ['Qué buen género hay todavía si se sabe a quién preguntar.', 'La espalda, como nueva. Mis respetos a la botica.'],
      fino: ['Calidad, puntualidad y silencio. Poca gente reúne las tres.', 'Servicio impecable. No daré nombres, por supuesto.'],
      majo: ['Hoy he dormido ocho horas seguidas. ¡Ocho! Gracias, ya sabes quién eres.', 'A veces la vida te pone delante a gente que vale oro. Y que pesa bien.'],
      seco: ['Buen género.', 'Repetiré.'],
      noche: ['Anoche se habló más de lo que traía que de la música.', 'Género fino y sin preguntas. Así sí.'],
      dos: ['Por una vez estamos de acuerdo en algo.', 'Cinco estrellas. Cada uno.'],
    },
    // Le has dejado esperando. {sitio} y {hora}, los de la cita
    planton: {
      all: [
        'Una hora en {sitio} mirando el reloj. Ni un mensaje. No diré quién.',
        'He quedado a las {hora} y he vuelto a casa con las manos en los bolsillos. Vacíos.',
        'Hay gente que llega tarde y gente que no llega. Hoy me ha tocado la segunda.',
        'Consejo del día: no os fiéis de un «ya voy».',
        'Me sé de memoria todas las baldosas de {sitio}. He tenido tiempo.',
      ],
      seco: ['Plantón a las {hora}. Tomo nota.', 'No vino.'],
      fino: ['Hay formas y formas de no presentarse. La de hoy ha sido la peor.', 'Mi tiempo vale dinero. El de hoy, en {sitio}, lo he regalado.'],
      mayor: ['En mis tiempos, si quedabas a las {hora}, ibas a las {hora}. O mandabas a tu primo.'],
    },
    // Le has vendido algo que no era lo que decías y espera una explicación
    queja: {
      all: [
        'He comprado una cosa y me han dado otra. Espero una explicación. Sé que me estás leyendo.',
        'Aviso a navegantes: lo que brilla en la foto no brilla en la bolsa.',
        'Alguien me debe una conversación. Sigo esperando.',
      ],
      seco: ['Me la han colado. Una vez.'],
      fino: ['Lo que me dijeron y lo que recibí no se parecen. Quedo a la espera.'],
      mayor: ['A mi edad y todavía me dan gato por liebre. Espero noticias.'],
    },
    // Hoy no está para nadie. Los nombres, los de core/people.js
    limpio: { all: ['Día limpio. Llevo cuatro horas y ya le he ordenado los cajones a la vecina.', 'Hoy solo agua y fruta. Que nadie me hable.', 'Analítica mañana. Hoy, a portarse bien.', 'He dicho que hoy no y es que no. Son las once. Aguanto.'] },
    malo: { all: ['Treinta y ocho y medio de fiebre. El gato ha dejado de acercarse.', 'En la cama, enferm{o}. Dejad el caldo en la puerta y llamad fuerte.', 'Llevo tres mantas y sigo con frío. Despedidme de todos.', 'No puedo ni con el mando de la tele. Que alguien venga a cambiarme de canal.'] },
    fuera: { all: ['En el pueblo. Dos rayas de cobertura si me subo al pozo.', 'Fuera de la ciudad hasta mañana. Regadme la planta del rellano.', 'Mi madre me ha puesto tres platos. El postre viene luego. Pensad en mí.', 'Aquí a las diez ya no hay nadie por la calle. Hay una vaca.'] },
    liado: { all: ['Hoy no contesto a nadie. Ni a mí.', 'He hecho una lista de lo que tengo que hacer hoy. Lo primero era hacer una lista más corta.', 'No paro desde las siete. Las sillas son un rumor.', 'Hoy voy tan de culo que me he cruzado conmigo.'] },
    // Es su cumpleaños
    cumple: {
      all: [
        'Hoy cumplo años. No diré cuántos: en la tarta no cabían las velas.',
        'Es mi cumpleaños. Se aceptan felicitaciones, abrazos y dinero en efectivo.',
        'Un año más. La rodilla ya lo había avisado.',
        'Cumpleaños. Mi plan es que nadie me cante.',
        'Hoy es mi día. Mañana vuelve a ser el de todos.',
      ],
      seco: ['Cumpleaños. Ya está dicho.'],
      dos: ['Hoy cumplimos años. Uno siete minutos antes, y no para de recordarlo.'],
    },
  };

  // La vida de cada uno, cuando no pasa nada más
  const LIFE = {
    javi_bmx: ['Vendo rueda trasera. La delantera me la quedo, que algo hay que tener.', 'Nueve recados, seis cobrados y una multa. A esto lo llaman emprender.'],
    dani_flaco: ['He bajado la basura. Sigo sin recuperarme.', 'Día tres buscando el mando. Empiezo a sospechar del perro. No tengo perro.'],
    carla_bar: ['Si me pides un café «cuando puedas», podré a las seis.', 'Mesa siete, llevas cuatro horas con una caña. Esa caña ya paga alquiler.'],
    ruben_taller: ['El ruido raro del coche era una cuchara. No preguntéis cómo entró una cuchara.', 'Un cliente dice que «solo es cambiar una pieza». La pieza es el motor.'],
    marga_barrio: ['He hecho croquetas para ocho y somos dos. Se aceptan vecinos.', 'Mi cuñada se ha abierto cuenta aquí. Cuidado con lo que ponéis.'],
    sofia_uni: ['Trabajo en grupo: uno lo hace y cuatro lo firman. Adivinad cuál soy.', 'Cuatro en el piso y nadie sabe de quién es la lasaña de la nevera. Ya no es de nadie.'],
    el_chino: ['No vendo el coche.', 'Quien haya dejado una nota en mi puerta: no se entiende tu letra.'],
    nacho_poligono: ['Furgoneta libre el jueves. No hago mudanzas. Hago «portes».', 'Nave tranquila, perro grande. En ese orden.'],
    sergio_pub: ['No, tu nombre no está en la lista. No, «soy amigo de Dani» no es un nombre.', 'Zapatillas blancas, no. Negras, tampoco. Depende de la cara.'],
    kiko_after: ['Buenos días. O lo que sea esto.', 'He visto amanecer cuatro veces esta semana. En ninguna acababa de levantarme.'],
    toni_panadero: ['Cinco de la mañana. El pan en el horno y yo hablando con el pan.', 'Me han pedido una barra «ni muy hecha ni poco». Le he dado una barra. Se ha ido contento.'],
    lucia_patin: ['Patinete al tres por ciento y dos cuestas por delante. Ha sido un placer conoceros.', 'Pedido entregado en nueve minutos. Propina: un consejo.'],
    abuelo_paco: ['Obra nueva en la calle de atrás. La están haciendo mal, pero con ganas.', 'He ganado al dominó. A los tres. Dos veces. No tengo más que decir.'],
    ines_peluquera: ['«Solo las puntas», me dice. Y luego llora por las puntas.', 'Hoy me han contado tres divorcios y un ascenso. Yo solo corto el pelo.'],
    chema_basket: ['Treinta puntos. Vale, doce. Pero con mucha clase.', 'Se busca gente para un tres contra tres. Somos dos y medio.'],
    noe_tattoo: ['Hoy he tapado un tatuaje que ponía «para siempre».', 'No, no te tatúo su nombre si lleváis dos semanas. Vuelve en marzo.'],
    willy_skate: ['Me ha salido el truco. No lo ha visto nadie. Había una paloma.', 'Contador de caídas: cuatro. Son las doce.'],
    pili_kiosco: ['Las revistas se compran, no se leen de pie. Lo digo por los cinco de esta mañana.', 'Me quedan dos cupones y una corazonada.'],
    oscar_gym: ['Las pesas se recogen. Lo pone en un cartel. El cartel pesa menos que tu excusa.', 'Pollo con arroz. Día 214.'],
    yoli_super: ['«Sois pocos en caja porque hay pocos en caja». Me lo ha explicado el jefe.', 'Un señor me ha pagado una sandía en monedas de dos céntimos. Las hemos contado los dos. Dos veces.'],
    tito_moto: ['Se ha quejado un vecino del ruido. Le he pitado para saludar.', 'Escape nuevo. Perdón al cuarto, al quinto y al pueblo de al lado.'],
    bea_vecina: ['Quien cante en la ducha a las siete: la segunda estrofa va más baja.', 'He bajado al súper en pijama y me he encontrado a mi ex. Iba en pijama.'],
    rafa_guitarra: ['Hoy me han echado doce euros y un botón. El botón es bueno.', 'Acepto peticiones. Esa no. Esa tampoco.'],
    samu_insti: ['He durado cuatro horas en el trabajo nuevo. Récord personal.', 'En la entrevista me han preguntado dónde me veo dentro de cinco años. He mirado por la ventana.'],
    gema_yoga: ['Inspira. Espira. Apaga el móvil, Rubén.', 'Clase de relajación cancelada: me he puesto de los nervios organizándola.'],
    lolo_fruta: ['Las sandías no se golpean para saber si están buenas. Se me pregunta a mí, que las golpeo.', 'Melones a uno cincuenta. El que regatee paga dos.'],
    dario_pizza: ['«Cuarto sin ascensor» tendría que llevar propina por ley.', 'He entregado una pizza en una barca. No me han dado ni las gracias ni un remo.'],
    vane_bingo: ['Una señora ha cantado bingo y no tenía ni línea. Le hemos aplaudido igual.', 'El cuarenta y siete lleva tres noches sin salir. Se le echa de menos.'],
    jon_becario: ['Hoy me han dado responsabilidades: la llave del cuarto de las fotocopias.', 'Reunión para preparar la reunión. Yo llevaba los cafés de las dos.'],
    alba_uni: ['He entregado un lienzo en blanco. Se titula «No me ha dado tiempo». Un nueve.', 'Hoy el modelo de la clase de dibujo era mi tío. No lo volveremos a hablar.'],
    hugo_dron: ['Dron en el tejado de la iglesia. Otra vez. El cura ya ha dejado puesta la escalera.', 'He grabado el barrio desde el aire. A la señora del ático: bonitos geranios.'],
    maite_flores: ['Se me ha muerto un cactus. El primero en diez años. Guardad silencio.', 'El ramo de «perdón» cuesta veinte euros. El de «perdón otra vez», treinta y cinco.'],
    pablo_taxi: ['Me han dicho «siga a ese coche». Llevaba años esperándolo. Se ha parado en el siguiente semáforo.', 'Carrera al aeropuerto con cinco maletas y un contrabajo. El contrabajo iba delante.'],
    raquel_enf: ['Doce horas de guardia. A la última ya le tomaba la tensión a la máquina de café.', 'Si me veis dormida en el autobús, despertadme en la última. O no.'],
    charly_dj: ['Me han pedido «algo que se pueda bailar». Estaba sonando.', 'Vendo vinilos. Ninguno de los buenos, que nos conocemos.'],
    nuria_foto: ['Boda de hoy: la novia, puntual. El novio, puntual. El cura, no.', '«Que no se note que hemos llorado». Cuatrocientas fotos. Se nota en todas.'],
    manu_obra: ['Hoy hemos levantado un muro. Donde no era. Mañana lo bajamos.', 'El plano estaba del revés. El arquitecto dice que quien estaba del revés era yo.'],
    iker_surf: ['Olas de medio metro y yo con una tabla de dos. Las cosas hay que creérselas.', 'La furgo no arranca. He decidido que vivo aquí.'],
    silvia_teatro: ['Función de hoy: once personas. Diez en la sala y una en el escenario que no era actriz.', 'Muero en el segundo acto. Hoy me ha dado un calambre y he tardado más.'],
    fran_barbas: ['No es un trasquilón, es «un concepto». Quince euros el concepto.', 'Se me ha dormido un cliente a media barba. Le estoy dejando.'],
    eli_camping: ['Siete horas andando para llegar a un sitio que tiene aparcamiento.', 'Taller de orientación: hemos acabado en otro taller.'],
    santi_poker: ['Anoche perdí el reloj. Hoy llego tarde a todo y tengo excusa.', 'Un farol bien hecho es media verdad. Esta frase, por ejemplo.'],
    adri_streamer: ['Seis horas de directo. Gracias a los catorce. Mamá, tú también cuentas.', 'Me ha fallado el micro dos horas y nadie ha dicho nada. Subió la audiencia.'],
    monica_abogada: ['No doy consejos legales en las fiestas. En el baño de las fiestas, tampoco.', 'Todo lo que publiquéis aquí se puede usar en vuestra contra. Un saludo.'],
    curro_ganadero: ['Se me ha metido una oveja en el coche. No quiere bajar. Le gusta la radio.', 'El viernes bajo a la ciudad. Que alguien me explique otra vez lo del aparcamiento azul.'],
    tamara_club: ['Guardarropa: doscientos abrigos negros y todos me dicen «el mío es el negro».', 'Ha aparecido una dentadura en un bolsillo. No voy a describirla. Que venga su dueño.'],
    beltran_pijo: ['He cogido el autobús. Muy auténtico todo.', 'El barco no arranca. Papá dice que hay que «echarle gasolina». Lo estamos mirando.'],
    rosa_rastro: ['Vendo reloj parado. Dos veces al día es el mejor del barrio.', 'Un señor me ha comprado la lámpara fea. Le he dado las gracias tres veces.'],
    kevin_rap: ['Maqueta nueva. Mi madre dice que no se me entiende. Esa era la idea.', 'He rimado «alquiler» con «tú verás». Me quedo con esa.'],
    lorena_airbnb: ['Unos huéspedes preguntan si las campanas de la iglesia «se pueden bajar un poco».', '«Piso con encanto»: sin ascensor. «Con mucho encanto»: sin ascensor ni ventana.'],
    guille_chef: ['Me han devuelto un gazpacho porque estaba frío.', 'Quien haya pedido el solomillo «muy hecho», que venga a la cocina y me lo diga a la cara.'],
    irene_gestora: ['No, una cena con tu primo no es un gasto de empresa.', 'Me han traído las facturas en una bolsa del súper. Con la compra dentro.'],
    mauro_barco: ['Tierra firme. Se mueve menos de lo que recordaba y no me fío.', 'Tres semanas en el mar y el pez más grande lo he visto en el mercado.'],
    diana_rave: ['El sitio se dice una hora antes. No, a ti tampoco. No, a tu primo tampoco.', 'Se ha perdido un altavoz de dos metros. Si lo oís, avisad.'],
    nico_futbol: ['Empate a cero. Yo he dado un pase. Bueno, un despeje. Pero ha llegado.', 'Me he lesionado atándome las botas. El míster no sabe a quién echarle la culpa.'],
    ruth_galeria: ['Se ha vendido el extintor. No estaba a la venta. Ha sido la mejor puja de la noche.', 'Exposición nueva. Si no entendéis nada, vais bien.'],
    peque_poligono: ['Se me ha vuelto a quedar pequeña la puerta.', 'Busco sillón. Grande. Más. No, más.'],
    victor_hotel: ['La 304 ha pedido una almohada «con más conversación».', 'Sí, el desayuno es hasta las diez. No, las diez y media no son las diez.'],
    aina_festival: ['Primer grupo: a las ocho. Traducción: a las once.', 'Alguien ha entrado al festival con una nevera llena de sopa. Mis respetos.'],
    marcelo_moda: ['Esta temporada se lleva el gris. La pasada también, pero con menos convicción.', 'He visto unas chanclas con calcetines. Necesito sentarme.'],
    rebeca_casino: ['La casa siempre gana. La mía no: tiene goteras.', 'Veinte años repartiendo cartas y en casa no me dejan jugar al cinquillo.'],
    ivan_concesion: ['Un solo dueño, pocos kilómetros y ningún problema. Dos de tres no está mal.', 'Hoy he vendido un coche que no arrancaba. Cuesta abajo, eso sí.'],
    celia_podcast: ['Episodio nuevo: «Gente que habla alto en el autobús». Grabado en el autobús.', 'He invitado a un experto en silencio. Ha sido un gran programa.'],
    el_noruego: ['Frío. Por fin.', 'Hay luna.'],
    patri_socia: ['En el club están prohibidas las chanclas, los gritos y mi cuñado.', 'Subasta benéfica. He levantado la mano para saludar. Ahora tengo un caballo.'],
    ramon_cazador: ['Los perros han seguido un rastro cuatro kilómetros. Era mi bocadillo.', 'He salido a por leña a las nueve. He vuelto a la hora de cenar. Sin leña.'],
    olga_yate: ['El mar, estupendo. El capitán me ha pedido que no toque nada más.', 'Se ha caído una copa por la borda. Un minuto de silencio. Era de las buenas.'],
    los_mellizos: ['Nos han cobrado dos entradas. Hemos protestado. Solo le han dado la razón a uno.', 'Esto lo ha escrito él.'],
  };

  // =========================================================================
  // LOS VECINOS. Los nombres están en data/barrio.js
  // =========================================================================
  const NEIGHBORS = {
    ba_paquita: [
      'ZAPATILLAS DE CASA SIN CORDONES PRECIO',
      'Hola Carmen, soy Paqui. No sé si te llega esto. Llámame al fijo.',
      'Se ha ido el chico de la telefonía y ahora la letra sale grande. A MÍ ME GUSTA ASÍ.',
      'receta croquetas jamon las de mi hermana no las otras',
      'Buenos días a todos menos al del cuarto, que ya sabe por qué.',
      'Han dejado un sofá en el portal. Es comodísimo. Llevo aquí toda la tarde.',
      'QUITAR ESTO DE LA PANTALLA',
      'Quién es Contraseña Incorrecta y por qué me escribe tanto',
      'He llamado al programa de la radio. He estado cuarenta minutos en espera. La música, muy bonita.',
    ],
    ba_tecnica: [
      'El ayuntamiento informa: se van a podar los árboles de la avenida. Los dos.',
      'El ayuntamiento informa: la fuente del parque funciona. Estamos tan sorprendidos como ustedes.',
      'Se recuerda a los vecinos que el contenedor amarillo no es un buzón de sugerencias.',
      'Obras en la calle Mayor hasta el día 30. Nos preguntan de qué mes. Buena pregunta.',
      'El ayuntamiento informa: esta semana no hay nada que informar. Seguiremos informando.',
    ],
    ba_lorero: ['Se ha escapado el loro. Verde, hablador y maleducado. Si lo oís, es él.', 'Ha vuelto el loro. Con palabras nuevas.', 'Vendo jaula. Regalo loro. Urge.'],
    ba_grua: [
      'Si alguien ha perdido un coche gris, lo tengo yo. Ciento veinte euros y vuelve a ser suyo.',
      '«Son solo cinco minutos», me dicen. Los míos también.',
      'Hoy me he llevado uno con el dueño dentro, dormido. Se ha enterado en el segundo semáforo.',
    ],
    ba_mago: ['Se me ha perdido una paloma. Si os sale de una manga, es mía.', 'El sábado hago función. Haré desaparecer el dinero de la entrada.', 'He serrado una caja por la mitad. Era la caja de otra persona.'],
    ba_tuno: ['Serenatas a domicilio. Cobramos por ir. También por no ir.', 'Cuarto año de carrera y decimosexto de tuna.'],
    ba_ciclista: ['El carril bici acaba en un buzón. He escrito al ayuntamiento y la carta la he echado ahí.', 'Un coche me ha pitado por ir por mi carril. Le he saludado con toda la mano. Casi toda.'],
    ba_portal: [
      'Reunión de la comunidad. Orden del día: el ascensor. Orden de la noche: seguimos con el ascensor.',
      'Quien tienda a las tres de la mañana: las pinzas se oyen.',
      'Se ha votado cambiar la bombilla del rellano. Ha salido que no por un voto. Estábamos a oscuras y no sabemos de quién.',
      'Alguien ha cogido mi paquete «por error». Era una faja. Que la disfrute.',
    ],
    ba_grafitera: ['He firmado el muro del puente. Quien lo tape pinta peor que yo, y lo sabe.', 'Me multan por el mural y al lado ponen un cartel para que la gente le haga fotos.'],
    ba_fotografa: ['Boda número cuarenta y uno. Ha llorado el novio. La tarta también, hacía calor.', 'Foto de familia: treinta y dos personas y una mira a otro lado. Siempre es la misma.'],
    ba_encuesta: ['El 70 % del barrio dice que nunca contesta encuestas. Me lo han dicho en una encuesta.', '¿Cuántas encuestas contesta usted al mes? a) Ninguna. b) Esta.'],
    ba_corredor: ['Doce kilómetros antes de desayunar. No le he visto la gracia en ninguno.', 'Hoy he corrido detrás del autobús. Lo apunto como entrenamiento.'],
    ba_bolsa: ['Sigo teniendo la bolsa. Que venga alguien a por la bolsa.', 'No, no sé lo que hay en la bolsa. No, no la voy a abrir. Suena.'],
    ba_trueque: ['Cambio tostadora por algo que no tueste.', 'Cambio un paraguas por otro paraguas. Por variar.'],
    ba_orquesta: ['El vecino me ha pedido a gritos que deje de ensayar. En do menor. Ahí hay un talento.', 'Vendo sordina. Sin estrenar. Es idea de mis vecinos.'],
    ba_musico: ['Llevo ocho horas tocando y solo me sé tres canciones. Nadie se ha dado cuenta. Pasan deprisa.', 'Me han echado un billete de cinco. Con una lista de la compra dentro.'],
    ba_ajedrez: ['Partida de ayer en el parque: tablas. El banco estaba mojado y nadie quiso sentarse.', 'Llevo once días pensando una jugada. El rival ha vuelto con su familia. Le espero.'],
    ba_mudanza: ['Quinto sin ascensor y un piano. El cliente pregunta si puede ir tocando mientras lo subimos.', 'Nos sobra una caja que pone «FRÁGIL». Suena a roto. ¿De quién es?'],
    ba_saldo2: ['Vendo sofá de tres plazas. Dos buenas.', 'Me mudo. Regalo una planta. Dice cosas por la noche, pero es buena.'],
    ba_video: ['EN DIRECTO desde la cola del pan. Somos siete viéndolo. Dos están en la cola.', 'Hoy he llegado a los treinta seguidores. Uno se ha ido mientras lo escribía. Veintinueve.'],
    ba_guiri: ['Muy bonito el barrio. Un señor me vende un tour por el puente. Ya estaba en el puente.', 'He pedido «lo que coma la gente de aquí». Me han traído una hamburguesa.'],
    ba_camarero: ['«Ponme lo de siempre» solo vale si has venido alguna vez.', 'El menú de hoy es el de ayer con otro nombre.', 'Uno ha pedido la cuenta por señas. Le he traído un bolígrafo. Era lo que pedía.'],
    ba_taxista: ['Hoy me han pedido que siguiera a un coche. Iba en una grúa. Era el suyo.', 'He dado la vuelta a la rotonda cuatro veces porque el cliente estaba contando una cosa muy buena.'],
    ba_pipas: ['Cinco horas en el banco. No se mueve nada. Buen día.', 'He contado los coches rojos de hoy. Diecinueve. No sé para qué, pero ahí queda.'],
    ba_perro: ['Sargento ha hecho sentarse a tres desconocidos. Buen perro.', 'Sargento se ha comido el mando de la tele. Ahora cambiamos de canal cuando ladra.'],
    ba_vinos: ['Hoy es martes, ¿no? Pues eso, que feliz viernes.', 'He encontrado mi casa a la segunda. Voy mejorando.'],
    ba_forzudo: ['Echo pulsos en el bar. He perdido uno. Con la puerta.', 'Me han llamado para mover una nevera. Ya que estaba, he movido la casa un poco.'],
  };

  // La cuenta de la comisaría
  const POLICE = {
    who: 'agente_robles', name: 'Policía de Barrio',
    vida: [
      'Recordamos que llamar para preguntar la hora no es una emergencia. Son las {hora}.',
      'Hemos recuperado cuatro bicicletas. Si una es tuya, ven con la factura. Si no lo es, no vengas otra vez.',
      'Controles esta semana. No decimos dónde porque luego pasa lo que pasa.',
      'Un vecino nos ha traído una cartera con todo el dinero dentro. Le hemos investigado por si acaso.',
    ],
    busca: [
      'Se busca a una persona con mochila oscura. Rasgos: lleva mochila oscura.',
      'Agradecemos cualquier información sobre idas y venidas raras en {sitio}. Las palomas ya nos constan.',
      'Buscamos a alguien que se mueve mucho por {sitio} sin comprar nada. O vendiendo. Aún no lo tenemos claro.',
    ],
  };

  // =========================================================================
  // LO QUE PASA DE VERDAD
  // =========================================================================
  const NEWS = {
    // Una patrulla que no tenías apuntada
    ronda: {
      who: ['ba_taxista', 'ba_pipas', 'ba_repartidor', 'ba_ciclista', 'ba_mozo', 'ba_obrero'],
      all: [
        'Coche con luces en {sitio} sobre las {hora}. Todos los días. Lo digo por el tráfico.',
        'Si vais por {sitio}, que no sea a las {hora}. No he dicho nada.',
        'Llevo toda la semana viendo a los mismos dos en {sitio} a las {hora}. Ya nos saludamos.',
        'Se ha formado cola en {sitio} a las {hora}. Era un control. La cola éramos nosotros.',
        'A las {hora} en {sitio} hay más uniformes que en una boda militar.',
      ],
    },
    // Dónde hay ambiente hoy. {que} viene de data/barrio.js
    ambiente: {
      who: ['ba_camarero', 'ba_vocal', 'ba_musico', 'ba_orquesta'],
      all: [
        'Hoy en {sitio}: {que}. Desde las {desde} y hasta que llamen los vecinos.',
        'Plan para hoy en {sitio}, a las {desde}: {que}. Venid con hambre.',
        'Se confirma en {sitio}: {que}. Empieza a las {desde}. Acaba cuando acaba.',
        '{Que}. En {sitio}, a partir de las {desde}. Quien no venga, que luego no se queje.',
      ],
    },
    // Huele a lo que huele. Con tu armario en flor o con mucho Calor
    olor: {
      who: ['ba_paquita'],
      all: [
        'En mi escalera huele a campo. Y el campo está a cuarenta kilómetros.',
        '¿Hay una mofeta en el edificio? Pregunto. No me quejo, solo pregunto.',
        'HUELE RARO EN EL RELLANO. Mi hermana dice que es incienso. Mi hermana se ríe mucho.',
        'He puesto ambientador en el portal. Ahora huele a campo con limón.',
      ],
    },
    // Lo mismo, cuando ya tienes tu local
    local: {
      who: ['ba_paquita', 'ba_portal'],
      all: [
        'El local de la esquina no cierra nunca y no vende nada. He preguntado el precio y me han dicho que depende.',
        'En ese local entran con mochila y salen sin ella. Será una consigna.',
        'Llevo tres días mirando el local de enfrente. Gente muy educada. Demasiado.',
      ],
    },
    // Reparto en la tienda de Nico
    tienda: {
      who: ['nico_growshop'],
      all: [
        'Ha llegado reparto: {vars}. Lo demás ya lo sabéis.',
        'Novedades en la tienda: {vars}. No me preguntéis para qué sirven, que es coleccionismo.',
        'Hoy han entrado {vars}. Hay pocos sobres y yo no guardo nada a nadie. Bueno, a mi madre.',
      ],
    },
    // Un proveedor ha traído género
    genero: {
      tuerto: ['Ha entrado fruta. Quien sabe de fruta, que venga.', 'Hoy hay mercado. El de siempre, donde siempre.'],
      puerto: ['Ha atracado un barco con cosas del mar. No todas son del mar.', 'Marea alta esta mañana. Se ha descargado bien.'],
      perros: ['Los perros han traído algo. Está entero.', 'Garaje abierto. Venid sin hacer ruido, que hoy hay siesta.'],
      barbero: ['Barbería abierta. Tenemos loción nueva.', 'Hoy se corta poco pelo y se habla mucho. Pasaos.'],
      practico: ['Descarga terminada. Todo en su sitio y el sitio, cerrado.', 'Ha entrado un barco sin nombre. El mejor nombre.'],
      loba: ['El garaje está lleno. Hoy se hace sitio.', 'Han llegado piezas. De las que no son de coche.'],
    },
    // Alguien vende en tu sitio
    rival: {
      ba_toni: ['En {sitio} vendo yo. Preguntad por Toni. O no preguntéis, que ya os veo venir.', 'Hoy {sitio} es mi oficina. Horario: el que me dé la gana.'],
      ba_yoli: ['Estoy en {sitio}. Más barato, más rápido y con más gracia.', '{Sitio}, sombra buena y clientela mejor. Me quedo.'],
      ba_cuco: ['Estreno puesto en {sitio}. A ver cuánto tardan en decirme algo.', 'Hoy me toca {sitio}. Lo he echado a suertes conmigo.'],
    },
    // Los jefes de las otras bandas
    jefe: {
      puerto: ['El puerto amanece tranquilo. Los que somos de aquí sabemos lo que cuesta.', 'Cuarenta años mirando el mismo muelle. A quien quiera quitármelo, le presto los prismáticos.'],
      firma: ['Un contrato bien escrito evita muchas visitas. Buenas tardes.', 'He revisado las escrituras del barrio. Hay nombres que no me suenan. De momento.'],
      perros: ['Hoy hay carrera. Quien no sepa por dónde, que se aparte.', 'Los míos no ladran. Avisados estáis.'],
      fantasmas: ['Bonita foto la de esta mañana, la de tu puerta. La has borrado tarde.', 'Hay siete personas leyendo esto. Hola, siete.'],
    },
  };

  // =========================================================================
  // TU GENTE, desde la Era II
  // =========================================================================
  const CREW = {
    // Según lo que hay en su vida (data/crew.js)
    vida: {
      hija: ['Mi hija ha dibujado a la familia. Yo salgo al fondo y en gris. Dice que es porque llego tarde.', 'Función del cole. Ha hecho de árbol. El mejor árbol que he visto.', 'Mi hija me ha preguntado en qué trabajo. Le he dicho que en una oficina muy grande y sin techo.', 'Deberes de matemáticas con la niña. Me ha suspendido.'],
      madre: ['Mi madre ha aprendido a mandar audios. Son las siete. Van once.', 'Cena en casa de mi madre. He salido con tres fiambreras y un jersey.', 'Mi madre pregunta si como bien. Le he mandado una foto del plato del vecino.', 'Mi madre ya tiene cuenta aquí. Borro tres cosas y sigo.'],
      juego: ['Hoy tengo una corazonada. La de ayer también era una corazonada.', 'Regla número uno: no juegues lo que no tienes. Voy por la número cuatro.', 'He soñado con un número. Ha salido el de al lado.', 'Hoy no juego. Lo pongo aquí para que quede escrito. Son las nueve.'],
      boxeo: ['Hielo en una mano y el mando en la otra. Victoria a los puntos.', 'Me han dado bien. Dicen que he ganado.', 'Combate el sábado. Dieta hasta el viernes. Que nadie cocine cerca de mí.', 'He saltado a la comba veinte minutos. Los de abajo han saltado más.'],
      coche: ['Lavado a mano, encerado y a la sombra. Hablo del coche. Yo voy sin peinar.', 'Se ha encendido una luz en el salpicadero. Le he puesto cinta encima. Arreglado.', 'He ido a por el pan en coche. La panadería está debajo de casa. Había que moverlo.', 'Me han rayado la puerta. Se busca a alguien con una llave y sin corazón.'],
      estudia: ['Cuatro de la mañana, tema doce. Va ganando el tema doce.', 'Examen hecho. Una de las respuestas era mi nombre y he dudado.', 'Me quedan cuatro asignaturas y dos cafés. Algo no cuadra.', 'Estudio con tapones. El vecino taladra con ganas. Empate.'],
      pareja: ['Cena romántica. Me ha preguntado qué tal en la oficina. He dicho que bien. No sé qué oficina.', 'Dos años juntos. Le he regalado flores y una explicación larga.', 'Me ha dicho «tenemos que hablar». Era de las cortinas. Casi me caigo.', 'He cocinado yo. Hemos cenado fuera.'],
      fiesta: ['«Solo una». Yo, anoche, a las once y diez.', 'He encontrado mis llaves. Estaban en un bar. Yo no he estado en ese bar.', 'El plan era tranquilo. El plan no vino.', 'No es resaca. Es que hoy el sol está muy alto de volumen.'],
      perros: ['Los perros han elegido sofá. He perdido.', 'Uno ladra cuando viene la policía y el otro cuando viene el cartero. Hoy han ladrado los dos y era una pizza.', 'Paseo de diez minutos. Hemos vuelto con cuatro palos y un amigo nuevo.', 'He dicho «quieto» y se ha parado un señor. Perdón, señor.'],
      bar: ['He visto un local con terraza. Solo me falta el dinero, los permisos y el bar.', 'Ya tengo el nombre del bar. Lo demás son detalles.', 'Carta del bar, versión nueve. He quitado la ensalada. Nadie la quería. Ni yo.', 'He probado seis cafés para elegir el de mi bar. Llevo dos días sin dormir. Gana el cuarto.'],
    },
    // Según lo que hace en la banda
    oficio: {
      chaval: ['Diez horas de pie. Me sé el nombre de todas las palomas.', 'Hoy me han pedido la hora catorce veces. A la quince cobro.', 'He visto pasar el mismo autobús dieciséis veces. Ya nos saludamos.', 'He aprendido a decir «no tengo cambio» en cinco idiomas.', 'Una señora me ha dado un bocadillo porque me ve siempre aquí. Estaba buenísimo.'],
      maton: ['Me han dicho que tengo cara de pocos amigos. Se lo he dicho a mis amigos. Los dos se han reído.', 'Hoy no ha pasado nada. Mi parte favorita del trabajo.', 'He abierto un bote de pepinillos a la primera. Nadie lo ha visto. Lo cuento aquí.', 'Me han preguntado si pego. He dicho que solo sellos. No se ha reído nadie.', 'Hoy he ayudado a cruzar a una señora. Resulta que quería quedarse en ese lado.'],
      jardinero: ['Hablo con las plantas. Hoy me han dado la razón.', 'Manos llenas de tierra y ni una maceta rota. Día perfecto.', 'Una hoja amarilla. Una. Llevo toda la tarde pensando en ella.', 'Les he puesto música clásica. Les gusta más el flamenco.', 'Me preguntan por qué llevo siempre barro en los zapatos. Afición.'],
      contable: ['Las cuentas cuadran. Llevo una hora mirándolas por si es una trampa.', 'Falta un euro. No me acuesto hasta que aparezca.', 'Me han pedido que redondee. He salido a tomar el aire.', 'Mi plan para el viernes: ordenar tickets por colores. No me arrepiento de nada.', 'Alguien ha escrito un siete que parece un uno. Esto no se queda así.'],
      quimico: ['El trabajo, bien. No puedo contar más. Es que no puedo.', 'La bata blanca se lava aparte. Consejo gratis.', 'Me preguntan a qué huele mi trabajo. A lunes.', 'Hoy he medido una cosa tres veces. Luego he medido el medidor.', 'Mi madre cree que trabajo en una farmacia. No la voy a sacar de ahí.'],
      hacker: ['He visto vuestras contraseñas. No estoy enfadad{o}, estoy decepcionad{o}.', 'Cambiad la contraseña. Tú también, Ramón. Sobre todo tú.', 'He arreglado el wifi del bar. Nadie sabe que lo rompí yo.', 'Llevo nueve horas delante de una pantalla. Ahora descanso con otra.', 'La contraseña del vecino era «vecino». Se la he cambiado por una mejor. De nada.'],
      conductor: ['Dos horas de atasco. Me sé la vida del de al lado. Se separa.', 'He aparcado a la primera. No había nadie mirando. Es injusto.', 'El GPS me ha dicho «gire cuando pueda». No he podido. Estoy en otra provincia.', 'Hoy me han pitado por respetar un ceda. La próxima vez cedo menos.', 'Regla del coche: quien se duerme no elige la música.'],
    },
    // Contento de verdad con la banda
    orgullo: ['No sé dónde estaría sin esta gente. Seguramente durmiendo.', 'Hay trabajos y luego está el mío. No puedo contarlo, pero qué trabajo.', 'Quien manda aquí se acuerda hasta de cómo tomo el café. Con eso lo digo todo.', 'Es la primera vez en mi vida que me apetece madrugar. Un poco.', 'Me han preguntado si cambiaría de trabajo. Me he reído. Luego he seguido trabajando.'],
    // Harto
    harto: ['Se busca jefe. Razón: aquí.', 'Trabajo de lunes a lunes. Me han dicho que el lunes libro.', 'Hay quien da las gracias y hay quien da trabajo. Yo ya sé cuál me ha tocado.', 'Me han ofrecido otra cosa. No digo nada. Solo lo digo.', 'Hoy he contado las veces que me han dicho «gracias». He acabado pronto.', 'Dicen que somos una familia. Pues a mí me toca siempre fregar.'],
    // Recién salido del calabozo
    libre: ['Ya estoy fuera. La cama es peor que la mía y el café es mejor. No lo entiendo.', 'Una noche sin móvil. He mirado una pared. Tiene catorce ladrillos rotos.', 'Fuera otra vez. He pedido la hoja de reclamaciones y se han reído.', 'Lo primero que he hecho al salir es comer. Lo segundo también.'],
    // Los que no se tragan. {otro} es la otra persona
    pique: [
      'Hay quien friega su taza y hay quien espera a que la taza se friegue. No diré nombres. Empieza por {L}.',
      'Trabajar con alguien que silba todo el día debería pagarse aparte.',
      'Alguien se ha comido mi bocadillo. Tenía mi nombre. Lo ha leído y ha seguido.',
      'Unos llegan a su hora y otros llegan con una historia. La de hoy, de {otro}, llevaba un gato.',
      'Hoy he trabajado por dos. Literalmente, porque {otro} estaba «en el baño».',
      'No tengo nada en contra de nadie. Tengo una lista, que es distinto.',
      'Si alguien ve a {otro} haciendo algo, que haga una foto. Por el recuerdo.',
    ],
    // Los que salen juntos
    pareja: ['Tres semanas y todavía me ríe los chistes. Creo que va en serio.', 'Hemos quedado para no hablar de trabajo. Han pasado cuatro minutos. Estamos hablando de trabajo.', 'Me ha guardado el último trozo. Eso es amor o es que no le gustaba.', 'Hemos discutido por la música del coche. Ha ganado la radio.', 'Me ha mandado un corazón en horario de trabajo. Queda anotado.'],
    // Los que se llevan muy bien
    amigos: ['Con {otro} se trabaja la mitad y se ríe el doble. Que no lo lea quien manda.', 'Turno con {otro}. Hemos arreglado el mundo dos veces.', '{otro} me ha salvado hoy de una buena. No puedo contar cuál. Gracias.', 'Reunión de trabajo con {otro}. Punto uno: la cena. No ha habido punto dos.', 'Si me tengo que perder de noche en un polígono, que sea con {otro}.'],
  };
  const PIRRI = [
    'Desayuno de campeones: café, café y lo que ha sobrado del café.',
    'Buenos días a la gente que madruga. Me da pena, pero buenos días.',
    'Se me ha roto el palillo. Día de luto.',
    'A quien manda se le nota en cómo pide la cuenta.',
    'He probado eso del yoga. Me he quedado atascado en la primera. Que venga alguien.',
    'He ido al médico. Dice que deje el palillo. He cambiado de médico.',
    'Yo de joven corría. Ahora me voy antes.',
    'Me han llamado «señor» dos veces hoy. A la tercera llamo a mi abogado.',
    'Se han llevado el banco de mi plaza. El de sentarse. Ya no respetan nada.',
    'Sé callarme en cuatro idiomas. En los cuatro se me entiende.',
    'Consejo gratis: si os preguntan a qué os dedicáis, decid «de todo un poco». No falla nunca.',
    'Mi primo vende un barco. No sabe de dónde lo ha sacado. Yo tampoco he preguntado.',
    'Me han dicho que tengo colesterol. Les he dicho que lo tuyo es tuyo y lo mío es mío.',
    'Llevo el mismo chándal desde el 98. Ni una arruga. El chándal, digo.',
    'No me fío de la gente que no come pan.',
  ];

  // =========================================================================
  // COMENTARIOS
  // =========================================================================
  const COMMENTS = {
    // Lo que diría cada uno de cualquier cosa
    any: {
      joven: ['JAJAJA', 'Esto me representa.', 'Diez de diez.', 'Me lo guardo.', 'Literal.'],
      barrio: ['Dímelo a mí.', 'Así está el patio.', 'Qué razón tienes.', 'Y mañana más.', 'Te leo desde la cola del pan.'],
      mayor: ['Muy bien dicho. Un saludo a la familia.', 'En mis tiempos esto se hablaba en el portal.', 'Abrígate.', 'Lo he leído dos veces y me gusta más la primera.'],
      fino: ['Qué ocurrencia.', 'Elegante.', 'No lo habría dicho mejor.', 'Interesante.'],
      majo: ['Ay, qué risa me has dado.', 'Un abrazo enorme.', 'Te mando ánimos y un bizcocho.', 'Me alegras el día.'],
      seco: ['Ya.', 'Bien.', 'Visto.', 'Hm.'],
      noche: ['Te leo bajando la persiana.', 'A las cinco de la mañana esto es poesía.', 'Luego lo hablamos en la barra.'],
      dos: ['Yo opino lo mismo.', 'Y yo lo contrario.', 'Nos gusta a los dos.'],
    },
    paquita: ['¿ESTO CÓMO SE QUITA?', 'Hola', 'Quién es este señor', 'No soy yo, es el teléfono.', 'ME GUSTA (le he dado sin querer)', 'Paquita ha compartido su ubicación: la cocina.', 'Carmen llámame'],
    pirri: ['Yo a ese le conozco.', 'Eso me pasó a mí en el 98.', 'Palabra de honor que me he reído.', 'Esto en mi barrio era delito.'],
    acaba: ['Te entiendo.', 'Aquí, igual.', 'Prueba con la valeriana.', 'Qué larga se hace la noche así.', 'Yo también tengo la espalda fatal, ejem.', 'Pregunta por privado, que aquí lee mucha gente.'],
    cobro: ['Págame lo mío.', 'Invitas tú.', 'Disfruta los veinte minutos.', 'Guarda algo. Es broma.'],
    contento: ['¿De qué habláis?', 'Yo también quiero eso. Sea lo que sea.', 'Todos queremos nombres.', 'Qué misterio más tonto.'],
    planton: ['Qué poca vergüenza.', 'A mí me lo hizo el fontanero.', 'Igual le ha pasado algo.', 'Yo ya me habría ido a los diez minutos.'],
    queja: ['Cuéntalo todo.', 'Pide la hoja de reclamaciones. Es broma.', 'A mí nunca me ha pasado, la verdad.'],
    limpio: ['¿Cuánto llevas?', 'Tú puedes. Hasta las ocho, por lo menos.', 'Bebe agua.'],
    malo: ['Que te mejores.', 'Caldo y manta.', 'No te acerques a mí en una semana.', 'Abrígate esa garganta.'],
    fuera: ['Tráete queso.', 'Saluda a la vaca.', 'Qué envidia.', 'Riego lo tuyo si me acuerdo.'],
    liado: ['Respira.', 'Siéntate cinco minutos, que no pasa nada.', 'Dímelo a mí.'],
    cumple: ['¡Felicidades!', '¡Que cumplas muchos más!', 'Estás igual que el año pasado. Es un cumplido.', '¿Dónde es la fiesta?', 'Te debo un regalo. Llevo debiéndotelo tres años.'],
    ronda: ['Gracias por el aviso.', 'Ahora entiendo la multa.', 'Yo a esa hora duermo.', 'Ayer me saludaron. Muy majos.'],
    ambiente: ['Allí estaré.', '¿Hay sitio para aparcar?', '¿Dan de comer?', 'Voy, pero solo un rato. Como siempre digo.'],
    olor: ['A mí me huele a barbacoa.', 'Será el del segundo, que fríe mucho.', 'Yo no huelo nada desde el 2009.', 'Pues a mí me relaja.'],
    local: ['Yo creía que era una peluquería.', 'Es una asociación de algo.', 'Me saludan todos los días. Raro, ¿no?'],
    tienda: ['¿Queda la de la otra vez?', 'Yo solo voy a mirar. Siempre lo digo.', '¿Hacéis precio a jubilados?'],
    genero: ['Voy.', 'Guárdame algo.', '¿Qué fruta?', 'Mi madre pregunta si hay peras.'],
    rival: ['Este dura dos días.', 'Pues a mí me ha hecho precio.', 'Se viene lío.', 'Mejor eso que un banco.'],
    jefe: ['Yo no he leído nada.', 'Buenas tardes. Un saludo. Adiós.', 'Le doy a me gusta por si acaso.'],
    busca: ['Yo tengo una mochila oscura.', 'Media ciudad tiene una mochila oscura.', '¿Hay recompensa?', 'He visto palomas. ¿Sirve?'],
    fest: ['¡Allí nos vemos!', 'Se lo digo a mi hermana.', '¿Otra vez?', 'El año pasado estuvo mejor. Siempre digo lo mismo.', 'Me lo apunto.'],
    // Lo que no apetece: el diluvio, la huelga, el apagón...
    festMal: ['¿Otra vez?', 'Se lo digo a mi hermana.', 'Yo ya tenía planes.', 'Luego diréis que no avisaron.', 'Me lo apunto.', 'Por mí, perfecto. No pensaba salir.', 'El año pasado fue peor. O mejor. No me acuerdo.'],
    // Cuando ya ha pasado
    festLuego: ['Yo me fui pronto y me arrepiento.', 'No me acuerdo de la mitad.', 'Que lo repitan. Pero más corto.', 'A mí me gustó. Creo.', 'He dormido tres horas. Ha merecido la pena.', 'Lo vi todo desde el balcón.'],
    crew: ['Luego me lo cuentas bien.', 'Invita a algo.', 'JAJAJA, qué bueno.', 'Te has ganado una caña.', 'Descansa, que te lo mereces.'],
    pique: ['Lo dices por mí, ¿no?', 'Dilo a la cara.', 'Yo la taza la friego.', 'Qué mal rollo. Seguid.'],
    pareja: ['Qué bonit{o}s.', 'Se veía venir.', 'Yo lo sabía desde el primer día.', 'Que no os vea quien yo me sé.'],
    // Alguien que aún no te conoce pregunta de dónde sale eso tan bueno
    donde: ['¿Y eso dónde se encuentra? Pregunto en serio.', 'Pásame el contacto de quien sea, por favor.', 'Yo quiero de eso. ¿Con quién hay que hablar?'],
  };

  // Lo que le contestan a cada cosa que subes tú
  const TO_YOU = {
    sitio: ['Bajo en cinco minutos.', 'Guárdame sitio.', 'Qué luz más mala.', 'Vivo enfrente. Te estoy viendo. Saluda.', '¿Eso es {sitio}? Lo han dejado bonito.', 'Ahora mismo me pongo los zapatos.'],
    planta: ['Qué tomate más raro.', 'Eso no es un tomate.', 'Mi madre tiene una igual y dice que es un helecho.', 'Enhorabuena, está preciosa.', 'Riégala menos.', 'Riégala más.', '¿Le hablas? Se nota.'],
    cara: ['Ese es tu lado bueno.', 'Con esa cara me vendes lo que quieras.', 'Pareces de las noticias.', '¿Llevas filtro? Di la verdad.', 'Sales bien. Qué raro.', 'Te brilla la frente, pero con arte.'],
    fruta: ['¿Y eso a cómo va?', 'Te escribo.', 'Por privado, por favor.', 'Qué hambre me ha entrado de repente.', 'Ponme dos kilos. Es una forma de hablar.'],
    gente: ['Vaya panda.', '¿De qué equipo sois?', 'He salido con los ojos cerrados.', 'Quita esta y sube la otra.', 'Quien sale a la izquierda me suena de algo.'],
    coche: ['¿Me das una vuelta?', 'Eso gasta como un barco.', 'Así aparca cualquiera.', 'Límpialo, que da pena.', 'Mi primo tuvo uno. Se lo quitaron.'],
    voz: ['¿En serio? Voy ahora mismo a llenar el cajón.', 'Lo sabía. Lo he dicho esta mañana en la cola del pan.', 'Pues yo pienso hacer acopio. De café, digo.', 'Siempre se acaba lo bueno.', 'Se lo acabo de contar a toda la escalera.', 'Mi primo ya ha comprado para tres meses.'],
    vozno: ['Ya. ¿Y cuánta tienes tú?', 'Qué casualidad que lo digas tú.', 'Lo mismo dijiste del papel higiénico.', 'Me lo apunto en la lista de cosas que no van a pasar.', 'Buen intento.', 'Te ha crecido la nariz en la foto.'],
    frase: ['Qué razón.', 'Esto me lo tatúo.', 'No lo he entendido, pero me gusta.', 'Leído dos veces.', '¿Estás bien?', 'Firmo debajo.', 'Ponlo en una taza.'],
    policia: ['Bonito sitio. Luego nos pasamos.', 'Interesante. Tomamos nota.', 'Le damos a me gusta desde comisaría.'],
  };

  // =========================================================================
  // LO QUE PUEDES CONTESTAR
  // =========================================================================
  // say = lo que escribes    fx = lo que cambia: trust (con quien publica), respect, heat, loyal (de tu gente), tie (entre ellos),
  //       bond (con El Pirri), mood (con la otra banda)    back = lo que te responde
  // stat + base = puede salir mal, y entonces pasa lose    joke = una broma: a unas voces les hace gracia y a otras no
  // fan = se ofrece a pasarle tu número a quien pregunta    gone = el rival se va
  const ASK = {
    planton: [
      { id: 'perdon', say: 'Fue culpa mía y no tiene excusa. No vuelve a pasar.', fx: { trust: 5, respect: -1 }, back: ['Bueno. Decirlo aquí delante de todos tiene mérito.', 'Vale. Una es un despiste. Dos ya no.'] },
      { id: 'patrulla', say: 'Había patrulla. Prefiero que me esperes a que te paren.', stat: 'labia', base: 0.45, fx: { trust: 5, respect: 1 }, back: ['Visto así... Gracias, supongo.', 'No lo había pensado. Vale, me callo.'], lose: { fx: { trust: -3 }, back: ['Qué patrulla ni qué patrulla. Si estaba yo sol{o} con una farola.', 'Mira, encima cuentos. Déjalo.'] } },
      { id: 'libro', say: 'Haberte llevado un libro.', fx: { trust: -5, respect: 2 }, back: ['Increíble. Encima se ríe.', 'Tomo nota. Y esta no se borra.'] },
    ],
    malo: [
      { id: 'animo', say: 'Que te mejores. ¿Necesitas algo?', fx: { trust: 2 }, back: ['Qué detalle. Con preguntar ya me vale.', 'Compañía no, que contagio. Pero gracias.'] },
      { id: 'caldo', say: 'Eso se cura con caldo y dejando de quejarse.', joke: true, fx: { trust: 4 }, back: ['No me hagas reír, que toso.', 'JAJA. Me duele todo al reírme.'], lose: { fx: { trust: -2 }, back: ['No estoy para bromas, de verdad.', 'Pues qué bien. Gracias por nada.'] } },
    ],
    fuera: [
      { id: 'viaje', say: 'Disfruta y descansa. Aquí seguimos.', fx: { trust: 2 }, back: ['Gracias. Os traigo queso.', 'Se agradece. A la vuelta te escribo.'] },
      { id: 'vaca', say: 'Pregúntale a la vaca si necesita algo.', joke: true, fx: { trust: 4 }, back: ['Dice que muuuy amable.', 'JAJA. La vaca, bien. Recuerdos.'], lose: { fx: { trust: -1 }, back: ['No sé qué vaca dices.', 'Muy gracioso todo.'] } },
    ],
    cumple: [
      { id: 'felicidades', say: '¡Felicidades! Que cumplas muchos más.', fx: { trust: 3 }, back: ['¡Gracias! Se agradece que te acuerdes.', 'Mil gracias. A ver si nos vemos.'] },
      { id: 'conserva', say: '¿Ya otro? Te conservas bien. Será por las hierbas.', joke: true, fx: { trust: 6 }, back: ['JAJA. Calla, calla.', 'El secreto me lo vendes tú.'], lose: { fx: { trust: -3 }, back: ['Esto lo lee mi familia.', 'Qué comentario más fuera de lugar.'] } },
    ],
    contento: [
      { id: 'numero', say: 'Que me escriba, que yo le explico.', fan: true, fx: { heat: 2 }, back: ['Se lo digo. Buena gente, no te preocupes.', 'Hecho. Ya tiene tu número.'] },
      { id: 'chist', say: 'De esas cosas, mejor por privado.', fx: { trust: 3, heat: -1 }, back: ['Tienes razón. Se me ha ido la lengua.', 'Shhh. Perdón. Hablaba de la almohada.'] },
    ],
    olor: [
      { id: 'incienso', say: 'Es incienso, doña Paquita. Me ayuda a dormir.', stat: 'labia', base: 0.5, fx: { heat: -5 }, back: ['Pues tráeme a mí, que llevo una semana sin pegar ojo.', 'Ah, incienso. Como en misa. Pues muy bien.'], lose: { fx: { heat: 3 }, back: ['Incienso. Ya. Y yo soy astronauta.', 'En misa no huele así. Y voy mucho.'] } },
      { id: 'geranios', say: 'Son los geranios, que les he echado abono.', fx: { heat: -2 }, back: ['Pues qué geranios más contentos.', 'Ay, qué bien. Luego me dices la marca.'] },
    ],
    local: [
      { id: 'cultural', say: 'Es una asociación cultural.', stat: 'labia', base: 0.5, fx: { heat: -5 }, back: ['¡Ah! ¿Y hacéis excursiones?', 'Ya decía yo. Con esas caras, el teatro.'], lose: { fx: { heat: 3 }, back: ['¿Cultural de qué cultura?', 'He preguntado por el libro del mes y me han dicho que «cuál».'] } },
      { id: 'cafe', say: 'Pase cuando quiera, que hay café hecho.', fx: { heat: -2, respect: 1 }, back: ['Mañana voy. Con mi hermana. Y mi otra hermana.', 'Eso es educación. Me paso luego.'] },
    ],
    busca: [
      { id: 'mochila', say: 'Yo tengo una mochila oscura. Y mi abuela, otra.', fx: { respect: 3, heat: 3 }, back: ['Gracias por la colaboración. Anotamos a su abuela.', 'Muy gracioso. Nos vemos por el barrio.'] },
      { id: 'norte', say: 'He visto a alguien así por la estación, corriendo.', stat: 'astucia', base: 0.4, fx: { heat: -5 }, back: ['Enviamos una unidad a la estación. Gracias por el aviso.', 'Recibido. Se agradece la colaboración.'], lose: { fx: { heat: 4 }, back: ['La estación lleva cerrada desde marzo.', 'Curioso. ¿Y usted qué hacía en la estación?'] } },
    ],
    rival: [
      { id: 'cara', say: 'Quédate ahí, que voy y me lo dices a la cara.', stat: 'fuerza', base: 0.3, gone: true, fx: { respect: 2 }, back: ['Era una forma de hablar. Ya me iba.', 'Tranquilidad. Que yo hoy tenía dentista.'], lose: { fx: { respect: -1 }, back: ['Aquí te espero. Tráete merienda.', 'Uy, qué miedo. Me tiembla la gorra.'] } },
      { id: 'balanza', say: 'Pesadlo en casa, que tiene el dedo muy largo.', stat: 'labia', base: 0.4, gone: true, fx: { respect: 1 }, back: ['¡Eso es mentira! ...¿Quién ha dicho lo del dedo?', 'Muy bonito. Me estás espantando a la gente.'], lose: { fx: { heat: 2 }, back: ['Pues hoy he vendido el doble. Gracias por el anuncio.', 'El dedo lo tengo para saludarte.'] } },
    ],
    jefe: [
      { id: 'saludo', say: 'Un saludo. Aquí cada uno en su casa y todos tan contentos.', fx: { mood: 4 }, back: ['Así da gusto hablar.', 'Bien dicho. Ojalá dure.'] },
      { id: 'casa', say: 'Bonito barrio. Lástima que lo cuidéis tan poco.', fx: { mood: -5, respect: 3 }, back: ['Qué valiente es la gente detrás de un teléfono.', 'Eso lo vas a repetir. Pero en persona.'] },
    ],
    crew: [
      { id: 'bien', say: 'Te lo has ganado.', fx: { loyal: 2 }, back: ['Gracias, de verdad.', 'Se agradece que alguien lo diga.'] },
      { id: 'horario', say: '¿Y esto en horario de trabajo?', fx: { loyal: -2 }, push: true, back: ['Ya voy, ya voy. Qué ojo.', 'Era mi descanso... Vale, ya lo dejo.'] },
    ],
    harto: [
      { id: 'hablar', say: 'Tienes razón. Mañana lo hablamos tú y yo, sin prisas.', fx: { loyal: 5, respect: -1 }, back: ['Vale. Gracias. No esperaba que contestaras.', 'Pues mañana. Llevo lista.'] },
      { id: 'borra', say: 'Borra eso ahora mismo.', fx: { loyal: -4, respect: 1 }, push: true, back: ['Borrado. De aquí, por lo menos.', 'Lo que mandes. Como siempre.'] },
    ],
    pique: [
      { id: 'mesa', say: 'Eso se habla en la mesa del local, no aquí.', fx: { tie: 10 }, back: ['Vale. Se habla en la mesa.', 'Tienes razón. Luego lo arreglamos.'] },
      { id: 'taza', say: 'Pues mañana fregáis los dos. Juntos.', stat: 'labia', base: 0.45, fx: { tie: 18 }, back: ['JAJA. Vale, vale. Me toca secar.', 'Me parece justo. Yo friego y {otro} silba.'], lose: { fx: { tie: -8 }, back: ['Encima me castigas a mí. Lo que faltaba.', 'O sea, que ahora tengo yo la culpa.'] } },
    ],
    pareja: [
      { id: 'vivan', say: 'Me alegro mucho por los dos.', fx: { loyal: 2 }, both: true, back: ['¡Gracias! Pensábamos que te ibas a enfadar.', 'Qué ilusión que te parezca bien.'] },
      { id: 'hotel', say: 'Buscaos un hotel, que aquí se trabaja.', stat: 'labia', base: 0.55, both: true, fx: { loyal: 3 }, back: ['JAJAJA. Vale, ya paramos.', 'Mensaje recibido. Pero qué risa.'], lose: { fx: { loyal: -2 }, back: ['Pues vaya gracia.', 'Tampoco hacía falta decirlo aquí.'] } },
    ],
    pirri: [{ id: 'poeta', say: 'Eres un poeta, Pirri.', fx: { bond: 2 }, back: ['Eso me decía mi madre. Con otras palabras.', 'Lo mío es de nacimiento.', 'Si te gusta, tengo más. Muchas más.'] }],
  };
  // A quién le hacen gracia las bromas
  const LAUGHS = { joven: true, barrio: true, noche: true, dos: true, majo: true, seco: false, mayor: false, fino: false };

  // =========================================================================
  // LO QUE SUBES TÚ
  // =========================================================================
  // say = frases de ejemplo    does = para qué sirve    off = cuándo no se puede
  const SHOTS = {
    sitio: { name: 'Dónde estás', does: 'Durante {h} se te acerca más gente ahí', heat: 2, off: 'Tienes que estar en la calle', say: ['Por aquí ando, en {sitio}. Quien quiera saludar, que salude.', '{Sitio}. Buen sitio para no hacer nada.', 'Un rato en {sitio}. Traed conversación.'] },
    planta: { name: 'Tu mejor planta', does: 'Te da Respeto, más cuanto mejor esté', heat: 3, off: 'Aún no tienes ninguna que enseñar', say: ['Mi tomatera. No preguntéis por los tomates.', 'Crece más deprisa que mis ahorros.', 'La riego, le hablo y no me discute. La relación perfecta.'] },
    cara: { name: 'Una foto tuya', does: 'Caes mejor a {n} de tu agenda', heat: 0, off: 'Aún no tienes a nadie en la agenda', say: ['Sin filtros. Se nota.', 'Prueba de vida.', 'Hoy tocaba foto.'] },
    fruta: { name: '«Hoy hay fruta»', does: 'Alguien de tu agenda que se está quedando sin nada te escribe enseguida', heat: 4, off: 'No llevas nada que ofrecer', say: ['Hoy hay fruta fresca. Preguntad por privado.', 'Ha llegado té. Del bueno.', 'Infusiones caseras. Dan mucho sueño y pocas explicaciones.'] },
    gente: { name: 'Con tu gente', does: 'Sube la lealtad de quien sale en la foto', heat: 1, off: 'Ahora mismo no hay nadie de tu gente libre', say: ['Los mejores compañeros que se pueden tener. Y estos.', 'Comida de empresa. No diré de qué empresa.', 'Cuatro caras y ninguna buena.'] },
    coche: { name: 'Tu coche', does: 'Te da Respeto', heat: 2, off: 'Aún no tienes coche', say: ['Recién lavado. No va a durar.', 'No es el más rápido, pero es el que tengo.', 'Si lo veis en doble fila, soy yo. Son cinco minutos.'] },
    voz: {
      name: 'Correr la voz', does: 'Dices que va a faltar una de las tuyas. {pc} % de que cuele, y mañana se pagaría mejor', heat: 2, off: 'No tienes nada que vender',
      say: ['Dicen que la semana que viene no va a quedar {st} ni para un té.', 'Me cuentan que la {st} se acaba. Yo no he dicho nada.', 'Pregunta para un amigo: ¿alguien más ha oído lo de la {st}?', 'Quien quiera {st}, que no lo deje para mañana. Solo digo eso.'],
    },
    frase: { name: 'Lo que se te ocurra', does: 'Solo por gusto', heat: 0, off: '', say: ['Buenos días a todos menos a uno.', 'Hoy no me esperéis despiertos.', 'Se me ha olvidado lo que iba a poner.'] },
  };
  // Lo conocida que es tu cuenta
  const FAME = [
    { min: 0, name: 'Te lee tu familia', k: 0 },
    { min: 40, name: 'Te conocen en la escalera', k: 1 },
    { min: 130, name: 'Te conoce todo el barrio', k: 2 },
    { min: 320, name: 'Te sigue media ciudad', k: 3 },
  ];

  IC.PatioData = { NAME: 'El Patio', CLIENTS, LIFE, NEIGHBORS, POLICE, NEWS, CREW, PIRRI, COMMENTS, TO_YOU, ASK, LAUGHS, SHOTS, FAME };
})(window);
