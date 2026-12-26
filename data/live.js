// Imperio Criminal — data/live.js
// Lo que te pregunta tu gente mientras trabaja: qué pasa, lo que puedes contestar y cómo acaba. Cuándo sale cada consulta,
// de qué depende y lo que hace cada respuesta está en core/live.js con el mismo nombre; lo que se ve, en ui/live.js.
//
// En los textos: {o} y {a} según quien habla; {cliente}, {sitio}, {cepa}, {pista}...; {g} y {n} ya llevan su unidad.
// opts: lo que pone el botón (label) y lo que escribes (say). back: lo que te contesta, según cómo salga.
// solo: cómo te lo cuenta quien ya tiene oficio y lo resuelve sin preguntarte.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const KINDS = {
    // =======================================================================
    // LOS CHAVALES: DINERO Y CLIENTES
    // =======================================================================
    fiado: {
      text: [
        '{cliente} quiere {g} de {cepa} y me enseña la cartera. Está vacía. Dice que paga en cuanto cobre. ¿Se lo fío?',
        'Tengo delante a {cliente}. Quiere {g} y a cambio me ofrece su palabra. ¿Cojo la palabra?',
        '{cliente} pide {g} y dice que me lo paga sin falta. Lo de «sin falta» lo ha dicho mirando al suelo.',
      ],
      opts: [
        { id: 'si', label: 'Fíaselo', say: 'Dáselo y apúntalo.' },
        { id: 'mitad', label: 'Dale la mitad', say: 'Dale la mitad. El resto, cuando pague.' },
        { id: 'no', label: 'Sin dinero, nada', say: 'Sin dinero no hay bolsa. Díselo con cariño.' },
      ],
      back: {
        voy: ['Fiado. Me ha dado la mano con las dos manos.', 'Apuntado. Se ha ido dando las gracias hasta a la farola.'],
        mitad: ['Le he dado la mitad. Me ha preguntado si la otra mitad es una adivinanza.', 'Media bolsa. La ha mirado como se mira media pizza.'],
        habia: ['Ha tardado cuatro minutos en encontrar el dinero. Lo llevaba en el calcetín.', 'Al final sí tenía. En otro bolsillo, dice. Del mismo pantalón.'],
        nada: ['Dice que se lo piensa. No hay mucho que pensar, la verdad.', 'Se ha ido silbando. Muy mal, por cierto.'],
        dolido: ['Ha dicho «vale». Pero de esos «vale» que duran una semana.', 'Se ha ido sin despedirse. Y mira que siempre se despide dos veces.'],
        paga: ['{cliente} ha pagado los {n}. Los ha contado dos veces, para que quede claro.', 'Ya tengo los {n} de {cliente}. En monedas, pero están todos.'],
        nopaga: ['De {cliente} no sé nada. Bueno, sé que ahora va por la otra acera. Siguen siendo {n}.', '{cliente} tenía que pagar hoy los {n}. Me ha escrito un mensaje muy largo y sin ningún número.'],
      },
      solo: ['{cliente} quería fiado. Le he dicho que cuando cobre. Ha cobrado, ha venido y ha pagado. Casi me emociono.'],
    },

    moroso: {
      text: [
        'Acaba de pasar {cliente}, que nos debe {n}. Ha cruzado de acera, ha visto que daba igual y ha vuelto a cruzar. ¿Le digo algo?',
        'Tengo a {cliente} a tres metros. Nos debe {n}. Está mirando con mucho interés un escaparate cerrado.',
      ],
      opts: [
        { id: 'bien', label: 'Pídeselo con calma', say: 'Pídeselo con calma. Y con una sonrisa.' },
        { id: 'ya', label: 'Que pague ahora', say: 'Que pague ahora mismo.' },
        { id: 'deja', label: 'Déjalo estar', say: 'Déjalo. Ya vendrá.' },
      ],
      back: {
        paga: ['Ha pagado. Llevaba el billete en la mano todo el rato, el muy artista.', 'Cobrado. Me ha pedido un recibo y se lo he hecho en una servilleta.'],
        duro: ['Ha pagado hasta el último euro. Me ha dicho una palabra que voy a tener que buscar.', 'Cobrado. No creo que me felicite la Navidad.'],
        nolleva: ['Dice que el viernes. No ha dicho de qué mes.', 'Me ha enseñado los bolsillos. Había un botón y un recibo del gas.'],
        peor: ['No lleva nada y encima se ha ofendido. Ahora le debemos una disculpa, dice.'],
        gracias: ['Le he saludado como si nada. Le ha hecho tanta ilusión que ha tropezado.', 'Ni una palabra. Me ha mirado, me ha guiñado un ojo y se ha comido una farola.'],
      },
    },

    regateo: {
      text: [
        '{cliente} dice que a {p} el gramo es caro y que en la calle de abajo está a {q}. No hay calle de abajo. ¿Qué hago?',
        '{cliente} me pide un descuento «por ser quien es». Le he preguntado quién es y se ha ofendido.',
        '{cliente} quiere {g}, pero dice que a {p} el gramo se lo tiene que pensar. Lleva diez minutos pensándolo delante de mí.',
      ],
      opts: [
        { id: 'no', label: 'El precio es el precio', say: 'El precio es el precio. Hoy y mañana.' },
        { id: 'baja', label: 'Hazle una rebaja', say: 'Hazle una rebaja, pero que no se entere nadie.' },
        { id: 'regala', label: 'Échale un poco más', say: 'Mismo precio, pero échale un poco más.' },
      ],
      back: {
        paga: ['Ha resoplado, ha mirado al cielo y ha pagado.', 'Ha pagado. Dice que lo hace por mí. Qué detalle.'],
        seva: ['Se ha ido a la calle de abajo. A ver si la encuentra.', 'Se ha ido. Muy despacio, por si le llamaba. No le he llamado.'],
        baja: ['Se lo lleva. Va contando por ahí que me ha ganado regateando.', 'Rebajado. Me ha pedido que no se lo cuente a nadie. Lo ha dicho a gritos.'],
        regala: ['Le he echado un poco más. Me ha llamado artista.', 'Mismo precio y un pellizco de regalo. Se ha ido abrazando la bolsa.'],
      },
      solo: ['{cliente} ha empezado a regatear a las cinco. A las cinco y cuarto me ha comprado al precio de siempre y me ha dado las gracias.'],
    },

    agotado: {
      text: [
        '{cliente} viene a por {cepa} y no queda ni el olor. ¿Qué le doy?',
        'Se ha acabado la {cepa} y {cliente} me mira como si la hubiera escondido yo. ¿Qué le ofrezco?',
      ],
      opts: [], // Las pone core/live.js: lo que haya en el almacén
      last: { id: 'espera', label: 'Que venga otro día', say: 'Dile que vuelva cuando haya.' },
      give: { label: 'Dale {x}', say: 'Prueba con {x}.' },
      back: {
        ok: ['Ha probado la {x} y ha dicho «esta también». Viniendo de {cliente} es casi una declaración.', 'Se lleva {x}. Dice que se parece a la de siempre, pero con otro peinado.'],
        mal: ['Se ha llevado la {x} con la cara de quien pide sopa y le traen gazpacho.', 'Le he dado {x}. Dice que esa le da por ordenar cajones y él venía a tumbarse. O al revés, no me he enterado.'],
        espera: ['Dice que espera. Se ha sentado aquí al lado. Creo que no me ha entendido.', 'Volverá. Me ha hecho prometérselo con el meñique.'],
      },
      solo: ['No quedaba {cepa} y {cliente} venía a por ella. Le he dado una de la misma familia y ni se ha enterado. Bueno, sí. Le ha gustado más.'],
    },

    queja: {
      text: [
        '{cliente} dice que lo de ayer sabía a armario y quiere que le devuelva {n}. ¿Qué hago?',
        'Viene {cliente} con una bolsa abierta y cara de abogado. Que era mala, dice, y que quiere sus {n}. En la bolsa faltan dos gramos.',
      ],
      opts: [
        { id: 'paga', label: 'Devuélvele el dinero', say: 'Devuélveselo y pídele perdón.', cost: 'n' },
        { id: 'cambia', label: 'Dale otra bolsa', say: 'Dale otra y que la huela antes de irse.' },
        { id: 'no', label: 'Era buena y lo sabe', say: 'Era buena y lo sabe. Díselo mirándole a los ojos.' },
      ],
      back: {
        paga: ['Se ha quedado sin discurso. Traía tres folios.', 'Devuelto. Venía con ganas de pelea y se ha ido dándome recuerdos para mi madre.'],
        cambia: ['Se lleva otra. Esta la ha olido despacio, con los ojos cerrados, como en las películas.'],
        ofende: ['Se ha ido a contárselo a la gente. Con gestos.', 'Le he mirado a los ojos. Tenía razón. Ahora lo sabemos los dos.'],
        primo: ['Ha cogido el dinero y me ha comprado otra bolsa. De la misma.'],
        doble: ['Se ha ido con dos bolsas de la misma. Creo que me la ha jugado.'],
        risa: ['Se ha reído. Dice que tenía que intentarlo. Se lleva otra y la paga.', 'Me ha aguantado la mirada tres segundos. Luego ha sacado el dinero.'],
      },
      solo: ['{cliente} ha venido a quejarse de la bolsa de ayer. Le he pedido que me la enseñara y estaba vacía. Se ha llevado otra. Pagando.'],
    },

    dosuna: {
      text: [
        'Me queda una bolsa encima y la quieren {c1} y {c2}. Se están mirando. ¿Para quién?',
        '{c1} y {c2} han llegado a la vez y solo llevo una bolsa. Los dos dicen que han llegado antes.',
      ],
      opts: [],
      last: { id: 'mitad', label: 'Media para cada uno', say: 'Media para cada uno y todos amigos.' },
      give: { label: 'Para {x}', say: 'Para {x}. Y para {y}, buenas palabras.' },
      back: {
        ok: ['Para {x}. Le hacía falta de verdad: ha pagado de más y sin contar.', 'Se la ha llevado {x}. {y} dice que total, en casa todavía tiene.'],
        mal: ['Se la he dado a {x}, que tiene la casa llena. {y} se ha ido andando hacia atrás para que le viera la cara.'],
        mitad: ['Media para cada uno. Se han ido contentos. Contentos a medias.', 'La he partido. Han estado dos minutos midiendo quién llevaba más.'],
      },
    },

    cumple: {
      text: [
        'Hoy es el cumpleaños de {cliente}. Lleva puesta una corona de cartón. ¿Le regalo algo?',
        '{cliente} ha venido a decirme que hoy es su cumpleaños. Tres veces. Creo que es una indirecta.',
      ],
      opts: [
        { id: 'regala', label: 'Regálale un gramo', say: 'Regálale un gramo de parte de todos.' },
        { id: 'canta', label: 'Cántale y ya está', say: 'Cántale el cumpleaños feliz. Es gratis.' },
        { id: 'cobra', label: 'Cóbrale más, que hoy lleva', say: 'Hoy lleva dinero del regalo. Súbele el precio.' },
      ],
      back: {
        regala: ['Se ha emocionado. Me ha puesto la corona a mí.', 'Regalado. Me ha dado un trozo de tarta que llevaba en el bolsillo. En el bolsillo.'],
        canta: ['Le he cantado. Han aplaudido dos personas y un perro.', 'Le he cantado entero. En el «te deseamos todos» estaba yo solo.'],
        cobra: ['Ha pagado. Y ha dejado de sonreír justo después.'],
        fiesta: ['{cliente} ha vuelto con media fiesta. Han comprado todos. Hay uno vestido de pirata.', 'Ha venido la fiesta entera de {cliente} a darme las gracias. Y a comprar.'],
      },
      solo: ['Era el cumpleaños de {cliente} y le he regalado un gramo. Ha vuelto con cinco amigos. Mañana igual cumplo años yo.'],
    },

    nuevo: {
      text: ['Viene uno que dice que conoce a {cliente}. No le he visto en mi vida. {pista} ¿Le vendo?', 'Hay uno nuevo pidiéndome {g}. Dice que viene de parte de {cliente}. {pista} ¿Qué hago?'],
      pistas: {
        bien: [
          'Trae una barra de pan y se la está comiendo por la punta.',
          'Se ha presentado con nombre, dos apellidos y el turno que tiene en la fábrica.',
          'Ha saludado a la del kiosco por su nombre y ella le ha preguntado por la rodilla.',
          'Tiene más nervios que yo, y yo llevo aquí toda la tarde.',
          'Ha llegado en patinete y se ha caído al frenar.',
        ],
        mal: [
          'Lleva chándal y zapatos de vestir.',
          'Me ha pedido «marihuana, por favor». La palabra entera.',
          'Cuando habla mira a una furgoneta.',
          'Dice que es del barrio de toda la vida y me ha preguntado dónde está el bar.',
          'Le ha sonado el móvil, ha dicho «a sus órdenes» y ha colgado.',
        ],
      },
      opts: [
        { id: 'si', label: 'Véndele', say: 'Véndele. Me da buena espina.' },
        { id: 'pregunta', label: 'Pregúntale algo de {cliente}', say: 'Pregúntale algo que solo sepa quien le conoce de verdad.', once: true },
        { id: 'no', label: 'Hoy no tienes nada', say: 'Dile que hoy no tienes nada.' },
      ],
      back: {
        sabe: ['Le he preguntado por {cliente}. Sabe hasta lo que ronca. ¿Le vendo?', 'Dice que {cliente} le debe una cena desde agosto. Eso no se inventa. ¿Entonces?'],
        nosabe: ['Le he preguntado cómo es {cliente}. Ha dicho «normal». Le he preguntado qué hace. «Cosas normales». ¿Entonces?', 'Dice que {cliente} es alto y rubio. Bueno. ¿Qué hago?'],
        duda: ['Se ha puesto rojo y no ha dicho nada. Yo también me pondría rojo. ¿Qué hago?'],
        bien: ['Vendido. Se ha ido dando saltitos. Este vuelve.', 'Hecho. Me ha preguntado a qué hora abro mañana. Le he dicho que no soy una tienda.'],
        poli: ['Era policía. He salido por la tapia. La bolsa se ha quedado de su lado.', 'Llevaba la placa debajo del chándal. He corrido como no corría desde el colegio.'],
        lastima: ['Se ha ido con cara de pena. Me da que era de fiar.'],
        menosmal: ['Se ha ido hablando con el cuello de la chaqueta. Menos mal.', 'Le he dicho que no. Se ha montado en la furgoneta. Dentro había cinco más.'],
      },
      solo: ['Ha venido uno en chándal y zapatos de vestir preguntando por «el género». Le he mandado a la mercería.'],
    },

    billete: {
      text: ['{cliente} me paga con un billete de 50. {pista} ¿Lo cojo?', 'Me da {cliente} un billete de 50 para pagar {n}. {pista} ¿Qué hago?'],
      pistas: {
        bien: ['Tiene un número de teléfono apuntado y una mancha de café.', 'Está tan doblado que parece un barquito.', 'Le falta una esquinita, pero todo lo demás está.', 'Huele a cartera de señor mayor.'],
        mal: ['Está tieso como una tostada y huele a impresora.', 'El puente del dibujo tiene un ojo de más. Los he contado.', 'Destiñe. Tengo los dedos naranjas.', 'Pone «Cincuanta».'],
      },
      opts: [
        { id: 'si', label: 'Cógelo', say: 'Cógelo y dale el cambio.' },
        { id: 'no', label: 'Que pague con otro', say: 'Que te pague con otro.' },
      ],
      back: {
        bueno: ['Era bueno. El café también, por lo que huele.', 'Lo han pasado por la máquina del bar y ha pitado que sí.'],
        falso: ['En la panadería se han reído. Han llamado al de dentro para que se riera también.', 'Falso. Lo he puesto en la pared, de recuerdo. Es más bonito que los buenos.'],
        otro: ['Ha sacado otro. Dice que ese era de broma.', 'Tenía otro. Este no destiñe. Se ha guardado el primero para «una colección».'],
        monedas: ['Ha protestado, ha resoplado y me ha pagado en monedas. Hemos tardado un rato.'],
        seva: ['Dice que no lleva otro y que él no engaña a nadie. Se ha ido sin la bolsa.'],
      },
      solo: ['{cliente} me ha dado un billete de 50 que desteñía. Se lo he devuelto con una servilleta para que se limpiara.'],
    },

    trueque: {
      text: ['{cliente} no lleva dinero. A cambio de {g} me ofrece {cosa}. ¿Trato?', '{cliente} quiere pagarme {g} con {cosa}. ¿Lo cojo?'],
      // [cómo lo cuenta, cómo se llama luego, si vale algo, qué pasa con ello]
      cosas: [
        ['un jamón entero, con su pezuña y su pegatina', 'el jamón', 1, 'He vendido el jamón a la del bar por {m}. Me ha dado las gracias con lágrimas en los ojos.'],
        ['una bici con las dos ruedas iguales', 'la bici', 1, 'La bici se la ha quedado un repartidor por {m}. Se ha ido sin manos.'],
        ['un reloj de dar cuerda, parado, con un nombre suizo por detrás', 'el reloj', 1, 'El reloj era bueno. El de las antigüedades me ha dado {m} y luego me ha invitado a sentarme.'],
        ['doce paraguas', 'los paraguas', 1, 'Ha empezado a llover. He vendido los paraguas en nueve minutos. {m}.'],
        ['una cafetera de bar que pesa más que yo', 'la cafetera', 1, 'La cafetera funcionaba. {m}. Llevo cuatro cafés y te escribo muy deprisa.'],
        ['un reloj «Rolecs»', 'el reloj', 0, 'El «Rolecs» tiene dos agujas de las horas. Lo he regalado. Me lo han devuelto.'],
        ['un patinete sin batería, sin cargador y sin explicación', 'el patinete', 0, 'El patinete no lo quiere nadie. Lo estoy usando para sujetar la puerta.'],
        ['una guitarra con cinco cuerdas. Dice que la sexta es opcional', 'la guitarra', 0, 'He intentado vender la guitarra. He tocado un poco para enseñarla. Eso no ha ayudado.'],
        ['una tele de tubo que trae en brazos', 'la tele', 0, 'La tele sigue aquí. Un señor me ha dado dos euros por llevármela.'],
        ['dos entradas para un concierto. De ayer', 'las entradas', 0, 'Nadie quiere las entradas de ayer. Uno me ha preguntado si el concierto estuvo bien.'],
      ],
      opts: [
        { id: 'si', label: 'Trato hecho', say: 'Trato hecho. Tráelo.' },
        { id: 'no', label: 'Solo dinero', say: 'Aquí solo se paga con dinero.' },
      ],
      back: {
        hecho: ['Hecho. Ahora tengo las manos ocupadas. A ver a quién se lo coloco.', 'Trato cerrado. Lo tengo debajo de la chaqueta. Se nota bastante.'],
        llevaba: ['Al final sí llevaba dinero. Lo que me ofrecía se lo ha vuelto a llevar.'],
        seva: ['Se ha ido con {cosas} a cuestas. A media calle se ha parado a descansar.'],
      },
    },

    pena: {
      text: ['Tres de una peña quieren {g} de golpe. {pista} ¿Qué precio les hago?', 'Me piden {g} para una despedida de soltero. {pista} ¿A cuánto?'],
      pistas: {
        bien: ['Tienen un taxi esperando con el contador en marcha.', 'Uno ya ha sacado el dinero y todavía no he dicho el precio.', 'Van todos con la misma camiseta y mucha prisa.'],
        mal: ['Ya han preguntado en tres sitios. Lo llevan apuntado.', 'Uno está sacando la calculadora del móvil.', 'El que manda dice que su cuñado lo consigue más barato.'],
      },
      opts: [
        { id: 'sube', label: 'Un poco más caro', say: 'Súbeles un poco. Son muchos.' },
        { id: 'normal', label: 'El de siempre', say: 'El precio de siempre.' },
        { id: 'baja', label: 'Más barato por ser tantos', say: 'Hazles precio de grupo.' },
      ],
      back: {
        caro: ['Han pagado sin mirar. Uno me ha dado un gorro.', 'Vendido y más caro. Me han invitado a la despedida. Es en otra ciudad.'],
        normal: ['Vendido. Han hecho una foto de grupo y salgo yo en medio.', 'Todo bien. Me han llamado «jefe». A mí. Se lo voy a contar a mi madre.'],
        barato: ['Se lo han llevado todo. Creo que habrían pagado más, pero se han ido cantando.'],
        trato: ['La calculadora ha dicho que sí. Se lo han llevado todo.', 'Con ese precio han dejado de llamar al cuñado. Vendido.'],
        sevan: ['Se han ido a preguntar al cuarto sitio. Lo tenían apuntado.', 'Han llamado al cuñado. El cuñado existe.'],
      },
    },

    turistas: {
      text: ['Dos turistas me preguntan si vendo «recuerdos del barrio». {pista} ¿A cuánto?', 'Tengo a dos turistas señalando la bolsa y levantando dedos. {pista} ¿Qué precio les digo?'],
      pistas: {
        bien: ['Han pagado nueve euros por un café y siguen contentos.', 'Me han hecho una foto. Y luego otra a la farola.', 'Llevan un imán de nevera en cada bolsillo.'],
        mal: ['Llevan una guía abierta por la página de «timos habituales».', 'Uno tiene una calculadora en la mano y la otra también.', 'Han preguntado lo mismo a la del kiosco y están comparando.'],
      },
      opts: [
        { id: 'foto', label: 'Precio de turista', say: 'Precio de turista. Con una sonrisa.' },
        { id: 'aqui', label: 'Precio de aquí', say: 'Precio de aquí, como a todo el mundo.' },
        { id: 'nada', label: 'Mándalos a la catedral', say: 'Mándalos a la catedral.' },
      ],
      back: {
        foto: ['Han pagado el doble y me han dado propina. Querían también un abrazo.', 'Vendido a precio de turista. Se lo llevan envuelto en un mapa.'],
        timo: ['Han leído un párrafo en voz alta y se han ido. El párrafo hablaba de mí.', 'Han dicho que no con la cabeza a la vez. Ensayado.'],
        aqui: ['Hecho. Querían una foto conmigo. He salido de espaldas.', 'Vendido. Me han dicho «grasias» y yo les he dicho «thank you». Nos hemos entendido fatal.'],
        nada: ['Se han ido a la catedral. No hay catedral. Vuelven en una hora.'],
      },
    },

    familia: {
      text: {
        indica: [
          'Tres jubilados quieren algo «para dormir del tirón y no oír al de arriba». ¿Qué les doy?',
          'Dos enfermeras salen de guardia y quieren dormir hasta el jueves. ¿Qué les doy?',
          'Dos vecinos quieren algo «que los apague». Lo han dicho señalándose la cabeza. ¿Qué les doy?',
        ],
        sativa: [
          'Dos que pinchan hasta las ocho quieren algo que no los siente en una silla. ¿Qué les doy?',
          'Unos pintores quieren «ideas, pero de pie». ¿Qué les doy?',
          'Dos que van a una boda quieren aguantar hasta el baile. ¿Qué les doy?',
        ],
      },
      opts: [],
      give: { label: '{x}', say: 'Dales {x}.' },
      back: {
        ok_indica: ['Perfecto. Uno ha bostezado antes de pagar.', 'Se la han llevado. Mañana a estas horas siguen durmiendo.'],
        ok_sativa: ['Se la han llevado bailando. No había música.', 'Vendida. Ya se iban dándole ideas a una papelera.'],
        mal_indica: ['Me han escrito a las cuatro de la mañana. Con esa han ordenado el trastero. El suyo y el del vecino.'],
        mal_sativa: ['Con esa se han quedado fritos. De pie. La gente creía que eran estatuas y les ha echado monedas.'],
        tibio: ['Ni frío ni calor. Han dicho «bueno» y han pagado.'],
      },
      solo: ['Me han pedido algo para dormir y he acertado a la primera. El señor ha vuelto en zapatillas a darme las gracias.'],
    },

    lupa: {
      text: [
        'Un señor con una lupa me pregunta si la {cepa} es índica o sativa. Si acierto, compra {g}. ¿Qué le digo?',
        'Hay una mujer oliendo la {cepa} con los ojos cerrados. Dice que me compra {g} si le digo de qué familia es.',
      ],
      opts: [
        { id: 'indica', label: 'Índica', say: 'Índica.' },
        { id: 'sativa', label: 'Sativa', say: 'Sativa.' },
        { id: 'hibrida', label: 'Mitad y mitad', say: 'Híbrida. Mitad y mitad.' },
      ],
      back: {
        ok: ['Ha guardado la lupa y ha sacado la cartera. Me ha llamado colega. De profesión.', 'Has acertado. Me ha comprado las {g} y me ha dado la tarjeta. Pone «experto». Solo eso.'],
        mal: ['Ha dicho «ay, hij{o}» y se ha ido negando con la cabeza.', 'Ha apuntado algo en una libreta. No parecía bueno.'],
      },
      solo: ['Un señor con una lupa me ha examinado de {cepa}. He sacado un diez. Me ha comprado {g} y quería ponerme un sello.'],
    },

    enfrente: {
      text: ['Se ha puesto uno a vender enfrente. {pista} ¿Qué hago?', 'Tengo competencia en la otra acera. {pista} ¿Le digo algo?'],
      pistas: {
        bien: ['Mira el reloj cada dos minutos y pega un bote cada vez que pasa una moto.', 'Se ha puesto al sol en el peor sitio y ya se está arrepintiendo.', 'Lleva media hora y solo le ha preguntado la hora un señor.'],
        mal: ['Ha traído una mesa plegable y un termo.', 'Tiene un cartel con las ofertas. Plastificado.', 'Se ha puesto un toldo. Pequeño, pero es un toldo.'],
      },
      opts: [
        { id: 'deja', label: 'Déjale, ya se irá', say: 'Déjale. Se irá.' },
        { id: 'echa', label: 'Dile que ese sitio es tuyo', say: 'Dile que en esa acera ya hay alguien.' },
        { id: 'maton', label: 'Que vaya {maton} contigo', say: 'Espera, que va {maton}. Que no haga nada. Que esté.', need: 'maton' },
        { id: 'baja', label: 'Baja un poco los precios', say: 'Baja un poco los precios hasta que se canse.' },
      ],
      back: {
        solo: ['Se ha ido él solo. Se ha dejado el termo. Está bueno el caldo.', 'A la media hora ha recogido. Me ha dicho adiós con la mano.'],
        sigue: ['Ahí sigue. Ha puesto música. Es buena, eso es lo peor.', 'No se va. Ha sacado una segunda silla.'],
        fuera: ['Ha recogido y me ha pedido perdón. Y el nombre de un buen sitio para comer.', 'Se ha ido. Me ha regalado el cartel. Lo pone por detrás.'],
        maton: ['{maton} se ha puesto a su lado y no ha dicho nada. Se ha ido en once segundos. Los he contado.', '{maton} le ha ayudado a plegar la mesa. Muy amable. Demasiado.'],
        mal: ['Dice que la acera es de todos. Ha llamado al ayuntamiento para confirmarlo.', 'Me ha dicho que no. Con argumentos. No venía preparad{o} para argumentos.'],
        guerra: ['He bajado los precios. Él también. Yo otra vez. Ahora me está comprando a mí.', 'Los he bajado y se le ha vaciado la acera. Ha acabado preguntándome a cuánto.'],
      },
      solo: ['Se había puesto uno a vender enfrente. Le he contado lo de la patrulla de las seis. No hay patrulla a las seis. Ya no está.'],
    },

    // =======================================================================
    // LOS CHAVALES: LA CALLE
    // =======================================================================
    coche: {
      text: ['Hay un coche parado enfrente con dos dentro. {pista} ¿Me voy?', 'Lleva un coche diez minutos aquí con el motor en marcha. {pista} ¿Qué hago?'],
      pistas: {
        bien: ['Discuten por un mapa. Ella lleva razón, se ve desde aquí.', 'Se están besando. Llevan así desde que he llegado.', 'El de atrás está intentando sacar un sofá por la ventanilla.'],
        mal: ['Miran los dos al frente y ninguno ha tocado la radio.', 'Se están comiendo un bocadillo sin mirarlo.', 'Los dos llevan gafas de sol y ya no queda sol.'],
      },
      opts: [
        { id: 'vete', label: 'Vete a {otro}', say: 'Recoge y vete a {otro}. Andando, sin correr.' },
        { id: 'para', label: 'Guárdalo todo y espera', say: 'Guárdalo todo y espera a que se vayan.' },
        { id: 'sigue', label: 'Sigue como si nada', say: 'Tú a lo tuyo. No los mires.' },
      ],
      back: {
        librado: ['Me he ido por detrás. A los cinco minutos estaban preguntando por mi silla.', 'Ya estoy lejos. Han bajado del coche y han registrado a una papelera.'],
        lejos: ['Me he ido. Era una pareja perdida. Ahora el que está perdido soy yo.', 'Ya estoy en {otro}. Los del coche me han seguido. Para preguntarme por el museo.'],
        esperado: ['Han dado una vuelta, me han mirado y yo estaba leyendo un folleto de dentistas. Se han ido.', 'Guardado. Me han registrado hasta los calcetines. Solo había pies.'],
        rato: ['Media hora mirando cómo discutían por un mapa. Al final iban bien.'],
        nada: ['Tenías razón. Se han ido dándose la mano.', 'Nada. Me han preguntado por una gasolinera y les he dicho una que me he inventado.'],
        pillado: ['Han bajado. He tirado la bolsa a una papelera y he saludado. La papelera también la han mirado.', 'Venían a por mí. He soltado la bolsa y he corrido. Las dos cosas a la vez, muy bien coordinadas.'],
        suerte: ['Me han mirado, los he mirado y he bostezado yo primero. Se han ido. No sé cómo sigo de pie.'],
      },
      solo: ['Había un coche parado con dos mirando al frente. He recogido despacio y me he ido a tomar un café. Al volver ya no estaban. El café, malísimo.'],
    },

    adonde: {
      text: ['{pista} ¿A dónde voy?'],
      pistas: {
        bien: [
          'Han abierto una zanja justo donde me pongo. He vendido dos desde dentro.',
          'Hay una boda y no llevo corbata. Me han tirado arroz.',
          'Están podando los árboles. Me han podado un poco a mí.',
          'Se ha puesto a ensayar una charanga a un metro. Llevo un cuarto de hora gritando precios.',
          'Hoy aquí hay más palomas que gente. Y las palomas no pagan.',
        ],
      },
      opts: [],
      give: { label: 'Vete a {x}', say: 'Vete a {x}.' },
      last: { id: 'queda', label: 'Quédate donde estás', say: 'Quédate, que se pasa.' },
      back: {
        lleno: ['Esto está lleno. Me faltan manos.', 'Aquí no cabe un alfiler. He vendido a uno sin verle la cara.'],
        poli: ['He llegado a la vez que una patrulla. Me he ido a la vez también.', 'Aquí hay patrulla. Me he comprado un helado para disimular. Hace un frío que pela.'],
        normal: ['Ya estoy. Mejor que antes. Tampoco era difícil.', 'Aquí estoy. De momento, un señor, su perro y yo.'],
        queda: ['Me he quedado. Se ha pasado, sí. Dos horas después.', 'Sigo aquí. He hecho amistad con uno de la obra. No compra, pero hace compañía.'],
      },
    },

    ambiente: {
      text: ['Me dicen que en {sitio2} hay {ambiente}. ¿Me voy para allá?', 'Un cliente jura que en {sitio2} hay {ambiente} y que está hasta arriba. ¿Voy?'],
      opts: [
        { id: 'si', label: 'Vete ya', say: 'Vete ya, antes de que se acabe.' },
        { id: 'no', label: 'Quédate donde estás', say: 'Quédate donde estás.' },
      ],
      back: {
        lleno: ['Era verdad. Me los quitan de las manos.', 'No cabe un alfiler. Hay uno vendiendo globos que me ha pedido trabajo.'],
        vacio: ['Aquí no hay nada. Un señor con un globo. El globo es suyo, ya le he preguntado.', 'Me la han colado. He vendido dos por el camino, eso sí.'],
        oido: ['Pues desde aquí se oye la música. Solo digo eso.', 'Acaba de pasar gente que venía de allí. Mucha. Contenta.'],
        mejor: ['Mejor. Ha vuelto uno de allí con cara de haber ido para nada.'],
      },
    },

    tele: {
      text: ['Una periodista me pregunta si el barrio ha cambiado. Trae micrófono y todo. ¿Qué le digo?', 'Hay una cámara de la tele haciendo entrevistas y me han elegido a mí. ¿Qué digo?'],
      opts: [
        { id: 'bache', label: 'Háblale del bache', say: 'Háblale del bache. Solo del bache.' },
        { id: 'madre', label: 'Saluda a tu madre', say: 'Saluda a tu madre y vuelve al trabajo.' },
        { id: 'vete', label: 'Nada, vete de ahí', say: 'Nada. Vete de ahí ahora mismo.' },
      ],
      back: {
        bache: ['He hablado cuatro minutos del bache. Mañana vienen a taparlo. Soy una figura.', 'Ha salido el bache en primer plano. La gente me para por la calle para darme las gracias.'],
        madre: ['Me ha visto mi madre. Y toda la escalera. Dice que tengo que comer más.'],
        visto: ['Me ha visto mi madre. También me ha visto un policía. Dice que doy muy bien en cámara.'],
        vete: ['Me he ido. Han entrevistado a la farola, casi.'],
      },
    },

    compra: {
      text: ['Una señora me pide que le suba la compra. Es un cuarto sin ascensor y lleva garbanzos como para un año. ¿Subo?', 'Doña Paquita me ha puesto dos bolsas en la mano sin preguntar. Vive en un cuarto. Sin ascensor.'],
      opts: [
        { id: 'si', label: 'Súbesela', say: 'Súbesela, anda.' },
        { id: 'cobra', label: 'Súbesela por 5 €', say: 'Súbesela, pero cóbrale 5 €.' },
        { id: 'no', label: 'Que estás trabajando', say: 'Dile que estás trabajando.' },
      ],
      back: {
        patrulla: ['Arriba. Me ha dado un caldo y me ha dicho a qué hora pasa la patrulla. Lo tiene apuntado en el calendario de la cocina.', 'Subida. La señora lo ve todo desde la ventana. Me ha contado los horarios de la policía. Y los de la del segundo.'],
        caldo: ['Arriba. Me ha dado un caldo y ha dicho a voces por la escalera que somos muy buena gente.'],
        cobra: ['Me ha pagado en monedas de diez. Las ha contado ella. Dos veces. Desde el cuarto.'],
        no: ['Ha dicho «ya» y ha mirado a las ventanas. Había gente en las ventanas.'],
      },
      solo: ['Le he subido la compra a una señora. Cuarto sin ascensor. Me ha dado dos croquetas y el horario de la patrulla.'],
    },

    perro: {
      text: ['Un perro lleva un rato mirándome fijamente. {pista} ¿Qué hago?', 'Tengo un perro sentado delante. No parpadea. {pista} ¿Me voy?'],
      pistas: {
        bien: ['Lleva un jersey de cuello alto.', 'Le falta un trozo de oreja y tiene una croqueta en la boca.', 'No para de mirar el bocadillo del de al lado.'],
        mal: ['Lleva un arnés con letras.', 'Al otro lado de la correa hay un señor muy serio con botas.', 'Se ha sentado al oler mi mochila y ha mirado a su dueño.'],
      },
      opts: [
        { id: 'come', label: 'Dale algo de comer', say: 'Dale algo de comer y hazte su amig{o}.' },
        { id: 'vete', label: 'Vete despacio', say: 'Vete. Despacio y sin mirarle.' },
        { id: 'nada', label: 'Sigue a lo tuyo', say: 'No le hagas caso.' },
      ],
      back: {
        socio: ['Ahora es mi socio. La gente se para a tocarle y luego me compra.', 'Se ha comido medio bocadillo y se ha quedado. Atrae más gente que yo.'],
        huele: ['Me ha olido la mochila y se ha sentado muy recto. El dueño ha sonreído. He tenido que dejarla allí.'],
        ladra: ['Se lo ha comido. Luego se ha sentado a mi lado y ha ladrado. Hacia mí. He soltado la bolsa.', 'Le ha gustado. Lo siguiente que ha olido ha sido mi mochila. He tenido que dejarla allí.'],
        librado: ['Me he ido despacio. El perro ha suspirado.', 'Me he ido andando hacia atrás. El señor de las botas me ha dado las buenas tardes.'],
        sigue: ['Me he ido y me ha seguido. Creo que le gusto.'],
        pie: ['Se ha dormido encima de mi pie. Hace un rato que no lo siento.'],
      },
    },

    bici: {
      text: ['Me venden una bici por {n}. Es clavada a la de {cliente}. Tiene hasta la misma pegatina. ¿La compro?', 'Uno con prisa vende una bici por {n}. Juraría que es la de {cliente}. ¿Qué hago?'],
      opts: [
        { id: 'devuelve', label: 'Cómprala y devuélvesela', say: 'Cómprala y se la llevas a {cliente}.', cost: 'n' },
        { id: 'mia', label: 'Cómprala para ti', say: 'Cómprala y te la quedas.', cost: 'n' },
        { id: 'nada', label: 'Ni la toques', say: 'Ni la toques.' },
      ],
      back: {
        devuelve: ['Se la he llevado. A {cliente} se le han saltado las lágrimas. La bici le da igual, lo que quería era el timbre.', 'Era la suya. {cliente} me ha dado un abrazo y luego ha abrazado a la bici. Más rato.'],
        mia: ['Comprada. Voy como un rayo. El freno de atrás es decorativo.'],
        vista: ['{cliente} me ha visto con su bici. Ha sido una conversación muy corta. Ahora voy andando.'],
        nada: ['Se ha ido pedaleando. Muy mal. Se notaba que no era suya.'],
      },
    },

    cartera: {
      text: ['Me he encontrado una cartera. Dentro hay {n}, un carné de la biblioteca y la foto de un gato. ¿Qué hago?', 'Alguien ha perdido la cartera aquí mismo. Hay {n}, un papel que pone «comprar pan» y la foto de un gato. ¿Qué hago con ella?'],
      opts: [
        { id: 'busca', label: 'Busca a quien la perdió', say: 'Busca a quien la ha perdido.' },
        { id: 'bar', label: 'Déjala en el bar', say: 'Déjala en el bar, que allí pregunta todo el mundo.' },
        { id: 'queda', label: 'Quédate el dinero', say: 'Quédate el dinero y deja la cartera donde estaba.' },
      ],
      back: {
        amigo: ['Era de {nuevo}. Le ha hecho tanta ilusión que quiere comprarnos a nosotros. Y me ha enseñado más fotos del gato.'],
        respeto: ['Era de la panadera. Me ha dado un beso, una barra de pan y se lo está contando a toda la cola.'],
        bar: ['Dejada en el bar. A la media hora había pasado a por ella media calle. El dueño también.'],
        queda: ['Guardado. El gato de la foto me mira mal.'],
        cano: ['El gato era del agente Cano. Lo pone por detrás de la foto. Está preguntando por la calle.'],
      },
    },

    vecina: {
      text: ['La del primero dice que o hablo más bajo o llama. No ha dicho a quién, pero tiene el teléfono en la mano. ¿Qué hago?', 'Se ha asomado la del primero. Dice que con mis clientes no se oye la novela.'],
      opts: [
        { id: 'dulce', label: 'Súbele unos pasteles', say: 'Súbele unos pasteles de mi parte.', cost: 'n' },
        { id: 'perdon', label: 'Pídele perdón', say: 'Pídele perdón y habla bajito.' },
        { id: 'llame', label: 'Que llame a quien quiera', say: 'Que llame a quien quiera.' },
      ],
      back: {
        dulce: ['Eran de crema. Dice que ella no ha visto nada desde 1987.', 'Se los ha comido delante de mí. Los seis. Ahora vigila ella y avisa tosiendo.'],
        perdon: ['Me ha perdonado. Y me ha dado una lista de más cosas por las que pedir perdón.', 'Perdonad{o}. Me ha contado la novela entera para que me hiciera cargo.'],
        policia: ['Ha llamado. A su hermana. Y la hermana, a la policía.'],
        hermana: ['Ha llamado a su hermana. Llevan dos horas. De mí no han hablado.'],
      },
    },

    ligue: {
      text: ['He conocido a alguien en la parada del bus. Se ha reído de un chiste mío. De uno malo. ¿Puedo salir antes?', 'Me han invitado a un café. A mí. Alguien que huele muy bien. ¿Puedo irme un rato?'],
      opts: [
        { id: 'si', label: 'Vete, pero vuelve', say: 'Vete. Pero vuelve.' },
        { id: 'trae', label: 'Que venga contigo', say: 'Que venga contigo y así ve cómo trabajas.' },
        { id: 'no', label: 'Primero se vende', say: 'Primero se vende y luego se quiere.' },
      ],
      back: {
        vuelve: ['Ya estoy. Ha ido bien. Me ha preguntado en qué trabajo y he dicho «cara al público».', 'De vuelta y a la hora. Hemos quedado el jueves. Vende tú el jueves.'],
        tarda: ['Me voy. Luego te cuento. O mañana. No me esperes para cenar.'],
        dia: ['Ya estoy aquí. ¿Qué día es?'],
        vende: ['Ha vendido más que yo. Estoy enamorad{o} y sin trabajo.', 'Ha venido. Se le da de miedo. Me ha dicho que cobramos poco.'],
        interesante: ['Ha dicho que mi trabajo es «interesante» y que ya me llamará. No tiene mi número.'],
        no: ['Vale. Se ha subido al bus. Dicen que en el bus se liga mucho.', 'Pues nada. Le he dicho que otro día. Ha dicho «claro». Ya sabes cómo se dice «claro».'],
      },
    },

    lluvia: {
      text: ['Se ha puesto a llover y llevo zapatillas de tela. ¿Qué hago?', 'Cae agua como si la regalaran. Ya no distingo a los clientes de los charcos. ¿Me quedo?'],
      opts: [
        { id: 'bar', label: 'Métete en el bar', say: 'Métete en el bar y vende desde la barra.', cost: 'k' },
        { id: 'paraguas', label: 'Compra un paraguas', say: 'Compra un paraguas.', cost: 'n' },
        { id: 'aguanta', label: 'Aguanta, que escampa', say: 'Aguanta, que eso son cuatro gotas.' },
      ],
      back: {
        bar: ['En el bar. He vendido dos bolsas sin levantarme. La gente también se moja.', 'Estoy en la barra. Me han preguntado si soy el nuevo camarero. Ya llevo tres cañas servidas.'],
        paraguas: ['Comprado. Es de señora, con flores. Me queda bien.'],
        negocio: ['He vendido el paraguas por {m}. ¿Compro más?', 'Me han dado {m} por el paraguas. En plena calle. Me he mojado, pero con dignidad.'],
        aguanta: ['Cuatro gotas, sí. Las cuatro me han dado a mí.', 'He estornudado encima de un cliente. Se ha llevado la bolsa igual.'],
      },
    },

    hambre: {
      text: ['Llevo seis horas con un chicle. El mismo. ¿Cojo {n} para comer algo?', 'Me rugen las tripas y los clientes se apartan. ¿Puedo coger {n} y comer?'],
      opts: [
        { id: 'si', label: 'Come, anda', say: 'Come, anda. Y siéntate para comer.', cost: 'n' },
        { id: 'luego', label: 'Cuando acabes', say: 'Cuando acabes.' },
      ],
      back: {
        si: ['Menú del día. Con postre. Soy otra persona.', 'He comido de cuchara. Podría abrazar a alguien.'],
        luego: ['Vale. El chicle ha dejado de saber en mayo.', 'Vale. Le he comprado las patatas a un cliente. Mitad de precio, porque ya las había empezado.'],
      },
    },

    apuesta: {
      text: ['Uno dice que mete una canasta desde la otra acera. Se juega {n}. {pista} ¿Acepto?'],
      pistas: {
        bien: ['Bota la pelota con las dos manos.', 'Ha tirado para calentar y ha dado a un autobús.', 'Lleva las gafas de ver en el bolsillo.'],
        mal: ['Bota la pelota sin mirarla.', 'Mide dos metros y pico. El pico también mide.', 'Los de la cancha se han callado todos a la vez.'],
      },
      opts: [
        { id: 'si', label: 'Acepta', say: 'Acepta. Que lance.' },
        { id: 'ojos', label: 'Con los ojos cerrados, sí', say: 'Vale, pero con los ojos cerrados.' },
        { id: 'no', label: 'Pasa', say: 'Pasa. Tú a vender.' },
      ],
      back: {
        gana: ['Ha dado en un balcón. {n} para casa y una maceta menos en el barrio.', 'Ha fallado por una calle. {n}.'],
        pierde: ['Ha entrado limpia. Ni ha tocado el aro. {n} menos y un autógrafo.', 'Ha metido la canasta sin mirar. Mientras me hablaba.'],
        ojosno: ['Dice que con los ojos cerrados no juega. Tonto no es.', 'Con los ojos cerrados no quiere. Se ha ido a buscar a otro con menos ideas.'],
        no: ['He pasado. La ha metido. Luego otra. Luego una de espaldas.', 'He pasado. Ha tirado igual y ha roto un cristal. Me he ido silbando.'],
      },
    },

    video: {
      text: ['Una chica se está grabando y salgo yo detrás. La siguen doscientas mil personas. He saludado. ¿Qué hago?', 'Hay uno grabando un baile y llevo un rato en el fondo del vídeo. Vendiendo.'],
      opts: [
        { id: 'borra', label: 'Pídele que lo borre', say: 'Pídele que lo borre. Con educación.' },
        { id: 'vete', label: 'Sal del plano ya', say: 'Sal del plano ahora mismo.' },
        { id: 'saluda', label: 'Pues saluda otra vez', say: 'Pues saluda otra vez, ya que estás.' },
      ],
      back: {
        borra: ['Lo ha borrado. A cambio la sigo. Hace vídeos de bizcochos.', 'Borrado. Me ha pedido que le sujetara el móvil para el siguiente.'],
        deja: ['Dice que el plano es buenísimo y que lo deja. Salgo guap{o}, eso sí.'],
        vete: ['Me he apartado. Ahora sale una papelera. El vídeo ha mejorado.'],
        famoso: ['Soy un gif. Me lo ha mandado mi prima.', 'Han venido dos a hacerse una foto conmigo. Y un coche de policía muy despacio.'],
      },
    },

    borracho: {
      text: ['Uno que sale del bar me abraza cada dos minutos. Dice que soy su sobrino. Me espanta a la gente. ¿Qué hago?', 'Tengo a un señor cantándome al oído. Ha salido del bar y no encuentra su calle. Vive en esta.'],
      opts: [
        { id: 'casa', label: 'Acompáñale a casa', say: 'Acompáñale a casa.' },
        { id: 'sigue', label: 'Síguele la corriente', say: 'Síguele la corriente.' },
        { id: 'maton', label: 'Que lo lleve {maton}', say: 'Va {maton} a llevarle. Con cuidado.', need: 'maton' },
      ],
      back: {
        casa: ['En casa. Su mujer me ha dado las gracias y un táper. Dice que me parezco mucho a su sobrino.', 'Le he dejado en el portal. Me ha presentado a los buzones.'],
        cuenta: ['Me ha contado quién pasa por aquí y a qué hora. Todo. Policía incluida. Y me ha dado {n} por mi cumpleaños.'],
        canta: ['Ahora canta. Se ha sumado otro. Tienen un repertorio larguísimo.'],
        maton: ['{maton} se lo ha llevado en brazos. Iban cantando los dos.'],
      },
      solo: ['Un señor del bar me ha confundido con su sobrino. Le he llevado a casa. Su mujer me ha dado un táper y ha dicho que he crecido mucho.'],
    },

    ex: {
      text: ['Acaba de aparecer mi ex. Con alguien más alto que yo. ¿Qué hago?', 'Viene mi ex por la acera. De la mano de alguien. Se están riendo. Dime algo.'],
      opts: [
        { id: 'vete', label: 'Cámbiate de calle', say: 'Cámbiate de calle. Ya.' },
        { id: 'sonrie', label: 'Quédate y sonríe', say: 'Quédate y sonríe. Hombros atrás.' },
        { id: 'vende', label: 'Véndeles algo', say: 'Véndeles algo.' },
      ],
      back: {
        vete: ['Gracias. Ya estoy en {otro}. Aquí no viene, lo tengo estudiado.'],
        huye: ['Me he ido, pero me han visto irme. Ahora soy quien se va.'],
        sonrie: ['He sonreído. Me duele la cara, pero he ganado.'],
        raro: ['He sonreído tanto que me han preguntado si estaba bien.'],
        vende: ['Les he vendido a los dos. Al alto, más caro.'],
        cae: ['Se me ha caído la bolsa, el cambio y la dignidad. En ese orden.'],
      },
    },

    kiosco: {
      text: ['La del kiosco dice que le tapo las revistas. Quiere que compre algo cada día o que me corra dos metros. ¿Qué hago?'],
      opts: [
        { id: 'compra', label: 'Cómprale algo', say: 'Cómprale algo y quedas bien.', cost: 'n' },
        { id: 'corre', label: 'Córrete dos metros', say: 'Córrete dos metros y listo.' },
        { id: 'nada', label: 'Se ven igual', say: 'Dile que las revistas se ven igual.' },
      ],
      back: {
        compra: ['Una revista de pesca. Dice que si ve algo raro, tose. Ya ha tosido una vez, pero era tos.', 'Me he llevado un crucigrama. Ahora nos avisa si pasa alguien con botas.'],
        corre: ['Dos metros exactos. Los ha medido ella.'],
        nada: ['Ha puesto un cartel con una flecha. La flecha me señala a mí.'],
      },
    },

    domino: {
      text: ['Cuatro jubilados me han guardado sitio para el dominó. Juegan por garbanzos. ¿Echo una?', 'Me llaman los del dominó. Les falta uno y dicen que tengo cara de saber contar.'],
      opts: [
        { id: 'si', label: 'Echa una', say: 'Echa una y pon la oreja.' },
        { id: 'no', label: 'Luego, al cerrar', say: 'Luego, cuando cierres.' },
      ],
      back: {
        patrulla: ['He perdido ocho garbanzos. Pero me han dicho a qué hora pasa la patrulla. Lo saben todo menos cuándo parar.', 'He ganado. Se han enfadado, han barajado y me han contado los horarios de la policía. En ese orden.'],
        amigo: ['He perdido, pero uno de ellos tiene un sobrino. {nuevo}. Ya nos conoce.'],
        nada: ['Tres partidas. Me deben un kilo de garbanzos.'],
        no: ['Han sentado a otro en mi sitio. Hace trampas. Ellos también.'],
      },
    },

    mochila: {
      text: ['Se han dejado una mochila en el banco. Pesa. {pista} ¿Qué hago?'],
      pistas: {
        tictac: ['Hace tictac.', 'Suena por dentro. Tic. Tac. Muy puntual.'],
        mueve: ['Se mueve un poco. Y me ha bufado.', 'Hay algo dentro que ronronea.'],
        nombre: ['Lleva una etiqueta: «Si la encuentras, soy Manolo, del bar».', 'Tiene bordado el nombre del bar de la esquina.'],
      },
      opts: [
        { id: 'abre', label: 'Ábrela', say: 'Ábrela.' },
        { id: 'bar', label: 'Llévala al bar', say: 'Llévala al bar.' },
        { id: 'deja', label: 'No la toques', say: 'No la toques.' },
      ],
      back: {
        reloj: ['Un despertador, seis calcetines y un bocadillo. Del martes, el bocadillo.'],
        corre: ['Ha venido un señor corriendo a por ella. Ha sonado un despertador dentro. Ha dado las gracias y se ha ido andando.'],
        gato: ['Era un gato. Está enfadado con todo el mundo menos conmigo. Me lo llevo al local. Se llama {gato}.'],
        gatofuera: ['Era un gato. Se ha bebido un vaso de leche y se ha ido sin mirar a nadie.'],
        gatosolo: ['Ha salido un gato de dentro, se ha estirado y ha parado un taxi. Bueno, el taxi ha frenado.'],
        manolo: ['Era de Manolo. Dentro llevaba la recaudación. Nos invita a café hasta el verano.', 'En el bar me han aplaudido. Manolo ha llorado. Yo un poco también.'],
        manolomal: ['He abierto la mochila y justo ha llegado Manolo. Se lo he explicado. Tres veces.'],
        tarde: ['No la he tocado. Ha llegado Manolo y dice que la próxima vez avise, que llevaba dos horas buscándola.'],
        barraro: ['En el bar me han hecho dejarla en la puerta. Se han salido todos a mirarla.'],
      },
    },

    cartel: {
      text: ['¿Puedo poner un cartel? Pequeñito. Solo pone «No soy yo».', 'He hecho un cartel. Pone «Aquí no se vende nada». Creo que ayuda. ¿Lo cuelgo?'],
      opts: [
        { id: 'vuelvo', label: 'Pon «Vuelvo en 5 minutos»', say: 'Mejor uno que ponga «Vuelvo en 5 minutos».' },
        { id: 'no', label: 'Nada de carteles', say: 'Nada de carteles.' },
        { id: 'vale', label: 'Cuélgalo', say: 'Venga, cuélgalo.' },
      ],
      back: {
        vuelvo: ['Funciona. Hay gente haciendo cola para cuando vuelva. Estoy aquí.'],
        no: ['Vale. Era bonito. Tenía cenefa.'],
        vale: ['Colgado. Han venido dos policías y se lo han leído el uno al otro.'],
      },
    },

    resena: {
      text: ['Un cliente quiere dejarme una reseña. Cinco estrellas, con foto de la calle y todo. ¿Le digo que sí?'],
      opts: [
        { id: 'boca', label: 'Que lo cuente de viva voz', say: 'Mejor que se lo cuente a sus amigos. Hablando.' },
        { id: 'no', label: 'Ni se le ocurra', say: 'Ni se le ocurra.' },
        { id: 'si', label: 'Cinco son cinco', say: 'Cinco estrellas son cinco estrellas.' },
      ],
      back: {
        amigo: ['Se lo ha contado a {nuevo}, que ya me ha pedido la hora. Pues sí que funciona lo de hablar.'],
        boca: ['Dice que lo va contando. De momento se lo ha contado a su perro.'],
        no: ['Se ha guardado las estrellas. Con lo bien que me venían.'],
        si: ['Ya está puesta: «Trato inmejorable, volveremos». Debajo ha contestado la policía con un pulgar.'],
      },
    },

    musico: {
      text: ['Se ha puesto un músico a mi lado. Solo sabe una canción. {pista} ¿Qué hago?'],
      pistas: {
        bien: ['La gente se para a oírle y, ya que está, me compra.', 'Hace corro. Y en el corro hay clientes.'],
        mal: ['La gente cruza de acera al oírla. Yo también cruzaría.', 'Va por la vuelta catorce. Hay ventanas cerrándose.'],
      },
      opts: [
        { id: 'sigue', label: 'Dale {n} y que siga', say: 'Dale {n} y que siga.', cost: 'n' },
        { id: 'fuera', label: 'Dale {k} y que se vaya', say: 'Dale {k} y que se vaya a otra parte.', cost: 'k' },
        { id: 'nada', label: 'Ponte tapones', say: 'Ponte tapones y sigue.' },
      ],
      back: {
        corro: ['Ha tocado con más ganas. Hay corro doble. Uno me ha pedido una canción a mí.'],
        peor: ['Le ha hecho ilusión y ahora la canta más alto. Se ha ido hasta el perro del kiosco.'],
        pena: ['Se ha ido. Y con él la gente. Ahora se oye el semáforo.'],
        paz: ['Se ha ido a tocar a otra calle. Me han dado las gracias desde un balcón.'],
        nada: ['Con tapones no le oigo a él. A los clientes tampoco.'],
      },
    },

    // =======================================================================
    // LOS JARDINEROS
    // =======================================================================
    agua: {
      text: ['La {cepa} de {cuarto} tiene las hojas mirando al suelo. {pista} ¿Le doy agua o la dejo en paz?', 'No me gusta la cara de la {cepa} de {cuarto}. Está mustia. {pista} ¿Agua sí o agua no?'],
      pistas: {
        bien: ['La maceta no pesa nada.', 'La tierra se ha separado del borde.', 'Meto el dedo y sale limpio.'],
        mal: ['La maceta pesa una barbaridad.', 'La tierra brilla.', 'Meto el dedo y sale con barro.'],
      },
      opts: [
        { id: 'agua', label: 'Dale agua', say: 'Dale agua.' },
        { id: 'seca', label: 'Déjala que se seque', say: 'Déjala que se seque un poco.' },
        { id: 'habla', label: 'Háblale', say: 'Háblale un rato.' },
      ],
      back: {
        bebe: ['Se la ha bebido de un trago. Ya está mirando para arriba.', 'Tenía sed. Hasta ha hecho ruido.'],
        charco: ['Ahora tiene un charco. Le he puesto un patito de goma para disimular.'],
        seca: ['Tenías razón. Se ha secado y ha levantado la cabeza. Con orgullo.'],
        peor: ['Sigue igual, pero ahora me mira.'],
        habla: ['Le he contado mi vida. Se le ha caído una hoja.'],
      },
      solo: ['La {cepa} de {cuarto} estaba mustia. Le he tocado la tierra, le he dado lo suyo y ya está mirando para arriba.'],
    },

    musica: {
      text: ['He leído que con música crecen más. ¿Qué le pongo a la {cepa}?', 'Me han dejado un altavoz para las plantas. ¿Qué le pongo a la {cepa}?'],
      opts: [
        { id: 'indica', label: 'Algo tranquilo', say: 'Algo tranquilo. Que se relaje.' },
        { id: 'sativa', label: 'Algo para bailar', say: 'Algo para bailar.' },
        { id: 'hibrida', label: 'Un poco de cada', say: 'Un poco de cada, por turnos.' },
      ],
      back: {
        ok: ['Se está inclinando hacia el altavoz. Yo también.', 'Le encanta. Le he puesto lo mismo dos veces y a la segunda se sabía la letra.'],
        mal: ['Ni se ha movido. El que ha subido es el vecino, a preguntar quién canta.', 'No es su estilo. Ha girado una hoja y me ha dado la espalda.'],
      },
    },

    olor: {
      text: ['El del segundo dice que huele «a campo». Lo ha dicho haciendo comillas con los dedos. ¿Qué le digo?', 'Me ha parado el del segundo en la escalera. Que qué cocino, que sube un olor muy raro.'],
      opts: [
        { id: 'filtro', label: 'Pon un filtro nuevo', say: 'Pon un filtro nuevo hoy mismo.', cost: 'n' },
        { id: 'romero', label: 'Reparte romero por la escalera', say: 'Compra romero y repártelo por la escalera.', cost: 'k' },
        { id: 'tomates', label: 'Que son tomateras', say: 'Dile que son tomateras.' },
      ],
      back: {
        filtro: ['Ya no huele a nada. El perro del segundo se ha quedado triste.', 'Filtro puesto. Ahora el que huele soy yo.'],
        romero: ['La escalera huele a cordero. El del segundo ha bajado con pan.'],
        lio: ['He puesto romero. Ahora dice que huele a campo con romero.'],
        tomates: ['Se lo ha creído. Quiere dos kilos para el jueves. Necesito dos kilos de tomates.'],
        pueblo: ['Dice que él es de pueblo y que sabe muy bien a qué huelen los tomates.'],
      },
    },

    semilla: {
      text: ['He encontrado una semilla en un abrigo de mi padre. El abrigo es de 1982. ¿La planto?', 'Se ha caído una semilla de detrás de un cajón. Es rara. Tiene rayas. ¿Qué hago con ella?'],
      opts: [
        { id: 'planta', label: 'Plántala, a ver', say: 'Plántala, a ver qué sale.' },
        { id: 'guarda', label: 'Guárdala', say: 'Guárdala con las demás.' },
        { id: 'tira', label: 'Tírala', say: 'Tírala. A saber.' },
      ],
      back: {
        voy: ['Plantada en un vaso de yogur. Le he puesto nombre. Ya te diré.'],
        sale: ['¿Te acuerdas de la semilla rara? Es {cepa2}. Y de una planta he sacado {k}. A saber quién la perdió y cuándo.'],
        tomate: ['La semilla rara era un tomate. Uno. El mejor que he comido en mi vida. Lo siento, no te he guardado.'],
        guarda: ['Guardada. Le he puesto una etiqueta que dice «no sé».'],
        tira: ['Tirada. A la maceta del vecino. A ver qué le sale.'],
      },
    },

    gato: {
      text: ['Se ha metido un gato en el local y se ha sentado en una maceta. Me mira como si el que sobrara fuera yo. ¿Qué hago?'],
      opts: [
        { id: 'queda', label: 'Que se quede', say: 'Que se quede. Es de la banda.' },
        { id: 'plato', label: 'Ponle un plato fuera', say: 'Ponle un plato en la calle.' },
        { id: 'fuera', label: 'Sácalo con cuidado', say: 'Sácalo. Con cuidado y con cariño.' },
      ],
      back: {
        queda: ['Se queda. Le he puesto {gato}. Ya ha cazado una bolsa de plástico.', 'Pues es de la banda. Se llama {gato}. Ha elegido la silla buena, la tuya.'],
        plato: ['Se lo ha comido y se ha vuelto a meter. Creo que el plato le ha parecido un pago.'],
        fuera: ['Fuera. Me ha mirado, ha mirado la puerta y se ha sentado delante. Lleva una hora.'],
      },
    },

    bicho: {
      text: ['He visto un bicho en la {cepa}. Uno. Pequeño. Él también me ha visto a mí. ¿Qué hago?'],
      opts: [
        { id: 'mira', label: 'Mira debajo de las hojas', say: 'Mira debajo de las hojas, una por una.' },
        { id: 'remedio', label: 'Compra un remedio', say: 'Compra un remedio y échaselo.', cost: 'n' },
        { id: 'deja', label: 'Uno no es ninguno', say: 'Uno no es ninguno.' },
      ],
      back: {
        mira: ['Había tres más. Los he acompañado a la salida.', 'He mirado las cuarenta hojas. Era él solo. Le he llevado a la planta del vecino.'],
        remedio: ['Echado. El bicho ha hecho las maletas.'],
        solo: ['Era uno. Se ha ido por donde vino.'],
        muchos: ['No era uno. Era el que mandaban a preguntar.'],
      },
    },

    nombre: {
      text: ['¿Puedo ponerle nombre a la {cepa} de {cuarto}? Es que hablo con ella todo el día y me sale «oye tú».'],
      opts: [
        { id: 'si', label: 'Claro, ponle uno', say: 'Claro. Ponle el que quieras.' },
        { id: 'no', label: 'No, que luego hay que cortarla', say: 'No, que luego hay que cortarla y se pasa mal.' },
      ],
      back: {
        si: ['Se llama Encarna, como mi suegra. Crece igual: hacia los lados.', 'Le he puesto Montserrat. Le pega. Tiene carácter.'],
        no: ['Tarde. Ya le había puesto Encarna. Menudo disgusto.', 'Tienes razón. La seguiré llamando «oye tú».'],
      },
    },

    tijeras: {
      text: ['Alguien ha cortado jamón con las tijeras de podar. Nadie sabe nada. A todos les brillan los dedos. ¿Qué hago?', 'Las tijeras de podar huelen a jamón. ¿Podo igual?'],
      opts: [
        { id: 'limpia', label: 'Límpialas bien', say: 'Límpialas bien, por delante y por detrás.' },
        { id: 'nuevas', label: 'Compra otras', say: 'Compra otras y escóndelas.', cost: 'n' },
        { id: 'igual', label: 'Poda igual', say: 'Poda igual. No se va a enterar.' },
      ],
      back: {
        limpia: ['Limpias. He puesto un cartel: «Esto no es para comer». Lo han leído comiendo.'],
        nuevas: ['Nuevas. Cortan solas. Las he escondido detrás del abono.'],
        igual: ['He podado igual. La planta no ha dicho nada. El perro del segundo, sí.'],
        jamon: ['He podado igual y se le han puesto las puntas raras. Cuando me acerco huele a bocadillo.'],
      },
    },

    visita: {
      text: ['Ha venido mi madre a ver dónde trabajo. Cree que es una floristería. ¿Qué le enseño?', 'Está mi madre en la puerta con un táper. Quiere ver «las flores». ¿Qué hago?'],
      opts: [
        { id: 'plantas', label: 'Enséñale las plantas', say: 'Enséñale las plantas. Mentira no es.' },
        { id: 'ramo', label: 'Cómprale un ramo', say: 'Cómprale un ramo y dile que es de aquí.', cost: 'n' },
        { id: 'puerta', label: 'Que no pase de la puerta', say: 'Que no pase de la puerta.' },
      ],
      back: {
        plantas: ['Dice que las tengo preciosas. Me ha enseñado a atar una que se caía. Quiere volver los martes.'],
        sabe: ['Ha mirado las plantas, me ha mirado a mí y ha dicho que ella también ha ido a conciertos.'],
        ramo: ['Se ha ido con su ramo, contándole a todo el mundo que su hij{o} tiene mano para las flores.'],
        puerta: ['Me ha pasado el táper por la rendija. Lentejas. Me siento fatal y muy bien a la vez.'],
      },
    },

    // =======================================================================
    // EL GATO, SI SE QUEDÓ
    // =======================================================================
    gatobillete: {
      text: ['{gato} ha vuelto con un billete de {n} en la boca. No sé de dónde. ¿Qué hago?'],
      opts: [
        { id: 'lata', label: 'Dale una lata buena', say: 'Dale una lata de las buenas.', cost: 'k' },
        { id: 'sigue', label: 'Síguele', say: 'Síguele, a ver de dónde los saca.' },
        { id: 'guarda', label: 'Guárdalo y ya está', say: 'Guárdalo y no digas nada.' },
      ],
      back: {
        lata: ['Le ha encantado. Ha salido otra vez. Creo que hemos inventado algo.'],
        otro: ['{gato} ha vuelto con otro. De {m}. Le he comprado un cojín.'],
        sofa: ['Le he seguido dos calles. Los sacaba de un sofá tirado en la acera. Había {m}. Y un mando a distancia.'],
        siesta: ['Le he seguido dos calles. Se ha metido debajo de un coche y se ha dormido. Yo he estado mirando un coche media hora.'],
        guarda: ['Guardado. {gato} me ha mirado como quien espera su parte.'],
      },
    },
    gatomesa: {
      text: ['{gato} se ha dormido encima de la báscula. Pesa cuatro kilos y cien. No puedo trabajar. ¿Qué hago?', '{gato} ha tirado un bote de la mesa. Despacio. Mirándome a los ojos.'],
      opts: [
        { id: 'espera', label: 'Espera a que se despierte', say: 'Espera a que se despierte. Faltaría más.' },
        { id: 'mueve', label: 'Muévelo', say: 'Muévelo con cuidado.' },
      ],
      back: {
        espera: ['Dos horas. Pero qué paz.', 'Se ha despertado, me ha dado con la pata en la nariz y se ha ido. Creo que era un gracias.'],
        mueve: ['Lo he movido. Ha vuelto. Lo he movido. Ha vuelto. Trabajo con el gato encima.'],
      },
    },

    // =======================================================================
    // LOS DEMÁS OFICIOS
    // =======================================================================
    multa: {
      text: [
        'Me han puesto una multa por aparcar en doble fila. Yo estaba dentro. Comiendo. Son {n}. ¿La pago?',
        'Hay un papel en el parabrisas. Pensaba que era publicidad y son {n}. ¿Qué hago?',
        'Una multa de {n} por llevar el codo fuera de la ventanilla. El codo. ¿La pago?',
      ],
      opts: [
        { id: 'paga', label: 'Págala', say: 'Págala hoy, que sale más barata.', cost: 'n' },
        { id: 'recurre', label: 'Reclama', say: 'Reclama. Con buena letra.' },
        { id: 'olvida', label: 'Olvídate de ella', say: 'Olvídate de ella, a ver si ellos también.' },
      ],
      back: {
        paga: ['Pagada. Me han dado una foto del coche de perfil. Sale muy bien.', 'Pagada. El del mostrador me ha deseado buen viaje. Con retintín.'],
        quitada: ['Me la han quitado. He escrito dos folios y les ha dado pena.', 'He reclamado y han dicho que vale. La voy a enmarcar.'],
        recargo: ['He reclamado y me han contestado. Ahora son {k} y una carta muy seca.', 'Dicen que no. Lo dicen en tres idiomas. Y que son {k}.'],
        perdida: ['He llamado por si acaso y no les consta. Ni la multa ni el coche.'],
        olvida: ['Vale. ¿Qué multa?', 'Olvidada. La estoy usando para marcar la página.'],
        llega: ['¿Te acuerdas de la multa? Ella de nosotros, sí. {k}.', 'Ha vuelto la multa. Más gorda. {k}.'],
      },
    },
    lavado: {
      text: [
        'El coche está tan sucio que alguien ha escrito «lávame» con el dedo. Con buena letra. ¿Lo lavo?',
        'Han escrito «lávame» en el capó. Con un corazón encima de la a. ¿Qué hago?',
        'Alguien ha jugado al tres en raya en el polvo del maletero. Ha perdido. ¿Lavo el coche?',
      ],
      opts: [
        { id: 'lava', label: 'Lávalo', say: 'Lávalo, que da pena.', cost: 'n' },
        { id: 'contesta', label: 'Escribe algo debajo', say: 'Escribe debajo: «lávalo tú».' },
        { id: 'deja', label: 'Déjalo así', say: 'Déjalo así, que pasa desapercibido.' },
      ],
      back: {
        lava: ['Lavado. Ahora parece el coche de un notario. Nadie mira a un notario.', 'Limpio. Ha aparecido una ventanilla que no sabía que teníamos.'],
        contesta: ['Escrito. Han contestado. Llevamos tres mensajes y creo que hay amistad.', 'Hecho. Al rato habían añadido una cara triste. Le he dibujado un sombrero.'],
        deja: ['Así se queda. He saludado a un policía y no ha visto ni el coche.', 'Vale. Desde lejos parece una piedra. Aparco donde quiero.'],
        canta: ['Tan sucio llama la atención. Un policía ha apuntado la matrícula. En el propio coche.'],
      },
    },
    reserva: {
      text: [
        'La luz de la gasolina lleva encendida desde ayer. Ya le he cogido cariño. ¿Qué hago?',
        'Vamos en reserva. Vengo cuesta abajo siempre que puedo. ¿Lleno?',
        'La aguja de la gasolina está tan abajo que se ha salido del dibujo. ¿Qué hago?',
      ],
      opts: [
        { id: 'llena', label: 'Llena el depósito', say: 'Llénalo hasta arriba.', cost: 'n' },
        { id: 'echa', label: 'Echa lo justo', say: 'Echa {k} y tira.', cost: 'k' },
        { id: 'apura', label: 'Apura un poco más', say: 'Apura, que aún queda.' },
      ],
      back: {
        llena: ['Lleno. El coche ha suspirado. O he sido yo.', 'Depósito lleno. La luz se ha apagado. La echo de menos.'],
        echa: ['He echado {k}. El de la gasolinera me ha preguntado si era una broma.', 'Echados. La aguja se ha movido por educación.'],
        apura: ['He llegado. Los últimos metros, empujando y silbando.', 'Ha aguantado. Hemos llegado los dos sin respirar.'],
        tirado: ['Me he quedado en mitad de una rotonda. La gente cree que soy la escultura. La grúa, {m}.', 'Se ha parado en el único sitio sin cobertura. He andado mucho. Y la grúa, {m}.'],
      },
    },
    peaje: {
      text: [
        'Estoy en el peaje. Son 4,80 € y llevo 4,60 €. Hay cola. Ya me pitan. ¿Qué hago?',
        'El peaje no coge tarjeta, ni billetes, ni sonrisas. Me faltan 20 céntimos. ¿Qué hago?',
      ],
      opts: [
        { id: 'pide', label: 'Pídeselos al de atrás', say: 'Pídeselos al de atrás. Con educación.' },
        { id: 'boton', label: 'Mete un botón', say: 'Mete un botón de la camisa y reza.' },
        { id: 'vuelta', label: 'Da la vuelta', say: 'Da la vuelta y vete por la otra carretera.' },
      ],
      back: {
        pide: ['Me ha dado los 20 céntimos, un caramelo y un pitido.', 'Me los ha dado. Ahora va a mi lado por la autopista, saludando.'],
        boton: ['Ha colado. Ha sonado una musiquilla y se ha abierto. Nunca dudes de un botón.'],
        pillan: ['No ha colado. Ha salido una voz de la máquina diciendo mi matrícula.'],
        vuelta: ['Por la otra carretera hay vistas. Muchísimas. No se acaban.'],
      },
    },
    cabras: {
      text: [
        'Hay un rebaño cruzando la carretera. Van sin prisa. El pastor, menos. ¿Qué hago?',
        'Tengo doscientas cabras delante. Una me mira como si le debiera dinero. ¿Qué hago?',
      ],
      opts: [
        { id: 'espera', label: 'Espera', say: 'Espera, que ya pasarán.' },
        { id: 'pita', label: 'Toca el claxon', say: 'Toca el claxon.' },
        { id: 'ayuda', label: 'Baja y echa una mano', say: 'Baja y échale una mano al pastor.' },
      ],
      back: {
        espera: ['Ya han pasado. La última ha vuelto a por algo.', 'Han tardado, pero han pasado todas. Una me ha dado las gracias. Creo.'],
        pita: ['He pitado. Se han sentado. Todas. Una ha bostezado.'],
        ayuda: ['He ayudado a pasar a las últimas. El pastor me ha dado un queso.', 'He estado con los brazos abiertos en mitad de la carretera. Se me da mejor que conducir. Traigo queso.'],
      },
    },
    silla: {
      text: ['Llevo todo el día de pie en la puerta. ¿Puedo poner una silla?', 'Me duelen los pies de tanta puerta. ¿Me siento, o así impongo menos?'],
      opts: [
        { id: 'si', label: 'Ponte una silla', say: 'Ponte una silla, claro que sí.' },
        { id: 'pie', label: 'De pie impones más', say: 'De pie impones más.' },
        { id: 'alta', label: 'Compra una bien alta', say: 'Compra una alta. De las de árbitro.', cost: 'n' },
      ],
      back: {
        si: ['Sentad{o}. Ahora la gente me pregunta por dónde se entra.', 'Me he sentado. Me he dormido. He soñado que vigilaba.'],
        pie: ['Vale. De pie. Con el dolor se me pone cara de pocos amigos, así que todo suma.'],
        alta: ['Parezco árbitro de tenis. Cuando pasa alguien, giro la cabeza. Impone muchísimo.', 'Es tan alta que veo la calle de al lado. He saludado al de la calle de al lado.'],
      },
    },
    paquete: {
      text: ['Ha venido un mensajero con un paquete que no hemos pedido. {pista} ¿Lo cojo?', 'Hay un señor en la puerta esperando a que le firme un paquete. {pista} ¿Qué hago?'],
      pistas: {
        bien: ['Huele a bizcocho.', 'Trae una postal con un perro.', 'Lo lleva cogido como si fuera un jarrón.', 'El señor pregunta si aquí es el segundo.'],
        mal: ['Lleva zapatos de oficina y me ha preguntado quién manda aquí.', 'No tiene remite, ni sellos, ni prisa.', 'Quiere que firme con nombre, apellidos y a qué nos dedicamos.'],
      },
      opts: [
        { id: 'coge', label: 'Cógelo', say: 'Cógelo y firma.' },
        { id: 'paco', label: 'Firma como Paco', say: 'Firma como «Paco, de al lado».' },
        { id: 'no', label: 'Que se lo lleve', say: 'Que se lo lleve. No es nuestro.' },
      ],
      back: {
        regalo: ['Era un bizcocho para el del segundo. Nos hemos enterado tarde.', 'Eran calcetines. Doce pares. Nadie sabe nada y todos llevamos calcetines nuevos.'],
        trampa: ['Dentro había una piedra. Solo querían ver quién salía a abrir. Ya me han visto.', 'Era una caja vacía. El mensajero ha dicho «perfecto» y se ha montado en un coche con tres más.'],
        pacobien: ['He firmado como Paco. Era un bizcocho. Gracias, Paco.'],
        cuela: ['Han ido a preguntar por Paco al de al lado. Se llama Paco de verdad. Pobre Paco.'],
        nocuela: ['Me ha dicho «gracias, Paco» guiñando un ojo. No me ha gustado el ojo.'],
        pena: ['Se lo ha llevado. Acaba de bajar el del segundo a preguntar por su bizcocho.'],
        menosmal: ['Se lo ha llevado. Se ha metido en un coche con dos más. No parecían de mensajería.'],
      },
    },
    sonrisa: {
      text: ['Se me ha quedado cara de enfado. La gente cruza la calle. ¿Sonrío?', 'Dice la del segundo que doy miedo. Que si puedo hacer algo con la cara. ¿Qué hago?'],
      opts: [
        { id: 'sonrie', label: 'Sonríe un poco', say: 'Sonríe un poco. Sin enseñar todos los dientes.' },
        { id: 'cara', label: 'Esa cara vale mucho', say: 'Esa cara vale mucho. No la toques.' },
        { id: 'gafas', label: 'Ponte gafas de sol', say: 'Compra unas gafas de sol y se acabó.', cost: 'n' },
      ],
      back: {
        sonrie: ['He sonreído. Ahora corren.', 'He sonreído y me han devuelto la sonrisa. Una señora me ha dado los buenos días dos veces.'],
        cara: ['Me la dejo puesta. Un señor me ha pedido perdón. No sé por qué.', 'Vale. Hoy hasta el semáforo se ha puesto en verde.'],
        gafas: ['Con gafas. Ahora creen que soy alguien famoso y me piden fotos. Salgo muy seri{o}.'],
      },
    },
    banco: {
      text: ['El del banco pregunta por qué siempre ingresamos en billetes de diez. ¿Qué le digo?', 'Me han llamado del banco. Que si el negocio va bien. Lo han dicho muy despacito. ¿Qué contesto?'],
      opts: [
        { id: 'churros', label: 'Que vendemos churros', say: 'Dile que vendemos churros.' },
        { id: 'bien', label: 'Que nos va muy bien', say: 'Dile que nos va muy bien, gracias.' },
        { id: 'dulces', label: 'Llévales unos pasteles', say: 'Llévales unos pasteles a la oficina.', cost: 'n' },
      ],
      back: {
        churros: ['Churros, le he dicho. Ha asentido. Dice que eso lo explica todo, hasta el olor.'],
        docena: ['Se lo ha creído. Quiere dos docenas para la oficina. He tenido que ir a comprarlas. {m}.'],
        bien: ['Ha dicho «me alegro» y ha seguido contando.'],
        libreta: ['Ha dicho «ajá» y ha apuntado algo. No me gusta cuando dicen «ajá».'],
        dulces: ['Pasteles para toda la oficina. Ahora somos «los de los pasteles». Ni una pregunta más.'],
      },
    },
    tecla: {
      text: ['Se ha roto la tecla del 7 de la calculadora. Llevo todo el día esquivando sietes. ¿Qué hago?', 'A la calculadora ya no le va el 7. Hoy hemos ganado «7», y el 7 no lo puedo escribir. ¿Qué hago?'],
      opts: [
        { id: 'compra', label: 'Compra otra', say: 'Compra otra, anda.', cost: 'n' },
        { id: 'mano', label: 'Haz las cuentas a mano', say: 'Haz las cuentas a mano, como antes.' },
        { id: 'redondea', label: 'Redondea', say: 'Redondea. Hacia donde nos venga bien.' },
      ],
      back: {
        compra: ['Comprada. Ya puedo escribir 7. 7. 77. Qué gusto.', 'La nueva va con el sol. Me he sacado las cuentas a la calle.'],
        mano: ['A mano y a la primera. He gastado dos lápices, pero cuadra.'],
        manomal: ['Me he equivocado en una resta. Ha salido por {m}. La resta.'],
        redondea: ['He redondeado. Hoy somos un poco más ricos en el papel.'],
      },
    },
    bata: {
      text: [
        '¿Puedo comprar una bata blanca? Trabajo con un delantal que pone «Rey de la barbacoa».',
        'He vuelto a ponerme el delantal de «Rey de la barbacoa». Así no me toma en serio nadie. ¿Cojo {n} para una bata?',
      ],
      opts: [
        { id: 'si', label: 'Compra la bata', say: 'Compra la bata. Te la has ganado.', cost: 'n' },
        { id: 'mia', label: 'Te dejo una camisa vieja', say: 'Te dejo una camisa mía de las viejas.' },
        { id: 'delantal', label: 'El delantal impone', say: 'El delantal impone. Quédatelo.' },
      ],
      back: {
        si: ['Con bata. Me miro en el espejo y me hago caso.', 'Comprada. Tiene un bolsillo para el boli. He tenido que comprar un boli.'],
        mia: ['Me queda como una tienda de campaña. La llevo con orgullo.'],
        delantal: ['Vale. Rey de la barbacoa. Al menos mando en algo.'],
      },
    },
    olorraro: {
      text: ['Huele raro en el laboratorio. No sé si es lo que hago o la comida de ayer. ¿Abro la ventana?', 'Hay un olor aquí dentro que no conozco. Y yo ya los conocía todos. ¿Qué hago?'],
      opts: [
        { id: 'abre', label: 'Abre la ventana', say: 'Abre la ventana de par en par.' },
        { id: 'ventila', label: 'Compra un ventilador', say: 'Compra un ventilador.', cost: 'n' },
        { id: 'busca', label: 'Busca de dónde sale', say: 'Busca de dónde sale.' },
      ],
      back: {
        abre: ['Abierta. Aquí ya no huele. Huele en la calle. Una señora ha mirado hacia arriba.'],
        ventila: ['Qué gusto. Ahora huele a ventilador nuevo.', 'Puesto. Se han volado todas mis notas, pero huele a campo.'],
        busca: ['Era una tortilla. Detrás del radiador. Llevaba ahí tanto tiempo que tenía opiniones.', 'Eran mis zapatos. Lo digo yo antes de que lo diga nadie.'],
        nada: ['No lo he encontrado. Ahora huele a eso y a mí, que he estado buscando.'],
      },
    },
    clave: {
      text: ['He mirado la clave del ordenador del local. Es «1234». ¿La cambio?', 'El ordenador del local pedía contraseña. He probado con «1234» y ha entrado. ¿La cambio?'],
      opts: [
        { id: 'dificil', label: 'Pon una imposible', say: 'Pon una imposible de adivinar.' },
        { id: 'cinco', label: 'Pon «12345»', say: 'Pon «12345». Ya es otra cosa.' },
        { id: 'deja', label: 'Nadie se lo va a creer', say: 'Déjala. Nadie se va a creer que sea esa.' },
      ],
      back: {
        dificil: ['Puesta. Treinta y dos letras, dos símbolos y un dibujo. No se la sabe nadie. Yo tampoco.'],
        cinco: ['Cinco números. Nos estamos profesionalizando.'],
        deja: ['Vale. He probado a entrar como si fuera un ladrón. Me ha dado hasta la bienvenida.'],
        entran: ['Han entrado en el ordenador. No han tocado nada. Han dejado una nota: «cambiad la clave, por favor».'],
      },
    },
    ruido: {
      text: ['El coche hace «ñec». No siempre. Solo cuando me mira alguien. ¿Lo llevo al taller?', 'Hay un ruido en el coche. Como una puerta de castillo. ¿Qué hago?'],
      opts: [
        { id: 'taller', label: 'Llévalo al taller', say: 'Llévalo al taller.', cost: 'n' },
        { id: 'tu', label: 'Míralo tú', say: 'Mira tú el motor, que sabes.' },
        { id: 'radio', label: 'Sube la radio', say: 'Sube la radio y no lo oyes.' },
      ],
      back: {
        taller: ['Era un calcetín en el motor. No preguntes. Yo tampoco he preguntado.'],
        tu: ['Arreglado. Era una tuerca. Me han sobrado tres piezas y corre más.'],
        mal: ['Lo he abierto y ahora hace el ruido de antes y otro nuevo. El del taller se ha reído. Son {k}.'],
        radio: ['Con la radio puesta no se oye. Con la ventanilla bajada, tampoco. Lo oyen los demás.'],
        grua: ['El ruido ha ganado. Estoy en la cuneta con la radio puesta. La grúa son {k}.'],
      },
    },
    sirena: {
      text: ['Estoy en un atasco. El de al lado lleva una sirena en el techo y me está saludando. ¿Qué hago?'],
      opts: [
        { id: 'saluda', label: 'Salúdale y mira al frente', say: 'Salúdale con la cabeza y mira al frente.' },
        { id: 'canta', label: 'Sube la música y canta', say: 'Sube la música y canta.' },
        { id: 'salida', label: 'Coge la próxima salida', say: 'Coge la próxima salida, sin prisa.' },
      ],
      back: {
        saluda: ['Ha bajado la ventanilla. Quería saber cuánto gasta el coche. Llevamos diez minutos hablando de consumo.'],
        canta: ['Se ha puesto a cantar él también. Sabe hacer la segunda voz.'],
        mira: ['Ha apuntado la matrícula. O la canción. No lo tengo claro.'],
        salida: ['He salido. Estoy en un polígono precioso. Me ha adelantado una oveja.'],
      },
    },
    autostop: {
      text: ['Hay un señor haciendo autostop con una planta en brazos. ¿Paro?'],
      opts: [
        { id: 'para', label: 'Para', say: 'Para. Quien lleva una planta es de fiar.' },
        { id: 'sigue', label: 'Sigue', say: 'Sigue, que vas con carga.' },
      ],
      back: {
        para: ['Majísimo. Me ha dado {k} por las molestias. Dice que son de {cepa2}. La planta iba con el cinturón puesto.'],
        calla: ['No ha dicho una palabra en todo el viaje. La planta, tampoco. Se han bajado los dos en una rotonda.'],
        sigue: ['He pasado de largo. Me ha dicho adiós con una hoja.'],
      },
    },
    primo: {
      text: ['Hay uno en la puerta que dice que es familia tuya. Trae un melón. ¿Le dejo pasar?'],
      opts: [
        { id: 'tia', label: 'Pregúntale por mi tía', say: 'Pregúntale cómo se llama mi tía.' },
        { id: 'pasa', label: 'Que pase', say: 'Que pase. Y el melón también.' },
        { id: 'no', label: 'No tengo familia con melones', say: 'No tengo familia con melones.' },
      ],
      back: {
        tia: ['Ha dicho «tía». Mentir, no ha mentido. Se ha ido y nos ha dejado el melón.', 'Se ha quedado en blanco. Le he abierto la puerta de salir. El melón está muy bueno.'],
        vende: ['No era familia. Vendía enciclopedias. Tenemos una. En doce plazos. El primero, {n}.'],
        info: ['Tampoco era familia, pero trabaja en la central de autobuses y lo ve todo. Me ha dicho a qué hora pasa la patrulla.'],
        no: ['Se ha ido. Con el melón. Pesaba.'],
      },
    },
    pulso: {
      text: ['Uno del gimnasio me reta a un pulso. Hay corro. Yo no he dicho nada, pero ya tengo el codo puesto.'],
      opts: [
        { id: 'gana', label: 'Gánale', say: 'Gánale. Y rapidito.' },
        { id: 'deja', label: 'Déjale ganar', say: 'Déjale ganar. Con arte.' },
        { id: 'no', label: 'Estás trabajando', say: 'Estás trabajando. Quita el codo.' },
      ],
      back: {
        gana: ['Tres segundos. Ha pedido la revancha con la otra mano. Dos segundos.', 'Le he ganado y le he ayudado a levantarse. Ahora me llaman de usted.'],
        pierde: ['Me ha ganado. Dice que entrena con neveras. Me duele hasta el apellido.'],
        deja: ['Le he dejado ganar y ha invitado a todo el corro. {nuevo} quiere venir más. A comprar, no a pulsos.'],
        dejanada: ['Le he dejado ganar. Se lo está contando a su madre por teléfono.'],
        no: ['He quitado el codo. El corro ha hecho «oooh». Triste.'],
      },
    },
    puerta: {
      text: ['La puerta del local chirría. Avisa cuando entra alguien, eso sí. ¿La arreglo?'],
      opts: [
        { id: 'aceite', label: 'Échale aceite', say: 'Échale aceite, que no nos oiga la calle entera.', cost: 'n' },
        { id: 'deja', label: 'Déjala, es una alarma', say: 'Déjala. Es una alarma gratis.' },
      ],
      back: {
        aceite: ['Muda. He entrado tres veces solo por el gusto.', 'Ya no suena. Ahora los que nos asustamos somos nosotros.'],
        deja: ['Tienes razón. Hoy ha pillado a uno que venía a vender alfombras.'],
      },
    },
    factura: {
      text: ['Ha llegado una factura de {n} a nombre de «Cosas Varias, S. L.». {pista} ¿La pago?'],
      pistas: {
        bien: ['Vienen los números de serie de las lámparas.', 'Trae grapado el albarán con tu firma.'],
        mal: ['No dice qué cosas. Ni cuántas.', 'El sello lo han hecho con una patata.', 'Pone «urjente».'],
      },
      opts: [
        { id: 'paga', label: 'Págala', say: 'Págala y a otra cosa.', cost: 'n' },
        { id: 'pregunta', label: 'Pregunta qué cosas', say: 'Llama y pregunta qué cosas.' },
        { id: 'rompe', label: 'Rómpela', say: 'Rómpela.' },
      ],
      back: {
        paga: ['Pagada. Estaba todo en orden. Por pagar en el momento nos han devuelto {m}.'],
        tirado: ['Pagada. He llamado para pedir el recibo y el número es de una peluquería.'],
        eran: ['Eran las lámparas del armario. He pagado los {n} y me han regalado un calendario. De lámparas.'],
        timo: ['He llamado. Ha contestado un niño y ha colgado una señora. Era un timo.'],
        corte: ['La he roto. Han llamado los de las lámparas. Con recargo son {k}.'],
        bien: ['Rota. En cuatro. Qué gusto.'],
      },
    },
    sobran: {
      text: ['Me sobran 3,20 €. He contado cuatro veces. No pueden sobrar. No duermo. ¿Qué hago?'],
      opts: [
        { id: 'cuenta', label: 'Cuenta otra vez', say: 'Cuenta otra vez. Con calma.' },
        { id: 'cafe', label: 'Tómate un café con eso', say: 'Tómate un café con eso.' },
        { id: 'varios', label: 'Apúntalo en «varios»', say: 'Apúntalo en «varios» y a dormir.' },
      ],
      back: {
        halla: ['A la quinta. No sobraban 3,20 €: había un fajo de {n} detrás del radiador.', 'Encontrado. Había {n} pegados a un caramelo. Desde marzo.'],
        nada: ['Quinta vez. Ahora me sobran 3,40 €.'],
        cafe: ['Café y tostada. Han sido 3,20 € justos. Creo en algo.'],
        varios: ['Apuntado. «Varios» ya tiene más dinero que yo.'],
      },
    },
    wifi: {
      text: ['Un vecino se ha colgado de nuestro wifi. El suyo se llama «Policía Nacional 5G». ¿Qué hago?'],
      opts: [
        { id: 'nombre', label: 'Cambia el nombre al nuestro', say: 'Ponle al nuestro un nombre peor.' },
        { id: 'clave', label: 'Cambia la clave', say: 'Cambia la clave y listo.' },
        { id: 'deja', label: 'Déjale, así no se queja', say: 'Déjale. Quien tiene wifi gratis no se queja.' },
      ],
      back: {
        nombre: ['El nuestro ahora se llama «Furgoneta camuflada 2». El vecino se está mudando.'],
        clave: ['Cambiada. Ha tardado seis minutos en subir a preguntar si se nos ha caído internet.'],
        deja: ['Le he dejado. Ve series de policías. Cuando hay redada en la serie, nos avisa.'],
      },
    },
    cafe: {
      text: ['Se ha acabado el café del laboratorio. Es más urgente de lo que parece. ¿Qué hago?', 'La cafetera del laboratorio ha muerto. Estamos todos mirándola.'],
      opts: [
        { id: 'compra', label: 'Compra del bueno', say: 'Compra del bueno.', cost: 'n' },
        { id: 'te', label: 'Haz té', say: 'Haz té.' },
        { id: 'agua', label: 'Bebe agua', say: 'Bebe agua, que es muy sana.' },
      ],
      back: {
        compra: ['Comprado. Huele a gloria. He abrazado a la cafetera.'],
        te: ['He hecho té. Aquí ya no habla nadie con nadie.'],
        agua: ['Vale. He bebido agua. Sabe a agua.'],
      },
    },
    letrero: {
      text: ['¿Puedo poner un letrero en la puerta del laboratorio? Que ponga «Laboratorio». Es que me pierdo.'],
      opts: [
        { id: 'fregona', label: 'Pon «Cuarto de la fregona»', say: 'Pon «Cuarto de la fregona».' },
        { id: 'no', label: 'Sin letrero', say: 'Sin letrero. Es la segunda puerta.' },
        { id: 'vale', label: 'Vale', say: 'Vale, ponlo.' },
      ],
      back: {
        fregona: ['Puesto. Han venido dos a dejar una fregona. Ya tenemos tres.'],
        no: ['Vale. He entrado en el armario de los abrigos. Otra vez.'],
        vale: ['Puesto. Ha pasado el del gas, lo ha leído y ha dicho que él no ha visto nada.'],
      },
    },
  };

  // =========================================================================
  // LO COMÚN
  // =========================================================================
  // Como no contestabas...
  const LATE = ['Como no decías nada, he decidido yo.', 'No sé si lo has leído. Ya está hecho.', 'He esperado un rato y al final he tirado por mi cuenta.', 'Ya está. No podía tener a la gente esperando.'];
  const GO = {
    label: 'Espera, que voy',
    say: ['No hagas nada. Voy para allá.', 'Espérame. Salgo ahora.'],
    back: ['Vale. Estoy en {sitio}. Se me nota.', 'Aquí te espero. Pongo cara de que no pasa nada.', 'Vale, pero no tardes, que se me acaba la conversación.'],
    late: ['Decías que venías.', 'Te he esperado un buen rato.'],
  };
  // En persona. gente: hablar o ponerte firme. poli: disimular o dar conversación
  const FACE = {
    gente: [
      { id: 'labia', label: 'Hablas tú', stat: 'labia', base: 0.55 },
      { id: 'fuerza', label: 'Te plantas delante', stat: 'fuerza', base: 0.5 },
    ],
    poli: [
      { id: 'labia', label: 'Te pones a charlar con ellos', stat: 'labia', base: 0.5 },
      { id: 'astucia', label: 'Montas una distracción', stat: 'astucia', base: 0.52 },
    ],
  };
  const FACED = {
    gente: {
      labia: {
        win: ['Empiezas a hablar y en dos minutos se ríe todo el mundo. {nombre} toma apuntes.', 'Con tres frases y una palmada en el hombro, asunto arreglado. {nombre} te mira como si hicieras magia.'],
        lose: ['Hablas mucho y bien, pero no cuela. {nombre} hace como que no te conoce.'],
      },
      fuerza: {
        win: ['Llegas, te cruzas de brazos y de repente todos tienen prisa.', 'No dices nada. No hace falta. {nombre} se pone igual que tú, un paso por detrás.'],
        lose: ['Te plantas delante y no se mueve nadie. {nombre} tose para rellenar el silencio.'],
      },
    },
    poli: {
      labia: {
        win: ['Les preguntas por una calle, luego por otra y luego por un restaurante. Cuando se van, {nombre} ya no está y la bolsa tampoco.'],
        lose: ['Les das tanta conversación que se bajan del coche a estirar las piernas. {nombre} suelta la bolsa y echa a andar.'],
      },
      astucia: {
        win: ['Gritas «¡el bolso, mi bolso!» mirando al otro lado. Arrancan a toda prisa. {nombre} sigue vendiendo.', 'Dejas caer una bolsa de naranjas cuesta abajo. Se bajan a ayudarte. {nombre} se va silbando.'],
        lose: ['Se te ocurre algo buenísimo a mitad de hacer otra cosa. {nombre} suelta la bolsa y disimula solo.'],
      },
    },
  };

  // Vender un rato a su lado
  const HELP = [
    'Tú hablas y {nombre} cobra. Entre los dos vendéis {g} en tres cuartos de hora.',
    'Os ponéis uno en cada lado de la calle. {g} vendidos. Dice que así da gusto.',
    'La gente te reconoce y se acerca. {g} vendidos. {nombre} va sacando pecho.',
    'Le enseñas a no decir el precio lo primero. {g} vendidos y una lección gratis.',
    'Os reís tanto que se para la gente a ver qué pasa. {g} vendidos.',
  ];
  const HELPED = ['Así da gusto trabajar.', 'Vuelve cuando quieras, que vendo el doble.', 'Lo del precio al final me lo apunto.', 'Se nota que has pasado horas aquí.'];

  // Lo que te dice al acercarte
  const HOLA = {
    lleno: ['Esto está a reventar. Habla rápido.', 'Hoy no doy abasto. Bendito {ambiente}.', 'Mira qué de gente. He dejado de contar.'],
    patrulla: ['A las {hora} pasa la patrulla. A esa hora yo miro escaparates.', 'Tengo la patrulla de las {hora} apuntada en la mano. Literal, mira.'],
    bien: ['Llevo {hoy} hoy. Estoy por pedirme un autógrafo.', '{hoy} y lo que queda. Se me da bien esto.'],
    flojo: ['Flojo. He contado las farolas. Siguen siendo nueve.', 'Tranquilo. He hablado más con las palomas que con la gente.', 'Va lento. Hasta el semáforo se aburre.'],
    noche: ['De noche compra gente que de día dice que no me conoce.', 'A estas horas todo el mundo es mi amigo.', 'Qué frío. Y qué bien se vende.'],
    normal: ['Aquí, tirando. ¿Te quedas un rato?', 'Buenas. Ponte ahí, que tapas el viento.', 'Todo en orden. ¿Vienes a mirar o a vender?', 'Hoy la calle está rara. Rara bien.'],
    parado: ['Dame un minuto, que estoy en mitad de algo.', 'Ahora mismo no vendo. Luego te cuento.'],
    seco: ['No tengo nada que vender. Estoy de pie por costumbre.', 'Sin género soy una persona en una esquina.'],
    maton: ['Aquí, haciendo de pared.', 'Hoy nadie ha dicho nada. Me aburro, pero es buena señal.', 'Le digo a la gente que circule. No sé a dónde, pero circulan.'],
  };

  const CATS = ['Sustrato', 'Maceta', 'Abono', 'Perlita', 'Cogollo', 'Esqueje'];

  // =========================================================================
  // MÁS VERSIONES, para que la misma consulta no se cuente dos veces igual. Se suman a las de arriba
  // =========================================================================
  const MORE = {
    fiado: {
      text: [
        '{cliente} quiere {g} y dice que el dinero está «de camino». Le he preguntado desde dónde y ha cambiado de tema.',
        'Me pide {cliente} que le apunte {g}. Ha traído hasta el boli. ¿Se lo fío?',
      ],
      back: {
        voy: ['Se lo he dado. Me ha dejado su bufanda de fianza. Huele a croqueta.', 'Fiado y apuntado. Ha querido firmar. Ha hecho un dibujo.'],
        mitad: ['Media bolsa. Dice que media es mejor que la de su primo, que es ninguna.'],
        habia: ['Ha abierto la cartera otra vez, más despacio, y mira tú: había un billete.'],
        nada: ['Se ha ido a mirar en el sofá de su casa. Dice que ahí siempre cae algo.'],
        dolido: ['Me ha dicho que se acordará de esto. Por el tono, no era un cumplido.'],
        paga: ['Ha venido {cliente} con los {n} y una disculpa. Traía preparadas las dos cosas.'],
        nopaga: ['{cliente} me pagaba hoy los {n}. Me ha dicho que mañana. Ayer también era mañana.'],
      },
      solo: ['{cliente} me ha pedido fiado y le he señalado el cartel de «no se fía». No tenemos cartel. Ha pagado.'],
    },
    moroso: {
      text: [
        '{cliente} está en el bar de enfrente invitando a una ronda. Nos debe {n}. ¿Le digo algo?',
        'Viene {cliente} silbando. Nos debe {n} y estrena zapatillas. Muy bonitas, todo sea dicho.',
      ],
      back: {
        paga: ['Pagado. Dice que lo tenía en la cabeza. Le he dicho que mejor en la mano.'],
        duro: ['Ha pagado con un suspiro que se ha oído en la plaza.'],
        nolleva: ['Dice que hoy no lleva encima. Le he preguntado dónde lo lleva y no ha sabido qué contestar.'],
        peor: ['No lleva nada. Se ha ofendido tanto que se le ha olvidado que la deuda era suya.'],
        gracias: ['No le he dicho nada. Me ha traído un café sin que se lo pidiera. Algo le remuerde.'],
      },
    },
    regateo: {
      text: [
        '{cliente} ha empezado por la mitad del precio y va subiendo de céntimo en céntimo. Vamos por la mitad y doce céntimos.',
        'Dice {cliente} que a {p} el gramo le parece un robo. Lo dice con la bolsa ya en el bolsillo. ¿Qué hago?',
      ],
      back: {
        paga: ['Ha pagado. Ha dicho «está bien» como quien firma un tratado de paz.'],
        seva: ['Se ha ido con mucha dignidad. Ha vuelto a por el paraguas y se ha ido otra vez.'],
        baja: ['Con la rebaja se ha llevado también mi bolígrafo. No estaba en el trato.'],
        regala: ['Le he echado un pellizco más. Dice que así se hacen los amigos. Ya tengo uno.'],
      },
      solo: ['Veinte minutos regateando con {cliente}. He acabado cobrando lo de siempre y un chicle.'],
    },
    agotado: {
      text: [
        '{cliente} quiere {cepa}, como siempre. Le he dicho que no queda y ha guardado un minuto de silencio. ¿Qué le ofrezco?',
        'Me piden {cepa} y no hay. {cliente} dice que todavía puede oler la que hubo. ¿Qué le doy?',
      ],
      back: {
        ok: ['Se ha llevado {x}. Dice que tampoco se iba a poner a llorar. Ha tardado un poco en decirlo.'],
        mal: ['Le he dado {x}. La ha aceptado como se acepta un jersey de tu tía.'],
        espera: ['Dice que vuelve mañana. Y pasado. Me ha recitado el calendario entero.'],
      },
      solo: ['Se había acabado la {cepa}. A {cliente} le he dado una prima suya y me ha dicho que por qué no se la había enseñado antes.'],
    },
    queja: {
      text: [
        'Dice {cliente} que lo de ayer no le hizo nada. Lo dice muy despacio y con los ojos a media asta. Quiere sus {n}.',
        '{cliente} quiere poner una reclamación de {n}. Me ha pedido la hoja. ¿Tenemos hojas?',
      ],
      back: {
        paga: ['Devuelto. Ha dicho que así da gusto quejarse.'],
        cambia: ['Le he dado otra. Ha comparado las dos al trasluz, como en una joyería.'],
        ofende: ['Dice que no vuelve. Lo ha dicho tres veces, por si no me había quedado claro.'],
        primo: ['Le he devuelto el dinero. Ha dado la vuelta a la manzana y me ha comprado con él. Con otras gafas.'],
        doble: ['Se ha llevado la nueva y dice que la mala ya la tirará. No la va a tirar.'],
        risa: ['Le he dicho que era buena. Ha dicho «ya, si está buenísima». Y se ha llevado otra.'],
      },
    },
    dosuna: {
      text: [
        'Me queda una bolsa. A mi izquierda, {c1}. A mi derecha, {c2}. No sé para dónde mirar.',
        'Solo llevo una bolsa. {c1} y {c2} proponen echarlo a piedra, papel o tijera, pero no se ponen de acuerdo en las normas. ¿Para quién?',
      ],
      back: {
        ok: ['Para {x}. Me ha dado las gracias antes, durante y después. {y} se pasa otro día.'],
        mal: ['{x} se la ha llevado por llevársela. {y} me ha mirado como miran los perros en la puerta del súper.'],
        mitad: ['Mitad y mitad. Han brindado con las bolsas.'],
      },
    },
    cumple: {
      text: [
        'Es el cumpleaños de {cliente}. Trae un globo atado a la muñeca y muchísima ilusión. ¿Le doy algo?',
        '{cliente} cumple años hoy. Me ha dicho cuántos y me ha hecho jurar que no se lo digo a nadie. ¿Le regalo algo?',
      ],
      back: {
        regala: ['Le he dado un gramo con un lazo. El lazo era de una bolsa de pan.'],
        canta: ['He cantado. Ha salido una vecina al balcón. Pensaba que era una urgencia.'],
        cobra: ['Le he cobrado de más. Dice que es el peor regalo de su vida. Y una vez le regalaron una agenda. Usada.'],
      },
    },
    nuevo: {
      text: ['Se me ha acercado alguien que no conozco. Dice que le manda {cliente}. {pista} ¿Le vendo?'],
      pistas: {
        bien: ['Se le ha roto la bolsa de la compra. Estamos recogiendo naranjas.', 'Me ha enseñado fotos de su perro sin que se lo pidiera.', 'Ha pedido la vez. No había cola.'],
        mal: ['Se ha agachado a atarse los cordones. Lleva mocasines.', 'Lleva un pinganillo y dice que es por la música. No suena nada.', 'Me ha preguntado si tengo «más cantidad, así como para un barrio».'],
      },
      back: {
        sabe: ['Le he preguntado por {cliente}. Me ha contado una boda, dos mudanzas y un pleito. ¿Le vendo?'],
        nosabe: ['Le he preguntado de qué conoce a {cliente}. «De conocerle». ¿Entonces?'],
        duda: ['Dice que ahora mismo no le sale. A mí tampoco me saldría, con lo cerca que me he puesto. ¿Qué hago?'],
        bien: ['Vendido. Ha dicho «hasta mañana». Me encanta cuando dicen «hasta mañana».'],
        poli: ['Era policía. Me ha dicho «alto» y he tirado calle abajo. La bolsa se ha quedado.'],
        lastima: ['Se ha ido. A los cinco minutos estaba abrazando a {cliente} en la esquina. Ay.'],
        menosmal: ['No le he vendido. Se ha quitado la gorra y debajo llevaba otra gorra. De la policía.'],
      },
      solo: ['Uno que no conocía me ha pedido «lo de siempre». Le he puesto un café del bar. Se ha ido muy confundido y con un café.'],
    },
    billete: {
      text: ['Acaba de darme {cliente} uno de 50. {pista} ¿Se lo cojo?'],
      pistas: {
        bien: ['Dice que es de la hucha de su abuela. Tiene la forma de la hucha.', 'Ha pasado por la lavadora. Más de una vez.'],
        mal: ['En el puente del dibujo hay un señor pescando.', 'Por detrás está en blanco.'],
      },
      back: {
        bueno: ['Bueno. La de la panadería hasta lo ha mordido.'],
        falso: ['Falso. El del bar dice que, como dibujo, tiene mérito.'],
        otro: ['Ha sacado otro. El primero se lo ha vuelto a guardar «para una emergencia».'],
        seva: ['Se ha guardado el billete con mucha pena y se ha ido. El billete no podía ir muy lejos.'],
      },
    },
    trueque: {
      text: ['A falta de dinero, {cliente} me ofrece {cosa}. Quiere {g}. ¿Trato?'],
      cosas: [
        ['una radio de madera que solo coge una emisora. De tangos', 'la radio', 1, 'La radio la quería un coleccionista. {m}. Se ha ido bailando.'],
        ['una caja de vinilos que pesa como un piano', 'los vinilos', 1, 'Entre los vinilos había uno raro. {m}. Los demás me los ha devuelto.'],
        ['una moneda antigua con un señor de perfil', 'la moneda', 1, 'La moneda era antigua de verdad. El de la tienda se ha puesto dos gafas a la vez. {m}.'],
        ['una planta de plástico. Dice que no hay que regarla', 'la planta', 0, 'La planta de plástico no la quiere nadie. La he regado por costumbre.'],
        ['un acuario sin peces. Con el agua dentro', 'el acuario', 0, 'Nadie quiere el acuario. Me han preguntado tres veces por los peces.'],
        ['una máquina de escribir a la que le falta la «e»', 'la máquina', 0, 'He puesto un anuncio con la propia máquina: «S_ v_nd_ _sta máquina». No ha llamado nadie.'],
      ],
      back: {
        hecho: ['Trato. Lo llevo encima y ya me han preguntado dos veces si lo vendo. Eso quería yo.'],
        llevaba: ['Ha suspirado, ha sacado un billete y se ha llevado lo suyo. Estaba negociando.'],
        seva: ['Se ha ido con {cosas}. Dice que yo me lo pierdo. Puede ser.'],
      },
    },
    pena: {
      text: ['Ha parado un autobús de una peña. Quieren {g}. {pista} ¿Qué precio les digo?'],
      pistas: {
        bien: ['Llegan tarde y se lo van diciendo unos a otros.', 'Uno lleva un velo de novia y dice que hoy paga él todo.'],
        mal: ['Han hecho un corro y están votando.', 'Traen una hoja de cálculo. Impresa.'],
      },
      back: {
        caro: ['Han pagado. Se han dejado el cambio y un sombrero mexicano.'],
        normal: ['Vendido. Me han cantado algo. No era para mí, pero lo he disfrutado.'],
        barato: ['Se lo han quitado de las manos unos a otros. Igual me he quedado cort{o}.'],
        trato: ['Han votado. Siete a uno. Vendido.'],
        sevan: ['Han dicho que se lo piensan y se han ido pensándolo calle abajo.'],
      },
    },
    turistas: {
      text: ['Hay dos turistas que quieren «algo típico de aquí». Están señalando mi mochila. {pista} ¿A cuánto?'],
      pistas: {
        bien: ['Llevan calcetines con sandalias y una sonrisa enorme.', 'Han aplaudido al semáforo cuando se ha puesto en verde.'],
        mal: ['Me han pedido el precio por escrito. Con membrete.', 'Traen los precios del año pasado apuntados en la mano.'],
      },
      back: {
        foto: ['Han pagado el doble y me han pedido que les firmara la bolsa.'],
        timo: ['Se han reído y me han enseñado la guía. Página cuarenta y dos. Salgo casi igual.'],
        aqui: ['Vendido al precio de aquí. No se lo podían creer. Yo tampoco.'],
        nada: ['Los he mandado a la catedral. Han vuelto a preguntarme el horario.'],
      },
    },
    familia: {
      text: {
        indica: ['Un matrimonio quiere algo para ver una película de tres horas sin discutir. ¿Qué les doy?'],
        sativa: ['Tres que suben mañana un monte quieren algo «para la cuesta». ¿Qué les doy?'],
      },
      back: {
        ok_indica: ['Se la han llevado en silencio, para ir practicando.'],
        ok_sativa: ['Vendida. Me han contado tres proyectos antes de pagar.'],
        mal_indica: ['Con esa han pintado el pasillo. A las tres de la mañana. De verde.'],
        mal_sativa: ['Se han sentado «un minuto» y ahí siguen. Una señora los ha tapado con una manta.'],
        tibio: ['Dicen que vale, que cumple. Como un paraguas plegable.'],
      },
    },
    lupa: {
      text: ['Se me ha acercado un profesor jubilado. Que si la {cepa} es índica, sativa o «un poco de cada». Si lo clavo, compra {g}.'],
      back: {
        ok: ['Correcto. Ha sacado un pañuelo, se ha secado una lágrima y me ha comprado {g}.'],
        mal: ['No era. Se ha quitado las gafas, las ha limpiado y se ha ido. Eso ha dolido.'],
      },
    },
    enfrente: {
      text: ['Hay otro vendiendo en la acera de enfrente. Me ha saludado y todo. {pista} ¿Qué hago?'],
      pistas: {
        bien: ['Cada vez que le miro, mira el móvil. Lo tiene del revés.', 'Ha preguntado a la del kiosco a qué hora cierra la calle.'],
        mal: ['Tiene tarjeta de puntos. A la décima, una gratis.', 'Se ha traído a su madre. Cobra ella.'],
      },
      back: {
        solo: ['Se ha ido. Le dolían los pies, me lo ha dicho al pasar.'],
        sigue: ['No se va. Ahora además da los buenos días. A mí no me los daban.'],
        fuera: ['Se lo he dicho y se ha ido. Me ha dado las gracias por avisar. Qué majo.'],
        maton: ['{maton} le ha preguntado la hora. Solo eso. Ya no está.'],
        mal: ['Le he dicho que esta acera es nuestra. Dice que él está en la otra. Técnicamente, sí.'],
        guerra: ['Hemos bajado tanto los dos que ha venido gente de otros barrios. Se ha quedado sin nada antes que yo.'],
      },
    },
    coche: {
      text: ['Tengo un coche enfrente que no se mueve. Dentro hay dos. {pista} ¿Me voy?'],
      pistas: {
        bien: ['El que conduce duerme con la boca abierta.', 'Están cantando a voces, con coreografía.', 'Llevan la «L» de novato y el intermitente puesto desde hace media hora.'],
        mal: ['Leen un periódico. El de la semana pasada.', 'La antena es más larga que el coche.', 'El copiloto hace fotos. A mí no. A todo lo que tengo alrededor.'],
      },
      back: {
        librado: ['Ya me había ido cuando han bajado. Han interrogado a la del kiosco. Les ha vendido dos revistas.'],
        lejos: ['Me he ido corriendo de una pareja que buscaba aparcamiento. Se han alegrado del hueco.'],
        esperado: ['He guardado todo y me he puesto a mirar el cielo. Han mirado el cielo también. Se han ido.'],
        rato: ['Media hora sin salir del coche. Estaban acabando de oír un partido.'],
        nada: ['No era nada. Han arrancado a la cuarta y se han ido a empujones.'],
        pillado: ['Eran policías. Uno me ha dicho «buenas». He soltado la bolsa en el «bue».'],
        suerte: ['Han bajado, se han comprado un helado y han vuelto a subir. Yo he envejecido.'],
      },
      solo: ['Había un coche raro enfrente. Me he puesto a estirar a su lado, como si fuera a correr. Se han aburrido antes que yo.'],
    },
    adonde: {
      text: ['{pista} ¿Me muevo?'],
      pistas: {
        bien: [
          'Han cortado la calle por un rodaje. Me han pedido que no mire a la cámara.',
          'Hay un mercadillo justo encima de mi sitio. A mí me han puesto una etiqueta con el precio.',
          'Se ha roto una cañería. Estoy vendiendo con los pantalones remangados.',
          'Están pintando el paso de cebra. Llevo una raya en la espalda.',
          'Hoy todo el que pasa lleva prisa, maleta y auriculares.',
          'Hay una mudanza en la acera. Ya he bajado dos sillas sin saber por qué.',
        ],
      },
      back: {
        lleno: ['Aquí hay gente hasta en las farolas. Voy a toda máquina.'],
        poli: ['He llegado y había dos agentes en mi banco. Les he preguntado la hora y me he ido.'],
        normal: ['Ya he llegado. Hay banco, hay sombra y hay dos clientes. Me sirve.'],
        queda: ['Me quedo. Lo peor ya ha pasado. Lo mejor no sé dónde está.'],
      },
    },
    ambiente: {
      text: ['Acaban de pasar tres con prisa hacia {sitio2}. Dicen que hay {ambiente}. ¿Voy detrás?'],
      back: {
        lleno: ['Hay tanta gente que le he vendido a uno que solo quería pasar.'],
        vacio: ['No había nada. Era ayer. El cartel lo pone bien grande.'],
        oido: ['Me he quedado. Ha vuelto un cliente de allí con confeti en el pelo.'],
        mejor: ['Bien hecho. Dicen que allí ya estaban recogiendo las sillas.'],
      },
    },
    tele: {
      text: ['Me han puesto un micrófono delante. Quieren saber qué opino del barrio. ¿Qué opino?'],
      back: {
        bache: ['He hablado del bache con tanta pasión que la periodista ha ido a pisarlo.'],
        madre: ['He saludado a mi madre. Ha llamado a la tele para que lo repitan.'],
        visto: ['He salido muy bien. Me ha reconocido un policía. Quería un autógrafo. Y mi nombre completo.'],
        vete: ['Me he apartado. Han entrevistado a la del kiosco. Cuarenta minutos.'],
      },
    },
    compra: {
      text: ['Hay una señora con un carro en el portal y el ascensor estropeado. Me mira. Mira el carro. Me vuelve a mirar. ¿Se lo subo?'],
      back: {
        patrulla: ['Arriba. Me ha enseñado un cuaderno con las horas a las que pasa la patrulla. Empieza en 1994.'],
        caldo: ['Arriba. He bajado con dos croquetas y una bufanda que tenía a medias.'],
        cobra: ['Me ha dado los 5 € y un consejo: que no cobre por estas cosas.'],
        no: ['Se lo ha subido el de la panadería. Ahora él es «ese hombre tan majo».'],
      },
      solo: ['He subido una compra a un cuarto. Pesaba como un mueble. A cambio, sé a qué hora pasa la patrulla.'],
    },
    perro: {
      text: ['Hay un perro que no me quita ojo. Me he movido dos veces y él también. {pista} ¿Qué hago?'],
      pistas: {
        bien: ['Tiene las patas cortísimas y mucha seguridad.', 'Ha traído una pelota y me la ha dejado en los pies.'],
        mal: ['Su dueño le habla de usted.', 'Ha olido a cuatro personas y en la quinta, que soy yo, se ha parado.'],
      },
      back: {
        socio: ['Le he dado media croqueta. Ahora viene la gente a verle a él y me compra a mí. No me quejo.'],
        huele: ['El perro ha dicho lo que tenía que decir y se ha sentado. He dejado la mochila en el suelo y me he ido en dirección contraria.'],
        librado: ['Me he alejado tarareando. El perro ha ladrado una vez, por educación.'],
        sigue: ['Me ha seguido tres calles. Le he explicado que no. Ha ladeado la cabeza.'],
        pie: ['Ahí sigue. Me ha adoptado. No me ha preguntado.'],
      },
    },
    bici: {
      text: ['Me ofrecen una bici por {n}, sin papeles y sin frenos. {cliente} tenía una igual hasta ayer. ¿La compro?'],
      back: {
        devuelve: ['Devuelta. {cliente} me ha dado las gracias en tres idiomas. Uno se lo ha inventado.'],
        mia: ['Mía. Ahora llego antes a los sitios. Parar es otra cosa.'],
        vista: ['Me he cruzado con {cliente} yendo en su bici. Me ha dicho «bonita bici». Se la he dado allí mismo.'],
        nada: ['No la he tocado. La ha comprado otro, ha dado una vuelta y la ha devuelto.'],
      },
    },
    cartera: {
      text: ['Hay una cartera en el suelo. Lleva {n}, tres tarjetas de puntos y la foto de un gato con gorro. ¿Qué hago con ella?'],
      back: {
        amigo: ['Era de {nuevo}. Me ha invitado a un café y me ha preguntado en qué ando. Se lo he dicho bajito. Vuelve mañana.'],
        respeto: ['Era del conductor del autobús. Ha parado entre dos paradas para darme las gracias. Han aplaudido los de dentro.'],
        bar: ['En el bar. Han preguntado a voces por «la cartera del gato» y ha venido su dueña antes de acabar la frase.'],
        queda: ['Me lo he quedado. La foto del gato la he dejado. No he podido con la foto.'],
        cano: ['Detrás de la foto pone «Propiedad del agente Cano». Se refiere al gato. Ya está preguntando.'],
      },
    },
    vecina: {
      text: ['Ha bajado la del primero en bata. Dice que así no hay quien se eche la siesta. ¿Qué le digo?'],
      back: {
        dulce: ['Le han encantado. Me ha preguntado si mañana también pienso molestar.'],
        perdon: ['Le he pedido perdón. Me ha corregido la postura.'],
        policia: ['Ha llamado de verdad. Me ha descrito con mucho detalle. Hasta me ha sacado guap{o}.'],
        hermana: ['Ha llamado a un programa de la radio. Está en espera.'],
      },
    },
    ligue: {
      text: ['Me han dado un número de teléfono en una servilleta. Pone «ahora o nunca». ¿Puedo irme un rato?'],
      back: {
        vuelve: ['Ya estoy. Hemos compartido una tortilla. Con cebolla. Hay futuro.'],
        tarda: ['Voy. Me he peinado con agua de la fuente. Deséame suerte.'],
        dia: ['He vuelto. Llevo la chaqueta de otra persona y no sé qué hora es.'],
        vende: ['Ha venido, ha vendido cuatro bolsas y me ha dejado el cambio ordenado. Me caso.'],
        interesante: ['Se ha quedado cinco minutos. Ha dicho «ah» tres veces, cada vez más bajito.'],
        no: ['Le he dicho que estoy trabajando. Dice que eso le gusta en la gente. Y se ha ido.'],
      },
    },
    lluvia: {
      text: ['Llueve de lado. Llevo las bolsas secas y todo lo demás empapado. ¿Qué hago?'],
      back: {
        bar: ['En el bar, al lado del radiador. He vendido tres y me han adoptado los del mus.'],
        paraguas: ['Comprado. Se me ha dado la vuelta en la primera esquina. Ahora recojo agua.'],
        negocio: ['Me han comprado el paraguas por {m}. Es mejor negocio que lo nuestro. No se lo digas a nadie.'],
        aguanta: ['He aguantado. Se me ha encogido la chaqueta conmigo dentro.'],
      },
    },
    hambre: {
      text: ['Ha pasado uno con una empanada y le he seguido dos calles sin darme cuenta. ¿Cojo {n} para comer?'],
      back: {
        si: ['He comido. Hasta la calle huele mejor.'],
        luego: ['Vale. Voy a mirar el escaparate de la pastelería. Solo mirar.'],
      },
    },
    apuesta: {
      text: ['Uno que pasaba con un balón se juega {n} a que encesta desde la esquina. {pista} ¿Le digo que sí?', 'Hay {n} encima de un banco y uno señalando la canasta de la plaza, que está lejísimos. {pista} ¿Acepto la apuesta?'],
      pistas: {
        bien: ['Se ha atado una zapatilla con la otra.'],
        mal: ['Le han traído una silla para que descanse entre tiro y tiro.'],
      },
      back: {
        gana: ['La pelota está en un tejado. {n} para casa. Ahora buscamos una escalera entre los dos.'],
        pierde: ['Dentro. Ha dado dos botes en el aro, para darme esperanzas. {n} menos.'],
        ojosno: ['Dice que con los ojos cerrados solo duerme.'],
        no: ['He pasado. La ha metido y ha saludado al público. Había público.'],
      },
    },
    video: {
      text: ['Estoy saliendo en un directo. Lo sé porque me saludan desde un balcón con el móvil en la mano. ¿Qué hago?'],
      back: {
        borra: ['Lo ha quitado. Me ha hecho un corazón con las manos. Le he hecho otro. Me ha salido un pato.'],
        deja: ['No lo quita. Dice que soy «el toque de barrio». Ya lo han visto mil.'],
        vete: ['Me he salido del plano. En los comentarios preguntan por mí.'],
        famoso: ['Me han puesto música triste por detrás. Ahora la gente me compra con cara de pena.'],
      },
    },
    borracho: {
      text: ['Un señor que ha salido del bar me está dando consejos para la vida. Muy buenos, pero muy de cerca. ¿Qué hago?'],
      back: {
        casa: ['Entregado. Me ha dado la mano, las gracias y las llaves de casa. Las llaves se las he devuelto.'],
        cuenta: ['Le he dicho que sí a todo. Me ha contado a qué hora pasa la patrulla y me ha metido {n} en el bolsillo «para un helado».'],
        canta: ['Se ha arrancado por una copla. Se han abierto ventanas. No era para aplaudir.'],
        maton: ['Se ha ido del brazo de {maton}. Le va contando la mili.'],
      },
    },
    ex: {
      text: ['Mi ex viene hacia aquí con su pareja nueva. Traen un perro. El perro era mío. ¿Qué hago?'],
      back: {
        vete: ['Ya estoy en {otro}. Aquí solo hay desconocidos. Qué maravilla.'],
        huye: ['He intentado irme con naturalidad. He tropezado con naturalidad.'],
        sonrie: ['He sonreído y he dicho «qué bien os veo». Me merezco un premio.'],
        raro: ['He sonreído sin parpadear. Se han cambiado de acera.'],
        vende: ['Vendido. Mi ex ha pagado y yo he dicho «gracias por su compra». Impecable.'],
        cae: ['He ido a venderles y se me ha olvidado el precio, la bolsa y cómo me llamo.'],
      },
    },
    kiosco: {
      text: ['Dice la del kiosco que desde que estoy yo no vende ni un horóscopo. Que compre algo o que me aparte. ¿Qué hago?', 'La del kiosco ha salido con una cinta métrica. Dice que le como medio escaparate. ¿Qué hago?'],
      back: {
        compra: ['He comprado el fascículo uno de una colección. Son sesenta. A cambio, vigila.'],
        corre: ['Me he apartado. Ahora le tapo la puerta al de los zapatos. Ya viene.'],
        nada: ['Le he dicho que se ven igual. Me ha hecho una demostración. No se ven.'],
      },
    },
    domino: {
      text: ['En la plaza falta uno para el dominó y me han señalado con un bastón. ¿Voy?'],
      back: {
        patrulla: ['Juegan fatal y hablan muchísimo. Ya sé a qué hora pasa la patrulla y quién se casa.'],
        amigo: ['He ganado dos y he perdido una. El de la boina me manda a {nuevo}. Dice que es de confianza y de mal perder.'],
        nada: ['Una partida entera y solo me han contado operaciones. De rodilla, casi todas.'],
        no: ['Les he dicho que luego. Me han guardado el sitio con una boina.'],
      },
    },
    mochila: {
      text: ['Hay una mochila sola en la parada. Llevo un rato mirándola. {pista} ¿Qué hago?'],
      pistas: { tictac: ['He pegado la oreja y dentro hay un reloj. O algo que imita a un reloj.'], mueve: ['Acaba de estornudar.'], nombre: ['En el bolsillo de fuera hay una tarjeta del bar. Detrás pone «Manolo».'] },
      back: {
        reloj: ['Era un despertador. Ha sonado justo al abrirla. He perdido dos años de vida.'],
        gato: ['Un gato. Ha salido, me ha olido la mano y se ha vuelto a meter. Nos lo quedamos. Se llama {gato}.'],
        manolo: ['Era la de Manolo, el del bar. Llevaba las llaves de todo. Nos ha puesto una tortilla.'],
      },
    },
    cartel: {
      text: ['He pensado en poner un cartel con el horario. «Cerrado los lunes». ¿Lo cuelgo?'],
      back: {
        vuelvo: ['Puesto. He tenido que irme cinco minutos de verdad, para que no fuera mentira.'],
        no: ['Vale. Lo uso de abanico.'],
        vale: ['Puesto. Una señora me ha corregido una tilde con el boli. Queda mejor.'],
      },
    },
    resena: {
      text: ['Dice un cliente que me merezco cinco estrellas. Que las pone ahora mismo, en internet y con mi cara. ¿Le digo que sí?', 'Me han pedido permiso para escribir una opinión sobre mí. Con foto y mapa. ¿Le digo que sí?'],
      back: {
        amigo: ['Ha venido {nuevo} de su parte. Dice que le han hablado de mí «con lágrimas en los ojos».'],
        boca: ['Lo está contando en la cola del banco. Vocalizando mucho.'],
        no: ['Le he dicho que no. Me ha dado las cinco estrellas en mano. Son pegatinas.'],
        si: ['Publicada. «Un sitio con encanto. El baño, inexistente». La siguiente opinión es de un sargento.'],
      },
    },
    musico: {
      text: ['Tengo a un músico tocando a mi lado. Lleva gorra, funda y una sola canción. {pista} ¿Qué hago?'],
      pistas: { bien: ['Hay una pareja bailando y, detrás, tres esperando para comprar.'], mal: ['Un señor le ha ofrecido dinero por parar.'] },
      back: {
        corro: ['Con la propina ha sacado una pandereta. Esto ya es una fiesta. No doy abasto.'],
        peor: ['Ha cogido el dinero y ha sacado una armónica. Toca las dos cosas a la vez.'],
        pena: ['Se ha ido. La gente ha aplaudido y se ha ido detrás. Toda.'],
        paz: ['Se ha llevado la música a otra parte. Ha bajado un señor a invitarme a un vermú.'],
        nada: ['Con los tapones le he vendido una bolsa a uno que preguntaba por el metro.'],
      },
    },
    agua: {
      text: ['La {cepa} de {cuarto} está de capa caída. Se le ha caído una hoja y todo. {pista} ¿Qué hago?'],
      pistas: { bien: ['Levanto la maceta con un dedo.', 'La tierra cruje.'], mal: ['Sale agua por debajo de la maceta.', 'Huele a río.'] },
      back: {
        bebe: ['Ha bebido y se ha puesto recta. Me ha dado hasta vergüenza haberla tenido así.'],
        charco: ['Ya tenía agua. Ahora tiene más. Estoy con la fregona.'],
        seca: ['La he dejado en paz y al rato estaba con las hojas arriba. Se ve que molestaba yo.'],
        peor: ['No era eso. Está más mustia. Y yo también.'],
        habla: ['Le he contado lo del alquiler. Ahora estamos mustios los dos.'],
      },
      solo: ['He pasado por {cuarto} y la {cepa} estaba pidiendo algo. Le he dado lo que pedía. No me preguntes cómo lo sé.'],
    },
    musica: {
      text: ['Tengo la radio puesta en el cuarto y la {cepa} parece que escucha. ¿Qué emisora le dejo?'],
      back: {
        ok: ['Ha crecido mientras la miraba. O me he movido yo. Pero le gusta.'],
        mal: ['Nada. He visto disfrutar más a una farola.'],
      },
    },
    olor: {
      text: ['El del segundo ha subido la escalera con los ojos cerrados y olisqueando. Se ha parado en nuestra puerta. ¿Qué le digo?'],
      back: {
        filtro: ['Puesto. Ya solo huele a escalera. Y la escalera, a lejía.'],
        romero: ['Una ramita en cada escalón. Me han preguntado si montamos un asador.'],
        lio: ['Con el romero huele a que escondemos algo con romero.'],
        tomates: ['Tomateras, le he dicho. Me ha dado consejos sobre el riego. Buenísimos, por cierto.'],
        pueblo: ['Le he dicho que son tomateras y ha preguntado de qué clase. Me he quedado en blanco.'],
      },
    },
    semilla: {
      text: ['En el fondo del saco de tierra había una semilla. Nosotros no hemos sido. ¿La planto?'],
      back: {
        voy: ['En tierra. Le he puesto un palito con una interrogación.'],
        tomate: ['La semilla rara ha salido pimiento. Pica. Hemos llorado todos.'],
        guarda: ['Guardada en una caja de cerillas. Con nombre y apellidos: «Semilla Rara».'],
        tira: ['Tirada por la ventana. Ya veremos qué sale en la acera.'],
      },
    },
    gato: {
      text: ['Ha entrado un gato por la ventana, ha dado una vuelta y se ha tumbado encima de los guantes. Como si pagara alquiler. ¿Qué hago?'],
      back: { queda: ['Decidido: se queda. Se llama {gato}. Ya tiene caja, manta y opiniones.'] },
    },
    bicho: {
      text: ['Hay algo andando por la {cepa}. Tiene seis patas y muchísima prisa. ¿Qué hago?', 'A la {cepa} le ha salido un punto. El punto se mueve. ¿Qué hago?'],
      back: {
        mira: ['Había dos, de paseo. Los he bajado al parque.'],
        remedio: ['Echado. Huele a limón y a victoria.'],
        solo: ['Era una mariquita. Se ha dejado hacer una foto.'],
        muchos: ['Ha vuelto con la familia. Y con maletas.'],
      },
    },
    nombre: {
      text: ['La {cepa} de {cuarto} ya es más alta que yo. Habrá que llamarla de alguna forma. ¿Le pongo nombre?', 'Se me mezclan las plantas al hablar. ¿Puedo bautizar a la {cepa} de {cuarto}?'],
      back: {
        si: ['Se llama Doña Rogelia. Exige respeto.', 'Le he puesto Paloma. Cada vez que paso me da en la cara.'],
        no: ['Vale. Le he dicho que somos compañeros de trabajo y ya está.'],
      },
    },
    gatobillete: {
      text: ['{gato} me ha dejado {n} en la zapatilla. Otros gatos traen ratones. ¿Qué hago?'],
      back: {
        lata: ['Se la ha comido, se ha lavado la cara y ha mirado la puerta. Creo que se va a trabajar.'],
        siesta: ['Le he seguido hasta un escaparate de pescado. Llevamos los dos veinte minutos mirando una merluza.'],
        guarda: ['Guardado. Se ha sentado encima de la caja. No se fía.'],
      },
    },
    gatomesa: {
      text: ['{gato} se ha metido en la caja de las bolsas y no deja sacar ni una. ¿Qué hago?'],
      back: { mueve: ['Lo he cogido en brazos, se ha puesto blando y se me ha escurrido. Está donde estaba.'] },
    },
    ruido: {
      text: ['Al frenar, el coche suena como un pato. Al acelerar, como dos. ¿Qué hago?'],
      back: {
        taller: ['Arreglado. Era una castaña en el tubo de escape. Me la han dado en una bolsita.'],
        tu: ['Le he dado un golpe donde los dan en las películas. Ha funcionado. No sabría repetirlo.'],
        radio: ['Radio a tope. El de delante se ha puesto a bailar.'],
      },
    },
    sirena: {
      text: ['Se ha puesto un coche de policía a mi lado en el semáforo. El que conduce me mira la tapicería. ¿Qué hago?'],
      back: {
        saluda: ['Me ha devuelto el saludo y me ha dejado pasar. Qué gente más educada hay en los semáforos.'],
        canta: ['He cantado. Ha subido la ventanilla. Muy despacio.'],
        mira: ['He desafinado en el estribillo y ha sacado una libreta.'],
        salida: ['Llevo un rato dando vueltas a una rotonda con mucha calma. Ya me saluda el jardinero.'],
      },
    },
    autostop: {
      text: ['En la cuneta hay uno con una maceta enorme y el pulgar levantado. La maceta lleva sombrero. ¿Paro?'],
      back: {
        calla: ['Ni mu. Se ha pasado el viaje mirando a la planta. La planta miraba por la ventanilla.'],
        sigue: ['He seguido. Por el retrovisor parecían una pareja.'],
      },
    },
    primo: {
      text: ['Hay uno en la puerta que dice que es tu primo. «El primo», sin nombre. Trae un melón. ¿Le dejo pasar?', 'Ha venido alguien con un melón y muchas ganas de verte. Dice que sois familia. ¿Abro?'],
      back: {
        tia: ['Ha dicho «Mari» y ha cerrado un ojo. No ha colado. Con los nervios se ha dejado el melón.'],
        no: ['Se ha ido diciendo que ya no somos los que éramos. No éramos nada.'],
      },
    },
    pulso: {
      text: ['Hay uno que dice que en esta calle nadie le gana un pulso. Me está mirando a mí. ¿Qué hago?'],
      back: {
        gana: ['Ganado. Ha pedido hielo y mi horario.'],
        pierde: ['He perdido. Dice que he aguantado más que su cuñado. Su cuñado es contable.'],
        dejanada: ['Me he dejado ganar tan bien que casi me lo creo.'],
        no: ['He dicho que no. Se ha echado un pulso a sí mismo. Ha ganado.'],
      },
    },
    factura: {
      text: ['Nos reclaman {n} de una empresa que se llama «Suministros y Más». {pista} ¿La pago?'],
      pistas: { bien: ['Han puesto hasta la hora a la que lo trajeron.'], mal: ['Al teléfono le falta un número.', 'Está escrita a boli. Con dos colores.'] },
      back: {
        eran: ['He preguntado. Eran los focos. {n} pagados y me han dado las gracias por llamar. Dos veces.'],
        timo: ['He llamado y me han dicho «¿cuela?». No ha colado.'],
        bien: ['Rota. La papelera también se ha quedado a gusto.'],
      },
    },
    sobran: {
      text: ['Cuadra todo menos una cosa: sobran 3,20 €. Prefiero que falten, que eso se entiende. ¿Qué hago?'],
    },
    wifi: {
      text: ['Va lento el wifi porque lo usa media escalera. El del tercero tiene el suyo y se llama «Policía Nacional 5G». ¿Qué hago?'],
      back: { clave: ['Cambiada. Han salido tres vecinos al rellano a la vez, con el móvil en alto.'] },
    },
    cafe: {
      back: { te: ['He hecho té. Alguien ha dicho «qué bien». Nadie sabe quién ha sido y todos le buscamos.'], agua: ['He bebido agua. Tres vasos. Sigo pensando en el café.'] },
    },
  };
  // Junta las listas que se llaman igual
  const join = (into, from) =>
    Object.keys(from).forEach((k) => {
      if (Array.isArray(from[k])) into[k] = (into[k] || []).concat(from[k]);
      else join(into[k], from[k]);
    });
  Object.keys(MORE).forEach((kind) => join(KINDS[kind], MORE[kind]));

  // --- LAS NORMAS DE LA CASA: lo que ya no te preguntan ---
  // De cada una, cómo se titula en el corcho y cómo te lo cuenta quien la ha seguido. Lo que falta aquí se pregunta siempre
  const RULES = {
    fiado: ['Si piden fiado', '{cliente} se lo quería llevar fiado'],
    moroso: ['Si aparece alguien que nos debe dinero', 'Ha aparecido {cliente}, que nos debe {n}'],
    regateo: ['Si regatean', '{cliente} ha intentado regatear'],
    queja: ['Si se quejan de una bolsa', '{cliente} se ha quejado de la última bolsa'],
    cumple: ['Si es el cumpleaños de un cliente', 'Hoy cumple años {cliente}'],
    nuevo: ['Si viene alguien de parte de un cliente', 'Ha venido alguien que dice conocer a {cliente}'],
    billete: ['Si pagan con un billete de 50', '{cliente} ha sacado un billete de 50'],
    trueque: ['Si ofrecen cosas en vez de dinero', '{cliente} me ofrecía {cosa} en vez de dinero'],
    pena: ['Si viene una peña entera', 'Ha venido una peña entera'],
    turistas: ['Si vienen turistas', 'Han venido unos turistas'],
    enfrente: ['Si alguien se pone a vender enfrente', 'Se ha puesto uno a vender enfrente'],
    coche: ['Si se para un coche raro', 'Se ha parado un coche raro enfrente'],
    ambiente: ['Si hay ambiente en otro sitio', 'Me han dicho que en {sitio2} había ambiente'],
    tele: ['Si preguntan los de la tele', 'Me ha parado una periodista'],
    compra: ['Si alguien va cargado con la compra', 'Una señora quería que le subiera la compra'],
    perro: ['Si un perro no te quita ojo', 'Un perro no me quitaba ojo'],
    bici: ['Si venden una bici que no es suya', 'Me vendían una bici clavada a la de {cliente}'],
    cartera: ['Si encuentras una cartera', 'Me he encontrado una cartera'],
    vecina: ['Si se quejan los vecinos', 'Se ha quejado la del primero'],
    ligue: ['Si quieres salir antes por amor', 'He conocido a alguien en la parada del bus'],
    lluvia: ['Si se pone a llover', 'Se ha puesto a llover'],
    hambre: ['Si te entra hambre', 'Me ha entrado hambre'],
    apuesta: ['Si proponen una apuesta', 'Me han propuesto una apuesta'],
    video: ['Si te están grabando', 'Salía de fondo en un vídeo'],
    borracho: ['Si alguien ha bebido de más', 'Uno que salía del bar no me soltaba'],
    ex: ['Si aparece tu ex', 'Ha aparecido mi ex'],
    kiosco: ['Si se queja la del kiosco', 'La del kiosco dice que le tapo las revistas'],
    domino: ['Si te guardan sitio en el dominó', 'Me habían guardado sitio en el dominó'],
    mochila: ['Si hay una mochila sin nadie', 'Había una mochila en el banco, sin nadie'],
    cartel: ['Si quieres poner un cartel', 'Me apetecía poner un cartel'],
    resena: ['Si quieren dejarnos una reseña', 'Un cliente quería dejarme una reseña'],
    musico: ['Si se te pone un músico al lado', 'Se me ha puesto un músico al lado'],
    agua: ['Si una planta tiene mala cara', 'La {cepa} de {cuarto} tenía mala cara'],
    musica: ['Si ponéis música a las plantas', 'Le he puesto música a la {cepa}'],
    olor: ['Si un vecino nota el olor', 'El del segundo dice que huele a campo'],
    semilla: ['Si encuentras una semilla sin nombre', 'He encontrado una semilla sin nombre'],
    gato: ['Si entra un gato', 'Se ha metido un gato en el local'],
    bicho: ['Si ves un bicho en una planta', 'He visto un bicho en la {cepa}'],
    nombre: ['Si quieres ponerle nombre a una planta', 'Le quería poner nombre a la {cepa}'],
    tijeras: ['Si las tijeras están sucias', 'Han vuelto a cortar jamón con las tijeras'],
    visita: ['Si viene tu familia a verte', 'Ha venido mi madre a verme'],
    gatobillete: ['Si el gato trae un billete', '{gato} ha venido con un billete'],
    gatomesa: ['Si el gato no deja trabajar', '{gato} no me dejaba trabajar'],
    multa: ['Si os ponen una multa', 'Me han puesto una multa'],
    lavado: ['Si el coche está sucio', 'El coche estaba para lavarlo'],
    reserva: ['Si se enciende la luz de la gasolina', 'Se ha encendido la luz de la gasolina'],
    peaje: ['Si falta suelto para el peaje', 'Me faltaba suelto para el peaje'],
    cabras: ['Si hay un rebaño en la carretera', 'Había un rebaño en la carretera'],
    silla: ['Si te cansas de estar de pie', 'Me dolían los pies de tanta puerta'],
    paquete: ['Si llega un paquete que no es nuestro', 'Ha venido un mensajero con un paquete que no es nuestro'],
    sonrisa: ['Si se te queda cara de enfado', 'Se me había quedado cara de enfado'],
    banco: ['Si el banco hace preguntas', 'Han preguntado los del banco'],
    tecla: ['Si falla la calculadora', 'A la calculadora no le iba el 7'],
    bata: ['Si te falta ropa de trabajo', 'Me hacía falta una bata'],
    olorraro: ['Si huele raro en el laboratorio', 'Olía raro en el laboratorio'],
    clave: ['Si la contraseña es fácil', 'La clave del ordenador era «1234»'],
    ruido: ['Si el coche hace ruido', 'El coche hacía «ñec»'],
    sirena: ['Si se te pone la policía al lado', 'Se me ha puesto la policía al lado'],
    autostop: ['Si hay alguien haciendo autostop', 'Había uno haciendo autostop con una planta'],
    primo: ['Si viene alguien y dice que es familia mía', 'Ha venido uno con un melón. Dice que es familia tuya'],
    pulso: ['Si te retan a un pulso', 'Me han retado a un pulso'],
    puerta: ['Si chirría la puerta', 'La puerta chirriaba'],
    factura: ['Si llega una factura rara', 'Ha llegado una factura rara de {n}'],
    sobran: ['Si sobra dinero al hacer la caja', 'Me sobraban 3,20 €'],
    wifi: ['Si un vecino usa nuestro wifi', 'Un vecino estaba usando nuestro wifi'],
    cafe: ['Si se acaba el café', 'Se ha acabado el café'],
    letrero: ['Si quieres poner un letrero', 'Quería poner un letrero en el laboratorio'],
  };
  // Las respuestas que cambian con cada caso, dichas de forma que valgan para todos
  const PLAIN = { 'enfrente.maton': 'Que vaya un matón contigo', 'coche.vete': 'Vete a otro sitio', 'borracho.maton': 'Que lo lleve un matón', 'musico.sigue': 'Dale algo y que siga', 'musico.fuera': 'Dale algo y que se vaya' };
  // Cuando siguen una norma. paso: lo que ha pasado. que: lo que pone
  const RULED = [
    '{paso}. Según el corcho: «{que}».',
    '{paso}. He mirado el corcho y pone «{que}».',
    '{paso}. En el corcho está claro: «{que}».',
    '{paso}. No te lo pregunto, que está en el corcho: «{que}».',
    '{paso}. Lo de siempre: «{que}».',
  ];
  // Al clavar una norma nueva
  const PINNED = [
    'Clavado en el corcho. Con chincheta roja, que impone más.',
    'Puesto. He quitado una foto de 1994 para hacer sitio.',
    'Apuntado. Una cosa menos que preguntarte.',
    'Clavado. Lo he leído en voz alta para todo el local.',
    'Hecho. He subrayado «siempre» dos veces.',
    'Puesto. Con mi letra, así que igual surgen dudas.',
    'Clavado. Ya parecemos una empresa.',
    'Puesto al lado del menú del bar, que es lo que más se lee.',
    'Clavado. He gastado la última chincheta buena.',
    'Apuntado. Le he hecho un marco con rotulador.',
  ];

  IC.LiveData = { KINDS, LATE, GO, FACE, FACED, HELP, HELPED, HOLA, CATS, RULES, PLAIN, RULED, PINNED };
})(window);
