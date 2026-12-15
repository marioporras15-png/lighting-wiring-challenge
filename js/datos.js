// Contenido del juego. Todo lo editable (conductores, tipos de cableado, preguntas y plantas) vive aquí.
// Plantas, nombres e identificadores son ficticios.

const CONDUCTORES = {
  // c = color del aislamiento según el código de colores 208/120V de las notas de potencia (fase negro, neutro blanco)
  // y tierra verde. Retorno y puentes no están en esa tabla: colores provisionales.
  F: { n: 'Fase permanente', c: '#1a1a1a', ais: 'negro', d: 'Viene del tablero sin interrumpir. Llega al común del apagador, a la entrada del Power Pack o al driver de emergencia.' },
  N: { n: 'Neutro', c: '#8d8d8d', ais: 'blanco', d: 'Cierra el circuito de regreso al tablero. Lo necesitan la luminaria y el Power Pack, no el apagador mecánico.' },
  T: { n: 'Tierra', c: '#2e7d32', ais: 'verde', d: 'Conductor de protección. Debe tener continuidad en todas las cajas y equipos, aunque la luminaria encienda sin él.' },
  R: { n: 'Retorno', c: '#c62828', ais: 'rojo', d: 'Fase controlada: sale del apagador o del Power Pack hacia las luminarias de la zona.' },
  R1: { n: 'Puente 1', c: '#1565c0', ais: 'azul', d: 'Une un terminal de puente de un three-way con el del otro (o con el four-way).' },
  R2: { n: 'Puente 2', c: '#e65100', ais: 'naranja', d: 'Segundo puente: siempre independiente del primero, con un terminal distinto en cada extremo.' },
  C: { n: 'Control', c: '#6d4c41', ais: 'según fabricante', d: 'Señal de baja tensión entre sensor y Power Pack. Cantidad y colores de conductores según fabricante.' }
};

// Convenciones de cableado del plano. Las marcadas "provisional" están pendientes de definir por ingeniería.
const TIPOS_CABLE = {
  cola: { nombre: 'Cola de alimentación', color: '#1b9e4b', cond: ['F', 'N', 'T'], uso: 'Del tablero a la primera caja del circuito y entre zonas del mismo circuito. Se identifica con tablero y circuito (TA-1).' },
  controlado: { nombre: 'Potencia controlada', color: '#1a1a1a', cond: ['R', 'N', 'T'], uso: 'Entre luminarias de una misma zona, o del Power Pack a sus luminarias. Lleva el retorno que enciende la zona.' },
  apagador: { nombre: 'Tramo a apagador sencillo', color: '#8e44c9', cond: ['F', 'R', 'T'], provisional: true, uso: 'De la caja de la luminaria al apagador: sube la fase y regresa el retorno. El apagador no lleva neutro.' },
  emergencia: { nombre: 'Fase permanente de emergencia', color: '#d32f2f', cond: ['F'], uso: 'Fase sin interrumpir que mantiene cargada la batería del driver o balastro de emergencia.' },
  control: { nombre: 'Control sensor – Power Pack', color: '#1f6fd1', dash: '9 5', cond: ['C'], provisional: true, uso: 'Une el sensor con el Power Pack. Conductores según fabricante.' },
  especial: { nombre: 'Tramo especial (three-way)', color: '#c26a00', dash: '16 4 3 4', cond: null, provisional: true, uso: 'Tú eliges los conductores. Se usa en three-way: fase al común, puentes y retorno.' }
};

const OPC_CONDUCTORES = ['F', 'N', 'T', 'R', 'R1', 'R2', 'C'];

// Mensajes por defecto cuando falta o sobra un conductor en la etapa 1
const FALTA = {
  F: 'Falta la fase: sin ella no llega energía a este tramo.',
  N: 'Falta el neutro: la luminaria lo necesita para cerrar el circuito.',
  T: 'Falta la tierra: acompaña a todo tramo de potencia. Sin ella no se aprueba aunque la luminaria encienda.',
  R: 'Falta el retorno: es la fase controlada que enciende las luminarias.',
  R1: 'Falta el puente R1: entre three-way siempre viajan dos puentes.',
  R2: 'Falta el puente R2: entre three-way siempre viajan dos puentes.',
  C: 'Falta el conductor de control entre el sensor y el Power Pack.'
};
const SOBRA = {
  F: 'La fase permanente no va en este tramo.',
  N: 'El neutro no va en este tramo.',
  T: 'La tierra no va en este tramo.',
  R: 'El retorno solo existe después de un control (apagador o Power Pack).',
  R1: 'Los puentes solo existen entre apagadores three-way o four-way.',
  R2: 'Los puentes solo existen entre apagadores three-way o four-way.',
  C: 'El conductor de control solo une sensores con el Power Pack; no se mezcla con potencia.'
};

