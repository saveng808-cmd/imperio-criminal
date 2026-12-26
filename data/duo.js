// Imperio Criminal — data/duo.js
// Los encargos a dos manos: cómo se puede cubrir a quien va delante, lo que se cuenta después y las pruebas en las que cada
// jugador ve una parte. Las reglas están en core/duo.js y la pantalla, en ui/duo.js y ui/looks.js.
//
//   {who}  la otra persona

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // --- CÓMO SE CUBRE A QUIEN VA DELANTE ---
  // gives: lo que aporta con ese nivel. plus: más posibilidades. hush: por cuánto se multiplica el ruido que haga. calm: alerta
  // que quita. more: parte del pago que suma si sale bien, y noise: la alerta que cuesta. run: solo si hay que correr
  // does: para quien cubre. tells: para quien va delante, con {n}, lo que aporta
  const AIDS = {
    mano: {
      stat: 'fuerza', label: 'Echarle una mano', does: 'Ayuda a que salga bien', tells: '{who} te echa una mano: +{n} % de que salga bien.',
      gives: (n) => ({ plus: Math.min(0.24, 0.06 + n * 0.015) }),
    },
    ojo: {
      stat: 'astucia', label: 'Vigilar la calle', does: 'La alerta sube menos', tells: '{who} vigila la calle: la alerta sube un {n} % menos.',
      gives: (n) => ({ hush: Math.max(0.25, 0.7 - n * 0.05) }),
    },
    labia: {
      stat: 'labia', label: 'Distraer a la gente', does: 'Baja la alerta sí o sí', tells: '{who} distrae a la gente: −{n} de alerta.',
      gives: (n) => ({ calm: 5 + n }),
    },
    saco: {
      stat: '', label: 'Coger algo más', does: 'Si sale. Y +8 de alerta', tells: '{who} quiere coger algo más: +{n} € si sale bien, y +8 de alerta.',
      gives: () => ({ more: 0.12, noise: 8 }),
    },
    paso: {
      run: true, stat: 'fuerza', label: 'Abrirle paso', does: 'Ayuda a escapar', tells: '{who} te abre paso: +{n} % de escapar.',
      gives: (n) => ({ plus: Math.min(0.3, 0.06 + n * 0.02) }),
    },
    atajo: {
      run: true, stat: 'astucia', label: 'Buscar un atajo', does: 'Ayuda a escapar', tells: '{who} busca un atajo: +{n} % de escapar.',
      gives: (n) => ({ plus: Math.min(0.3, 0.06 + n * 0.02) }),
    },
  };

  // Lo que hacía mientras quien cubría: [si eres tú, si es la otra persona]
  const DID = {
    mano: {
      win: [
        ['Tú empujas por el otro lado.', '{who} empuja por el otro lado.'],
        ['Le pones el hombro justo a tiempo.', '{who} te pone el hombro justo a tiempo.'],
        ['Con cuatro manos sale mejor.', 'Con cuatro manos sale mejor.'],
      ],
      lose: [
        ['Por ti no ha sido.', 'Por {who} no ha sido.'],
        ['Os estorbáis en el peor momento.', 'Os estorbáis en el peor momento.'],
      ],
    },
    ojo: {
      win: [
        ['Vigilas desde la esquina: no se mueve ni un gato.', '{who} vigila desde la esquina: no se mueve ni un gato.'],
        ['Silbas cuando pasa una vecina. No se entera de nada.', '{who} silba cuando pasa una vecina. No se entera de nada.'],
      ],
      lose: [
        ['Avisas a tiempo y la cosa no va a más.', '{who} avisa a tiempo y la cosa no va a más.'],
        ['Entornas la puerta antes de que se asome nadie.', '{who} entorna la puerta antes de que se asome nadie.'],
      ],
    },
    labia: {
      win: [
        ['Le preguntas la hora a media calle. Nadie mira hacia allí.', '{who} le pregunta la hora a media calle. Nadie mira hacia aquí.'],
        ['Buscas un perro que no existe. Te ayuda todo el mundo.', '{who} busca un perro que no existe. Le ayuda todo el mundo.'],
      ],
      lose: [
        ['Discutes de fútbol con un desconocido. Algo tapa.', '{who} discute de fútbol con un desconocido. Algo tapa.'],
        ['Hablas del tiempo como si te fuera la vida en ello.', '{who} habla del tiempo como si le fuera la vida en ello.'],
      ],
    },
    saco: {
      win: [
        ['Te llenas los bolsillos mientras tanto.', '{who} se llena los bolsillos mientras tanto.'],
        ['Había más de lo que decían. Ahora lo llevas tú.', 'Había más de lo que decían. Ahora lo lleva {who}.'],
      ],
      lose: [['Con el lío no te da tiempo a coger nada.', 'Con el lío, a {who} no le da tiempo a coger nada.']],
    },
    paso: {
      win: [['Apartas un contenedor y salís los dos por el hueco.', '{who} aparta un contenedor y salís los dos por el hueco.']],
      lose: [['Empujas una puerta que era de tirar.', '{who} empuja una puerta que era de tirar.']],
    },
    atajo: {
      win: [['Conoces un patio que da a la otra calle.', '{who} conoce un patio que da a la otra calle.']],
      lose: [['Tu atajo estaba en obras.', 'El atajo de {who} estaba en obras.']],
    },
  };

  // --- LAS PRUEBAS --- in: en qué tipo de encargo salen (data/jobs.js). front: lo que lee quien va delante. cover: quien le cubre
  // Dar con una cosa entre cinco que se parecen: la de verdad solo la ha visto uno. Los dibujos están en ui/looks.js
  const CUAL = {
    puerta: {
      in: ['dentro', 'barrio', 'cobro', 'timba'],
      front: 'Cinco puertas iguales. Bueno, casi. {who} tiene la foto de la buena.',
      cover: 'En tu móvil está la foto de la puerta buena. {who} tiene cinco delante y no sabe cuál es.',
      ask: '¿Cuál abres?',
      traits: [
        { verde: 'Es verde', roja: 'Es roja', azul: 'Es azul', gris: 'Es gris' },
        { candado: 'Tiene un candado', cerrojo: 'Tiene un cerrojo', cadena: 'Tiene una cadena' },
        { pegatina: 'Lleva una pegatina', golpe: 'Tiene un golpe', numero: 'Lleva un número pintado' },
      ],
      win: 'Era esa. Dentro está justo lo que buscabais.',
      lose: 'Esa no era. Dentro hay un señor en pijama con muy mal despertar.',
    },
    furgo: {
      in: ['calle', 'coche', 'ruta', 'muelle'],
      front: 'Cinco furgonetas en fila, todas con el motor en marcha. {who} sabe cuál os espera.',
      cover: 'Te han contado cómo es la furgoneta que os espera. {who} tiene cinco delante.',
      ask: '¿A cuál te acercas?',
      traits: [
        { blanca: 'Es blanca', roja: 'Es roja', azul: 'Es azul', amarilla: 'Es amarilla' },
        { escalera: 'Lleva una escalera en el techo', baca: 'Lleva la baca vacía', nada: 'No lleva nada en el techo' },
        { faro: 'Tiene un faro roto', pegatina: 'Lleva una estrella en la puerta', tapacubos: 'Le falta un tapacubos' },
      ],
      win: 'Baja la ventanilla, asiente y abre por detrás. Era esa.',
      lose: 'El conductor no sabe de qué le habláis. Y se ha quedado con vuestra cara.',
    },
    caja: {
      in: ['muelle', 'dentro', 'ruta'],
      front: 'Cinco cajas apiladas y solo una es la vuestra. La nota con cómo es la lleva {who}.',
      cover: 'La nota dice cómo es vuestra caja. {who} está delante de cinco.',
      ask: '¿Cuál coges?',
      traits: [
        { roja: 'Lleva cinta roja', azul: 'Lleva cinta azul', verde: 'Lleva cinta verde', negra: 'Lleva cinta negra' },
        { copa: 'Lleva dibujada una copa', flecha: 'Lleva dibujada una flecha', paraguas: 'Lleva dibujado un paraguas' },
        { hundida: 'Tiene una esquina hundida', mojada: 'Está mojada por abajo', grapas: 'Lleva grapas' },
      ],
      win: 'Pesa lo que tenía que pesar. Era esa.',
      lose: 'Dentro hay doscientos patitos de goma. Y pitan.',
    },
    persona: {
      in: ['calle', 'cobro', 'puerta', 'timba', 'barrio'],
      front: 'Hay cinco personas esperando. {who} sabe con cuál tenéis que hablar.',
      cover: 'Te han descrito a la persona con la que tenéis que hablar. {who} tiene cinco delante.',
      ask: '¿Con cuál hablas?',
      traits: [
        { rojo: 'Va de rojo', verde: 'Va de verde', azul: 'Va de azul', amarillo: 'Va de amarillo' },
        { gorra: 'Lleva gorra', gorro: 'Lleva un gorro de lana', nada: 'No lleva nada en la cabeza' },
        { gafas: 'Lleva gafas', bufanda: 'Lleva bufanda', paraguas: 'Lleva un paraguas' },
      ],
      win: 'Asiente sin decir nada y os hace un hueco. Era esa persona.',
      lose: 'No es. Y se pone a contaros su vida a gritos.',
    },
  };

  // Un candado con tres dibujos, y el papel que dice qué número es cada uno
  const CLAVE = {
    in: ['dentro', 'muelle', 'barrio', 'timba', 'coche', 'puerta'],
    front: 'Un candado con tres dibujos y tres ruedas de números. El papel con la clave lo tiene {who}.',
    cover: 'Tienes el papel con la clave: cada dibujo es un número. {who} está delante del candado y ve tres dibujos.',
    signs: { estrella: 'estrella', luna: 'luna', gota: 'gota', rayo: 'rayo', corazon: 'corazón', trebol: 'trébol' },
    win: ['Clac. A la primera.', 'Clac. A la segunda, pero clac.'],
    lose: 'Se atasca del todo. Toca romperlo, y eso no se hace en silencio.',
  };

  // Un barrio a oscuras: uno lo ve entero desde arriba y el otro, solo la esquina en la que está
  const MAPA = {
    in: ['calle', 'coche', 'ruta', 'cobro', 'puerta', 'barrio', 'muelle'],
    front: 'Media ciudad sin luz y patrullas dando vueltas. {who} lo ve todo desde una azotea. Tú, solo tu esquina.',
    cover: 'Desde la azotea ves las patrullas y la salida. {who} solo ve su esquina: dile por dónde ir.',
    win: ['Llegáis sin cruzaros con nadie.', 'Llegáis, con un buen susto por el camino.', 'Llegáis con la lengua fuera y medio barrio despierto.'],
    lose: 'Dais tantas vueltas que vuelve la luz y os ve todo el mundo.',
  };

  // Cuando salen a por los dos
  const CHASE = {
    text: 'Se acabó. Luces azules en las dos puntas de la calle y alguien señalándoos. O salís ahora o no salís.',
    note: 'Ya no podéis quedaros: vienen a por los dos.',
  };

  // Lo que dice al acabar quien os lo ha encargado
  const SAY = {
    great: ['Ni una queja. Os volveré a llamar a los dos.', 'Así da gusto. Hacéis buen equipo.', 'Mejor que como lo pedí. Tomad, os lo habéis ganado.'],
    done: ['Bueno. Hecho está.', 'No ha sido bonito, pero vale.', 'Entre dos y casi no llegáis. Pero habéis llegado.'],
    left: ['¿Ya está? Pues nada, ya buscaré a alguien.', 'Me habéis dejado a medias.', 'Si no lo veis claro, hacéis bien. Pero avisad antes.'],
    escaped: ['¿Las sirenas eran por lo vuestro? Madre mía.', 'He oído carreras. ¿Estáis bien?'],
    caught: ['Yo no os conozco de nada, ¿estamos?', 'Me he enterado. Descansad y ya hablaremos.'],
  };

  // --- LO QUE SE DICE EN EL CHAT --- {title}, {place} y {money} son del encargo
  const ASK = {
    one: '¿Te vienes a un encargo? {title}, en {place}. Entre dos pagan {money}.',
    many: '¿Quién se viene a un encargo? {title}, en {place}. Entre dos pagan {money}.',
  };

  IC.DuoData = { AIDS, DID, CUAL, CLAVE, MAPA, CHASE, SAY, ASK };
})(window);
