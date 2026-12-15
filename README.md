# Lighting Wiring Challenge

Simulador educativo de cableado de iluminación para ingenieros junior y modeladores BIM. Funciona en computadora y celular desde el navegador, sin instalar nada. Cada persona escribe su nombre al empezar y su mejor puntaje se guarda.

Basado en la capacitación **ECD01 – Criterio de Diseño: Cableado de Iluminación**. Plantas, nombres e identificadores ficticios.

## Etapas (100 XP cada una, 400 XP en total)

| Etapa | Qué se practica |
|---|---|
| 1. Tipos de cableado | Qué conductores lleva cada tramo: cola, potencia controlada, apagador, emergencia, control y three-way. Explica cada conductor que falta o sobra. |
| 2. Dispositivos de control | Símbolos y escenarios con dibujo: sencillo, three-way, four-way, dimmer, Power Pack, sensor y fotocelda. Explica por qué cada opción incorrecta no aplica. |
| 3. Conexión de terminales | Conectar fase, neutro, tierra, retorno y puentes en un apagador sencillo, un three-way y un four-way, operar los apagadores y validar. |
| 4. Cableado en planta | Cinco plantas: ubicar controles, elegir el tipo de cableado, cablear, simular (apagadores, ocupación, falla de energía) y validar. |

La validación de la etapa 4 califica el **tipo de cableado y los conductores** (35), las **conexiones y el funcionamiento** (35), la **ubicación de los controles** (20) y la **identificación y la tierra** (10). Un error de funcionamiento o de seguridad, como la falta de tierra, impide aprobar aunque el puntaje sea alto. Se aceptan soluciones alternativas si funcionan eléctricamente.

## Publicarlo en GitHub Pages (sin instalar nada)

1. Entra a <https://github.com> con tu cuenta, o crea una.
2. Arriba a la derecha, **+** → **New repository**. Nombre sugerido: `lighting-wiring-challenge`. Márcalo como **Public** (GitHub Pages gratis requiere repositorio público). Crea el repositorio.
3. En el repositorio, **Add file** → **Upload files**. Arrastra **el contenido** de esta carpeta: `index.html`, `README.md` y las carpetas `css` y `js`. `index.html` debe quedar en la raíz, no dentro de otra carpeta. **Commit changes**.
4. **Settings** → **Pages**. En *Build and deployment*, *Source*: **Deploy from a branch**; *Branch*: **main**, carpeta **/(root)**. **Save**.
5. Espera 1 o 2 minutos y recarga la página de Settings → Pages. Aparece el link, con la forma `https://TU-USUARIO.github.io/lighting-wiring-challenge/`. Ese es el link para compartir.

Para actualizar el juego, sube de nuevo los archivos cambiados (Add file → Upload files) y en un par de minutos el link muestra la versión nueva.

Nota: el repositorio es público, así que cualquiera con el link puede ver el código. No subas información de clientes ni proyectos reales.

## Ranking compartido (opcional, con Firebase)

Sin configurar nada, cada persona ve solo los puntajes guardados en su propio dispositivo. Para que todos vean un solo ranking:

