# Diseño

Un mundo abierto, visto por detrás de quien maneja o por sus ojos (tecla V), para vivir Fuentesaúco entre 1808 y 1813, desde un enlace, sin instalar nada. Los identificadores (H-05, A-01…) remiten a `HISTORIA.md`.

Las marcas **[P1] a [P5]** remiten a las decisiones del apartado 13.

## 1. La idea

Soy forastero. El pueblo no me espera, no me necesita y sigue con su vida. Lo voy entendiendo por lo que veo, por lo que oigo y por cómo me tratan.

Tres reglas para decidir cualquier duda:

1. **Se nota, no se informa.** Ni barras, ni números, ni marcadores, ni mapa. La mula cansada baja la cabeza; el vecino molesto cierra la puerta.
2. **Pasa aunque yo no esté.** Los vecinos y la guerra tienen su horario. Puedo llegar tarde a todo.
3. **Nada es obligatorio.** Ninguna escena exige que yo haga algo. No hacer nada también tiene consecuencias.

Quedan fuera deudas, rentas, diezmos, contabilidad y balances. El arriero cobra y paga con un gesto y una frase; no hay monedero que administrar.

## 1 bis. Modo libre (manda sobre lo que sigue)

Desde el 27 de diciembre de 2026 el juego es solo modo libre; lo de encargos, dinero, requisas, viajes, sol en movimiento y tiempo atmosférico queda aparcado para adaptarlo después.

- **Luz fija:** el sol, a las 16:30; la luna, a las 22:00. No se mueven.
- **Vida:** de día la gente vive de 9 a 19 h y de noche de 21 a 4:30, a cuatro minutos por hora. Al acabar, un fundido y otro día (u otra noche): así hay mercado los martes y misa los domingos. **T** cambia entre día y noche.
- **Soldados:** en junio de 1812 es siempre día 18, con campamento, puestos, patrullas y alojados. No paran a nadie, no quitan nada y no pasan columnas.
- **Animales:** todos se cogen y se montan sin permiso.

## 2. Los momentos

| Momento | Empieza | Termina | Qué lo sostiene |
|---|---|---|---|
| Primavera de 1808 | 2 de mayo | Mediados de junio | Un pueblo entero, sin miedo todavía. La noticia de Madrid llega días después; luego, la leva (H-01, H-02) |
| Junio de 1812 | 13 de junio | 20 de julio | Un día de calma tensa y después un ejército entero. Retirada (H-08) y fuego del Guareña (H-25) |
| Finales de julio de 1812 | 26 de julio | Mediados de agosto | Lo que queda: heridos, campos pisados, siega con pocos brazos, alivio y desconfianza |

**[P1]** Cada momento es una estancia cerrada de varias semanas, con principio y final. No se juegan seguidos los cinco años. El pueblo es el mismo y se compara: la casa que en 1808 tenía mulas, en 1812 no las tiene; un vecino falta; una puerta está rota.

**Modo paseo.** El pueblo de 1808 con vecinos y oficios, sin tropas, requisas ni sustos. Se elige la hora y el tiempo que hace. Es lo que más usará la gente del pueblo: hay una primera versión al cerrar el paso 3, con lo que haya.

**Llegada.** Unos 700 m de camino, sobre el carro, al amanecer: unos 8 minutos al paso. La torre asoma al coronar un alto, suena la campana, me cruzo con alguien, hay un trozo de barro y un punto donde la mula duda. Eso enseña a llevar las riendas, parar, bajar, tirar del ronzal y dar de beber. Los controles aparecen solo si se tarda en encontrarlos.

## 3. El tiempo

