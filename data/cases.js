// Imperio Criminal — data/cases.js
// Los casos de «¿quién ha sido?»: en qué se fija la gente, cómo lo cuenta y quién anda por ahí para verlo.
// Las reglas están en core/cases.js, la pantalla en ui/cases.js y las historias que los usan en data/quests.js.
//
// Cada rasgo es una pieza de la cara (data/faces.js). is: qué piezas valen para cada respuesta.
// short: cómo se resume (en el chat). say: cómo lo cuenta quien lo vio, sin decir nunca si era hombre o mujer.
// Solo hay rasgos que se ven bien en una cara pequeña. Nunca son pista ni el color de la piel ni el sexo.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const TRAITS = {
    // --- LA CABEZA: en cada caso solo hay una pista de estas tres, porque bajo un gorro no se ve el pelo ---
    gorro: {
      is: { lana: ['gorro'], gorra: ['gorra'], sombrero: ['fedora'], capucha: ['capucha'], no: ['-'] },
      short: { lana: 'llevaba un gorro de lana', gorra: 'llevaba gorra', sombrero: 'llevaba sombrero', capucha: 'llevaba la capucha puesta', no: 'no llevaba nada en la cabeza' },
      say: {
        lana: ['Un gorro de lana, hasta las cejas. Y hacía calor.', 'Gorro de lana. Le picaba, porque se rascaba cada dos pasos.', 'Llevaba un gorro de los que hacen las abuelas. Bien hecho, eso sí.'],
        gorra: ['Una gorra. Se le voló, la cogió al vuelo y siguió corriendo. Admirable.', 'Llevaba gorra. Me saludó con la visera, y la visera fue lo único que vi bien.', 'Gorra. Bien calada, como quien no quiere saludar a nadie.'],
        sombrero: ['Sombrero. De los de película. Se lo quitó para saludarme y luego echó a correr.', 'Un sombrero de ala. Eso ya no se ve. Por eso me fijé.', 'Con sombrero. Pensé que venía a cobrarme algo.'],
        capucha: ['La capucha puesta. Y no llovía desde el martes.', 'Iba con la capucha hasta aquí. Se comió una señal.', 'Capucha. Le hablé y se giró la capucha, pero la cabeza no.'],
        no: ['En la cabeza, nada. Pensé: va a coger frío. Estornudó al momento.', 'Ni gorra, ni gorro, ni sombrero. La cabeza al aire.'],
      },
    },
    tono: {
      is: { rojo: ['pelirrojo'], gris: ['canoso'], negro: ['oscuro'], rosa: ['rosa'], azul: ['azul'], rubio: ['rubio'] },
      near: { rojo: ['rubio'], rubio: ['rojo'] }, // Se parecen demasiado para salir en el mismo caso
      short: { rojo: 'tenía el pelo rojo', gris: 'tenía el pelo gris', negro: 'tenía el pelo negro', rosa: 'tenía el pelo rosa', azul: 'tenía el pelo azul', rubio: 'tenía el pelo rubio' },
      say: {
        rojo: ['El pelo, rojo como un semáforo. Por eso me paré.', 'Pelo rojo. Se le veía venir desde la otra calle. Y también irse.'],
        gris: ['Pelo gris. O venía de pintar un techo.', 'Tenía el pelo gris y corría como si tuviera veinte años. Luego se sentó.'],
        negro: ['Pelo negro, negrísimo. Con la farola fundida, solo se le veía la cara.', 'El pelo negro como el café del bar. Y ese café es negro, te lo digo yo.'],
        rosa: ['Pelo rosa. Creí que era un algodón de azúcar con prisa.', 'El pelo rosa, lo juro. Y no había bebido nada desde las cinco.'],
        azul: ['Azul. El pelo azul. Le pregunté si era por el equipo y no me contestó.', 'Un pelo azul que se veía hasta sin farolas.'],
        rubio: ['Pelo rubio, de los que brillan solos.', 'Tenía el pelo rubio. Del bote, pero del bote bueno.'],
      },
    },
    pelo: {
      is: { nada: ['-'], afro: ['afro'], rastas: ['rastas'], largo: ['melena', 'ondulado', 'flequillo', 'mullet'], corto: ['engominado', 'undercut', 'revuelto', 'pixie'] },
      never: ['corto'], // Sale en las caras, pero no es una pista: eso no lo recuerda nadie
      short: { nada: 'no tenía ni un pelo en la cabeza', afro: 'tenía un pelo redondo y enorme', rastas: 'llevaba rastas', largo: 'tenía el pelo largo' },
      say: {
        nada: ['Ni un pelo en la cabeza. Se le reflejaba la farola.', 'Una calva completa. Me peiné mirándome en ella.'],
        afro: ['Un pelo redondo, enorme. Pasó por la puerta de lado.', 'Llevaba una nube en la cabeza. Una nube de pelo.'],
        rastas: ['Rastas. Una se le enganchó en la verja y se oyó el «ay» desde aquí.', 'Llevaba rastas. Al girarse le dio con una a un señor.'],
        largo: ['El pelo largo, por los hombros. Parecía un anuncio, pero corriendo.', 'Una melena. El viento se la puso en la cara y se tragó un buzón.'],
      },
    },
    // --- LO DEMÁS: dos de estas tres ---
    gafas: {
      is: { sol: ['aviador'], ver: ['pasta', 'redondas'], no: ['-'] },
      short: { sol: 'llevaba gafas de sol', ver: 'llevaba gafas de ver', no: 'iba sin gafas' },
      say: {
        sol: ['Gafas de sol. A la sombra. Se dio contra una farola y le pidió perdón.', 'No le vi los ojos: llevaba gafas oscuras. Me vi a mí, y tengo que dormir más.', 'Iba con gafas de sol, como la gente que no quiere que la mires. La miré.'],
        ver: ['Llevaba gafas de ver. Se las limpió con la manga y siguió sin verme.', 'Se paró delante de «Prohibido el paso», se colocó las gafas, lo leyó y pasó.', 'Con gafas. De las que se empañan. Iba a ciegas y a toda prisa.'],
        no: ['Gafas no llevaba. Leyó el menú del bar con la nariz pegada al cristal.', 'Sin gafas, eso seguro. Le dio las buenas noches a un buzón.'],
      },
    },
    barba: {
      is: { barba: ['barbudo'], bigote: ['bigote'], no: ['-'] },
      short: { barba: 'tenía mucha barba', bigote: 'tenía bigote', no: 'no tenía ni barba ni bigote' },
      say: {
        barba: ['Una barba de las grandes. Ahí dentro cabía un bocadillo.', 'Barba. Mucha. Primero dobló la esquina la barba y luego el resto.'],
        bigote: ['Bigote. Solo bigote. Se le movía como si pensara por su cuenta.', 'Un bigote de los de antes. Me dieron ganas de pedirle la cuenta.'],
        no: ['Ni barba ni bigote. La cara lisa, como recién hecha.', 'Pelos en la cara, ninguno. Eso lo vi bien.'],
      },
    },
    ropa: {
      is: { traje: ['traje'], sudadera: ['sudadera'], cuello: ['cuello'] },
      short: { traje: 'iba de traje, con camisa blanca', sudadera: 'llevaba una sudadera gris', cuello: 'llevaba un jersey de cuello alto' },
      say: {
        traje: ['De traje. Camisa blanca y todo. Creí que iba a una boda o a un juicio.', 'Iba de traje, con la camisa blanca. En esta calle, eso es un disfraz.'],
        sudadera: ['Una sudadera gris, de las de ir al gimnasio y no ir.', 'Llevaba una sudadera gris con una mancha. De tomate, diría yo.'],
        cuello: ['Un jersey de cuello alto. De los que pican. Se le notaba en la cara.', 'Cuello alto, hasta la barbilla. Parecía una tortuga con prisa.'],
      },
    },
  };
  const HEAD = ['gorro', 'tono', 'pelo'];
  const REST = ['gafas', 'barba', 'ropa'];

  // Quien pudo verlo. zones y hours: dónde y cuándo se le encuentra en la Era I (después, solo cuentan las horas)
  // say: lo primero que dice, antes de contar en qué se fijó
  const WITNESSES = [
    { id: 'ba_pipas', name: 'El Pipas', zones: ['parque', 'esquina'], hours: [10, 24], say: ['Treinta y un años en este banco y nunca había visto a nadie correr así.', 'Espera, que escupo la cáscara. Sí, lo vi todo.'] },
    { id: 'op_vecina', name: 'La vecina del segundo', zones: ['piso'], hours: [8, 26], say: ['Yo no miro por la ventana. Pero estaba mirando por la ventana.', 'No duermo, así que veo cosas. Vi esto.'] },
    { id: 'ba_paquita', name: 'Doña Paquita', zones: ['esquina', 'callejon'], hours: [9, 22], say: ['Ay, corazón, casi me tira el carro.', 'Le dije buenas tardes y no me contestó. Eso no se me olvida.'] },
    { id: 'ba_taxista', name: 'El taxista', zones: ['esquina', 'callejon'], hours: [18, 30], say: ['Se me cruzó delante del taxi. Tengo el freno de mano en la garganta.', 'Se subió, dijo «siga a ese coche» y no había ningún coche.'] },
    { id: 'ba_enfermera', name: 'La enfermera de noche', zones: ['esquina', 'parque'], hours: [19, 30], say: ['Salía de una guardia de veinte horas. Veía doble, pero esto lo vi bien.', 'Iba a ofrecerle una tirita y ya no estaba.'] },
    { id: 'ba_camarero', name: 'El camarero del bar', zones: ['callejon', 'esquina'], hours: [12, 26], say: ['Le puse un café, se lo bebió de pie y quemando.', 'Pidió un vaso de agua. Dejó propina. Eso no es normal.'] },
    { id: 'ba_musico', name: 'El de la guitarra', zones: ['parque', 'callejon'], hours: [16, 26], say: ['Yo estaba en el estribillo y se me fue la nota.', 'Me echó una moneda sin pararse. Era un botón.'] },
    { id: 'ba_ajedrez', name: 'El maestro', zones: ['parque'], hours: [10, 20], say: ['Cruzó el parque en diagonal, como un alfil.', 'Me volcó la torre. Iba ganando yo.'] },
    { id: 'ba_fotografa', name: 'La fotógrafa de bodas', zones: ['parque', 'esquina'], hours: [10, 21], say: ['Se metió en la foto de los novios. Ha salido con mejor cara que ellos.', 'Le hice una foto sin querer. Está movida, pero algo se ve.'] },
    { id: 'ba_grua', name: 'La de la grúa', zones: ['esquina', 'callejon'], hours: [8, 20], say: ['Casi le engancho el abrigo con la grúa.', 'Pasó por delante sin mirar. Tengo un claxon de camión y ni así.'] },
    { id: 'ba_obrero', name: 'El albañil', zones: ['callejon', 'parque'], hours: [8, 18], say: ['Me pisó el cemento. Ahí está la huella, para siempre.', 'Desde el andamio se ve todo. Menos el bocadillo, que se me cayó.'] },
    { id: 'ba_repartidor', name: 'El repartidor', zones: ['esquina', 'callejon', 'parque'], hours: [12, 25], say: ['Me adelantó. A mí, que voy en moto.', 'Le vi mientras buscaba un portal que no existe.'] },
    { id: 'ba_ciclista', name: 'La de la bici', zones: ['parque', 'esquina'], hours: [8, 21], say: ['Cruzó el carril bici sin mirar. Yo sí miré.', 'Frené tan fuerte que la bici siguió sin mí.'] },
    { id: 'ba_portal', name: 'El del segundo B', zones: ['callejon', 'esquina'], hours: [10, 24], say: ['Me sujetó la puerta. Con la que llevaba encima y me sujetó la puerta.', 'Coincidimos en el portal. Dijimos «parece que refresca» y ya.'] },
    { id: 'ba_vinos', name: 'El del vino', zones: ['callejon', 'parque'], hours: [17, 28], say: ['Vi a dos. No. Vi a la misma persona dos veces.', '¡Lo vi! ¡Lo vi todo! Me abrazó una farola, pero lo vi.'] },
  ];
  // Desde la Era II da igual dónde estén: cada uno contesta a unas horas
  const BANDS = [[8, 15], [14, 22], [21, 29]];

  // Cómo se llaman las seis caras. Nombres cortos: van debajo de una cara pequeña
  const NAMES = {
    m: ['Nando', 'Quique', 'Toribio', 'Quino', 'Fede', 'Celso', 'Gonzalo', 'Eloy', 'Genaro', 'Germán', 'Pascual', 'Nicanor', 'Horacio', 'Pepe', 'Isidro', 'Rufino'],
    f: ['Chelo', 'Pepa', 'Mariví', 'Toñi', 'Loli', 'Asun', 'Feli', 'Lourdes', 'Sole', 'Rocío', 'Puri', 'Begoña', 'Encarni', 'Charo', 'Merche', 'Trini'],
  };

  // Lo que se lee en la ventana
  const TEXT = {
    how: 'Toca una cara para descartarla. Cuando solo quede una, podrás decir quién ha sido.',
    none: 'Primero, pregunta a quien vio algo.',
    sure: 'Solo te puedes equivocar una vez.',
    last: 'Si te equivocas otra vez, se acabó.',
  };

  IC.CaseData = { TRAITS, HEAD, REST, WITNESSES, BANDS, NAMES, TEXT };
})(window);