// Etapa 1. Dibujos de sistemas completos (formato ECD01): elems [{k,x,y,l,z}] y tramos [{a,b,t,hl,off,pref,c,lado}].
// k 'hr' = flecha de home run hacia el tablero (l = circuito). c = conductores del tramo cuando es especial.
// Los tramos de contexto muestran sus marcas y la etiqueta (R,F+T); el preguntado muestra "?" hasta responder.
const SIS_SENC = [{ k: 'hr', x: 35, y: 150, l: 'TA-1' }, { k: 'lum', x: 140, y: 60, l: 'L1', z: 'a' }, { k: 'lum', x: 320, y: 60, l: 'L2', z: 'a' }, { k: 'S', x: 140, y: 150, l: 'a' }];
const dibSenc = hl => ({ elems: SIS_SENC, tramos: [{ a: 1, b: 0, t: 'cola', hl: hl === 'cola' }, { a: 1, b: 2, t: 'controlado', hl: hl === 'controlado' }, { a: 1, b: 3, t: 'apagador', hl: hl === 'apagador' }] });
const DIB_3WAY = { elems: [{ k: 'hr', x: 330, y: 32, l: 'TA-1' }, { k: 'lum', x: 210, y: 74, l: 'L1', z: 'a' }, { k: 'S3', x: 60, y: 150, l: 'S3-1' }, { k: 'S3', x: 360, y: 150, l: 'S3-2' }] };
const tramos3 = hl => [{ a: 1, b: 0, t: 'cola', pref: 'v' }, { a: 1, b: 2, t: 'especial', c: ['F', 'T'], hl: hl === 1 }, { a: 2, b: 3, t: 'especial', c: ['R1', 'R2', 'T'], hl: hl === 2 }, { a: 3, b: 1, t: 'especial', c: ['R', 'T'], pref: 'v', hl: hl === 3 }];
const ETAPA1 = [
  {
    titulo: 'Cola de alimentación', tipo: 'cola', ok: ['F', 'N', 'T'],
    dib: dibSenc('cola'),
    pregunta: 'El tramo verde sale del tablero TA hacia la primera luminaria del circuito TA-1. ¿Qué conductores lleva?',
    sobra: { R: 'La cola viene directo del tablero, sin pasar por ningún control: todavía no existe retorno.' }
  },
  {
    titulo: 'Potencia controlada', tipo: 'controlado', ok: ['R', 'N', 'T'],
    dib: dibSenc('controlado'),
    pregunta: 'L1 y L2 son de la misma zona "a" y se encienden con el mismo apagador. ¿Qué lleva el tramo negro entre ellas?',
    sobra: { F: 'Dentro de la zona las luminarias encienden con el retorno R. La fase permanente solo se agrega si hay un equipo que la necesite, como una luminaria de emergencia.' }
  },
  {
    titulo: 'Tramo al apagador sencillo', tipo: 'apagador', ok: ['F', 'R', 'T'],
    dib: dibSenc('apagador'),
    pregunta: 'Del registro de L1 sale el tramo hacia el apagador sencillo de la zona "a". ¿Qué conductores lleva?',
    sobra: { N: 'El apagador no lleva neutro: solo interrumpe la fase y la regresa como retorno (ECD01, p. 8).' },
    falta: { F: 'La fase tiene que subir al apagador: es lo que el apagador interrumpe.', R: 'El retorno es lo que regresa del apagador hacia las luminarias.' }
  },
  {
    titulo: 'Luminaria de emergencia', tipo: 'emergencia', ok: ['F'],
    dib: { elems: [SIS_SENC[0], SIS_SENC[1], { k: 'lumE', x: 320, y: 60, l: 'L2', z: 'a' }, SIS_SENC[3]], tramos: [{ a: 1, b: 0, t: 'cola' }, { a: 1, b: 3, t: 'apagador' }, { a: 1, b: 2, t: 'controlado', off: -9 }, { a: 1, b: 2, t: 'emergencia', hl: 1, off: 9, lado: 1 }] },
    pregunta: 'L2 tiene driver de emergencia. Ya le llega el tramo negro (R+N+T). ¿Qué conductor agrega el tramo rojo?',
    sobra: { R: 'El retorno ya llega por el tramo negro. El rojo es la fase sin interrumpir que carga la batería.', N: 'El neutro ya llega con el tramo negro; el rojo solo agrega la fase permanente.', T: 'La tierra ya llega con el tramo negro; el rojo solo agrega la fase permanente.' },
    nota: 'Convención pendiente de confirmar por ingeniería: el tramo rojo representa solo la fase adicional.'
  },
  {
    titulo: 'Control sensor – Power Pack', tipo: 'control', ok: ['C'],
    dib: { elems: [{ k: 'OS', x: 55, y: 60, l: 'OS-1' }, { k: 'PP', x: 185, y: 60, l: 'PP-1' }, { k: 'lum', x: 320, y: 60, l: 'L1', z: 'a' }, { k: 'lum', x: 320, y: 150, l: 'L2', z: 'a' }, { k: 'hr', x: 185, y: 145, l: 'TA-1' }], tramos: [{ a: 0, b: 1, t: 'control', hl: 1 }, { a: 1, b: 4, t: 'cola' }, { a: 1, b: 2, t: 'controlado' }, { a: 2, b: 3, t: 'controlado' }] },
    pregunta: 'El tramo azul une el sensor de ocupación con su Power Pack. ¿Qué lleva?',
    sobra: { F: 'El sensor no se alimenta del circuito: el Power Pack le da baja tensión y recibe su señal por el cable de control.', N: 'El sensor no lleva neutro del circuito: todo va por el cable de control de baja tensión.', T: 'Este es un cable de control de baja tensión, según fabricante; no es un tramo de potencia.' }
  },
  {
    titulo: 'Three-way: fase al común', tipo: 'especial', ok: ['F', 'T'],
    dib: { ...DIB_3WAY, tramos: tramos3(1) },
    pregunta: 'Pasillo con dos three-way. La cola llega a L1. ¿Qué lleva el tramo de L1 al primer three-way (S3-1), donde la fase llega al común?',
    sobra: { R: 'En este arreglo el retorno regresa desde S3-2 por su propio tramo; hacia S3-1 solo sube la fase.', N: 'Ningún apagador lleva neutro.' }
  },
  {
    titulo: 'Three-way: puentes', tipo: 'especial', ok: ['R1', 'R2', 'T'],
    dib: { ...DIB_3WAY, tramos: tramos3(2) },
    pregunta: 'Mismo pasillo. ¿Qué lleva el tramo entre los dos three-way?',
    sobra: { F: 'La fase llega solo al común del primer three-way. Entre apagadores viajan los puentes.', R: 'El retorno sale del común de S3-2 hacia la luminaria, no viaja entre los apagadores.', N: 'Ningún apagador lleva neutro.' }
  },
  {
    titulo: 'Three-way: retorno', tipo: 'especial', ok: ['R', 'T'],
    dib: { ...DIB_3WAY, tramos: tramos3(3) },
    pregunta: 'Mismo pasillo. ¿Qué lleva el tramo que regresa de S3-2 a la luminaria L1?',
    sobra: { F: 'La fase ya llegó al común de S3-1. Del común de S3-2 sale el retorno.', N: 'Ningún apagador lleva neutro; el neutro llega a L1 con la cola.' }
  },
  {
    titulo: 'Dos zonas, un circuito', tipo: 'cola', ok: ['F', 'N', 'T'],
    dib: { elems: [{ k: 'hr', x: 35, y: 150, l: 'TA-1' }, { k: 'lum', x: 120, y: 60, l: 'L1', z: 'a' }, { k: 'lum', x: 310, y: 60, l: 'L3', z: 'b' }, { k: 'S', x: 120, y: 150, l: 'a' }, { k: 'S', x: 310, y: 150, l: 'b' }], tramos: [{ a: 1, b: 0, t: 'cola', pref: 'h' }, { a: 1, b: 3, t: 'apagador' }, { a: 2, b: 4, t: 'apagador' }, { a: 1, b: 2, t: 'cola', hl: 1 }] },
    pregunta: 'Las zonas "a" y "b" son del mismo circuito TA-1, pero cada una tiene su apagador. ¿Qué lleva el tramo que une la caja de L1 (zona a) con L3 (zona b)?',
    sobra: { R: 'Si pasas el retorno de la zona a a la zona b, el apagador de "a" también encendería "b". Entre zonas solo pasa la cola (ECD01, p. 5–6).' }
  }
];