- **Ritmo normal:** una hora del juego dura 4 minutos reales; un día entero, 96.
- **Ritmo lento:** en la llegada y en escenas señaladas el reloj va más despacio. En la llegada, una hora dura 20 minutos: los 8 del trayecto son unos 24 minutos de juego y entro en la villa con luz de amanecer. El cambio de ritmo es gradual, para que no se vea saltar el sol.
- **Todo configurable** en `datos/ritmo.json`: ritmo normal, ritmo de cada escena y transición.
- **Horarios de los vecinos.** Andan a velocidad real en pantalla, así que a ritmo normal 300 m, casi 4 minutos, les cuestan cerca de una hora del juego. El horario no dice «a las 8 en la fuente» y ya está: se calcula la ruta, se divide por su paso y por el ritmo vigente, y salen con esa antelación. Si el día no da para tanto paseo, se quitan tareas, no se corre.
- **Saltar.** Puedo dormir, quedarme varios días en el mesón o salir de viaje. La simulación calcula esos días enteros con las mismas reglas y **el salto se corta** si pasa algo importante: llega tropa, me buscan, enferma un animal, arde el campo o hay una noticia que cambia la villa. Al cortarse, me despierto o me avisan, con unas frases de lo que ha pasado.
- Fecha, sol, luna y duración del día son los reales de esa fecha y ese lugar.
- El tiempo que hace está escrito para los días documentados (calor el 18 de julio, tormenta el 21) y sorteado, según la estación, para el resto. La lluvia deja barro que dura.
- **Salir de viaje.** Los caminos a Toro y Salamanca no acaban en un muro: siguen, el pueblo queda atrás y el juego pregunta si continúo. Toro y Salamanca están cada una a una jornada larga de carro (A-17): ida y vuelta son **dos días como mínimo**, y hasta cinco con carga, barro o tropas. El viaje se cuenta en unas frases y un paisaje, y vuelvo con carga, noticias y a veces un problema. Los demás bordes son campo que se alarga; si insisto, el arriero dice que por ahí no se le ha perdido nada y da la vuelta.

## 4. El lugar

- **Escala 1:1.** Zona jugable de unos 4 × 4 km, con la villa en el centro.
- **Relieve real.** Preferencia: nube de puntos LiDAR del IGN, usando solo los puntos de suelo. El modelo de 5 m viene en metros enteros y saldría escalonado; queda como reserva.
- **Horizonte.** Relieve lejano real, de poco detalle, hasta unos 30 km. El Guareña y el frente de julio quedan fuera de la zona jugable, pero el humo, el polvo y el resplandor salen de **su sitio y su dirección verdaderos**. Los campos quemados se ven de lejos o se cuentan.
- **[P2]** **Trazado.** Punto de partida: las calles del casco actual, quitando ensanches, carreteras y edificios modernos, y contrastándolas con el vuelo de 1956-57 del IGN y con los planos antiguos que encuentre. Cada calle lleva su etiqueta en los datos. Que una calle exista en 1956 no la documenta para 1812: eso es VER; DOC exige una fuente de la época. Dos iglesias, convento, ermita, plaza y arroyo van en su sitio. Las casas concretas son VER o INV, y ninguna se atribuye a una familia real.
- **Carros y calles.** Con 1,6 m de ancho (A-04), el carro pasa bien por las calles de 3 m, roza en las de 2,2 y no entra en las menores. Girar exige sitio. Es la principal razón para bajarse y andar.
- **Interiores.** Los comercios, el mesón, la cuadra, la fragua y la iglesia, hechos uno a uno. Las casas, con unas pocas distribuciones que se repiten con cambios, para abrir muchas puertas. Otras siguen cerradas.

## 5. Moverse

**Cuatro formas:** a pie, a pie llevando un animal del ronzal, a caballo y en carro. El cambio es siempre físico: me acerco, engancho, subo.

**La mula y el carro**
- No se conduce un coche: se le pide algo a la mula. Con las riendas indico dirección y paso; ella responde con medio segundo de retraso y a su manera.
- El carro empuja en las cuestas abajo, cuesta de arrancar y se atasca en el barro. Se sale descargando, tirando del ronzal, calzando la rueda o pidiendo ayuda a un vecino.
- Se oye todo: llanta sobre piedra, eje seco, cadenas, tablas. Un carro que chirría se oye de noche a tres calles.

