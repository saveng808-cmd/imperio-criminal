// Imperio Criminal — data/pirri.js
// El Pirri, tu mano derecha en la Era II. Lleva años en esto, tiene sus propios negocios y aun así te echa un cable.
// Se puede enfadar, pero no se va nunca. Aquí está lo que dice: el parte, los avisos, su historia y lo que te pide.
// Los negocios que trae están en data/deals.js.
// {nombre}, {otro}, {n}, {g}, {cepa}, {zona}, {sitio}, {que} y {nivel} salen de cada caso. {o} es el género de {nombre}.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // --- EL DÍA QUE LE CONOCES ---
  const HELLO = {
    // Acabas de montar la banda
    found: [
      'Así que tú eres quien ha montado todo esto. Me llaman El Pirri.',
      'Llevo media vida moviendo cosas más grandes que esta, pero me gusta cómo trabajas. Te echo una mano hasta que no me necesites.',
      'Primera lección: tú ya no bajas a la calle. Tú plantas, y la gente vende lo que haya en el almacén.',
      'Te he traído a {nombre}. Llevará a tus clientes de siempre, y lo que sobre lo moverá por el barrio. Trátal{o} bien, pero que no se relaje.',
    ],
    // Con el almacén vacío, la primera remesa corre de su cuenta
    gift: 'Y para que no empiece mirando al techo, te he dejado {g} de {cepa} en el almacén. Esta vez invito yo.',
    // Lo primero que tienes que hacer
    start: 'Lo siguiente es cosa tuya: llena una maceta hoy mismo, que eso tarda. Cada mañana te cuento cómo ha ido el día.',
    // Ya tenías la banda montada cuando llegó
    old: [
      'Me llaman El Pirri. Me han hablado bien de lo que has montado, y vengo a ordenarlo un poco.',
      'Se acabó repartir bolsas en mano. Tu gente vende directamente de lo que haya en el almacén, y cobra su jornal cada mañana a las 8:00.',
      'A tus clientes de siempre los atienden ellos. Tú dedícate a plantar y a que nadie se duerma.',
    ],
    kid: 'Y te he traído a {nombre}, que conoce el barrio como la palma de su mano.',
    // Solo si tu banda es más grande de lo que cabía antes
    order: 'Cada mañana te cuento cómo ha ido el día. Si algo se tuerce, te enteras antes por mí.',
    // A quien se une a una partida empezada
    mate: [
      'Me llaman El Pirri. Llevo a la gente de aquí, y tu número me lo ha dado quien lleva el local.',
      'Los chavales venden lo que haya en el almacén. Vosotros, a plantar y a que nadie se duerma.',
      'Cada mañana os cuento cómo ha ido el día, a los dos lo mismo. Así no hay malentendidos.',
    ],
    // Quien ya va por la Era III: pasa a saludar y sigue su camino
    bye: 'Cada mañana, tu gente te contará cómo ha ido el día. A mí me esperan mis negocios, pero si me necesitas sabes dónde estoy.',
  };

  // --- CUANDO LLEGAS A LA ERA III ---
  const BYE = [
    'Ya está. Media ciudad sabe cómo te llamas, y la otra media pregunta.',
    'Lo mío era ayudarte a llegar hasta aquí. Ahora tengo mis negocios esperando, y a ti ya no te hace falta que nadie te lleve la agenda.',
    'El parte de cada mañana te lo dará tu gente. Y si un día me necesitas, sabes dónde estoy.',
  ];
  const BYE_END = {
    bien: 'Y una cosa: pocas veces he trabajado tan a gusto. No se lo cuentes a nadie, que tengo una reputación.',
    normal: 'Cuídate. Y cuida a la gente, que es lo único que no se compra.',
    mal: 'No siempre nos hemos entendido, pero me has tenido aquí hasta el último día. Eso no cambia.',
  };

  // --- TE PRESENTA A GENTE CON LA QUE NO TRATARÍA TU MADRE ---
  const VOUCH = {
    beto_desguace: 'Te va a escribir Beto, el del desguace. Le llegan coches con cosas dentro que nadie reclama. Es de fiar, dentro de lo que cabe.',
    miki_cerrajero: 'Le he pasado tu número a Miki. Abre lo que sea en medio minuto, y a veces le hace falta alguien que vigile la escalera.',
    vero_quimica: 'Vas a conocer a Vero. Seria, puntual y sin conversación. En lo suyo no hay nadie mejor, y paga por los recados.',
    sandro_guante: 'He hablado con Sandro, el de los reservados. Lleva guantes en agosto, no preguntes. Cuando tenga algo, te escribe.',
    otro: 'Le he dado tu número a {nombre}. Cuando tenga algo para ti, te escribe.',
  };

  // --- AL COMPRAR EL LABORATORIO ---
  const LAB = [
    'Bonita clínica. Los de la puerta ya preguntan por el médico.',
    'Ahora búscate a alguien que sepa. A cada uno se le da bien una cosa, y los hay muy suyos: cómo salga un lote depende de cómo os llevéis.',
    'Te he dejado seis cajas de material para empezar. Las siguientes, a la Droguería Paqui.',
  ];

  // --- EL PARTE DE CADA MAÑANA ---
  const REPORT = {
    open: {
      bien: [
        'Buenos días. Café en mano y cuentas claras.', 'Buenos días. Ayer fue así.', 'Te cuento lo de ayer, que tiene su miga.', 'Arriba, que hay cosas que contar.',
        'Buenos días. Te he guardado un churro. Era media docena, pero te he guardado uno.', 'Hoy he llegado antes que el sol. Aquí tienes lo de ayer.', 'Buenos días. Traigo la libreta y buen humor, aprovecha.',
        'Siéntate, que te cuento. Si ya estás en la silla, mejor.', 'Buenos días. Lo de ayer cabe en media servilleta.', 'Buenos días. He dormido cinco horas, que en este oficio es un balneario.',
      ],
      normal: ['Buenos días. Lo de ayer, rápido.', 'Vamos con lo de ayer.', 'El parte de ayer.', 'Buenos días. Abro la libreta.', 'Te cuento lo de ayer y te dejo desayunar.', 'Buenos días. Esto es lo que hay.', 'Las ocho y ya estoy aquí. Lo de ayer:', 'Buenos días. Primero los números y luego lo demás.'],
      fuera: ['{k} días sin verte por aquí. Te lo resumo.', 'Han pasado {k} días. Te pongo al día.'],
      mal: ['Lo de ayer. Sin adornos, que no estoy para bromas.', 'Te cuento lo de ayer porque me toca. Luego hablamos tú y yo.', 'Aquí está lo de ayer. Los buenos días, otro día.', 'El parte. Lo demás ya lo sabes.'],
    },
    sold: ['Se vendieron {g} y han entrado {n} €.', '{g} en la calle, {n} € para ti.', 'Los chavales movieron {g}: {n} €.', 'Ayer salieron {g} y volvieron {n} €. Buen cambio.', 'De la calle, {n} €. Salieron {g} del almacén.', '{n} € por {g}. Contado dos veces.'],
    clients: ['Casi todo a los clientes de siempre.', 'La mayoría, gente de confianza.', 'Tus clientes de toda la vida, que no fallan.', 'Mucho cliente fijo, que es quien paga bien.'],
    street: ['Casi todo en la calle, que paga menos.', 'Mucha calle y pocos clientes fijos.', 'Tus clientes estaban servidos, así que se fue casi todo en las esquinas.', 'Calle, calle y más calle. Con más contactos saldría mejor.'],
    dry: ['No se vendió nada: el almacén está vacío.', 'Los chavales, de brazos cruzados. No había nada que vender.', 'Cero ventas. No por falta de ganas: por falta de hierba.'],
    // Ya van varios días igual
    dryMore: ['Seguimos sin género, y van {k} días. Los chavales ya se saben de memoria el techo.', 'Otro día en blanco. {k} días con el almacén vacío son muchos.', 'Nada que vender, y ya van {k} días. Los clientes me preguntan si hemos cerrado.'],
    slow: ['Ayer no se vendió ni un gramo. Algo pasa con los chavales.', 'Ni un gramo ayer, y género había. Pásate a ver qué hacen.'],
    night: ['De noche, lo del laboratorio dejó {n} €.', 'Lo del laboratorio: {n} € en una noche.'],
    best: ['Lo que más pidieron, {cosa}.', 'Se vendió sobre todo {cosa}.'],
    batch: ['{nombre} acabó un lote: {g} de {cosa}, calidad {nivel}.', 'Del laboratorio salieron {g} de {cosa}, calidad {nivel}.'],
    idle: ['{nombre} está de brazos cruzados en el laboratorio. Dile qué hacer.', 'En el laboratorio hay una mesa parada: la de {nombre}.'],
    boxes: ['{nombre} no tiene material para seguir. Hay que pedir cajas.'],
    harvest: ['Cosecha: {g} de {cepa}.', 'Se cortaron {g} de {cepa}.', 'Al almacén han ido {g} de {cepa}, recién embolsados.', 'Hubo cosecha: {g} de {cepa}. Todavía huele.'],
    harvests: ['{k} cosechas, {g} en total.', 'Entre {k} cosechas, {g}. El local huele a monte.'],
    trip: ['{nombre} fue a {zona} y volvió con {n} €.', '{nombre} ha hecho un viaje a {zona}: {n} €.', 'De {zona} han llegado {n} €. Conducía {nombre}.'],
    trips: ['{k} viajes, {n} €.', 'La carretera dejó {n} € en {k} viajes.'],
    slip: ['Habla con {nombre} por {que}.', '{nombre} la lió: {que}.', 'Ojo con {nombre}, por {que}.'],
    up: ['{nombre} va a más: {nivel}.', 'A {nombre} se le nota el tiempo: {nivel}.'],
    // Lo que se ha hecho siguiendo las normas de la casa (core/live.js)
    ruled: ['{k} cosas se resolvieron mirando el corcho.', 'El corcho resolvió {k} cosas ayer. Y no cobra.', 'Ayer tiraron {k} veces de tus normas. Así da gusto.'],
    ties: {
      una: ['{a} y {b} ya se terminan las frases. Que vendan en la misma calle, hazme caso.', 'Buenas noticias: {a} y {b} son uña y carne. No sé quién es la uña.'],
      guerra: ['{a} y {b} no se hablan. Yo no los pondría en la misma calle. Ni en la misma ciudad.', 'Entre {a} y {b} hay guerra. De momento, de miradas.'],
      pareja: ['{a} y {b} están saliendo. Yo ya lo sabía. Por los calcetines.', 'Amor en la empresa: {a} y {b}. Que nadie diga que aquí no hay futuro.'],
    },
    ruledOne: ['Una cosa se resolvió sola, mirando el corcho.', 'Ayer alguien miró el corcho y le hizo caso. Hay que celebrarlo.'],
    burnt: ['{nombre} se ha quedado en casa. Se le apretó demasiado.', '{nombre} hoy no viene. Está que no puede ni con los zapatos.'],
    friend: ['{nombre} ha traído a alguien nuevo: {otro}.', 'Hay cliente nuevo, {otro}. Viene de parte de {nombre}.'],
    unpaid: ['No llegó para pagar a {nombre}. Eso se arregla hoy o se nos va.'],
    unpaids: ['No llegó para pagar a {k} de los nuestros. Eso se arregla hoy o se van.'],
    wages: ['En sueldos se fueron {n} €.', 'Los sueldos, {n} €.', 'He repartido los sueldos: {n} €.', '{n} € en sueldos, y un par de «gracias».', 'De la caja han salido {n} € para la gente.'],
    short: ['A las cuentas les faltan {n} €.', 'He sumado tres veces y faltan {n} €.'],
    none: ['Nada que contar. Día tranquilo.', 'Ayer no pasó nada. Que también se agradece.', 'Ayer, calma. Hasta me dio tiempo a barrer.'],
    seeds: ['Sin semillas en {sitio}.', 'En {sitio} no hay nada plantado: faltan semillas.'],
    gear: ['A {sitio} le falta equipo.'],
    full: ['La cosecha de {sitio} no cabe en el almacén.'],
  };

  // Un consejo por parte, y no el mismo dos días seguidos
  const TIPS = {
    genero: 'Mientras crece lo tuyo, los proveedores de siempre siguen ahí. En Banda, donde pone Comprar, regateas y te lo llevas.',
    maceta: 'No tienes ni una maceta ocupada. Lo que plantes hoy es lo que venderás dentro de unos días.',
    chaval: 'Te falta gente en la calle. Sin un chaval, la hierba coge polvo.',
    primero: 'Busca a alguien que riegue. Tú no puedes estar en todas las macetas, y yo tengo mala mano: se me murió un cactus.',
    jardinero: 'Hay {k} plantas y dos manos: las tuyas. Yo buscaría un jardinero.',
    contable: 'Tienes {n} € repartidos en bolsillos ajenos. Un contable los traería cada día.',
    conductor: 'Con {g} en el almacén, el barrio se queda pequeño. Busca un repartidor.',
    quimico: 'El laboratorio está vacío. Una mesa sin nadie es un mueble.',
    party: 'Hoy hay fiesta. De noche se va a vender todo lo del laboratorio.',
    lab: 'Con lo que tienes en la caja podrías comprar el laboratorio. La hierba da para vivir; lo otro, para crecer.',
    maton: 'Demasiados chavales solos por ahí. Un matón cerca les quitaría sustos.',
    local: 'Ya no cabe nadie más. Toca ampliar el local.',
    rooms: 'Tienes {k} sitios sin montar. Cada uno es una cosecha que se pierde.',
    firm: 'La gente anda floja. Pásate por las cámaras y que te vean.',
    press: 'Afloja un poco. Hay quien está a punto de reventar.',
    coche: 'Mi coche cabe en un bolsillo y lo conocen hasta los radares. Mira los de la empresa, en Negocios.',
  };

  // --- CUANDO ALGO SE TUERCE, NO ESPERA A MAÑANA ---
  const ALERT = {
    control: ['Malas noticias. A {nombre} le salió un control en {zona} y tiró {g} por la ventanilla. Trae {n} €.', '{nombre} tuvo que soltar {g} en {zona} para que no le pillaran. Lo demás son {n} €.'],
    timo: ['A {nombre} le han pagado de menos en {zona}: {n} €. Eran tres y con mala cara.', 'En {zona} se han reído de {nombre}. Vuelve con {n} €, la mitad de lo hablado.'],
    burnt: ['{nombre} no puede más y se ha ido a casa. Aprieta menos, que esto es largo.', 'Hoy no cuentes con {nombre}. Le has exprimido como a un limón.'],
    kid: ['Una banda sin nadie en la calle es un club de lectura. Te mando a {nombre}, y esta vez corre de mi cuenta.', 'He hablado con {nombre}. Empieza hoy y no te cuesta nada. Que no se repita, que no soy una ONG.'],
    dry: ['El almacén está vacío y los chavales, mirando al techo. Hace falta hierba.', 'No queda nada que vender. O cortas algo o compras, pero así no entra un euro.', 'Se ha vendido hasta el último gramo. Buena noticia para hoy y mala para mañana.', 'Los chavales me preguntan qué venden ahora. Y yo te lo pregunto a ti.'],
  };

  // --- CÓMO OS LLEVÁIS ---
  const BOND = [
    { from: 85, label: 'Sois como de la familia', face: 'happy' },
    { from: 70, label: 'Te tiene aprecio', face: 'happy' },
    { from: 50, label: 'Os lleváis bien', face: 'neutral' },
    { from: 35, label: 'Cumple, y poco más', face: 'neutral' },
    { from: 20, label: 'Está molesto contigo', face: 'suspicious' },
    { from: 0, label: 'Está muy enfadado', face: 'angry' },
  ];
  // Cuando la cosa toca fondo. Ni así se va
  const CROSS = ['Te lo digo claro: no me voy a ir a ninguna parte, que yo no dejo tirada a la gente. Pero hasta que no hablemos tú y yo, no pienso descolgar el teléfono para traerte un negocio.'];

  // Su historia, a trozos: uno por charla, y solo si hay confianza. me: con qué empiezas     rel: lo bien que os tenéis que llevar
  const STORY = [
    {
      id: 'mote', rel: 40, me: '¿De dónde viene lo de Pirri?',
      text: ['Todo el mundo cree que es por algo peligroso, y yo les dejo.', 'De crío era el portero del barrio. Un día paré un penalti con la cara y me pasé veinte minutos defendiendo la portería contraria. «Este está pirrado», decían. De Pirrado a Pirri hay un paso.'],
      opts: [
        { id: 'paro', label: 'Pero lo paraste', rel: 3, win: 'Eso es lo que importa. Por fin alguien que entiende de fútbol.' },
        { id: 'boda', label: 'Pensaba que era por algo peor', rel: 2, win: 'Lo peor que he matado es el ambiente, en más de una boda.' },
        { id: 'explica', label: 'Eso explica muchas cosas', rel: 1, win: 'Muy gracioso. Ya te explicaré yo las tuyas.' },
      ],
    },
    {
      id: 'madre', rel: 45, me: '¿Eres de por aquí?',
      text: ['De tres calles más abajo. Mi madre sigue viviendo allí, y cree que trabajo en logística.', 'Que tampoco es mentira.'],
      opts: [
        { id: 'conocer', label: 'Un día me la presentas', rel: 3, win: 'Ni hablar. Le caerías bien, y de su casa no se sale sin tres táperes.' },
        { id: 'sospecha', label: '¿Y nunca ha sospechado?', rel: 2, win: 'Una vez me preguntó por qué la logística se hace de madrugada. Le dije que por el tráfico.' },
        { id: 'siga', label: 'Pues que siga creyéndolo', rel: 1, win: 'En eso estamos.' },
      ],
    },
    {
      id: 'jefe', rel: 50, me: '¿Con quién trabajabas antes?',
      text: ['Con uno que mandaba mucho. Veinte años le llevé la agenda.', 'Cuando cayó, preguntaron quién sabía algo. Yo no sabía nada, y no saber nada me costó cuatro años.', 'El día que salí no había nadie en la puerta. Ni él, ni un mensaje.'],
      opts: [
        { id: 'aqui', label: 'Aquí no te va a pasar eso', rel: 5, win: 'Él también lo decía. La diferencia es que a ti te creo.' },
        { id: 'callar', label: '¿Te arrepientes de haberte callado?', rel: 3, win: 'De callarme, no. De por quién, un poco.' },
        { id: 'leer', label: 'Cuatro años dan para leer', rel: 1, win: 'La biblioteca entera, tres veces. Sé muchísimo de barcos y no he pisado uno.' },
      ],
    },
    {
      id: 'factura', rel: 55, me: '¿De quién son esos pelos del coche?',
      text: ['De Factura. Una galga que me encontré en una gasolinera. Abrí la puerta para estirar las piernas y se subió ella.', 'La llamo así porque llega cuando menos te lo esperas y siempre acabo pagando yo.'],
      opts: [
        { id: 'traer', label: 'Tráela al local cuando quieras', rel: 5, win: 'Mañana mismo. Si falta un bocadillo, ya sabes quién ha sido.' },
        { id: 'serio', label: 'Una banda con perra. Muy serio todo', rel: 1, win: 'Más seria que tres de los tuyos.' },
        { id: 'lejos', label: 'Que no se acerque a las plantas', rel: -2, win: 'Tiene mejor criterio que tú y que yo juntos.' },
      ],
    },
    {
      id: 'vera', rel: 60, me: 'Te llama mucho esa tal Vera',
      text: ['Es mi hija. Veintitrés años y más lista que tú y yo juntos, que tampoco es poner el listón muy alto.', 'Está preparando unas oposiciones. Para jueza.', 'Ríete, ríete. Yo ya he llorado lo mío.'],
      opts: [
        { id: 'algo', label: '¿Necesita algo? Lo que sea', rel: 5, win: 'Que aquí no la conozca nadie. Pero gracias. Eso me lo guardo.' },
        { id: 'sabe', label: '¿Y sabe a qué te dedicas?', rel: 3, win: 'Repuestos de ascensor. Pregunta poco, y eso es lo que me preocupa.' },
        { id: 'perlas', label: 'Cuando apruebe nos viene de perlas', rel: -5, win: 'Con eso no se juega. Ella no tiene nada que ver con esto, ni ahora ni nunca.' },
      ],
    },
    {
      id: 'suyo', rel: 65, me: 'A veces desapareces un par de días',
      text: ['Tengo lo mío. Tres locales, en tres ciudades que no te voy a decir.', 'Lo que tú estás montando ahora, pero con más goteras. Por eso sé lo que te viene después.'],
      opts: [
        { id: 'porque', label: '¿Y qué haces aquí conmigo?', rel: 4, win: 'Acordarme de lo divertido que era empezar. Eso no lo venden.' },
        { id: 'despues', label: '¿Y qué me viene después?', rel: 3, win: 'Más sitios, más gente y menos horas de sueño. Cuando un local se te quede pequeño, hablamos.' },
        { id: 'rival', label: 'Espero que no seas la competencia', rel: -1, win: 'Si lo fuera, te habrías enterado por la ventana rota.' },
      ],
    },
    {
      id: 'tuerto', rel: 72, me: '¿Tú conocías al Tuerto?',
      text: ['De antes de que fuera tuerto.', 'Lo del ojo fue el corcho de una sidra, en una comunión. La bala, la apuesta y el perro salvaje se los inventó luego.', 'Me habló de ti, y no muy bien. Por eso vine.'],
      opts: [
        { id: 'corcho', label: 'Lo del corcho me lo guardo', rel: 4, win: 'Guárdatelo bien, que a mí me lo contó llorando.' },
        { id: 'dijo', label: '¿Qué te dijo de mí?', rel: 3, win: 'Que aprendías demasiado rápido. De su boca, eso es un diploma.' },
        { id: 'fiar', label: 'No me extraña nada de él', rel: 2, win: 'No es mala persona. Es que ve la mitad de las cosas.' },
      ],
    },
    {
      id: 'final', rel: 80, me: '¿Hasta cuándo te vas a quedar?',
      text: ['Hasta que no te haga falta. Y ese día lo voy a notar yo antes que tú.', 'Pero te digo una cosa: irme por un enfado, nunca. He visto a mucha gente marcharse dando un portazo, y al final la que se queda con la razón es la puerta.'],
      opts: [
        { id: 'tuyo', label: 'Este local también es tuyo', rel: 5, win: 'Cuidado con lo que dices, que mañana traigo el sofá.' },
        { id: 'anos', label: 'Entonces te quedan años', rel: 3, win: 'Menos de los que crees. Y no es una queja.' },
        { id: 'nadie', label: 'Nadie es imprescindible', rel: -3, win: 'Eso te lo enseñé yo. Duele más cuando te lo dicen de vuelta.' },
      ],
    },
  ];

  // Cuando no hay nada nuevo que contar. after: solo si ya te contó esa parte de su historia
  const CHAT = [
    { id: 'cafe', me: '¿Cómo va el día?', text: ['Con dos cafés. El primero no cuenta, que era para encontrar la cafetera.'], opts: [{ id: 'a', label: 'El tercero lo pago yo', rel: 2, win: 'Así empiezan las amistades. Y las úlceras.' }, { id: 'b', label: 'Menos café y más llamadas', rel: -1, win: 'Las llamadas las hago con café. Sin café, muerdo.' }] },
    { id: 'coche', me: '¿Qué tal el coche?', text: ['Hoy ha arrancado a la primera. Estoy preocupado.'], opts: [{ id: 'a', label: 'Se hace mayor', rel: 2, win: 'Como todos. A él, por lo menos, le cambian el aceite.' }, { id: 'b', label: 'Habría que jubilarlo', rel: 0, win: 'Eso no se dice delante de él.' }] },
    { id: 'vecina', me: '¿Alguna novedad en la calle?', text: ['La vecina de enfrente me ha preguntado qué es esto. Cree que somos una asociación cultural.'], opts: [{ id: 'a', label: 'Y lo somos', rel: 2, win: 'Le he dicho que los jueves hay taller de macetas.' }, { id: 'b', label: 'Que no se acerque', rel: 0, win: 'Solo viene si hay merienda.' }] },
    { id: 'lluvia', me: '¿Has visto patrullas?', text: ['Cuando llueve no se bajan del coche. Es mi tiempo favorito. Me han contado por dónde pasan, por si te sirve.'], opts: [{ id: 'a', label: 'Cuéntame', rel: 1, heat: -5, win: 'Apunta, que no lo repito. Se lo digo a los chavales y hoy van más tranquilos.' }, { id: 'b', label: 'Prefiero no saberlo', rel: 0, win: 'También es una forma de vivir.' }] },
    { id: 'chavales', me: '¿Qué tal los chavales?', text: ['Me han preguntado si de mayores pueden ser como yo. Les he dicho que estudien.'], opts: [{ id: 'a', label: 'Buen consejo', rel: 2, win: 'Me han pedido la calculadora. Algo es algo.' }, { id: 'b', label: 'No les quites la ilusión', rel: 1, win: 'La ilusión se la quitará Hacienda, como a todo el mundo.' }] },
    { id: 'sueno', me: 'Tienes mala cara', text: ['He soñado que nos hacían una inspección y lo teníamos todo en regla. Me he despertado sudando.'], opts: [{ id: 'a', label: '¿Y qué teníamos en regla?', rel: 2, win: 'Hasta las macetas llevaban su etiqueta.' }, { id: 'b', label: 'Solo era un sueño', rel: 1, win: 'Eso espero. Qué angustia.' }] },
    { id: 'consejo', me: 'Dame un consejo', text: ['A quien regatea, déjale ganar el último euro. Te lo devuelve en diez viajes.'], opts: [{ id: 'a', label: 'Me lo apunto', rel: 2, win: 'Lo pone en mi taza.' }, { id: 'b', label: 'Prefiero el euro', rel: 0, win: 'También es verdad. Tengo dos tazas.' }] },
    { id: 'puerta', me: '¿Todo bien por ahí?', text: ['He engrasado la puerta de atrás. Ya no avisa cuando entra alguien, así que he puesto una campanilla.'], opts: [{ id: 'a', label: 'Siempre un paso por delante', rel: 2, win: 'Medio. El otro medio lo pierdo buscando las llaves.' }, { id: 'b', label: 'Haber dejado la puerta como estaba', rel: -1, win: 'Eso lo dices porque no la oías tú a las cuatro.' }] },
    { id: 'croquetas', after: 'madre', me: '¿Qué traes ahí?', text: ['Mi madre me ha dado un táper para «mi jefe de logística». Supongo que eres tú.'], opts: [{ id: 'a', label: 'Dale las gracias de mi parte', rel: 3, energy: 20, win: 'Quiere que le devuelvas el táper. Eso no lo perdona.' }, { id: 'b', label: 'Repártelas entre la gente', rel: 2, crew: 1, win: 'Han durado cuatro minutos. Hoy te quieren más que ayer.' }] },
    { id: 'barcos', after: 'jefe', me: 'Cuéntame algo', text: ['A la izquierda de un barco se le llama babor. Cuatro años de biblioteca para soltarlo una vez.'], opts: [{ id: 'a', label: '¿Y a la derecha?', rel: 3, win: 'Estribor. Gracias. No me lo había preguntado nadie nunca.' }, { id: 'b', label: 'Ha merecido la pena', rel: 1, win: 'Eso mismo me digo yo.' }] },
    { id: 'galga', after: 'factura', me: '¿Dónde está Factura?', text: ['Durmiendo encima de las cuentas. Antes se ha comido un bocadillo que no era suyo. Con papel y todo.'], opts: [{ id: 'a', label: 'Ponlo en mi cuenta', rel: 3, win: 'Eso ha dicho ella.' }, { id: 'b', label: 'Enséñale modales', rel: 0, win: 'Lo intenté una vez. Ahora los tengo yo.' }] },
    { id: 'simulacro', after: 'vera', me: '¿Cómo le va a Vera?', text: ['Ha sacado un nueve en el simulacro. No sé si alegrarme o pedir asilo.'], opts: [{ id: 'a', label: 'Alégrate, que se lo merece', rel: 3, win: 'Eso voy a hacer. Y luego, lo otro.' }, { id: 'b', label: 'Las dos cosas', rel: 2, win: 'Ya he mirado Portugal, por si acaso.' }] },
  ];

  // Lo que te pide él de vez en cuando. {n}: dinero     cost: lo que pagas     off: se coge el día     back: te lo devuelve
  // loy y firm: lo que cambia {nombre}     risk: probabilidad de que salga «lose»     heat: calor
  // say: lo que contesta al momento, cuando el final (win o lose) tarda: wait horas, o hasta la mañana siguiente
  const ASKS = {
    cumple: {
      text: ['Mañana es el cumpleaños de mi madre, y llevo siete años llegando tarde. ¿Me cojo el día?'],
      opts: [
        { id: 'si', label: 'Claro. Y esta vez llega pronto', hint: 'Mañana no podrá conducir', rel: 6, off: 1, win: 'Gracias. Si arde algo, que arda despacio.' },
        { id: 'regalo', label: 'Vete, y llévale algo de mi parte', cost: 45, hint: 'Mañana no podrá conducir', rel: 9, off: 1, win: 'Unas flores. Le diré que son de logística.' },
        { id: 'no', label: 'Mañana te necesito aquí', rel: -6, win: 'Pues ocho años. Vale.' },
      ],
    },
    adelanto: {
      n: 110,
      text: ['Necesito {n} € hasta la semana que viene. No es para nada raro, y eso ya es raro.'],
      opts: [
        { id: 'si', label: 'Toma, sin preguntas', cost: 'n', hint: 'Te lo devolverá', rel: 7, back: 5, win: 'En cinco días lo tienes. Esto no se me olvida.' },
        { id: 'que', label: '¿Para qué es?', rel: -1, win: 'Para un empaste. Ya está, ya lo sabes. Déjalo, que me apaño.' },
        { id: 'no', label: 'Ahora no puede ser', rel: -4, win: 'Pues nada. Masticaré por el otro lado.' },
      ],
    },
    bronca: {
      crew: true,
      text: ['He tenido unas palabras con {nombre}. Con razón, pero las he tenido.'],
      opts: [
        { id: 'tuya', label: 'Si tú lo dices, tenías razón', rel: 4, loy: -4, win: 'Eso le he dicho yo.' },
        { id: 'suya', label: 'Pídele disculpas', rel: -3, loy: 7, win: 'Vale. Pero se las pido mirando a la pared.' },
        { id: 'solos', label: 'Arregladlo entre vosotros', rel: 0, loy: 1, win: 'Una caña y arreglado. Ha pagado {nombre}.' },
      ],
    },
    tarde: {
      crew: true,
      text: ['{nombre} llega tarde y encima silbando. ¿Hablo yo o hablas tú?'],
      opts: [
        { id: 'el', label: 'Habla tú', rel: 2, firm: 12, loy: -3, win: 'Hablado. Ha dejado de silbar.' },
        { id: 'yo', label: 'Ya me ocupo yo', rel: 0, firm: 6, win: 'Todo tuyo. Suerte con el silbido.' },
        { id: 'deja', label: 'Déjal{o}, que trabaja bien', rel: -1, firm: -5, loy: 5, win: 'Tú mandas. Pero desafina.' },
      ],
    },
    cajas: {
      n: 130,
      text: ['Un conocido quiere dejar aquí unas cajas esta noche. Paga {n} €. Me ha pedido que no pregunte, así que pregunto yo por él: ¿qué le digo?'],
      opts: [
        { id: 'si', label: 'Que las traiga', hint: 'Puede llamar la atención', rel: 2, say: 'Se lo digo. Mañana te cuento.', gain: 1, risk: 0.3, win: 'Ya se las han llevado. Eran lámparas. Feísimas.', lose: 'Ya se las han llevado. Y detrás ha venido una patrulla preguntando por unas lámparas.', heat: 7 },
        { id: 'mira', label: 'Que las traiga, pero míralas antes', rel: 1, say: 'Mirar es gratis. O casi. Mañana te cuento.', gain: 0.6, win: 'Eran lámparas. Me ha pagado menos por haber mirado, pero duermo mejor.' },
        { id: 'no', label: 'Aquí no se guarda nada de nadie', rel: -2, win: 'Se lo digo. Con otras palabras.' },
      ],
    },
    copla: {
      text: ['La radio del coche se ha quedado atascada en una emisora de copla. Arreglarla cuesta {n} €.'],
      n: 40, flat: true,
      opts: [
        { id: 'si', label: 'Arréglala', cost: 'n', rel: 4, win: 'Silencio. Qué maravilla. Aunque ahora echo de menos a una.' },
        { id: 'gusta', label: 'A mí me gusta la copla', rel: 2, win: 'Pues el próximo viaje lo hacemos juntos y tú haces los coros.' },
        { id: 'no', label: 'Hay otras prioridades', rel: -2, win: 'Pues copla. Luego no preguntes por qué vuelvo llorando.' },
      ],
    },
    exjefe: {
      after: 'jefe',
      text: ['Me ha escrito mi jefe de antes. Quiere que vuelva con él. Con coche nuevo y todo.'],
      opts: [
        { id: 'tarde', label: 'Dile que llega cuatro años tarde', rel: 6, win: 'Con esas mismas palabras se lo he dicho.' },
        { id: 'tu', label: 'Eso lo decides tú', rel: 2, win: 'Ya lo he decidido. Te lo cuento para que lo sepas, no para que lo dudes.' },
        { id: 'coche', label: '¿Y qué coche es?', rel: 1, win: 'Uno con los asientos calientes. Le he dicho que no, pero me ha costado.' },
      ],
    },
    visita: {
      after: 'vera',
      text: ['Vera viene a comer y quiere ver dónde trabajo. ¿Me dejas decirle que el local es mío?'],
      opts: [
        { id: 'si', label: 'Dile que es tuyo, y tapamos las plantas', rel: 8, wait: 4, say: 'Te debo una. Escondo las macetas y luego te cuento.', win: 'Le he enseñado el almacén de «repuestos». Dice que huele raro para ser ascensores.' },
        { id: 'comer', label: 'Mejor llévala a comer, que invito yo', cost: 70, rel: 7, wait: 4, say: 'Eso no se rechaza. Luego te cuento.', win: 'Se ha pedido lo más caro de la carta. Es hija mía.' },
        { id: 'no', label: 'Aquí no entra nadie', rel: -4, win: 'Lo entiendo. No me gusta, pero lo entiendo.' },
      ],
    },
  };
  const LATE = ['Da igual, ya me he apañado.', 'Déjalo. Lo he resuelto por mi cuenta.'];

  // Cuando está enfadado y le buscas para hablar
  const PEACE = {
    me: '¿Podemos hablar?',
    text: [
      ['Di.', 'No me voy a ir, si es lo que te preocupa. Pero así no se trabaja.'],
      ['Habla. Tengo la puerta delante y no la pienso usar, así que hay tiempo.', 'Llevo una temporada trayéndote cosas para que me las tires a la cara.'],
    ],
    n: 90,
    opts: [
      { id: 'perdon', label: 'Tienes razón, la he liado yo', rel: 10, win: 'Eso es lo único que quería oír. Venga, a lo nuestro.' },
      { id: 'labia', label: 'Sin ti esto se cae', stat: 'labia', base: 0.42, rel: 14, win: 'Se cae, sí. A ver si así no se te olvida.', less: 3, lose: 'Muy bonito. ¿Lo has leído en una taza?' },
      { id: 'dinero', label: 'Toma, por las molestias', cost: 'n', rel: 13, win: 'No hacía falta. Pero no pienso devolvértelo.' },
      { id: 'puerta', label: 'Si no te gusta, ahí está la puerta', rel: -6, win: 'La puerta la arreglé yo. Y de aquí no me muevo, que alguien tiene que tener la cabeza en su sitio.' },
    ],
  };
  const PAYBACK = ['Aquí están los {n} € que te debía. Cuentas claras.', 'Lo prometido: {n} €. Y el empaste, perfecto.'];

  IC.PirriData = { ID: 'el_pirri', NAME: 'El Pirri', TAG: 'Tu mano derecha', AWAY: 'Con sus negocios', HELLO, BYE, BYE_END, VOUCH, LAB, REPORT, TIPS, ALERT, BOND, CROSS, STORY, CHAT, ASKS, LATE, PEACE, PAYBACK };
})(window);