1. Entra a <https://console.firebase.google.com>, **Crear proyecto** (puedes desactivar Google Analytics).
2. En el menú, **Compilación → Firestore Database → Crear base de datos**. Elige una ubicación y empieza en **modo de producción**.
3. En la pestaña **Reglas** de Firestore, pega esto y **Publicar**:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /puntajes/{id} {
         allow read: if true;
         allow write: if request.resource.data.nombre is string
           && request.resource.data.nombre.size() <= 40
           && request.resource.data.total is int
           && request.resource.data.total >= 0
           && request.resource.data.total <= 400;
       }
     }
   }
   ```

4. En **Configuración del proyecto** (engrane) → **Tus apps** → ícono **</>** (web). Registra la app y copia el objeto `firebaseConfig`.
5. Abre `js/config-firebase.js`, reemplaza `window.FIREBASE_CONFIG = null;` por la configuración copiada (ahí viene un ejemplo) y vuelve a subir ese archivo a GitHub.

Limitación: el nombre lo escribe cada jugador y no hay contraseña. Dos personas que escriban el mismo nombre comparten la misma fila del ranking. Para capacitación interna suele ser suficiente.

## Probarlo en tu computadora

Abre `index.html` con doble clic en Chrome o Edge. Si el navegador bloquea algo al abrirlo como archivo, usa un servidor local con Python:

```
python -m http.server 8765 --directory lighting-wiring-challenge
```

y entra a <http://localhost:8765>.

## Dónde se edita el contenido

Todo el contenido está en `js/datos.js`:

- `CONDUCTORES` y `TIPOS_CABLE`: nombres, colores y conductores de cada tipo de cableado.
- `ETAPA1`: ejercicios de conductores, con sus explicaciones de lo que falta o sobra.
- `ETAPA2`: preguntas de dispositivos, con la explicación de cada opción.
- `NIVELES`: plantas de la etapa 4 (muros, puertas, luminarias, puntos de ubicación con su motivo y zonas de control).

El motor de simulación y validación está en `js/motor.js`, separado de la interfaz, para poder agregar niveles y reglas sin rehacer el juego.

## Convenciones y criterios pendientes de validar por ingeniería

- **Morado** (tramo a apagador sencillo, F+R+T), **azul** (control sensor–Power Pack) y **naranja** (tramo especial de three-way) son colores provisionales.
- **Rojo**: el juego asume que representa solo la fase permanente adicional (F) para la luminaria de emergencia.
- **Cable de control**: se modela como un solo conductor genérico "C". La cantidad real de conductores depende del fabricante.
- **Simbología**: apagador "$" con subíndice, luminaria panel LED 2x4 con puntos en las esquinas, luminaria con balastro de emergencia en turquesa con "E", cableado de emergencia en rojo, tablero y marcas de conductores (una raya por conductor y "_/" para tierra) siguen el estilo de los planos de iluminación de la empresa. PP, OS y PC siguen provisionales porque esos planos no los incluyen.
- **Ojo con el subíndice del apagador**: en los planos de data center $1…$4 indica el número de botones; en el juego $3 y $4 indican tres y cuatro vías, como en los planos residenciales. Confirmar con ingeniería cuál convención usar.
- **Estilo de plano** (Etapa 4): casilla que dibuja todo el cableado en negro y la emergencia en rojo, como en los planos reales; sin marcarla se usan los colores de capacitación de Minor.
- **Tablero**: rectángulo largo y delgado, como en la simbología general de potencia.
- **Colores de conductores** (Etapas 3 y 4): código 208/120V de las notas de potencia: fase negro, neutro blanco; tierra verde. Retorno rojo, puentes azul y naranja, y control (café) son provisionales porque esa tabla no los define. En la Etapa 3 las terminales son todas iguales (tornillo gris con su letra) para no confundirlas con los cables.
- **Cableado por nivel** (Etapa 4): cada nivel solo ofrece los tipos de cableado que usa (por ejemplo, el control sensor–Power Pack solo aparece donde hay Power Pack).

## Cómo dibujar el trazo del cableado (Etapa 4)

- Elige el tipo de cableado, toca el elemento de origen, toca puntos del plano para cada quiebre (se ajustan a 90° o 45°) y termina en el elemento de destino. Retroceso borra el último quiebre; Esc cancela.
- Sin quiebres, el juego traza la ruta automáticamente y evita pasar por encima de otros elementos.
- Para corregir un tramo: selecciónalo y usa **Redibujar trazo**, **Agregar quiebre** (luego arrastra el cuadro turquesa) o **Trazo automático**.
- Si un trazo pasa por encima de una luminaria o control al que no se conecta, el inspector y la validación lo señalan como observación.
- **Neutro en cajas de apagador**: el juego enseña que el apagador mecánico no lleva neutro (ECD01, p. 8). La disponibilidad de neutro en la caja que pida la normativa aplicable es un tema aparte que conviene revisar.
- **Power Pack**: se trata como elemento de control, no como medio de desconexión en sentido normativo.
- **Referencias de página** (p. 5–6, 8, 9, 10, 11, 12, 15): tomadas de la revisión previa de la capacitación. Confírmalas contra el PDF.
- **Ubicaciones correctas e incorrectas** de los controles en las plantas: son criterios didácticos (detrás de la puerta, lejos del acceso, cobertura del sensor).

## Próximas versiones sugeridas

- Etapa 4 con four-way, dimmers y fotoceldas en planta.
- Módulo QA/QC: plantas ya cableadas con errores intencionales para detectar y corregir.
- Varios circuitos y tableros, y etiquetado manual de circuitos.
- Trayectorias de cableado editables a mano.