**El caballo.** Más rápido y más nervioso. Atado detrás del carro en los viajes.

**Carácter.** Cada animal tiene energía, sed, miedo y confianza en mí, invisibles. Se leen en orejas, cabeza, respiración, sudor y paso. La mula es prudente y terca; no cruza donde no ve el suelo. El caballo se asusta de lo repentino. La confianza sube con el trato y no se recupera de golpe.

**Accesibilidad.** Teclado y ratón, mando y táctil. Ayuda de dirección en el carro, balanceo de cámara reducible, subtítulos con quién habla y desde dónde, texto grande y opción de mantener o pulsar.

## 6. Los vecinos

- **Quién hay.** Unas 2.200 personas en 560 familias (V-02, V-26), con casa, edad, oficio y jornada. Unos 40 vecinos con nombre conversan; el resto saluda. Quien está lejos o bajo techo se calcula y no se dibuja. Todos ficticios.
- **Rutina.** Cada uno tiene casa, oficio, horario por minutos y desvíos: domingo, lluvia, tropa, luto. Lejos de mí la rutina se calcula sin dibujarse, y al acercarme están donde deben.
- **Hablan entre ellos.** Conversaciones cortas que ocurren sin mí y cambian si me acerco: bajan la voz, callan o me meten en ellas.
- **Conversar.** Me acerco y miro. Aparecen entre dos y cuatro cosas que decir, breves; siempre puedo callar o irme. A la distancia de dos personas en la calle, sin primeros planos.
- **[P4]** **Voz.** Texto escrito, con murmullos, saludos, gritos y risas grabados. Los diálogos se escriben **para decirse en voz alta**: frases cortas, sin paréntesis ni cifras difíciles. Cada línea tiene identificador fijo, quién la dice y un campo de audio opcional. Si hay grabación, suena; si no, murmullo. Así se podrán añadir voces del pueblo sin tocar el código.

### Trato

Ningún número visible. Cada vecino guarda como mucho **ocho recuerdos** de mí: qué pasó, si lo vio o se lo contaron, y cuánto pesa. Los favores se apagan despacio; los agravios, casi nada.

| Trato | Se nota en |
|---|---|
| Desconfianza | Me miran, callan cuando paso, me hablan de pie y en la puerta |
| Costumbre | Me saludan primero, me preguntan por el camino |
| Confianza | Me cuentan cosas, me dejan entrar, me piden favores con riesgo |
| Rechazo | Me cierran la puerta, no me ayudan con el carro, avisan a otros |

Lo que hago corre de boca en boca: un vecino que no estaba también puede saberlo, y mal.

### Noticias

Cada noticia tiene origen, fecha, portador y versiones, alguna falsa. El juego guarda aparte lo que ocurrió y lo que cada uno cree. Yo también las llevo: puedo contar, callar, exagerar o mentir, y me lo recordarán si resulta falso.

## 7. Los soldados

Mismo tratamiento para todos: franceses, británicos, portugueses, españoles y guerrilleros. Tienen hambre, calor, prisa y miedo. Alguno habla algo de castellano, alguno es amable, alguno roba. No hay bando bueno.

**Un encuentro**, paso a paso: los oigo o los veo a lo lejos (polvo, perros, gente que recoge la ropa) → puedo desviarme, esconder el carro o seguir → me dan el alto → piden el papel (A-21 a A-25) → miran la carga → me dejan ir, se quedan algo o requisan el animal o el carro.

**Qué puedo hacer:** mostrar el papel, hablar, ofrecer algo, obedecer, demorarme, esconder antes la mula, intentar irme. Nunca hay una opción siempre buena. El arriero no combate.

**Después:** seguir a pie, buscar al animal en el campamento, pedir a alguien que interceda, llevar una carga para ellos a cambio, o esperar a que se vayan. A veces no vuelve. Con el carro perdido el juego sigue entero: el pueblo a pie es otro, y un vecino puede prestarme un burro. **Con el tiempo siempre hay forma de conseguir otra mula y otro carro**: un trato, un favor devuelto, un animal suelto tras la batalla, un carro viejo que reparar. Tarda días y no devuelve al animal que conocía.

