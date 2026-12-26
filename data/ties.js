// Imperio Criminal — data/ties.js
// Cómo se lleva tu gente entre ella: las palabras para contarlo y lo que te preguntan de otra persona de la banda.
// Las reglas están en core/ties.js y lo que se ve, en ui/ties.js (el corcho) y ui/crew.js (la ficha).
//
// En los textos: {otro} es la otra persona; {o} va con quien habla, {O} con la otra persona y {os} con las dos.
// Las consultas se escriben igual que las de data/live.js y se suman a ellas.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // De mejor a peor. sell: lo que cambia lo que venden si están en la misma calle
  const LEVELS = {
    pareja: { label: 'Están saliendo', tone: 'love', sell: 0.12 },
    una: { label: 'Uña y carne', tone: 'top', sell: 0.18 },
    bien: { label: 'Se llevan bien', tone: 'good', sell: 0.1 },
    nada: { label: 'Se conocen de vista', tone: '', sell: 0 },
    mal: { label: 'Se llevan mal', tone: 'low', sell: -0.12 },
    guerra: { label: 'No se hablan', tone: 'bad', sell: -0.25 },
  };

  const KINDS = {
    // =======================================================================
    // EN LA CALLE
    // =======================================================================
    juntos: {
      text: [
        '{otro} y yo nos entendemos sin hablar. Bueno, hablando mucho. ¿Nos dejas vender junt{os} hoy?',
        '{otro} está en {d} y dice que se aburre. Yo aquí también. ¿Sumamos?',
        '¿Me puedo juntar con {otro}? Cuando estamos junt{os} la gente se para a mirar. Algunos hasta compran.',
      ],
      opts: [
        { id: 'si', label: 'Vale, pero vendiendo', say: 'Vale. Pero a vender, no a hacer tertulia.' },
        { id: 'rato', label: 'Un rato y ya', say: 'Un rato. Y luego cada cual a su sitio.' },
        { id: 'no', label: 'Cada cual en su sitio', say: 'Cada cual en su sitio, que así cubrimos dos calles.' },
      ],
      back: {
        si: ['Ya está aquí {otro}. Ha traído pipas para toda la noche.', 'Hecho. Hemos puesto una caja de fruta en medio. Parece una oficina.', 'Ya estamos junt{os}. Hemos ido a chocar las manos y hemos fallado. A la segunda, bien.'],
        rato: ['Hemos puesto una alarma y todo. Con la canción de {otro}.', 'Ha sido corto, pero bonito. Nos hemos despedido dos veces.'],
        no: ['Vale. L{O} saludo desde aquí. No me ve. Da igual.', 'Se lo he dicho. Me ha mandado la foto de una silla vacía.'],
      },
    },

    pique: {
      text: [
        '{otro} se me ha puesto delante. Delante del todo. Le estoy vendiendo a su nuca. ¿Qué hago?',
        'Cada vez que viene alguien, {otro} dice «por aquí» más alto que yo. ¿Qué hago?',
        '{otro} ha pintado una raya con tiza. Dice que de ahí para allá es suyo. Es casi todo. ¿Qué hago?',
        'No puedo trabajar con {otro} al lado. Me ha corregido un «buenas tardes». ¿Qué hago?',
      ],
      opts: [
        { id: 'vete', label: 'Vete a {d}', say: 'Déjalo estar. Vete tú a {d}.' },
        { id: 'fuera', label: 'Que se vaya {otro}', say: 'Que se vaya {otro}. Ya se lo digo yo.' },
        { id: 'habla', label: 'Arregladlo hablando', say: 'Que no tenéis cinco años. Arregladlo hablando.' },
      ],
      back: {
        vete: ['Ya estoy en {d}. Aquí nadie me corrige.', 'Me he ido con la cabeza muy alta. Me he dado con un toldo.'],
        fuera: ['Se ha ido. Me ha dicho «ya hablaremos». No hablamos nunca, así que bien.', 'Ya no está. Se ha ido andando hacia atrás, para mirarme más rato.'],
        bien: ['Hemos hablado. Resulta que yo también le caía mal. Eso une.', 'Arreglado. Nos hemos repartido la calle por baldosas: pares e impares.', 'Hablado. Hemos acabado discutiendo quién pedía mejor perdón. Bien, en general.'],
        mal: ['Hemos hablado. Estamos peor, pero con más vocabulario.', 'Ha empezado con «no te lo tomes a mal». Me lo he tomado a mal.'],
      },
    },

    cubre: {
      text: [
        '{otro} no ha venido y me pide que diga que está en el baño. Lleva tres horas en el baño. ¿Qué digo?',
        'Me escribe {otro}: «cúbreme, que me he dormido». Son las {hora}. ¿L{O} cubro?',
        'Falta {otro}. Dice que llega en cinco minutos. Lo dice cada veinte. ¿Qué hago?',
      ],
      opts: [
        { id: 'cubre', label: 'Cubre su puesto hoy', say: 'Cubre su puesto. Pero solo hoy.' },
        { id: 'ya', label: 'Que venga ahora mismo', say: 'Dile que venga ahora mismo. Con los zapatos que sea.' },
        { id: 'luego', label: 'Que lo recupere luego', say: 'Que venga cuando pueda, pero que lo recupere a la noche.' },
      ],
      back: {
        cubre: ['Estoy vendiendo por dos. Ya me contesto sol{o}.', 'Hecho. Si alguien pregunta por {otro}, toso y cambio de tema.'],
        ya: ['Ya ha venido. Trae un zapato de cada. No le he dicho nada.', 'Ha llegado corriendo. Lleva el pijama debajo. Es de ositos.'],
        luego: ['Dice que se queda hasta las tantas y que te debe una. Yo también me la apunto.', 'Que vale. Ha dicho «gracias» y ha bostezado. He oído el bostezo entero.'],
      },
    },

    reto: {
      text: [
        '{otro} dice que hoy vende más que yo. Con esas zapatillas. ¿Nos dejas picarnos?',
        '{otro} y yo hemos apostado: quien venda menos lleva mañana un gorro con orejas. ¿Te parece bien?',
        'Dice {otro} que soy lent{o}. Lent{o} yo, que una vez llegué antes que el bus. ¿Competimos?',
      ],
      opts: [
        { id: 'cena', label: 'Quien pierda paga la cena', say: 'Vale. Y quien pierda paga la cena.' },
        { id: 'bote', label: 'Quien gane se lleva {n}', say: 'Quien gane se lleva {n}. Los pongo yo.', cost: 'n' },
        { id: 'no', label: 'Sin piques', say: 'Sin piques. Vended y ya está.' },
      ],
      back: {
        cena: ['Allá vamos. He vendido una bolsa mientras te escribía.', 'Trato hecho. {otro} ha salido corriendo. No sabe hacia dónde, pero corre.'],
        bote: ['Por {n} vendo yo hasta a las farolas.', 'Se lo he dicho a {otro}. Se ha remangado. Lleva manga corta.'],
        no: ['Vale. Pero que conste que iba a ganar yo.', 'Pues nada. Ya había calentado y todo.'],
        gano: ['He ganado. {g} más que {otro}. Intento que no se me note. Se me nota muchísimo.', 'Gano yo, por {g}. {otro} pide que lo revise el árbitro. Le he dicho que el árbitro eres tú.'],
        pierdo: ['Ha ganado {otro}, por {g}. Dice que no es por presumir. Lleva veinte minutos presumiendo.', 'He perdido por {g}. Una señora me ha contado lo de su rodilla. Muy interesante lo de la rodilla.'],
      },
    },

    ensena: {
      text: [
        '{otro} cuenta el cambio con los dedos. Hoy se ha quitado un zapato. ¿Le enseño?',
        '{otro} dice los precios a gritos y desde la otra acera. ¿Le explico cómo va esto?',
        '{otro} le ha dado dos veces la mano a un cliente y ninguna bolsa. ¿Le echo un cable?',
      ],
      opts: [
        { id: 'si', label: 'Enséñale tú', say: 'Enséñale tú, que se te da bien.' },
        { id: 'mira', label: 'Que mire y aprenda', say: 'Que te mire un rato y aprenda.' },
        { id: 'no', label: 'Ya aprenderá', say: 'Ya aprenderá, como todo el mundo.' },
      ],
      back: {
        si: ['Primera lección: hablar bajito. Segunda: más bajito. Ahora no l{O} oigo.', 'Le he enseñado a doblar billetes. Ahora lo dobla todo. Hasta el mapa del bus, que ya venía doblado.'],
        mira: ['Me mira muy fijo. Sin parpadear. Los clientes se van un poco antes.', 'Lo apunta todo. Ha apuntado hasta cuándo me rasco.'],
        no: ['Vale. Acaba de dar las gracias a una máquina de tabaco.', 'Como quieras. Le está diciendo los precios a un perro. El perro parece interesado.'],
      },
    },

    turno: {
      text: [
        '{otro} me cambia su sitio de {d} por el mío. {pista} ¿Le digo que sí?',
        'Quiere {otro} que me vaya yo a {d} y venirse aquí. {pista} ¿Cambio?',
      ],
      pistas: {
        bien: ['Dice que aquí huele a pan por la tarde.', 'Dice que allí le da el aire en la muela.', 'Trae una silla plegable y todo.'],
        mal: ['Mira mucho el reloj.', 'Me lo ha pedido tres veces, cada vez más bajito.', 'Ya lleva la mochila puesta.'],
      },
      opts: [
        { id: 'porque', label: 'Que te diga por qué', say: 'Que te diga por qué.', once: true },
        { id: 'si', label: 'Cámbiaselo', say: 'Cámbiaselo.' },
        { id: 'no', label: 'Quédate donde estás', say: 'Quédate donde estás.' },
      ],
      back: {
        nada: ['Que por nada, que le apetece ver otras caras. Lo dice muy tranquil{O}. ¿Cambio o no?', 'Dice que el banco de aquí es mejor. Lo ha probado delante de mí. ¿Cambio o no?'],
        patrulla: ['Se lo he sacado: a las {hora} pasa la patrulla por {d}. Qué simpatía la suya. ¿Cambio o no?', 'Ha dicho «por nada» y se ha puesto a silbar. Luego ha soltado que a las {hora} hay patrulla en {d}. ¿Cambio o no?'],
        bien: ['Cambiado. Nos hemos cruzado a mitad de camino y hemos chocado la mano.', 'Hecho. {otro} me ha dejado el sitio barrido. Con escoba.'],
        lio: ['Ya sé por qué quería cambiar. Me dice la del estanco que a las {hora} pasa por aquí la patrulla.', 'Cambiado. Acabo de ver el cartel de una vecina: «A las {hora}, policía». {otro} también lo había visto.'],
        no: ['Le he dicho que no. Ha dicho «tú verás». Eso nunca es bueno.', 'Que no. Se ha vuelto a {d} arrastrando los pies. Ha hecho ruido a propósito.'],
      },
    },

    // =======================================================================
    // EN CUALQUIER PARTE
    // =======================================================================
    prestamo: {
      text: [
        '{otro} me pidió {n} para una urgencia. La urgencia era una gorra. ¿Qué hago?',
        'Le dejé {n} a {otro} «hasta mañana». De eso hace nueve mañanas. ¿Qué hago?',
      ],
      opts: [
        { id: 'yo', label: 'Te los doy yo', say: 'Toma, te los doy yo. Y en paz.', cost: 'n' },
        { id: 'pide', label: 'Pídeselos', say: 'Pídeselos. Con una sonrisa.' },
        { id: 'deja', label: 'Dalos por perdidos', say: 'Dalos por perdidos y a otra cosa.' },
      ],
      back: {
        yo: ['Gracias. Se lo he contado a {otro} y me ha pedido otros {n}.', 'Qué detalle. {otro} te manda un abrazo. Abrazos sí que tiene.'],
        paga: ['Me los ha dado. Los llevaba en la funda del móvil desde el primer día.', 'Pagado. En monedas pequeñas. Muy pequeñas. Ando inclinad{o}.'],
        nopaga: ['Me ha dicho «¿qué dinero?» con tanta pena que casi le dejo más.', 'Le he sonreído. Me ha sonreído. Así llevamos un rato.'],
        deja: ['Perdidos. He guardado un minuto de silencio.', 'Vale. Cada vez que me diga «hola» yo voy a oír «{n}».'],
      },
    },

    nevera: {
      text: [
        'Había un bocadillo con mi nombre en la nevera. Queda el nombre. Y {otro} tiene migas. ¿Qué hago?',
        'Alguien se ha comido mi tortilla. No señalo a nadie, pero {otro} huele a cebolla. ¿Qué hago?',
      ],
      opts: [
        { id: 'pregunta', label: 'Pregúntale a {otro}', say: 'Pregúntale a {otro}. Sin gritar.' },
        { id: 'compra', label: 'Cómprate algo', say: 'Cómprate algo, que invito yo.', cost: 'n' },
        { id: 'cartel', label: 'Pon un cartel', say: 'Pon un cartel bien grande.' },
      ],
      back: {
        fue: ['Ha confesado. Dice que pensaba que mi nombre era la marca.', 'Ha sido. No ha podido negarlo: tenía la boca llena.'],
        nofue: ['No ha sido. Me ha enseñado su comida y me ha dado la mitad. Ahora me siento fatal. Está muy buena.', 'Que no. Se ha puesto a buscar conmigo. Estaba detrás de la lechuga. Nadie mira detrás de la lechuga.'],
        compra: ['Comprado. Me lo estoy comiendo de pie y con la espalda en la pared.', 'Gracias. Esta vez he escrito mi nombre en el pan.'],
        cartel: ['Puesto: «No tocar». Han tocado el cartel.', 'He puesto «Esta comida tiene dueño». Han escrito debajo «Encantado, soy el hambre».'],
      },
    },

    mote: {
      text: [
        '{otro} me ha puesto un mote: «{mote}». Esta mañana me ha saludado así el panadero. ¿Qué hago?',
        'Desde hoy soy «{mote}». Lo ha decidido {otro}. Ya hay hasta un dibujo. ¿Qué hago?',
      ],
      opts: [
        { id: 'vuelve', label: 'Ponle tú otro', say: 'Ponle tú otro. Peor.' },
        { id: 'mola', label: 'Pues a mí me gusta', say: 'Pues a mí me gusta. Tiene algo.' },
        { id: 'para', label: 'Ya hablo yo', say: 'Ya hablo yo con {otro}.' },
      ],
      back: {
        risa: ['Le he puesto «{mote2}» y se ha tenido que sentar de la risa. «{mote} y {mote2}». Suena a grupo de música.', 'Le he puesto «{mote2}». Le ha gustado más que su nombre. Ahora no contesta si no se lo digo.'],
        pica: ['Le he puesto «{mote2}». No le ha hecho gracia. A los demás, muchísima.', '«{mote2}», le he dicho. Se ha hecho un silencio. Todavía dura.'],
        mola: ['Dicho por ti, gana. Me estoy haciendo unas tarjetas.', 'Pues con «{mote}» me quedo. Mi madre va a tener preguntas.'],
        para: ['Ya no me lo dice. Ahora me mira y sonríe. No sé qué prefiero.', 'Arreglado. Me ha pedido perdón. Ha empezado por «perdona, {mote}».'],
      },
    },

    cancion: {
      text: [
        '{otro} lleva tres días con la misma canción. Ya me sé hasta los silencios. ¿Qué hago?',
        '{otro} silba. Ninguna canción. Silba, en general. ¿Qué hago?',
      ],
      opts: [
        { id: 'cascos', label: 'Regálale unos cascos', say: 'Regálale unos cascos. Los pago yo.', cost: 'n' },
        { id: 'turnos', label: 'Un rato cada cual', say: 'Por turnos. Un rato cada cual.' },
        { id: 'canta', label: 'Canta tú más alto', say: 'Pues canta tú más alto.' },
      ],
      back: {
        cascos: ['Silencio. Qué maravilla. Ahora baila sin que suene nada y da un poco de miedo.', 'Se los he dado. Me ha dicho «gracias» a gritos. Ya no me oye.'],
        turnos: ['En mi rato he puesto ruido de lluvia. {otro} ha ido tres veces al baño.', 'Funciona. Hemos encontrado una canción que nos gusta. Es un anuncio, pero nos gusta.'],
        dueto: ['Hemos acabado cantando a dos voces. Una vecina ha preguntado qué emisora era.', 'He cantado más alto y {otro} también. Nos han aplaudido desde un balcón. Ya tenemos otra ensayada.'],
        peor: ['He cantado más alto. Ahora {otro} canta, silba y lleva el ritmo con una cuchara.', 'He cantado. {otro} me ha dicho que desafino. Me lo ha dicho cantando.'],
      },
    },

    colecta: {
      text: [
        'Mañana es el cumple de {otro}. ¿Ponemos algo entre todos?',
        'Es el cumple de {otro} y dice que no quiere nada. Lo ha dicho once veces. ¿Qué hacemos?',
      ],
      opts: [
        { id: 'regalo', label: 'Pongo {n}', say: 'Pongo {n}. Compradle algo bonito.', cost: 'n' },
        { id: 'tarta', label: 'Una tarta y listo', say: 'Una tarta, una vela y listo.', cost: 'k' },
        { id: 'abrazo', label: 'Un abrazo de mi parte', say: 'Dale un abrazo de mi parte.' },
      ],
      back: {
        regalo: ['Le hemos comprado una chaqueta. Le queda grande. Dice que así le caben más cosas en los bolsillos.', 'Un reloj. Se ha emocionado. Luego nos ha preguntado la hora, por la costumbre.'],
        tarta: ['Al soplar la vela se ha ido la luz en todo el edificio. Casualidad, creo.', 'Le hemos cantado y no sabía dónde mirar. Ha mirado la tarta. La tarta también le miraba.'],
        abrazo: ['Dado. Ha durado demasiado. Ya no sabíamos cómo salir.', 'Le he dado tu abrazo. Me ha buscado el regalo por la espalda. No había.'],
      },
    },

    grupo: {
      text: [
        'Hemos hecho un grupo sin ti. Se llama «Los que trabajan». Prefiero que te enteres por mí.',
        'Hay un grupo en el que no estás. Se llama «Grupo sin problemas». Ya ha habido dos problemas.',
      ],
      opts: [
        { id: 'entro', label: 'Méteme', say: 'Méteme.' },
        { id: 'leo', label: '¿Qué decís de mí?', say: '¿Y qué decís de mí?' },
        { id: 'paso', label: 'No quiero saberlo', say: 'No quiero saberlo. De verdad.' },
      ],
      back: {
        entro: ['Dentro. Llevan diez minutos dándose los buenos días. Antes no eran así.', 'Ya estás. Han hecho otro. Se llama «Los que trabajan 2».'],
        nada: ['Casi todo bueno. Hay una foto tuya durmiendo con la boca abierta. Siete corazones.', 'Que mandas bien y conduces mal. Nadie te ha visto conducir, pero hay unanimidad.'],
        sabe: ['De ti, poca cosa. Lo fuerte es de {otro}: {dato}.', 'Tú sales poco. Quien sale mucho es {otro}. Resulta que {dato}.'],
        signo: ['De ti, nada. Pero {otro} se ha salido del grupo sin decir adiós. Y ha cambiado la foto.'],
        paso: ['Qué elegancia. Lo he puesto en el grupo y han contestado con aplausos.', 'Eso te honra. Les he dicho que lo habías leído todo y se han puesto a borrar.'],
      },
    },

    secreto: {
      text: [
        '{otro} me ha contado una cosa y he jurado que no te la cuento. Me pica todo. ¿Qué hago?',
        'Sé una cosa de {otro}. Es buenísima. No puedo decirla. ¿Qué hago?',
      ],
      opts: [
        { id: 'cuenta', label: 'Cuéntamela', say: 'Venga, cuéntamela.' },
        { id: 'calla', label: 'Un secreto es un secreto', say: 'Un secreto es un secreto. Guárdalo.' },
      ],
      back: {
        trama: ['Se ve con gente que no conozco. Me dijo «tú no has visto nada». Y es verdad: solo lo he oído.'],
        vida: ['Vale: {dato}. Ya está. Qué descanso. Me va a matar.', 'Pues que {dato}. No pongas cara de saberlo. ¿Qué cara es esa?'],
        tonto: ['Que se tiñe. Ya está. Dicho así parece menos.', 'Que lo de la rodilla no fue jugando al fútbol. Fue bajando del sofá.', 'Que llora con los anuncios de turrón. Con todos.'],
        calla: ['Tienes razón. Me lo llevo a la tumba. O al viernes, como mucho.', 'Guardado. He estado tan cerca de contártelo que me ha dado flato.'],
      },
    },

    // =======================================================================
    // DE DOS EN DOS
    // =======================================================================
    gusta: {
      text: [
        'Creo que me gusta {otro}. Hoy he llegado pronto. A mí me pasa algo. ¿Se lo digo?',
        'Si alguien te guarda el último churro, ¿qué significa? Ha sido {otro}. ¿Le digo algo?',
      ],
      opts: [
        { id: 'dile', label: 'Díselo', say: 'Díselo. Hoy.' },
        { id: 'espera', label: 'Espera un poco', say: 'Espera un poco. Sin prisa.' },
        { id: 'no', label: 'Aquí se trabaja', say: 'Aquí se viene a trabajar.' },
      ],
      back: {
        si: ['Me ha dicho que ya era hora. Que lo sabía hasta el del kiosco.', 'Se lo he dicho y me ha dado la mano. Te escribo con la otra. Con la mala.'],
        nones: ['Me ha dicho que me ve como a un armario. Un armario bueno, ha dicho.', 'Se lo he dicho. Me ha contestado «ay». No sé qué clase de «ay».'],
        espera: ['Espero. Llevo cuatro minutos. Se hace largo.', 'Vale, disimulo. Le he dicho «buenas noches» y había sol.'],
        corta: ['Claro. Con el corazón roto también se trabaja. Peor, pero se trabaja.', 'Pues nada. Me como yo el churro.'],
      },
    },

    cita: {
      text: [
        '{otro} y yo queremos cenar en un sitio con mantel. De tela. ¿Nos dejas la noche libre?',
        'Ponen una película de llorar y {otro} ya tiene los pañuelos. ¿Nos podemos escapar?',
      ],
      opts: [
        { id: 'si', label: 'La noche es vuestra', say: 'La noche es vuestra. Pasadlo bien.' },
        { id: 'hora', label: 'Una hora', say: 'Una hora. Con reloj.' },
        { id: 'no', label: 'Hoy no puede ser', say: 'Hoy no puede ser.' },
      ],
      back: {
        si: ['Gracias. Nos hemos puesto tan guap{os} que el portero nos ha llamado de usted.', 'Nos vamos. Si nos ves por ahí, haz como que no nos conoces. Bueno, salúdanos.'],
        hora: ['Ha dado tiempo a todo. A todo muy deprisa.', 'De vuelta. Nos hemos inventado el final. Acaba bien.'],
        no: ['Vale. Nos estamos mandando corazones desde aquí. Tarda un poco más, pero llega.', 'Se lo he dicho a {otro}. Ha guardado los pañuelos. Ha usado uno.'],
      },
    },

    ruptura: {
      text: [
        '{otro} y yo lo hemos dejado. De buenas. No nos pongas cerca, por favor. De buenas.',
        'Ya no estoy con {otro}. Me ha devuelto mi sudadera. Huele a su casa. ¿Qué hago?',
      ],
      opts: [
        { id: 'lejos', label: 'Cada cual en una punta', say: 'Tranquil{o}. Cada cual en una punta.' },
        { id: 'habla', label: '¿Quieres hablar?', say: '¿Quieres hablar?' },
        { id: 'calle', label: 'A trabajar, que distrae', say: 'A trabajar, que distrae.' },
      ],
      back: {
        lejos: ['Gracias. Desde aquí solo l{O} veo si me subo a un banco. Me he subido dos veces.', 'Mejor así. Le he dicho adiós con la mano. Luego con la otra.'],
        habla: ['He hablado cuarenta minutos. Tú has dicho «ya» seis veces. Justo lo que necesitaba.', 'Gracias. Me he quedado mucho mejor. Y sin batería.'],
        calle: ['Vale. He trabajado llorando. Me han dejado propina.', 'Distrae, sí. Me he distraído y le he escrito. Dos veces.'],
      },
    },
  };

  const MOTES = ['Croqueta', 'Microondas', 'Siesta', 'Gotelé', 'Persiana', 'Domingo', 'Alcachofa', 'Fotocopia', 'Semáforo', 'Calcetín'];

  // Lo que puede quedar de norma en el corcho (ver RULES y PLAIN en data/live.js)
  const RULES = {
    juntos: ['Si dos quieren vender en el mismo sitio', 'Quería vender al lado de {otro}'],
    pique: ['Si dos no se aguantan en la misma calle', 'He tenido un roce con {otro}'],
    cubre: ['Si alguien llega tarde', '{otro} no llegaba'],
    reto: ['Si dos se pican por ver quién vende más', '{otro} y yo nos hemos picado'],
    ensena: ['Si alguien no sabe hacer algo', '{otro} no daba una'],
    turno: ['Si alguien quiere cambiar de sitio', '{otro} quería cambiarme el sitio'],
    prestamo: ['Si hay deudas entre vosotros', '{otro} me debía {n}'],
    nevera: ['Si desaparece comida de la nevera', 'Alguien se ha comido lo mío. {otro} tenía migas'],
    mote: ['Si alguien pone motes', '{otro} me ha puesto un mote'],
    cancion: ['Si alguien cansa con la música', '{otro} no quitaba la misma canción'],
    colecta: ['Si es el cumple de alguien', 'Era el cumple de {otro}'],
  };
  const PLAIN = {
    'pique.vete': 'Vete a otro sitio', 'pique.fuera': 'Que se vaya la otra persona', 'reto.bote': 'Quien gane se lleva un premio',
    'nevera.pregunta': 'Pregúntale a quien tenga migas', 'colecta.regalo': 'Pongo dinero para un regalo', 'mote.para': 'Ya hablo yo con quien sea',
  };

  // Poner paz en persona
  const FACE = [
    { id: 'labia', label: 'Pones paz hablando', stat: 'labia', base: 0.55 },
    { id: 'fuerza', label: 'Te pones en medio', stat: 'fuerza', base: 0.5 },
  ];
  const FACED = {
    labia: {
      win: ['Os sentáis en un bordillo a hablar. A los diez minutos {nombre} y {otro} se ríen de ti. Funciona.', 'Consigues que {nombre} diga algo bueno de {otro}, y al revés. Les cuesta, pero lo dicen.'],
      lose: ['Hablas un buen rato. {nombre} y {otro} te dan la razón a la vez y siguen igual.'],
    },
    fuerza: {
      win: ['Te pones en medio y abres los brazos. {nombre} da un paso atrás. {otro}, otro. Luego se dan la mano.', 'No dices nada. Señalas a {nombre}, señalas a {otro} y señalas el suelo. Se acabó la discusión.'],
      lose: ['Te pones en medio. Ahora {nombre} y {otro} discuten por encima de tu cabeza.'],
    },
  };

  // Lo que te dice en la calle si tiene al lado a alguien con quien se lleva bien, mal o muy bien
  const HOLA = {
    amigo: ['Con {otro} aquí se me pasa la noche volando.', '{otro} y yo tenemos gritos en clave. Uno es «¡eh!».', 'Yo vendo y {otro} opina. Nos va bien así.'],
    pique: ['¿Has visto dónde se ha puesto {otro}? Adrede.', 'Dile a {otro} que este lado es mío. Díselo tú, que yo no le hablo.', 'Yo miro para allá y {otro} mira para acá. Así cubrimos la calle.'],
    pareja: ['{otro} me ha traído su bufanda. Hace calor. Me la he puesto.', 'Aquí, con {otro}. Trabajando, ¿eh? Trabajando.'],
  };

  // Cuando la cosa cambia, te lo cuenta una de las dos personas
  const NEWS = {
    bien: ['{otro} me ha guardado sitio en el bar. Creo que ya somos amig{os}.', '{otro} me ha dejado su mechero y no me lo ha pedido de vuelta. Esto va en serio.', 'Me cae bien {otro}. No se lo digas, que luego se lo cree.'],
    una: ['{otro} y yo ya nos reímos antes de acabar el chiste. No solemos acabarlo.', 'Hoy {otro} ha empezado una frase y la he acabado yo. Bonito y un poco raro.'],
    mal: ['No es por nada, pero {otro} mastica muy fuerte.', 'Con {otro} bien. O sea, mal. Pero bien.', '{otro} me ha dicho «tranquil{o}». Yo ya estaba tranquil{o}. Ya no.'],
    guerra: ['Con {otro} ya no me hablo. Si hay que decirle algo, se lo dices tú.', 'He borrado el número de {otro}. Me lo sé de memoria, pero lo he borrado.'],
  };

  // Lo que te dice de los demás cuando le preguntas qué tal va
  const TALK = {
    pareja: ['Y con {otro}, muy bien. Ya compartimos cargador.', 'Con {otro} todo bien. Me ha dejado un cajón. Es el de abajo, pero es un cajón.'],
    una: ['Y con {otro}, de lujo. Ya ni quedamos: aparecemos.', 'Con {otro} me entiendo solo con las cejas.'],
    bien: ['Con {otro} me llevo bien. Me ríe los chistes. Algunos.', 'Y {otro} es buena gente. Lo digo ahora que no me oye.'],
    mal: ['Con {otro}, regular. Respira muy cerca.', 'De {otro} no tengo nada bueno que decir. He estado pensándolo un rato.'],
    guerra: ['De {otro} ni me hables.'],
  };

  // Cuando a alguien le pasa algo, lo que dice quien le quiere o no le puede ver
  const GONE = {
    pareja: ['Has echado a {otro}. Esta noche cenamos en casa. Va a ser una cena muy larga.', '{otro} se ha venido a mi casa con todas sus cosas. Tiene un remo. Hoy no me hables.'],
    amigo: ['Has echado a {otro}. Era quien me guardaba el sitio. No tengo nada más que decir.', 'Me ha llamado {otro} desde la parada, con sus cosas en una bolsa. No me ha sentado bien.'],
    rival: ['Me he enterado de lo de {otro}. Qué pena. Me he tenido que sentar para que no se me viera bailar.', 'Así que {otro} ya no está. Vaya. ¿Me puedo quedar con su silla?'],
  };
  const JAIL = {
    pide: ['Han cogido a {otro}. Sácal{O}, por favor. Yo pongo 12 €. Es todo lo que tengo.', 'Me han dicho lo de {otro}. ¿L{O} sacamos? Ya le he hecho un bocadillo para la salida.'],
    gracias: ['Me ha llamado {otro}. Dice que ya sale. Te debo una. Una grande.'],
    dentro: ['Así que {otro} se queda ahí dentro. Ya. Me lo apunto.'],
  };

  // Lo que haces tú desde el corcho
  const DINNER = {
    bien: ['{a} y {b} vuelven de cenar riéndose de algo que no saben explicar.', '{a} y {b} han pedido lo mismo sin mirar la carta. Buena señal.', '{a} y {b} se han peleado por pagar. Pagabas tú, pero ha sido bonito.'],
    mal: ['{a} y {b} han discutido por el postre. El postre era para compartir.', '{a} y {b} han cenado en silencio. El camarero ha preguntado si todo iba bien. No.'],
  };
  const SIT = {
    bien: ['{a} y {b}, en el mismo sofá. Es pequeño. No les ha quedado otra que entenderse.', '{a} dice algo bueno de {b}. {b} dice algo bueno de {a}. Les ha costado media hora.'],
    mal: ['{a} y {b} por fin hablan. Ese era el problema.', '{a} y {b} solo están de acuerdo en una cosa: ha sido mala idea.'],
  };

  // Se suman a las de tu gente (data/live.js)
  Object.assign(IC.LiveData.KINDS, KINDS);
  Object.assign(IC.LiveData.RULES, RULES);
  Object.assign(IC.LiveData.PLAIN, PLAIN);
  Object.assign(IC.LiveData.HOLA, HOLA);
  IC.LiveData.FACE.equipo = FACE;
  IC.LiveData.FACED.equipo = FACED;

  IC.TiesData = { LEVELS, MOTES, NEWS, TALK, GONE, JAIL, DINNER, SIT };
})(window);
