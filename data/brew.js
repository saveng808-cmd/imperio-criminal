// Imperio Criminal — data/brew.js
// Tu mesa del laboratorio y las clases de El Profesor. Las reglas están en core/brew.js y la pantalla en ui/brew.js.
// Aquí no hay química: en clase se echan capas de colores en un frasco y los lotes gastan «cajas de material».

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Los colores del juego. mark: el dibujo que llevan, para distinguirlos sin mirar el color
  const COLORS = {
    sol: { name: 'Amarillo', hex: '#f0bd3a', mark: 'puntos' },
    teja: { name: 'Rojo', hex: '#cf4a30', mark: 'rayas' },
    mar: { name: 'Azul', hex: '#4a90c4', mark: 'olas' },
    hoja: { name: 'Verde', hex: '#5aa257', mark: 'cruces' },
  };

  // Lo que dice El Profesor al acabar, según cómo haya quedado
  const SAID = {
    class: {
      bien: ['Perfecto. Me voy a permitir un aplauso. Uno.', 'En cuarenta años he visto tres frascos así. Dos eran míos.', 'Esto lo enmarco. Bueno, lo tapo, que se evapora.'],
      medio: ['Correcto. Que no es poco.', 'Va por buen camino. El camino es largo, pero va.', 'Aprobado raspado. Raspe menos.'],
      mal: ['Se aprende más de esto que de los que salen bien. Hoy ha aprendido muchísimo.', 'Es un frasco muy moderno. Repita en casa.'],
    },
    batch: {
      bien: ['Una mezcla de libro. De mi libro.', 'Así, sin prisa. Muy bien.'],
      medio: ['Se deja mirar.', 'Con el reposo se arregla casi todo. Casi.'],
      mal: ['La mezcla ha salido con carácter.', 'He visto acuarelas más firmes.'],
    },
    check: {
      bien: ['Ni una se le ha escapado. Matrícula.', 'Tiene usted ojo. Y paciencia, que vale más.'],
      medio: ['Bien. Alguna se ha colado, pero con educación.', 'Notable bajo. Notable, al fin y al cabo.'],
      mal: ['Mirar, ha mirado. Eso consta.', 'La próxima vez, con las gafas puestas.'],
      waste: ['Esas estaban bien. Descansen en paz.', 'Más despacio, que las buenas no tienen la culpa.'],
    },
  };

  IC.BrewData = { COLORS, SAID };
})(window);