**Animales ajenos.** Cualquier burro, mula o caballo de la villa se puede coger, montar o llevar. Si tiene dueño, el juego avisa y pide repetirlo: llevárselo sin permiso se sabe y pesa en el trato. Prestado, comprado o fiado, no. Otra mula sirve para el carro; un burro y un caballo de silla, no. Un perro acariciado me sigue hasta que lo mando quedarse.

**[P3]** **Qué puede pasarme.** El arriero no muere. Puede acabar golpeado, robado, preso una noche o sin animales. La mula y el caballo pueden perderse para siempre. Hay muertos en el mundo, vistos con distancia y sin recreo.

## 8. Cosas que hacer

Llevar una carga o un recado, hablar, ayudar en una faena, beber en el mesón, herrar el caballo, tocar la campana, esconder algo o a alguien en el carro. No hay lista ni registro de tareas: si me piden algo, lo recuerdo yo, y puedo preguntar otra vez.

Cada actividad debe dejar **una huella visible** en alguien o en algo. Si no la deja, no entra.

## 9. Aspecto y sonido

Orden de prioridad: luz y atmósfera, terreno y materiales, edificios, animales, personas. Al recortar, al revés; el caballo, la mula y el carro no se recortan.

- **Exteriores:** sol y cielo en tiempo real, neblina de amanecer, polvo contra la luz, sombras largas.
- **Interiores:** luz precalculada en Blender, con candil y lumbre en tiempo real.
- **Materiales:** adobe, tapial, zócalo de piedra, teja, madera gastada, suelo de tierra. Cada casa se compone de piezas con desgaste propio; ninguna repetida al lado de otra. Fotos del pueblo cuando lleguen; mientras, Poly Haven y ambientCG.
- **[P5]** **Animales.** Es el recurso más difícil. En una primera búsqueda no he encontrado ningún caballo ni mula realista, con animaciones y licencia libre. Los hay de pago por unos 30 dólares. En el paso 1, animales provisionales hechos por mí.
- **Personas:** cuerpos de MakeHuman/MPFB, ropa propia por piezas (apartado 7 de `HISTORIA.md`), sombrero y pañuelo a favor.
- **Sonido espacial** desde el paso 1: ruedas, cascos, campana, perros, viento, voces tras una puerta. La campana dice la hora; no hay reloj.

## 10. Técnica

**Dos partes separadas**
- **Simulación** (`sim/`): TypeScript puro, sin pantalla ni reloj del ordenador. Tiempo, clima, rutinas, recuerdos, noticias, sucesos y animales. Se prueba sola y puede adelantar varios días de golpe.
- **Dibujo** (`mundo/`): Three.js. Lee el estado, dibuja, suena y devuelve lo que hago.

**Datos en JSON** (`datos/`): vecinos, horarios, lugares, sucesos, noticias y diálogos, cada uno con `clase` (DOC, VER, INV) y `fichas`. Una prueba automática falla si falta la etiqueta, si un DOC no tiene ficha o si un vecino con nombre no es INV.

**WebGL 2, decidido midiendo** (26-12-2026, tabla en ESTADO.md). Con la misma geometría y materiales corrientes, WebGPU va parejo en la RTX 5070 Ti y tarda un 50-65 % más en la Radeon integrada, justo donde falta velocidad; arranca más despacio y obligaría a reescribir los sombreadores propios. Se puede repetir con `herramientas/banco.ts` si Three.js mejora.

**Física.** Propia y pequeña para el carro (dos ruedas, varas, masa, agarre según el suelo). Un motor general solo si el paso 1 demuestra que hace falta.

**Cuatro calidades** (`mundo/calidad.ts`): ligera, media, alta y ultra. Una medición corta al arrancar elige y, si luego no llega, baja sola. La tabla siguiente es el objetivo inicial; lo medido está en ESTADO.md: la alta ya pasa de 1,5 M de triángulos y la ultra, de 4 M, sin problema en la RTX.