// Etapa 2. Escenas: 'sym:S3', 'pasillo2', 'pasillo3', 'cuarto', 'exterior', 'sala', 'puerta', 'ppos'
const ETAPA2 = [
  {
    escena: 'sym:S3', pregunta: '¿Qué dispositivo representa este símbolo?',
    op: [
      { t: 'Apagador sencillo', por: 'El sencillo se dibuja como "$" (S cruzada) sin subíndice.' },
      { t: 'Apagador de tres vías (three-way)', ok: 1, por: 'El subíndice 3 indica tres vías: un común y dos terminales de puente.' },
      { t: 'Apagador de cuatro vías (four-way)', por: 'El four-way lleva subíndice 4.' },
      { t: 'Dimmer', por: 'El dimmer lleva subíndice D.' }
    ]
  },
  {
    escena: 'marcas', pregunta: 'En el plano, la canalización que va de la luminaria al apagador tiene esta marca. ¿Qué indica?',
    op: [
      { t: '3 conductores: fase, neutro y retorno', por: 'Al apagador no se lleva neutro. Una raya por conductor: aquí son 2 rayas (fase y retorno) más la marca diagonal de tierra.' },
      { t: '2 conductores (fase y retorno) más tierra', ok: 1, por: 'Cada raya recta es un conductor activo y la marca diagonal con pie "_/" es el conductor de tierra: F + R + T.' },
      { t: 'Tubería de 2 pulgadas', por: 'Las rayas no indican el diámetro: indican cuántos conductores van dentro. El diámetro se anota aparte.' },
      { t: 'Dos circuitos distintos', por: 'Las rayas cuentan conductores, no circuitos. El circuito se identifica con su etiqueta, por ejemplo TA-1.' }
    ]
  },
  {
    escena: 'sym:PP', pregunta: '¿Qué es este elemento?',
    op: [
      { t: 'Tablero de alumbrado', por: 'El tablero se dibuja como un rectángulo largo y delgado con su nombre (TA).' },
      { t: 'Power Pack', ok: 1, por: 'El Power Pack tiene el relevador que conmuta la potencia hacia las luminarias, y alimenta y recibe la señal del sensor.' },
      { t: 'Caja de conexión', por: 'La caja de conexión no lleva la leyenda PP.' },
      { t: 'Sensor de ocupación', por: 'El sensor se dibuja como círculo con OS.' }
    ]
  },
  {
    escena: 'sym:OS', pregunta: '¿Qué es este elemento, colocado en el plafón?',
    op: [
      { t: 'Fotocelda', por: 'La fotocelda lleva PC y rayos alrededor: responde a la luz del día, no a la presencia de personas.' },
      { t: 'Sensor de ocupación', ok: 1, por: 'OS = occupancy sensor. Detecta presencia y le avisa al Power Pack.' },
      { t: 'Power Pack', por: 'El Power Pack es el rectángulo PP.' },
      { t: 'Luminaria de emergencia', por: 'La luminaria de emergencia es el mismo panel dibujado en turquesa con la letra E al centro.' }
    ]
  },
  {
    escena: 'pasillo2', pregunta: 'Un pasillo tiene un acceso en cada extremo. Las luminarias se deben poder prender y apagar desde ambos accesos. ¿Qué control usas?',
    op: [
      { t: 'Un apagador sencillo en cada acceso', por: 'Dos sencillos no controlan la misma zona: el que quede apagado corta la fase sin importar el otro.' },
      { t: 'Un three-way en cada acceso', ok: 1, por: 'Los dos three-way, unidos por dos puentes, permiten cambiar el estado desde cualquiera de los dos accesos.' },
      { t: 'Un four-way en cada acceso', por: 'El four-way solo va entre dos three-way, nunca en los extremos.' },
      { t: 'Un sencillo en un solo acceso', por: 'Obliga a cruzar el pasillo a oscuras desde el otro acceso.' }
    ]
  },
  {
    escena: 'pasillo3', pregunta: 'Ahora el pasillo tiene tres accesos y se debe controlar desde los tres. ¿Qué combinación usas?',
    op: [
      { t: 'Tres three-way', por: 'Un three-way solo tiene un común y dos puentes; no puede quedar en medio de otros dos.' },
      { t: 'Three-way + four-way + three-way', ok: 1, por: 'Los three-way van en los extremos y el four-way en medio, cruzando los puentes (ECD01, p. 10).' },
      { t: 'Tres apagadores sencillos', por: 'Cualquier sencillo apagado cortaría la fase de los demás.' },
      { t: 'Four-way + three-way + four-way', por: 'Los four-way nunca van en los extremos: no tienen común para recibir la fase ni entregar el retorno.' }
    ]
  },
  {
    escena: 'cuarto', pregunta: 'Un cuarto eléctrico se usa de vez en cuando y la luz se queda prendida. Se pide que se apague sola cuando no haya nadie. ¿Qué colocas?',
    op: [
      { t: 'Sensor de ocupación + Power Pack', ok: 1, por: 'El sensor detecta presencia y el Power Pack conmuta la potencia de las luminarias (ECD01, p. 11).' },
      { t: 'Fotocelda', por: 'La fotocelda responde a la luz ambiente, no a si hay personas.' },
      { t: 'Dimmer', por: 'El dimmer regula intensidad, pero no apaga solo.' },
      { t: 'Dos three-way', por: 'Siguen siendo manuales: alguien tiene que acordarse de apagar.' }
    ]
  },
  {
    escena: 'exterior', pregunta: 'La iluminación exterior del acceso vehicular debe encender al anochecer y apagar al amanecer. ¿Qué control usas?',
    op: [
      { t: 'Sensor de ocupación', por: 'Encendería solo con movimiento, no según la luz del día.' },
      { t: 'Fotocelda', ok: 1, por: 'La fotocelda mide la luz ambiente y conmuta según el nivel de iluminación.' },
      { t: 'Apagador sencillo', por: 'Dependería de que alguien lo opere todos los días.' },
      { t: 'Dimmer', por: 'Regula intensidad, pero no detecta la noche.' }
    ]
  },
  {
    escena: 'sala', pregunta: 'En la sala de juntas se proyectan presentaciones y se pide poder bajar la intensidad de la luz. ¿Qué control usas?',
    op: [
      { t: 'Dimmer', ok: 1, por: 'El dimmer regula la intensidad. Verifica la tecnología compatible con el driver, por ejemplo 0–10 V.' },
      { t: 'Three-way', por: 'Solo prende o apaga, no regula.' },
      { t: 'Fotocelda', por: 'Responde a la luz ambiente, no a lo que pide el usuario.' },
      { t: 'Power Pack sin sensor', por: 'El Power Pack necesita una señal de control; por sí solo no regula intensidad.' }
    ]
  },
  {
    escena: 'puerta', pregunta: '¿En qué posición ubicas el apagador junto a esta puerta?',
    op: [
      { t: 'A — junto a las bisagras', por: 'Al abrir, la hoja de la puerta lo tapa: queda detrás de la puerta (ECD01, p. 15).' },
      { t: 'B — del lado de la manija', ok: 1, por: 'Del lado de la manija se alcanza al entrar, sin que la hoja lo tape.' },
      { t: 'C — en el muro del fondo', por: 'Obliga a cruzar el cuarto a oscuras para encender.' }
    ]
  },
  {
    escena: 'ppos', pregunta: '¿Por qué el sensor de ocupación necesita un Power Pack?',
    op: [
      { t: 'Porque el sensor solo manda una señal de baja tensión; el Power Pack tiene el relevador que conmuta las luminarias y además alimenta al sensor', ok: 1, por: 'Correcto: potencia y control van separados (ECD01, p. 11).' },
      { t: 'Porque el Power Pack es un respaldo de batería para emergencia', por: 'El respaldo de emergencia está en el driver o balastro de emergencia de la luminaria, no en el Power Pack.' },
      { t: 'Porque el Power Pack es el tablero del cuarto', por: 'El Power Pack no es un tablero ni tiene protecciones de circuito.' },
      { t: 'No lo necesita; el sensor se conecta directo a la fase', por: 'El sensor no está hecho para conmutar la carga de las luminarias.' }
    ]
  }
];

