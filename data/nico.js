// Imperio Criminal — data/nico.js
// Lo que dice Nico, el del Grow Shop, de cada cosa que le señalas. Sale en su bocadillo: una frase corta o dos.
// Todo lo que cuenta tiene que ser verdad en el juego: precios, tiempos y sitio son los de data/catalog.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Las variedades
  const SEEDS = {
    afghan: 'De montaña, bajita y pegajosa. Barata, y de las que antes crecen.',
    hindu_kush: 'De las de toda la vida: huele a tierra y te deja en el sofá.',
    bubba_kush: 'Huele a café. La piden para la noche, de sofá y manta.',
    granddaddy_purple: 'La morada. Huele a uva y, si te sale buena, la pagan como ninguna.',
    master_kush: 'Vieja escuela: compacta y con pegada. A los veteranos les encanta.',
    northern_lights: 'Una leyenda del armario, y crece rápido. Mi primera cosecha fue con esta.',
    pakistan_valley: 'Va cargada de resina. Te deja los dedos pegados.',
    blueberry: 'Sabe a arándanos, te lo juro. Los que entienden la buscan.',
    mazar: 'Cogollos como piedras. Llevo dos grinders rotos con ella.',
    shiskaberry: 'Dulce, y de las que te dejan clavado. Si sale buena, la pagan muy bien.',

    thai: 'Altísima. En un armario no cabe ni doblada: esta quiere sol.',
    colombian_gold: 'De Santa Marta, dorada. Dale un patio y te lo agradece.',
    acapulco_gold: 'Medio mito. Al sol y bien cuidada es oro, y no lo digo por el color.',
    durban_poison: 'Sudafricana y dulce. De las que te ponen a limpiar la casa entera.',
    panama_red: 'La de los pelos rojos. Tarda, pero hay quien se pega por ella.',
    malawi: 'Africana y con muy mala leche. Es la que más tarda: sol y paciencia.',
    swazi_gold: 'Sabe a limón y se deja llevar. Buena para estrenar un patio.',
    jamaican_pearl: 'Del Caribe. Sabe a fruta, y al sol está en su casa.',
    lambs_bread: 'Jamaicana de las de verdad. A los músicos los vuelve locos.',
    mexican_sativa: 'La más barata de las de sol, y la que antes acaba. Para empezar con el patio, perfecta.',

    og_kush: 'La del barrio. Se da en cualquier lado y la conoce todo el mundo.',
    white_widow: 'Blanca de tanta resina. Dentro o fuera, le da igual.',
    jack_herer: 'Pica un poco, como a especias. Te deja la cabeza despejada.',
    girl_scout_cookies: 'Californiana y dulce. Cara, sí, pero mira lo que pagan por ella.',
    blue_dream: 'Hija de la Blueberry. En el armario o al sol, siempre cumple.',
  };
  const NO_YARD = 'Esta pide sol. Guárdala para cuando tengas patio, que en un cajón aguanta años.';

  // Los botes
  const SUPPLIES = {
    fert_red: 'Engorda que da gusto, pero la calidad se resiente. Para la esquina vale. Para gente fina, no.',
    fert_blue: 'Con este crece bastante antes y no pierde nada por el camino.',
    fert_green: 'Tarda más, pero sale más fina. Guárdalo para una que haya salido fuerte.',
    neem: 'Si le ves bichitos rojos, le echas esto y fuera. No esperes a mañana.',
    fungicida: 'Para ese polvillo blanco que les sale. Si lo dejas, te pudre los cogollos.',
    calmag: 'Si las hojas amarillean, es hambre. Dale esto y se pone verde enseguida.',
  };

  // El equipo: lo que dice de cada nivel, desde el primero que vende
  const GEAR = {
    lights: ['Un armario y su lámpara. Sin luz, ahí dentro no crece ni el moho.', 'Con este panel crece antes y sale mejor. El bolsillo lo nota.', 'De lo mejor que hay. Y el filtro se come el olor.'],
    pots: ['Una maceta y tierra normalita. Para empezar, de sobra.', 'Son de tela: la raíz respira, da más y coge menos bichos.', 'Agua y alimento justos, sin que tengas que pensar. Esto ya es de profesional.'],
    wateringCan: ['Una regadera de toda la vida. Lo primero que hay que tener.', 'Echa el agua como lluvia fina: la tierra aguanta húmeda más rato.', 'Va soltando agua gota a gota. No se te seca del todo ni aunque te olvides.'],
    fan: ['De pinza, baratito. Lo justo para que no se cargue el aire.', 'Saca el aire caliente y casi ni se oye.', 'Temperatura y humedad clavadas. Tus plantas, de hotel.'],
    soil: ['Quitas los escombros, echas esta tierra y a plantar al sol.', 'Fibra de coco: la raíz corre más y la planta da más.', 'Tierra viva. Mejor que esta no la vas a encontrar.'],
    cover: ['Una malla: quien se asome no ve nada, y al sol fuerte le quita fuerza.', 'Un invernadero que desde fuera no lo parece. Bajo techo se cría mejor.'],
    indoorDryer: ['Le va quitando la humedad poco a poco. Mucho mejor que una caja.', 'Seca y cura sola, y en nada. Así la dejan los que saben.'],
    outdoorDryer: ['Colgadas boca abajo, como se ha hecho siempre.', 'A la sombra y con corriente. Ni le da el sol ni le entra humedad.'],
    semillero: ['Metes dos semillas distintas y sale una que solo tienes tú. Le pones nombre y todo.', 'Con la manta de calor salen antes, y más.', 'Con esto eliges qué quieres que herede. Casi me da pena venderla.'],
  };

  IC.Nico = {
    SEEDS,
    NO_YARD,
    SUPPLIES,
    GEAR,
    // Lo que dice según cómo vayas
    HURRY: 'Lo que tiene tu planta se quita con esto. No lo dejes.',
    BASICS: 'Un armario con su luz, una maceta y una regadera. Con eso ya tienes planta.',
    BARE: 'Ese sitio está por montar. Te lo puedo dejar listo del tirón.',
    ALWAYS: 'De equipo siempre tengo. Tú pide.',
    TOP: 'Eso ya lo tienes, y no lo hay mejor.',
    ALL_TOP: 'Tienes lo mejor que vendo. Ya quisiera yo.',
    WAIT: 'Primero coge mano con las plantas, y luego hablamos de cruzarlas.',
    NO_ROOM: 'Eso no cabe en un piso. Cuando tengas local, te la guardo.',
  };
})(window);