| | Móvil | Portátil corriente | Gráfica dedicada | Ultra |
|---|---|---|---|---|
| Objetivo | 30 fps | 30 fps | 60 fps | 60 fps |
| Triángulos visibles | 0,25 M | 0,5 M | 1,5 M | 4 M |
| Llamadas de dibujo | 150 | 250 | 500 | 900 |
| Texturas en memoria | 200 MB | 350 MB | 1 GB | 2,5 GB |
| Personas con detalle / sencillas | 4 / 20 | 6 / 50 | 15 / 250 | 30 / 600 |

**Descarga.** 40 MB para empezar a jugar: camino, relieve, carro, animales, primera calle y sonido básico. El resto, por zonas mientras juego. Ultra avisa antes de descargar más. Formatos glTF comprimido y KTX2.

**Guardado.** Local, automático al dormir y al salir, con exportación a archivo. Funciona sin IA externa ni servidor propio: son archivos estáticos.

**Licencias.** Todo recurso se anota en `CREDITOS.md` antes de usarlo. El IGN y otros CC BY aparecen además en los créditos del juego.

**Nombre de la calle.** Excepción pedida a la pantalla sin letreros: arriba a la izquierda, discreto, y se quita con N o en el menú. Son los nombres de hoy.

## 11. Qué se aprovecha del proyecto anterior

| Pieza | Decisión |
|---|---|
| `azar.ts`: sorteos repetibles por semilla, día, sistema y persona | Se copia tal cual |
| `calendario.ts`: fechas y días de la semana | Se adapta: arrancaba el 1 de octubre de 1811 y contaba días; aquí hacen falta minutos y 1808 |
| `opinion` y `recordar`, de `vecinos.ts` | Se copia la idea y la fórmula, sin las casas ni el pan. Tope de ocho recuerdos |
| `llegada`, de `noticias.ts`, y `noticias.json` | Se adapta: retraso y versión falsa valen; ahora las noticias viajan con personas, no por casas |
| `sucesos.json` | Solo fechas y presencia de tropas |
| Clima | Es una sola línea con la probabilidad de lluvia. Se hace de nuevo |
| Rutinas | No existen: había seis franjas y trabajo por jornadas. Se hacen de nuevo |
| Casa, labranza, mercado, libro, ocupación | No se tocan: son la economía |

## 12. Riesgos

| Riesgo | Cómo lo atajo |
|---|---|
| Llevar el carro resulta pesado | Es lo primero que se prueba, en gris. Si no gusta, no se sigue |
| Los animales no convencen | Se eligen y se enseñan al empezar el paso 2, antes que las casas |
| Personas de aspecto falso | Distancia, ropa, luz y pocas animaciones buenas. Si fallan, se simplifican solo ellas |
| El móvil no llega a 30 fps | Medir en un móvil de verdad en el paso 2. Se recorta gente y vegetación, no luz |
| Mundo bonito y vacío | El paso 4 decide: si la calle con soldados no interesa, no se amplía la villa |
| Que se tome lo inventado por histórico | Una página de «qué es verdad», aparte del juego, sacada de las etiquetas |

## 13. Decisiones del usuario (26 de diciembre de 2026)

| | Decisión |
|---|---|
| **P1** | Tres estancias cerradas |
| **P2** | Casco actual sin lo moderno, contrastado con el vuelo de 1956-57 del IGN. Cada calle lleva DOC, VER o INV |
| **P3** | El arriero no muere. Puede perder los animales para siempre, pero con el tiempo siempre hay forma de conseguir otra mula y otro carro |
| **P4** | Texto con murmullos y saludos. Diálogos escritos para decirse en voz alta, con identificador por línea y audio opcional |
| **P5** | Hasta 150 € como máximo y nada en el paso 1. Al empezar el paso 2, dos o tres opciones con precio, animaciones y la cláusula que permite usarlas en una web donde el archivo puede descargarse. Compra el usuario |