// Etapa 4. Plantas. Muros como rectángulos [x1,y1,x2,y2]; puertas: h = bisagra, o = otro extremo del vano, s = lado de apertura (1 | -1)
const NIVELES = [
  {
    id: 'p1', titulo: 'Oficina — apagador sencillo', vb: [0, 0, 900, 600],
    objetivo: 'Cablea la oficina 101 para que las cuatro luminarias se controlen con un apagador sencillo junto al acceso.',
    pasos: ['Coloca el apagador sencillo (S) en el punto correcto junto a la puerta.', 'Saca la cola (verde) del tablero TA a la primera luminaria.', 'Une las luminarias de la zona con potencia controlada (negro).', 'Une una luminaria con el apagador (morado: F+R+T).', 'Simula y valida.'],
    muros: [[180, 110, 720, 500]], puertas: [{ h: [250, 500], o: [330, 500], s: 1 }],
    textos: [{ t: 'OFICINA 101', x: 450, y: 150 }, { t: 'PASILLO', x: 450, y: 560 }],
    tablero: { x: 110, y: 545 },
    lums: [{ id: 'L1', x: 340, y: 230, z: 'a' }, { id: 'L2', x: 560, y: 230, z: 'a' }, { id: 'L3', x: 340, y: 380, z: 'a' }, { id: 'L4', x: 560, y: 380, z: 'a' }],
    spots: [
      { id: 's1', x: 368, y: 484, z: 'a', al: ['S', 'S3', 'SD'], ok: 1 },
      { id: 's2', x: 214, y: 484, z: 'a', al: ['S', 'S3', 'SD'], why: 'Queda detrás de la hoja de la puerta: al abrir, la puerta lo tapa (ECD01, p. 15).' },
      { id: 's3', x: 704, y: 200, z: 'a', al: ['S', 'S3', 'SD'], why: 'Está lejos del acceso: obliga a cruzar la oficina a oscuras.' }
    ],
    zonas: [{ id: 'a', nombre: 'Oficina 101', control: 'S' }],
    paleta: ['S', 'S3']
  },
  {
    id: 'p2', titulo: 'Dos zonas, un circuito', vb: [0, 0, 900, 600],
    objetivo: 'Las oficinas 102 y 103 son del mismo circuito TA-1, pero cada una se controla con su propio apagador.',
    pasos: ['Coloca un apagador en cada oficina.', 'Cola del tablero a la oficina 102.', 'Pasa a la oficina 103 con cola (verde), no con potencia controlada.', 'Cablea cada zona con negro y su apagador con morado.', 'Simula: cada apagador debe controlar solo su zona.'],
    muros: [[120, 110, 450, 430], [450, 110, 780, 430]], puertas: [{ h: [160, 430], o: [230, 430], s: 1 }, { h: [490, 430], o: [560, 430], s: 1 }],
    textos: [{ t: 'OFICINA 102', x: 285, y: 145 }, { t: 'OFICINA 103', x: 615, y: 145 }, { t: 'PASILLO', x: 450, y: 520 }],
    tablero: { x: 80, y: 500 },
    lums: [{ id: 'L1', x: 230, y: 220, z: 'a' }, { id: 'L2', x: 340, y: 220, z: 'a' }, { id: 'L3', x: 230, y: 340, z: 'a' }, { id: 'L4', x: 340, y: 340, z: 'a' },
      { id: 'L5', x: 560, y: 220, z: 'b' }, { id: 'L6', x: 670, y: 220, z: 'b' }, { id: 'L7', x: 560, y: 340, z: 'b' }, { id: 'L8', x: 670, y: 340, z: 'b' }],
    spots: [
      { id: 'a1', x: 258, y: 414, z: 'a', al: ['S', 'S3'], ok: 1 },
      { id: 'a2', x: 136, y: 414, z: 'a', al: ['S', 'S3'], why: 'Queda detrás de la hoja de la puerta (ECD01, p. 15).' },
      { id: 'b1', x: 588, y: 414, z: 'b', al: ['S', 'S3'], ok: 1 },
      { id: 'b2', x: 466, y: 414, z: 'b', al: ['S', 'S3'], why: 'Queda detrás de la hoja de la puerta (ECD01, p. 15).' },
      { id: 'b3', x: 764, y: 160, z: 'b', al: ['S', 'S3'], why: 'Está lejos del acceso: obliga a cruzar la oficina a oscuras.' }
    ],
    zonas: [{ id: 'a', nombre: 'Oficina 102', control: 'S' }, { id: 'b', nombre: 'Oficina 103', control: 'S' }],
    paleta: ['S', 'S3']
  },
  {
    id: 'p3', titulo: 'Pasillo — three-way', vb: [0, 0, 900, 520],
    objetivo: 'El pasillo tiene un acceso en cada extremo. Las luminarias deben poder controlarse desde los dos accesos.',
    pasos: ['Coloca un three-way (S3) junto a cada acceso.', 'Cola del tablero a una luminaria.', 'Une las luminarias con negro.', 'Usa el tramo especial (naranja) para el three-way: F+T al común del primero, R1+R2+T entre ellos y R+T de regreso a la luminaria.', 'Simula todas las combinaciones.'],
    muros: [[80, 250, 820, 390]], puertas: [{ h: [80, 290], o: [80, 360], s: 1 }, { h: [820, 290], o: [820, 360], s: -1 }],
    textos: [{ t: 'PASILLO DE SERVICIO', x: 450, y: 280 }, { t: 'CUARTO DE TABLEROS', x: 450, y: 150 }],
    tablero: { x: 450, y: 205 },
    lums: [{ id: 'L1', x: 240, y: 330, z: 'a' }, { id: 'L2', x: 450, y: 330, z: 'a' }, { id: 'L3', x: 660, y: 330, z: 'a' }],
    spots: [
      { id: 'c1', x: 118, y: 374, z: 'a', al: ['S', 'S3'], ok: 1 },
      { id: 'c2', x: 782, y: 374, z: 'a', al: ['S', 'S3'], ok: 1 },
      { id: 'c3', x: 110, y: 266, z: 'a', al: ['S', 'S3'], why: 'Queda detrás de la hoja de la puerta (ECD01, p. 15).' },
      { id: 'c4', x: 560, y: 374, z: 'a', al: ['S', 'S3'], why: 'A mitad del pasillo: no queda junto a ningún acceso.' }
    ],
    zonas: [{ id: 'a', nombre: 'Pasillo de servicio', control: 'S3' }],
    paleta: ['S', 'S3']
  },
  {
    id: 'p4', titulo: 'Cuarto eléctrico — sensor, PP y emergencia', vb: [0, 0, 900, 600],
    objetivo: 'La iluminación del cuarto eléctrico se controla por ocupación. L4 tiene driver de emergencia y debe encender al faltar la energía normal.',
    pasos: ['Coloca el Power Pack (PP) y el sensor (OS).', 'Cola del tablero al Power Pack.', 'Potencia controlada (negro) del PP a las luminarias.', 'Cable de control (azul) del sensor al PP.', 'Fase permanente (rojo) hasta la luminaria de emergencia L4.', 'Simula ocupación y falla de energía.'],
    muros: [[160, 120, 740, 480]], puertas: [{ h: [220, 480], o: [310, 480], s: 1 }],
    textos: [{ t: 'CUARTO ELÉCTRICO', x: 450, y: 155 }],
    tablero: { x: 230, y: 200 },
    lums: [{ id: 'L1', x: 340, y: 250, z: 'a' }, { id: 'L2', x: 580, y: 250, z: 'a' }, { id: 'L3', x: 340, y: 390, z: 'a' }, { id: 'L4', x: 580, y: 390, z: 'a', e: 1 }],
    spots: [
      { id: 'q1', x: 460, y: 190, z: 'a', al: ['PP'], ok: 1 },
      { id: 'o1', x: 460, y: 320, z: 'a', al: ['OS'], ok: 1 },
      { id: 'o2', x: 700, y: 455, z: 'a', al: ['OS'], why: 'En la esquina el sensor no cubre todo el cuarto: la cobertura queda incompleta.' },
      { id: 'q2', x: 690, y: 160, z: 'a', al: ['PP'], ok: 1 }
    ],
    zonas: [{ id: 'a', nombre: 'Cuarto eléctrico', control: 'PP' }],
    paleta: ['PP', 'OS', 'S']
  },
  {
    id: 'p5', titulo: 'Planta integral', vb: [0, 0, 1000, 600],
    objetivo: 'Cablea la planta completa con un solo circuito TA-1: oficina con apagador sencillo, pasillo con three-way y cuarto eléctrico con sensor y Power Pack. L8 y L10 tienen driver de emergencia.',
    pasos: ['Ubica todos los controles.', 'Saca la cola del tablero y pasa entre zonas con verde.', 'Cablea cada zona con su tipo de control.', 'Lleva la fase permanente (rojo) a L8 y L10.', 'Simula cada zona y la falla de energía.'],
    muros: [[80, 90, 460, 380], [540, 90, 920, 380], [80, 380, 920, 500]],
    puertas: [{ h: [130, 380], o: [200, 380], s: 1 }, { h: [600, 380], o: [680, 380], s: 1 }, { h: [80, 405], o: [80, 475], s: 1 }, { h: [920, 405], o: [920, 475], s: -1 }],
    textos: [{ t: 'OFICINA 201', x: 270, y: 120 }, { t: 'CUARTO ELÉCTRICO', x: 730, y: 120 }, { t: 'PASILLO', x: 500, y: 405 }],
    tablero: { x: 870, y: 140 },
    lums: [{ id: 'L1', x: 200, y: 180, z: 'a' }, { id: 'L2', x: 340, y: 180, z: 'a' }, { id: 'L3', x: 200, y: 290, z: 'a' }, { id: 'L4', x: 340, y: 290, z: 'a' },
      { id: 'L5', x: 650, y: 200, z: 'c' }, { id: 'L6', x: 800, y: 200, z: 'c' }, { id: 'L7', x: 650, y: 300, z: 'c' }, { id: 'L8', x: 800, y: 300, z: 'c', e: 1 },
      { id: 'L9', x: 230, y: 445, z: 'b' }, { id: 'L10', x: 500, y: 445, z: 'b', e: 1 }, { id: 'L11', x: 770, y: 445, z: 'b' }],
    spots: [
      { id: 's1', x: 222, y: 366, z: 'a', al: ['S', 'S3'], ok: 1 },
      { id: 's2', x: 96, y: 366, z: 'a', al: ['S', 'S3'], why: 'Queda detrás de la hoja de la puerta (ECD01, p. 15).' },
      { id: 'c1', x: 110, y: 486, z: 'b', al: ['S', 'S3'], ok: 1 },
      { id: 'c2', x: 890, y: 486, z: 'b', al: ['S', 'S3'], ok: 1 },
      { id: 'c3', x: 380, y: 486, z: 'b', al: ['S', 'S3'], why: 'A mitad del pasillo: no queda junto a ningún acceso.' },
      { id: 'q1', x: 725, y: 145, z: 'c', al: ['PP'], ok: 1 },
      { id: 'o1', x: 725, y: 250, z: 'c', al: ['OS'], ok: 1 },
      { id: 'o2', x: 565, y: 115, z: 'c', al: ['OS'], why: 'En la esquina el sensor no cubre todo el cuarto.' }
    ],
    zonas: [{ id: 'a', nombre: 'Oficina 201', control: 'S' }, { id: 'b', nombre: 'Pasillo', control: 'S3' }, { id: 'c', nombre: 'Cuarto eléctrico', control: 'PP' }],
    paleta: ['S', 'S3', 'PP', 'OS']
  }
];

const NOMBRE_DISP = { S: 'Apagador sencillo', S3: 'Three-way', S4: 'Four-way', SD: 'Dimmer', PP: 'Power Pack', OS: 'Sensor de ocupación', PC: 'Fotocelda' };
