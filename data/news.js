// Imperio Criminal — data/news.js
// Las novedades: lo que ha ido cambiando en el juego, contado para quien juega (las enseña ui/fresh.js).
// Al publicar algo que se note jugando, una entrada más arriba del todo, con un id que no se haya usado nunca.
// era: desde qué era se nota, si no es desde el principio. coop: si es cosa de jugar con más gente.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  IC.News = [
    {
      id: 'otrapuerta', day: '2027-01-02', era: 0, coop: true, title: 'Jugar juntos vuelve a funcionar',
      lines: ['El servidor que os junta cambió sus normas y no dejaba entrar en las salas. Ya está arreglado.', 'Y si vuelve a fallar, el juego entra solo por otro camino. Actualizad todos el juego antes de jugar.'],
    },
    {
      id: 'encargaventa', day: '2026-12-29', era: 1, title: 'Tú decides qué vende cada uno',
      lines: ['Puedes encargar a cada chaval qué hierba vende y cuántos gramos, desde su ficha o desde el almacén. Lo encargado no lo toca nadie más.', 'Cuando termina te escribe con lo que ha sacado. También puedes darle una para siempre.', 'En el almacén eliges si lo que no encargues se vende o se guarda. Lo que tenías reservado sigue reservado.'],
    },
    {
      id: 'relevo', day: '2026-12-29', era: 0, title: 'Tu partida, en cualquier aparato',
      lines: ['En «Mis partidas» puedes pasar una partida a tu móvil o a otro ordenador con un código, y seguir donde estabas.', 'Si juegas en la partida de otro, se te guarda una copia: puedes seguirla con tu personaje aunque esa persona no esté.', 'Al entrar desde otro aparato puedes elegir al personaje que ya tenías.'],
    },
    {
      id: 'ojobolsa', day: '2026-12-29', era: 0, title: 'Lo de más y lo de menos se nota',
      lines: ['Que un cliente note el peso depende de cuánto te pases y de cómo es. Un pellizco se le escapa a casi todos; un tercio de más, a casi nadie.', 'Los hay que ni miran la bolsa y los hay que lo pesan todo. En la mesa de embolsar te dice cuál es cada uno.'],
    },
    {
      id: 'opinan', day: '2026-12-29', era: 0, title: 'Cada cliente opina a su tiempo',
      lines: ['Unos te escriben nada más probarla, otros esa noche, otros al día siguiente y otros a los días.', 'Y lo que te dicen cuadra: con el rato que ha pasado, con cuánta se llevó, con si es su primera vez y hasta con el tiempo que hace.'],
    },
    {
      id: 'basura', day: '2026-12-29', era: 0, title: 'La basura',
      lines: ['En la mochila y en el almacén hay un cubo de basura. Tócalo, elige cuánto y tira lo que solo te quita sitio.', 'Con el ratón también puedes arrastrar las cosas hasta el cubo.'],
    },
    {
      id: 'entendidos', day: '2026-12-29', era: 0, title: 'Quien sabe, sabe',
      lines: ['Cuando un cliente habla de una variedad ya no se equivoca: dice bien si es de interior o de exterior, a qué huele y qué efecto tiene.'],
    },
    {
      id: 'cambiazo', day: '2026-12-28', era: 0, title: 'El cambiazo',
      lines: [
        '¿Llegas a la cita y ya no te queda lo que pidió? Si llevas otra variedad, puedes intentar colársela.',
        'Quien entiende mucho puede verlo ahí mismo e irse sin comprar. Los demás, si acaso, lo notan al probarla.',
        'Si abusas de la misma persona, cada vez es más fácil que lo note. Y si te pilla, se fía menos de ti.',
      ],
    },
    {
      id: 'habilidades', day: '2026-12-28', era: 0, title: 'Tus habilidades, en papel',
      lines: [
        'La ficha de habilidades es ahora una hoja dibujada: toca una y verás cómo mejorarla y lo que te da.',
        'Una marca verde dice que hoy ya has cumplido, y una roja, que hoy toca o pierdes la racha.',
        'Se acabaron las barras blancas a un lado de las ventanas.',
      ],
    },
    {
      id: 'armario', day: '2026-12-28', era: 0, title: 'El armario, lleno',
      lines: [
        'Hay 57 piezas nuevas para hacer tu cara: cabezas, ojos, narices, bocas, peinados, ropa y gafas.',
        'Y ocho cosas para la cabeza: boina, gorro de pescador, pañuelo, sombrero de paja, gorra del revés, cascos, casco de moto y cinta.',
        'Con sombrero, la melena sale por debajo del ala y se ven las orejas.',
        'En cooperativo, la cara de los demás se ve aunque alguien no haya actualizado el juego.',
      ],
    },
    {
      id: 'piezascara', day: '2026-12-28', era: 0, title: 'Más caras distintas',
      lines: [
        'Ocho peinados nuevos: tupé, moño samurái, tazón, mullet, trenzas, ricitos, melena a un lado y corte recto.',
        'Doce barbas más, desde la sombra de un día hasta la barba larga, y cuatro prendas nuevas.',
        'Algún vecino ha pasado por la peluquería.',
      ],
    },
    {
      id: 'hombremujer', day: '2026-12-28', era: 0, title: 'Hombre o mujer',
      lines: [
        'Al hacer tu cara eliges primero hombre o mujer, y solo salen piezas que pegan. Al azar, igual.',
        'Si cambias de uno a otro y vuelves, tu cara está como la dejaste.',
        'La cara que ya tenías no cambia.',
      ],
    },
    {
      id: 'gorros', day: '2026-12-28', era: 0, title: 'Los gorros, en su sitio',
      lines: [
        'La capucha recoge toda la melena, y con sombrero, gorra o gorro el pelo sale por debajo.',
        'La coleta, el moño y las rastas ya no dejan ver el cráneo por los lados.',
        'El pelo, los gorros, la barba y la ropa se ajustan a la cabeza que elijas, y la ropa ya no tapa la mandíbula.',
        'La barba de tres días ahora está en Barbas.',
        'Vale para tu cara y para la de todo el barrio. No hace falta que cambies nada.',
      ],
    },
    {
      id: 'reformas', day: '2026-12-28', era: 1, title: 'Tu local se reforma de verdad',
      lines: [
        'Desde el nivel 4, el almacén, tu cuarto y el despacho de tu local se ven reformados. El garaje, también desde el nivel 4.',
        'La mesa del laboratorio con el mejor equipo estrena sala.',
        'Al repasar una tanda, lo que ha salido mal se ve pintado: bolsas rotas, botes sin tapón y pastillas partidas.',
      ],
    },
    {
      id: 'pintados3', day: '2026-12-28', era: 0, title: 'Sitios nuevos para los encargos',
      lines: [
        'El desguace, la nave del polígono, el reservado, la trastienda del garito y la carretera tienen su propio dibujo en encargos y misiones.',
        'Con las mejores lámparas, tu armario se ve reformado por dentro.',
        'Y si le compras el invernadero a Nico, la parcela se cubre de verdad.',
      ],
    },
    {
      id: 'pintados2', day: '2026-12-28', era: 1, title: 'La clínica, el bar y la carretera',
      lines: [
        'La clínica y el bar tapadera se ven por dentro, y tus coches viajan de noche por una carretera de verdad.',
        'En el laboratorio, el reloj, el paño y los tubos son nuevos. Las cajas de material están en su estantería y Gramo duerme en su cojín.',
        'Los fardos de un kilo y la hierba suelta en bandeja también están pintados.',
      ],
    },
    {
      id: 'vuela', day: '2026-12-28', era: 1, title: 'El avión, por el aire',
      lines: ['Cuando mandas algo en avión, ya no va rodando por la carretera: lo ves volar de noche, entre nubes. Y en el laboratorio, los cacharros se apoyan de verdad en la mesa y las bolsas están tumbadas.'],
    },
    {
      id: 'pintados', day: '2026-12-28', era: 1, title: 'Coches, garaje y locales pintados',
      lines: [
        'Los coches de la empresa, la avioneta y tu garaje están pintados a mano, cada uno con sus golpes y su óxido.',
        'La barbería, la caseta del puerto y el local de los Perros ya tienen su propio sitio cuando vas a tratar.',
        'En el laboratorio, el matraz, la garrafa, la prensa y la bandeja también son nuevos, y cogen el color de lo que prepares.',
      ],
    },
    {
      id: 'gestoslado', day: '2026-12-28', title: 'El móvil, con un dedo',
      lines: [
        'Para guardar el móvil, deslízalo a un lado desde cualquier parte de la pantalla. En la pantalla de inicio también vale hacia arriba o hacia abajo. La X sigue donde estaba.',
        'Si ya estás en la pantalla de inicio, también se guarda tocando la barra de abajo.',
        'Los avisos se quitan deslizándolos a un lado o hacia arriba.',
      ],
    },
    {
      id: 'mapaentero', day: '2026-12-28', title: 'El mapa, bien encuadrado',
      lines: ['Ya no asoma la pantalla de detrás al abrirlo, los nombres no se pisan y las fotos de cada sitio salen enteras. Los proveedores están ahora junto a los muelles.'],
    },
    {
      id: 'dineronuevo', day: '2026-12-28', title: 'Dinero que parece dinero',
      lines: ['Cuando un cliente te paga en mano, saca billetes arrugados y monedas de metal, cada uno con su color y su tamaño.'],
    },
    {
      id: 'quienes', day: '2026-12-28', title: '¿Le has pasado tú mi número?',
      lines: ['Cuando preguntas por alguien que no conoces, en el chat se ve también lo que has escrito tú, no solo la respuesta.'],
    },
    {
      id: 'calidadclara', day: '2026-12-28', title: 'Qué calidad saldrá, sin líos',
      lines: [
        'Los tarros de las plantas parecían decir cuántos cogollos ibas a sacar. Ahora una barra reparte lo probable que es cada calidad, y los gramos van aparte.',
        'Toda la cosecha sale de la misma calidad: si sale buena, son buenos todos los gramos.',
      ],
    },
    {
      id: 'sinpesas', day: '2026-12-28', title: 'Cuánto compras, más claro',
      lines: [
        'Fuera las pesas: con los proveedores ves cuánto coges y cuánto tiene en total, y lo cambias arrastrando una barra.',
        'Un botón te dice para cuántos gramos te llega el dinero. Si te llega para todo, lo coges entero de un toque.',
      ],
    },
    {
      id: 'vinetas', day: '2026-12-28', title: 'Los encargos se leen como un cómic',
      lines: [
        'Nada de párrafos: lo que pasa sale en viñetas cortas, una detrás de otra, y lo que te dicen va en bocadillos. También en las misiones y con quien te para por la calle.',
        'En cada opción ves con dibujos lo que ganas si sale (en verde) y lo que te cuesta si falla (en rojo): un ojo es la alerta, un reloj el tiempo, un fajo el dinero.',
        'Los controles de la policía también tienen la barra de rojo a verde.',
      ],
    },
    {
      id: 'carteles', day: '2026-12-28', title: 'Encargos y misiones con otra cara',
      lines: [
        'Cada encargo es un cartel con su sitio, quién te llama y una barra que te dice cómo lo ves antes de ir.',
        'En las misiones ves el camino que llevas andado, y lo que te has ganado va en fotos pegadas: tócalas para leerlas.',
        'La barra de rojo a verde está ahora en todo lo que puede salir bien o mal: chats, encargos, misiones, banda, rivales y tratos. Con los proveedores te dice si lo que compras te deja dinero.',
      ],
    },
    {
      id: 'preciosrectos', day: '2026-12-28', title: 'Pedir más ya no gusta más',
      lines: [
        'A veces un cliente aceptaba mejor un precio más alto que uno más bajo. Ahora, cuanto menos pides, más fácil lo tienes. Siempre.',
        'La barra de arriba se queda fija al bajar, y con una ventana abierta lo de detrás ya no se mueve.',
        'Quien te rechaza una variedad se acuerda: si le escribes al rato con la misma, tendrás que mejorársela.',
        'Lo que te dicen cara a cara se va escribiendo: clientes, tiendas, proveedores, policía y encargos. Si tienes prisa, toca y sale entero.',
      ],
    },
    {
      id: 'calleviva', day: '2026-12-28', era: 1, title: 'La calle cambia contigo',
      lines: [
        'El barrio ya no son solo tus edificios. Con tu respeto se encienden ventanas, abren tiendas y tu nombre sube a una azotea.',
        'También verás aparcados los coches de la empresa, a tu gente en las esquinas y a las patrullas cuando llevas mucho calor.',
        'El Franquicias alquila la tienda de enfrente, y algunas historias dejan algo en la calle para siempre. Toca «La calle» para saber qué es cada cosa y qué viene después.',
      ],
    },
    {
      id: 'rival', day: '2026-12-28', era: 1, title: 'El Franquicias',
      lines: [
        'Hay alguien nuevo en tu barrio: Germán, «El Franquicias». Vende lo mismo que tú, pero con toldo y tarjeta de cliente.',
        'Abre puestos en tus esquinas, y ahí tus chavales venden menos. Ve a cerrarlos o manda a un matón, desde «Tu camino».',
        'Te escribirá, tentará a tu gente y querrá comprarte el negocio. Lo que contestes te ayudará, o no, cuando inaugure enfrente de tu local.',
        'Si empiezas ahora la Era II, tendrás que ganarle para dar el salto a la ciudad. En las partidas que ya la habían empezado no es obligatorio.',
        'Jugando con más gente, al comprar equipo el chat decía que había acabado un golpe. Arreglado. Y la historia de Bruno vuelve a tener sus propias escenas.',
      ],
    },
    {
      id: 'equipo', day: '2026-12-28', era: 1, title: 'Golpes en equipo',
      lines: [
        'Cada pocos días alguien del barrio busca a tres personas: una prepara, otra conduce y otra da la cara.',
        'Coge el puesto que quieras y pon a tu gente en los demás. Si jugáis varios, cada cual se pide el suyo.',
        'Van por turnos: si haces bien lo tuyo, a quien va después se le pone más fácil. Y si lo haces mal, al revés.',
        'Cuantos más jugadores os apuntéis, más se paga. Si alguien se desconecta, le cubre tu banda.',
        'En el chat de tu gente ya no se tapa el botón de «Que se haga siempre así» cuando hay otra cosa pendiente.',
      ],
    },
    {
      id: 'ritmo', day: '2026-12-27', era: 1, title: 'Un barrio con mejor ritmo',
      lines: [
        'Tu gente te pregunta menos y, si te acaba de llegar otra cosa, se espera un poco. En la calle también te paran menos.',
        'Una misión que no puedas acabar todavía ya no tapa a las demás: si lleva un día y medio parada, te puede llegar otra.',
        'La Copa del Barrio te espera a que tengas una variedad tuya, o a que lleves ya unas cuantas historias.',
        'Tus viajes a otros barrios duran menos, y si te dedicas a las plantas, lo que recoges pesa bastante más.',
        'Los encargos grandes del principio pagan algo menos: ganaban por mucho a todo lo demás. El laboratorio cuesta 1.000 € en vez de 1.500.',
      ],
    },
    {
      id: 'domingos', day: '2026-12-27', era: 1, title: 'Los domingos, clase',
      lines: [
        'Si tienes laboratorio, te va a escribir El Profesor. Cuarenta y un años dando clase, y se aburre los domingos.',
        'Cada domingo, de 10:00 a 20:00, te enseña a hacer otra cosa. Se aprende con un juego: copiar su frasco, capa a capa.',
        'Tienes tu propia mesa, aparte de las de tu gente. Mezclas, dejas reposar y repasas. Está en Banda, en tu ficha, y en el laboratorio.',
        'Hay un oficio nuevo para ti: hacer los lotes. Con él sale más cantidad, y al subir de nivel puedes hacer lotes más grandes.',
        'Jugando con más gente, cada persona tiene su mesa y aprende lo suyo.',
      ],
    },
    {
      id: 'pulso', day: '2026-12-27', era: 1, title: 'Un negocio seguro',
      lines: [
        'Te va a escribir Chema con un comprador que no regatea. Pregunta antes de ir.',
        'Después conocerás a Salud, que tiene setenta y un años y cuatro medallas de tiro. Te enseña a que no te tiemble el pulso.',
        'Hay una habilidad nueva, Armas, con dos entrenos: las latas de El Puente y la moneda en la mano. Con buen pulso, la alerta te estorba menos y te libras de más heridas.',
        'Puedes tener una pistola en el cajón. Encima impone, pero si te pillan con ella la multa es doble, vas al calabozo y te la quitan.',
      ],
    },
    {
      id: 'mismo', day: '2026-12-27', era: 1, title: 'Hazlo tú',
      lines: [
        'En Banda, toca tu ficha: ahora puedes llevar tú la carga a otros barrios, sin pagar comisión. Pasan cosas por el camino, y tú decides.',
        'Si alguien se lleva algo sin pagar, te avisan. Ve tú a cobrar, manda a un matón o perdona la deuda.',
        'Haz la ronda con los chavales y tendrán menos sustos durante unas horas.',
        'Cuadra la caja: encuentra los sobres que no suman y aparece el dinero que falta. También sirve si no tienes contable.',
        'Hay tres oficios nuevos para ti: llevar la carga, dar la cara y llevar las cuentas.',
      ],
    },
    {
      id: 'oficios', day: '2026-12-27', era: 1, title: 'Tú también tienes oficio',
      lines: [
        'En Banda sales tú con los demás, y también quien juega contigo. Tócate para elegir: llevar a la gente, cuidar las plantas o vender en persona.',
        'Tu oficio te da ventajas en lo suyo y no te quita nada. Sube con lo que haces tú, y lo que ya sabes no se pierde al cambiar.',
        'Si te pasas días haciendo otra cosa, te proponen dedicarte a eso. Tú decides.',
        'Cuando la banda no da abasto, te escribe quien más lo nota: puedes echar una mano, contratar o que aguanten.',
      ],
    },
    {
      id: 'tuyos', day: '2026-12-27', era: 1, title: 'Tus clientes de siempre siguen contigo',
      lines: [
        'Con la banda montada puedes atender tú en persona hasta a cinco clientes. Te escriben, regatean y quedan contigo como al principio.',
        'De entrada se quedan contigo los que mejor se llevan contigo. En el móvil, en Contactos, eliges a quién llevas tú y a quién tu gente.',
        'También te llegan apaños: un préstamo, una caja que guardar, género que sobra, una fiesta. Poco dinero y una decisión.',
        'Lo que prometes para una cita queda apartado en el almacén: tu gente ya no lo vende.',
      ],
    },
    {
      id: 'banda', day: '2026-12-27', era: 1, title: 'Tu banda, de un vistazo',
      lines: [
        'Cada oficio tiene su dibujo: regadera, bolsita, volante, matraz, calculadora, puño y portátil. Con la cara de cada uno ves qué está haciendo.',
        'Toca a alguien y se abre su ventana: su trabajo, cómo está y su vida. Con las flechas pasas al siguiente sin volver atrás.',
        'Un aviso rojo marca a quien está quemado, descontento o hace lo que quiere. Y puedes ver solo a los de un oficio.',
      ],
    },
    {
      id: 'mesa', day: '2026-12-27', title: 'La mesa de El Tuerto, con lo que tiene encima',
      lines: [
        'Los proveedores ponen sus bolsas en la mesa. Toca una, elige la pesa y llévatela, o que te la fíen.',
        'Arriba ves cuánto se fía de ti y si te cobra de más o de menos. Tócalo y te lo explica.',
        'Con tu propio local, una raya de tiza marca hasta dónde llega tu dinero. Al regatear, la bolsa engorda con lo que le sacas.',
        'Una planta secándose ya no avisa de hojas secas: una vez cortada, no le hacen nada.',
      ],
    },
    {
      id: 'tienda', day: '2026-12-27', title: 'La tienda de Nico, con su género en las baldas',
      lines: [
        'Sobres de semillas, botes y equipo, cada uno con su precio. Toca lo que quieras y Nico te dice lo que piensa de ello.',
        'Si tu planta está mala, el remedio que necesita sale señalado.',
        'El semillero va a juego: las bandejas a la vista, el ADN de la mezcla y, cuando nace una variedad, el nombre que le pongas escrito en su sobre.',
      ],
    },
    {
      id: 'plantas', day: '2026-12-27', title: 'Tus plantas, de cerca',
      lines: [
        'La pantalla de la planta es nueva: menos letras y más dibujos. El agua, los cuidados y el camino de semilla a cogollo, de un vistazo.',
        'Lo que puede salir va en cuatro tarros. Cuanto más lleno, más probable.',
        'Toca cualquier dibujo y te cuenta qué es. Y antes de podarla ves cómo quedaría.',
        'El equipo estrena dibujos, uno por nivel, también en el Grow Shop.',
      ],
    },
    {
      id: 'marcador', day: '2026-12-26', title: 'Marcador nuevo y mapa para moverte',
      lines: [
        'La hora, el dinero, la energía, el calor y el respeto, dibujados. Toca cualquiera y te cuenta qué es y cómo va.',
        'Abajo tienes la mochila, el mapa y el móvil. En el mapa ves lo que se cuece en cada sitio, cuánto tardas en llegar y quién anda por allí.',
        'El alijo también estrena cara, y ya no se pasa de sus huecos: si algo vuelve a casa y no cabe, se junta con lo que ya tienes de lo mismo.',
      ],
    },
    {
      id: 'mercado', day: '2026-12-26', title: 'Los precios se mueven',
      lines: [
        'Cada mañana a las 6:00 cambia lo que se paga por cada variedad. Míralo en el móvil, en Precios: qué sube, qué baja y por qué.',
        'Si vendes siempre la misma, baja. Si la dejas descansar unos días, se recupera.',
        'En El Patio cuentan lo que va a subir y lo que va a bajar, pero no todo es verdad. Un proveedor que se fíe de ti te lo aclara.',
        'También puedes correr tú la voz. A ver si cuela.',
      ],
    },
    {
      id: 'sinfugas', day: '2026-12-26', title: 'Los precios, ahora sí',
      lines: [
        'Quedaban atajos para cobrar una burrada: que te la pidieran fiada o que se llevaran menos gramos a ese mismo precio. Ya no.',
        'Si a alguien no le llega, te dice lo que tiene y te pide menos, pero a un precio normal.',
        'Y si alguien te dice que sí a cualquier precio, desconfía.',
      ],
    },
    {
      id: 'patio', day: '2026-12-26', title: 'El Patio, la red del barrio',
      lines: [
        'App nueva en el móvil: tus clientes, los vecinos, los comercios y tu gente publican lo que les va pasando. También lo que les pasa contigo.',
        'Contesta, apúntate en el mapa las patrullas que cuentan y escribe a quien se ha quedado sin nada.',
        'Sube lo tuyo: tu planta, tu cara, dónde estás. Lo primero de cada día sirve de algo.',
      ],
    },
    {
      id: 'senalados', day: '2026-12-26', title: 'Días señalados',
      lines: [
        'Derbi, verbena, diluvio, apagón, huelga, rodaje… Cada pocos días pasa algo en el barrio, y lo sabes desde el día antes.',
        'Cambia cuánta gente baja a la calle, cuánta policía hay, lo que tardas en llegar y hasta cómo van las plantas.',
      ],
    },
    {
      id: 'precios', day: '2026-12-26', title: 'Precios de barrio',
      lines: [
        'Se acabó cobrar 37 € el gramo: cada cliente sabe lo que cuesta en la calle y tiene su tope. Paga más quien entiende, va bien de dinero y se fía de ti.',
        'Si te pasas mucho te ofrecen menos que si pides algo razonable, y si te lo pagan caro, se acuerdan.',
        'Quien te pagó una barbaridad ya se ha enterado. Alguno te lo va a decir.',
      ],
    },
    {
      id: 'actualizar', day: '2026-12-26', title: 'El juego se actualiza con un botón',
      lines: [
        'Cuando sale una versión nueva, el juego te avisa. Pulsas «Actualizar» y vuelves a la misma partida.',
        'Si en una partida entre varios alguien va con una versión anterior, os lo dice.',
        'Y aquí irá saliendo todo lo que cambie.',
      ],
    },
    {
      id: 'corcho', day: '2026-12-26', era: 1, title: 'Quién se lleva bien con quién',
      lines: [
        'En Banda, «El corcho» tiene las fotos de tu gente unidas con hilos: amistades, piques y alguna pareja.',
        'Dos que se llevan bien venden más en la misma calle. Dos que no se tragan, menos.',
        'Puedes sentar a hablar a dos, o pagarles una comida.',
      ],
    },
    {
      id: 'normas', day: '2026-12-26', era: 1, title: 'Normas de la casa',
      lines: [
        'Cuando contestes a tu gente, pulsa «Que se haga siempre así» y no te lo vuelven a preguntar.',
        'Las normas quedan clavadas en el corcho. Ahí las cambias, las quitas y eliges cada cuánto te preguntan.',
      ],
    },
    {
      id: 'directo', day: '2026-12-26', era: 1, title: 'Tu gente te pregunta en directo',
      lines: [
        'Un cliente que pide fiado, un billete raro, un gato en el local… Contestas de un toque y ves cómo acaba.',
        'Con «Espera, que voy» te plantas allí y lo arreglas en persona.',
        'Los chavales están de verdad en la calle y en el mapa. Puedes vender un rato a su lado o mandarlos a otro sitio.',
      ],
    },
    {
      id: 'casos', day: '2026-12-26', title: '¿Quién ha sido?',
      lines: [
        'Hay misiones con seis caras y tres pistas: vas descartando y acusas a quien quede. Cambian cada vez.',
        'Y seis historias nuevas, del jamón de la rifa a la furgoneta de los helados.',
      ],
    },
    {
      id: 'duo', day: '2026-12-26', coop: true, title: 'Encargos entre dos',
      lines: [
        'En la app de encargos, «Hacerlo con...» se lo propone a la otra persona. Pagan más y cansan menos.',
        'A mitad de cada encargo, cada uno ve una parte y os lo tenéis que decir.',
      ],
    },
    {
      id: 'retos', day: '2026-12-26', coop: true, title: 'Retos y parte de la mañana',
      lines: [
        'A las nueve, el chat cuenta lo que hizo cada uno el día anterior.',
        'Con la copa del chat retas a alguien: quién saca más dinero, vende más o atiende a más gente hasta las nueve.',
      ],
    },
    {
      id: 'caras', day: '2026-12-26', coop: true, title: 'Tu cara, y veros en la calle',
      lines: [
        'Monta tu cara pieza a pieza o al azar desde el menú.',
        'Si coincidís en un sitio, os veis de pie en la escena y lo que escribís sale en un bocadillo.',
      ],
    },
    {
      id: 'chat', day: '2026-12-26', coop: true, title: 'Chat entre jugadores',
      lines: ['Escribid al grupo o en privado, con emoticonos y respuestas rápidas. Toca un mensaje para reaccionar o citarlo.'],
    },
    {
      id: 'misiones', day: '2026-12-25', title: 'Misiones que te llegan',
      lines: ['La gente te escribe con sus problemas. Lo que decides se recuerda, y muchas historias dejan una ventaja para siempre.'],
    },
    {
      id: 'semillero', day: '2026-12-25', title: 'Cruza tus semillas',
      lines: ['Junta dos variedades, mira qué ha heredado la hija, ponle nombre y sigue cruzando.'],
    },
    {
      id: 'barrio', day: '2026-12-25', era: 1, title: 'El barrio cambia contigo',
      lines: ['Cada edificio se ve distinto al subirlo de nivel, y tu local está dibujado por dentro.'],
    },
  ];
})(window);
